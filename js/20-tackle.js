const rod = (id, name, price, tier, line, comfort, style, length, flex, control, action, sensitivity, hookWindow, biteBonus, hColor, rColor, description) =>
  ({ id, name, price, tier, line, comfort, slot: 'rod', style, length, flex, control, action, sensitivity, hookWindow, biteBonus, hColor, rColor, description });

export const ALL_RODS = [
  { id: 'R0', name: 'Стартовая', price: 0, tier: 0, line: 2, comfort: 0.8, sensitivity: 3, hookWindow: 1.2, biteBonus: 0, hColor: 0x5c3a21, rColor: 0x1a1a1a, description: 'Деревянная дедовская балалайка. Ловит окуня, но крупная рыба ее порвет.' },
  { id: 'R1', name: 'Начальная балансирная', price: 900, tier: 1, line: 4, comfort: 2.0, sensitivity: 4, hookWindow: 1.1, biteBonus: 0.05, hColor: 0x222222, rColor: 0x444444, description: 'Пластиковая рукоять с боковой катушкой. Уже можно охотиться на щуку.' },
  { id: 'R2', name: 'Чувствительная мормышка', price: 1100, tier: 1, line: 1.5, comfort: 0.6, sensitivity: 6, hookWindow: 1.5, biteBonus: 0.08, hColor: 0x2a2a2a, rColor: 0x1a1a1a, description: 'Тонкая снасть для окуня и леща. Много поклевок, но крупняк рвет леску.' },
  { id: 'R3', name: 'Универсал T2', price: 2500, tier: 2, line: 3, comfort: 1.5, sensitivity: 5, hookWindow: 1.3, biteBonus: 0.07, hColor: 0x4a3b2b, rColor: 0x555555, description: 'Рабочая лошадка. Хороший баланс между прочностью и чувствительностью.' },
  { id: 'R4', name: 'Усиленный балансир', price: 3200, tier: 2, line: 6, comfort: 3.5, sensitivity: 4, hookWindow: 1.0, biteBonus: 0.05, hColor: 0x1a1a1a, rColor: 0x333333, description: 'Жесткая удочка с крупной катушкой. Создана для вываживания щук.' },
  { id: 'R5', name: 'Спортивная мормышка', price: 6000, tier: 3, line: 1.2, comfort: 0.5, sensitivity: 8, hookWindow: 1.7, biteBonus: 0.12, hColor: 0x0f2b45, rColor: 0x888888, description: 'Очень тонкая и звонкая. Идеальна для спортивной ловли мелочи.' },
  { id: 'R6', name: 'Щучья балансирная', price: 7500, tier: 3, line: 8, comfort: 5.0, sensitivity: 5, hookWindow: 1.1, biteBonus: 0.10, hColor: 0x111111, rColor: 0x222222, description: 'Мощный хлыст и надежная катушка. Не оставляет щуке шансов.' },
  { id: 'R7', name: 'Универсал «Волга»', price: 14000, tier: 3, line: 5, comfort: 3.0, sensitivity: 7, hookWindow: 1.5, biteBonus: 0.12, hColor: 0x3a2a1a, rColor: 0x666666, description: 'Отличная универсальная удочка для любых условий на Волге.' },
  { id: 'R8', name: 'Налимья ночная', price: 16000, tier: 4, line: 7, comfort: 4.5, sensitivity: 6, hookWindow: 1.4, biteBonus: 0.20, hColor: 0x1a2a1a, rColor: 0x222222, description: 'Специализированная ночная снасть с усиленной леской для налима.' },
  { id: 'R9', name: 'Трофейная балансирная', price: 32000, tier: 4, line: 10, comfort: 7.0, sensitivity: 6, hookWindow: 1.2, biteBonus: 0.12, hColor: 0x000000, rColor: 0x555555, description: 'Тяжелая артиллерия. Создана для поимки трофейных щук и налимов.' },
  { id: 'R10', name: 'Трофейная мормышка', price: 28000, tier: 5, line: 3, comfort: 1.2, sensitivity: 9, hookWindow: 1.8, biteBonus: 0.15, hColor: 0x0a0a0a, rColor: 0x999999, description: 'Максимальная чувствительность. Для тех, кто виртуозно вываживает крупную рыбу на тонкую леску.' },
  { id: 'R11', name: 'Премиум-универсал', price: 45000, tier: 5, line: 8, comfort: 5.0, sensitivity: 8, hookWindow: 1.6, biteBonus: 0.15, hColor: 0x2b2b2b, rColor: 0xc0a060, description: 'Эндгейм-удочка. Карбон, золотые кольца и превосходная работа с любой рыбой.' },
];

const ROD_PHYSICS = {
  R0: { style: 'balalaika', length: .23, flex: 1.00, control: 0.000, action: 'light' },
  R1: { style: 'telescopic', length: .55, flex: .86, control: 0.022, action: 'heavy' },
  R2: { style: 'perch', length: .45, flex: .94, control: 0.028, action: 'light' },
  R3: { style: 'split', length: .51, flex: .80, control: 0.045, action: 'versatile' },
  R4: { style: 'zander', length: .68, flex: .72, control: 0.058, action: 'heavy' },
  R5: { style: 'rod6', length: .36, flex: .96, control: 0.066, action: 'light' },
  R6: { style: 'rod7', length: .76, flex: .67, control: 0.075, action: 'heavy' },
  R7: { style: 'rod8', length: .62, flex: .74, control: 0.082, action: 'versatile' },
  R8: { style: 'rod9', length: .72, flex: .69, control: 0.088, action: 'heavy' },
  R10: { style: 'rod10', length: .58, flex: .88, control: 0.096, action: 'light' },
  R9: { style: 'rod11', length: .88, flex: .62, control: 0.102, action: 'heavy' },
  R11: { style: 'rod12', length: .96, flex: .60, control: 0.112, action: 'versatile' },
};

const ROD_ITEMS = ALL_RODS.map(item => {
  const phys = ROD_PHYSICS[item.id] || ROD_PHYSICS.R0;
  return rod(
    item.id,
    item.name,
    item.price,
    item.tier,
    item.line,
    item.comfort,
    phys.style,
    phys.length,
    phys.flex,
    phys.control,
    phys.action,
    item.sensitivity ?? 4,
    item.hookWindow ?? 1.2,
    item.biteBonus ?? 0,
    item.hColor ?? 0x2a2a2a,
    item.rColor ?? 0x3b4348,
    item.description,
  );
});

export const TACKLE = [
  ...ROD_ITEMS,
  { id: 'lavsan-soft', slot: 'nod', name: 'Лавсановый кивок 0,2–0,5 г', price: 0, flex: 1.15, range: [.2, .5], color: 0xef7134, description: 'С лёгкой мормышкой 0,2–0,5 г поклёвка приходит быстрее и больше времени на подсечку.' },
  { id: 'lavsan-mid', slot: 'nod', name: 'Лавсановый кивок 0,5–1 г', price: 180, flex: .85, range: [.5, 1], color: 0xe4d053, description: 'С мормышкой 0,5–1 г поклёвка приходит быстрее и больше времени на подсечку.' },
  { id: 'steel-nod', slot: 'nod', name: 'Пружинный кивок 1–3 г', price: 380, flex: .52, range: [1, 3], color: 0x9fb5bd, description: 'Ускоряет клёв и даёт больше времени на подсечку с приманками 1–3 г. Балансиры тяжелее 3 г играют без кивка.' },
  { id: 'mono-010', slot: 'line', name: 'Salmo Ice Power 0,10 мм', price: 0, limit: 0, color: 0xb5c8cc, description: 'Лёгкая приманка сохраняет подвижность. Запас по натяжению небольшой.' },
  { id: 'mono-014', slot: 'line', name: 'Salmo Ice Power 0,14 мм', price: 230, limit: .017, color: 0x738b93, description: 'Даёт запас прочности на крупной рыбе. С мормышками легче 1 г и мотылём клёв чуть медленнее.' },
  { id: 'mono-020', slot: 'line', name: 'Salmo Ice Power 0,20 мм', price: 480, limit: .034, color: 0x53848a, description: 'Лучше держит рывки крупной рыбы. С мормышками легче 1 г и мотылём клёв заметно медленнее.' },
  { id: 'hook-16', slot: 'hook', name: 'Owner 50354 №16', price: 0, size: .72, description: 'Мелкий крючок для мотыля. С ним на мотыля клюёт быстрее.' },
  { id: 'hook-12', slot: 'hook', name: 'Owner 50354 №12', price: 130, size: 1, description: 'Средний крючок. С ним на червя клюёт быстрее.' },
  { id: 'hook-8', slot: 'hook', name: 'Owner 50354 №8', price: 245, size: 1.25, description: 'Крупный крючок. С ним на живца клюёт быстрее.' },
  { id: 'leader-none', slot: 'leader', name: 'Без поводка', price: 0, description: 'Лёгкая оснастка для мормышки и мотыля. На рывках щуки запас натяжения меньше.' },
  { id: 'leader-steel', slot: 'leader', name: 'Стальной поводок 7×7', price: 320, description: 'Даёт запас натяжения при вываживании щуки. С мормышками легче 1 г и мотылём клёв медленнее.' },
  { id: 'drop', slot: 'lure', name: 'Вольфрамовая «Капля» 0,3 г', price: 0, shape: 'drop', weight: .3, profile: 'light', color: 0x99836a, preference: { perch: 2.45, bream: 0.9, pike: 0.2, burbot: 0.38 }, description: 'Лёгкая мормышка для окуня. Хорошо работает с мягким кивком 0,2–0,5 г.' },
  { id: 'uralka', slot: 'lure', name: 'Вольфрамовая «Уралка» 0,8 г', price: 240, shape: 'uralka', weight: .8, profile: 'light', color: 0x515657, preference: { perch: 1.45, bream: 1.8, pike: 0.25, burbot: 0.62 }, description: 'Удлинённая мормышка на окуня и леща. Под неё подходит кивок 0,5–1 г.' },
  { id: 'devil', slot: 'lure', name: 'Вольфрамовый «Чёртик» 1,4 г', price: 520, shape: 'devil', weight: 1.4, profile: 'light', color: 0x313a3c, preference: { perch: 0.63, bream: 2.95, pike: 0.17, burbot: 0.31 }, description: 'Безмотылка с тройником на леща. Под неё подходит пружинный кивок 1–3 г.' },
  { id: 'salmo-2', slot: 'lure', name: 'Lucky John SALMO-2 42 мм', price: 820, shape: 'spoon', weight: 3, profile: 'medium', color: 0xc1c9c6, preference: { perch: 2.1, bream: 0.33, pike: 1.72, burbot: 0.67 }, description: 'Вертикальная блесна для окуня и щуки.' },
  { id: 'rapala', slot: 'lure', name: 'Rapala Jigging Rap W3', price: 1650, shape: 'balance', weight: 6, profile: 'medium', color: 0x65855f, preference: { perch: 1.03, bream: 0.2, pike: 3.2, burbot: 0.89 }, description: 'Балансир на щуку и окуня. При игре уходит в сторону.' },
  { id: 'mebaru', slot: 'lure', name: 'Lucky John MEBARU 67 мм', price: 3250, shape: 'balance', weight: 18, profile: 'heavy', color: 0x8b6952, preference: { perch: 0.48, bream: 0.07, pike: 4.1, burbot: 2.3 }, description: 'Тяжёлый балансир под мощную удочку, преимущественно на хищника.' },
  { id: 'base-tipup', slot: 'tipup', name: 'Жерлица на планке', price: 0, limit: 3, responseTime: 20, description: 'До трёх жерлиц. После подъёма флажка есть 20 секунд на подсечку.' },
  { id: 'round-tipup', slot: 'tipup', name: 'Жерлица «Тонар» на подставке', price: 1080, limit: 4, responseTime: 26, description: 'До четырёх жерлиц. Заметный флажок и 26 секунд на подсечку.' },
  { id: 'bloodworm', slot: 'supply', hook: 'hook-16', preference: { perch: 1.04, bream: 3.1, pike: 0.13, burbot: 0.55 }, name: 'Мотыль', price: 75, quantity: 8, color: 0xa83a38, description: '8 порций. Чаще клюёт лещ. Для быстрого клёва подойдёт крючок №16.' },
  { id: 'worm', slot: 'supply', hook: 'hook-12', preference: { perch: 0.65, bream: 1.24, pike: 0.36, burbot: 4.15 }, name: 'Червь', price: 85, quantity: 6, color: 0x925e52, description: '6 порций. Подходит для налима, особенно ночью. С крючком №12 клюёт быстрее.' },
  { id: 'minnow', slot: 'supply', hook: 'hook-8', preference: { perch: 0.4, bream: 0.08, pike: 4, burbot: 1.76 }, name: 'Живец', price: 145, quantity: 4, color: 0x98aa9d, description: '4 рыбки. Чаще клюёт щука. Для удочки подходит крючок №8, для жерлицы достаточно живца.' },
  { id: 'feed', slot: 'supply', name: 'Зимняя прикормка', price: 115, quantity: 5, color: 0x8e7352, description: '5 порций. Ускоряет клёв в лунке на 32 секунды. Действует и на жерлицу.' },
];

