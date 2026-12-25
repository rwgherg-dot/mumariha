import { reflectGoggles } from './js/54-fisherman.js';
import { createHoliday } from './js/49-holiday.js?v=lot1';
import { createSnowTracks } from './js/44-snow-tracks.js?v=fix2';
import { createFishingMap } from './js/39-map.js?v=polish1';
import { createCatchView } from './js/31-catch.js?v=polish1';
import { createCampLights } from './js/30-lighting.js?v=holiday1';
import * as THREE from 'three';
import { createWorld } from './js/04-world.js?v=fix2';
import { createPlayer, createRemotePlayers } from './js/08-player.js?v=fix2';
import { createPublicMultiplayer } from './js/26-public-network.js?v=polish1';
import { createTransport } from './js/11-transport.js?v=fix2';
import { createFishing, createRemoteTipUps, createRemoteFishModel } from './js/06-fishing.js?v=fix2';
import { createEquipment } from './js/10-equipment.js?v=fix2';
import { createNPCs } from './js/09-fishermen.js?v=polish1';
import { createGameAudio } from './js/16-audio.js?v=hook1';
import { createStorage } from './js/17-storage.js?v=polish1';
import { createAccount } from './js/24-account.js?v=polish1';
import { createUI, bindTouch } from './js/15-ui.js?v=fix2';
import { createMarketUI } from './js/23-market-ui.js?v=kit1';
import { createAdminControls } from './js/28-admin.js?v=adminpanel1';
import { createAdminHelicopter } from './js/27-helicopter.js?v=polish1';
import { spawnPoint } from './js/18-shoreline.js';

import { createGraphics } from './js/33-graphics.js?v=polish1';

import { createAdminPanel } from './js/34-admin-panel.js?v=snowstorm1';

const find = (id) => document.getElementById(id);
const canvas = find('viewport');
const root = find('game');
const ui = createUI(document);
const storage = createStorage();
const account = createAccount(document, storage);
const marketUI = createMarketUI(document,storage,closeMarket);
const menuBalances = document.querySelectorAll('[data-menu-balance]');
const formatMoney = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
function updateMenuBalance() {
  const cash = Number(storage.state.market?.cash || 0);
  const label = formatMoney.format(Number.isFinite(cash) ? cash : 0);
  for (const element of menuBalances) element.textContent = label;
}
window.addEventListener('account-profile-updated', updateMenuBalance);
updateMenuBalance();
let marketReturn = 'playing';
let holidayReturn='playing';
function openHoliday(atTree=false) {
  holidayReturn=screen;
  changeScreen('holiday');
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  game.holiday.open(atTree);
}
function closeHoliday() {
  if(screen==='holiday') changeScreen(holidayReturn);
}
find('open-styles').onclick=()=>openHoliday();
const volume = find('volume');
const sensitivity = find('sensitivity');
const travelHint = find('travel-hint');
let game;
const graphics = createGraphics(() => {
  if (!game) return;
  graphics.apply(game);
  resize();
});
let screen = 'site';
let adminReturn = 'playing';
const desk = createAdminPanel(() => game, () => changeScreen(adminReturn), () => changeScreen('playing'));
function openAdmin() {
  if (!game?.admin.allowed || !['playing','pause'].includes(screen)) return;
  adminReturn = screen;
  changeScreen('admin');
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}
find('admin-menu').addEventListener('click', openAdmin);
let resumeScreen = 'start';
let journalReturn = 'pause';
let fishReturn = 'pause';
let accountReturn = 'start';
let recordsReturn = 'start';
let roomsReturn = 'start';
const tutorialKey = 'mumarikha.tutorial.complete';
const tutorialSteps = [
  'Двигайся джойстиком, а для обзора проводи пальцем по экрану. На компьютере используй WASD и мышь. Кнопка действия меняется, когда ты смотришь на предмет.',
  'Подойди к корыту и открой снасти. Возьми все снасти сразу. На льду открой Q, положи всё кроме бура на снег и пробури лунку. Положи бур, возьми удочку и сядь на стул (R). Забрось удочку (F), коротко качни приманку и выдержи паузу. Кивок резко согнулся или поднялся — подсекай пробелом или кнопкой «Подсечь». У лунки можно поставить жерлицу или прикормить рыбу.',
  'После вываживания положи рыбу на лёд (E) или встань (R) и отнеси в корыто (E). Поднять рыбку можно наведением и V. Продать улов можно у приёмщика в ларьке «Приём рыбы» на берегу. Посмотри на него и нажми кнопку действия или E. Выбери рыбу или продай весь улов — деньги попадут на баланс.',
  'За снастями подойди к продавцу в ларьке «Рыболовные снасти». Открой магазин кнопкой действия или E, выбери категорию и товар, затем нажми «Купить». Купленные снасти можно выбрать, посмотрев на ящик с приманками и открыв его (V). Дополнительные действия находятся в меню паузы.',
];
let tutorialIndex = 0;
let tutorialReturn = 'playing';
let touchDrilling = false;
let spaceDrilling = false;
let roomState = { phase: 'offline', peers: [] };
const roomInvite = find('room-invite');
const siteMode = false;
find('back').hidden = !siteMode;

function resize() {
  if (!game || root.hidden) return;
  let width = root.clientWidth;
  let height = root.clientHeight;
  if (width < 1 || height < 1) return;
  const portrait = graphics.portrait && root.classList.contains('clean-view');
  if (portrait) {
    const unit = Math.max(1, Math.floor(Math.min(width / 9, height / 16)));
    width = unit * 9;
    height = unit * 16;
  }
  canvas.style.width = portrait ? width + 'px' : '';
  canvas.style.height = portrait ? height + 'px' : '';
  canvas.style.margin = portrait ? 'auto' : '';
  const ratio = graphics.pixelRatio(width, height);
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)
      || game.renderer.getPixelRatio() !== ratio) {
    game.renderer.setDrawingBufferSize(width, height, ratio);
  }
  game.world.setViewportHeight(canvas.height);
  game.camera.aspect = width / height;
  game.camera.updateProjectionMatrix();
}

function stopControls() {
  touchDrilling = false;
  spaceDrilling = false;
  game?.player.resetInput();
  game?.fishing.setReeling(false);
  game?.fishing.setJigging?.(false);
  game?.transport.setBrake(false);
  game?.helicopter.setVertical(0);
  game?.admin.stop();
  game?.audio.setMovementSound(null);
  resetTouch();
}

