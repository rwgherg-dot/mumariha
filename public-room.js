import { species, publicIdentity, holidayState } from './api.js';
import { listenTree } from './holiday.js';
import { sampleWeather, MAX_WIND } from './weather.js';
import { reclaimCandidate } from './hole-lifecycle.js';
listenTree(tree => broadcast(tree));
const MAX_PLAYERS = 24;
const MAX_HOLES = 180;
const PHASES = new Set(['idle', 'drilling', 'seated', 'waiting', 'bite', 'reeling', 'vehicle', 'holding', 'clearing']);
const TOW_MODES = new Set(['none', 'hand', 'vehicle']);
const clients = new Map();
const holes = [];
const holeTouched=new WeakMap();
const worldStartedAt = Date.now();
const worldElapsed = () => (Date.now() - worldStartedAt) / 1000;
const GAME_MINUTES_PER_REAL_SECOND=1440/(40*60);

// Moderation belongs to this public room. Never trust a nickname or a role in a packet.
const restrictions = new Map();
const history = [];
let clockShift = 0;
// New clients use the game-minute shift. Old clients can still display
// approximately the same clock while their one-second speed is refreshed.
function worldClockPacket(){
  const elapsed=worldElapsed();
  const legacyShift=((clockShift+(GAME_MINUTES_PER_REAL_SECOND-1)*elapsed)%1440+1440)%1440;
  return {worldElapsed:elapsed,clockShift:legacyShift,gameClockShift:clockShift};
}
const weatherOverride = { snow:null, wind:null };
const isAdmin = client => client?.identity?.helicopter === true;
function restrictionFor(identity) {
  if (!identity || identity.helicopter) return null;
  const entry = restrictions.get(identity.id);
  if (entry?.until > Date.now()) return entry;
  restrictions.delete(identity.id);
  return null;
}

// The room profile is inherited by new connections. A personal profile replaces it
// for one live connection only. Do not send other players' overrides in pose updates.
const fishingProfiles = new Map();
let fishingRevision = 0;
const fishingIds = Object.keys(species);
function parseFishingRules(rules) {
  if (!rules || typeof rules !== 'object') return null;
  const valid = (value, min, max, step = 1) =>
    Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0;
  const { speed, real, reaction, tip, grades, weights } = rules;
  if (!valid(speed,25,500,5) || !valid(real,0,100) || !valid(reaction,50,200,5) ||
      !valid(tip,30,900,15) || !Array.isArray(grades) || grades.length !== 4 ||
      !grades.every(v => valid(v,0,1000)) || grades.reduce((a,b) => a+b,0) !== 1000 ||
      !weights || typeof weights !== 'object' || Array.isArray(weights) ||
      Object.keys(weights).length !== fishingIds.length ||
      !fishingIds.every(id => valid(weights[id],10,500,10))) return null;
  return { speed, real, reaction, tip, grades, weights };
}
function effectiveRules(id) {
  return (fishingProfiles.get(id) || fishingProfiles.get('all'))?.rules ?? null;
}
function sendFishingRules(target, message) {
  for (const [ws, user] of clients) {
    if (target === 'all' ? fishingProfiles.has(user.id) : user.id !== target) continue;
    send(ws, { type:'fishing-rules', rules:effectiveRules(user.id), message });
  }
}
function dropFishingProfile(target) {
  const current = fishingProfiles.get(target);
  if (!current) return false;
  clearTimeout(current.timer);
  fishingProfiles.delete(target);
  fishingRevision++;
  return true;
}
function updateFishingProfile(packet, fail) {
  if (packet.revision !== fishingRevision) return fail('Настройки изменились. Загрузи актуальные значения.');
  const target = packet.target;
  const player = [...clients.values()].find(c => c.id === target);
  if (target !== 'all' && !player) return fail('Игрок уже вышел.');
  const label = player ? player.identity?.name || player.name : 'Весь сервер';
  if (packet.rules === null) {
    if (!dropFishingProfile(target)) return fail('Уже действуют обычные настройки.');
    sendFishingRules(target, 'Настройки клёва сброшены.');
    return 'Сброс клёва · ' + label;
  }
  const rules = parseFishingRules(packet.rules);
  if (!rules || ![0,10,30,60].includes(packet.minutes)) return fail('Проверь шансы, время и значения ползунков.');
  const ms = packet.minutes * 60000;
  dropFishingProfile(target);
  const entry = { target, rules, until:ms ? Date.now()+ms : 0 };
  if (ms) entry.timer = setTimeout(() => {
    if (fishingProfiles.get(target) !== entry) return;
    dropFishingProfile(target);
    sendFishingRules(target, 'Время особого клёва закончилось.');
    recordAdmin({identity:{name:'Сервер'}}, 'Завершён особый клёв · '+label);
  }, ms);
  fishingProfiles.set(target, entry);
  fishingRevision++;
  const duration = ms ? packet.minutes+' мин' : player ? 'до выхода' : 'до перезапуска';
  const info = 'Клёв ×'+rules.speed/100+' · трофей '+rules.grades[2]/10+'% · редкий '+rules.grades[3]/10+'%';
  sendFishingRules(target, info+' · '+duration);
  return label+' · '+info+' · '+duration;
}

