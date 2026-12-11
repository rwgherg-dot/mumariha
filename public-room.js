import { publicIdentity } from './api.js';
const MAX_PLAYERS = 24;
const MAX_HOLES = 180;
const PHASES = new Set(['idle', 'drilling', 'seated', 'waiting', 'bite', 'reeling', 'vehicle', 'holding', 'clearing']);
const TOW_MODES = new Set(['none', 'hand', 'vehicle']);
const clients = new Map();
const holes = [];
const worldStartedAt = Date.now();
const worldElapsed = () => (Date.now() - worldStartedAt) / 1000;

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
    dance: client?.identity?.helicopter === true && value.dance === true && value.phase === 'idle' && !value.helicopter?.occupied,
    helicopter: cleanHelicopter(value.helicopter, client),
    action: cleanAction(value.action, player),
    drillAngle: number(value.drillAngle, 1000000), drillProgress: Math.max(0, number(value.drillProgress, 1)),
    catchCount: Number.isInteger(value.catchCount) ? Math.max(0, Math.min(99999, value.catchCount)) : 0,
    sled: sled && { ...sled, tow: TOW_MODES.has(value.sled.tow) ? value.sled.tow : 'none',
      pitch: number(value.sled.pitch, .8), roll: number(value.sled.roll, .8), speed: number(value.sled.speed, 30),
      inventory: Object.fromEntries(['drill', 'chair', 'rod', 'bucket'].map(key => [key, value.sled.inventory?.[key] === true])) },
    vehicle: vehicle && { ...vehicle, steer: number(value.vehicle.steer, 1),
      speed: number(value.vehicle.speed, client?.identity?.helicopter ? 200/3.6 : 75/3.6),
      headlight: value.vehicle.headlight !== false,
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
    iceFish: Array.isArray(value.iceFish) ? value.iceFish.slice(-240).filter(f => f && typeof f.key === 'string' && f.key.length <= 64 && ['perch','pike','bream','burbot'].includes(f.id) && [f.x,f.y,f.z,f.scale].every(Number.isFinite) && Math.abs(f.x)<5000 && Math.abs(f.z)<5000 && Math.abs(f.y)<250 && f.scale>.1 && f.scale<3 && Array.isArray(f.q) && f.q.length===4 && f.q.every(Number.isFinite) && Math.abs(Math.hypot(...f.q)-1)<.01).map(f => ({key:f.key,id:f.id,scale:f.scale,x:f.x,y:f.y,z:f.z,q:f.q})) : [],
    fish: fish && ['perch', 'pike', 'bream', 'burbot'].includes(fish.id)
      ? { id: fish.id, scale: Math.max(.2, Math.min(3, number(fish.scale, 3) || 1)) } : null,
    tipUps: Array.isArray(value.tipUps) ? value.tipUps.slice(0, 4).filter(t =>
      t && [t.x, t.y, t.z, t.yaw].every(Number.isFinite) && Math.abs(t.x) < 5000 && Math.abs(t.z) < 5000 && Math.abs(t.y) < 250
    ).map(t => ({ x: t.x, y: t.y, z: t.z, yaw: number(t.yaw, Math.PI),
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
  return [...clients.values()].map(({ id, name, pose, riding, lastPoseAt, identity }) => ({ id, name: identity?.name || name, ...pose, admin: identity?.helicopter === true, riding, poseTime: lastPoseAt }));
}

function broadcast(data, except = null) {
  for (const ws of clients.keys()) if (ws !== except) send(ws, data);
}

let lastSnowAt = Date.now();
function updatePlayers() {
  const now = Date.now(), dt = Math.min(1, (now - lastSnowAt) / 1000);
  lastSnowAt = now;
  const active = [...clients.values()];
  const snowfall = active[0]?.pose.action?.snowfall ?? .12;
  const drift = Math.max(0, snowfall - .12) ** 1.65 * .058 * dt;
  for (const hole of holes) {
    const nearby = active.filter(c => c.pose.action?.target && Math.hypot(c.pose.action.target.x - hole.x, c.pose.action.target.z - hole.z) < .1);
    const fishing = nearby.some(c => ['waiting','bite','reeling'].includes(c.pose.phase));
    const sheltered = fishing || active.some(c => c.pose.action?.tipUps?.some(t => Math.hypot(t.x-hole.x,t.z-hole.z)<.1));
    const clearing = nearby.find(c => c.pose.phase === 'clearing');
    if (clearing) {
      hole.clearStart ??= hole.snow;
      const p = clearing.pose.action.progress;
      hole.snow = hole.clearStart * (1 - p*p*(3-2*p));
    } else {
      delete hole.clearStart;
      if (hole.snow < (fishing ? .62 : 1)) hole.snow = Math.min(fishing ? .62 : 1, hole.snow + drift * (sheltered ? .1 : 1));
    }
  }
  if (clients.size) broadcast({ type: 'players', players: players(), holes, sentAt: performance.now(), worldElapsed: worldElapsed() });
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
    const initialPose = pose(packet.pose);
    if (!initialPose) return;
    client = { id: 'mumarikha-player-' + crypto.randomUUID().replaceAll('-', '').slice(0, 20),
      name: String(packet.name || 'Рыбак').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 22) || 'Рыбак',
      identity, pose: initialPose, riding: null, lastPoseAt: performance.now() };
    clients.set(ws, client);
    send(ws, { type: 'welcome', id: client.id, helicopterAllowed: client.identity?.helicopter === true, players: players(), holes, sentAt: performance.now(), worldElapsed: worldElapsed() });
    updatePlayers();
    return;
  }
  if (packet.type === 'pose') {
    const now = performance.now();
    if (now - client.lastPoseAt < 50) return;
    const next = pose(packet.pose, client);
    if (next) { client.pose = next; client.lastPoseAt = now; }
  } else if (packet.type === 'hole') {
    const next = hole(packet.hole);
    const reason = !next ? 'invalid' : holes.length >= MAX_HOLES ? 'full' :
      Math.hypot(next.x - client.pose.x, next.z - client.pose.z) > 5 ? 'distance' :
      holes.some(old => Math.hypot(old.x - next.x, old.z - next.z) < 3) ? 'spacing' : null;
    if (reason) {
      send(ws, { type: 'rejected-hole', hole: next, reason });
      return;
    }
    holes.push(next);
    broadcast({ type: 'hole', hole: next }, ws);
  } else if (packet.type === 'snow-clear') {
    const target = packet.hole;
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.z)) return;
    const old = holes.find(item => Math.hypot(item.x - target.x, item.z - target.z) < .5);
    if (!old || Math.hypot(old.x - client.pose.x, old.z - client.pose.z) > 5) return;
    old.snow = 0;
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