function changeScreen(next) {
  if (next === 'admin' && !game?.admin.allowed) return;
  if (screen === 'admin' && next !== 'admin') desk.hide();
  updateMenuBalance();
  if (screen === 'market' && next !== 'market') {marketUI.hide();game?.equipment.closeBox();game?.equipment.syncFish(storage.state.market.unsold,createRemoteFishModel);}
  if(next!=='playing'&&next!=='market')game?.equipment.closeBox();
  if (screen === 'playing' && next !== 'playing') {stopControls();game?.equipment.clearAim();game?.fishing.clearFishAim();}
  const menuBackground = next === 'pause' || next === 'settings' || next === 'graphics' || next === 'catch'
    || (next === 'records' && recordsReturn === 'pause')
    || (next === 'account' && accountReturn === 'pause')
    || (next === 'rooms' && roomsReturn === 'pause')
    || (next === 'journal' && ['pause', 'catch'].includes(journalReturn))
        || (next === 'fish' && fishReturn === 'pause')
    || (next === 'tutorial' && tutorialReturn === 'settings')
    || (next === 'actions' && screen === 'pause')
    || (next === 'holiday' && holidayReturn === 'pause')
    || (next === 'market' && marketReturn === 'pause');
  root.classList.toggle('menu-background', menuBackground);
  screen = next;
  if(next !== 'playing') setCleanView(false);
  ui.show(next);
  if (next === 'admin') desk.show();
  if (screen === 'gear') updateGear();
  if (screen === 'drink') updateThermos();
  if (screen === 'journal') ui.renderJournal(storage.state);
    if (screen === 'fish') { ui.selectFishTab('forecast'); ui.renderFish(storage.state); refreshForecast(); }
  if (screen === 'catch') ui.renderSession(game.session.catches);
  game?.audio.setMuted(screen !== 'playing');
  if (game && screen==='playing') game.holiday.update(game.player.position,true);
}

function launch() {
  ui.showGame();
  if (game) {
    resize();
    changeScreen(resumeScreen);
    return;
  }
  changeScreen('loading');
  try {
    game = buildGame();
    graphics.apply(game);
    resize();
    if (account.hasAccount()) changeScreen('start');
    else {
      accountReturn = 'start';
      changeScreen('account');
      account.show({ welcome: true });
    }
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    find('loading-message').textContent = 'Не удалось запустить 3D-сцену. Проверь, что в браузере включён WebGL 2.';
  }
}

function home() {
  if (game) {
    resumeScreen = screen === 'start' || screen === 'catch' ? screen : 'pause';
    stopControls();
    game.audio.setMuted(true);
  }
  screen = 'site';
  ui.showSite();
}

function buildGame() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: graphics.antialias, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.045, 2000);
  const world = createWorld(scene);
  const snowTracks=createSnowTracks(scene,world);
  const catchView = createCatchView();
  const campLights = createCampLights(scene,world,storage);
  const audio = createGameAudio();
  const player = createPlayer(scene, camera, canvas);
 const spawn = world.getSpawnPoint();
  player.position.copy(spawn);
  player.face(world.parkingYaw,.22);
  const equipment = createEquipment(scene, world, spawn);
  const npc = createNPCs(scene, world, spawn);
  const session = { catches: [], warmth: 0.85, servings: 5 };
  const fishingMap = createFishingMap(scene,world,storage,ui.toast);
  const fishing = createFishing(scene, {
    waterFX:world.waterFX,
    inHotspot: fishingMap.inside,
    inDeepZone: fishingMap.insideDeep,
    canDrill: (x, z) => world.canDrill(x, z) && !npc.isOccupied(x, z),
    setBore: world.setBore,
    depthAt: world.depthAt,
    surfaceHeight: world.surfaceHeight,
    loadout: storage,
    heldFishAnchor: player.getHeldFishAnchor(),
    audio,
    onEvent(event) {
      if (event.type === 'hole') game?.network.shareHole(event.hole);
      if (event.type === 'hole-cleared') game?.network.shareSnowClear(event.hole);
      if (event.type === 'landed' && event.fish) {
        // Landing a fish frees the rod hand; the rod stays by the fishing spot.
        if(equipment.carries('rod'))equipment.place('rod',player.position,player.getForward(new THREE.Vector3()),fishing.state.activeHole?.position);
        catchView.show(event.fish,world.state.time,storage.state.species[event.fish.id]);
        changeScreen('specimen');
        account.record(event.fish);
      }
      if (event.type === 'catch' && event.fish) {
        const saved = storage.addCatch(event.fish);
        if (saved) {session.catches.push(saved);equipment.tagFish(storage.state.fishCount);}
      }
      if (event.message) ui.toast(event.message, event.type === 'catch' ? 4700 : 3000);
    },
  });

  const remotePlayers = createRemotePlayers(scene);
  const remoteTipUps = createRemoteTipUps(scene);
  const transport = createTransport(scene, world, spawn, player, equipment, remotePlayers, ui.toast);
  const helicopter = createAdminHelicopter(scene, world, player, ui.toast);
  const admin = createAdminControls(storage, player, transport, helicopter, ui.toast, openAdmin);
  const holiday=createHoliday(scene,world,storage,account,audio,ui.toast,closeHoliday,updateMenuBalance);
  const network = createPublicMultiplayer({
    onTree:holiday.receive,
    getToken: () => account.sessionToken(),
    onPermissions(allowed) {
      admin.setAllowed(allowed);
      if (!allowed) {
        if (screen === 'admin') changeScreen(adminReturn);
        desk.reset();
      }
    },
    onAdmin: desk.receive,
    onFishingRules: fishing.setFishingRules,
    onServerTime: fishingMap.setServerTime,
    onState(state) {
      holiday.connected(state.phase==='joined');
      roomState = state;
      if (state.phase !== 'joined') fishing.setNetworkSnow(false);
      const labels = { offline: 'Нет соединения с общим сервером.', connecting: 'Подключение к общему серверу…', joined: 'Подключено к общему серверу.', error: 'Не удалось подключиться к общему серверу.' };
      find('room-status').textContent = state.message || labels[state.phase] || '';
      for (const label of document.querySelectorAll('[data-online-status]')) label.textContent = 'Общий сервер: ' + (state.phase === 'joined' ? 'онлайн · игроков ' + state.peers.length : state.message || labels[state.phase] || 'подключение');
      find('room-players').textContent = state.peers?.length ? 'В комнате: ' + state.peers.map(p => p.name).join(', ') : '';
      find('room-copy').hidden = !state.inviteUrl || !['hosting', 'joined'].includes(state.phase);
      find('room-leave').hidden = !['hosting', 'joined', 'connecting'].includes(state.phase);
      find('room-create').disabled = find('room-join').disabled = state.phase === 'connecting' || state.phase === 'joined';
      if (state.inviteUrl && ['hosting', 'joined'].includes(state.phase)) roomInvite.value = state.inviteUrl;
      if (state.phase === 'error') ui.toast(state.message || 'Ошибка подключения к комнате');
    },
    onSnowState(holes) { fishing.applyNetworkSnow(holes); },
    onWorldClock(elapsed, shift, override) { world.setNetworkClock(elapsed, shift, override); },
    onRoster(roster, id, now, clockOffset) {
      if (admin.allowed) desk.roster(roster, id);
      helicopter.roster(roster);
      fishing.setRemoteTipUps(roster);
      transport.setRoster(roster, id, now, clockOffset);
    },
    onRide(owner) { transport.setPassenger(owner); },
    onRideDenied() { ui.toast('Корыто занято, движется или слишком далеко'); },
    onHole(hole) { return fishing.addRemoteHole(hole); },
    onHoleRemoved(hole){fishing.removeRemoteHole(hole);},
    onSnowClear(hole) { fishing.clearRemoteSnow(hole); },
    onRejectedHole(hole, reason) {
      fishing.rejectRemoteHole(hole);
      const messages = { spacing: 'До другой лунки должно быть не меньше 3 м', full: 'На сервере достигнут лимит лунок', distance: 'Сервер ещё не получил твоё положение. Попробуй снова.', invalid: 'Не удалось сохранить лунку на сервере' };
      ui.toast(messages[reason] || 'Сервер не подтвердил лунку. Попробуй снова.');
    },
    onLeave() { remotePlayers.clear(); world.clearNetworkWeather(); },
    getHoles() { return fishing.getHoles(); },
  });
  applySettings(player, audio);
  return {
    renderer, scene, camera, world, catchView, campLights, audio, player, equipment, npc, fishing, session, spawn, network, transport, remoteTipUps, helicopter, admin,
    fishingMap,snowTracks,holiday,
    traders: [
      {kind:'tree',model:holiday.tree},
      {kind:'radio',model:holiday.radio},
      { kind:'map', model:fishingMap.seller },
      { kind: 'fish', model: scene.getObjectByName('fish-trader') },
      { kind: 'shop', model: scene.getObjectByName('tackle-trader') },
    ],
    rodTip: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    previousTime: null,
    iceSoundAt: 0,
  };
}

