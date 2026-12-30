import { cameraUnit, cameraThumbnail } from './95-camera-unit.js?v=1';
import { sonarModel, sonarThumbnail } from './86-sonar.js?v=sonar1';
import { nodWarning } from './85-rig-load.js';
import { MAX_ACTIVE_TIPUPS } from './40-economy-rules.js?v=betaBalance1';
import { defaultLength, extension, setExtension, nodSetup } from './37-nod.js?v=nodphysics1';
import { portableModel } from './30-lighting.js?v=camp2';
import * as THREE from 'three';
import { ALL_RODS, ITEMS, TACKLE, SLOT_NAMES, FISH_STOCK, fishPrice, fishWeights, canKeepMinnow, tackleTiming, rigHookStrength } from './20-tackle.js?v=swim1';
import { createTackleModel, disposeTacklePreview } from './21-tackle-models.js?v=tackle2';

import { fitsMarket, targetScore } from './42-market-filters.js?v=betaBalance1';

const rubles = new Intl.NumberFormat('ru-RU');
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 0 });
const price = value => rubles.format(value) + ' ₽';
const mass = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });

function tackleStudioEnvironment(){
  const w=128,h=64,data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    const panel=(cx,cy,sw,sh)=>Math.exp(-((Math.min(Math.abs(u-cx),1-Math.abs(u-cx))/sw)**6+((v-cy)/sh)**6));
    const key=panel(.22,.31,.095,.15),fill=panel(.70,.40,.13,.20),rim=panel(.95,.50,.045,.30);
    const base=37+45*Math.sin(Math.PI*(1-v))**2;
    const i=(y*w+x)*4;
    data[i]=Math.min(255,base+190*key+120*fill+145*rim);
    data[i+1]=Math.min(255,base+174*key+133*fill+155*rim);
    data[i+2]=Math.min(255,base+150*key+150*fill+178*rim);data[i+3]=255;
  }
  const map=new THREE.DataTexture(data,w,h);
  map.mapping=THREE.EquirectangularReflectionMapping;map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  return map;
}

function createPreview(canvas) {
  let renderer, unavailable = false, current, active = false, gesture;
  let yaw = .60, drawToken=0;
  const scheduleDraw=()=>{
    if(!drawToken)drawToken=requestAnimationFrame(()=>{drawToken=0;draw();});
  };
  const cache = new Map();
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .001, 50);
  const sun = new THREE.DirectionalLight(0xffead6, 2.2);
  sun.position.set(3, 4, 2);
  const rim = new THREE.DirectionalLight(0xc9dfff,1.25);
  rim.position.set(-4,2,-3);
  scene.add(sun,rim,new THREE.HemisphereLight(0xe5edfc, 0x6d6358, 1.25));
  scene.environment=tackleStudioEnvironment();
  scene.environmentIntensity=.8;

  function draw() {
    if (!active || !current || !renderer) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio=renderer.getPixelRatio();
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio))
      renderer.setSize(width, height, false);
    // Fit the projected bounds so even long rods fill a wide preview.
    camera.position.set(Math.cos(yaw) * 5, 2.6, Math.sin(yaw) * 5);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const extent = current.bounds.clone().applyMatrix4(camera.matrixWorldInverse);
    const aspect = width / height;
    const half = .62 * Math.max(extent.max.y - extent.min.y, (extent.max.x - extent.min.x) / aspect, .01);
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  canvas.addEventListener('pointerdown', event => {
    if(gesture||event.button!==0)return;
    gesture = {id:event.pointerId,x:event.clientX};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (gesture?.id!==event.pointerId) return;
    yaw -= (event.clientX - gesture.x) * .012;
    gesture.x=event.clientX;
    scheduleDraw();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => { if(gesture?.id===e.pointerId)gesture=undefined; });
  }
  canvas.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    yaw += event.key === 'ArrowRight' ? .23 : -.23;
    draw();
  });
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);

  return (item,setup) => {
    active = Boolean(item);
    canvas.hidden = !active || unavailable;
    if (!active || unavailable){gesture=undefined;return;}
    if (!renderer) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      } catch {
        unavailable = true;
        canvas.hidden = true;
        return;
      }
    }
    if (!cache.has(item.id)) {
      const mesh = item.slot==='camera' ? cameraUnit() : item.slot==='sonar' ? sonarModel(item) : item.slot === 'light' ? portableModel(item.id) : createTackleModel(item);
      const bounds = new THREE.Box3().setFromObject(mesh);
      const rig = new THREE.Group();
      mesh.position.sub(bounds.getCenter(new THREE.Vector3()));
      rig.add(mesh);
      cache.set(item.id, { rig, bounds: new THREE.Box3().setFromObject(rig) });
    }
    const next=cache.get(item.id);
    if(current!==next)yaw=item.slot==='camera'?1.39:item.slot==='sonar'?1.25:item.slot==='lure'&&item.shape!=='balance'?1.17:item.slot==='lure'?.25:.60;
    current?.rig.removeFromParent();
    current = next;cache.delete(item.id);cache.set(item.id,current);
    if(cache.size>24){for(const [id,old] of cache){if(id===item.id)continue; if(['sonar','camera'].includes(ITEMS[id]?.slot))old.rig.traverse(o=>{o.material?.map?.dispose();o.material?.dispose();});
      if(ITEMS[id]?.slot!=='light')disposeTacklePreview(old.rig);cache.delete(id);break;}}
    if (setup && item.slot==='nod') {
      const mesh=current.rig.children[0];
      mesh.userData.bend(setup);
      mesh.position.set(0,0,0);
      mesh.position.sub(current.bounds.setFromObject(mesh).getCenter(new THREE.Vector3()));
      current.bounds.setFromObject(current.rig);
    }
    scene.add(current.rig);
    draw();
  };
}

