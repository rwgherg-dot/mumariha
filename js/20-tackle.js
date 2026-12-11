export const ALL_RODS = [
  // --- УНИВЕРСАЛЬНЫЕ ---
  { id: 'U1', cat: 'universal', name: 'Новичок', price: 0, tier: 1, line: 3.0, comfort: 1.0, sens: 4, hookWindow: 1.2, biteBonus: 0.0, desc: 'Базовый баланс для первых шагов.' },
  { id: 'U2', cat: 'universal', name: 'Стандарт', price: 3500, tier: 2, line: 5.0, comfort: 2.0, sens: 5, hookWindow: 1.3, biteBonus: 0.05, desc: 'Надежная удочка без перекосов.' },
  { id: 'U3', cat: 'universal', name: 'Профи', price: 9000, tier: 3, line: 7.0, comfort: 3.5, sens: 6, hookWindow: 1.4, biteBonus: 0.10, desc: 'Отличный выбор для любого места.' },
  { id: 'U4', cat: 'universal', name: 'Мастер', price: 25000, tier: 4, line: 9.0, comfort: 5.0, sens: 7, hookWindow: 1.5, biteBonus: 0.15, desc: 'Высококлассный карбон.' },
  { id: 'U5', cat: 'universal', name: 'Легенда', price: 60000, tier: 5, line: 12.0, comfort: 7.0, sens: 8, hookWindow: 1.6, biteBonus: 0.20, desc: 'Снасть, не знающая промаха.' },
  // --- ХИЩНЫЕ ---
  { id: 'P1', cat: 'predator', name: 'Щучка', price: 1200, tier: 1, line: 5.0, comfort: 2.0, sens: 3, hookWindow: 1.0, biteBonus: 0.0, desc: 'Жесткая палка для зубастых.' },
  { id: 'P2', cat: 'predator', name: 'Хищник', price: 4000, tier: 2, line: 8.0, comfort: 3.5, sens: 4, hookWindow: 1.0, biteBonus: 0.05, desc: 'Создана для вываживания из-под льда.' },
  { id: 'P3', cat: 'predator', name: 'Трофейщик', price: 11000, tier: 3, line: 12.0, comfort: 5.5, sens: 5, hookWindow: 1.1, biteBonus: 0.10, desc: 'Мощный хлыст, крупная катушка.' },
  { id: 'P4', cat: 'predator', name: 'Крокодил', price: 28000, tier: 4, line: 18.0, comfort: 8.0, sens: 5, hookWindow: 1.2, biteBonus: 0.15, desc: 'Вытащит даже бревно.' },
  { id: 'P5', cat: 'predator', name: 'Убийца', price: 65000, tier: 5, line: 25.0, comfort: 12.0, sens: 7, hookWindow: 1.4, biteBonus: 0.20, desc: 'Предел прочности.' },
  // --- МОРМЫШЕЧНЫЕ ---
  { id: 'M1', cat: 'peaceful', name: 'Окунек', price: 1000, tier: 1, line: 1.5, comfort: 0.5, sens: 7, hookWindow: 1.5, biteBonus: 0.08, desc: 'Тонкий хлыстик.' },
  { id: 'M2', cat: 'peaceful', name: 'Лещик', price: 3800, tier: 2, line: 2.0, comfort: 1.0, sens: 8, hookWindow: 1.6, biteBonus: 0.12, desc: 'Ощутит осторожное касание.' },
  { id: 'M3', cat: 'peaceful', name: 'Спортсмен', price: 10000, tier: 3, line: 2.5, comfort: 1.5, sens: 9, hookWindow: 1.7, biteBonus: 0.16, desc: 'Для ловли на скорость.' },
  { id: 'M4', cat: 'peaceful', name: 'Ювелир', price: 26000, tier: 4, line: 3.0, comfort: 2.0, sens: 10, hookWindow: 1.8, biteBonus: 0.20, desc: 'Невесомая снасть.' },
  { id: 'M5', cat: 'peaceful', name: 'Бог Мормышки', price: 62000, tier: 5, line: 4.0, comfort: 3.0, sens: 12, hookWindow: 2.0, biteBonus: 0.25, desc: 'Легендарная снасть.' },
  // --- СПЕЦИАЛИЗИРОВАННЫЕ ---
  { id: 'S1', cat: 'special', name: 'Ночная', price: 1500, tier: 1, line: 4.0, comfort: 2.0, sens: 5, hookWindow: 1.3, biteBonus: 0.05, desc: 'Бонус ночью.' },
  { id: 'S2', cat: 'special', name: 'Глубинная', price: 4500, tier: 2, line: 6.0, comfort: 3.0, sens: 6, hookWindow: 1.4, biteBonus: 0.10, desc: 'Быстрое погружение.' },
  { id: 'S3', cat: 'special', name: 'Телескоп', price: 12000, tier: 3, line: 5.0, comfort: 2.5, sens: 7, hookWindow: 1.5, biteBonus: 0.12, desc: 'Компактная.' },
  { id: 'S4', cat: 'special', name: 'Экстрактор', price: 30000, tier: 4, line: 10.0, comfort: 6.0, sens: 6, hookWindow: 1.5, biteBonus: 0.15, desc: 'Для злых поклевок.' },
  { id: 'S5', cat: 'special', name: 'Универсальный Солдат', price: 70000, tier: 5, line: 15.0, comfort: 9.0, sens: 9, hookWindow: 1.8, biteBonus: 0.22, desc: 'Лучшие черты всех классов.' },
];

