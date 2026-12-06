const rod = (id, name, price, style, length, flex, control, action, description) =>
  ({ id, name, price, slot: 'rod', style, length, flex, control, action, description });

export const TACKLE = [
  rod('sport', 'Salmo SPORT 23 см', 0, 'balalaika', .23, 1.0, 0, 'light', 'Компактная балалайка под лёгкие мормышки.'),
  rod('jig-light', 'Lucky John C-TECH JIG LIGHT 55 см', 390, 'telescopic', .55, .91, .018, 'light', 'Лёгкий телескоп с пробковой рукоятью. Удобен для активной игры.'),
  rod('perch', 'Salmo Elite PERCH 45 см', 1450, 'perch', .45, .82, .037, 'versatile', 'Короткий бланк для мелких блёсен и балансиров.'),
  rod('perch-s', 'Lucky John C-TECH ALL-IN-1 PERCH S 51 см', 4300, 'split', .51, .74, .057, 'versatile', 'Графит, разнесённая пробковая рукоять и крупные кольца.'),
  rod('zanderix', 'Lucky John X-TECH ZANDERIX 93 см', 15500, 'zander', .93, .63, .092, 'heavy', 'Мощный длинный бланк под тяжёлый балансир. Легче держать натяжение на крупной рыбе.'),
  { id: 'lavsan-soft', slot: 'nod', name: 'Лавсановый кивок 0,2–0,5 г', price: 0, flex: 1.15, weight: .35, color: 0xef7134, description: 'Мягкий кончик для лёгкой мормышки.' },
  { id: 'lavsan-mid', slot: 'nod', name: 'Лавсановый кивок 0,5–1 г', price: 180, flex: .85, weight: .75, color: 0xe4d053, description: 'Средняя жёсткость для мормышек потяжелее.' },
  { id: 'steel-nod', slot: 'nod', name: 'Пружинный кивок 1–3 г', price: 380, flex: .52, weight: 2, color: 0x9fb5bd, description: 'Жёсткий кончик для тяжёлых приманок.' },
  { id: 'mono-010', slot: 'line', name: 'Salmo Ice Power 0,10 мм', price: 0, limit: 0, color: 0xb5c8cc, description: 'Тонкая леска для лёгкой оснастки.' },
  { id: 'mono-014', slot: 'line', name: 'Salmo Ice Power 0,14 мм', price: 230, limit: .017, color: 0x738b93, description: 'Даёт запас прочности на более крупной рыбе.' },
  { id: 'mono-020', slot: 'line', name: 'Salmo Ice Power 0,20 мм', price: 480, limit: .034, color: 0x53848a, description: 'Крепкая леска для хищника. С лёгкой мормышкой клёв медленнее.' },
  { id: 'hook-16', slot: 'hook', name: 'Owner 50354 №16', price: 0, size: .72, description: 'Мелкий крючок для мотыля.' },
  { id: 'hook-12', slot: 'hook', name: 'Owner 50354 №12', price: 130, size: 1, description: 'Крючок под червя.' },
  { id: 'hook-8', slot: 'hook', name: 'Owner 50354 №8', price: 245, size: 1.25, description: 'Крупный крючок под живца.' },
  { id: 'leader-none', slot: 'leader', name: 'Без поводка', price: 0, description: 'Базовая оснастка.' },
  { id: 'leader-steel', slot: 'leader', name: 'Стальной поводок 7×7', price: 320, description: 'Увеличивает запас прочности при вываживании щуки.' },
  { id: 'drop', slot: 'lure', name: 'Вольфрамовая «Капля» 0,3 г', price: 0, shape: 'drop', weight: .3, profile: 'light', color: 0x99836a, preference: [1.35,.85,.80,.76], description: 'Лёгкая мормышка для окуня и леща.' },
  { id: 'uralka', slot: 'lure', name: 'Вольфрамовая «Уралка» 0,8 г', price: 240, shape: 'uralka', weight: .8, profile: 'light', color: 0x515657, preference: [1.42,1.16,.78,.95], description: 'Удлинённая мормышка для ловли глубже.' },
  { id: 'devil', slot: 'lure', name: 'Вольфрамовый «Чёртик» 1,4 г', price: 520, shape: 'devil', weight: 1.4, profile: 'light', color: 0x313a3c, preference: [1.11,1.64,.76,.95], description: 'Безмотылка с тройником, хороша по лещу.' },
  { id: 'salmo-2', slot: 'lure', name: 'Lucky John SALMO-2 42 мм', price: 820, shape: 'spoon', weight: 3, profile: 'medium', color: 0xc1c9c6, preference: [1.47,.31,1.29,1.04], description: 'Вертикальная блесна для окуня и щуки.' },
  { id: 'rapala', slot: 'lure', name: 'Rapala Jigging Rap W3', price: 1650, shape: 'balance', weight: 6, profile: 'medium', color: 0x65855f, preference: [1.32,.26,1.74,1.12], description: 'Балансир 4 см. При игре уходит в сторону.' },
  { id: 'mebaru', slot: 'lure', name: 'Lucky John MEBARU 67 мм', price: 3250, shape: 'balance', weight: 18, profile: 'heavy', color: 0x8b6952, preference: [.84,.16,2.12,1.48], description: 'Тяжёлый балансир под мощную удочку, преимущественно на хищника.' },
  { id: 'base-tipup', slot: 'tipup', name: 'Жерлица на планке', price: 0, limit: 3, description: 'До трёх жерлиц. Для установки нужен живец.' },
  { id: 'round-tipup', slot: 'tipup', name: 'Жерлица «Тонар» на подставке', price: 1080, limit: 4, description: 'Четыре жерлицы и более заметный флажок.' },
  { id: 'bloodworm', slot: 'supply', name: 'Мотыль', price: 75, quantity: 8, color: 0xa83a38, description: '8 порций. Крючок №16 хорошо подходит.' },
  { id: 'worm', slot: 'supply', name: 'Червь', price: 85, quantity: 6, color: 0x925e52, description: '6 порций. Удобен крючок №12.' },
  { id: 'minnow', slot: 'supply', name: 'Живец', price: 145, quantity: 4, color: 0x98aa9d, description: '4 рыбки. Для жерлицы или ловли на крючок.' },
  { id: 'feed', slot: 'supply', name: 'Зимняя прикормка', price: 115, quantity: 5, color: 0x8e7352, description: '5 порций. На время ускоряет клёв в лунке.' },
];

