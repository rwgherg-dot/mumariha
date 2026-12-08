const rod = (id, name, price, style, length, flex, control, action, description) =>
  ({ id, name, price, slot: 'rod', style, length, flex, control, action, description });

export const TACKLE = [
  rod('sport', 'Salmo SPORT 23 см', 0, 'balalaika', .23, 1.0, 0, 'light', 'Компактная балалайка. С лёгкой мормышкой клюёт быстрее, тяжёлый балансир замедляет клёв.'),
  rod('jig-light', 'Lucky John C-TECH JIG LIGHT 55 см', 390, 'telescopic', .55, .91, .018, 'light', 'Лёгкий телескоп под мормышку. Чуть больше времени на подсечку и запаса по натяжению, чем у стартовой удочки.'),
  rod('perch', 'Salmo Elite PERCH 45 см', 1450, 'perch', .45, .82, .037, 'versatile', 'Короткий бланк. Быстрее клёв с небольшими блёснами и балансирами, больше времени на подсечку.'),
  rod('perch-s', 'Lucky John C-TECH ALL-IN-1 PERCH S 51 см', 4300, 'split', .51, .74, .057, 'versatile', 'Под небольшие блёсны и балансиры. Больше запаса по натяжению и времени на подсечку, чем у Elite PERCH.'),
  rod('zanderix', 'Lucky John X-TECH ZANDERIX 93 см', 15500, 'zander', .93, .63, .092, 'heavy', 'Тяжёлый балансир играет лучше, лёгкая мормышка даёт более медленный клёв. Самый большой запас по натяжению среди удочек.'),
  rod('rod-6', 'Salmo ICE PRO 32 см', 650, 'rod6', .32, .88, .024, 'light', 'Лёгкая зимняя удочка для активной игры мормышкой на глубине.'),
  rod('rod-7', 'Lucky John FINESSE 42 см', 1100, 'rod7', .42, .84, .032, 'light', 'Чувствительный бланк под окуня и бель с плавной отработкой рывков.'),
  rod('rod-8', 'Narval FROST 52 см', 2100, 'rod8', .52, .78, .045, 'versatile', 'Универсальная модель под блёсны и лёгкие балансиры.'),
  rod('rod-9', 'Team Dubna ICE 60 см', 3600, 'rod9', .60, .72, .058, 'versatile', 'Сбалансированная удочка с хорошим контролем при подсечке и вываживании.'),
  rod('rod-10', 'Zetrix GRETTA 68 см', 5800, 'rod10', .68, .68, .070, 'heavy', 'Мощный хлыст под средние и тяжёлые приманки на течении.'),
  rod('rod-11', 'Hearty Rise ICE 78 см', 9200, 'rod11', .78, .65, .081, 'heavy', 'Жёсткий бланк для уверенной просечки хищника и работы с крупными балансирами.'),
  rod('rod-12', 'Mumarikha PRO X 96 см', 19500, 'rod12', .96, .60, .105, 'heavy', 'Топовая мощная удочка для трофейного хищника и максимального контроля.'),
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
