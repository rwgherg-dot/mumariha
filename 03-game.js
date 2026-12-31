import {notebook,shutter,capture} from './js/104-notebook.js';
import {createFrostBreath} from './js/103-frost-breath.js?v=lake2';
import { createRodControls } from './js/97-rod-controls.js?v=swim1';
import {touchHoleAction,catchAction,walkingAction,lessonSteps,bearingToSled} from './js/71-guidance.js?v=swim1';
import {career,fleet,vehicleById} from './js/68-career.js?v=swim1';
import {createCareerUI} from './js/70-career-ui.js?v=swim1';
import { createBookReader } from './js/83-table-menu.js?v=book1';
import { coolDown } from './js/67-cafe.js?v=book1';
import { lodgeServiceApproach } from './js/63-lodge-layout.js?v=cafeWalk1';
import { createHoliday } from './js/49-holiday.js?v=swim1';
import { createSnowTracks, warmTravelSurfaces } from './js/44-snow-tracks.js?v=travel29';
import { createFishingMap } from './js/39-map.js?v=betaBalance1';
import { createCatchView } from './js/31-catch.js?v=swim1';
import { createCampLights } from './js/30-lighting.js?v=holiday1';
import * as THREE from 'three';
import { createWorld } from './js/04-world.js?v=travel29';
import { createPlayer, createRemotePlayers } from './js/08-player.js?v=swim1';
import { createTransport } from './js/11-transport.js?v=buran1';
import { createFishing, createRemoteTipUps, createRemoteFishModel } from './js/06-fishing.js?v=swim1';
import { createEquipment } from './js/10-equipment.js?v=rods1';
import { createUnderwater } from './js/90-underwater.js?v=swim1';
import { createBirds } from './js/88-birds.js';
import { installTouchEditor } from './js/89-touch-editor.js?v=swim1';
import { createNPCs } from './js/09-fishermen.js?v=swim1';
import { createSonar } from './js/86-sonar.js?v=monitor1';
import { createGameAudio } from './js/16-audio.js?v=buran1';
import { createStorage, SNOWMOBILE_RENTAL } from './js/17-storage.js?v=localdev1';
import { createUI, bindTouch, weight } from './js/15-ui.js?v=buran1';
import { createMarketUI } from './js/23-market-ui.js?v=swim1';
import { createAdminControls } from './js/28-admin.js?v=winter2';
import { createAdminHelicopter } from './js/27-helicopter.js?v=winter2';

import { createGraphics } from './js/33-graphics.js?v=buran1';

import { createAdminPanel } from './js/34-admin-panel.js?v=swim1';

const find = (id) => document.getElementById(id);
// The installed edition is served from a version-pinned service worker.
// The external beta keeps its own activation and never inherits local admin.
const installed=/\/offline\/play\/[a-f0-9]{40}\/03-game\.js$/.test(new URL(import.meta.url).pathname);
let offlineRole=null;
if(installed){
  const access=await fetch(new URL('./access.json',import.meta.url),{cache:'no-store'});
  if(access.ok)offlineRole=(await access.json()).role;
  if(!['player','admin'].includes(offlineRole))throw new Error('Требуется активация офлайн-версии');
}
// The public solo page accepts only an issuer-signed admin code for this
// browser. Keep guest saves separate and never apply this to external hosts.
if(!installed && find('game-module')?.hasAttribute('data-solo') &&
   !document.querySelector('#beta-gate, template#game-view')){
  try{
    const code=localStorage.getItem('mumariha.developer.v1');
    if(code){
      await import('./offline/access.js?v=localdev1');
      if(await window.verifyMumarihaCode(code)==='admin')offlineRole='admin';
    }
  }catch{ /* Unavailable browser storage must not block ordinary play. */ }
}
const localAdmin=offlineRole==='admin';
const soloBeta = installed || Boolean(find('game-module')?.hasAttribute('data-solo'))
  || Boolean(find('beta-gate') || document.querySelector('template#game-view'))
  || (new URL(import.meta.url).searchParams.get('v') || '').startsWith('closed-');
// Only an explicitly networked shell needs the account and room clients.
const [{createAccount}, {createPublicMultiplayer}] = soloBeta ? [{}, {}] : await Promise.all([
  import('./js/24-account.js?v=lake28b'),
  import('./js/26-public-network.js?v=home-1e2c81e'),
]);
const canvas = find('viewport');
const root = find('game');
const ui = createUI(document,step=>screen==='playing' && game?.fishing.adjustDrag(step));
let saveUnavailable = false;
function warnSaveUnavailable() {
  saveUnavailable = true;
  for (const label of document.querySelectorAll('[data-online-status]')) {
    label.textContent = 'Прогресс не сохраняется. Разреши хранение данных сайта или освободи место.';
  }
  ui.toast('Не удалось сохранить прогресс в этом браузере', 6500);
}
const storage = createStorage({soloBeta, offlineRole, onWriteError: soloBeta ? warnSaveUnavailable : undefined});
const account = soloBeta ? null : createAccount(document, storage);
if (soloBeta) {
  for (const button of document.querySelectorAll('[data-account]')) {
    if(installed&&window.parent!==window){
      button.removeAttribute('data-account');
      button.title='К обновлениям';
      button.onclick=()=>{
        if(screen==='pause'&&!confirm('Завершить текущую рыбалку и перейти к обновлениям?'))return;
        storage.flushRentalTime();
        window.parent.postMessage('mumariha-menu',location.origin);
      };
    }else button.replaceWith(button.querySelector('[data-player-name]'));
  }
  for (const label of document.querySelectorAll('[data-online-status]')) {
    if (!saveUnavailable) label.textContent = 'Одиночная игра · прогресс сохраняется в этом браузере';
  }
  for (const button of document.querySelectorAll('[data-rooms], [data-game-action="KeyX"]')) button.remove();
  find('open-styles').querySelector('span').textContent = 'Скины';
}
const cafeReader=createBookReader(storage,updateMenuBalance,()=>changeScreen('playing'));
const progression=createCareerUI(storage,account,()=>game,updateMenuBalance);
const marketUI = createMarketUI(document,storage,closeMarket,()=>game?.fishing.tipUpStock());
const menuBalances = document.querySelectorAll('[data-menu-balance]');
const formatMoney = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
function updateMenuBalance() {
  const level=career(storage.state).level;
  for (const name of document.querySelectorAll('[data-player-name]')) {
    const player = soloBeta ? (saveUnavailable ? 'Без сохранения' : localAdmin ? 'Админ' : 'Соло') : account.hasAccount() ? account.playerName() : 'Гость';
    name.textContent = player+' · Ур. '+level;
  }
  const cash = Number(storage.state.market?.cash || 0);
  const label = formatMoney.format(Number.isFinite(cash) ? cash : 0);
  for (const element of menuBalances) element.textContent = label;
}
window.addEventListener('account-profile-updated', ()=>{
  updateMenuBalance();
  game?.transport.syncVehicle();
  if(screen==='records')progression.refreshRecords();
  if(screen==='rental'){updateRentalScreen();progression.openGarage();}
});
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
let rentalRefreshAt=-Infinity;
let game;
const graphics = createGraphics(() => {
  if (!game) return;
  graphics.apply(game);
  resize();
  if(screen==='graphics')updateFrameReport();
});
let screen = 'site';
const rodControls=createRodControls(storage,()=>game,ui.toast,()=>{
  if(screen==='market')marketUI.refreshStock();
  if(screen==='gear')updateGear();
},stopControls);
let adminReturn = 'playing';
const desk = createAdminPanel(() => game, () => changeScreen(adminReturn), () => changeScreen('playing'), localAdmin);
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
let tutorialSteps = [];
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
  const ratio = graphics.pixelRatio(width, height, screen==='cafe');
  if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)
      || game.renderer.getPixelRatio() !== ratio) {
    game.renderer.setDrawingBufferSize(width, height, ratio);
  }
  const gl=game.renderer.getContext();
  graphics.showResolution(gl.drawingBufferWidth,gl.drawingBufferHeight);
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