function applySettings(player, audio) {
  const { volume: level, sensitivity: sense } = storage.state.settings;
  volume.value = Math.round(level * 100);
  sensitivity.value = Math.round(sense * 100);
  find('volume-value').value = volume.value + '%';
  find('sensitivity-value').value = sensitivity.value + '%';
  player?.setSensitivity(sense);
  audio?.setVolume(level);
}

function showTutorial(from) {
  tutorialReturn = from;
  tutorialIndex = 0;
  updateTutorial();
  changeScreen('tutorial');
}

function updateTutorial() {
  find('tutorial-step').textContent = `${tutorialIndex + 1} / ${tutorialSteps.length}`;
  find('tutorial-text').textContent = tutorialSteps[tutorialIndex];
  find('tutorial-next').textContent = tutorialIndex === tutorialSteps.length - 1 ? 'Готово' : 'Далее';
}

function finishTutorial() {
  try { localStorage.setItem(tutorialKey, '1'); } catch {}
  changeScreen(tutorialReturn);
}

function newSession(reset) {
  if (!game) return;
  game.audio.unlock();
  if (reset) {
    game.campLights.reset();
    game.helicopter.reset();
    game.transport.reset();
    game.fishing.reset();
    game.equipment.reset(game.spawn);
    game.world.reset();
    game.snowTracks.reset();
    game.npc.reset();
    game.player.position.copy(game.spawn);
    game.player.face(game.world.parkingYaw,.22);
    game.session.catches = [];
    game.session.warmth = .85;
    game.session.servings = 5;
  }
  game.equipment.syncFish(storage.state.market.unsold,createRemoteFishModel);
  game.sessionStarted=true;
  game.network.connect(account.playerName());
  let seenTutorial = false;
  try { seenTutorial = localStorage.getItem(tutorialKey) === '1'; } catch {}
  if (seenTutorial) changeScreen('playing');
  else showTutorial('playing');
}