// Pre-rendered images of the actual in-game models, indexed by stable item ID.
// Each atlas contains 12 columns and 9 rows of 128px cells.
const thumbnailIds = ["camp-torch","camp-lantern","camp-flood","deep-map","U1","M1","MX1","M2","MX2","M9","M3","MX3","M10","M4","M11","M5","B8","B9","UX1","U2","B10","UX2","U3","B11","UX3","U4","B12","U5","P1","PX1","P9","P2","PX2","P10","P3","PX3","P11","P4","P12","P13","P5","S1","SX1","H9","S2","SX2","H10","S3","SX3","H11","S4","H12","H13","S5","reel-0","reel-1","reel-2","reel-3","reel-4","reel-5","reel-6","reel-7","reel-8","reel-9","reel-10","reel-11","reel-12","reel-13","reel-14","reel-15","reel-16","reel-17","sinker-0","sinker-1","sinker-2","sinker-3","sinker-4","sinker-5","sinker-6","sinker-7","sinker-8","sinker-9","sinker-10","sinker-11","pro-line-0","pro-line-1","pro-line-2","pro-line-3","pro-line-4","pro-line-5","pro-line-6","pro-line-7","pro-line-8","pro-line-9","pro-line-10","pro-line-11","pro-line-12","pro-line-13","hook-4","hook-2","hook-1","hook-20","hook-22","maggot","dough","larva","fish-cut","shrimp","corn","ant","nymph","goat","banana","ball","cone","spoon-nail","spoon-tri","spoon-cast","spoon-deep","balance-small","balance-wide","balance-long","balance-slim","lavsan-soft","lavsan-mid","steel-nod","mono-010","mono-014","mono-020","hook-16","hook-12","hook-8","leader-none","leader-steel","drop","uralka","devil","salmo-2","rapala","mebaru","base-tipup","round-tipup","bloodworm","worm","minnow","feed","nod-lavsan-015","nod-lavsan-04","nod-lavsan-08","nod-steel-2","nod-steel-4","nod-steel-6","mono-008","mono-012","mono-016","mono-018","mono-022","mono-025","mono-028","hook-18","hook-14","hook-10","hook-6","leader-steel-15","leader-steel-25","leader-titanium","leader-fluoro","drop-silver","drop-copper","uralka-black","uralka-gold","devil-mini","devil-heavy","spoon-silver","spoon-copper","spoon-heavy","balance-perch","balance-blue","balance-heavy","tipup-fold","tipup-insulated","tipup-bright","ant-color-silver","ant-color-gold","ant-color-copper","ant-color-black","ant-color-chartreuse","ant-color-red","ant-color-glow","nymph-color-silver","nymph-color-gold","nymph-color-copper","nymph-color-black","nymph-color-chartreuse","nymph-color-red","nymph-color-glow","goat-color-silver","goat-color-gold","goat-color-copper","goat-color-black","goat-color-chartreuse","goat-color-red","goat-color-glow","banana-color-silver","banana-color-gold","banana-color-copper","banana-color-black","banana-color-chartreuse","banana-color-red","banana-color-glow","ball-color-silver","ball-color-gold","ball-color-copper","ball-color-black","ball-color-chartreuse","ball-color-red","ball-color-glow","cone-color-silver","cone-color-gold","cone-color-copper","cone-color-black","cone-color-chartreuse","cone-color-red","cone-color-glow","spoon-nail-color-silver","spoon-nail-color-gold","spoon-nail-color-copper","spoon-nail-color-black","spoon-nail-color-chartreuse","spoon-nail-color-red","spoon-nail-color-glow","spoon-tri-color-silver","spoon-tri-color-gold","spoon-tri-color-copper","spoon-tri-color-black","spoon-tri-color-chartreuse","spoon-tri-color-red","spoon-tri-color-glow","spoon-cast-color-silver","spoon-cast-color-gold","spoon-cast-color-copper","spoon-cast-color-black","spoon-cast-color-chartreuse","spoon-cast-color-red","spoon-cast-color-glow","spoon-deep-color-silver","spoon-deep-color-gold","spoon-deep-color-copper","spoon-deep-color-black","spoon-deep-color-chartreuse","spoon-deep-color-red","spoon-deep-color-glow","balance-small-color-silver","balance-small-color-gold","balance-small-color-copper","balance-small-color-black","balance-small-color-chartreuse","balance-small-color-red","balance-small-color-glow","balance-wide-color-silver","balance-wide-color-gold","balance-wide-color-copper","balance-wide-color-black","balance-wide-color-chartreuse","balance-wide-color-red","balance-wide-color-glow","balance-long-color-silver","balance-long-color-gold","balance-long-color-copper","balance-long-color-black","balance-long-color-chartreuse","balance-long-color-red","balance-long-color-glow","balance-slim-color-silver","balance-slim-color-gold","balance-slim-color-copper","balance-slim-color-black","balance-slim-color-chartreuse","balance-slim-color-red","balance-slim-color-glow","drop-color-silver","drop-color-gold","drop-color-copper","drop-color-black","drop-color-chartreuse","drop-color-red","drop-color-glow","uralka-color-silver","uralka-color-gold","uralka-color-copper","uralka-color-black","uralka-color-chartreuse","uralka-color-red","uralka-color-glow","devil-color-silver","devil-color-gold","devil-color-copper","devil-color-black","devil-color-chartreuse","devil-color-red","devil-color-glow","salmo-2-color-silver","salmo-2-color-gold","salmo-2-color-copper","salmo-2-color-black","salmo-2-color-chartreuse","salmo-2-color-red","salmo-2-color-glow","rapala-color-silver","rapala-color-gold","rapala-color-copper","rapala-color-black","rapala-color-chartreuse","rapala-color-red","rapala-color-glow","mebaru-color-silver","mebaru-color-gold","mebaru-color-copper","mebaru-color-black","mebaru-color-chartreuse","mebaru-color-red","mebaru-color-glow","drop-silver-color-silver","drop-silver-color-gold","drop-silver-color-copper","drop-silver-color-black","drop-silver-color-chartreuse","drop-silver-color-red","drop-silver-color-glow","drop-copper-color-silver","drop-copper-color-gold","drop-copper-color-copper","drop-copper-color-black","drop-copper-color-chartreuse","drop-copper-color-red","drop-copper-color-glow","uralka-black-color-silver","uralka-black-color-gold","uralka-black-color-copper","uralka-black-color-black","uralka-black-color-chartreuse","uralka-black-color-red","uralka-black-color-glow","uralka-gold-color-silver","uralka-gold-color-gold","uralka-gold-color-copper","uralka-gold-color-black","uralka-gold-color-chartreuse","uralka-gold-color-red","uralka-gold-color-glow","devil-mini-color-silver","devil-mini-color-gold","devil-mini-color-copper","devil-mini-color-black","devil-mini-color-chartreuse","devil-mini-color-red","devil-mini-color-glow","devil-heavy-color-silver","devil-heavy-color-gold","devil-heavy-color-copper","devil-heavy-color-black","devil-heavy-color-chartreuse","devil-heavy-color-red","devil-heavy-color-glow","spoon-silver-color-silver","spoon-silver-color-gold","spoon-silver-color-copper","spoon-silver-color-black","spoon-silver-color-chartreuse","spoon-silver-color-red","spoon-silver-color-glow","spoon-copper-color-silver","spoon-copper-color-gold","spoon-copper-color-copper","spoon-copper-color-black","spoon-copper-color-chartreuse","spoon-copper-color-red","spoon-copper-color-glow","spoon-heavy-color-silver","spoon-heavy-color-gold","spoon-heavy-color-copper","spoon-heavy-color-black","spoon-heavy-color-chartreuse","spoon-heavy-color-red","spoon-heavy-color-glow","balance-perch-color-silver","balance-perch-color-gold","balance-perch-color-copper","balance-perch-color-black","balance-perch-color-chartreuse","balance-perch-color-red","balance-perch-color-glow","balance-blue-color-silver","balance-blue-color-gold","balance-blue-color-copper","balance-blue-color-black","balance-blue-color-chartreuse","balance-blue-color-red","balance-blue-color-glow","balance-heavy-color-silver","balance-heavy-color-gold","balance-heavy-color-copper","balance-heavy-color-black","balance-heavy-color-chartreuse","balance-heavy-color-red","balance-heavy-color-glow"];
const thumbnailIndices = new Map(thumbnailIds.map((id,index)=>[id,index]));
function setThumbnail(element,item){
  if(item.slot==='camera'){element.append(cameraThumbnail());return;}
  if(item.slot==='sonar'){element.append(sonarThumbnail(item));return;}
  const index=thumbnailIndices.get(item.id);
  if(index===undefined){element.classList.add('market-thumb-missing');element.textContent='Нет изображения';return;}
  const cell=index%108;
  const redesigned=['rod','reel','lure','supply'].includes(item.slot);
  const atlas=redesigned?'tackle-thumbs-':'market-thumbs-';
  element.style.backgroundImage='url("./assets/images/'+atlas+Math.floor(index/108)+'.webp?v='+(redesigned?'tackle1':'market4')+'")';
  element.style.backgroundPosition=(cell%12)*100/11+'% '+Math.floor(cell/12)*100/8+'%';
}