export const ITEMS = Object.fromEntries(TACKLE.map(item => [item.id, item]));
export const SLOT_NAMES = {
  rod: 'Удочки', lure: 'Мормышки, блёсны и балансиры', nod: 'Кивки', hook: 'Крючки',
  line: 'Леска', leader: 'Поводки', tipup: 'Жерлицы', supply: 'Наживка и прикормка',
};
export const STARTER = Object.fromEntries(TACKLE.filter(item => !item.price).map(item => [item.slot, item.id]));
export const SUPPLIES = { bloodworm: 14, worm: 9, minnow: 6, feed: 4 };
export const FISH_STOCK = {
  perch: { name: 'Окунь', weight: 46 },
  bream: { name: 'Лещ', weight: 27 },
  pike: { name: 'Щука', weight: 17 },
  burbot: { name: 'Налим', weight: 10 },
};

export function fishWeights(tackle, dark = false) {
  return Object.fromEntries(Object.entries(FISH_STOCK).map(([id, { weight }]) => [
    id, weight * tackle.preference[id] * (id === 'burbot' && dark ? 1.58 : 1),
  ]));
}

const FISH_PRICE = { perch: 180, bream: 150, pike: 230, burbot: 280 };

export function fishPrice(fish) {
  const rate = FISH_PRICE[fish.id] || 150;
  return Math.max(1, Math.round(fish.massKg * rate));
}

function matchingNod(nod, lure) {
  return lure.weight >= nod.range[0] && lure.weight <= nod.range[1];
}

const ROD_LURE_TIMING = {
  light: { light: .89, medium: 1.18, heavy: 1.30 },
  versatile: { light: .98, medium: .88, heavy: 1.16 },
  heavy: { light: 1.16, medium: 1.02, heavy: .88 },
};

export function tackleTiming(rig, bait) {
  if (!rig) return 1;
  const { rod, lure, nod, line, leader, hook } = rig;
  const subtle = bait === 'bloodworm' || (bait === 'jig' && lure.weight < 1);
  const lineDrag = subtle ? 1 + line.limit * 4 : 1;
  const leaderDrag = subtle && leader.id === 'leader-steel' ? 1.09 : 1;
  if (bait !== 'jig') {
    const matchingHook = hook.id === ITEMS[bait]?.hook;
    return (matchingHook ? .94 : 1.12) * lineDrag * leaderDrag;
  }
  const nodTiming = lure.weight > 3 ? 1 : matchingNod(nod, lure) ? .91 : 1.10;
  return ROD_LURE_TIMING[rod.action][lure.profile] * nodTiming * lineDrag * leaderDrag;
}

export function tackleReactionBonus(rig, bait) {
  if (!rig) return 0;
  return rig.rod.control * 2.7 + (bait === 'jig' && matchingNod(rig.nod, rig.lure) ? .12 : 0);
}
```[cite: 10]

---

### 2. Обновлённый `21-tackle-models.js`
Подключил `item.hColor` и `item.rColor` к рукоятям и катушкам с безопасным откатом к дефолтным цветам, если поля не заданы[cite: 11].

```javascript
import * as THREE from 'three';

const colors = new Map();
const surface = (color, metalness = 0) => {
  const key = color + ':' + metalness;
  if (!colors.has(key)) colors.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness: .62 }));
  return colors.get(key);
};
const sphere = new THREE.SphereGeometry(1, 14, 10);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 14);
const cube = new THREE.BoxGeometry(1, 1, 1);

function mesh(group, shape, color, xyz, scale, metal = 0) {
  const part = new THREE.Mesh(shape, surface(color, metal));
  part.position.fromArray(xyz);
  part.scale.fromArray(scale);
  group.add(part);
  return part;
}
const box = (group, color, xyz, scale) => mesh(group, cube, color, xyz, scale);
const oval = (group, color, xyz, scale, metal) => mesh(group, sphere, color, xyz, scale, metal);

function bar(group, a, b, radius, color) {
  const start = new THREE.Vector3().fromArray(a);
  const end = new THREE.Vector3().fromArray(b);
  const direction = end.clone().sub(start);
  const piece = mesh(group, cylinder, color, start.lerp(end, .5).toArray(), [radius, direction.length(), radius]);
  piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return piece;
}

function ring(group, at, size, width, color) {
  return mesh(group, new THREE.TorusGeometry(size, width, 6, 14), color, at, [1, 1, 1], .4);
}

function addReelAssembly(root, {
  stemPos = [0, -0.038, 0.02],
  stemSize = [0.012, 0.036, 0.028],
  reelPos = [0.016, -0.06, 0.02],
  reelRadius = 0.034,
  reelWidth = 0.022,
  crankPos = [0.028, -0.06, 0.02],
  armDelta = [0.01, 0.013, 0],
  knobDelta = [0.01, 0.025, 0],
  hColor = 0x2a2a2a,
  rColor = 0x3b4348,
  metalColor = 0x8a959a,
  accentColor = 0xc58435,
  withButt = true,
  withNut = true,
}) {
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.027, 0.202, 12),
    new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.78, metalness: 0.12, flatShading: true }),
  );
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.007;
  handle.castShadow = true;
  handle.receiveShadow = true;
  root.add(handle);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0275, 0.0275, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.068;
  root.add(collar);

  if (withButt) {
    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: 0x161a1d, roughness: 0.9 }),
    );
    butt.rotation.x = Math.PI / 2;
    butt.position.z = -0.094;
    root.add(butt);
  }

  const metalMat = new THREE.MeshStandardMaterial({ color: metalColor, metalness: 0.75, roughness: 0.35 });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(...stemSize), metalMat);
  stem.position.set(...stemPos);
  stem.castShadow = true;
  root.add(stem);

  const reelBody = new THREE.Mesh(
    new THREE.CylinderGeometry(reelRadius, reelRadius, reelWidth, 16),
    new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.35, roughness: 0.55 }),
  );
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(...reelPos);
  reelBody.castShadow = true;
  root.add(reelBody);

  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(...crankPos);

  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.026, 0.007), metalMat);
  crankArm.position.set(...armDelta);
  crank.add(crankArm);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0065, 0.0065, 0.015, 10),
    new THREE.MeshStandardMaterial({ color: 0x1c2124, roughness: 0.75 }),
  );
  knob.rotation.x = Math.PI / 2;
  knob.position.set(...knobDelta);
  crank.add(knob);

  root.add(crank);

  if (withNut) {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 6), metalMat);
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.103;
    root.add(nut);
  }
}

export function createRodHandle(item) {
  const root = new THREE.Group();
  const hCol = item.hColor ?? 0x2a2a2a;
  const rCol = item.rColor ?? 0x3b4348;

  if (item.style === 'balalaika') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.202, 12),
      new THREE.MeshStandardMaterial({ color: item.hColor ?? 0x5c3a21, roughness: 0.9 }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.007;
    handle.castShadow = true;
    root.add(handle);

    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.045, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.6, roughness: 0.4 }),
    );
    stem.position.set(0, -0.04, 0.035);
    stem.castShadow = true;
    root.add(stem);

    const reel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: item.rColor ?? 0x1a1a1a, metalness: 0.4, roughness: 0.6 }),
    );
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.015, -0.06, 0.035);
    reel.castShadow = true;
    root.add(reel);

    const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.copy(reel.position);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.034, 8),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.2 }),
    );
    shaft.rotation.z = Math.PI / 2;
    crank.add(shaft);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.024, 0.005),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.2 }),
    );
    arm.position.set(0.015, -0.011, 0);
    crank.add(arm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.015, 8),
      new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.7 }),
    );
    knob.position.set(0.021, -0.021, 0);
    knob.rotation.z = Math.PI / 2;
    crank.add(knob);

    root.add(crank);
  } else if (item.style === 'telescopic') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x262b2e, rColor: item.rColor ?? 0x454e54, accentColor: 0xa2533d });
  } else if (item.style === 'perch') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x3b332c, rColor: item.rColor ?? 0x2b363d, reelRadius: 0.029, accentColor: 0xc58435 });
  } else if (item.style === 'split') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x4a3b2b, rColor: item.rColor ?? 0x3d4942, reelRadius: 0.037, accentColor: 0x718f64 });
  } else if (item.style === 'zander') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x1e252a, rColor: item.rColor ?? 0x354450, reelRadius: 0.042, reelWidth: 0.025, accentColor: 0x7996ac });
  } else if (item.style === 'rod6') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x2f383d, rColor: item.rColor ?? 0x465259, reelRadius: 0.030, accentColor: 0x4aa3b5 });
  } else if (item.style === 'rod7') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x42352b, rColor: item.rColor ?? 0x323b42, reelRadius: 0.032, accentColor: 0xd98a3c });
  } else if (item.style === 'rod8') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x232d29, rColor: item.rColor ?? 0x3c4d45, reelRadius: 0.035, accentColor: 0x67b378 });
  } else if (item.style === 'rod9') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x2b2936, rColor: item.rColor ?? 0x454257, reelRadius: 0.036, accentColor: 0x8b7ad6 });
  } else if (item.style === 'rod10') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x362421, rColor: item.rColor ?? 0x4d332f, reelRadius: 0.039, reelWidth: 0.024, accentColor: 0xd45b4a });
  } else if (item.style === 'rod11') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x1e262c, rColor: item.rColor ?? 0x2d3b46, reelRadius: 0.041, reelWidth: 0.024, accentColor: 0x56a8d8 });
  } else if (item.style === 'rod12') {
    addReelAssembly(root, { hColor: item.hColor ?? 0x1b2024, rColor: item.rColor ?? 0x3d3522, reelRadius: 0.044, reelWidth: 0.026, accentColor: 0xe6b84c });
  } else {
    addReelAssembly(root, { hColor: hCol, rColor: rCol });
  }
  return root;
}

function hook(group, thickness, color, offset = [0, 0, 0], yaw = 0) {
  const shape = new THREE.Group();
  shape.position.fromArray(offset);
  shape.rotation.y = yaw;
  group.add(shape);
  const points = [[0, .052, 0], [0, .003, 0], [.010, -.016, 0], [.028, -.021, 0], [.045, -.012, 0], [.049, .007, 0], [.044, .024, 0]]
    .map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(thickness));
  mesh(shape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, .0021 * thickness, 6, false),
    color, [0, 0, 0], [1, 1, 1], .5);
  ring(shape, [0, .055 * thickness, 0], .005 * thickness, .0016 * thickness, color);
  bar(shape, [.045 * thickness, .018 * thickness, 0], [.040 * thickness, .011 * thickness, 0], .0016 * thickness, color);
}