export const ITEMS = Object.fromEntries(TACKLE.map(item => [item.id, item]));
export const SLOT_NAMES = {
  rod: 'Удочки', lure: 'Мормышки, блёсны и балансиры', nod: 'Кивки', hook: 'Крючки',
  line: 'Леска', leader: 'Поводки', tipup: 'Жерлицы', supply: 'Наживка и прикормка',
};
export const STARTER = Object.fromEntries(TACKLE.filter(item => !item.price).map(item => [item.slot, item.id]));
export const SUPPLIES = { bloodworm: 14, worm: 9, minnow: 6, feed: 4 };
const FISH_PRICE = { perch: 180, bream: 150, pike: 230, burbot: 280 };

export function fishPrice(fish) {
  const rate = FISH_PRICE[fish.id] || 150;
  return Math.max(1, Math.round(fish.massKg * rate));
}

export function tackleTiming(rig, bait) {
  if (!rig) return 1;
  if (bait !== 'jig') {
    const target = { bloodworm: 'hook-16', worm: 'hook-12', minnow: 'hook-8' }[bait];
    return rig.hook.id === target ? .95 : 1;
  }
  const { rod, lure, nod, line } = rig;
  const suitable = rod.action === lure.profile ||
    (rod.action === 'versatile' && lure.profile !== 'heavy') ||
    (rod.action === 'heavy' && lure.profile === 'medium');
  const nodFits = lure.profile === 'light' && Math.abs(nod.weight - lure.weight) <= .63;
  return (suitable ? .89 : 1.2) * (nodFits ? .91 : 1) * (line.limit > .03 && lure.weight < 1 ? 1.14 : 1);
}