const GEAR_LABELS={drill:'Ледобур',chair:'Стул',rod:'Удочка',box:'Ящик с приманками'};
function gearAccess() {
  const phase=game.fishing.state.phase;
  return {near:phase==='idle'&&game.equipment.canAccess(game.player.position),busy:!['idle','seated'].includes(phase)};
}
function updateGear() {
  const {near,busy}=gearAccess();
  ui.updateGear(game.equipment.state,near,busy);
}
function handsFree() {return game.equipment.canUse()&&game.fishing.state.phase!=='holding';}
function needFreeHands() {ui.toast('Освободи руки: разложи снаряжение через Q или отпусти верёвку (G)');}
function aimInteraction(phase=game.fishing.state.phase){
  const {equipment,fishing,player,camera}=game;
  equipment.aim(camera,player.position,phase);
  fishing.aimIceFish(camera,player.position,['idle','seated'].includes(phase));
  if(fishing.aimedIceFish&&fishing.fishAimDistance<equipment.aimDistance)equipment.clearAim();
  else if(equipment.aimed)fishing.clearFishAim();
}
function gearTarget(state) {
  const {equipment,player,fishing}=game;
  if(!['idle','seated'].includes(state.phase))return null;
  const item=equipment.aimed,fish=fishing.aimedIceFish;
  const putDown={code:'KeyQ',label:'Разложить снасти'};
  const flag=state.nearTipUp?.ready?{code:'KeyT',label:'Подсечь жерлицу'}:null;
  if(fish)return {code:'KeyV',label:'Поднять · '+fish.name,secondary:flag|| (equipment.hasHeld?putDown:null)};
  if(item==='box')return {code:'KeyV',label:'Открыть ящик с приманками',secondary:state.phase==='idle'&&equipment.state.locations.box==='ground'&&equipment.state.tow!=='hand'?{code:'KeyI',label:'Поднять ящик'}:flag|| (equipment.hasHeld?putDown:null)};
  if(item&&(state.phase==='idle'||item==='rod'&&state.phase==='seated'))return {code:'KeyV',label:'Поднять · '+GEAR_LABELS[item],secondary:flag|| (equipment.hasHeld?putDown:null)};
  if(state.phase==='idle'&&equipment.held.length>1)return {code:'KeyQ',label:'Разложить снасти · '+equipment.held.length+'/4',secondary:equipment.carries('chair')?{code:'KeyR',label:'Поставить стул'}:null};
  if(state.phase==='idle'&&equipment.carries('chair'))return {code:'KeyE',label:'Поставить стул'};
  if(state.phase==='idle'&&equipment.carries('box'))return {code:'KeyE',label:'Поставить ящик'};
  if(state.phase==='idle'&&equipment.canUse('rod')&&equipment.nearChair(player.position)&&state.nearHole)
    return {code:'KeyR',label:'Сесть',secondary:putDown};
  if(state.phase==='idle'&&equipment.carries('rod'))return putDown;
  return null;
}
function nearPlacementHole(){
  const state=game.fishing.state;
  return state.activeHole?.position??state.nearHole?.position??null;
}
function placeHeld(id) {
  const {equipment,player,forward}=game;
  const phase=game.fishing.state.phase;
  if(phase!=='idle'&&phase!=='seated')return ui.toast('Сначала подними снасть или закончи действие');
  if(equipment.place(id,player.position,player.getForward(forward),nearPlacementHole()))ui.toast(GEAR_LABELS[id]+' на снегу');
}
function useBox() {
  const {equipment,fishing,player}=game;
  if(!['idle','seated'].includes(fishing.state.phase))return ui.toast('Сначала подними снасть');
  if(equipment.aimed!=='box')return ui.toast('Посмотри на ящик с приманками');
  if(!equipment.boxNearby(player.position))return ui.toast('Подойди к ящику ближе');
  if(!equipment.canUse()&&!equipment.canUse('rod'))return needFreeHands();
  equipment.openBox();
}
function takeAimedBox(){
  const {equipment,fishing}=game;
  if(fishing.state.phase!=='idle')return ui.toast('Сначала встань');
  aimInteraction();
  if(equipment.aimed!=='box'||equipment.state.locations.box!=='ground')return ui.toast('Посмотри на ящик на снегу');
  if(equipment.pickup('box').ok)ui.toast('Ящик в руках · Q — разложить снасти');
  else needFreeHands();
}
function interactObject(){
  const {fishing,equipment,player,world,forward}=game;
  if(fishing.state.phase==='holding'){
    fishing.dropCatch(player.position,player.getForward(forward),world.surfaceHeight);return;
  }
  if(!['idle','seated'].includes(fishing.state.phase))return;
  aimInteraction();
  if(fishing.aimedIceFish){
    if(!handsFree())return needFreeHands();
    fishing.pickUpFish(player.position);return;
  }
  const item=equipment.aimed;
  if(item==='box'){useBox();return;}
  if(item){
    if(equipment.state.tow==='hand')return needFreeHands();
    if(equipment.pickup(item).ok)ui.toast(GEAR_LABELS[item]+' в руках');
    return;
  }
  ui.toast('Наведи прицел на снасть или рыбу');
}
function sit() {
  const {equipment,fishing,player,forward,world}=game;
  const state=fishing.state;
  if(state.phase==='holding'||state.phase!=='idle'){fishing.toggleSeat(player.position);return;}
  if(equipment.carries('chair')){
    placeHeld('chair');return;
  }
  if(!equipment.canUse()&&!equipment.canUse('rod'))return needFreeHands();
  if(!equipment.nearChair(player.position))return ui.toast('Поставь стул рядом с лункой');
  const loc=equipment.chairPosition();
  // Check the actual chair position, not any distant item marked as owned.
  if(!state.nearHole||Math.hypot(loc.x-state.nearHole.position.x,loc.z-state.nearHole.position.z)>2.0)return ui.toast('Поставь стул ближе к лунке');
  player.relocate(loc.x,world.surfaceHeight(loc.x,loc.z),loc.z);
  fishing.toggleSeat(player.position);
}
function gearMenuOrPlace() {
  const {equipment,player,fishing,camera}=game;
  const phase=fishing.state.phase;
  if(phase==='holding')return ui.toast('Рыба в руках — отнеси её в корыто');
  if(phase!=='idle'&&phase!=='seated')return ui.toast('Сначала закончи действие');
  if(equipment.hasHeld||phase==='idle'&&equipment.canAccess(player.position)){changeScreen('gear');return;}
  ui.toast('Подойди к корыту или наведи прицел на снасть на снегу');
}

function updateThermos() {
  ui.updateThermos(game.session.servings, game.session.warmth, game.npc.nearby(game.player.position));
}

function toggleRope() {
  if (game.transport.useRope()) return;
  const result = game.equipment.toggle(game.player.position);
  if (!result.ok) ui.toast(result.reason==='hands'?'Сначала освободи руки':'Подойди ближе к корыту');
  if (screen === 'gear') {
    updateGear();
    if (result.ok) changeScreen('playing');
  }
  if (result.ok) ui.toast(result.attached ? 'Верёвка в руке' : 'Корыто оставлено на льду');
}

function offerOrDrink(offer) {
  if (game.session.servings <= 0) return;
  if (offer) {
    const reply = game.npc.interact(game.player.position, 'thermos');
    if (!reply) return;
    ui.toast(reply.name + ' · ' + reply.message);
  } else {
    game.session.warmth = Math.min(1, game.session.warmth + 0.41);
    ui.toast('Горячий чай согревает');
  }
  game.session.servings--;
  changeScreen('playing');
}

function aimedTrader(phase = game.fishing.state.phase) {
  if (game.transport.mode() || phase !== 'idle' || game.equipment.aimed || game.fishing.aimedIceFish) return '';
  const { x,z } = game.player.position;
  const direction = game.player.getForward(game.forward);
  let closest = 4.1;
  let kind = '';
  for (const stand of game.traders) {
    if (!stand.model) continue;
    const dx = stand.model.position.x-x;
    const dz = stand.model.position.z-z;
    const distance = Math.hypot(dx,dz);
    if (distance >= closest || direction.x*dx+direction.z*dz < distance*.73) continue;
    closest = distance;
    kind = stand.kind;
  }
  return kind;
}

function closeMarket() { game?.equipment.closeBox();changeScreen(marketReturn); }

function openMarket(kind, from) {
  marketReturn = from;
  changeScreen('market');
  marketUI.open(kind);
}

function touchHoleAction(state) {
  if (state.nearTipUp?.ready) return { code: 'KeyT', label: 'Подсечь жерлицу' };
  const feed = state.canFeed ? { code: 'Feed', label: 'Прикормить' } : null;
  if (state.nearTipUp) return { code: 'KeyT', label: 'Снять жерлицу', feed };
  if (state.snowBlocked) return { code: 'KeyE', label: 'Расчистить' };
  return {
    code: 'KeyF', label: 'Забросить',
    secondary: { code: 'KeyT', label: `Поставить жерлицу ${state.tipUpCount}/${state.tipUpLimit}` },
    feed,
  };
}