function physicsFor(cat, tier) {
  const t = Math.max(1, Math.min(5, tier ?? 1));
  const styleByCat = {
    universal: ['telescopic', 'split', 'rod8', 'rod7', 'rod12'],
    predator:  ['zander', 'rod11', 'zander', 'rod11', 'rod12'],
    peaceful:  ['perch', 'rod6', 'rod6', 'rod10', 'rod6'],
    special:   ['rod9', 'rod10', 'telescopic', 'rod11', 'rod12'],
  };
  const actionByCat = { universal: 'versatile', predator: 'heavy', peaceful: 'light', special: 'versatile' };
  const list = styleByCat[cat] || styleByCat.universal;
  return {
    style: list[t - 1] || 'telescopic',
    length: 0.32 + t * 0.11,
    flex: 1.02 - t * 0.08,
    control: 0.02 + t * 0.02,
    action: actionByCat[cat] || 'versatile',
  };
}

const ROD_PHYSICS = {
  U1: { style: 'telescopic', length: 0.43, flex: 0.94, control: 0.022, action: 'versatile' },
  U2: { style: 'split',      length: 0.54, flex: 0.86, control: 0.042, action: 'versatile' },
  U3: { style: 'rod8',       length: 0.65, flex: 0.78, control: 0.062, action: 'versatile' },
  U4: { style: 'rod7',       length: 0.76, flex: 0.70, control: 0.082, action: 'versatile' },
  U5: { style: 'rod12',      length: 0.87, flex: 0.62, control: 0.102, action: 'versatile' },
  P1: { style: 'zander',     length: 0.43, flex: 0.94, control: 0.022, action: 'heavy' },
  P2: { style: 'rod11',      length: 0.54, flex: 0.86, control: 0.042, action: 'heavy' },
  P3: { style: 'zander',     length: 0.65, flex: 0.78, control: 0.062, action: 'heavy' },
  P4: { style: 'rod11',      length: 0.76, flex: 0.70, control: 0.082, action: 'heavy' },
  P5: { style: 'rod12',      length: 0.87, flex: 0.62, control: 0.102, action: 'heavy' },
  M1: { style: 'perch',      length: 0.43, flex: 0.94, control: 0.022, action: 'light' },
  M2: { style: 'rod6',       length: 0.54, flex: 0.86, control: 0.042, action: 'light' },
  M3: { style: 'rod6',       length: 0.65, flex: 0.78, control: 0.062, action: 'light' },
  M4: { style: 'rod10',      length: 0.76, flex: 0.70, control: 0.082, action: 'light' },
  M5: { style: 'rod6',       length: 0.87, flex: 0.62, control: 0.102, action: 'light' },
  S1: { style: 'rod9',       length: 0.43, flex: 0.94, control: 0.022, action: 'versatile' },
  S2: { style: 'rod10',      length: 0.54, flex: 0.86, control: 0.042, action: 'versatile' },
  S3: { style: 'telescopic', length: 0.65, flex: 0.78, control: 0.062, action: 'versatile' },
  S4: { style: 'rod11',      length: 0.76, flex: 0.70, control: 0.082, action: 'versatile' },
  S5: { style: 'rod12',      length: 0.87, flex: 0.62, control: 0.102, action: 'versatile' },
};

const ROD_ITEMS = ALL_RODS.map(item => {
  const phys = ROD_PHYSICS[item.id] || ROD_PHYSICS.U1;
  return {
    ...item,
    slot: 'rod',
    sensitivity: item.sens,
    description: item.desc,
    ...phys,
  };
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