// CPU wall times only. Never force a synchronous GPU readback.
let frameEnd=0,slowest=0,stalls=0,lastStall='',peakStall='';
function recordStall(total,simulation,render,gap,terrain,worldMs,rideMs,trackMs,driving){
  stalls++;
  const breakdown=(driving?'На снегоходе\n':'')+'Мир и лес · '+Math.round(worldMs)+' мс\nПодготовка рельефа · '+Math.round(terrain)+' мс'+
    '\nТранспорт · '+Math.round(rideMs)+' мс · следы · '+Math.round(trackMs)+' мс';
  if(total>=slowest){
    slowest=total;
    peakStall=breakdown+'\nИгра целиком · '+Math.round(simulation)+' мс · отрисовка · '+Math.round(render)+' мс · пауза между кадрами · '+Math.round(gap)+' мс';
  }
  lastStall='Последняя задержка · '+Math.round(total)+' мс\n'+breakdown+'\nИгра · '+Math.round(simulation)+' мс\nВызов отрисовки · '+Math.round(render)+' мс\nМежду кадрами · '+Math.round(gap)+' мс';
}
function updateFrameReport() {
  find('frame-report').textContent=graphics.report()+'\n\n'+(stalls
    ? 'За сеанс · '+stalls+' задержек от 100 мс. Максимум · '+Math.round(slowest)+' мс\n'+peakStall+'\n\n'+lastStall
    : 'За сеанс не было задержек от 100 мс во время игры.');
}
let actionsReturn='playing';
function changeScreen(next) {
  if (soloBeta && ['account', 'rooms'].includes(next)) return;
  if(rodControls.dialog.open)rodControls.dialog.close();
  if(next==='actions' && screen!=='actions') actionsReturn=screen==='pause'?'pause':'playing';
  if (next === 'admin' && !game?.admin.allowed) return;
  if (screen === 'admin' && next !== 'admin') desk.hide();
  updateMenuBalance();
  if(next==='pause') pauseUpdatedAt=-Infinity;
  if (screen === 'market' && next !== 'market') {marketUI.hide();game?.equipment.syncFish(storage.state.market.unsold,createRemoteFishModel);}
  if(screen==='cafe'&&next!=='cafe'){
    cafeReader.close();
    game?.equipment.syncFish(storage.state.market.unsold,createRemoteFishModel);
  }
  if(screen==='playing'&&next!=='playing')game?.fishing.clearFishAim();
  if(screen!==next)storage.flushRentalTime();
  if(game)game.previousTime=null;
  if (screen === 'playing' && next !== 'playing') stopControls();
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
  frameEnd=0;
  if(next==='graphics')updateFrameReport();
  const readingChanged=(screen==='cafe')!==(next==='cafe');
  screen = next;
  if(readingChanged)resize();
  if(next !== 'playing') setCleanView(false);
  ui.show(next);
  if (next === 'start' || next === 'pause') find(next === 'start' ? 'start' : 'resume').focus({ preventScroll: true });
  if (next === 'admin') desk.show();
  if (screen === 'actions') updateActionMenu();
  if (screen === 'gear') updateGear();
  if (screen === 'drink') updateThermos();
  if (screen === 'journal') ui.renderJournal(storage.state);
    if (screen === 'fish') { ui.selectFishTab('forecast'); ui.renderFish(storage.state); refreshForecast(); }
  if (screen === 'catch') ui.renderSession(game.session.catches,game.fishing.frameState);
  game?.audio.setMuted(screen !== 'playing');
  if (game && screen==='playing') game.holiday.update(game.player.position,true);
}

const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));

// Track the initial Three.js assets only. Later trips still stream sectors.
function startupAssets(){
  const manager=THREE.DefaultLoadingManager;
  const {onStart,onProgress,onLoad}=manager;
  const bar=find('loading-progress'),label=find('loading-count');
  let resolve,settle,timer;
  const ready=new Promise(done=>{resolve=done});
  function finish(){
    clearTimeout(timer);
    cancelAnimationFrame(settle);
    Object.assign(manager,{onStart,onProgress,onLoad});
    resolve();
  }
  function progress(url,done,total){
    bar.max=total;
    bar.value=done;
    label.textContent='Ресурсы  ·  '+done+' / '+total;
  }
  manager.onStart=(...args)=>{
    cancelAnimationFrame(settle);
    progress(...args);
    onStart?.apply(manager,args);
  };
  manager.onProgress=(...args)=>{
    progress(...args);
    onProgress?.apply(manager,args);
  };
  manager.onLoad=()=>{
    settle=requestAnimationFrame(finish);
    onLoad?.call(manager);
  };
  // A stalled optional download can finish in the background.
  timer=setTimeout(finish,12000);
  return {ready,finish};
}