function touchAction(state, trader) {
  const { player, equipment, transport } = game;
  const phase = state.phase;
  const mode = transport.mode();
  if (mode === 'driver') {
    const stopped = Math.round(Math.abs(transport.getVehicleSpeed()) * 3.6) === 0;
    return { code: 'Space', label: 'Тормоз', secondary: stopped ? {code:'KeyM',label:'Слезть'} : null };
  }
  if (mode === 'passenger') return { code: 'KeyX', label: 'Слезть' };

  if (trader==='tree' || trader==='radio') return {code:'KeyE',label:game.holiday.label(trader)};
  if (trader==='map') return {code:'KeyE', label:game.fishingMap.actionLabel()};
  if (trader) return { code: 'KeyE', label: trader === 'fish' ? 'Продать' : 'Магазин' };
  
  if (phase === 'holding') return state.seated?{code:'KeyE',label:'Положить рыбу на лёд',secondary:{code:'KeyR',label:'Встать'}}:
    equipment.canAccess(player.position)?{code:'KeyE',label:'Положить в корыто',secondary:{code:'KeyV',label:'На лёд'}}:{code:'KeyE',label:'Положить рыбу на лёд'};
  if (phase === 'drilling') {
    return { code: 'DrillTurn', label: 'Бурить', secondary: { code: 'CancelDrill', label: 'Отменить' } };
  }
  if (phase === 'clearing' || state.landing) return null;
  if (phase === 'reeling') return { code: 'Space', label: 'Подматывать' };
  if (phase === 'waiting' || phase === 'bite') {
    return {
      code: 'KeyC', label: 'Играть',
      secondary: { code: 'KeyF', label: 'Поднять снасть' },
      feed: state.canFeed ? { code: 'Feed', label: 'Прикормить' } : null,
    };
  }
  const gear=gearTarget(state);
  if(gear)return gear;
  if ((phase === 'idle' || phase === 'seated') && state.nearTipUp) return touchHoleAction(state);
  
  if (phase === 'seated') return equipment.canUse('rod')?touchHoleAction(state):{code:'KeyR',label:'Встать'};
  if(equipment.canUse('drill'))return {code:'KeyE',label:state.snowBlocked?'Расчистить':'Бурить',secondary:{code:'KeyQ',label:'Положить бур'}};

  const position = player.position;
  const forward = player.getForward(game.forward);
  const targets = [];
  function add(point, target) {
    if (!point) return;
    const dx = point.x - position.x;
    const dz = point.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > .2 && (dx * forward.x + dz * forward.z) / distance < .55) return;
    targets.push({ ...target, distance });
  }
  const transportTarget = transport.touchTarget(forward);
  if (transportTarget) targets.push(transportTarget);
  if (state.nearHole) add(state.nearHole.position, state.snowBlocked||state.nearTipUp?touchHoleAction(state):{code:'KeyT',label:'Поставить жерлицу',feed:state.canFeed?{code:'Feed',label:'Прикормить'}:null});
  if (equipment.canAccess(position)) add(equipment.state, { code: 'KeyQ', label: 'Снасти' });
  targets.sort((a, b) => a.distance - b.distance);
  return targets[0] || null;
}

function interact() {
  const {fishing,player,forward,equipment,camera}=game;
  const state=fishing.state;
  if(state.phase==='holding'){
    if(!state.seated&&equipment.canAccess(player.position)){fishing.depositCatch(equipment.storeFish);return;}
    fishing.dropCatch(player.position,player.getForward(forward),game.world.surfaceHeight);return;
  }
  if(state.phase==='drilling'){fishing.cancelDrill();return;}
  if(!['idle','seated'].includes(state.phase))return;
  aimInteraction();
  const trader=aimedTrader();
  if(trader==='tree'){openHoliday(true);return;}
  if(trader==='radio'){game.holiday.toggleRadio();return;}
  if(trader==='map'){game.fishingMap.buy();updateMenuBalance();return;}
  if(trader){openMarket(trader,'playing');return;}
  if(state.phase==='idle'&&equipment.held.length===1&&['chair','box','rod'].includes(equipment.held[0])){placeHeld(equipment.held[0]);return;}
  if((handsFree()||equipment.canUse('drill'))&&fishing.clearSnow(player.position))return;
  if(state.nearTipUp)return ui.toast('Жерлица · T');
  if(equipment.aimed||fishing.aimedIceFish)return ui.toast('Взаимодействовать с предметом · V');
  if(state.phase==='seated')return;
  if(!equipment.carries('drill'))return ui.toast(equipment.hasHeld?'Разложи снасти через Q':'Возьми ледобур из корыта · Q');
  if(!equipment.canUse('drill'))return ui.toast('Для бурения оставь в руках только ледобур · Q');
  fishing.drill(player.position,player.getForward(forward));
}

function cast() {
  const {fishing,equipment,player}=game;
  if(['waiting','bite'].includes(fishing.state.phase)){fishing.cast(player.position);return;}
  if(!['idle','seated'].includes(fishing.state.phase))return;
  if(!equipment.carries('rod'))return ui.toast('Возьми удочку в руки');
  if(!equipment.canUse('rod'))return ui.toast('Для рыбалки оставь в руках только удочку · Q');
  if(fishing.state.phase==='idle'){sit();if(fishing.state.phase!=='seated')return;}
  fishing.cast(player.position);
}

function say() {
  const reply = game.npc.interact(game.player.position);
  ui.toast(reply ? reply.name + ' · ' + reply.message : 'Подойди к рыбаку у берега');
}

const actions = {
  KeyY: () => ui.toast(game.campLights.use(game.player,game.camera,game.fishing.state,false)),
  KeyU: () => ui.toast(game.campLights.use(game.player,game.camera,game.fishing.state,true)),
  KeyE: interact,
  KeyF: cast,
  KeyZ: () => game.fishing.adjustDepth(),
  ArrowUp: () => game.fishing.adjustDepth(1),
  ArrowDown: () => game.fishing.adjustDepth(-1),
  KeyR: sit,
  KeyT: () => {if(!handsFree())return needFreeHands();game.fishing.toggleTipUp(game.player.position);},
  Feed: () => {if(!handsFree()&&!game.equipment.canUse('rod'))return needFreeHands();game.fishing.feed(game.player.position);},
  CancelDrill: () => game.fishing.cancelDrill(),
  KeyC: () => {
    const phase = game.fishing.state.phase;
    if (phase === 'waiting' || phase === 'bite') game.fishing.setJigging?.(true);
    else actions.Feed();
  },
  KeyV: () => {
    if (game.transport.mode()==='driver') {game.admin.setWheelie(true);return;}
    interactObject();
  },
  KeyI:takeAimedBox,
  KeyH: () => {
    if (game.helicopter.active || (game.admin.allowed && game.helicopter.canBoardHere() && !game.transport.mode() && game.fishing.state.phase==='idle')) {
      game.helicopter.toggle(!game.transport.mode() && game.fishing.state.phase==='idle');
    } else changeScreen('drink');
  },
  Thermos: () => changeScreen('drink'),
  KeyB: say,
  KeyQ: gearMenuOrPlace,
  KeyG: () => { if (game.fishing.state.phase === 'idle') toggleRope(); },
  KeyP: () => game.admin.toggleDance(),
  KeyL: () => {
    if (game.transport.mode() === 'driver') {
      const on = game.transport.toggleHeadlight();
      ui.toast(on ? 'Фары включены' : 'Фары выключены');
    }
  },
  HitchSled: () => {
    if (game.transport.canHitchAimed(game.camera)) game.transport.useRope();
  },
  KeyM: () => {
    if (game.fishing.state.phase === 'idle'&&!game.equipment.hasHeld) game.transport.useVehicle();
    else ui.toast(game.equipment.hasHeld?'Сначала положи снасти':'Сначала закончи рыбалку и встань');
  },
  KeyX: () => {
    if (game.fishing.state.phase === 'idle'&&!game.equipment.hasHeld) game.transport.useSeat(game.network);
    else ui.toast(game.equipment.hasHeld?'Сначала положи снасти':'Сначала закончи рыбалку и встань');
  },
  KeyN: () => {if(!game.fishingMap.switchTarget())ui.toast('Нужны обе карты: трофейная и глубинная');},
  KeyJ: () => openJournal('playing'),
  Tab: () => changeScreen('actions'),
  Space: () => {
    if (game.helicopter.active) { game.helicopter.setVertical(1); return; }
    if (game.transport.mode() === 'driver') { game.transport.setBrake(true); return; }
    game.fishing.hook();
    game.fishing.setReeling(true);
  },
  DrillTurn: () => { touchDrilling = game.fishing.state.phase === 'drilling'; },
};