function adminState() {
  const limits = [];
  for (const [id, entry] of restrictions) {
    if (entry.until <= Date.now()) restrictions.delete(id);
    else limits.push(entry);
  }
  const profiles = [...fishingProfiles.values()].map(({target,rules,until}) => ({target,rules,until}));
  return { type: 'admin-state', history, limits, capacity: MAX_PLAYERS, sent: Date.now(),
    weatherOverride:{...weatherOverride}, fishing: { revision:fishingRevision, profiles } };
}

function recordAdmin(client, text) {
  history.unshift({ actor: client.identity.name, text, at: Date.now() });
  history.length = Math.min(history.length, 30);
  const state = adminState();
  for (const [ws, user] of clients) if (isAdmin(user)) send(ws, state);
}

async function moderate(ws, client, packet) {
  if (!isAdmin(client) || !Number.isSafeInteger(packet.request)) return;
  const reply = (ok, message) => send(ws, { type: 'admin-result', request: packet.request, ok, message });
  const fail = message => reply(false, message);
  if (client.adminBusy || Date.now() - (client.adminAt || 0) < 800) return fail('Подожди секунду.');
  client.adminAt = Date.now();
  client.adminBusy = true;
  let identity;
  try { identity = await publicIdentity(client.adminToken); }
  catch { return fail('Сервер не смог проверить права. Попробуй ещё раз.'); }
  finally { client.adminBusy = false; }
  if (clients.get(ws) !== client) return;
  if (!identity?.helicopter || identity.id !== client.identity.id) {
    ws.close(4003, 'Session expired');
    return;
  }
  const action = packet.action;
  const message = typeof packet.message === 'string'
    ? packet.message.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim() : '';
  if (message.length > 140) return fail('Максимум 140 символов.');
  const notify = (kind, text) => ({ type: 'admin-notice', kind, text, actor: identity.name });
  let log;
  if (action === 'fishing') {
    log = updateFishingProfile(packet, fail);
    if (!log) return;
  } else if (action === 'announce') {
    if (!message) return fail('Введи текст объявления.');
    broadcast(notify('announce', message));
    log = 'Объявление · ' + message;
  } else if (action === 'time') {
    if (packet.minute === null) {
      clockShift = 0;
      log = 'Восстановлено серверное время';
    } else {
      if (!Number.isInteger(packet.minute) || packet.minute < 0 || packet.minute > 1439) return fail('Неизвестное время суток.');
      // Match START_TIME in the world clock without rewinding storm timers.
      clockShift = ((packet.minute - 540 - worldElapsed()*GAME_MINUTES_PER_REAL_SECOND)%1440+1440)%1440;
      log = 'Время на водоёме · ' + [Math.floor(packet.minute / 60), packet.minute % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    broadcast(notify('time', log));
  } else if (action === 'weather') {
    const {field,value}=packet;
    if(field!=='snow' && field!=='wind')return fail('Неизвестный параметр погоды.');
    const max=field==='snow'?100:MAX_WIND;
    if(value!==null && (!Number.isInteger(value)||value<0||value>max))return fail('Недопустимое значение погоды.');
    weatherOverride[field]=value;
    const name=field==='snow'?'Снег':'Ветер';
    log=name+' · '+(value===null?'автоматически':value+(field==='snow'?'%':' м/с'));
    broadcast(notify('weather',log));
  } else if (action === 'restore') {
    const item = [...restrictions].find(([, v]) => v.key === packet.target);
    if (!item || item[1].until <= Date.now()) return fail('Ограничение уже снято.');
    restrictions.delete(item[0]);
    log = 'Доступ восстановлен · ' + item[1].name;
  } else if (action === 'warn' || action === 'remove') {
    const match = [...clients].find(([, user]) => user.id === packet.target);
    if (!match) return fail('Игрок уже вышел.');
    const [targetSocket, target] = match;
    if (isAdmin(target) || target === client) return fail('Нельзя применить к администратору.');
    const name = target.identity?.name || target.name;
    if (action === 'warn') {
      if (!message) return fail('Напиши предупреждение.');
      send(targetSocket, notify('warn', message));
      log = 'Предупреждение · ' + name + ' · ' + message;
    } else {
      if (!message) return fail('Укажи причину отключения.');
      const account = target.identity;
      if (account) restrictions.set(account.id, { key: crypto.randomUUID(), name, until: Date.now() + 300000 });
      for (const [connection, user] of clients) {
        if (user !== target && (!account || user.identity?.id !== account.id)) continue;
        send(connection, notify('remove', (account ? 'Вход на сервер закрыт на 5 минут. ' : 'Сеанс завершён. ') + message));
        connection.close(4004, 'Removed');
      }
      log = (account ? 'Отключение на 5 мин · ' : 'Отключение гостя · ') + name + ' · ' + message;
    }
  } else return fail('Неизвестная команда.');
  recordAdmin(client, log);
  reply(true, 'Готово. Запись добавлена в журнал.');
}

function position(value) {
  if (!value || ![value.x, value.y, value.z, value.yaw].every(Number.isFinite) ||
      Math.abs(value.x) > 5000 || Math.abs(value.z) > 5000 || Math.abs(value.y) > 250 ||
      Math.abs(value.yaw) > Math.PI + .01) return null;
  return { x: value.x, y: value.y, z: value.z, yaw: value.yaw };
}

function number(value, limit) {
  return Number.isFinite(value) ? Math.max(-limit, Math.min(limit, value)) : 0;
}

function pose(value, client = null) {
  const player = position(value);
  if (!player || !PHASES.has(value.phase)) return null;
  const sled = position(value.sled);
  const vehicle = position(value.vehicle);
  return {
    ...player, phase: value.phase,
    skins: ['sled','drill','suit'].map((_,i) => {
      const id=value.skins?.[i];
      return Number.isInteger(id) && id>=1 && id<=4 ? id : 0;
    }),
    dance: client?.identity?.helicopter === true && value.dance === true && value.phase === 'idle' && !value.helicopter?.occupied,
    helicopter: cleanHelicopter(value.helicopter, client),
    action: cleanAction(value.action, player),
    drillAngle: number(value.drillAngle, 1000000), drillProgress: Math.max(0, number(value.drillProgress, 1)),
    catchCount: Number.isInteger(value.catchCount) ? Math.max(0, Math.min(99999, value.catchCount)) : 0,
    sled: sled && { ...sled, tow: TOW_MODES.has(value.sled.tow) ? value.sled.tow : 'none',
      pitch: number(value.sled.pitch, .8), roll: number(value.sled.roll, .8), speed: number(value.sled.speed, 30),
      inventory: {...Object.fromEntries(['drill','chair','rod'].map(key=>[key,value.sled.inventory?.[key]===true])),bag:value.sled.inventory?.bag===true||value.sled.inventory?.bucket===true,bucket:value.sled.inventory?.bag===true||value.sled.inventory?.bucket===true} },
    vehicle: vehicle && { ...vehicle, steer: number(value.vehicle.steer, 1),
      speed: number(value.vehicle.speed, client?.identity?.helicopter ? 200/3.6 : 75/3.6),
      headlight: value.vehicle.headlight !== false,
      brake: typeof value.vehicle.brake === 'boolean' ? value.vehicle.brake : undefined,
      pitch: client?.identity?.helicopter ? Math.max(-70*Math.PI/180, Math.min(0, number(value.vehicle.pitch, 70*Math.PI/180))) : 0 },
  };
}


function cleanAction(value, player) {
  if (!value || typeof value !== 'object') return null;
  const point = p => p && [p.x, p.y, p.z].every(Number.isFinite) &&
    Math.hypot(p.x - player.x, p.z - player.z) < 6 && Math.abs(p.y) < 250
    ? { x: p.x, y: p.y, z: p.z } : null;
  const fish = value.fish;
  return {
    snowfall: Math.max(0, number(value.snowfall, 1)), target: point(value.target), seated: value.seated === true,
    progress: Math.max(0, number(value.progress, 1)),
    jigLift: Math.max(0, number(value.jigLift, 1)),
    jigNod: number(value.jigNod, 2), tension: Math.max(0, number(value.tension, 1)),
    reelHeld: value.reelHeld === true,
    iceFish: Array.isArray(value.iceFish) ? value.iceFish.slice(-240).filter(f => f && typeof f.key === 'string' && f.key.length <= 64 && Object.hasOwn(species, f.id) && [f.x,f.y,f.z,f.scale].every(Number.isFinite) && Math.abs(f.x)<5000 && Math.abs(f.z)<5000 && Math.abs(f.y)<250 && f.scale>.1 && f.scale<3 && Array.isArray(f.q) && f.q.length===4 && f.q.every(Number.isFinite) && Math.abs(Math.hypot(...f.q)-1)<.01).map(f => ({key:f.key,id:f.id,scale:f.scale,x:f.x,y:f.y,z:f.z,q:f.q})) : [],
    fish: fish && Object.hasOwn(species, fish.id)
      ? { id: fish.id, scale: Math.max(.2, Math.min(3, number(fish.scale, 3) || 1)) } : null,
    tipUps: Array.isArray(value.tipUps) ? value.tipUps.slice(0, 3).filter(t =>
      t && [t.x, t.y, t.z, t.yaw].every(Number.isFinite) && Math.abs(t.x) < 5000 && Math.abs(t.z) < 5000 && Math.abs(t.y) < 250
    ).map(t => ({ x: t.x, y: t.y, z: t.z, yaw: number(t.yaw, Math.PI),
      gearId:['base-tipup','round-tipup','tipup-fold','tipup-insulated','tipup-bright'].includes(t.gearId)?t.gearId:undefined,
      round: t.round === true, ready: t.ready === true,
      snow: Number.isFinite(t.snow) ? Math.max(0, Math.min(1, t.snow)) : undefined })) : [],
  };
}

function hole(value) {
  if (!value || ![value.x, value.z].every(Number.isFinite) ||
      Math.abs(value.x) > 5000 || Math.abs(value.z) > 5000) return null;
  return { x: value.x, z: value.z,
    snow: Number.isFinite(value.snow) ? Math.max(0, Math.min(1, value.snow)) : 0 };
}

function send(ws, data) {
  if (data.type === 'players' && ws.bufferedAmount > 16 * 1024) return;
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function players() {
  return [...clients.values()].map(({ id, name, pose, riding, lastPoseAt, identity }) => ({ id, name: identity?.name || name, ...pose, admin: identity?.helicopter === true, registered: Boolean(identity), riding, poseTime: lastPoseAt }));
}

function broadcast(data,except=null){
  if(!clients.size)return;const payload=JSON.stringify(data);
  for(const ws of clients.keys())if(ws!==except&&ws.readyState===WebSocket.OPEN&&!(data.type==='players'&&ws.bufferedAmount>16*1024))ws.send(payload);
}

let lastSnowAt = Date.now(),lastHolesSentAt=0;
function updatePlayers() {
  const now = Date.now(), dt = Math.min(1, (now - lastSnowAt) / 1000);
  lastSnowAt = now;
  const active = [...clients.values()];
  const { snowfall } = sampleWeather(worldElapsed(),weatherOverride);
  const drift = Math.max(0, snowfall - .12) ** 1.65 * .058 * dt;
  for (const hole of holes) {
    const nearby = active.filter(c => c.pose.action?.target && Math.hypot(c.pose.action.target.x - hole.x, c.pose.action.target.z - hole.z) < .1);
    const fishing = nearby.some(c => ['waiting','bite','reeling'].includes(c.pose.phase));
    const sheltered = fishing || active.some(c => c.pose.action?.tipUps?.some(t => Math.hypot(t.x-hole.x,t.z-hole.z)<.1));
    const clearing = nearby.find(c => c.pose.phase === 'clearing');
    if(nearby.length||sheltered)holeTouched.set(hole,now);
    if (clearing) {
      hole.clearStart ??= hole.snow;
      const p = clearing.pose.action.progress;
      hole.snow = hole.clearStart * (1 - p*p*(3-2*p));
    } else {
      delete hole.clearStart;
      if (hole.snow < (fishing ? .62 : 1)) hole.snow = Math.min(fishing ? .62 : 1, hole.snow + drift * (sheltered ? .1 : 1));
    }
  }
  if(clients.size){
    const includeHoles=now-lastHolesSentAt>=500;
    if(includeHoles)lastHolesSentAt=now;
    broadcast({type:'players',players:players(),...(includeHoles?{holes}:{}),sentAt:performance.now(),serverNow:now,...worldClockPacket(),weatherOverride});
  }
}

setInterval(updatePlayers, 100).unref?.();

export async function publicMessage(ws, message) {
  if (typeof message !== 'string' || message.length > 50000) { ws.close(1008, 'Invalid message'); return; }
  let packet;
  try { packet = JSON.parse(message); } catch { return; }
  if (!packet || typeof packet !== 'object') return;
  let client = clients.get(ws);
  if (!client) {
    if (packet.type !== 'hello') return;
    if (clients.size >= MAX_PLAYERS) { send(ws, { type: 'error', message: 'Общий сервер заполнен. Повторяем подключение…' }); ws.close(); return; }
    if (ws.data.authenticating) return;
    ws.data.authenticating = true;
    let identity = null;
    try { identity = await publicIdentity(packet.token); } catch {}
    ws.data.authenticating = false;
    if (ws.readyState !== WebSocket.OPEN) return;
    if(clients.size>=MAX_PLAYERS){send(ws,{type:'error',message:'Общий сервер заполнен. Повторяем подключение…'});ws.close();return;}
    const restricted = restrictionFor(identity);
    if (restricted) {
      const remaining = Math.max(1, restricted.until - Date.now());
      send(ws, { type: 'error', message: 'Вход в общий мир временно закрыт. Осталось ' + Math.ceil(remaining / 1000) + ' с.' });
      ws.close(4004, 'Restricted');
      return;
    }
    const initialPose = pose(packet.pose);
    if (!initialPose) return;
    client = { id: 'mumarikha-player-' + crypto.randomUUID().replaceAll('-', '').slice(0, 20),
      name: String(identity?.name || packet.name || 'Рыбак').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 22) || 'Рыбак',
      identity, pose: initialPose, riding: null, lastPoseAt: performance.now() };
    if (isAdmin(client)) client.adminToken = packet.token;
    clients.set(ws, client);
    send(ws, { type: 'welcome', id: client.id, fishingRules:effectiveRules(client.id), helicopterAllowed: client.identity?.helicopter === true, players: players(), holes, sentAt: performance.now(), serverNow: Date.now(), ...worldClockPacket(), weatherOverride });
    void holidayState().then(tree => send(ws,tree)).catch(()=>{});
    if (isAdmin(client)) send(ws, adminState());
    updatePlayers();
    return;
  }
  if (packet.type === 'admin') return moderate(ws, client, packet);
  if (packet.type === 'pose') {
    const now = performance.now();
    if (now - client.lastPoseAt < 50) return;
    const next = pose(packet.pose, client);
    if (next) { client.pose = next; client.lastPoseAt = now; }
  } else if (packet.type === 'hole') {
    const next = hole(packet.hole);
    let reason=!next?'invalid':Math.hypot(next.x-client.pose.x,next.z-client.pose.z)>5?'distance':
      holes.some(old=>Math.hypot(old.x-next.x,old.z-next.z)<3)?'spacing':null;
    if(!reason&&holes.length>=MAX_HOLES){
      const index=reclaimCandidate(holes,[...clients.values()],holeTouched,Date.now());
      if(index<0)reason='full';
      else{
        const [old]=holes.splice(index,1);
        broadcast({type:'hole-removed',hole:{x:old.x,z:old.z}});
      }
    }
    if(reason){send(ws,{type:'rejected-hole',hole:next,reason});return;}
    holes.push(next);holeTouched.set(next,Date.now());
    broadcast({ type: 'hole', hole: next }, ws);
  } else if (packet.type === 'snow-clear') {
    const target = packet.hole;
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.z)) return;
    const old = holes.find(item => Math.hypot(item.x - target.x, item.z - target.z) < .5);
    if (!old || Math.hypot(old.x - client.pose.x, old.z - client.pose.z) > 5) return;
    old.snow = 0;holeTouched.set(old,Date.now());
    broadcast({ type: 'snow-clear', hole: { x: old.x, z: old.z } }, ws);
  } else if (packet.type === 'ride') {
    if (packet.owner === null) client.riding = null;
    else {
      const owner = [...clients.values()].find(other => other.id === packet.owner);
      const sled = owner?.pose.sled;
      if (!owner || owner === client || !sled || client.pose.phase !== 'idle' ||
          Math.abs(sled.speed) > 2.2 || Math.hypot(client.pose.x - sled.x, client.pose.z - sled.z) > 3.6 ||
          [...clients.values()].some(other => other !== client && other.riding === owner.id)) {
        send(ws, { type: 'ride-denied' });
        return;
      }
      client.riding = owner.id;
    }
    updatePlayers();
  }
}