export function createMarketUI(document, storage, close, getTipUpStock=()=>null) {
  let deployed=null;
  const screen = document.getElementById('market-screen');
  const title = screen.querySelector('h2');
  const wallet = screen.querySelector('[data-wallet]');
  const rigSetup = screen.querySelector('[data-rig-setup]');
  const rigBait = screen.querySelector('[data-rig-bait]');
  const rigParts = screen.querySelector('[data-rig-parts]');
  const filters = screen.querySelector('[data-filters]');
  const list = screen.querySelector('[data-list]');
  const detail = screen.querySelector('[data-detail]');
  const sidebar=screen.querySelector('.market-sidebar');
  const extraFilters=screen.querySelector('.market-extra-filters');
  const mobile = window.matchMedia('(pointer: coarse) and (max-width: 1024px), (hover: none) and (max-width: 1024px)');
  const dock = document.createElement('div');
  dock.className = 'purchase-dock';
  screen.append(dock);
  function positionActions() {
    if (screen.dataset.market !== "shop") return;
    if (!mobile.matches) {
      detail.append(...dock.querySelectorAll('button'));
      dock.replaceChildren();
      return;
    }
    const buttons = detail.querySelectorAll('button:not([data-favorite-toggle])');
    if (!buttons.length) return;
    const label = document.createElement('strong');
    label.textContent = detail.querySelector('h3').textContent;
    dock.replaceChildren(label, ...buttons);
  }
  mobile.addEventListener('change', positionActions);
  const status = screen.querySelector('[role="status"]');
  const canvas = screen.querySelector('canvas');
  const preview = createPreview(canvas);
  const search = screen.querySelector('[data-search]');
  const sort = screen.querySelector('[data-sort]');
  const inspect = screen.querySelector('.market-inspect');
  const normalize = value => String(value??'').trim().toLowerCase().replaceAll('ё','е').replace(/[,]/g,'.');
  const favoriteKey='mumarikha.shop.favorites.v1';
  let favorites=new Set();
  try {const ids=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(ids))favorites=new Set(ids.filter(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)));}catch{}
  const saveFavorites=()=>{try{localStorage.setItem(favoriteKey,JSON.stringify([...favorites]));}catch{}};
  const matchesSearch=(item,query)=>{const description=normalize([item.name,item.category,item.weight,item.description].filter(v=>v!==undefined).join(' '));return query.split(/\s+/).every(word=>description.includes(word));};
  let listKey='', searchTimer;
  function refreshCatalog() {
    list.scrollTop = inspect.scrollTop = 0;
    status.textContent = '';
    selected = null;
    render();
  }
  search.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(!screen.hidden)refreshCatalog();},100);});
  sort.addEventListener('change', refreshCatalog);
  const market = storage.state.market;
  let kind, slot, selected;
  let shelf = 'rod';
  let rodCategory = 'all';
  const defaults=()=>({fish:'all',weight:'all',color:'all',weather:'all',budget:'',owned:false,favorite:false,spec:'all'});
  let advanced=defaults();
  const categories = {
    rod: [['mormyshka','Мормышечные'],['bezmotyl','Безмотыльные'],['predator','Для хищника'],['heavy','Тяжёлые']],
    lure: [['jig','Мормышки'],['spoon','Блёсны'],['balance','Балансиры']],
    nod: [['mormyshka','Мормышечные'],['spoon','Для блёсен'],['balance','Балансирные']],
    line: [['fine','Тонкие'],['strong','Усиленные'],['premium','Флюорокарбон и шнуры']],
    reel: [['light','Лёгкие'],['medium','Средние'],['heavy','Тяжёлые']],
    sinker: [['light','Лёгкие'],['heavy','Тяжёлые']],
    hook: [['small','Мелкие'],['medium','Средние'],['large','Крупные']],
    leader: [['none','Без поводка'],['metal','Металлические'],['fluoro','Флюорокарбон']],
    tipup: [['bar','На планке'],['disc','На диске']],
    supply: [['bait','Наживка'],['feed','Прикормка']],
  };

  screen.querySelector('[data-close]').addEventListener('click', close);
  rigBait.addEventListener('change', () => { storage.setBait(rigBait.value); render(); });
  const node = (tag, str, parent) => {
    const element = document.createElement(tag);
    element.textContent = str;
    parent.append(element);
    return element;
  };
  function button(parent, label, action, disabled = false) {
    const result = node('button', label, parent);
    result.type = 'button';
    result.disabled = disabled;
    result.addEventListener('click', action);
    return result;
  }
  function announce(message) {
    render();
    status.textContent = message;
    if (!screen.contains(document.activeElement)) screen.querySelector('[data-close]').focus();
  }

  function showNod(item) {
    const rig=storage.getRig();
    const label=node('label','',detail);
    const info=node('p','',detail);
    const normal=defaultLength(item);
    const adjustable=!item.price || market.owned.includes(item.id);
    function describe() {
      const setup=nodSetup(item,rig.lure,market.bait,rig.sinker);
      preview(item,setup);
      const degrees=Math.round(setup.angle*180/Math.PI);
      label.textContent='Рабочая длина · '+(setup.length/10).toLocaleString('ru-RU')+' см';
      const load=market.bait==='jig'?rig.lure.name:(ITEMS[market.bait]?.name||'Наживка')+' с огрузкой';
      const advice=nodWarning({...rig,nod:item},market.bait) || (degrees<20?'Слишком жёсткий. Выдвини кивок или возьми мягче.':
        degrees>50?'Перегрузка. Укороти кивок или возьми жёстче.':'Рабочий изгиб.');
      info.textContent=load+' · '+setup.mass.toLocaleString('ru-RU')+' г · около '+degrees+'°. '+advice;
    }
    if (adjustable) {
      const slider=node('input','',detail);
      slider.type='range'; slider.min=normal-35; slider.max=normal+15; slider.value=extension(item);
      slider.id='nod-extension'; label.htmlFor=slider.id;
      slider.style.cssText='width:100%;accent-color:#393533;min-height:28px;touch-action:pan-y';
      slider.oninput=()=>{setExtension(item,Number(slider.value));describe();};
      slider.ondblclick=()=>{slider.value=normal;slider.oninput();};
    }
    describe();
  }

  function renderRigSetup() {
    rigBait.replaceChildren();
    const artificial = node('option', 'Мормышка, блесна или балансир', rigBait);
    artificial.value = 'jig';
    for (const item of TACKLE.filter(item => item.hook)) {
      const live=item.id==='minnow' && deployed?.reserved;
      const stock=live ? deployed.free : market.supplies[item.id] || 0;
      const option = node('option', item.name + ' · ' + stock + ' шт.', rigBait);
      if(live) option.textContent+=' · на жерлицах '+deployed.reserved;
      option.value = item.id;
      option.disabled = stock <= 0;
    }
    rigBait.value = market.bait;

    rigParts.replaceChildren();
    const rig = storage.getRig();
    for (const [key, label] of Object.entries({
      rod: 'Удилище', lure: 'Приманка', nod: 'Кивок', line: 'Леска',
      reel:'Катушка', sinker:'Грузило', hook: 'Крючок', leader: 'Поводок', tipup: 'Жерлица',
    })) {
      node('dt', label, rigParts);
      node('dd', rig[key].name, rigParts);
    }
  }

  function renderAdvanced(visibleCount){
    extraFilters.replaceChildren();
    function selectFilter(name,label,options){
      const group=node('label',label,extraFilters), select=node('select','',group);
      select.setAttribute('aria-label',label);
      for(const [value,title] of options){const option=node('option',title,select);option.value=value;}
      select.value=advanced[name];
      select.onchange=()=>{advanced[name]=select.value;refreshCatalog();};
    }
    if(slot==='lure'||slot==='supply'){
      selectFilter('fish','Целевая рыба',[['all','Любая'],['predators','Хищные'],['peaceful','Мирные'],...Object.entries(FISH_STOCK).map(([id,f])=>[id,f.name])]);
      if(advanced.fish!=='all')node('small','Подходящие модели: от ' + (["predators","peaceful"].includes(advanced.fish)?"25% по группе":"10% по виду") + '. По умолчанию — лучшие сначала.',extraFilters);
    }
    if(['lure','sinker','nod'].includes(slot)){
      selectFilter('weight','Вес приманки, г',[['all','Любой'],['0:0.5','До 0,5'],['0.5:1','0,5–1'],['1:3','1–3'],['3:7','3–7'],['7:12','7–12'],['12:Infinity','От 12']]);
    }
    if(slot==='lure'){
      selectFilter('color','Расцветка',[['all','Любая'],['standard','Основная модель'],['silver','Серебро'],['gold','Золото'],['copper','Медь'],['black','Чёрный'],['chartreuse','Салатовый'],['red','Красный'],['glow','Светонакопительная']]);
      selectFilter('weather','Условия',[['all','Любые'],['standard','Без бонуса'],['clear','Ясно'],['cloud','Непогода'],['dark','Ночь']]);
    }
    const specs={
      rod:['Допустимая нагрузка, кгс','maxLine',[[0,3],[3,7],[7,15],[15,Infinity]]],
      line:['Диаметр, мм','diameter',[[0,.12],[.12,.2],[.2,.3],[.3,Infinity]]],
      reel:['Нагрузка, кгс','maxDrag',[[0,5],[5,10],[10,20],[20,Infinity]]],
      hook:['Размер крючка','size',[[0,.95],[.95,1.25],[1.25,Infinity]]]
    };
    if(specs[slot]){
      const [label,field,ranges]=specs[slot];
      selectFilter('spec',label,[['all','Любой'],...ranges.map(([a,b])=>[field+':'+a+':'+b,b===Infinity?'От '+a:a+'–'+b])]);
    }
    if(kind==='shop'){
      const opts=[['','Любая'],['0','Бесплатно'],['300','До 300 ₽'],['1000','До 1 000 ₽'],['3000','До 3 000 ₽'],['10000','До 10 000 ₽']];
      const cash=String(market.cash);if(!opts.some(([v])=>v===cash))opts.push([cash,'По моему балансу']);
      if(advanced.budget!==''&&!opts.some(([v])=>v===advanced.budget))opts.push([advanced.budget,'До '+price(Number(advanced.budget))]);
      selectFilter('budget','Цена',opts);
      const label=node('label','',extraFilters);label.className='market-owned-filter';
      const box=node('input','',label);box.type='checkbox';box.checked=advanced.owned;
      label.append(document.createTextNode('Купленные'));box.onchange=()=>{advanced.owned=box.checked;refreshCatalog();};
    }
    const favLabel=node('label','',extraFilters);favLabel.className='market-owned-filter';
    const favBox=node('input','',favLabel);favBox.type='checkbox';favBox.checked=advanced.favorite;
    favLabel.append(document.createTextNode('Избранное'));favBox.onchange=()=>{advanced.favorite=favBox.checked;refreshCatalog();};
    button(extraFilters,'Сбросить фильтры',()=>{advanced=defaults();rodCategory='all';search.value='';sort.value='';refreshCatalog();});
    node('small','Найдено: '+visibleCount,extraFilters);
  }

  function render() {
    deployed=getTipUpStock();
    const scroll = list.scrollTop;
    screen.dataset.market = kind;
    status.textContent = '';
    title.textContent = kind === 'fish' ? 'Приём рыбы' : kind === 'rig' ? 'Ящик с приманками и оснасткой' : 'Рыболовные снасти';
    rigSetup.hidden = kind !== 'rig';
    if (kind === 'rig') renderRigSetup();
    wallet.textContent = 'Баланс ' + price(market.cash);
    
    screen.querySelector('.rod-categories')?.replaceChildren();
    filters.replaceChildren();
    detail.replaceChildren();
    dock.replaceChildren();

    if (kind === 'fish') {
      listKey='';list.replaceChildren();preview(null);
      if (!market.unsold.length) {
        node('p', 'Улов на продажу пока пуст. Положи пойманную рыбу в своё корыто.', list);
        return;
      }
      const total = market.unsold.reduce((sum, fish) => sum + fishPrice(fish), 0);
      const request=storage.cafeRequest();
      if(request.saleId&&market.unsold.length>1){
        const remaining=total-request.amount+request.bonus;
        button(filters,'Оставить 1 шт. для кафе · Продать остальное за '+price(remaining),()=>{
          const earned=storage.sellOthers(request);
          announce(earned?'Получено '+price(earned)+' · Рыба для кафе в корыте':'Заказ изменился, проверьте улов');
        });
      }
      button(filters, 'Продать весь улов · ' + price(total), () => {
        announce('Получено ' + price(storage.sell()));
      });
      for (const fish of market.unsold) {
        button(list, (fish.saleId===request.saleId?'Для кафе · ':'') + fish.name + ' · ' + mass.format(fish.massKg) + ' кг · Продать за ' + price(fishPrice(fish)), () => {
          announce('Получено ' + price(storage.sell(fish.saleId)));
        });
        if(canKeepMinnow(fish)) button(list, 'В живцы · '+fish.name+' · вместо '+price(fishPrice(fish)),()=>{if(storage.keepMinnow(fish.saleId))announce('Сохранён 1 живец');});
      }
      return;
    }

    const owned = id => !ITEMS[id].price || market.owned.includes(id);
    const tabs = Object.entries(SLOT_NAMES).filter(([key])=>kind!=='rig'||key!=='chart').flatMap(([key, label]) =>
      key === 'lure' ? [['jig', 'Мормышки'], ['metal', 'Блёсны и балансиры']]
        : [[key, key === 'supply' ? 'Наживка' : label]]);
    for (const [key, label] of tabs) {
      const tab = button(filters, label, () => {
        search.value = '';
        list.scrollTop = inspect.scrollTop = 0;
        shelf = key;
        slot = key === 'jig' || key === 'metal' ? 'lure' : key;
        rodCategory = 'all'; advanced=defaults();
        selected = kind === 'rig' ? market.equipped[slot] : null;
        render();
        filters.querySelector('[aria-pressed="true"]').focus();
      });
      tab.setAttribute('aria-pressed', key === shelf);
    }


    const catFilters = screen.querySelector('.rod-categories');
    const groups = shelf === 'jig' ? [] : shelf === 'metal' ? categories.lure.slice(1) : categories[slot] || [];


    for (const [key, label] of [['all', 'Все'], ...groups]) {
      const tab = button(catFilters, label, () => {
        list.scrollTop = inspect.scrollTop = 0;
        search.value = '';
        rodCategory = key;
        selected = null;
        render();
        catFilters.querySelector('[aria-pressed="true"]')?.focus();
      });
      tab.setAttribute('aria-pressed', key === rodCategory);
    }
    const slotPool = TACKLE.filter(item => item.slot === slot &&
      (slot !== 'lure' || (shelf === 'jig') === (item.category === 'jig')) &&
      (!item.legacy || (kind==='rig'&&owned(item.id))));
    const query = normalize(search.value);
    const visible = slotPool.filter(item => (kind !== 'rig' || slot === 'supply' || owned(item.id))
      && matchesSearch(item,query) && (!advanced.favorite||favorites.has(item.id)) && fitsMarket(item,{...advanced,category:rodCategory},owned(item.id)));
    renderAdvanced(visible.length);
    if (!sort.value && advanced.fish!=='all') visible.sort((a,b)=>targetScore(b,advanced.fish)-targetScore(a,advanced.fish));
    if (sort.value === 'name') visible.sort((a,b) => a.name.localeCompare(b.name, 'ru'));
    if (sort.value === 'low' || sort.value === 'high') {
      visible.sort((a,b) => (a.price - b.price) * (sort.value === 'low' ? 1 : -1));
    }
    
    if (visible.length === 0) {
      listKey='';list.replaceChildren();preview(null);
      node('p', query ? 'Ничего не найдено. Измени запрос или выбери другой раздел.' : 'В этой категории пока нет доступных снастей.', list);
      return;
    }

    const item = visible.find(item => item.id === selected) ?? visible[0];
    selected = item.id;
    
    const tiles=visible.map(entry=>{
      const equipped=market.equipped[entry.slot]===entry.id;
      const count=entry.slot==='tipup'?market.tipupCounts?.[entry.id]||0:entry.slot==='supply'?market.supplies[entry.id]||0:null;
      const state=[equipped?'Выбрано':count===null&&owned(entry.id)?'Куплено':'',count!==null?'В наличии '+count+' шт.':''].filter(Boolean).join(' · ');
      const used=entry.id==='minnow'?deployed?.reserved:deployed?.placed[entry.id];
      return {entry,state:used?state+' · свободно '+Math.max(0,count-used):state,favorite:favorites.has(entry.id)};
    });
    const newKey=kind+'|'+tiles.map(({entry,state,favorite})=>entry.id+':'+state+':'+favorite).join('|');
    if(newKey!==listKey){
      listKey=newKey;
      const fragment=document.createDocumentFragment();
      for(const {entry,state,favorite} of tiles){
        const row=button(fragment,'',()=>{
          inspect.scrollTop=0;selected=entry.id;render();
          list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
        });
        row.className='market-tile';row.dataset.itemId=entry.id;
        const image=node('span','',row);image.className='market-thumb';image.setAttribute('aria-hidden','true');setThumbnail(image,entry);
        row.title=entry.name;
        const label=node('span',entry.name,row);label.className='market-tile-name';
        node('b',entry.price?price(entry.price):'Бесплатно',row);
        if(state||favorite)node('small',[favorite?'★':'',state].filter(Boolean).join(' '),row);
      }
      list.replaceChildren(fragment);
    }
    for(const row of list.querySelectorAll('[data-item-id]'))row.setAttribute('aria-pressed',String(row.dataset.itemId===selected));
    list.scrollTop = scroll;
    canvas.setAttribute('aria-label', '3D-модель ' + item.name + '. Поворот стрелками или перетаскиванием.');
    if(item.slot!=='nod')preview(item);
    node('h3', item.name, detail);
    const favorite=button(detail,favorites.has(item.id)?'★ В избранном':'☆ В избранное',()=>{
      if(favorites.has(item.id))favorites.delete(item.id);else favorites.add(item.id);
      saveFavorites();render();
    });favorite.dataset.favoriteToggle='true';favorite.setAttribute('aria-pressed',String(favorites.has(item.id)));
    if (item.price) node('strong', 'Цена: ' + price(item.price), detail).className = 'item-price';
    if (item.slot === 'rod') {
      node('p', 'Катушка показана для примера и приобретается отдельно.', detail);
      const specs = node('dl', '', detail);
      for (const [label, value] of [
        ['Длина удочки', Math.round(item.length * 100) + ' см'],
        ['Чувствительность', item.sensitivity + '/10'],
        ['Комфортное вываживание', 'до ' + mass.format(item.comfort) + ' кг, зависит от всей оснастки'],
        ['Предельная нагрузка', item.maxLine+' кгс'],
      ]) {
        const cell = node('div', '', specs);
        node('dt', label + ': ', cell);
        node('dd', value, cell);
      }
    }
    node('p', item.description, detail);
    const rig=storage.getRig();
    const candidate={...rig,[item.slot]:item};
    if(['rod','line','reel','hook','lure'].includes(item.slot)){
      const loads={Удилище:candidate.rod.maxLine,Катушка:candidate.reel.maxDrag,Леска:candidate.line.strength,Крючок:rigHookStrength(candidate,market.bait)};
      const min=Math.min(...Object.values(loads)), weakest=Object.entries(loads).filter(([,v])=>v===min).map(([k])=>k).join(', ');
      node('p','Запас оснастки: '+min+' кгс. Ограничивает: '+weakest+'. '+(item.slot!=='line' && item.price && min<(item.maxLine||item.maxDrag)?'Для использования всей мощности потребуется усилить другие детали.':''),detail);
      if(rig[item.slot]?.id!==item.id){
        const previous=Math.min(rig.rod.maxLine,rig.reel.maxDrag,rig.line.strength,rigHookStrength(rig,market.bait)),delta=min-previous;
        node('p','Сейчас: '+rig[item.slot].name+' · запас всей оснастки '+mass.format(previous)+' кгс. После замены: '+mass.format(min)+' кгс ('+(delta>0?'+':'')+mass.format(delta)+').',detail);
      }
    }
    if(['rod','line','nod','leader','hook','lure','sinker'].includes(item.slot)){
      const bait=item.slot==='lure'?'jig':market.bait;
      const before=tackleTiming(rig,bait),after=tackleTiming(candidate,bait);
      const delta=Math.round(100*(after/before-1));
      const warning=nodWarning(candidate,bait);
      if(warning) node('p','Заброс недоступен. '+warning,detail);
      else if(nodWarning(rig,bait))node('p','После замены можно забрасывать.',detail);
      else node('p','Интервал клёва с '+(bait==='jig'?'искусственной приманкой':'текущей наживкой')+': '+(delta>0?'+':'')+delta+'% после замены. Меньше — быстрее.',detail);
    }
    if(item.slot==='lure' && item.profile==='heavy' && rig.rod.action==='light') node('p','Тяжёлая приманка хуже работает с установленной лёгкой удочкой.',detail);
    if(item.slot==='sinker' && market.bait==='jig')node('p','Грузило не влияет на искусственную приманку: у неё собственный вес.',detail);
    if(item.slot==='supply' && item.hook)node('p','Рекомендуемый крючок: '+ITEMS[item.hook].name,detail);
    if (item.slot === 'nod') showNod(item);
    const requirement=item.slot==='camera'?storage.cameraRequirement():'';
    if(item.slot==='camera'){
      if(requirement)node('strong',requirement,detail);
      node('p','Нажми 3 или «Камера» у лунки. Монитор встанет на лёд слева. 4 — подсветка, 5 — увеличение, 6 — глубина, 7 — поворот, 8 — исходный ракурс. Повторное нажатие 3 уберёт прибор.',detail);
      node('p','В одной лунке помещается только один прибор. Перед установкой камеры убери эхолот.',detail);
    }
    if(item.slot==='sonar'){
      node('p','После покупки выбран автоматически. У открытой лунки нажми O или кнопку «Эхолот». Датчик убирается при отходе. Заряд восстанавливается за 5 минут в выключенном состоянии.',detail);
      node('p','I — чувствительность, K — масштаб, 0 — звук. Голубая линия показывает приманку, жёлтые отметки — рыбу. Справа свежие показания.',detail);
    }
    if (item.slot === 'light') node('p','Y — включить или выключить. U — поставить или забрать. На телефоне нажми «Ещё». У лунки луч направится на неё. Каждый вид можно поставить отдельно.',detail);
    if (item.slot === 'tipup') {
      const ownedCount = market.tipupCounts?.[item.id] || 0;
      node('p', 'В наличии: ' + ownedCount + ' шт. Одновременно можно установить не более ' + MAX_ACTIVE_TIPUPS + ' жерлиц всех моделей.', detail);
      const used=deployed?.placed[item.id]||0;
      if (used) node('p','На льду '+used+' · свободно '+Math.max(0,ownedCount-used),detail);
      if (ownedCount >= MAX_ACTIVE_TIPUPS) node('p', 'У вас уже достаточно жерлиц этой модели. Покупка лишней не увеличит лимит.', detail);
    }
    if (item.targets) {
      node('p','Целевая рыба · '+Object.keys(item.targets).map(id=>FISH_STOCK[id].name+(id==='burbot'?' (только ночью)':'')).join(', '),detail);
      const weights = Object.entries(fishWeights(item)).filter(([, weight]) => weight > 0);
      const chances = weights.sort((a,b)=>b[1]-a[1]).slice(0,4)
        .map(([id,weight])=>FISH_STOCK[id].name+' '+percent.format(weight));
      node('p', 'Чаще всего днём · ' + chances.join(' · '),detail);
      const info=node('details','',detail);
      node('summary','Все шансы на поклёвку',info);
      const night=fishWeights(item,true), day=fishWeights(item);
      const odds=new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1});
      const show=w=>w>0 && w<.001?'<0,1%':odds.format(w);
      for (const id of Object.keys(item.targets)) {
        node('p', FISH_STOCK[id].name+' · '+(day[id]?'день '+show(day[id])+' / ночь '+show(night[id]):'только с 22:00 до 06:00 · '+show(night[id])),info);
      }
    }
    if (item.id==='minnow' && deployed?.reserved) node('p','Свободно '+deployed.free+' · на жерлицах '+deployed.reserved+'. Если снять жерлицу до поклёвки, живец вернётся в запас.',detail);
    else if (item.slot === 'supply') node('p', 'В запасе ' + market.supplies[item.id] + ' шт.', detail);
    if (kind === 'shop' && (item.slot === 'supply' || (item.slot === 'tipup' && item.price > 0) || !owned(item.id))) {
      const buyButton=button(detail, (item.slot === 'tipup' ? 'Купить 1 шт. · ' : item.slot === 'nod' ? 'Купить и установить · ' : 'Купить · ') + price(item.price), () => {
        if (storage.buy(item.id)) announce((item.slot==='nod' ? 'Кивок установлен · ' : 'Куплено · ') + item.name);
      }, Boolean(requirement) || market.cash < item.price || (item.slot === 'supply' && market.supplies[item.id] + item.quantity > 9999) || (item.slot === 'tipup' && (market.tipupCounts?.[item.id] || 0) >= MAX_ACTIVE_TIPUPS));
      if(requirement){
        const progress=requirement.split(' · ')[1];
        buyButton.textContent=progress?'Улов после эхолота · '+progress:'Сначала купи эхолот';
        buyButton.title=requirement;
      }
    }
    if (item.slot !== 'supply' && item.slot !== 'chart' && owned(item.id)) {
      const equipped = market.equipped[item.slot] === item.id && (item.slot!=='lure'||market.bait==='jig');
      button(detail, equipped ? 'Выбрано' : 'Выбрать', () => {
        if (!storage.equip(item.id)) return;
        announce('Выбрано: ' + item.name);
        if (kind === 'rig') list.querySelector('[aria-pressed="true"]')?.focus();
      }, equipped);
    }
    positionActions();
  }

  return {
    refreshStock:render,
    open(type) {
      clearTimeout(searchTimer);search.value = sort.value = '';
      list.scrollTop = inspect.scrollTop = screen.scrollTop = 0;
      kind = type;
      slot = shelf = 'rod';
      rodCategory = 'all';advanced=defaults();
      sidebar.open=!window.matchMedia('(max-width: 650px)').matches;
      selected = kind === 'rig' ? market.equipped.rod : null;
      status.textContent = '';
      render();
    },
    hide() {clearTimeout(searchTimer);preview(null); },
  };
}