function press(code) {
  if (screen !== 'playing' || !actions[code]) return;
  if (game.helicopter.active && !['KeyH', 'Space', 'Tab'].includes(code)) return;
  const mode = game.transport.mode();
if (mode && code !== 'KeyN' && code !== 'Tab' && code !== 'KeyM' && code !== 'KeyX' && !(mode === 'driver' && (code === 'KeyG' || code === 'KeyL' || code === 'KeyV' || code === 'HitchSled' || code === 'Space'))) return;
  game.audio.unlock();
  actions[code]();
}

function release(code) {
  if (code === 'KeyV') game?.admin.setWheelie(false);
  if (code === 'DrillTurn') touchDrilling = false;
  if (code === 'KeyC') game?.fishing.setJigging?.(false);
  if (code === 'Space') {
    game?.helicopter.setVertical(0);
    spaceDrilling = false;
    game?.fishing.setReeling(false);
    game?.transport.setBrake(false);
  }
}

function openJournal(from) {
  journalReturn = from;
  changeScreen('journal');
}
let forecastUpdatedAt=-Infinity;
function refreshForecast(now=performance.now()){
  if(!game)return;
  const {world,fishing,player}=game;
  const weather=world.state;
  ui.renderForecast(fishing.getForecast(player.position,weather,find('forecast-method').value,find('forecast-preview').value),weather,[60,180].map(seconds=>({seconds,weather:world.weatherForecast(seconds)})));
  forecastUpdatedAt=now;
}
function openFish(from) {
  fishReturn = from;
  changeScreen('fish');
}

function escape() {
  if (screen === 'admin') changeScreen(adminReturn);
  else if (screen === 'holiday') closeHoliday();
  else if (screen === 'market') closeMarket();
  else if (screen === 'playing') changeScreen('pause');
  else if (screen === 'graphics') changeScreen('settings');
  else if (screen === 'settings') changeScreen('pause');
  else if (screen === 'account') changeScreen(accountReturn);
  else if (screen === 'records') changeScreen(recordsReturn);
  else if (screen === 'tutorial') finishTutorial();
  else if (screen === 'journal') changeScreen(journalReturn);
      else if (screen === 'fish') changeScreen(fishReturn);
  else if (screen === 'rooms') changeScreen(roomsReturn);
  else if (['gear', 'drink', 'actions', 'pause', 'specimen'].includes(screen)) changeScreen('playing');
  else if (screen !== 'site' && siteMode) home();
}

const resetTouch = bindTouch(document, {
  move: (x, z) => game?.player.setTouchMove(x, z),
  look: (x, y) => game?.player.look(x, y),
  press,
  release,
  active: () => screen === 'playing',
});

for (const button of document.querySelectorAll('[data-rooms]')) button.addEventListener('click', () => {
  roomsReturn = screen === 'start' ? 'start' : 'pause';
  changeScreen('rooms');
});
for (const button of document.querySelectorAll('[data-account]')) button.addEventListener('click', () => {
  accountReturn = screen === 'start' ? 'start' : 'pause';
  changeScreen('account');
  account.show();
});
find('account-back').addEventListener('click', () => changeScreen(accountReturn));
for (const button of document.querySelectorAll('[data-records]')) button.addEventListener('click', () => {
  recordsReturn = screen === 'start' ? 'start' : 'pause';
  changeScreen('records');
  account.showRecords();
});
find('records-back').addEventListener('click', () => changeScreen(recordsReturn));
find('room-back').addEventListener('click', () => changeScreen(roomsReturn));
const connectPublicRoom=()=>game?.network.connect(account.hasAccount()?account.playerName():find('room-name').value);
find('room-create').addEventListener('click',connectPublicRoom);
find('room-join').addEventListener('click',connectPublicRoom);
find('room-leave').addEventListener('click', () => game.network.leave());
find('room-copy').addEventListener('click', async () => {
  const link = roomState.inviteUrl;
  if (!link) return;
  try { await navigator.clipboard.writeText(link); find('room-status').textContent = 'Ссылка скопирована. Отправь её другу.'; }
  catch { roomInvite.value = link; roomInvite.focus(); roomInvite.select(); find('room-status').textContent = 'Выдели и скопируй ссылку из поля выше.'; }
});

