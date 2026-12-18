import { MAX_ACTIVE_TIPUPS } from './40-economy-rules.js?v=econ2';
import { defaultLength, extension, setExtension, nodSetup } from './37-nod.js?v=econ2';
import { portableModel } from './30-lighting.js?v=camp2';
import * as THREE from 'three';
import { ALL_RODS, ITEMS, TACKLE, SLOT_NAMES, FISH_STOCK, fishPrice, fishWeights, canKeepMinnow } from './20-tackle.js?v=market3';
import { createTackleModel, disposeTacklePreview } from './21-tackle-models.js?v=market3';

import { fitsMarket, targetScore } from './42-market-filters.js?v=market3';

const rubles = new Intl.NumberFormat('ru-RU');
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 0 });
const price = value => rubles.format(value) + ' ₽';
const mass = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });

function createPreview(canvas) {
  let renderer, unavailable = false, current, active = false, gesture;
  let yaw = .60;
  const cache = new Map();
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .001, 50);
  const sun = new THREE.DirectionalLight(0xffead6, 2.2);
  sun.position.set(3, 4, 2);
  scene.add(sun, new THREE.HemisphereLight(0xe5edfc, 0x6d6358, 1.6));

  function draw() {
    if (!active || !current || !renderer) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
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
    gesture = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (gesture === undefined) return;
    yaw -= (event.clientX - gesture) * .012;
    gesture = event.clientX;
    draw();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, () => { gesture = undefined; });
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
    if (!active || unavailable) return;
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
      const mesh = item.slot === 'light' ? portableModel(item.id) : createTackleModel(item);
      const bounds = new THREE.Box3().setFromObject(mesh);
      const rig = new THREE.Group();
      mesh.position.sub(bounds.getCenter(new THREE.Vector3()));
      rig.add(mesh);
      cache.set(item.id, { rig, bounds: new THREE.Box3().setFromObject(rig) });
    }
    current?.rig.removeFromParent();
    current = cache.get(item.id);
    if(cache.size>24){for(const [id,old] of cache){if(id===item.id)continue; if(ITEMS[id]?.slot!=='light')disposeTacklePreview(old.rig);cache.delete(id);break;}}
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

// One offscreen renderer for all visible cards; never create a context per card.
function createThumbnails(document,list) {
  let renderer, failed=false, observer, frame=0, queue=[];
  const cache=new Map(), scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.001,50);
  const sun=new THREE.DirectionalLight(0xffead6,2.4);sun.position.set(3,4,2);
  scene.add(sun,new THREE.HemisphereLight(0xe5edfc,0x6d6358,1.8));
  camera.position.set(3.6,2.6,3.8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  function paint(item){
    if(failed)return '';
    if(!renderer){try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(144,144,false);renderer.setPixelRatio(1);}catch{failed=true;return '';}}
    const root=item.slot==='light'?portableModel(item.id):createTackleModel(item);
    const center=new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
    root.position.sub(center);scene.add(root);root.updateMatrixWorld(true);
    try{
      const extent=new THREE.Box3().setFromObject(root).applyMatrix4(camera.matrixWorldInverse);
      const half=.61*Math.max(extent.max.x-extent.min.x,extent.max.y-extent.min.y,.01);
      camera.left=camera.bottom=-half;camera.right=camera.top=half;camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      const url=renderer.domElement.toDataURL('image/png');cache.set(item.id,url);return url;
    }finally{root.removeFromParent();if(item.slot!=='light')disposeTacklePreview(root);}
  }
  function draw(){
    frame=0;let count=0;
    while(queue.length&&count++<2){
      const {img,item}=queue.shift();if(!img.isConnected)continue;
      try{const url=cache.get(item.id)||paint(item);if(url)img.src=url;else img.classList.add('unavailable');}catch{img.classList.add('unavailable');}
    }
    if(queue.length)frame=requestAnimationFrame(draw);
  }
  function enqueue(img,item){if(cache.has(item.id)){img.src=cache.get(item.id);return;}queue.push({img,item});if(!frame)frame=requestAnimationFrame(draw);}
  function clear(){observer?.disconnect();if(frame)cancelAnimationFrame(frame);frame=0;queue=[];}
  function start(images){
    clear();
    if(typeof IntersectionObserver==='undefined'){for(const [img,item] of images)enqueue(img,item);return;}
    observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){observer.unobserve(entry.target);enqueue(entry.target,images.get(entry.target));}}},{root:list,rootMargin:'100px'});
    for(const [img,item] of images){if(cache.has(item.id))img.src=cache.get(item.id);else observer.observe(img);}
  }
  return {start,clear};
}