async function launch() {
  if(screen==='loading')return;
  ui.showGame();
  if (game) {
    resize();
    changeScreen(resumeScreen);
    return;
  }
  changeScreen('loading');
  const message=find('loading-message'),label=find('loading-count');
  message.textContent='Готовим зимний залив';
  label.textContent='Создаём ландшафт';
  await nextPaint();
  const assets=startupAssets();
  try {
    label.textContent='Создаём ландшафт';
    await nextPaint();
    game = buildGame();
    graphics.apply(game);
    resize();
    message.textContent='Загружаем мир';
    await assets.ready;
    message.textContent='Готовим место старта';
    label.textContent='Настраиваем освещение';
    find('loading-progress').removeAttribute('value');
    await nextPaint();
    const {player,world,camera}=game;
    player.update(0,{busy:true,canWalk:world.canWalk,surfaceHeight:world.surfaceHeight,speedFactor:1});
    world.update(0,camera);
    graphics.render(game);
    const {renderer,scene}=game;
    if(renderer.compile){
      try{
        // Use the live scene for lighting. Visit only active renderables,
        // including those behind the camera, without attaching them twice.
        const batch=new THREE.Group();
        const objects=new Set(),lods=[];
        function collect(obj){
          if(obj.material&&obj.geometry?.attributes.position)objects.add(obj);
        }
        scene.traverseVisible(obj=>{
          // A preview camera can switch LOD between passes. Include both
          // levels without allocating any unloaded terrain buffers.
          if(obj.isLOD){lods.push(obj);obj.traverse(collect);}
          else collect(obj);
        });
        game.transport.prepareMaterials(collect);
        batch.traverse=visit=>objects.forEach(visit);
        // One overhead view uploads the base geometry and textures that are
        // behind the player. Keep rasterization to a single covered pixel.
        const overview=new THREE.PerspectiveCamera(86,1,1,180);
        overview.position.copy(camera.position);
        overview.position.y+=72;
        overview.lookAt(camera.position);
        const scissor=renderer.getScissor(new THREE.Vector4());
        const test=renderer.getScissorTest(),shadows=renderer.shadowMap.autoUpdate;
        let firstPass=true;
        await world.prepareLighting(async level=>{
          label.textContent=['Озеро','Берег','База'][level]+' · '+(3-level)+' / 3';
          await nextPaint();
          // Streaming can dispose a material between compileAsync polls.
          // Queue the programs, then let the overview render resolve them.
          renderer.compile(batch,camera,scene);
          await nextPaint();
          try{
            renderer.shadowMap.autoUpdate=false;
            renderer.setScissor(0,0,1,1);
            renderer.setScissorTest(true);
            warmTravelSurfaces(scene,()=>renderer.render(scene,overview),firstPass);
            firstPass=false;
          }finally{
            for(const lod of lods)if(lod.autoUpdate)lod.update(camera);
            renderer.setScissor(scissor);
            renderer.setScissorTest(test);
            renderer.shadowMap.autoUpdate=shadows;
          }
        });
        // The overhead passes skip shadows. Resolve the depth variants for
        // the restored, live light set before handing the camera to controls.
        if(renderer.shadowMap.enabled && shadows){
          await nextPaint();
          try{
            renderer.setScissor(0,0,1,1);
            renderer.setScissorTest(true);
            renderer.render(scene,camera);
          }finally{
            renderer.setScissor(scissor);
            renderer.setScissorTest(test);
          }
        }
      }catch(error){
        console.warn('Deferred shader compilation',error);
      }
    }
    if (soloBeta || account.hasAccount()) changeScreen('start');
    else {
      accountReturn = 'start';
      changeScreen('account');
      account.show({ welcome: true });
    }
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    assets.finish();
    find('loading-retry').hidden=false;
    find('loading-progress').hidden=true;
    label.textContent='';
    message.textContent = 'Не удалось запустить 3D-сцену. Проверь, что в браузере включён WebGL 2.';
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
    inDeepTrophy: fishingMap.insideDeepTrophy,
    canDrill: (x, z) => world.canDrill(x, z) && !npc.isOccupied(x, z),
    setBore: world.setBore,
    depthAt: world.depthAt,
    surfaceHeight: world.surfaceHeight,
    loadout: storage,
    heldFishAnchor: player.getHeldFishAnchor(),
    audio,
    onEvent(event) {
      if (event.type==='tipup-stock' && screen==='market') marketUI.refreshStock();
      if (event.type === 'hole') game?.network?.shareHole(event.hole);
      if (event.type === 'hole-cleared') game?.network?.shareSnowClear(event.hole);
      if (event.type === 'landed' && event.fish) {
        event.fish.sky=world.state.label;
        catchView.show(event.fish,world.state.time,storage.state.species[event.fish.id]);
        changeScreen('specimen');
      }
      if (event.type === 'catch' && event.fish) {
        const before=career(storage.state);
        const saved = storage.addCatch(event.fish);
        if(saved){
          account?.record(event.fish);
          const after=career(storage.state);
          session.catches.push(saved);
          equipment.tagFish(storage.state.fishCount);
          updateMenuBalance();
          const request=storage.cafeRequest();
          const match=request.id===saved.id&&!request.paid;
          const gain='+'+(after.xp-before.xp)+' опыта'+(match?' · Кафе +'+request.bonus+' ₽ за заказ':'');
          const level=after.level>before.level?' · Уровень '+after.level+' · '+after.title:'';
          ui.toast([event.message,gain].filter(Boolean).join(' · ')+level,4700);
        }
      }
      if(event.message&&!['catch','held','hook','drill-start','drill-complete','stood','retrieve','seated'].includes(event.type)){
        ui.toast(event.message,3000,event.type);
      }
    },
  });

  const remotePlayers = soloBeta ? null : createRemotePlayers(scene);
  const remoteTipUps = soloBeta ? null : createRemoteTipUps(scene);
  const transport = createTransport(scene, world, spawn, player, equipment, remotePlayers, ui.toast,storage,updateMenuBalance,audio.readIdlePulse);
  const helicopter = createAdminHelicopter(scene, world, player, ui.toast);
  const admin = createAdminControls(storage, player, transport, helicopter, ui.toast, openAdmin);
  if(localAdmin)admin.setAllowed(true);
  const holiday=createHoliday(scene,world,storage,account,audio,ui.toast,closeHoliday,updateMenuBalance);
  const network = soloBeta ? null : createPublicMultiplayer({
    onTree:holiday.receive,
    getToken: () => account.sessionToken(),
    onPermissions(allowed) {
      admin.setAllowed(allowed);
      if(screen==='market')marketUI.refreshStock();
      if (!allowed) {
        if (screen === 'admin') changeScreen(adminReturn);
        desk.reset();
      }
    },
    onAdmin: desk.receive,
    onFishingRules: fishing.setFishingRules,
    onServerTime(epoch) {fishingMap.setServerTime(epoch);storage.setRentalServerTime(epoch);},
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
    breath:createFrostBreath(scene),
    underwater:createUnderwater(scene,world,storage,fishing,ui.toast,player,()=>actions.Digit1()),birds:createBirds(scene),sonar:createSonar(scene,world,storage,fishing,audio,ui.toast,player),fishingMap,snowTracks,holiday,
    traders: [
      {kind:'cafe',model:scene.getObjectByName('cafe-trader')},
      {kind:'tree',model:holiday.tree},
      {kind:'rental',model:scene.getObjectByName('rental-trader')},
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
  tutorialSteps = lessonSteps(find('hud').classList.contains('is-touch'));
  tutorialReturn = from;
  tutorialIndex = 0;
  updateTutorial();
  changeScreen('tutorial');
}

function updateTutorial() {
  find('tutorial-step').textContent = `${tutorialIndex + 1} / ${tutorialSteps.length}`;
  const [title,body] = tutorialSteps[tutorialIndex];
  find('tutorial-title').textContent = title;
  find('tutorial-text').textContent = body;
  find('tutorial-prev').disabled = tutorialIndex === 0;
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
    game.underwater.close();
    game.sonar.reset();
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
    game.session.hadTea = false;
    game.session.insulated = 0;
  }
  game.equipment.syncFish(storage.state.market.unsold,createRemoteFishModel);
  game.sessionStarted=true;
  if (game.network) game.network.connect(account.playerName());
  let seenTutorial = false;
  try { seenTutorial = localStorage.getItem(tutorialKey) === '1'; } catch {}
  if (seenTutorial) changeScreen('playing');
  else showTutorial('playing');
}


function updateActionMenu() {
  const mode=game.helicopter.active?'pilot':game.transport.mode();
  const driver=mode==='driver',pilot=mode==='pilot';
  const page=find('actions-screen');
  page.classList.toggle('aboard',Boolean(mode));
  page.classList.toggle('pilot',pilot);
  find('actions-title').textContent=pilot?'Вертолёт':driver?'Снегоход':mode?'Пассажир':'На льду';
  const codes=pilot?['KeyH']:driver?['KeyL','KeyG','KeyM','KeyN','KeyJ']:['KeyX','KeyN','KeyJ'];
  const fishing=game.fishing.frameState;
  const parkedLight=!mode&&fishing.phase==='idle'&&game.transport.canSwitchParkedLight();
  const nearby=['idle','seated'].includes(fishing.phase)&&fishing.nearIceFish;
  const take=find('pickup-nearby');
  if(!mode&&nearby)take.textContent='Поднять со льда · '+nearby.name+' · '+Math.round(nearby.massKg*1000)+' г';
  const names={
    KeyG:game.equipment.tow==='vehicle'?'Отцепить корыто':driver?'Прицепить корыто':game.equipment.tow==='hand'?'Отпустить верёвку':'Взять верёвку',
    KeyV:fishing.phase==='holding'?'Положить рыбу на лёд':'Сменить наживку',
    KeyM:'Слезть со снегохода',
    KeyX:'Выйти из корыта',
    KeyL:game.transport.headlight?'Выключить фары':'Включить фары'
  };
  for(const button of page.querySelectorAll('[data-game-action]')){
    const code=button.dataset.gameAction;
    button.hidden=mode?!codes.includes(code):(code==='KeyL'&&!parkedLight)||code==='KeyH';
    button.disabled=driver&&((code==='KeyG'&&!game.transport.canHitch())||(code==='KeyM'&&!game.transport.stopped));
    if(code==='PickUpNearby')button.hidden=Boolean(mode)||!nearby;
    if(names[code]){
      button.dataset.defaultLabel??=button.firstChild.textContent;
      button.firstChild.textContent=mode||code==='KeyG'||code==='KeyV'||code==='KeyL'?names[code]+' ':button.dataset.defaultLabel;
    }
  }
  for(const section of page.querySelectorAll('.page-body section')){
    section.hidden=!section.querySelector('button:not([hidden])');
  }
  const note=find('ride-help');
  note.textContent=driver?(!game.transport.stopped?'Остановись, чтобы слезть.':!game.transport.canHitch()?'Подъедь задней частью снегохода к корыту.':''):mode==='passenger'?'Выйти можно после остановки.':'';
  note.hidden=!note.textContent;
}

function updateGear() {
  const phase=game.fishing.frameState.phase;
  ui.updateGear(game.equipment.state,game.equipment.canAccess(game.player.position),phase!=='idle');
  const sets=find('gear-screen').querySelector('[data-rod-sets]');
  sets.disabled=!['idle','seated','waiting','bite'].includes(phase);
  sets.textContent='Собранные удочки · '+storage.state.market.rodSets.filter(Boolean).length+'/3';
  find('rig-open').disabled=phase!=='idle'&&!(phase==='seated'&&game.equipment.carriedItems.box);
}

function updateThermos() {
  ui.updateThermos(game.session.servings, game.session.warmth, game.npc.nearby(game.player.position));
}

function toggleRope() {
  if (game.transport.useRope()) return;
  const result = game.equipment.toggle(game.player.position);
  if (!result.ok) ui.toast('Подойди ближе к корыту');
  if (screen === 'gear') {
    updateGear();
    if (result.ok) changeScreen('playing');
  }
  if (result.ok) ui.toast(result.attached ? 'Верёвка в руке' : 'Корыто оставлено на льду');
}

function withGear(item, message, action) {
  if (!game.equipment.state.inventory[item]) {
    ui.toast(message);
    return;
  }
  action();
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
  if (game.transport.mode() || phase !== 'idle') return '';
  const { x,z } = game.player.position;
  const direction = game.player.getForward(game.forward);
  const access=game.world.cafeAccess;
  if(access.aimed(game.player.position,direction))return 'door';
  if(game.world.isInCafe(x,z,game.player.position.y)&&access.menus.nearest(game.player.position,direction))return 'cafe';
  let closest = 4.1;
  let kind = '';
  for (const stand of game.traders) {
    if (!stand.model) continue;
    const dx = stand.model.position.x-x;
    const dz = stand.model.position.z-z;
    const distance = Math.hypot(dx,dz);
    if(!lodgeServiceApproach(stand.kind,x,z))continue;
    if (distance >= closest || direction.x*dx+direction.z*dz < distance*.73) continue;
    closest = distance;
    kind = stand.kind;
  }
  return kind;
}

function rentalClock(ms){
  const seconds=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function rentalGameClock(ms){
  const minutes=Math.max(0,Math.ceil(ms*60/SNOWMOBILE_RENTAL.gameHourMs));
  return Math.floor(minutes/60)+' ч '+String(minutes%60).padStart(2,'0')+' мин';
}
function rentalHud(lease=storage.rentalStatus()){
  return !lease.active?'':lease.overdue?'Прокат: просрочка · '+lease.late+' ₽':'Прокат: '+rentalClock(lease.remaining)+' (реал.)';
}
function updateRentalScreen(){
  if(!game)return;
  const terms=SNOWMOBILE_RENTAL,q=storage.rentalStatus(),wallet=storage.state.market.cash;
  const button=find('rental-confirm'), select=find('rental-model');
  const model=vehicleById(q.active?q.model:select.value)||fleet[0];
  select.disabled=q.active||Boolean(q.debt)||Boolean(storage.state.market.career.active);
  if(q.active)select.value=model.id;
  find('rental-money').textContent=formatMoney.format(wallet);
  find('rental-terms').textContent=model.rent+' ₽ · '+terms.hours+' игровых часов ('+Math.round(terms.hours*terms.gameHourMs/60000)+' реальных минут)';
  find('rental-penalty').textContent='Просрочка: '+terms.latePerHour+' ₽ за начатый игровой час ('+Math.floor(terms.gameHourMs/60000)+' мин '+Math.round(terms.gameHourMs/1000%60)+' с), без ограничения. Неоплаченный штраф становится долгом. Срок и просрочка идут только в открытой игровой сессии. Вне игры и на скрытой вкладке таймер остановлен.';
  const own=vehicleById(storage.state.market.career.active);
  const giveBack=find('return-vehicle');
  giveBack.hidden=!own&&!q.active;
  giveBack.disabled=Boolean(game.transport.mode());
  giveBack.textContent='Вернуть снегоход'+(q.active&&q.late?' · '+q.late+' ₽':'');
  button.hidden=!giveBack.hidden;
  if(own&&!q.active&&!q.debt){
    find('rental-status').textContent='Личный снегоход · '+own.name;
    find('rental-note').textContent='После возврата личный снегоход останется в разделе «Мой гараж».';
    button.disabled=true;button.textContent='Выбран личный снегоход';
  }else if(q.active){
    find('rental-status').textContent=q.overdue?model.name+' · просрочено на '+rentalGameClock(q.overdue)+' · штраф '+q.late+' ₽':model.name+' · осталось '+rentalGameClock(q.remaining)+' ('+rentalClock(q.remaining)+' реального времени)';
    find('rental-note').textContent='Нажми «Вернуть снегоход», чтобы завершить аренду. Корыто останется на месте.';
  }else if(q.debt){
    find('rental-status').textContent='Долг за просрочку: '+q.debt+' ₽';
    button.textContent='Погасить долг · '+Math.min(q.debt,wallet)+' ₽';
    button.disabled=wallet<=0;
    find('rental-note').textContent='Новая аренда недоступна, пока долг не погашен. Можно погасить частями.';
  }else if(!game.transport.canRentNow()){
    find('rental-status').textContent='Все места на стоянке заняты';
    button.disabled=true;button.textContent='Ожидаем свободное место';
    find('rental-note').textContent='Плата не списывается. Аренда станет доступна, когда появится свободное место.';
  }else{
    find('rental-status').textContent='Снегоход готов к выдаче';
    button.textContent=wallet<model.rent?'Не хватает '+(model.rent-wallet)+' ₽':'Арендовать за '+model.rent+' ₽';
    button.disabled=wallet<model.rent;
    find('rental-note').textContent='Место '+game.transport.parkingLabel+'. После оплаты подойди к снегоходу и нажми M.';
  }
}
function openRental(){
  changeScreen('rental');
  progression.openGarage();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
  updateRentalScreen();
}
for(const model of fleet){
  const option=document.createElement('option');option.value=model.id;
  option.textContent=model.name+' · '+model.kmh+' км/ч · '+model.rent+' ₽';
  find('rental-model').append(option);
}
find('rental-model').onchange=updateRentalScreen;
window.addEventListener('pagehide',()=>storage.flushRentalTime());
document.addEventListener('visibilitychange',()=>{if(document.hidden)storage.flushRentalTime();if(game)game.previousTime=null;});
find('maps-close').onclick=()=>changeScreen('playing');
for(const button of document.querySelectorAll('[data-map-buy]'))button.onclick=()=>{
  if(screen==='mapshop'&&game){game.fishingMap.buy(button.dataset.mapBuy);updateMenuBalance();}
};
find('rental-close').onclick=()=>changeScreen('playing');
find('return-vehicle').onclick=()=>{
  if(screen!=='rental'||!game||find('return-vehicle').hidden)return;
  if(!game.transport.returnVehicle()){ui.toast('Не удалось вернуть снегоход');return;}
  progression.openGarage();
  updateRentalScreen();
};
find('rental-confirm').onclick=()=>{
  if(screen!=='rental'||!game||find('rent-pane').hidden)return;
  const q=storage.rentalStatus();
  if(q.active||storage.state.market.career.active)return;
  if(q.debt){const paid=storage.payRentalDebt();if(paid)ui.toast('Погашено: '+paid+' ₽');updateMenuBalance();updateRentalScreen();}
  else if(game.transport.prepareRental()&&storage.rentSnowmobile(find('rental-model').value)){game.transport.syncVehicle();updateMenuBalance();changeScreen('playing');ui.toast('Аренда оформлена на 24 игровых часа');}
  else updateRentalScreen();
};

function closeMarket() { changeScreen(marketReturn); }

function openMarket(kind, from) {
  marketReturn = from;
  changeScreen('market');
  marketUI.open(kind);
}

function touchAction(state, trader, gear=game.equipment.state, nearSled=game.equipment.canAccess(game.player.position), nearNpc=game.npc.nearby(game.player.position), lease) {
  const { player, equipment, transport } = game;
  const phase = state.phase;
  const mode = transport.mode();
  if(game.helicopter.active)return null;
  if (mode === 'driver') {
    const stopped = transport.stopped;
    return { code: 'Space', label: 'Тормоз', secondary: stopped ? {code:'KeyM',label:'Слезть'} : null };
  }
  if (mode === 'passenger') return { code: 'KeyX', label: 'Слезть' };
  if ((phase === 'idle' || phase === 'seated') && state.nearTipUp) return touchHoleAction(state,gear.inventory);
  if (trader==='door') return {code:'KeyE',label:game.world.cafeAccess.open?'Закрыть дверь':'Открыть дверь'};
  if (trader==='cafe') return {code:'KeyE',label:'Читать меню'};
  if (trader==='tree') return {code:'KeyE',label:game.holiday.label()};
  if(trader==='rental')return {code:'KeyE',label:'Снегоходы'};
  if (trader==='map') return {code:'KeyE', label:game.fishingMap.actionLabel()};
  if (trader) return { code: 'KeyE', label: trader === 'fish' ? 'Продать' : 'Магазин' };

  if(phase==='holding'){
    const target=catchAction(state,nearSled);
    target.feed={code:'F8',label:'Фото'};
    if(!state.seated&&!nearSled)target.bearing=bearingToSled(player.position,player.getForward(game.forward),gear);
    return target;
  }
  if (phase === 'drilling') {
    return { code: 'DrillTurn', label: 'Бурить', secondary: { code: 'CancelDrill', label: 'Отменить' } };
  }
  if (phase === 'clearing' || state.landing) return null;
  if(state.lip)return {code:'KeyE',label:state.lip.tight?'Пешня':state.lip.turn<1?'Завести головой':state.lip.heavy?'Багорик':'Поднять'};
  if (phase === 'reeling') return { code: 'Space', label: state.handPull!=null?'Потянуть':'Подматывать' };
  if (phase === 'waiting' || phase === 'bite') {
    return {
      code: 'KeyC', label: 'Играть',
      secondary: { code: 'KeyF', label: 'Поднять снасть' },
      feed: state.canFeed ? { code: 'Feed', label: 'Прикормить' } : null,
    };
  }
  if (phase === 'seated'||state.nearHole) {
    const target=touchHoleAction(state,gear.inventory,nearSled);
    if(target.findSled)target.bearing=bearingToSled(player.position,player.getForward(game.forward),gear);
    return target;
  }
  const forward=player.getForward(game.forward);
  const target=walkingAction({
    inventory:gear.inventory,nearSled,nearNpc,tow:gear.tow,
    vehicle:transport.touchTarget(forward,lease),
    site:gear.inventory.drill?game.fishing.drillSite(player.position,forward):'shore',
  });
  if(target.code==='KeyE'&&gear.inventory.drill){
    target.label='Бурить · '+state.diameter+' мм';
    target.feed={code:'F7',label:'Сменить Ø'};
  }
  if(target.findSled)target.bearing=bearingToSled(player.position,forward,gear);
  return target;
}

function interact() {
  const { fishing, player, forward } = game;
  const trader = aimedTrader();
  if(trader==='door'){
    if(!game.world.cafeAccess.toggle(player.position,game.transport.getRenderRoster()))ui.toast('Отойди от двери, чтобы она могла повернуться');
    return;
  }
  if(trader==='cafe'){
    const menus=game.world.cafeAccess.menus;
    const book=menus.nearest(player.position,player.getForward(forward))||menus.books.find(b=>b.userData.counter);
    changeScreen('cafe');
    cafeReader.open(book,game);
    return;
  }
  if (trader==='tree') {openHoliday(true);return;}
  if (trader==='rental') {openRental();return;}
  if (trader==='map') { changeScreen('mapshop');game.fishingMap.renderShop();return; }
  if (trader) { openMarket(trader,'playing'); return; }
  const state = fishing.state;
  if (state.phase === 'holding') {
    if (!state.seated && game.equipment.canAccess(player.position)) fishing.depositCatch(game.equipment.storeFish);
    else if(state.seated)fishing.dropCatch(player.position,player.getForward(forward),game.world.surfaceHeight);
    else ui.toast('Подойди к корыту, чтобы сохранить улов');
    return;
  }
  const tipUpState = state;
  if ((tipUpState.phase === 'idle' || tipUpState.phase === 'seated') && tipUpState.nearTipUp) {
    fishing.toggleTipUp(player.position);
    return;
  }
  if (fishing.clearSnow(player.position)) return;
  withGear('drill', 'Возьми ледобур из корыта', () => fishing.drill(player.position, player.getForward(forward)));
}

function cast() {
  const fishing = game.fishing;
  if (fishing.state.phase === 'waiting' || fishing.state.phase === 'bite') {
    fishing.cast(game.player.position);
    return;
  }
  const inventory = game.equipment.state.inventory;
  if (!inventory.rod || !inventory.chair) {
    ui.toast('Возьми стул и удочку из корыта');
    return;
  }
  fishing.cast(game.player.position);
}

function say() {
  const reply = game.npc.interact(game.player.position);
  ui.toast(reply ? reply.name + ' · ' + reply.message : 'Подойди к рыбаку у берега');
}

function cycleBait(){
  game.fishing.cycleBait();
  const bait=game.fishing.state.bait;
  ui.toast(bait.name+(bait.remaining===null?'':' · осталось '+bait.remaining));
}

const actions = {
  Digit9: () => rodControls.open(),
  BracketLeft: () => rodControls.view('tip'),
  BracketRight: () => rodControls.view('display'),
  Equal: () => rodControls.view('plus'),
  NumpadAdd: () => rodControls.view('plus'),
  Minus: () => rodControls.view('minus'),
  NumpadSubtract: () => rodControls.view('minus'),
  Rod1: () => rodControls.take(0,true),
  Rod2: () => rodControls.take(1,true),
  Rod3: () => rodControls.take(2,true),
  Digit3: () => game.underwater.toggle(),
  Digit4: () => game.underwater.adjust('light'),
  Digit5: () => game.underwater.adjust('zoom'),
  Digit6: () => game.underwater.adjust('level'),
  Digit8: () => game.underwater.adjust('center'),
  Digit7: () => game.underwater.adjust('turn'),
  Digit2: () => game.fishing.cycleTechnique(),
  Digit1: () => {
    const phase=game.fishing.frameState.phase;
    if(!['idle','seated','waiting','bite'].includes(phase)){ui.toast('Сначала закончи ловлю');return;}
    if(!game.equipment.carriedItems.box&&!game.equipment.canAccess(game.player.position)){
      ui.toast('Возьми ящик из корыта');return;
    }
    if(phase==='waiting'||phase==='bite')cast();
    openMarket('rig','playing');
  },
  KeyO: () => game.sonar.toggle(game.player.position),
  KeyI: () => game.sonar.adjust('gain'),
  KeyK: () => game.sonar.adjust('zoom'),
  Digit0: () => game.sonar.adjust('sound'),
  KeyY: () => ui.toast(game.campLights.use(game.player,game.camera,game.fishing.state,false)),
  KeyU: () => ui.toast(game.campLights.use(game.player,game.camera,game.fishing.state,true)),
  F7:()=>game.fishing.cycleDiameter(),
  F8:()=>shutter(game,ui.toast),
  KeyE: ()=>game.fishing.frameState.lip?game.fishing.turnHead():interact(),
  KeyF: cast,
  KeyZ: () => game.fishing.adjustDepth(),
  ArrowUp: () => game.fishing.adjustDepth(1),
  ArrowDown: () => game.fishing.adjustDepth(-1),
  KeyR: () => {
    if (game.fishing.state.phase === 'holding') {
      game.fishing.toggleSeat(game.player.position);
      return;
    }
    withGear('chair', 'Возьми стул из корыта', () => game.fishing.toggleSeat(game.player.position));
  },
  KeyT: () => game.fishing.toggleTipUp(game.player.position),
  Feed: () => game.fishing.feed(game.player.position),
  CancelDrill: () => game.fishing.cancelDrill(),
  KeyC: () => {
    const phase = game.fishing.state.phase;
    if (phase === 'waiting' || phase === 'bite') game.fishing.setJigging?.(true);
    else game.fishing.feed(game.player.position);
  },
  PickUpNearby: () => {
    game.fishing.aimIceFish(game.camera,game.player.position,true);
    if(!game.fishing.pickUpFish(game.player.position)&&!game.fishing.pickUpFish(game.player.position,true))ui.toast('Подойди ближе к рыбе');
  },
  KeyV: () => {
    if (game.transport.mode()==='driver') {game.admin.setWheelie(true);return;}
    if(game.fishing.state.phase==='holding'){game.fishing.dropCatch(game.player.position,game.player.getForward(game.forward),game.world.surfaceHeight);return;}
    game.fishing.aimIceFish(game.camera,game.player.position,true);
    if(game.fishing.pickUpFish(game.player.position)||game.fishing.pickUpFish(game.player.position,true))return;
    cycleBait();
  },
  KeyH: () => {
    if (game.helicopter.active || (game.admin.allowed && game.helicopter.canBoardHere() && !game.transport.mode() && game.fishing.state.phase==='idle')) {
      game.helicopter.toggle(!game.transport.mode() && game.fishing.state.phase==='idle');
    } else changeScreen('drink');
  },
  Thermos: () => changeScreen('drink'),
  KeyB: say,
  KeyQ: () => {
    changeScreen('gear');
  },
  KeyG: () => { if (game.fishing.state.phase === 'idle') toggleRope(); },
  KeyP: () => game.admin.toggleDance(),
  KeyL: () => {
    if (game.transport.mode() === 'driver' ||
        (game.fishing.state.phase==='idle'&&game.transport.canSwitchParkedLight())) {
      game.transport.toggleHeadlight();
    }
  },
  HitchSled: () => {
    if (game.transport.canHitch()) game.transport.useRope();
  },
  KeyM: () => {
    if (game.fishing.state.phase === 'idle') game.transport.useVehicle();
    else ui.toast('Сначала закончи рыбалку и встань');
  },
  KeyX: () => {
    if (game.network && game.fishing.state.phase === 'idle') game.transport.useSeat(game.network);
    else ui.toast('Сначала закончи рыбалку и встань');
  },
  KeyN: () => {if(!game.fishingMap.switchTarget())ui.toast('Для переключения нужны минимум две карты');},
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
  if (mode && code !== 'KeyJ' && code !== 'KeyN' && code !== 'Tab' && code !== 'KeyM' && code !== 'KeyX' && !(mode === 'driver' && (code === 'KeyG' || code === 'KeyL' || code === 'KeyV' || code === 'HitchSled' || code === 'Space'))) return;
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
let pauseUpdatedAt=-Infinity;
function updateTripSummary(fishing,weather,warmth) {
  const minutes=Math.floor(weather.time??480);
  find('trip-time').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  find('pause-weather').textContent=weather.label||'';
  find('trip-heat').textContent=Math.round(warmth*100)+'%';
  find('trip-catch').textContent=fishing.catchCount+' · '+weight(fishing.totalMassKg);
  find('trip-flags').textContent=fishing.tipUpCount+' / '+fishing.tipUpLimit;
}
let forecastUpdatedAt=-Infinity;
function refreshForecast(now=performance.now()){
  if(!game)return;
  const {world,fishing,player}=game;
  const weather=world.state;
  const method=find('forecast-method').value;
  const forecast=fishing.getForecast(player.position,weather,method,find('forecast-preview').value);
  if(forecast.hypothetical) forecast.baseline=fishing.getForecast(player.position,weather,method);
  ui.renderForecast(forecast,weather,[60,180].map(seconds=>({seconds,weather:world.weatherForecast(seconds)})));
  forecastUpdatedAt=now;
}
function openFish(from) {
  fishReturn = from;
  changeScreen('fish');
}

function escape() {
  if(find('garage-viewer').open){find('garage-viewer').close();return;}
  if (screen === 'admin') changeScreen(adminReturn);
  else if (screen === 'holiday') closeHoliday();
  else if (screen === 'rental' || screen === 'cafe' || screen === 'mapshop') changeScreen('playing');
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
  else if (screen==='actions') changeScreen(actionsReturn);
  else if (['gear', 'drink', 'pause', 'specimen', 'catch'].includes(screen)) changeScreen('playing');
  else if (screen !== 'site' && siteMode) home();
}

const resetTouch = bindTouch(document, {
  move: (x, z) => game?.player.setTouchMove(x, z),
  look: (x, y) => game?.player.look(x, y),
  press(code){
    press(code);
    if(code==='KeyE'&&game.fishing.state.phase==='drilling')touchDrilling=true;
  },
  release(code){
    if(code==='KeyE')touchDrilling=false;
    release(code);
  },
  active: () => screen === 'playing',
});

installTouchEditor();
if (!soloBeta) {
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
}
for (const button of document.querySelectorAll('[data-records]')) button.addEventListener('click', () => {
  recordsReturn = screen === 'start' ? 'start' : 'pause';
  changeScreen('records');
  progression.openRecords();
  if(account?.hasAccount())void account.refreshProfile();
});
find('records-back').addEventListener('click', () => changeScreen(recordsReturn));
for (const button of document.querySelectorAll('[data-launch]')) button.addEventListener('click', launch);
find('back').addEventListener('click', home);
find('start').addEventListener('click', () => newSession(false));
find('again').addEventListener('click', () => {
  if(find('session-pending').hidden){newSession(true);return;}
  find('again').hidden=true;
  find('session-confirm').hidden=false;
  find('session-confirm').querySelector('button').focus();
});
find('session-discard').addEventListener('click',()=>newSession(true));
find('pause').addEventListener('click', () => changeScreen('pause'));
find('resume').addEventListener('click', () => changeScreen('playing'));
find('graphics-open').addEventListener('click', () => changeScreen('graphics'));
find('graphics-back').addEventListener('click', () => changeScreen('settings'));
find('settings').addEventListener('click', () => changeScreen('settings'));
find('tutorial-open').addEventListener('click', () => showTutorial('settings'));
find('tutorial-skip').addEventListener('click', finishTutorial);
find('tutorial-prev').addEventListener('click', () => {if(tutorialIndex>0){tutorialIndex--;updateTutorial();}});
find('tutorial-next').addEventListener('click', () => {
  if (tutorialIndex === tutorialSteps.length - 1) finishTutorial();
  else { tutorialIndex++; updateTutorial(); }
});
find('pause-actions').addEventListener('click', () => changeScreen('actions'));
find('soundings').onclick=find('survey-open').onclick=()=>notebook(game);
find('album').onclick=()=>notebook(game,true);
find('journal').addEventListener('click', () => openJournal('pause'));
find('fish').addEventListener('click', () => openFish('pause'));
find('forecast-method').addEventListener('change',()=>refreshForecast());
find('forecast-preview').addEventListener('change',()=>refreshForecast());
find('catch-journal').addEventListener('click', () => openJournal('catch'));
find('journal-back').addEventListener('click', () => changeScreen(journalReturn));
find('fish-back').addEventListener('click', () => changeScreen(fishReturn));
find('finish').addEventListener('click', () => changeScreen('catch'));
for (const button of document.querySelectorAll('[data-rig-menu]')) {
  button.addEventListener('click', () => openMarket('rig', button.dataset.rigMenu));
}
find('rig-open').addEventListener('click', () => {
  const phase=game.fishing.frameState.phase;
  if (phase!=='idle'&&!(phase==='seated'&&game.equipment.carriedItems.box))return;
  openMarket('rig','gear');
});
find('rope').addEventListener('click', toggleRope);
find('drink').addEventListener('click', () => offerOrDrink(false));
find('offer').addEventListener('click', () => offerOrDrink(true));
find('take-all').addEventListener('click', () => {
  const result = game.equipment.interact('all', game.player.position);
  if (!result.ok) return;
  changeScreen('playing');
  ui.toast('Снасти при тебе',1200);
});
for (const button of document.querySelectorAll('[data-item]')) button.addEventListener('click', () => {
  const item = button.dataset.item;
  game.equipment.interact(item, game.player.position);
  updateGear();
});
for (const button of document.querySelectorAll('[data-pause]')) button.addEventListener('click', () => changeScreen('pause'));
for (const button of document.querySelectorAll('[data-resume]')) button.addEventListener('click', () => changeScreen(screen==='actions'?actionsReturn:'playing'));
for (const button of document.querySelectorAll('[data-game-action]')) button.addEventListener('click', () => {
  changeScreen('playing');
  const code=button.dataset.gameAction;
  if(code==='KeyV'&&button.closest('#actions-screen')&&game.fishing.frameState.phase!=='holding'){
    cycleBait();return;
  }
  press(code);release(code);
});
for (const input of [volume, sensitivity]) input.addEventListener('input', () => {
  storage.setSetting(input.id, Number(input.value) / 100);
  applySettings(game?.player, game?.audio);
});
applySettings();

window.addEventListener('account-profile-updated', () => applySettings(game?.player, game?.audio));
window.addEventListener('resize', resize);
window.addEventListener('blur', stopControls);
document.addEventListener('visibilitychange',()=>{frameEnd=0;if(game)game.previousTime=null;});
let mouseCaptured = false;
document.addEventListener('pointerlockchange', () => {
  const wasCaptured = mouseCaptured;
  mouseCaptured = document.pointerLockElement === canvas;
  if (wasCaptured && !mouseCaptured && screen === 'playing' && !rodControls.dialog.open) changeScreen('pause');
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
  if(find('layout-editor').open)return;
  if(screen==='playing'&&!rodControls.dialog.open&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
    const step={Minus:-1,NumpadSubtract:-1,Equal:1,NumpadAdd:1}[event.code];
    if(step&&game.fishing.adjustDrag(step)){event.preventDefault();return;}
  }
  if(rodControls.dialog.open){
    if(!event.altKey&&!event.ctrlKey&&!event.metaKey&&/^Digit[123]$/.test(event.code)){
      event.preventDefault();
      if(!event.repeat)rodControls.take(Number(event.code.at(-1))-1);
    }
    return;
  }
  if(screen === 'playing' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.isComposing && event.code === 'KeyU') {
    event.preventDefault();
    if(!event.repeat) setCleanView(!root.classList.contains('clean-view'));
    return;
  }
  if (screen === 'loading' || screen === 'site' || event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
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
    if (!event.repeat) press(event.shiftKey&&/^Digit[123]$/.test(event.code)?'Rod'+event.code.at(-1):event.code);
  }
});
window.addEventListener('keyup', (event) => release(event.code));
let wheelTime = -Infinity;
canvas.addEventListener('wheel', event => {
  if(screen==='playing'&&event.deltaY&&!event.ctrlKey&&!event.metaKey&&game?.fishing.frameState.phase==='reeling'){
    event.preventDefault();
    if(event.timeStamp-wheelTime>=75 && game.fishing.adjustDrag(-Math.sign(event.deltaY)))wheelTime=event.timeStamp;
    return;
  }
  if (screen !== 'playing' || !game || !['waiting','bite'].includes(game.fishing.state.phase) || !event.deltaY || event.ctrlKey) return;
  event.preventDefault();
  if (event.timeStamp-wheelTime<120) return;
  wheelTime=event.timeStamp;
  game.fishing.adjustDepth(-Math.sign(event.deltaY));
}, {passive:false});

function frame(now) {
  const elapsed=game.previousTime===null?0:Math.max(0,now-game.previousTime);
  const dt=Math.min(.10,elapsed/1000);
  game.previousTime = now;
  if (!root.hidden) {
    const { world, player, audio, npc, equipment, fishing, camera, renderer, scene, rodTip, forward, session, transport, remoteTipUps } = game;
    const playing = screen === 'playing';
    storage.tickRental(elapsed,game.sessionStarted&&!document.hidden&&!["start","loading","site"].includes(screen)&&elapsed<5000);
    const started=playing?performance.now():0;
    let worldMs=0;
    const menuActive = screen === 'admin' || screen === 'pause' || screen === 'settings' || screen === 'graphics'
      || (screen === 'records' && recordsReturn === 'pause')
      || (screen === 'account' && accountReturn === 'pause')
      || (screen === 'journal' && journalReturn === 'pause')
      || (screen === 'rooms' && roomsReturn === 'pause')
      || (screen === 'tutorial' && tutorialReturn === 'settings');
    const simulationActive = playing || menuActive || (game.sessionStarted && !['start','loading','site'].includes(screen));
    const state = fishing.frameState;
    const lease=storage.rentalStatus();
    let gear;
    let currentFishing = state;
    const step = simulationActive ? dt : 0;
    const skins=storage.state.collection.equipped;
    player.setSkins(skins);
    equipment.setDrill(skins[1]);
    equipment.syncRods(storage.state.market.rodSets);
    transport.setSkins(skins);
    game.holiday.update(player.position,playing);
    game.admin.update(playing, state.phase, transport.mode());
    const phase = game.admin.dancing ? 'dance' : (state.phase === 'waiting' || state.phase === 'bite') ? 'fishing' : state.phase;
    let weather = world.state;
    const helicopterRide = game.helicopter.update(step, playing, !transport.mode() && state.phase === 'idle');
    const rideStart=playing?performance.now():0;
    const transportRide=transport.update(dt,playing&&!game.helicopter.active,lease);
    let rideMs=playing?performance.now()-rideStart:0;
    const ride=helicopterRide||transportRide;
    const mode = transport.mode();
    const driving=playing&&mode==='driver';
    audio.setEngine(driving, transport.getVehicleSpeed(), driving ? transport.getVehicleThrottle() : 0,
      playing&&!mode&&!game.helicopter.active ? transport.parkedIdleGain(lease) : 0,driving&&transport.starting);
    player.setPilotHidden(game.helicopter.active);
    player.setEquipment(equipment.carriedItems, state.catchCount || 0);
    const rig = state.castRig ?? storage.getRig();
    player.setTackle(rig.rod,rig.nod,rig.reel);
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
      const worldStart=performance.now();
      world.update(dt, camera,transport.getRenderRoster());
      const worldEnd=performance.now();
      worldMs=worldEnd-worldStart;
      weather = world.state;
      transport.updateSled(dt, forward);
      if(playing)rideMs+=performance.now()-worldEnd;
      gear=equipment.state;
      audio.setSled(gear.speed);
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
      currentFishing = fishing.frameState;
      equipment.placeBox(dt,currentFishing,player.position);
      game.birds.update(weather,player.position);
      if(playing){
        const busy=Boolean(mode||game.helicopter.active);
        game.sonar.update(dt,currentFishing,busy);
        game.underwater.update(currentFishing,busy);
        rodControls.update(currentFishing,busy,gear.inventory.rod);
      }
      if(screen==='pause' && now-pauseUpdatedAt>=500){
        updateTripSummary(currentFishing,weather,session.warmth);
        pauseUpdatedAt=now;
      }
      const inCafe=world.isInCafe(player.position.x,player.position.z,player.position.y);
      if(playing)player.snowWear(dt,weather,currentFishing.seated&&!mode,inCafe);
      game.breath(dt,camera,weather,walk,currentFishing,
        !playing||inCafe||!!mode||game.helicopter.active||root.classList.contains('clean-view'));
      if(playing)coolDown(session,dt,weather?.storm||0,inCafe);
      game.fishingMap.update(player);
      if(playing){
      fishing.aimIceFish(camera,player.position,!mode);
      const trader = aimedTrader(currentFishing.phase);
      const nearSled=equipment.canAccess(player.position),nearNpc=npc.nearby(player.position);
      const target = touchAction(currentFishing,trader,gear,nearSled,nearNpc,lease);
      const rentalTime=rentalHud(lease);
      ui.draw(currentFishing, session.warmth, weather, {
        inventory:gear.inventory,aimedIceFish:fishing.aimedIceFish,nearSled,nearNpc,
        piloting:game.helicopter.active,tow:gear.tow,
        trader,
        insulated:session.insulated,
        holidayHint:trader==='tree'?game.holiday.hint():'',
        rentalLabel:lease.active?'Управление арендой':'Прокат и гараж',
        rentalInfo:lease.active?rentalTime:'Покупка и выбор снегохода',
        mapActive:game.fishingMap.active(),
        mapLabel:game.fishingMap.actionLabel(),
        mapHint:game.fishingMap.actionHint(),
        touchTarget: target,
        vehicleStopped: transport.stopped,
        canHitch: playing && mode === 'driver' && transport.canHitch(),
        headlight: transport.headlight,
        vehicleSpeed: transport.getVehicleSpeed(),
        travelMode: mode,
        rentalTime,
      });
      }
      if(playing)audio.surroundings(dt,weather,world,player.position,inCafe,camera);
      audio.setWind(Math.min(1,.035 + (weather?.gustWind || 0) / 25 * .94)*(inCafe ? .12 : 1));
      audio.setMovementSound(!mode && walk?.moving ? (walk.running ? 'run' : 'walk') : null);
      if (walk?.stepped && world.canDrill(player.position.x, player.position.z) && now > game.iceSoundAt) {
        audio.play('ice');
        game.iceSoundAt = now + 4400 + Math.random() * 5700;
      }
    } else {
      audio.setMovementSound(null);
      world.update(0, camera);
    }
    if((screen==='rental'||screen==='mapshop')&&now-rentalRefreshAt>=1000){rentalRefreshAt=now;if(screen==='rental')updateRentalScreen();else game.fishingMap.renderShop();}
    if(screen==='fish' && now-forecastUpdatedAt>=1000)refreshForecast(now);
    if (game.network) {
      const networkPhase = mode === 'driver' ? 'vehicle' : currentFishing.phase === 'bite' ? 'waiting' : ['drilling', 'seated', 'waiting', 'reeling', 'holding', 'clearing'].includes(currentFishing.phase) ? currentFishing.phase : 'idle';
      game.network.tick(now, () => ({ skins, x: player.position.x, y: player.position.y, z: player.position.z,
        yaw: Math.atan2(forward.x, forward.z), phase: networkPhase, catchCount: currentFishing.catchCount,
        action: fishing.networkAction(), drillAngle: currentFishing.drillAngle, drillProgress: currentFishing.progress, ...transport.snapshot(), helicopter: game.helicopter.snapshot(), dance: game.admin.dancing, ...(game.helicopter.active ? { vehicle: null } : {}) }));
      transport.drawAvatars(dt);
      remoteTipUps.update(transport.getRenderRoster(), dt);
    }
    const tracksStart=playing?performance.now():0;
    if(simulationActive)game.snowTracks.update(dt,weather,{
      position:player.position,walking:playing&&!mode&&!game.helicopter.active&&Boolean(walk?.moving),
      vehicle:{x:transport.vehiclePosition.x,z:transport.vehiclePosition.z,yaw:transport.vehicleYaw,steer:transport.vehicleSteer,edition:transport.vehicleEdition},
      sled:{...gear,loaded:transport.sledOccupied},
      driving:mode==='driver'&&!game.helicopter.active,
    },transport.getRenderRoster());
    const trackMs=playing?performance.now()-tracksStart:0;
    game.campLights.update(player,camera,Boolean(transport.mode()) || game.helicopter.active,weather.snowfall);
    const drawStart=playing?performance.now():0;
    // Limit GPU work only. Never skip controls, bites or network updates.
    graphics.terrainMs=0;
    if (graphics.shouldRender(now, screen)) {
      if (graphics.adapt(now, screen)) resize();
      if(playing)game.underwater.render(renderer,now);
      if (screen === 'specimen') game.catchView.draw(renderer, now);
      else {
        graphics.render(game,root.classList.contains('clean-view'),screen==='cafe'?cafeReader.camera(now,camera):null);
        if(playing)capture(game);
      }
    }
    if(playing&&screen==='playing'&&!document.hidden){
      const end=performance.now();
      const gap=frameEnd?Math.max(0,started-frameEnd):0;
      const total=gap+end-started;
      if(total>=100)recordStall(total,drawStart-started,end-drawStart,gap,graphics.terrainMs,worldMs,rideMs,trackMs,driving);
      frameEnd=end;
    }
  }
  requestAnimationFrame(frame);
}
if (siteMode) {
  ui.showSite();
} else {
  launch();
}