export function createTackleModel(item) {
  const root = new THREE.Group();
  const dark = 0x2c3438, steel = 0xabb8b8;
  if (item.slot === 'rod') {
    root.add(createRodHandle(item));
    const length = item.length * .78;
    const count = item.style === 'balalaika' ? 2 : item.style === 'zander' || item.style === 'rod12' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const t = i / count, end = (i + 1) / count;
      bar(root, [0, -t * t * .035, .108 + t * length], [0, -end * end * .035, .108 + end * length],
        .008 - .005 * t, i === count - 1 && item.action === 'light' ? 0xd85128 : dark);
      ring(root, [0, -end * end * .035 - .014, .108 + end * length], .011 - end * .005, .0017, steel);
    }
  } else if (item.slot === 'hook') {
    hook(root, item.size, steel);
  } else if (item.slot === 'nod') {
    const length = .12 + item.flex * .055;
    bar(root, [0, 0, 0], [0, -.011, length], .007, item.color);
    box(root, dark, [0, 0, 0], [.022, .023, .028]);
    ring(root, [0, -.012, length], .007, .002, item.color);
  } else if (item.slot === 'line') {
    bar(root, [0, -.016, 0], [0, .016, 0], .039, item.color);
    for (const side of [-1, 1]) {
      bar(root, [0, side * .016, 0], [0, side * .021, 0], .046, dark);
      const hoop = ring(root, [0, side * .023, 0], .038, .002, steel);
      hoop.rotation.x = Math.PI / 2;
    }
  } else if (item.slot === 'leader') {
    const coil = ring(root, [0, 0, 0], .052, .0023, dark);
    coil.scale.set(.96, .8, 1);
    for (const x of [-.051, .051]) ring(root, [x, .005, 0], .008, .0018, steel);
  } else if (item.slot === 'lure') {
    const color = item.color;
    if (item.shape === 'balance') {
      const scale = item.profile === 'heavy' ? 1.4 : 1;
      oval(root, color, [0, 0, 0], [.018, .025, .062 * scale], .28);
      oval(root, 0xc4b68c, [0, -.013, 0], [.012, .013, .052 * scale]);
      box(root, color, [0, 0, -.060 * scale], [.055, .010, .040 * scale]);
      for (const x of [-.016, .016]) oval(root, 0xdbb444, [x, .006, .039 * scale], [.004, .005, .005]);
      hook(root, .67, steel, [0, -.052, 0]);
      hook(root, .52, steel, [0, 0, .064 * scale], Math.PI * .5);
      hook(root, .52, steel, [0, 0, -.068 * scale], -Math.PI * .5);
      ring(root, [0, .026, 0], .006, .0015, steel);
    } else if (item.shape === 'spoon') {
      const spoon = oval(root, color, [0, .017, 0], [.019, .059, .007], .65);
      spoon.rotation.z = .18;
      oval(root, 0x916b47, [0, .018, -.005], [.014, .047, .003], .45);
      ring(root, [.008, .074, 0], .005, .0015, steel);
      hook(root, .67, steel, [0, -.079, 0]);
    } else {
      const shape = oval(root, color, [0, .023, 0], item.shape === 'drop' ? [.018, .025, .018] : [.011, .039, .012], .55);
      shape.rotation.z = item.shape === 'uralka' ? .35 : 0;
      oval(root, 0xbc3e30, [.006, .018, .011], [.007, .009, .006]);
      if (item.shape === 'devil') {
        for (let i = 0; i < 3; i++) hook(root, .65, steel, [0, -.050, 0], i * Math.PI * 2 / 3);
      } else hook(root, .66, steel, [.006, -.038, 0]);
    }
  } else if (item.slot === 'tipup') {
    if (item.id === 'round-tipup') bar(root, [0, 0, 0], [0, .020, 0], .12, dark);
    else box(root, 0x846840, [0, .012, 0], [.30, .024, .07]);
    bar(root, [0, .02, 0], [0, .16, 0], .007, steel);
    bar(root, [-.011, .075, 0], [.021, .075, 0], .041, dark);
    box(root, 0xd7462c, [.032, .143, 0], [.068, .042, .004]);
  } else {
    if (item.id === 'feed') {
      box(root, 0x89795a, [0, .032, 0], [.113, .070, .081]);
      box(root, 0xbca773, [0, .037, .042], [.091, .045, .003]);
    } else if (item.id === 'minnow') {
      bar(root, [0, 0, 0], [0, .046, 0], .054, 0x818e8d);
      bar(root, [0, .043, 0], [0, .047, 0], .049, 0x527681);
      oval(root, item.color, [0, .053, 0], [.014, .009, .032]);
      box(root, item.color, [0, .052, -.03], [.013, .003, .019]);
    } else {
      box(root, 0x7e6f57, [0, 0, 0], [.129, .023, .095]);
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * .021;
        const points = [[x, .013, -.031], [x + .011, .019, -.015], [x - .003, .020, .003], [x + .008, .014, .028]]
          .map(p => new THREE.Vector3(...p));
        mesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, item.id === 'worm' ? .004 : .002, 6, false),
          item.color, [0, 0, 0], [1, 1, 1]);
      }
    }
  }
  return root;
}
```[cite: 11]

---

### 3. Обновлённый `06-fishing.js`
Добавил экспортируемые функции `getBiteInterval`, `getRealBiteChance`, `calculateFishLoss`, `getHookWindow` (берут `ALL_RODS` из `./20-tackle.js?v=biased-bites`) и встроил их в твой игровой цикл[cite: 9, 10]:
* при забросе учитывается `getBiteInterval(rod.id)` и `biteBonus` удочки[cite: 9, 10];
* при наступлении поклёвки проверяется `getRealBiteChance(rod.id)` — при пустом тычке сбрасывается цикл и игра продолжается, при реальной поклёвке окно подсечки расширяется за счёт `getHookWindow(rod.id)` (с учётом `sensitivity`)[cite: 9, 10];
* при вываживании вес рыбы (`species.massKg`) проверяется через `calculateFishLoss(rod.id, species.massKg)` и влияет на риск схода/обрыва[cite: 9, 10].

```javascript
import * as THREE from 'three';
import { createGameAudio } from './16-audio.js';
import { ALL_RODS, FISH_STOCK, ITEMS, STARTER, fishWeights, tackleReactionBonus, tackleTiming } from './20-tackle.js?v=biased-bites';
import { createDrillMinigame } from './07-drilling.js';
import { makeHoleTemplate, makeHoleDrift, setHoleSnow, SNOW_BLOCK } from './05-ice.js';

export function getBiteInterval(rodId) {
  const rod = ALL_RODS.find(r => r.id === rodId) ?? ALL_RODS[0];
  const tier = rod.tier ?? 0;

  const intervals = {
    0: [60, 120],
    1: [50, 110],
    2: [45, 95],
    3: [40, 85],
    4: [35, 75],
    5: [30, 65],
  };

  let [min, max] = intervals[tier] ?? intervals[0];
  const bonusMultiplier = 1 - (rod.biteBonus ?? 0);
  min *= bonusMultiplier;
  max *= bonusMultiplier;

  const seconds = Math.random() * (max - min) + min;
  return seconds * 1000;
}

export function getRealBiteChance(rodId) {
  const rod = ALL_RODS.find(r => r.id === rodId) ?? ALL_RODS[0];
  const chances = [0.80, 0.83, 0.86, 0.89, 0.92, 0.95];
  return chances[rod.tier ?? 0] ?? 0.80;
}

export function calculateFishLoss(rodId, fishWeight) {
  const rod = ALL_RODS.find(r => r.id === rodId) ?? ALL_RODS[0];
  const comfort = Math.max(0.05, rod.comfort ?? 0.8);
  const ratio = fishWeight / comfort;

  let lossChance = 0;
  if (ratio < 0.3) lossChance = 0.01;
  else if (ratio < 0.6) lossChance = 0.03;
  else if (ratio < 1.0) lossChance = 0.065;
  else if (ratio < 1.5) lossChance = 0.125;
  else if (ratio < 2.5) lossChance = 0.215;
  else lossChance = 0.35;

  if (rod.line && fishWeight > rod.line) {
    const overLineRatio = fishWeight / rod.line;
    lossChance += (overLineRatio - 1) * 0.2;
  }

  return Math.min(lossChance, 0.95);
}

export function getHookWindow(rodId) {
  const rod = ALL_RODS.find(r => r.id === rodId) ?? ALL_RODS[0];
  return rod.hookWindow ?? BITE_SECONDS;
}

const BITE_SECONDS = 1.55;
const LAND_SECONDS = 1.25;
const DANGER_TENSION = 0.84;
const SLACK_TENSION = 0.24;
const SURFACE_DEPTH = 0.075;
const HOLE_SPACING = 3.0;
const REACH = 2.15;
const DRILL_REACH = 0.8;
const CLEAR_SECONDS = 1.2;
const FEED_DURATION = 32;
const ICE_FLOP_SECONDS = 60;
const TOSS_SECONDS = 0.38;
const BAIT = [
  { id: 'bloodworm', name: 'Мотыль', stock: 14, delay: 0.91 },
  { id: 'worm', name: 'Червь', stock: 9, delay: 0.99 },
  { id: 'minnow', name: 'Живец', stock: 6, delay: 1.08 },
  { id: 'jig', name: 'Мормышка', stock: Infinity, delay: 1.16 },
];

const FISH = [
  {
    id: 'perch', name: FISH_STOCK.perch.name, rarity: 'Обычная', color: '#b6a465',
    body: 0x9aa36a, back: 0x414b34, belly: 0xc9c6a8, fin: 0xb96c42, mass: [0.15, 0.68], size: 0.91,
    depth: 2.25, liftRate: 0.49, strength: 1.04, surgePeriod: 2.8,
  },
  {
    id: 'bream', name: FISH_STOCK.bream.name, rarity: 'Необычная', color: '#beccd4',
    body: 0xa4b2b4, back: 0x56636a, belly: 0xd2d8d4, fin: 0x777979, mass: [0.29, 1.65], size: 1.01,
    depth: 2.38, liftRate: 0.51, strength: 0.88, surgePeriod: 2.4,
  },
  {
    id: 'pike', name: FISH_STOCK.pike.name, rarity: 'Редкая', color: '#a6c689',
    body: 0x83905c, back: 0x384933, belly: 0xbfc5a6, fin: 0x98814f, mass: [0.58, 3.05], size: 1.14,
    depth: 2.85, liftRate: 0.49, strength: 1.20, surgePeriod: 3.2,
  },
  {
    id: 'burbot', name: FISH_STOCK.burbot.name, rarity: 'Очень редкая', color: '#c3aa88',
    body: 0x8e7d59, back: 0x4d4e39, belly: 0xc3b9a0, fin: 0x817257, mass: [0.35, 2.22], size: 1.08,
    depth: 2.66, liftRate: 0.47, strength: 1.12, surgePeriod: 2.65,
  },
];

function horizontalMesh(geometry, material, y) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function finShape(points, material) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
}

const FORMS = {
  perch: {
    half: 0.152, eye: [0.69, 0.52, 0.011], gill: 0.43,
    profile: [[-1,0.002,0.009,0.008,0.007],[-0.72,0.005,0.024,0.016,0.016],
      [-0.43,0.002,0.043,0.033,0.030],[-0.03,0.005,0.055,0.041,0.038],
      [0.32,0.002,0.054,0.043,0.038],[0.57,0.001,0.040,0.034,0.033],
      [0.77,-0.004,0.027,0.022,0.022],[1,-0.006,0.009,0.006,0.007]],
    fins: [[[-0.044,0.046],[0.054,0.047],[0.039,0.080],[0.024,0.085],[0.013,0.095],
      [-0.004,0.091],[-0.026,0.080],[-0.062,0.037]],[[-0.117,0.019],[-0.045,0.037],[-0.060,0.067],[-0.086,0.054]],
      [[0.014,-0.032],[-0.020,-0.065],[-0.057,-0.055],[-0.078,-0.021]]],
  },
  bream: {
    half: 0.153, eye: [0.68, 0.50, 0.010], gill: 0.42,
    profile: [[-1,0.002,0.010,0.008,0.006],[-0.70,0.002,0.029,0.030,0.015],
      [-0.40,-0.004,0.052,0.058,0.023],[-0.03,-0.003,0.070,0.066,0.032],
      [0.30,-0.002,0.063,0.058,0.032],[0.55,-0.004,0.043,0.045,0.028],
      [0.79,-0.010,0.027,0.027,0.016],[1,-0.021,0.007,0.005,0.006]],
    fins: [[[-0.065,0.040],[0.020,0.061],[0.026,0.112],[-0.006,0.100],[-0.032,0.068]],
      [[0.002,-0.054],[-0.022,-0.085],[-0.060,-0.078],[-0.106,-0.049],[-0.126,-0.015]]],
  },
  pike: {
    half: 0.209, eye: [0.55, 0.52, 0.010], gill: 0.35,
    profile: [[-1,0.004,0.009,0.008,0.010],[-0.74,0.004,0.024,0.017,0.022],
      [-0.36,0.003,0.036,0.027,0.034],[0.12,0.001,0.041,0.034,0.039],
      [0.41,0.002,0.037,0.030,0.034],[0.63,-0.007,0.030,0.024,0.029],
      [0.80,-0.015,0.017,0.016,0.023],[1,-0.013,0.008,0.008,0.014]],
    fins: [[[-0.178,0.017],[-0.097,0.033],[-0.101,0.064],[-0.123,0.073],[-0.155,0.050]],
      [[-0.094,-0.023],[-0.117,-0.063],[-0.151,-0.054],[-0.181,-0.015]]],
  },
  burbot: {
    half: 0.199, eye: [0.67, 0.62, 0.008], gill: 0.42,
    profile: [[-1,0.001,0.008,0.008,0.009],[-0.74,0.001,0.018,0.017,0.014],
      [-0.43,-0.001,0.025,0.023,0.021],[-0.08,0.002,0.034,0.027,0.032],
      [0.26,0.002,0.041,0.032,0.039],[0.54,0.000,0.036,0.029,0.037],
      [0.77,-0.005,0.026,0.022,0.028],[1,-0.010,0.008,0.007,0.015]],
    fins: [[[-0.051,0.027],[0.012,0.033],[0.010,0.058],[-0.009,0.061],[-0.034,0.044]],
      [[-0.190,0.007],[-0.053,0.030],[-0.064,0.049],[-0.104,0.045],[-0.147,0.033],[-0.180,0.020]],
      [[-0.027,-0.024],[-0.041,-0.053],[-0.091,-0.043],[-0.140,-0.030],[-0.186,-0.011]]],
  },
};
const fishTemplates = new Map();
const gltfFishTemplates = new Map();
const TARGET_LENGTH = { perch: 0.31, bream: 0.34, pike: 0.48, burbot: 0.43 };

function normalizeGltfFish(root, speciesId) {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const axes = [
    { axis: 'x', len: size.x },
    { axis: 'y', len: size.y },
    { axis: 'z', len: size.z },
  ].sort((a, b) => b.len - a.len);

  const aligned = new THREE.Group();
  aligned.add(root);
  if (axes[0].axis === 'z') aligned.rotation.y = Math.PI / 2;
  else if (axes[0].axis === 'y') aligned.rotation.z = -Math.PI / 2;

  const alignedBox = new THREE.Box3().setFromObject(aligned, true);
  const factor = (TARGET_LENGTH[speciesId] || 0.35) / Math.max(0.001, alignedBox.max.x - alignedBox.min.x);
  aligned.scale.setScalar(factor);
  aligned.position.copy(alignedBox.getCenter(new THREE.Vector3())).multiplyScalar(-factor);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  wrapper.add(aligned);
  return wrapper;
}