for (const button of document.querySelectorAll('[data-launch]')) button.addEventListener('click', launch);
find('back').addEventListener('click', home);
find('start').addEventListener('click', () => newSession(false));
find('again').addEventListener('click', () => newSession(true));
find('pause').addEventListener('click', () => changeScreen('pause'));
find('resume').addEventListener('click', () => changeScreen('playing'));
find('graphics-open').addEventListener('click', () => changeScreen('graphics'));
find('graphics-back').addEventListener('click', () => changeScreen('settings'));
find('settings').addEventListener('click', () => changeScreen('settings'));
find('tutorial-open').addEventListener('click', () => showTutorial('settings'));
find('tutorial-skip').addEventListener('click', finishTutorial);
find('tutorial-next').addEventListener('click', () => {
  if (tutorialIndex === tutorialSteps.length - 1) finishTutorial();
  else { tutorialIndex++; updateTutorial(); }
});
find('pause-actions').addEventListener('click', () => changeScreen('actions'));
find('journal').addEventListener('click', () => openJournal('pause'));
find('fish').addEventListener('click', () => openFish('pause'));
find('forecast-method').addEventListener('change',()=>refreshForecast());
find('forecast-preview').addEventListener('change',()=>refreshForecast());
find('catch-journal').addEventListener('click', () => openJournal('catch'));
find('journal-back').addEventListener('click', () => changeScreen(journalReturn));
find('fish-back').addEventListener('click', () => changeScreen(fishReturn));
find('finish').addEventListener('click', () => {
  if(game.fishing.state.phase==='holding'){
    changeScreen('playing');ui.toast('Сначала положи рыбу в корыто');return;
  }
  changeScreen('catch');
});
for(const button of document.querySelectorAll('[data-rig-menu]'))button.addEventListener('click',()=>openMarket('rig',button.dataset.rigMenu));
find('rope').addEventListener('click',toggleRope);
find('drink').addEventListener('click',()=>offerOrDrink(false));
find('offer').addEventListener('click',()=>offerOrDrink(true));
for(const button of document.querySelectorAll('[data-item]'))button.addEventListener('click',()=>{
  const {near,busy}=gearAccess(),{equipment,player}=game,item=button.dataset.item;
  if(busy)return;
  if(!near){if(equipment.carries(item))placeHeld(item);updateGear();return;}
  const result=equipment.interact(item,player.position);
  if(!result.ok){if(result.reason==='hands')needFreeHands();return;}
  // Keep the menu open so another item can be selected immediately.
  updateGear();ui.toast(GEAR_LABELS[item]+(result.equipped?' в руках':' в корыте'));
});
for(const button of document.querySelectorAll('[data-drop-item]'))button.addEventListener('click',()=>{
  if(gearAccess().busy)return;
  placeHeld(button.dataset.dropItem);updateGear();
});
find('gear-take-all').addEventListener('click',()=>{
  const {near,busy}=gearAccess();if(!near||busy)return;
  const result=game.equipment.takeAll(game.player.position);
  if(!result.ok){if(result.reason==='hands')needFreeHands();return;}
  updateGear();ui.toast('Взято предметов: '+result.taken.length);
});
find('gear-return-all').addEventListener('click',()=>{
  const {near,busy}=gearAccess();if(!near||busy)return;
  game.equipment.returnAll(game.player.position);updateGear();
});
find('gear-place-all').addEventListener('click',()=>{
  if(gearAccess().busy)return;
  const {equipment,player,forward}=game;
  equipment.placeAll(player.position,player.getForward(forward),nearPlacementHole());updateGear();
});
for (const button of document.querySelectorAll('[data-pause]')) button.addEventListener('click', () => changeScreen('pause'));
for (const button of document.querySelectorAll('[data-resume]')) button.addEventListener('click', () => changeScreen('playing'));
for (const button of document.querySelectorAll('[data-game-action]')) button.addEventListener('click', () => {
  changeScreen('playing');
  const code=button.dataset.gameAction;press(code);release(code);
});
for (const input of [volume, sensitivity]) input.addEventListener('input', () => {
  storage.setSetting(input.id, Number(input.value) / 100);
  applySettings(game?.player, game?.audio);
});
applySettings();

