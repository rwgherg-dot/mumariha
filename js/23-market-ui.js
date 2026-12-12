import * as THREE from 'three';
import { ALL_RODS, ITEMS, TACKLE, SLOT_NAMES, FISH_STOCK, fishPrice, fishWeights } from './20-tackle.js?v=tipup-quantity-1';
import { createTackleModel } from './21-tackle-models.js?v=distinct-tackle-1';

const rubles = new Intl.NumberFormat('ru-RU');
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 0 });
const price = value => rubles.format(value) + ' ₽';
const mass = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function createPreview(canvas) {
  let renderer, unavailable = false, current, active = false, gesture;
  let yaw = .60;
  const cache = new Map();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 2, .015, 30);
  const sun = new THREE.DirectionalLight(0xffead6, 2.2);
  sun.position.set(3, 4, 2);
  scene.add(sun, new THREE.HemisphereLight(0xe5edfc, 0x6d6358, 1.6));

  function draw() {
    if (!active || !current || !renderer) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const { radius } = current;
    const length = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * (1.10 / Math.min(1, camera.aspect));
    camera.position.set(Math.cos(yaw) * length, .52 * length, Math.sin(yaw) * length);
    camera.lookAt(0, 0, 0);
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

  return item => {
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
      const mesh = createTackleModel(item);
      const bounds = new THREE.Box3().setFromObject(mesh);
      const rig = new THREE.Group();
      mesh.position.sub(bounds.getCenter(new THREE.Vector3()));
      rig.add(mesh);
      cache.set(item.id, { rig, radius: Math.max(.02, bounds.getBoundingSphere(new THREE.Sphere()).radius) });
    }
    current?.rig.removeFromParent();
    current = cache.get(item.id);
    scene.add(current.rig);
    draw();
  };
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
  let rodCategory = 'all';
  const categories = {
    rod: [['universal','Универсальные'],['predator','Для хищника'],['peaceful','Мормышечные'],['special','Специальные']],
    lure: [['jig','Мормышки'],['spoon','Блёсны'],['balance','Балансиры']],
    nod: [['lavsan','Лавсановые'],['steel','Стальные']],
    line: [['fine','Тонкие'],['strong','Усиленные']],
    hook: [['small','Мелкие'],['medium','Средние'],['large','Крупные']],
    leader: [['none','Без поводка'],['metal','Металлические'],['fluoro','Флюорокарбон']],
    tipup: [['bar','На планке'],['disc','На диске']],
    supply: [['bait','Наживка'],['feed','Прикормка']],
  };

  screen.querySelector('[data-close]').addEventListener('click', close);
  rigBait.addEventListener('change', () => storage.setBait(rigBait.value));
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
      hook: 'Крючок', leader: 'Поводок', tipup: 'Жерлица',
    })) {
      node('dt', label, rigParts);
      node('dd', rig[key].name, rigParts);
    }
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
    list.replaceChildren();
    detail.replaceChildren();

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
      }
      return;
    }

    const owned = id => !ITEMS[id].price || market.owned.includes(id);
    for (const [key, label] of Object.entries(SLOT_NAMES)) {
      const tab = button(filters, label, () => {
        search.value = '';
        list.scrollTop = inspect.scrollTop = 0;
        slot = key;
        rodCategory = 'all';
        selected = kind === 'rig' ? market.equipped[key] : null;
        render();
        filters.querySelector('[aria-pressed="true"]').focus();
      });
      tab.setAttribute('aria-pressed', key === slot);
    }


    let catFilters = screen.querySelector('.rod-categories');
    if (!catFilters) {
      catFilters = document.createElement('div');
      catFilters.className = 'rod-categories';
      filters.parentNode.insertBefore(catFilters, filters.nextSibling);
    }
    catFilters.replaceChildren();


    for (const [key, label] of [['all', 'Все'], ...(categories[slot] || [])]) {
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
      (rodCategory === 'all' || item.category === rodCategory));
    const query = normalize(search.value);
    const visible = slotPool.filter(item => (kind !== 'rig' || slot === 'supply' || owned(item.id))
      && normalize(item.name).includes(query));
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
      const label = node('span', entry.name, row);
      if (state) node('small', state, label);
      if (kind === 'shop' && entry.price) node('b', price(entry.price), row);
      row.setAttribute('aria-pressed', entry.id === selected);
    }
    
    list.scrollTop = scroll;
    canvas.setAttribute('aria-label', '3D-модель ' + item.name + '. Поворот стрелками или перетаскиванием.');
    preview(item);
    node('h3', item.name, detail);
    if (item.slot === 'rod') {
      const specs = node('dl', '', detail);
      for (const [label, value] of [
        ['Длина', Math.round(item.length * 100) + ' см'],
        ['Чувствительность', item.sensitivity + '/10'],
        ['Вываживание', 'до ' + mass.format(item.comfort) + ' кг'],
        ['Скорость клёва', '+' + percent.format(item.biteBonus)],
      ]) {
        const cell = node('div', '', specs);
        node('dt', label, cell);
        node('dd', value, cell);
      }
    }
    node('p', item.description, detail);
    if (item.slot === 'tipup') node('p', 'В наличии: ' + (market.tipupCounts?.[item.id] || 0) + ' шт. Цена указана за одну жерлицу.', detail);
    if (item.preference) {
      const weights = Object.entries(fishWeights(item));
      const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
      const chances = weights.sort((a, b) => b[1] - a[1])
        .map(([id, weight]) => FISH_STOCK[id].name + ' ' + percent.format(weight / total));
      node('p', 'Кто клюёт днём · ' + chances.join(' · '), detail);
    }
    if (item.slot === 'supply') node('p', 'В запасе ' + market.supplies[item.id] + ' шт.', detail);
    if (kind === 'shop' && (item.slot === 'supply' || (item.slot === 'tipup' && item.price > 0) || !owned(item.id))) {
      button(detail, (item.slot === 'tipup' ? 'Купить 1 шт. · ' : 'Купить · ') + price(item.price), () => {
        if (storage.buy(item.id)) announce('Куплено: ' + item.name);
      }, market.cash < item.price || (item.slot === 'supply' && market.supplies[item.id] + item.quantity > 9999));
    }
    if (item.slot !== 'supply' && owned(item.id)) {
      const equipped = market.equipped[item.slot] === item.id;
      button(detail, equipped ? 'Выбрано' : 'Выбрать', () => {
        if (!storage.equip(item.id)) return;
        announce('Выбрано: ' + item.name);
        if (kind === 'rig') list.querySelector('[aria-pressed="true"]')?.focus();
      }, equipped);
    }
  }

  return {
    open(type) {
      search.value = sort.value = '';
      list.scrollTop = inspect.scrollTop = screen.scrollTop = 0;
      kind = type;
      slot = 'rod';
      rodCategory = 'all';
      selected = kind === 'rig' ? market.equipped.rod : null;
      status.textContent = '';
      render();
    },
    hide() { preview(null); },
  };
}