import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
  const loader = new GLTFLoader();
  for (const species of FISH) {
    const url = new URL(`../assets/models/${species.id}.glb`, import.meta.url).href;
    loader.load(url, ({ scene }) => {
      gltfFishTemplates.set(species.id, normalizeGltfFish(scene, species.id));
    }, undefined, () => {});
  }
}).catch(() => {});
let scales;

function fishScales() {
  if (scales) return scales;
  const size = 120;
  const values = new Uint8Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / 5 + Math.floor(y / 5) * 0.5) % 1;
      const v = (y / 5) % 1;
      const arc = 0.22 + 0.69 * Math.sqrt(1 - (v * 2 - 1) ** 2);
      values[y * size + x] = 195 - 44 * Math.exp(-(((u - arc) * 7) ** 2));
    }
  }
  scales = new THREE.DataTexture(values, size, size, THREE.RedFormat);
  scales.magFilter = THREE.LinearFilter;
  scales.minFilter = THREE.LinearMipmapLinearFilter;
  scales.generateMipmaps = true;
  scales.needsUpdate = true;
  return scales;
}

function bodyPoint(form, x, angle, offset = 0) {
  const index = form.profile.findIndex((row, i) => i > 0 && row[0] >= x);
  const start = form.profile[index - 1];
  const end = form.profile[index];
  const t = (x - start[0]) / (end[0] - start[0]);
  const pick = (column) => THREE.MathUtils.lerp(start[column], end[column], t);
  const y = Math.sin(angle);
  return new THREE.Vector3(x * form.half, pick(1) + y * (pick(y >= 0 ? 2 : 3) + offset),
    Math.cos(angle) * (pick(4) + offset));
}

function makeFishBody(species, form) {
  const positions = [], colors = [], uv = [], indices = [];
  const main = new THREE.Color(species.body);
  const dorsal = new THREE.Color(species.back);
  const belly = new THREE.Color(species.belly);
  const color = new THREE.Color();
  const rings = 34;
  const sides = 20;
  for (let i = 0; i <= rings; i += 1) {
    const u = i / rings;
    const x = u * 2 - 1;
    for (let j = 0; j <= sides; j += 1) {
      const v = j / sides;
      const theta = (v * 2 - 0.5) * Math.PI;
      const y = Math.sin(theta);
      const point = bodyPoint(form, x, theta);
      positions.push(point.x, point.y, point.z);
      uv.push(u, v);
      color.copy(main).lerp(y >= 0 ? dorsal : belly, Math.abs(y) ** 1.35 * 0.92);
      const mottle = Math.max(0, Math.sin(u * 56 + Math.sin(v * 32)) * Math.cos(v * 37 + u));
      if (species.id === 'perch' && x < 0.52 && y > -0.46) {
        color.multiplyScalar(1 - (0.5 + 0.5 * Math.sin(u * 39 + y * 1.8)) ** 3 * 0.46 * (0.6 + y * 0.4));
      } else if (species.id === 'pike' && x < 0.62 && Math.abs(y) < 0.95) {
        color.lerp(belly, mottle ** 2.2 * 0.63);
      } else if (species.id === 'burbot') {
        color.lerp(dorsal, mottle * (0.50 + y * 0.20));
      }
      colors.push(color.r, color.g, color.b);
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  for (const end of [0, rings]) {
    const base = end * (sides + 1);
    const center = positions.length / 3;
    positions.push((end ? 1 : -1) * form.half, form.profile[end ? form.profile.length - 1 : 0][1], 0);
    colors.push(main.r, main.g, main.b);
    uv.push(end ? 1 : 0, 0.5);
    for (let j = 0; j < sides; j += 1) {
      if (end) indices.push(center, base + j + 1, base + j);
      else indices.push(center, base + j, base + j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.43, metalness: 0.16, bumpMap: fishScales(), bumpScale: 0.0011,
  }));
}

function rayedFin(points, material) {
  const group = new THREE.Group();
  group.add(finShape(points, material));
  const [start] = points;
  const rays = [];
  for (const [x, y] of points.slice(1, -1)) {
    for (const sign of [-1, 1]) rays.push(start[0], start[1], sign * 0.0005, x, y, sign * 0.0005);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rays, 3));
  group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: material.color.clone().multiplyScalar(0.58), transparent: true, opacity: 0.61,
  })));
  return group;
}

function makeFish(species) {
  const fish = new THREE.Group();
  const form = FORMS[species.id];
  fish.add(makeFishBody(species, form));
  const fins = new THREE.MeshStandardMaterial({ color: species.fin, roughness: 0.56, side: THREE.DoubleSide });
  const tailPoints = species.id === 'burbot'
    ? [[0.009,0],[-0.021,0.012],[-0.052,0.026],[-0.074,0.024],[-0.086,0.010],
      [-0.088,-0.010],[-0.075,-0.023],[-0.048,-0.028],[-0.014,-0.012]]
    : [[0.012,0],[-0.038,0.021],[-0.091,0.049],[-0.079,0.018],[-0.058,0],
      [-0.082,-0.026],[-0.090,-0.046],[-0.032,-0.019]];
  const tail = rayedFin(tailPoints, fins);
  tail.name = 'tail';
  tail.position.x = -form.half;
  fish.add(tail);
  const spines = species.id === 'perch'
    ? new THREE.MeshStandardMaterial({ color: 0x767759, roughness: 0.69, side: THREE.DoubleSide }) : fins;
  for (const points of form.fins) fish.add(rayedFin(points, points[0][1] > 0 ? spines : fins));
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const iris = new THREE.MeshStandardMaterial({ color: 0xc4a973, roughness: 0.38 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x151b18, roughness: 0.16 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xf0f3ec });
  const seam = new THREE.MeshStandardMaterial({ color: dorsalTone(species), roughness: 0.59 });
  for (const sign of [-1, 1]) {
    const mirror = (angle) => sign > 0 ? angle : Math.PI - angle;
    const fin = rayedFin([[0.008,0],[-0.021,-0.014],[-0.052,-0.017],[-0.040,0.003]], fins);
    fin.position.copy(bodyPoint(form, 0.27, mirror(-0.38), 0.0016));
    fin.rotation.set(sign * 0.44, sign * 0.43, 0);
    fish.add(fin);
    const [eyeX, angle, radius] = form.eye;
    const eye = new THREE.Mesh(sphere, iris);
    eye.position.copy(bodyPoint(form, eyeX, mirror(angle), 0.0008));
    eye.scale.set(radius, radius, radius * 0.40);
    fish.add(eye);
    const dot = new THREE.Mesh(sphere, pupil);
    dot.position.copy(eye.position).add(new THREE.Vector3(0.0016, 0, sign * radius * 0.30));
    dot.scale.set(radius * 0.60, radius * 0.67, radius * 0.26);
    fish.add(dot);
    const highlight = new THREE.Mesh(sphere, glint);
    highlight.position.copy(dot.position).add(new THREE.Vector3(0.0019, 0.0028, sign * radius * 0.25));
    highlight.scale.setScalar(radius * 0.14);
    fish.add(highlight);
    const detail = (points, width) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, a]) => bodyPoint(form, x, mirror(a), width * 0.64)));
      fish.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 9, width, 5, false), seam));
    };
    const gill = form.gill;
    detail([[gill + 0.03,0.99],[gill - 0.07,0.37],[gill - 0.085,-0.18],[gill - 0.035,-0.72],[gill + 0.10,-1.06]], 0.0011);
    detail([[species.id === 'pike' ? 0.60 : 0.82,-0.37],[0.91,-0.19],[1,-0.19]], 0.0014);
  }
  if (species.id === 'burbot') {
    const feeler = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.183,-0.019,0), new THREE.Vector3(0.176,-0.037,0.002), new THREE.Vector3(0.157,-0.051,0.005),
    ]);
    fish.add(new THREE.Mesh(new THREE.TubeGeometry(feeler, 8, 0.0018, 6, false), fins));
  }
  return fish;
}

function dorsalTone(species) {
  return new THREE.Color(species.body).lerp(new THREE.Color(species.back), 0.53);
}

function instantiateFish(specimen, shared) {
  const species = FISH.find(({ id }) => id === (typeof specimen === 'string' ? specimen : specimen?.id)) ?? FISH[0];
  const gltfModel = gltfFishTemplates.get(species.id);
  if (gltfModel) {
    const model = gltfModel.clone(true);
    model.scale.setScalar(species.size * (specimen?.scale ?? 1));
    return model;
  }
  if (shared && !fishTemplates.has(species.id)) fishTemplates.set(species.id, makeFish(species));
  const model = shared ? fishTemplates.get(species.id).clone() : makeFish(species);
  model.scale.setScalar(species.size * (specimen?.scale ?? 1));
  return model;
}

export function createFishModel(specimen) {
  return instantiateFish(specimen, false);
}

export function remoteFishModelKey(specimen) {
  return specimen ? `${specimen.id}/${specimen.scale}/${gltfFishTemplates.has(specimen.id)}` : '';
}

export function createRemoteFishModel(specimen) {
  return instantiateFish(specimen, true);
}

function rollFish(tackle, dark) {
  const weights = fishWeights(tackle, dark);
  let roll = Math.random() * Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  const species = FISH.find(({ id }) => (roll -= weights[id]) < 0) ?? FISH[0];
  const sample = Math.random() ** 1.8;
  const massKg = Math.round(THREE.MathUtils.lerp(...species.mass, sample) * 100) / 100;
  return { ...species, massKg, scale: 0.79 + 0.33 * Math.cbrt(sample) };
}

function makeTipUp(round = false) {
  const model = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x766653, roughness: 0.84 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x4e5553, roughness: 0.40, metalness: 0.56 });
  const cork = new THREE.MeshStandardMaterial({ color: 0xaa7047, roughness: 0.95 });
  const red = new THREE.MeshStandardMaterial({ color: 0xcc4a27, side: THREE.DoubleSide, roughness: 0.92 });
  const beam = new THREE.Mesh(round ? new THREE.CylinderGeometry(.26,.28,.028,24) : new THREE.BoxGeometry(0.64, 0.028, 0.088), wood);
  beam.position.y = 0.023;
  model.add(beam);
  const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.072), wood);
  cleat.position.set(-0.15, 0.091, 0);
  model.add(cleat);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.039, 14), cork);
  reel.rotation.x = Math.PI * 0.5;
  reel.position.set(-0.117, 0.14, 0.038);
  model.add(reel);
  const drum = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 6, 14), steel);
  drum.position.set(-0.117, 0.14, 0.06);
  model.add(drum);
  const arm = new THREE.Group();
  arm.name = 'arm';
  arm.position.set(0.217, 0.032, -0.012);
  arm.rotation.z = 1.31;
  const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.47, 7), steel);
  spring.position.y = 0.230;
  arm.add(spring);
  const flag = finShape([[0,0],[0.168,0.012],[0.144,0.081],[0,0.112]], red);
  flag.name = 'flag';
  flag.position.set(0, 0.355, 0.001);
  arm.add(flag);
  model.add(arm);
  return model;
}