window.addEventListener('account-profile-updated', () => applySettings(game?.player, game?.audio));
window.addEventListener('resize', resize);
window.addEventListener('blur', stopControls);
let mouseCaptured = false;
document.addEventListener('pointerlockchange', () => {
  const wasCaptured = mouseCaptured;
  mouseCaptured = document.pointerLockElement === canvas;
  if (wasCaptured && !mouseCaptured && screen === 'playing') changeScreen('pause');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'playing') changeScreen('pause');
});
function setCleanView(enabled) {
  if(root.classList.contains('clean-view')===enabled) return;
  root.classList.toggle('clean-view',enabled);
  resize();
}
find('hide-hud').addEventListener('click',()=>{changeScreen('playing');setCleanView(true);});
find('restore-hud').addEventListener('click',()=>setCleanView(false));
window.addEventListener('keydown', (event) => {
  if(screen === 'playing' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.isComposing && event.code === 'KeyU') {
    event.preventDefault();
    if(!event.repeat) setCleanView(!root.classList.contains('clean-view'));
    return;
  }
  if (screen === 'site' || event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
  if (screen === 'admin' && desk.confirming) return;
  if (event.code === 'F2' && game?.admin.allowed && ['pause','playing','admin'].includes(screen)) {
    event.preventDefault();
    if (!event.repeat) screen === 'admin' ? changeScreen(adminReturn) : openAdmin();
    return;
  }
  if (event.code === 'Escape') {
    event.preventDefault();
    if (!event.repeat) escape();
  } else if (screen === 'playing' && actions[event.code] && !(event.target instanceof HTMLInputElement)) {
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (event.code === 'Space' && game?.fishing.state.phase === 'drilling') {
      game.audio.unlock();
      spaceDrilling = true;
      return;
    }
    if (!event.repeat) press(event.code);
  }
});
window.addEventListener('keyup', (event) => release(event.code));
let wheelTime = -Infinity;
canvas.addEventListener('wheel', event => {
  if (screen !== 'playing' || !game || !['waiting','bite'].includes(game.fishing.state.phase) || !event.deltaY || event.ctrlKey) return;
  event.preventDefault();
  if (event.timeStamp-wheelTime<120) return;
  wheelTime=event.timeStamp;
  game.fishing.adjustDepth(-Math.sign(event.deltaY));
}, {passive:false});

function frame(now) {
  const dt = game.previousTime === null ? 0 : Math.min(.10, Math.max(0,(now - game.previousTime) / 1000));
  game.previousTime = now;
  if (!root.hidden) {
    const { world, player, audio, npc, equipment, fishing, camera, renderer, scene, rodTip, forward, session, transport, remoteTipUps } = game;
    const playing = screen === 'playing';
    const menuActive = screen === 'admin' || screen === 'pause' || screen === 'settings' || screen === 'graphics'
      || (screen === 'records' && recordsReturn === 'pause')
      || (screen === 'account' && accountReturn === 'pause')
      || (screen === 'journal' && journalReturn === 'pause')
      || (screen === 'rooms' && roomsReturn === 'pause')
      || (screen === 'tutorial' && tutorialReturn === 'settings');
    const simulationActive = playing || menuActive || (game.sessionStarted && !['start','loading','site'].includes(screen));
    const state = fishing.state;
    let currentFishing = state;
    const step = simulationActive ? dt : 0;
    const skins=storage.state.collection.equipped;
    player.setSkins(skins);
    equipment.setDrill(skins[1]);
    transport.setSkins(skins);
    game.holiday.update(player.position,playing);
    game.admin.update(playing, state.phase, transport.mode());
    const phase = game.admin.dancing ? 'dance' : (state.phase === 'waiting' || state.phase === 'bite') ? 'fishing' : state.phase;
    let weather = world.state;
    const helicopterRide = game.helicopter.update(step, playing, !transport.mode() && state.phase === 'idle');
    const transportRide=transport.update(dt,simulationActive&&screen!=='admin'&&!game.helicopter.active);
    const ride=helicopterRide||transportRide;
    const mode = transport.mode();
    audio.setEngine(playing && mode === 'driver', transport.getVehicleSpeed(), playing && mode === 'driver' ? transport.getVehicleThrottle() : 0);
    player.setPilotHidden(game.helicopter.active);
    player.setEquipment({...equipment.state.inventory,carry:equipment.held}, state.catchCount || 0);
    const rig = state.castRig ?? storage.getRig();
    player.setTackle(rig.rod,rig.nod);
    player.setPose(phase, state.activeHole?.position, state);
   const isSeatedNow = Boolean(state.seated ?? state.isSeated);
    const canWalkNow = state.phase === 'idle' || (state.phase === 'holding' && !isSeatedNow);
    const walk = player.update(step, {
      canWalk: world.canWalk,
      surfaceHeight: world.surfaceHeight,
      busy: !playing || !canWalkNow || game.helicopter.active || game.admin.dancing,
      speedFactor: (0.58 + session.warmth * 0.42)*world.travelFactor(player.position.x,player.position.z),
      ...ride,
    });
    player.getForward(forward);
    player.getRodTip(rodTip);
    if (simulationActive) {
      world.update(dt, camera);
      weather = world.state;
      transport.updateSled(dt, forward);
      audio.setSled(equipment.state.speed);
      npc.update(dt, player.position);
      for (const {model} of game.traders) {
        model?.userData?.updateVendor?.(player.position, dt, now / 1000);
      }
      fishing.setWeather(weather);
      if (touchDrilling) {
        if (state.phase === 'drilling') fishing.drillTurn(dt * 8.5);
        else touchDrilling = false;
      }
      if (spaceDrilling) {
        if (state.phase === 'drilling') fishing.drillTurn(dt * 6);
        else spaceDrilling = false;
      }
      const steerRod=playing && state.phase==='reeling' ? player.travelInput().steer : 0;
      fishing.update(dt, player.position, rodTip, world.surfaceHeight, steerRod, camera.matrixWorld.elements, playing);
      currentFishing = fishing.state;
      if(playing)session.warmth = Math.max(.04, session.warmth - dt * (0.00115 + (weather?.storm || 0) * .0021));
      game.fishingMap.update(player);
      if(playing){
      aimInteraction(mode?'vehicle':currentFishing.phase);
      const trader = aimedTrader(currentFishing.phase);
      const target = touchAction(currentFishing, trader);
      ui.draw(currentFishing, session.warmth, weather, {
        inventory: equipment.state.inventory,
        heldGear:equipment.held, gearTarget:gearTarget(currentFishing), nearSled:equipment.canAccess(player.position),
        nearNpc: npc.nearby(player.position),
        trader,
        holidayHint:trader==='tree'||trader==='radio'?game.holiday.hint(trader):'',
        mapActive:game.fishingMap.active(),
        mapLabel:game.fishingMap.actionLabel(),
        mapHint:game.fishingMap.actionHint(),
        touchTarget: target,
        canHitch: playing && mode === 'driver' && transport.canHitchAimed(camera),
        headlight: transport.headlight,
        vehicleSpeed: transport.getVehicleSpeed(),
        travelMode: mode,
        travelStatus: mode ? transport.hint() : '',
      });
      const hint = transport.hint();
      if (travelHint.textContent !== hint) travelHint.textContent = hint;
      travelHint.hidden = !hint || Boolean(mode);
      }
    audio.setWind(Math.min(1,.035 + (weather?.gustWind || 0) / 25 * .94));
      audio.setMovementSound(!mode && walk?.moving ? (walk.running ? 'run' : 'walk') : null);
      if (walk?.stepped && world.canDrill(player.position.x, player.position.z) && now > game.iceSoundAt) {
        audio.play('ice');
        game.iceSoundAt = now + 4400 + Math.random() * 5700;
      }
    } else {
      audio.setMovementSound(null);
      world.update(0, camera);
    }
    const boxReady=equipment.updateVisuals(dt,camera,currentFishing.phase,currentFishing.seated);
    if(playing&&boxReady){
      if(equipment.boxNearby(player.position)&&['idle','seated'].includes(currentFishing.phase)&&(equipment.canUse()||equipment.canUse('rod')))openMarket('rig','playing');
      else equipment.closeBox();
    }
    if(screen==='fish' && now-forecastUpdatedAt>=1000)refreshForecast(now);
    const networkPhase = mode === 'driver' ? 'vehicle' : currentFishing.phase === 'bite' ? 'waiting' : ['drilling', 'seated', 'waiting', 'reeling', 'holding', 'clearing'].includes(currentFishing.phase) ? currentFishing.phase : 'idle';
    game.network.tick(now, () => ({ skins, x: player.position.x, y: player.position.y, z: player.position.z,
      yaw: Math.atan2(forward.x, forward.z), phase: networkPhase, catchCount: currentFishing.catchCount,
      action: fishing.networkAction(), drillAngle: currentFishing.drillAngle, drillProgress: currentFishing.progress, ...transport.snapshot(), helicopter: game.helicopter.snapshot(), dance: game.admin.dancing, ...(game.helicopter.active ? { vehicle: null } : {}) }));
    transport.drawAvatars(dt);
    remoteTipUps.update(transport.getRenderRoster(), dt);
    if(simulationActive)game.snowTracks.update(dt,weather,{
      position:player.position,walking:playing&&!mode&&!game.helicopter.active&&Boolean(walk?.moving),
      vehicle:{x:transport.vehiclePosition.x,z:transport.vehiclePosition.z,yaw:transport.vehicleYaw,steer:transport.vehicleSteer},
      sled:{...equipment.state,loaded:transport.sledOccupied},
      driving:mode==='driver'&&!game.helicopter.active,
    },transport.getRenderRoster());
    game.campLights.update(player,camera,Boolean(transport.mode()) || game.helicopter.active);
    // Limit GPU work only. Never skip controls, bites or network updates.
    if (graphics.shouldRender(now, screen)) {
      if (graphics.adapt(now, screen)) resize();
      if (screen === 'specimen') game.catchView.draw(renderer, now);
      else {
        reflectGoggles(game,now);
        graphics.render(game,root.classList.contains('clean-view'));
      }
    }
  }
  requestAnimationFrame(frame);
}
if (siteMode) {
  ui.showSite();
} else {
  launch();
}