export function publicClose(ws) {
  const client = clients.get(ws);
  if (!client) return;
  clients.delete(ws);
  if (dropFishingProfile(client.id)) {
    recordAdmin({identity:{name:'Сервер'}}, 'Личный клёв сброшен при выходе · '+(client.identity?.name || client.name));
  }
  for (const other of clients.values()) if (other.riding === client.id) other.riding = null;
  updatePlayers();
}

function cleanHelicopter(value, client) {
  if (!client?.identity?.helicopter) return null;
  if (!value) return client.pose?.helicopter ? { ...client.pose.helicopter, occupied: false } : null;
  const next = position(value);
  if (!next || next.y < 0 || next.y > 140) return null;
  next.occupied = value.occupied !== false;
  const old = client.pose?.helicopter;
  if (old && !old.occupied) {
    if (!next.occupied) return old;
    if (Math.hypot(client.pose.x-old.x,client.pose.z-old.z)>5) return old;
  }
  if (!old) {
    const padX = (527.5 - 590.64) * (3 / 1.38);
    const padZ = (226 - 223.2) * (3 / 1.40);
    if (Math.hypot(client.pose.x-padX, client.pose.z-padZ) > 6 ||
        Math.hypot(next.x-padX, next.z-padZ) > 4) return null;
  } else {
    const seconds = Math.max(.05, Math.min(1, (performance.now()-client.lastPoseAt)/1000));
    if (Math.hypot(next.x-old.x,next.z-old.z) > seconds*55+2 ||
        Math.abs(next.y-old.y) > seconds*12+1) return old;
  }
  return next;
}