export function createFishing(scene, { canDrill, depthAt, audio = createGameAudio(), onEvent = () => {}, loadout, heldFishAnchor }) {
  const sound = audio;
  const drillGame = createDrillMinigame({ audio: sound });
  const holes = [];
  const tipUps = new Set();
  const catches = [];
  const iceFish = [];
  const baitStock = BAIT.map(({ stock }) => stock);
  const amount = (index) => !loadout || BAIT[index].id === 'jig' ? baitStock[index] : loadout.state.market.supplies[BAIT[index].id];
  const feedStock = () => loadout ? loadout.state.market.supplies.feed : feedRemaining;
  function useBait(index) {
    if (BAIT[index].id === 'jig') return;
    if (loadout) loadout.consumeSupply(BAIT[index].id);
    else baitStock[index]--;
  }
  const holeTemplate = makeHoleTemplate();
  const flagTemplate = makeTipUp();
  const roundFlagTemplate = loadout ? makeTipUp(true) : null;
  const linePoints = 9;
  const lineVertices = new Float32Array(linePoints * 3);
  const lineShape = new THREE.BufferGeometry();
  lineShape.setAttribute('position', new THREE.BufferAttribute(lineVertices, 3).setUsage(THREE.DynamicDrawUsage));
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x37535f, transparent: true, opacity: 0.82 });
  const line = new THREE.Line(lineShape, lineMaterial);
  line.visible = false;
  line.frustumCulled = false;
  scene.add(line);

  const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xbfdde3, transparent: true, opacity: 0.5, depthWrite: false });
  const ripple = horizontalMesh(new THREE.RingGeometry(0.95, 1, 28), rippleMaterial, 0);
  ripple.visible = false;
  scene.add(ripple);

  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x5e9caa, transparent: true, opacity: 0, depthWrite: false });
  const fishShadow = finShape([
    [0.140, 0], [0.102, 0.029], [0.035, 0.043], [-0.052, 0.034], [-0.111, 0.015],
    [-0.170, 0.036], [-0.155, 0], [-0.170, -0.036], [-0.111, -0.015], [-0.052, -0.034],
    [0.035, -0.043], [0.102, -0.029],
  ], shadowMaterial);
  fishShadow.rotation.x = -Math.PI / 2;
  fishShadow.visible = false;
  scene.add(fishShadow);

  const dropletsVertices = new Float32Array(15 * 3);
  const dropletsShape = new THREE.BufferGeometry();
  dropletsShape.setAttribute('position', new THREE.BufferAttribute(dropletsVertices, 3).setUsage(THREE.DynamicDrawUsage));
  const dropletsMaterial = new THREE.PointsMaterial({
    color: 0xc4e6ed, size: 0.025, transparent: true, opacity: 0.86, depthWrite: false,
  });
  const droplets = new THREE.Points(dropletsShape, dropletsMaterial);
  droplets.frustumCulled = false;
  droplets.visible = false;
  scene.add(droplets);

  const shavingsVertices = new Float32Array(26 * 3);
  const shavingsShape = new THREE.BufferGeometry();
  shavingsShape.setAttribute('position', new THREE.BufferAttribute(shavingsVertices, 3).setUsage(THREE.DynamicDrawUsage));
  const shavings = new THREE.Points(shavingsShape, new THREE.PointsMaterial({ color: 0xf4faff, size: 0.047 }));
  shavings.frustumCulled = false;
  shavings.visible = false;
  scene.add(shavings);

  let phase = 'idle';
  let elapsed = 0;
  let sessionTime = 0;
  let baitIndex = 0;
  let feedRemaining = 4;
  let usedBait = BAIT[0];
  let rig = null, biteTiming = 1, biteWindow = BITE_SECONDS, rodBiteBonus = 0, rodSensitivity = 4;
  let weatherFactor = 1;
  let flurry = 0;
  let clearStartSnow = 0;
  let resumeAfterClearing = 'idle';
  let darkness = false;
  let nearHole = null;
  let activeHole = null;
  let nearIceFish = null;
  let lastCatch = null;
  let totalMassKg = 0;
  let heldCatch = null;
  let fight = null;
  let reelHeld = false;

  let jigHeld = false;
  let jigStage = 'lift';
  let jigHoldTime = 0;
  let jigIdleTime = 0;
  let jigQuality = 0;
  let jigLift = 0;
  let jigNod = 0;
  let jigHint = 'Подъём C: 0.3–0.5с';
  let biteAccum = 0;
  let biteTargetIdeal = 40;
  let biteTargetMedium = 55;
  let biteTargetIdle = 100;

  const drillDirection = new THREE.Vector3();
  const castPoint = new THREE.Vector3();
  const handPoint = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const localUp = new THREE.Vector3();
  const iceRotation = new THREE.Euler(0, 0, 0, 'YXZ');
  const iceQuaternion = new THREE.Quaternion();

  function announce(type, message, fish) {
    onEvent({ type, message, fish });
  }

  function resetJigging() {
    jigHeld = false;
    jigStage = 'lift';
    jigHoldTime = 0;
    jigIdleTime = 0;
    jigQuality = 0;
    jigLift = 0;
    jigNod = 0;
    jigHint = 'Подъём C: 0.3–0.5с';
    biteAccum = 0;
  }

  function setJigging(held) {
    const next = Boolean(held);
    if (phase !== 'waiting' && phase !== 'bite') {
      jigHeld = false;
      return;
    }
    if (next === jigHeld) return;

    if (next) {
      jigHeld = true;
      if (jigStage === 'pause1') {
        if (jigIdleTime >= 0.75 && jigIdleTime <= 1.58) {
          jigQuality = Math.min(1, jigQuality + 0.14);
          jigStage = 'nod';
          jigHint = 'Кивок C: 0.1–0.2с';
        } else {
          jigQuality = THREE.MathUtils.clamp(jigQuality > 0.68 ? jigQuality - 0.12 : Math.max(jigQuality, 0.56), 0.52, 0.68);
          jigStage = 'nod';
          jigHint = jigIdleTime < 0.75 ? 'Рано! Кивок: 0.1–0.2с' : 'Долгая пауза · Кивок: 0.1–0.2с';
        }
      } else if (jigStage === 'pause2') {
        if (jigIdleTime >= 0.75 && jigIdleTime <= 1.58) {
          jigQuality = Math.min(1, jigQuality + 0.14);
          jigStage = 'lift';
          jigHint = 'Идеал! Подъём C: 0.3–0.5с';
        } else {
          jigQuality = THREE.MathUtils.clamp(jigQuality > 0.68 ? jigQuality - 0.12 : Math.max(jigQuality, 0.56), 0.52, 0.68);
          jigStage = 'lift';
          jigHint = 'Сбился ритм · Подъём: 0.3–0.5с';
        }
      }
      jigHoldTime = 0;
      jigIdleTime = 0;
    } else {
      const heldDuration = jigHoldTime;
      jigHeld = false;
      jigHoldTime = 0;
      jigIdleTime = 0;
      if (heldDuration < 0.03) return;

      if (jigStage === 'lift') {
        if (heldDuration >= 0.28 && heldDuration <= 0.54) {
          jigQuality = Math.min(1, Math.max(0.55, jigQuality) + 0.22);
          jigStage = 'pause1';
          jigHint = 'Пауза: 0.8–1.5с';
        } else {
          jigQuality = THREE.MathUtils.clamp(jigQuality > 0.68 ? jigQuality - 0.14 : Math.max(jigQuality + 0.18, 0.56), 0.52, 0.68);
          jigStage = 'pause1';
          jigHint = heldDuration < 0.28 ? 'Коротко для подъёма · Пауза 0.8–1.5с' : 'Передержал подъём · Пауза 0.8–1.5с';
        }
      } else if (jigStage === 'nod') {
        if (heldDuration >= 0.08 && heldDuration <= 0.23) {
          jigQuality = Math.min(1, Math.max(0.65, jigQuality) + 0.25);
          jigStage = 'pause2';
          jigHint = 'Топ! Пауза: 0.8–1.5с';
        } else {
          jigQuality = THREE.MathUtils.clamp(jigQuality > 0.68 ? jigQuality - 0.14 : Math.max(jigQuality + 0.16, 0.56), 0.52, 0.68);
          jigStage = 'pause1';
          jigHint = 'Слишком длинный кивок · Пауза 0.8–1.5с';
        }
      } else {
        jigQuality = THREE.MathUtils.clamp(jigQuality > 0.68 ? jigQuality - 0.14 : Math.max(jigQuality + 0.15, 0.55), 0.52, 0.66);
        jigStage = 'pause1';
        jigHint = 'Пауза: 0.8–1.5с';
      }
    }
  }

  function updateJigging(dt) {
    if (phase !== 'waiting' && phase !== 'bite') {
      jigHeld = false;
      jigLift = THREE.MathUtils.damp(jigLift, 0, 14, dt);
      jigNod = THREE.MathUtils.damp(jigNod, 0, 14, dt);
      return;
    }

    const targetLift = jigHeld ? 1 : 0;
    jigLift = THREE.MathUtils.damp(jigLift, targetLift, 16, dt);
    const targetNod = jigHeld ? (jigStage === 'nod' ? 0.34 : 0.20) : 0;
    jigNod = THREE.MathUtils.damp(jigNod, targetNod, 18, dt);

    if (jigHeld) {
      jigHoldTime += dt;
      if (jigStage === 'lift') {
        jigHint = `Подъём: ${jigHoldTime.toFixed(2)}с (надо 0.3–0.5с)`;
      } else if (jigStage === 'nod') {
        jigHint = `Кивок: ${jigHoldTime.toFixed(2)}с (надо 0.1–0.2с)`;
      }
      if (jigHoldTime > 1.2) {
        jigQuality = THREE.MathUtils.damp(jigQuality, 0.45, 3, dt);
      }
    } else {
      jigIdleTime += dt;
      if (jigStage === 'pause1') {
        if (jigIdleTime < 0.75) {
          jigHint = `Пауза: ${jigIdleTime.toFixed(1)}с (жди 0.8–1.5с)`;
        } else if (jigIdleTime <= 1.58) {
          jigHint = `Жми кивок C (0.1–0.2с)!`;
        } else {
          jigHint = 'Пауза затянулась · Подъём C: 0.3–0.5с';
        }
      } else if (jigStage === 'pause2') {
        if (jigIdleTime < 0.75) {
          jigHint = `Пауза: ${jigIdleTime.toFixed(1)}с (жди 0.8–1.5с)`;
        } else if (jigIdleTime <= 1.58) {
          jigHint = `Повтор! Подъём C (0.3–0.5с)`;
        } else {
          jigHint = 'Пауза затянулась · Подъём C: 0.3–0.5с';
        }
      }

      if (jigIdleTime > 2.2) {
        jigQuality = Math.max(0, jigQuality - dt * 0.24);
        if (jigIdleTime > 3.2) {
          jigStage = 'lift';
          jigHint = 'Нет игры · Подъём C: 0.3–0.5с';
        }
      }
    }
  }

  function jigInfo() {
    if (jigQuality >= 0.82) return { tier: 'ideal', label: 'Топ · Идеал', rate: 100 };
    if (jigQuality >= 0.25) return { tier: 'medium', label: 'Средняя игра', rate: 60 };
    return { tier: 'idle', label: 'Минимум', rate: 5 };
  }

  function changePhase(next) {
    phase = next;
    elapsed = 0;
    if (next !== 'waiting' && next !== 'bite') {
      jigHeld = false;
    }
  }

  function findNearby(position) {
    let nearest = null;
    let distance = REACH ** 2;
    for (const hole of holes) {
      const candidateDistance = hole.position.distanceToSquared(position);
      if (candidateDistance < distance) {
        nearest = hole;
        distance = candidateDistance;
      }
    }
    return nearest;
  }

  function findNearbyIceFish(position) {
    let nearest = null;
    let bestDist = REACH ** 2;
    for (const item of iceFish) {
      const dx = item.model.position.x - position.x;
      const dz = item.model.position.z - position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        nearest = item;
      }
    }
    return nearest;
  }

  function selectedBaitIndex() {
    const saved = loadout?.state.market.bait;
    const index = BAIT.findIndex(({ id }) => id === saved);
    return index < 0 ? baitIndex : index;
  }

  function selectBait(index) {
    baitIndex = index;
    loadout?.setBait?.(BAIT[index].id);
  }

  function baitInfo() {
    const index = selectedBaitIndex();
    const { id, name } = BAIT[index];
    const stock = amount(index);
    const lure = id === 'jig' ? loadout?.getRig().lure : null;
    return { id, name: lure?.name || name, remaining: Number.isFinite(stock) ? stock : null };
  }

  function setBait(id) {
    const index = BAIT.findIndex((bait) => bait.id === id);
    if (index < 0) return false;
    selectBait(index);
    announce('bait', BAIT[index].name);
    return true;
  }

  function cycleBait() {
    return setBait(BAIT[(selectedBaitIndex() + 1) % BAIT.length].id);
  }

  function setWeather(weather) {
    const kind = typeof weather === 'string' ? weather : weather?.kind ?? weather?.condition ?? weather?.id;
    const temperature = Number(weather?.temperature ?? weather?.temp);
    const wind = Number(weather?.wind ?? weather?.windSpeed);
    const light = Number(weather?.daylight ?? weather?.light);
    darkness = Boolean(weather?.night || kind === 'night' || (Number.isFinite(light) && light < 0.33));
    const extremes = (Number.isFinite(temperature) ? THREE.MathUtils.clamp((-14 - temperature) * 0.013, -0.09, 0.30) : 0)
      + (Number.isFinite(wind) ? THREE.MathUtils.clamp((wind - 4) * 0.014, -0.05, 0.20) : 0);
    const storm = Number.isFinite(weather?.storm) ? THREE.MathUtils.clamp(weather.storm, 0, 1)
      : ['storm', 'blizzard', 'windy', 'snowstorm'].includes(kind) ? 0.74 : 0;
    flurry = THREE.MathUtils.clamp(Number.isFinite(weather?.snowfall) ? weather.snowfall : 0.12 + storm * 0.88, 0, 1);
    weatherFactor = THREE.MathUtils.clamp((Number(weather?.biteFactor) || 1) + extremes + storm * 0.39, 0.76, 1.62);
  }

  function biteDelay(hole, bait, tipUp = false) {
    if (tipUp) return 80 + Math.random() * 30;
    const baited = hole.fedUntil > sessionTime ? 0.68 : 1;
    const quality = 1.16 - hole.quality * 0.31;
    const base = 2.65 + Math.random() * 4.65;
    return base * bait.delay * baited * quality * weatherFactor;
  }

  function feed(position) {
    const hole = ['seated', 'waiting'].includes(phase) ? activeHole : findNearby(position);
    if (!hole) {
      announce('notice', 'Подойди к лунке, чтобы прикормить рыбу');
      return false;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Сначала расчисти лунку · E');
      return false;
    }
    if (feedStock() <= 0) {
      announce('notice', 'Прикормка закончилась');
      return false;
    }
    if (hole.fedUntil > sessionTime + 4) {
      announce('notice', 'В этой лунке уже есть прикормка');
      return false;
    }
    if (loadout) loadout.consumeSupply('feed');
    else feedRemaining -= 1;
    hole.fedUntil = sessionTime + FEED_DURATION;
    if (hole === activeHole && phase === 'waiting') {
      biteAccum += Math.min(0.18, (1 - biteAccum) * 0.65);
    }
    if (hole.tipUp && !hole.tipUp.ready) hole.tipUp.mark = sessionTime + (hole.tipUp.mark - sessionTime) * 0.68;
    sound.play('cast', 0.45);
    announce('feed', 'Лунка прикормлена');
    return true;
  }

  function placeHole(hole) {
    const model = holeTemplate.clone();
    model.position.copy(hole.position);
    scene.add(model);
    hole.model = model;
    hole.quality ??= 0.66;
    hole.fedUntil = 0;
    hole.tipUp = null;
    hole.drift = makeHoleDrift(hole.position.x, hole.position.z);
    hole.model.add(hole.drift.mesh);
    setHoleSnow(hole, hole.snow ?? 0);
    holes.push(hole);
    return hole;
  }

  function removeHoleAt(index) {
    const [hole] = holes.splice(index, 1);
    removeTipUp(hole);
    scene.remove(hole.model);
    hole.drift.mesh.material.dispose();
    if (nearHole === hole) nearHole = null;
    if (activeHole === hole) {
      if (fight) scene.remove(fight.model);
      heldCatch?.model.removeFromParent();
      fight = null;
      heldCatch = null;
      activeHole = null;
      reelHeld = false;
      changePhase('idle');
    }
  }

  function finishHole() {
    activeHole.quality = drillGame.state.quality;
    nearHole = placeHole(activeHole);
    activeHole = null;
    changePhase('idle');
    onEvent({ type: 'hole', hole: { x: nearHole.position.x, z: nearHole.position.z } });
    announce('drill-complete', 'Лунка готова');
  }

  function clearSnow(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole || hole.snow < SNOW_BLOCK) return false;
    resumeAfterClearing = phase;
    clearStartSnow = hole.snow;
    activeHole = hole;
    changePhase('clearing');
    sound.play('ice', 0.78);
    announce('clear-start', 'Убираем снег с лунки');
    return true;
  }

  let networkSnow = false;
  function updateSnow(dt) {
    const drift = (networkSnow ? 0 : 1) * Math.max(0, flurry - 0.12) ** 1.65 * 0.058 * dt;
    if (drift > 0) {
      const lineInWater = phase === 'waiting' || phase === 'bite' || phase === 'reeling';
      for (const hole of holes) {
        if (hole === activeHole && phase === 'clearing') continue;
        const fishing = hole === activeHole && lineInWater;
        const shelter = hole.tipUp || hole.remoteTipUp || fishing ? 0.10 : 1;
        const ceiling = fishing ? SNOW_BLOCK - 0.06 : 1;
        if (hole.snow < ceiling) setHoleSnow(hole, Math.min(ceiling, hole.snow + drift * hole.drift.exposure * shelter));
      }
    }
    if (phase !== 'clearing') return;
    const progress = Math.min(1, elapsed / CLEAR_SECONDS);
    setHoleSnow(activeHole, clearStartSnow * (1 - THREE.MathUtils.smoothstep(progress, 0, 1)));
    if (progress < 1) return;
    onEvent({ type: 'hole-cleared', hole: { x: activeHole.position.x, z: activeHole.position.z } });
    if (resumeAfterClearing === 'idle') activeHole = null;
    changePhase(resumeAfterClearing);
    announce('clear-complete', 'Лунка очищена');
  }

  function cancelDrill() {
    if (phase !== 'drilling') return false;
    activeHole = null;
    drillGame.reset();
    changePhase('idle');
    announce('drill-cancel', 'Бурение отменено');
    return true;
  }

  function drill(position, direction) {
    if (cancelDrill() || clearSnow(position)) return;
    if (phase !== 'idle') return;
    drillDirection.set(direction?.x ?? 0, 0, direction?.z ?? -1);
    if (drillDirection.lengthSq() < 0.01) drillDirection.set(0, 0, -1);
    drillDirection.normalize();
    const point = position.clone().addScaledVector(drillDirection, DRILL_REACH);
    point.y = 0;
    if (!canDrill(point.x, point.z)) {
      announce('notice', 'Отойди подальше от берега');
      return;
    }
    if (holes.some((hole) => hole.position.distanceToSquared(point) < HOLE_SPACING ** 2)) {
      announce('notice', 'Между лунками должно быть не меньше 3 м');
      return;
    }
    activeHole = { position: point };
    drillGame.reset();
    changePhase('drilling');
    announce('drill-start', 'Бурим лунку');
  }

  function toggleSeat(position) {
    if (['drilling', 'reeling', 'clearing'].includes(phase)) return;
    if (phase === 'holding') {
      if (activeHole) {
        activeHole = null;
        announce('stood', 'Ты встал · нажми E, чтобы бросить рыбу на лёд');
      } else {
        announce('notice', 'Сначала брось рыбу на лёд · E');
      }
      return;
    }
    if (phase !== 'idle') {
      activeHole = null;
      changePhase('idle');
      announce('stood', 'Ты встал');
      return;
    }
    activeHole = findNearby(position);
    if (!activeHole) {
      announce('notice', 'Подойди к лунке');
      return;
    }
    changePhase('seated');
    announce('seated', 'Ты сел у лунки');
  }

  function cast(position) {
    if (phase === 'waiting' || phase === 'bite') {
      resetJigging();
      changePhase('seated');
      announce('retrieve', 'Снасть поднята');
      return;
    }
    if (phase !== 'idle' && phase !== 'seated') return;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole) {
      announce('notice', 'Сначала пробури лунку');
      return;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Лунку занесло снегом · E — расчистить');
      return;
    }
    if (hole.tipUp) {
      announce('notice', 'Эта лунка занята жерлицей');
      return;
    }
    activeHole = hole;
    let index = selectedBaitIndex();
    if (amount(index) <= 0) {
      index = BAIT.length - 1;
      selectBait(index);
      announce('bait', 'Наживка закончилась, выбрана искусственная приманка');
    }
    usedBait = BAIT[index];
    useBait(index);
    rig = loadout ? { ...loadout.getRig() } : null;
    const rodId = rig?.rod?.id ?? STARTER.rod;
    const intervalMs = getBiteInterval(rodId);
    rodBiteBonus = rig?.rod?.biteBonus ?? 0;
    rodSensitivity = rig?.rod?.sensitivity ?? 4;

    biteTiming = usedBait.delay * tackleTiming(rig, usedBait.id) * (1 - rodBiteBonus * 0.5);
    biteWindow = Math.max(getHookWindow(rodId) + (rodSensitivity - 4) * 0.04, BITE_SECONDS + tackleReactionBonus(rig, usedBait.id));

    const intervalSec = Math.max(6, intervalMs / 1000);
    biteTargetIdeal = intervalSec * 0.52;
    biteTargetMedium = intervalSec * 0.76;
    biteTargetIdle = intervalSec;
    resetJigging();

    changePhase('waiting');
    sound.play('cast');
    announce('cast', 'Снасть опущена · играй клавишей C');
  }

  function removeTipUp(hole) {
    if (!hole.tipUp) return;
    scene.remove(hole.tipUp.model);
    tipUps.delete(hole);
    hole.tipUp = null;
  }

  function hookTipUp(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole?.tipUp?.ready) return false;
    const { bait, gear } = hole.tipUp;
    removeTipUp(hole);
    activeHole = hole;
    beginFight(bait, null, gear);
    return true;
  }

  function toggleTipUp(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole) {
      announce('notice', 'Для жерлицы нужна лунка');
      return false;
    }
    if (hole.remoteTipUp) {
      announce('notice', 'В этой лунке стоит жерлица другого рыбака');
      return false;
    }
    if (hole.tipUp?.ready) return hookTipUp(position);
    if (hole.tipUp) {
      removeTipUp(hole);
      announce('tipup-remove', 'Жерлица снята');
      return true;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Сначала расчисти лунку · E');
      return false;
    }
    const tipUp = loadout?.getRig().tipup ?? ITEMS[STARTER.tipup];
    const limit = Math.min(4, tipUp.limit);
    if (tipUps.size >= limit) {
      announce('notice', 'Лимит жерлиц: ' + limit);
      return false;
    }
    const minnow = BAIT.findIndex(({ id }) => id === 'minnow');
    if (amount(minnow) <= 0) {
      announce('notice', 'Для жерлицы закончился живец');
      return false;
    }
    useBait(minnow);
    const bait = BAIT[minnow];
    const model = (tipUp.id === 'round-tipup' ? roundFlagTemplate : flagTemplate).clone();
    model.position.copy(hole.position);
    model.rotation.y = Math.atan2(position.x - hole.position.x, position.z - hole.position.z);
    scene.add(model);
    hole.tipUp = {
      model, arm: model.getObjectByName('arm'), flag: model.getObjectByName('flag'),
      bait, gear: tipUp, ready: false, mark: sessionTime + biteDelay(hole, bait, true),
    };
    tipUps.add(hole);
    announce('tipup-set', 'Жерлица установлена (клёв 80–110с)');
    return true;
  }

  function updateTipUps(dt, position) {
    for (const hole of tipUps) {
      const tipUp = hole.tipUp;
      if (!tipUp.ready && sessionTime >= tipUp.mark) {
        tipUp.ready = true;
        tipUp.mark = sessionTime + tipUp.gear.responseTime;
        if (hole.position.distanceToSquared(position) < 625) {
          sound.play('bite', 0.67);
          announce('tipup-bite', 'На жерлице поднялся флажок');
        }
      } else if (tipUp.ready && sessionTime >= tipUp.mark) {
        removeTipUp(hole);
        if (hole.position.distanceToSquared(position) < 196) announce('tipup-miss', 'Рыба сорвалась с жерлицы');
        continue;
      }
      tipUp.arm.rotation.z = THREE.MathUtils.damp(tipUp.arm.rotation.z, tipUp.ready ? -0.08 : 1.31, 8, dt);
      tipUp.flag.rotation.y = Math.sin(sessionTime * 6.2 + hole.position.x) * (tipUp.ready ? 0.36 : 0.12);
    }
  }

  function drillTurn(amount) {
    if (phase !== 'drilling' || !drillGame.tap(amount)) return false;
    return true;
  }

  function hook() {
    if (phase === 'waiting') {
      resetJigging();
      changePhase('seated');
      sound.play('miss');
      announce('miss', 'Рано! Опусти снасть снова');
      return;
    }
    if (phase !== 'bite') return;
    resetJigging();
    beginFight(usedBait);
  }

  function beginFight(bait, tackle = rig, tipUp = null) {
    const lure = bait.id === 'jig' ? tackle?.lure ?? ITEMS[STARTER.lure] : ITEMS[bait.id];
    const species = rollFish(lure, darkness);
    species.recordDetails = {
      method: tipUp ? 'Жерлица' : 'Зимняя удочка',
      tackle: tipUp?.name ?? tackle?.rod.name ?? ITEMS[STARTER.rod].name,
      bait: lure.name,
    };
    const lakeDepth = depthAt?.(activeHole.position.x, activeHole.position.z);
    const depth = Number.isFinite(lakeDepth) ? Math.min(species.depth, Math.max(0.9, lakeDepth - 0.3)) : species.depth;
    const model = instantiateFish(species, true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    model.position.copy(activeHole.position);
    model.position.y = -depth;
    scene.add(model);
    const rodId = tackle?.rod?.id ?? STARTER.rod;
    const weightLossChance = tipUp ? 0 : calculateFishLoss(rodId, species.massKg);
    const cushion = Math.min(.985 - DANGER_TENSION, (tackle?.rod.control || 0) + (tackle?.line.limit || 0)
      + (species.id === 'pike' && tackle?.leader.id === 'leader-steel' ? .035 : 0));
    fight = {
      cushion, weightLossChance, species, model, bounds, tail: model.getObjectByName('tail'), startDepth: depth, depth,
      tension: 0.43, overload: 0, slack: 0, swimAngle: Math.random() * Math.PI * 2,
      landingFrom: null, landingTime: 0,
    };
    changePhase('reeling');
    announce('hook', 'Рыба на крючке');
  }

  function setReeling(held) {
    reelHeld = held;
  }

  function releaseFish(message) {
    scene.remove(fight.model);
    fight = null;
    changePhase('seated');
    sound.play('miss');
    announce('miss', message);
  }

  function holdCatch(item) {
    heldCatch = item;
    item.model.removeFromParent();
    item.model.position.set(0, 0, 0);
    item.model.rotation.set(0, 0, 0, 'XYZ');
    heldFishAnchor?.add(item.model);
    changePhase('holding');
    announce('held', `В руках ${item.species.name.toLowerCase()}`, item.species);
  }

  function finishCatch() {
    const { model, tail, species, bounds } = fight;
    fight = null;
    holdCatch({ model, tail, species, bounds });
    announce('landed', '', species);
  }

  function takeIceFish(position) {
    const target = findNearbyIceFish(position);
    if (!target) return null;
    iceFish.splice(iceFish.indexOf(target), 1);
    target.model.removeFromParent();
    if (nearIceFish === target) nearIceFish = null;
    return target;
  }

  function pickUpFish(position) {
    if (phase !== 'idle') return false;
    const target = takeIceFish(position);
    if (!target) return false;
    holdCatch(target);
    return true;
  }

  function dropCatch(position, forward, surfaceHeight) {
    if (phase !== 'holding' || !heldCatch) return false;
    if (activeHole) {
      announce('notice', 'Сначала встань со стула · R');
      return false;
    }
    const item = heldCatch;
    const dirX = forward?.x ?? 0;
    const dirZ = forward?.z ?? -1;
    const dropX = position.x + dirX * 1.05;
    const dropZ = position.z + dirZ * 1.05;
    const groundY = surfaceHeight ? surfaceHeight(dropX, dropZ) : position.y;
    const tossStart = heldFishAnchor
      ? item.model.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3(position.x, position.y + .85, position.z);
    const tossRotation = item.model.getWorldQuaternion(new THREE.Quaternion());
    Object.assign(item, {
      baseX: dropX, baseZ: dropZ, flopTime: -TOSS_SECONDS,
      tossStart, tossRotation, yaw: Math.atan2(-dirZ, dirX) + 0.35,
      rollSide: Math.random() < 0.5 ? 1 : -1,
    });
    scene.add(item.model);
    item.model.position.copy(tossStart);
    item.model.position.y = Math.max(groundY, tossStart.y);
    item.tossStart.y = item.model.position.y;
    item.model.quaternion.copy(tossRotation);
    item.networkId ??= crypto.randomUUID();
    iceFish.push(item);

    heldCatch = null;
    changePhase('idle');
    announce('drop', `${item.species.name} на льду · собери в пакет`);
    return true;
  }

  function collectFish(position) {
    if (phase !== 'idle') return false;
    const target = takeIceFish(position);
    if (!target) {
      announce('notice', 'Подойди ближе к рыбе на льду');
      return false;
    }

    lastCatch = target.species;
    catches.push(target.species);
    totalMassKg = Math.round((totalMassKg + target.species.massKg) * 100) / 100;
    sound.play('catch');
    announce('catch', `В пакете: ${lastCatch.name.toLowerCase()}`, lastCatch);
    return true;
  }

  function iceHeight(bounds, rotation) {
    localUp.set(0, 1, 0).applyQuaternion(handRotation.copy(rotation).invert());
    return -(localUp.x * (localUp.x > 0 ? bounds.min.x : bounds.max.x)
      + localUp.y * (localUp.y > 0 ? bounds.min.y : bounds.max.y)
      + localUp.z * (localUp.z > 0 ? bounds.min.z : bounds.max.z)) + .004;
  }

  function updateIceFish(dt, surfaceHeight) {
    for (const item of iceFish) {
      const previous = item.flopTime;
      item.flopTime += dt;
      const age = Math.max(0, item.flopTime);
      const cycle = Math.min(ICE_FLOP_SECONDS / 1.3, age / 1.3);
      const jump = Math.floor(cycle);
      const step = THREE.MathUtils.clamp((cycle - jump) / .52, 0, 1);
      const hop = Math.sin(Math.PI * step) ** 2;
      const eased = THREE.MathUtils.smoothstep(step, 0, 1);
      const energy = Math.max(0, 1 - age / ICE_FLOP_SECONDS) ** 2;
      const rollSide = jump === 1 ? -item.rollSide : item.rollSide;
      const roll = jump < 2 ? rollSide * Math.PI * (.5 - eased)
        : rollSide * (Math.PI / 2 + .72 * hop * energy);
      const yaw = item.yaw + .32 * Math.min(2, cycle) + Math.sin(cycle * 2.7) * .14 * hop * energy;
      iceRotation.set(roll, yaw, Math.sin(step * Math.PI * 2) * hop * energy * .37);
      iceQuaternion.setFromEuler(iceRotation);
      const shift = .28 * (1 - Math.exp(-jump / 3)) + .28 * (Math.exp(-jump / 3) - Math.exp(-(jump + 1) / 3)) * eased;
      const x = item.baseX + Math.cos(item.yaw) * shift;
      const z = item.baseZ - Math.sin(item.yaw) * shift;
      const ground = surfaceHeight?.(x, z) ?? 0;
      const y = ground + iceHeight(item.bounds, iceQuaternion) + .135 * hop * energy;
      if (item.flopTime < 0) {
        const progress = 1 + item.flopTime / TOSS_SECONDS;
        item.model.position.lerpVectors(item.tossStart, handPoint.set(x, y, z), progress);
        item.model.position.y += .10 * Math.sin(Math.PI * progress);
        item.model.quaternion.slerpQuaternions(item.tossRotation, iceQuaternion, progress);
      } else {
        item.model.position.set(x, y, z);
        item.model.quaternion.copy(iceQuaternion);
        if (previous < 0) sound.play('splash', .35);
      }
      if (item.tail) item.tail.rotation.y = Math.sin(step * Math.PI * 4) * hop * energy * .8;
    }
  }

  function guideFishToHand(dt, position) {
    fight.landingTime += dt;
    const { model, tail, landingFrom, landingRotation, landingTime } = fight;
    const t = Math.min(1, landingTime / LAND_SECONDS);
    const lift = THREE.MathUtils.smoothstep(t, 0, .68);
    const swing = THREE.MathUtils.smoothstep(t, .30, 1);
    if (heldFishAnchor) {
      heldFishAnchor.getWorldPosition(handPoint);
      heldFishAnchor.getWorldQuaternion(handRotation);
    } else {
      handPoint.copy(position);
      handPoint.y += .84;
      handRotation.identity();
    }
    model.position.lerpVectors(landingFrom, handPoint, swing);
    model.position.y = THREE.MathUtils.lerp(landingFrom.y, handPoint.y, lift) + .10 * Math.sin(Math.PI * t);
    model.quaternion.slerpQuaternions(landingRotation, handRotation, swing);
    if (tail) tail.rotation.y = Math.sin(t * Math.PI * 14) * (1 - t) * .7;
    if (t === 1) finishCatch();
  }

  function updateFight(dt, position) {
    if (fight.landingFrom) {
      guideFishToHand(dt, position);
      return;
    }

    const { species, model, tail } = fight;
    const surge = (0.5 - 0.5 * Math.cos(elapsed * Math.PI * 2 / species.surgePeriod)) ** 3.3;
    const stamina = 0.67 + 0.33 * Math.exp(-elapsed / (7 * species.size));
    const pull = (0.18 + surge * 0.82) * species.strength * stamina;
    const targetTension = reelHeld ? 0.54 + 0.63 * pull : 0.13 + 0.38 * pull;
    fight.tension = THREE.MathUtils.damp(fight.tension, Math.min(1.06, targetTension), 7.0, dt);

    const excess = fight.tension - DANGER_TENSION - fight.cushion;
    const overloadRate = excess > 0 ? 0.35 + excess * 6.0 : (reelHeld ? -0.035 : -1.02);
    const slackRate = fight.tension < SLACK_TENSION
      ? 0.54 + (SLACK_TENSION - fight.tension) * 3.5
      : (reelHeld ? -1.2 : -0.10);
    const lossScale = 1 + (fight.weightLossChance ?? 0) * 1.4;
    fight.overload = Math.max(0, fight.overload + overloadRate * lossScale * dt);
    fight.slack = Math.max(0, fight.slack + slackRate * (reelHeld ? lossScale : 1) * dt);
    if (fight.overload >= 0.90) {
      releaseFish('Леска оборвалась от натяжения');
      return;
    }
    if (fight.slack >= 1.82) {
      releaseFish('Леска ослабла, рыба ушла');
      return;
    }

    const liftSpeed = species.liftRate * Math.max(0.15, 1.11 - pull * 0.92);
    const dropSpeed = 0.055 + pull * 0.15;
    fight.depth = Math.min(fight.startDepth + 0.28, fight.depth + (reelHeld ? -liftSpeed : dropSpeed) * dt);
    fight.swimAngle += dt * (1.1 + pull * 2.35);
    const radius = Math.min(fight.depth * 0.61, 1.65) * (0.59 + pull * 0.62);
    model.position.copy(activeHole.position);
    model.position.x += Math.sin(fight.swimAngle) * radius;
    model.position.z += Math.cos(fight.swimAngle) * radius;
    model.position.y = -fight.depth;
    const incline = reelHeld ? THREE.MathUtils.lerp(0.10, 1.0, 1 - Math.min(1, fight.depth * 1.55)) : -0.16;
    model.rotation.set(0.15 * Math.sin(fight.swimAngle), fight.swimAngle, incline);
    if (tail) tail.rotation.y = Math.sin(elapsed * (6.6 + pull * 4.3)) * (0.22 + pull * 0.54);

    if (fight.depth <= SURFACE_DEPTH) {
      fight.depth = 0;
      fight.landingFrom = model.position.clone();
      fight.landingRotation = model.quaternion.clone();
      sound.play('splash');
    }
  }

  function updateShavings(drill) {
    const clearing = phase === 'clearing';
    const kick = clearing ? Math.sin(Math.PI * Math.min(1, elapsed / CLEAR_SECONDS)) : Math.min(1, Math.abs(drill.speed) / 9);
    shavings.visible = (phase === 'drilling' || clearing) && kick > 0.075;
    if (!shavings.visible) return;
    shavings.position.copy(activeHole.position);
    fillSnowParticles(shavingsVertices, elapsed, kick);
    shavingsShape.attributes.position.needsUpdate = true;
  }

  function followLine(rodTip) {
    const lowered = phase === 'waiting' || phase === 'bite';
    const biting = phase === 'bite';
    line.visible = lowered || phase === 'reeling';
    const nearSurface = fight && fight.depth < 0.46 && fight.landingTime < 0.52;
    const jigRipple = phase === 'waiting' && jigLift > 0.18;
    ripple.visible = (phase === 'waiting' && elapsed < 0.42) || jigRipple || (biting && elapsed < 0.6) || Boolean(nearSurface);
    if (!line.visible) return;

    castPoint.copy(activeHole.position);
    if (lowered) {
      const tremor = biting ? 0.029 : 0.002 + jigLift * 0.004;
      castPoint.x += Math.sin(elapsed * (biting ? 15 : 2)) * tremor;
      castPoint.z += Math.cos(elapsed * (biting ? 11 : 1.8)) * tremor;
      castPoint.y += 0.006;
    } else if (fight.landingFrom) {
      castPoint.set(FORMS[fight.species.id].half * 0.96, -0.011, 0);
      fight.model.localToWorld(castPoint);
    } else {
      castPoint.x += Math.sin(fight.swimAngle) * 0.072;
      castPoint.y = 0.014;
      castPoint.z += Math.cos(fight.swimAngle) * 0.072;
    }
    if (ripple.visible) {
      const pulse = nearSurface ? (fight.landingFrom ? Math.min(1, fight.landingTime / 0.52) : (elapsed * 2) % 1)
        : jigRipple ? (sessionTime * 1.8) % 1
        : Math.min(1, elapsed / (biting ? 0.60 : 0.42));
      ripple.position.copy(activeHole.position);
      ripple.position.y += 0.019;
      ripple.scale.setScalar(0.025 + pulse * (nearSurface ? 0.228 : jigRipple ? 0.095 : 0.13));
      rippleMaterial.opacity = (1 - pulse) * (nearSurface ? 0.57 : jigRipple ? 0.24 : 0.35);
    }
    const sag = lowered ? (biting ? 0.007 : Math.max(0.006, 0.028 - jigLift * 0.02)) : THREE.MathUtils.lerp(0.17, 0.004, Math.min(1, fight.tension * 1.43));
    lineMaterial.opacity = lowered ? 0.82 : 0.67 + Math.min(1, fight.tension) * 0.26;
    for (let i = 0; i < linePoints; i += 1) {
      const t = i / (linePoints - 1);
      lineVertices[i * 3] = THREE.MathUtils.lerp(rodTip.x, castPoint.x, t);
      lineVertices[i * 3 + 1] = THREE.MathUtils.lerp(rodTip.y, castPoint.y, t) - Math.sin(Math.PI * t) * sag;
      lineVertices[i * 3 + 2] = THREE.MathUtils.lerp(rodTip.z, castPoint.z, t);
    }
    lineShape.attributes.position.needsUpdate = true;
  }

  function showWaterEffects() {
    fishShadow.visible = Boolean(fight && !fight.landingFrom && fight.depth < 0.82);
    if (fishShadow.visible) {
      fishShadow.position.copy(activeHole.position);
      fishShadow.position.x += Math.sin(fight.swimAngle) * 0.058;
      fishShadow.position.y = 0.019;
      fishShadow.position.z += Math.cos(fight.swimAngle) * 0.058;
      fishShadow.rotation.z = fight.swimAngle;
      fishShadow.scale.setScalar(fight.species.size * (0.94 - fight.depth * 0.30));
      shadowMaterial.opacity = (1 - fight.depth / 0.82) * 0.72;
    }

    droplets.visible = Boolean(fight?.landingFrom && fight.landingTime < 0.36);
    if (!droplets.visible) return;
    droplets.position.copy(activeHole.position);
    const time = fight.landingTime;
    dropletsMaterial.opacity = 0.89 * (1 - time / 0.36);
    for (let i = 0; i < dropletsVertices.length / 3; i += 1) {
      const angle = i * 2.399963;
      const travel = time * (0.28 + (i % 6) * 0.17);
      dropletsVertices[i * 3] = Math.cos(angle) * travel;
      dropletsVertices[i * 3 + 1] = Math.max(0.012, time * (0.9 + (i % 5) * 0.36) - time * time * 4.8);
      dropletsVertices[i * 3 + 2] = Math.sin(angle) * travel;
    }
    dropletsShape.attributes.position.needsUpdate = true;
  }

  function update(dt, position, rodTip, surfaceHeight) {
    elapsed += dt;
    sessionTime += dt;
    nearHole = findNearby(position);
    nearIceFish = findNearbyIceFish(position);
    updateSnow(dt);
    updateTipUps(dt, position);
    updateJigging(dt);
    updateIceFish(dt, surfaceHeight);
    drillGame.update(phase === 'drilling' ? dt : 0);
    const drillState = drillGame.state;
    if (phase === 'drilling' && drillState.done) finishHole();
    if (phase === 'waiting') {
      const { tier } = jigInfo();
      const targetSeconds = tier === 'ideal' ? biteTargetIdeal : tier === 'medium' ? biteTargetMedium : biteTargetIdle;
      const feedBonus = activeHole.fedUntil > sessionTime ? 0.85 : 1;
      biteAccum += dt / Math.max(1, targetSeconds * biteTiming * feedBonus);
      if (biteAccum >= 1) {
        biteAccum = 0;
        const rodId = rig?.rod?.id ?? STARTER.rod;
        if (Math.random() < getRealBiteChance(rodId)) {
          changePhase('bite');
          sound.play('bite');
          announce('bite', 'Кивок дрогнул! Подсекай');
        } else {
          announce('notice', 'Пустой тычок · ждём поклёвку');
        }
      }
    }
    if (phase === 'bite' && elapsed >= biteWindow) {
      resetJigging();
      changePhase('seated');
      sound.play('miss');
      announce('miss', 'Рыба сорвалась');
    }
    if (phase === 'reeling') updateFight(dt, position);
    if (heldCatch) {
      const twitch = Math.sin(elapsed * 12) * Math.exp(-elapsed / 2.3);
      heldCatch.model.rotation.x = .18 * twitch;
      if (heldCatch.tail) heldCatch.tail.rotation.y = .46 * twitch;
    }
    updateShavings(drillState);
    showWaterEffects();
    followLine(rodTip);
  }

  function reset() {
    for (let i = holes.length - 1; i >= 0; i -= 1) removeHoleAt(i);
    for (const item of iceFish) scene.remove(item.model);
    iceFish.length = 0;
    if (fight) scene.remove(fight.model);
    drillGame.reset();
    catches.length = 0;
    for (let i = 0; i < BAIT.length; i += 1) baitStock[i] = BAIT[i].stock;
    sessionTime = 0;
    activeHole = null;
    nearHole = null;
    nearIceFish = null;
    fight = null;
    heldCatch = null;
    lastCatch = null;
    reelHeld = false;
    resetJigging();
    baitIndex = 0;
    usedBait = BAIT[0];
    feedRemaining = 4;
    totalMassKg = 0;
    changePhase('idle');
    for (const effect of [line, ripple, fishShadow, shavings, droplets]) effect.visible = false;
  }

  return {
    get state() {
      const drillState = drillGame.state;
      const actionHole = ['seated', 'waiting'].includes(phase) ? activeHole : nearHole;
      const tipUp = actionHole?.tipUp;
      const feedRemaining = feedStock();
      const snow = (activeHole?.snow ?? nearHole?.snow) ?? 0;
      const jig = jigInfo();
      return {
        phase,
        progress: phase === 'drilling' ? drillState.progress : phase === 'clearing' ? Math.min(1, elapsed / CLEAR_SECONDS) : 0,
        drillForce: drillState.force,
        drillAngle: drillState.angle,
        drillSpeed: drillState.speed,
        drillQuality: drillState.quality,
        snow,
        snowBlocked: snow >= SNOW_BLOCK,
        biteProgress: phase === 'bite' ? Math.max(1 - elapsed / biteWindow, 0) : 0,
        tension: fight ? Math.min(1, fight.tension) : 0,
        tensionLimits: { low: SLACK_TENSION, high: DANGER_TENSION + (fight?.cushion ?? 0) },
        reelProgress: fight ? Math.max(0, 1 - fight.depth / fight.startDepth) : 0,
        fishDepth: fight?.depth ?? 0,
        landing: Boolean(fight?.landingFrom),
        reelHeld,
        seated: Boolean(activeHole),
        isSeated: Boolean(activeHole),
        jigQuality,
        jigTier: jig.tier,
        jigLabel: jig.label,
        jigRate: jig.rate,
        jigHint,
        jigLift,
        jigNod,
        nearHole,
        activeHole,
        nearIceFish: nearIceFish ? nearIceFish.species : null,
        iceFishCount: iceFish.length,
        nearTipUp: tipUp ? { position: actionHole.position, ready: tipUp.ready, remaining: Math.max(0, tipUp.mark - sessionTime) } : null,
        tipUpCount: tipUps.size,
        tipUpLimit: Math.min(4, loadout?.getRig().tipup?.limit ?? ITEMS[STARTER.tipup].limit),
        bait: baitInfo(),
        feedRemaining,
        canFeed: Boolean(actionHole && actionHole.snow < SNOW_BLOCK
          && actionHole.fedUntil <= sessionTime + 4 && feedRemaining > 0),
        castRig: ['waiting', 'bite', 'reeling'].includes(phase) ? rig : null,
        heldFish: heldCatch?.species ?? null,
        catchCount: catches.length,
        catches: catches.slice(),
        totalMassKg,
        lastCatch,
      };
    },
    drill,
    drillTurn,
    cancelDrill,
    clearSnow,
    toggleSeat,
    cast,
    hook,
    dropCatch,
    pickUpFish,
    collectFish,
    setReeling,
    setJigging,
    setBait,
    cycleBait,
    feed,
    setWeather,
    toggleTipUp,
    hookTipUp,
    setRemoteTipUps(roster) {
      for (const hole of holes) hole.remoteTipUp = null;
      for (const player of roster) {
        for (const data of player.action?.tipUps ?? []) {
          const hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05);
          if (!hole || hole.tipUp) continue;
          hole.remoteTipUp = data;
          if (!networkSnow && Number.isFinite(data.snow)) setHoleSnow(hole, data.snow);
        }
      }
    },
    setNetworkSnow(value) { networkSnow = value; },
    applyNetworkSnow(values) {
      networkSnow = true;
      for (const data of values) {
        let hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05);
        if (!hole) { this.addRemoteHole(data); hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05); }
        if (hole && Number.isFinite(data.snow)) setHoleSnow(hole, data.snow);
      }
    },
    networkAction() {
      const fish = heldCatch?.species;
      return {
        target: activeHole && { x: activeHole.position.x, y: activeHole.position.y, z: activeHole.position.z },
        snowfall: flurry, seated: Boolean(activeHole), progress: phase === 'clearing' ? Math.min(1, elapsed / CLEAR_SECONDS) : 0,
        jigLift, jigNod, tension: fight ? Math.min(1, fight.tension) : 0, reelHeld,
        fish: fish && { id: fish.id, scale: fish.scale },
        iceFish: iceFish.slice(-240).map(item => ({ key: item.networkId, id: item.species.id, scale: Number(item.species.scale.toFixed(4)), x: Number(item.model.position.x.toFixed(3)), y: Number(item.model.position.y.toFixed(3)), z: Number(item.model.position.z.toFixed(3)), q: item.model.quaternion.toArray().map(n => Number(n.toFixed(5))) })),
        tipUps: [...tipUps].map(hole => {
          const t = hole.tipUp;
          return { x: t.model.position.x, y: t.model.position.y, z: t.model.position.z,
            yaw: t.model.rotation.y, round: t.gear.id === 'round-tipup', ready: t.ready, snow: hole.snow };
        }),
      };
    },
    getHoles() {
      return holes.map(h => ({ x: h.position.x, z: h.position.z, snow: h.snow }));
    },
    addRemoteHole(data) {
      if (holes.some(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < HOLE_SPACING)) return false;
      if (!canDrill(data.x, data.z)) return false;
      const snow = Number.isFinite(data.snow) ? data.snow : 0;
      placeHole({ position: new THREE.Vector3(data.x, 0, data.z), snow });
      return true;
    },
    clearRemoteSnow({ x, z }) {
      const hole = holes.find(h => Math.hypot(h.position.x - x, h.position.z - z) < 0.05);
      if (!hole) return false;
      if (phase === 'clearing' && hole === activeHole) clearStartSnow = 0;
      setHoleSnow(hole, 0);
      return true;
    },
    rejectRemoteHole(data) {
      const i = holes.findIndex(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < 0.05);
      if (i >= 0) removeHoleAt(i);
    },
    getNearbyHole: findNearby,
    update,
    reset,
    setMuted: sound.setMuted,
    unlockAudio: sound.unlock,
  };
}