export function createMarketUI(document, storage, close) {
  const screen = document.getElementById('market-screen');
  const title = screen.querySelector('h2');
  const wallet = screen.querySelector('[data-wallet]');
  const rigSetup = screen.querySelector('[data-rig-setup]');
  const rigBait = screen.querySelector('[data-rig-bait]');
  const rigParts = screen.querySelector('[data-rig-parts]');
  const filters = screen.querySelector('[data-filters]');
  const list = screen.querySelector('[data-list]');
  const detail = screen.querySelector('[data-detail]');
  const thumbs=createThumbnails(document,list);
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
    const buttons = detail.querySelectorAll('button');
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
  const normalize = value => value.trim().toLowerCase().replaceAll('ё', 'е');
  function refreshCatalog() {
    list.scrollTop = inspect.scrollTop = 0;
    status.textContent = '';
    selected = null;
    render();
  }
  search.addEventListener('input', refreshCatalog);
  sort.addEventListener('change', refreshCatalog);
  const market = storage.state.market;
  let kind, slot, selected;
  let shelf = 'rod';
  let rodCategory = 'all';
  const defaults=()=>({fish:'all',weight:'all',color:'all',weather:'all',budget:'',owned:false,spec:'all'});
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
      const advice=degrees<20?'Слишком жёсткий. Выдвини кивок или возьми мягче.':
        degrees>50?'Перегрузка. Укороти кивок или возьми жёстче.':'Рабочий изгиб.';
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
      const stock = (market.supplies[item.id] || 0);
      const option = node('option', item.name + ' · ' + stock + ' шт.', rigBait);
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
    button(extraFilters,'Сбросить фильтры',()=>{advanced=defaults();rodCategory='all';search.value='';sort.value='';refreshCatalog();});
    node('small','Найдено: '+visibleCount,extraFilters);
  }

  function render() {
    const scroll = list.scrollTop;
    screen.dataset.market = kind;
    status.textContent = '';
    title.textContent = kind === 'fish' ? 'Приём рыбы · Газель' : kind === 'rig' ? 'Удилище и оснастка' : 'Зимние снасти · УАЗ';
    rigSetup.hidden = kind !== 'rig';
    if (kind === 'rig') renderRigSetup();
    wallet.textContent = 'Баланс ' + price(market.cash);
    
    screen.querySelector('.rod-categories')?.replaceChildren();
    filters.replaceChildren();
    thumbs.clear();
    list.replaceChildren();
    detail.replaceChildren();
    dock.replaceChildren();

    if (kind === 'fish') {
      preview(null);
      if (!market.unsold.length) {
        node('p', 'Улов на продажу пока пуст. Подбери рыбу со льда в пакет.', list);
        return;
      }
      const total = market.unsold.reduce((sum, fish) => sum + fishPrice(fish), 0);
      button(filters, 'Продать весь улов · ' + price(total), () => {
        announce('Получено ' + price(storage.sell()));
      });
      for (const fish of market.unsold) {
        button(list, fish.name + ' · ' + mass.format(fish.massKg) + ' кг · Продать за ' + price(fishPrice(fish)), () => {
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
      && normalize(item.name).includes(query) && fitsMarket(item,{...advanced,category:rodCategory},owned(item.id)));
    renderAdvanced(visible.length);
    if (!sort.value && advanced.fish!=='all') visible.sort((a,b)=>targetScore(b,advanced.fish)-targetScore(a,advanced.fish));
    if (sort.value === 'name') visible.sort((a,b) => a.name.localeCompare(b.name, 'ru'));
    if (sort.value === 'low' || sort.value === 'high') {
      visible.sort((a,b) => (a.price - b.price) * (sort.value === 'low' ? 1 : -1));
    }
    
    if (visible.length === 0) {
      preview(null);
      node('p', query ? 'Ничего не найдено. Измени запрос или выбери другой раздел.' : 'В этой категории пока нет доступных снастей.', list);
      return;
    }

    const item = visible.find(item => item.id === selected) ?? visible[0];
    selected = item.id;
    
    const images=new Map();
    for (const entry of visible) {
      const equipped = market.equipped[entry.slot] === entry.id;
      const count = entry.slot === 'tipup' ? market.tipupCounts?.[entry.id] || 0
        : entry.slot === 'supply' ? market.supplies[entry.id] || 0 : null;
      const state = [equipped ? 'Выбрано' : count === null && owned(entry.id) ? 'Куплено' : '',
        count !== null ? 'В наличии ' + count + ' шт.' : ''].filter(Boolean).join(' · ');
      const row = button(list, '', () => {
        inspect.scrollTop = 0;
        selected = entry.id;
        render();
        list.querySelector('[aria-pressed="true"]').focus();
      });
      row.className='market-tile';
      const image=node('img','',row);image.alt='';image.className='market-thumb';image.decoding='async';images.set(image,entry);
      const label = node('span', entry.name, row);label.className='market-tile-name';
      node('b', entry.price ? price(entry.price) : 'Бесплатно', row);
      if (state) node('small', state, row);
      row.setAttribute('aria-pressed', entry.id === selected);
    }
    
    list.scrollTop = scroll;thumbs.start(images);
    canvas.setAttribute('aria-label', '3D-модель ' + item.name + '. Поворот стрелками или перетаскиванием.');
    if(item.slot!=='nod')preview(item);
    node('h3', item.name, detail);
    if (item.price) node('strong', 'Цена: ' + price(item.price), detail).className = 'item-price';
    if (item.slot === 'rod') {
      const specs = node('dl', '', detail);
      for (const [label, value] of [
        ['Длина удочки', Math.round(item.length * 100) + ' см'],
        ['Чувствительность', item.sensitivity + '/10'],
        ['Комфортное вываживание', 'до ' + mass.format(item.comfort) + ' кг, зависит от всей оснастки'],
        ['Бонус к скорости клёва',  percent.format(item.biteBonus)],
      ]) {
        const cell = node('div', '', specs);
        node('dt', label + ': ', cell);
        node('dd', value, cell);
      }
    }
    node('p', item.description, detail);
    const rig=storage.getRig();
    const candidate={...rig,[item.slot]:item};
    if(['rod','line','reel'].includes(item.slot)){
      const loads={Удилище:candidate.rod.maxLine,Катушка:candidate.reel.maxDrag,Леска:candidate.line.strength};
      const min=Math.min(...Object.values(loads)), weakest=Object.entries(loads).filter(([,v])=>v===min).map(([k])=>k).join(', ');
      node('p','Запас оснастки: '+min+' кгс. Ограничивает: '+weakest+'. '+(item.slot!=='line' && item.price && min<(item.maxLine||item.maxDrag)?'Для использования всей мощности потребуется усилить другие детали.':''),detail);
      if(rig[item.slot]?.id!==item.id)node('p','Сейчас установлено: '+rig[item.slot].name,detail);
    }
    if(item.slot==='lure' && item.profile==='heavy' && rig.rod.action==='light') node('p','Тяжёлая приманка хуже работает с установленной лёгкой удочкой.',detail);
    if(item.slot==='sinker' && market.bait==='jig')node('p','Грузило не влияет на искусственную приманку: у неё собственный вес.',detail);
    if(item.slot==='supply' && item.hook)node('p','Рекомендуемый крючок: '+ITEMS[item.hook].name,detail);
    if (item.slot === 'nod') showNod(item);
    if (item.slot === 'light') node('p','Y — включить или выключить. U — поставить или забрать. На телефоне нажми «Ещё». У лунки луч направится на неё. Каждый вид можно поставить отдельно.',detail);
    if (item.slot === 'tipup') {
      const ownedCount = market.tipupCounts?.[item.id] || 0;
      node('p', 'В наличии: ' + ownedCount + ' шт. Одновременно можно установить не более ' + MAX_ACTIVE_TIPUPS + ' жерлиц всех моделей.', detail);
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
    if (item.slot === 'supply') node('p', 'В запасе ' + market.supplies[item.id] + ' шт.', detail);
    if (kind === 'shop' && (item.slot === 'supply' || (item.slot === 'tipup' && item.price > 0) || !owned(item.id))) {
      button(detail, (item.slot === 'tipup' ? 'Купить 1 шт. · ' : item.slot === 'nod' ? 'Купить и установить · ' : 'Купить · ') + price(item.price), () => {
        if (storage.buy(item.id)) announce((item.slot==='nod' ? 'Кивок установлен · ' : 'Куплено · ') + item.name);
      }, market.cash < item.price || (item.slot === 'supply' && market.supplies[item.id] + item.quantity > 9999) || (item.slot === 'tipup' && (market.tipupCounts?.[item.id] || 0) >= MAX_ACTIVE_TIPUPS));
    }
    if (item.slot !== 'supply' && item.slot !== 'chart' && owned(item.id)) {
      const equipped = market.equipped[item.slot] === item.id;
      button(detail, equipped ? 'Выбрано' : 'Выбрать', () => {
        if (!storage.equip(item.id)) return;
        announce('Выбрано: ' + item.name);
        if (kind === 'rig') list.querySelector('[aria-pressed="true"]')?.focus();
      }, equipped);
    }
    positionActions();
  }

  return {
    open(type) {
      search.value = sort.value = '';
      list.scrollTop = inspect.scrollTop = screen.scrollTop = 0;
      kind = type;
      slot = shelf = 'rod';
      rodCategory = 'all';advanced=defaults();
      sidebar.open=!window.matchMedia('(max-width: 650px)').matches;
      selected = kind === 'rig' ? market.equipped.rod : null;
      status.textContent = '';
      render();
    },
    hide() { thumbs.clear(); preview(null); },
  };
}