export function createRemoteTipUps(scene) {
  const templates = [makeTipUp(), makeTipUp(true)];
  const models = new Map();
  const effects = new Map();
  const groundFish = new Map();
  return {
    update(roster, dt) {
      const visible = new Set();
      const activeEffects = new Set();
      const visibleFish = new Set();
      for (const player of roster) {
        const action = player.action;
        for (const data of action?.iceFish ?? []) {
          const key = player.id + '/' + data.key;
          visibleFish.add(key);
          let model = groundFish.get(key);
          if (!model) {
            model = createRemoteFishModel(data);
            model.position.set(data.x, data.y, data.z);
            model.quaternion.fromArray(data.q);
            scene.add(model); groundFish.set(key, model);
          }
          model.position.lerp(new THREE.Vector3(data.x, data.y, data.z), 1 - Math.exp(-18 * dt));
          model.quaternion.slerp(new THREE.Quaternion().fromArray(data.q), 1 - Math.exp(-18 * dt));
        }
        if ((player.phase === 'clearing' || player.phase === 'drilling') && action?.target) {
          activeEffects.add(player.id);
          let effect = effects.get(player.id);
          if (!effect) {
            const vertices = new Float32Array(26 * 3);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage));
            const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xf4faff, size: .047 }));
            points.frustumCulled = false;
            scene.add(points);
            effect = { points, vertices, elapsed: 0 };
            effects.set(player.id, effect);
          }
          effect.elapsed += dt;
          effect.points.position.set(action.target.x, action.target.y, action.target.z);
          const kick = player.phase === 'clearing' ? Math.sin(Math.PI * action.progress) : .6;
          effect.points.visible = kick > .075;
          fillSnowParticles(effect.vertices, effect.elapsed, kick);
          effect.points.geometry.attributes.position.needsUpdate = true;
        }
        for (const data of player.action?.tipUps ?? []) {
          const key = player.id + '/' + data.x + '/' + data.z + '/' + data.round;
          visible.add(key);
          let model = models.get(key);
          if (!model) {
            model = templates[data.round ? 1 : 0].clone(true);
            models.set(key, model);
            scene.add(model);
          }
          model.position.set(data.x, data.y, data.z);
          model.rotation.y = data.yaw;
          const arm = model.getObjectByName('arm');
          arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, data.ready ? -.08 : 1.31, 8, dt);
          model.getObjectByName('flag').rotation.y = Math.sin(performance.now() * .0062 + data.x) * (data.ready ? .36 : .12);
        }
      }
      for (const [key, model] of groundFish) {
        if (!visibleFish.has(key)) { model.removeFromParent(); groundFish.delete(key); }
      }
      for (const [id, effect] of effects) {
        if (!activeEffects.has(id)) {
          effect.points.removeFromParent();
          effect.points.geometry.dispose();
          effect.points.material.dispose();
          effects.delete(id);
        }
      }
      for (const [key, model] of models) {
        if (!visible.has(key)) { model.removeFromParent(); models.delete(key); }
      }
    },
  };
}

function fillSnowParticles(vertices, elapsed, kick) {
  for (let i = 0; i < vertices.length / 3; i += 1) {
    const cycle = elapsed * (1.5 + kick * 1.8) + i * 0.381966;
    const time = (cycle % 1) * 0.43;
    const distance = 0.06 + time * (0.54 + kick * 0.72 + (i % 7) * 0.15);
    const angle = i * 2.399963 + Math.floor(cycle) * 0.62;
    vertices[i * 3] = Math.cos(angle) * distance;
    vertices[i * 3 + 1] = 0.025 + Math.max(0, time * (0.9 + kick * 0.8 + i % 5 * 0.16) - 5.4 * time * time);
    vertices[i * 3 + 2] = Math.sin(angle) * distance;
  }
}
```[cite: 9, 10]

Сохраняй эти три файла — если при запуске вылезет какая-то мелочь в консоли или захочешь подкрутить цифры баланса (например, частоту пустых тычков или силу схода на тяжёлой рыбе), скажи, поправим[cite: 9, 10, 11].
