export const ALL_RODS = [
  // --- УНИВЕРСАЛЬНЫЕ (Баланс) ---
  { id: 'U1', cat: 'universal', name: 'Новичок', price: 0, tier: 1, maxLine: 3.0, comfort: 1.0, sens: 4, hookWindow: 1.2, biteBonus: 0.0, desc: 'Бесплатная база. Выдержит леску до 3 кг. Комфортно тащит рыбу до 1 кг (окуня, мелкого леща).' },
  { id: 'U2', cat: 'universal', name: 'Стандарт', price: 3500, tier: 2, maxLine: 5.0, comfort: 2.0, sens: 5, hookWindow: 1.3, biteBonus: 0.05, desc: 'Тест до 5 кг. Позволяет ставить более толстую леску и уверенно вываживать щуку до 2 кг. Хорошая чувствительность.' },
  { id: 'U3', cat: 'universal', name: 'Профи', price: 9000, tier: 3, maxLine: 7.0, comfort: 3.5, sens: 6, hookWindow: 1.4, biteBonus: 0.10, desc: 'Тест до 7 кг. Справляется с рыбой до 3.5 кг. Клёв быстрее на 10% благодаря правильному балансу снасти.' },
  { id: 'U4', cat: 'universal', name: 'Мастер', price: 25000, tier: 4, maxLine: 9.0, comfort: 5.0, sens: 7, hookWindow: 1.5, biteBonus: 0.15, desc: 'Карбон с тестом до 9 кг. Вытащит трофейного налима или щуку на 5 кг. Отличное окно подсечки — 1.5 сек.' },
  { id: 'U5', cat: 'universal', name: 'Легенда', price: 60000, tier: 5, maxLine: 12.0, comfort: 7.0, sens: 8, hookWindow: 1.6, biteBonus: 0.20, desc: 'Топовый универсал. Тест до 12 кг, комфорт 7 кг. Снасть прощает ошибки на вываживании и дает +20% к скорости клёва.' },

  // --- ХИЩНЫЕ (Мощные, для щуки и налима) ---
  { id: 'P1', cat: 'predator', name: 'Щучка', price: 1200, tier: 1, maxLine: 5.0, comfort: 2.0, sens: 3, hookWindow: 1.0, biteBonus: 0.0, desc: 'Тест до 5 кг. Держит щуку на 2 кг, но низкая чувствительность (3/10) и окно 1.0 сек — легко проспать поклевку.' },
  { id: 'P2', cat: 'predator', name: 'Хищник', price: 4000, tier: 2, maxLine: 8.0, comfort: 3.5, sens: 4, hookWindow: 1.0, biteBonus: 0.05, desc: 'Тест до 8 кг. Создана для жесткой борьбы со щукой. Мирную рыбу (леща) на нее ловить сложнее из-за грубости снасти.' },
  { id: 'P3', cat: 'predator', name: 'Трофейщик', price: 11000, tier: 3, maxLine: 12.0, comfort: 5.5, sens: 5, hookWindow: 1.1, biteBonus: 0.10, desc: 'Тест до 12 кг. Мощный хлыст и катушка. Выдержит щуку до 5.5 кг. Бонус к клёву хищника +10%.' },
  { id: 'P4', cat: 'predator', name: 'Крокодил', price: 28000, tier: 4, maxLine: 18.0, comfort: 8.0, sens: 5, hookWindow: 1.2, biteBonus: 0.15, desc: 'Тест до 18 кг. Убийца трофеев. Не оставляет шансов даже 8-килограммовой щуке. Но для окуня она слишком грубая.' },
  { id: 'P5', cat: 'predator', name: 'Убийца', price: 65000, tier: 5, maxLine: 25.0, comfort: 12.0, sens: 7, hookWindow: 1.4, biteBonus: 0.20, desc: 'Предел прочности. Тест до 25 кг. Вытащит из лунки что угодно, включая 12-килограммового налима.' },

  // --- МОРМЫШЕЧНЫЕ (Тонкие, для окуня и леща) ---
  { id: 'M1', cat: 'peaceful', name: 'Окунек', price: 1000, tier: 1, maxLine: 1.5, comfort: 0.5, sens: 7, hookWindow: 1.5, biteBonus: 0.08, desc: 'Тонкий хлыстик (тест до 1.5 кг). Отлично передает поклевки окуня (чувствительность 7/10), дает 1.5 сек на подсечку. Щука порвет.' },
  { id: 'M2', cat: 'peaceful', name: 'Лещик', price: 3800, tier: 2, maxLine: 2.0, comfort: 1.0, sens: 8, hookWindow: 1.6, biteBonus: 0.12, desc: 'Снасть для мирной рыбы. Тест до 2 кг, комфорт 1 кг. Ощутит даже осторожное касание леща. Бонус к клёву +12%.' },
  { id: 'M3', cat: 'peaceful', name: 'Спортсмен', price: 10000, tier: 3, maxLine: 2.5, comfort: 1.5, sens: 9, hookWindow: 1.7, biteBonus: 0.16, desc: 'Для ловли на скорость. Тест до 2.5 кг. Высочайшая чувствительность (9/10) и окно подсечки 1.7 сек.' },
  { id: 'M4', cat: 'peaceful', name: 'Ювелир', price: 26000, tier: 4, maxLine: 3.0, comfort: 2.0, sens: 10, hookWindow: 1.8, biteBonus: 0.20, desc: 'Невесомая снасть. Тест до 3 кг. Чувствительность 10/10. Вы почувствуете, как рыба дышит на приманку.' },
  { id: 'M5', cat: 'peaceful', name: 'Бог Мормышки', price: 62000, tier: 5, maxLine: 4.0, comfort: 3.0, sens: 12, hookWindow: 2.0, biteBonus: 0.25, desc: 'Легендарная снасть. Тест до 4 кг. Сенсорика 12/10. Клёв быстрее на 25%, а на подсечку дается целых 2 секунды.' },

  // --- СПЕЦИАЛИЗИРОВАННЫЕ (Уникальные) ---
  { id: 'S1', cat: 'special', name: 'Ночная', price: 1500, tier: 1, maxLine: 4.0, comfort: 2.0, sens: 5, hookWindow: 1.3, biteBonus: 0.05, desc: 'Тест до 4 кг. Средняя снасть. Имеет бонус к клёву ночью (налим клюёт только ночью).' },
  { id: 'S2', cat: 'special', name: 'Глубинная', price: 4500, tier: 2, maxLine: 6.0, comfort: 3.0, sens: 6, hookWindow: 1.4, biteBonus: 0.10, desc: 'Крепкий середняк. Тест до 6 кг, комфорт 3 кг. Хорошая чувствительность (6/10) и бонус к клёву +10%. Универсальна.' },
  { id: 'S3', cat: 'special', name: 'Телескоп', price: 12000, tier: 3, maxLine: 5.0, comfort: 2.5, sens: 7, hookWindow: 1.5, biteBonus: 0.12, desc: 'Сбалансированная удочка. Тест до 5 кг, комфорт 2.5 кг. Высокая чувствительность (7/10) и отличное окно подсечки.' },
  { id: 'S4', cat: 'special', name: 'Экстрактор', price: 30000, tier: 4, maxLine: 10.0, comfort: 6.0, sens: 6, hookWindow: 1.5, biteBonus: 0.15, desc: 'Специальный хлыст для злых поклевок. Тест до 10 кг. Позволяет быстро вытащить крупную рыбу из лунки без лишних церемоний.' },
  { id: 'S5', cat: 'special', name: 'Универсальный Солдат', price: 70000, tier: 5, maxLine: 15.0, comfort: 9.0, sens: 9, hookWindow: 1.8, biteBonus: 0.22, desc: 'Вобрала в себя лучшие черты. Тест до 15 кг. Чувствительность 9/10, окно подсечки 1.8 сек и бонус к клёву +22%.' }
];

// Rod descriptions concern the rod itself; line specifications belong to the line shelf.
const rodPurpose = {
  universal: 'Универсальная зимняя удочка для смешанной ловли.',
  predator: 'Мощная зимняя удочка для щуки и налима.',
  peaceful: 'Чувствительная мормышечная удочка для окуня и леща.',
  special: 'Зимняя удочка для точной проводки на глубине.',
};
for (const rod of ALL_RODS) {
  rod.sens = Math.min(10, rod.sens);
  rod.desc = rodPurpose[rod.cat];
}
for (const [cat, prefix, names] of [
  ['universal', 'UX', ['Походная', 'Озёрная', 'Север']],
  ['predator', 'PX', ['Судачья', 'Таймыр', 'Арктика']],
  ['peaceful', 'MX', ['Балалайка', 'Плотвичка', 'Тихий клёв']],
  ['special', 'SX', ['Коротыш', 'Глубокий залив', 'Полярная']],
]) {
  names.forEach((name, i) => {
    const base = ALL_RODS.find(r => r.cat === cat && r.tier === i + 2);
    ALL_RODS.push({ ...base, id: prefix + (i + 1), name, price: Math.round(base.price * 1.18),
      sens: Math.min(10, base.sens + 1), comfort: base.comfort * .94,
      desc: rodPurpose[cat] + ' Более чувствительный хлыст; немного меньше запас при вываживании.' });
  });
}
const ROD_ITEMS = ALL_RODS.map(item => {
  const t = item.tier;
  const styles = {
    universal: ['telescopic', 'split', 'rod8', 'rod7', 'rod12'],
    predator: ['zander', 'rod11', 'zander', 'rod11', 'rod12'],
    peaceful: ['perch', 'rod6', 'rod6', 'rod10', 'rod6'],
    special: ['rod9', 'rod10', 'telescopic', 'rod11', 'rod12'],
  };
  return { ...item, slot: 'rod', line: item.maxLine, sensitivity: item.sens,
    description: item.desc, style: styles[item.cat][t - 1],
    length: .32 + t * .11, flex: 1.02 - t * .08, control: .002 + t * .02,
    action: item.cat === 'predator' ? 'heavy' : item.cat === 'peaceful' ? 'light' : 'versatile' };
});

// Функция миграции старых сохранений (чтобы игра не вылетала)
export function migrateSave(saveData) {
  if (!saveData) return saveData;
  const oldToNew = {
    R0: 'U1', R1: 'P1', R2: 'M1', R3: 'U2', R4: 'P2', R5: 'M2', 
    R6: 'P3', R7: 'U3', R8: 'S1', R9: 'P4', R10: 'M3', R11: 'U4'
  };
  if (saveData.owned) {
    saveData.owned = saveData.owned.map(id => oldToNew[id] || id);
  }
  if (saveData.equipped) {
    for (const slot in saveData.equipped) {
      if (oldToNew[saveData.equipped[slot]]) {
        saveData.equipped[slot] = oldToNew[saveData.equipped[slot]];
      }
    }
  }
  return saveData;
}

export const TACKLE = [
  {id:'camp-torch',slot:'light',name:'Ручной фонарь',price:280,description:'Узкий луч до 32 м. Светит по направлению взгляда.'},
  {id:'camp-lantern',slot:'light',name:'Лампа «Тёплый круг»',price:560,description:'Мягкий янтарный свет во все стороны. Радиус до 5 м.'},
  {id:'camp-flood',slot:'light',name:'Прожектор на треноге',price:1200,description:'Широкий свет до 14 м для нескольких лунок.'},
  ...ROD_ITEMS,
  { id: 'lavsan-soft', slot: 'nod', name: 'Лавсановый кивок 0,2–0,5 г', price: 0, flex: 1.15, range: [.2, .5], color: 0xef7134, description: 'С лёгкой мормышкой 0,2–0,5 г поклёвка приходит быстрее.' },
  { id: 'lavsan-mid', slot: 'nod', name: 'Лавсановый кивок 0,5–1 г', price: 180, flex: .85, range: [.5, 1], color: 0xe4d053, description: 'С мормышкой 0,5–1 г поклёвка приходит быстрее.' },
  { id: 'steel-nod', slot: 'nod', name: 'Пружинный кивок 1–3 г', price: 380, flex: .52, range: [1, 3], color: 0x9fb5bd, description: 'Ускоряет клёв с приманками 1–3 г.' },
  { id: 'mono-010', slot: 'line', name: 'Salmo Ice Power 0,10 мм', price: 0, limit: 0, color: 0xb5c8cc, description: 'Лёгкая приманка сохраняет подвижность.' },
  { id: 'mono-014', slot: 'line', name: 'Salmo Ice Power 0,14 мм', price: 230, limit: .017, color: 0x738b93, description: 'Даёт запас прочности на крупной рыбе.' },
  { id: 'mono-020', slot: 'line', name: 'Salmo Ice Power 0,20 мм', price: 480, limit: .034, color: 0x53848a, description: 'Лучше держит рывки крупной рыбы.' },
  { id: 'hook-16', slot: 'hook', name: 'Owner 50354 №16', price: 0, size: .72, description: 'Мелкий крючок для мотыля.' },
  { id: 'hook-12', slot: 'hook', name: 'Owner 50354 №12', price: 130, size: 1, description: 'Средний крючок для червя.' },
  { id: 'hook-8', slot: 'hook', name: 'Owner 50354 №8', price: 245, size: 1.25, description: 'Крупный крючок для живца.' },
  { id: 'leader-none', slot: 'leader', name: 'Без поводка', price: 0, description: 'Лёгкая оснастка для мормышки.' },
  { id: 'leader-steel', slot: 'leader', name: 'Стальной поводок 7×7', price: 320, description: 'Даёт запас натяжения при вываживании щуки.' },
  { id: 'drop', slot: 'lure', name: 'Вольфрамовая «Капля» 0,3 г', price: 0, shape: 'drop', weight: .3, profile: 'light', color: 0x99836a, preference: { perch: 2.45, bream: 0.9, pike: 0.2, burbot: 0.38 }, description: 'Лёгкая мормышка для окуня.' },
  { id: 'uralka', slot: 'lure', name: 'Вольфрамовая «Уралка» 0,8 г', price: 240, shape: 'uralka', weight: .8, profile: 'light', color: 0x515657, preference: { perch: 1.45, bream: 1.8, pike: 0.25, burbot: 0.62 }, description: 'Удлинённая мормышка на окуня и леща.' },
  { id: 'devil', slot: 'lure', name: 'Вольфрамовый «Чёртик» 1,4 г', price: 520, shape: 'devil', weight: 1.4, profile: 'light', color: 0x313a3c, preference: { perch: 0.63, bream: 2.95, pike: 0.17, burbot: 0.31 }, description: 'Безмотылка с тройником на леща.' },
  { id: 'salmo-2', slot: 'lure', name: 'Lucky John SALMO-2 42 мм', price: 820, shape: 'spoon', weight: 3, profile: 'medium', color: 0xc1c9c6, preference: { perch: 2.1, bream: 0.33, pike: 1.72, burbot: 0.67 }, description: 'Вертикальная блесна для окуня и щуки.' },
  { id: 'rapala', slot: 'lure', name: 'Rapala Jigging Rap W3', price: 1650, shape: 'balance', weight: 6, profile: 'medium', color: 0x65855f, preference: { perch: 1.03, bream: 0.2, pike: 3.2, burbot: 0.89 }, description: 'Балансир на щуку и окуня.' },
  { id: 'mebaru', slot: 'lure', name: 'Lucky John MEBARU 67 мм', price: 3250, shape: 'balance', weight: 18, profile: 'heavy', color: 0x8b6952, preference: { perch: 0.48, bream: 0.07, pike: 4.1, burbot: 2.3 }, description: 'Тяжёлый балансир под мощную удочку.' },
  { id: 'base-tipup', slot: 'tipup', name: 'Жерлица на планке', price: 0, limit: 3, responseTime: 120, description: 'До трёх жерлиц.' },
  { id: 'round-tipup', slot: 'tipup', name: 'Жерлица «Тонар» на подставке', price: 1080, limit: 4, responseTime: 120, description: 'До четырёх жерлиц.' },
  { id: 'bloodworm', slot: 'supply', hook: 'hook-16', preference: { perch: 1.04, bream: 3.1, pike: 0.13, burbot: 0.55 }, name: 'Мотыль', price: 75, quantity: 8, color: 0xa83a38, description: '8 порций. Чаще клюёт лещ.' },
  { id: 'worm', slot: 'supply', hook: 'hook-12', preference: { perch: 0.65, bream: 1.24, pike: 0.36, burbot: 4.15 }, name: 'Червь', price: 85, quantity: 6, color: 0x925e52, description: '6 порций. Подходит для налима.' },
  { id: 'minnow', slot: 'supply', hook: 'hook-8', preference: { perch: 0.4, bream: 0.08, pike: 4, burbot: 1.76 }, name: 'Живец', price: 145, quantity: 4, color: 0x98aa9d, description: '4 рыбки. Чаще клюёт щука.' },
  { id: 'feed', slot: 'supply', name: 'Зимняя прикормка', price: 115, quantity: 5, color: 0x8e7352, description: '5 порций. Ускоряет клёв в лунке на 32 секунды.' },
];


const variants = [
  ['lavsan-soft', 'nod-lavsan-015', 'Лавсановый кивок 0,1–0,3 г', 140, { range: [.1, .3], flex: 1.3 }],
  ['lavsan-soft', 'nod-lavsan-04', 'Лавсановый кивок 0,3–0,6 г', 220, { range: [.3, .6], flex: 1.05 }],
  ['lavsan-mid', 'nod-lavsan-08', 'Лавсановый кивок 0,6–1,2 г', 300, { range: [.6, 1.2], flex: .78 }],
  ['steel-nod', 'nod-steel-2', 'Стальной кивок 1–2 г', 420, { range: [1, 2], flex: .6 }],
  ['steel-nod', 'nod-steel-4', 'Стальной кивок 2–4 г', 560, { range: [2, 4], flex: .43 }],
  ['steel-nod', 'nod-steel-6', 'Стальной кивок 3–6 г', 720, { range: [3, 6], flex: .32 }],
  ['mono-010', 'mono-008', 'Зимняя мононить 0,08 мм', 160, { limit: 0, diameter: .08 }],
  ['mono-010', 'mono-012', 'Зимняя мононить 0,12 мм', 190, { limit: .008, diameter: .12 }],
  ['mono-014', 'mono-016', 'Зимняя мононить 0,16 мм', 300, { limit: .023, diameter: .16 }],
  ['mono-020', 'mono-018', 'Зимняя мононить 0,18 мм', 380, { limit: .029, diameter: .18 }],
  ['mono-020', 'mono-022', 'Зимняя мононить 0,22 мм', 590, { limit: .04, diameter: .22 }],
  ['mono-020', 'mono-025', 'Зимняя мононить 0,25 мм', 760, { limit: .048, diameter: .25 }],
  ['mono-020', 'mono-028', 'Зимняя мононить 0,28 мм', 980, { limit: .055, diameter: .28 }],
  ['hook-16', 'hook-18', 'Крючок №18, тонкий', 90, { size: .62 }],
  ['hook-16', 'hook-14', 'Крючок №14, тонкий', 115, { size: .84 }],
  ['hook-12', 'hook-10', 'Крючок №10, усиленный', 180, { size: 1.12 }],
  ['hook-8', 'hook-6', 'Крючок №6, усиленный', 320, { size: 1.4 }],
  ['leader-steel', 'leader-steel-15', 'Стальной поводок 15 см', 250, { protection: .025 }],
  ['leader-steel', 'leader-steel-25', 'Стальной поводок 25 см', 410, { protection: .04 }],
  ['leader-steel', 'leader-titanium', 'Титановый поводок 20 см', 920, { protection: .045 }],
  ['leader-none', 'leader-fluoro', 'Флюорокарбоновый поводок 20 см', 480, { protection: .012 }],
  ['drop', 'drop-silver', 'Капля серебро 0,2 г', 150, { weight: .2, color: 0xc3cbd1 }],
  ['drop', 'drop-copper', 'Капля медь 0,5 г', 210, { weight: .5, color: 0xb87948 }],
  ['uralka', 'uralka-black', 'Уралка чёрная 0,6 г', 260, { weight: .6, color: 0x20252b }],
  ['uralka', 'uralka-gold', 'Уралка золото 1,2 г', 360, { weight: 1.2, color: 0xc5a24b }],
  ['devil', 'devil-mini', 'Чёртик мини 0,8 г', 390, { weight: .8 }],
  ['devil', 'devil-heavy', 'Чёртик глубинный 2 г', 640, { weight: 2 }],
  ['salmo-2', 'spoon-silver', 'Блесна серебристая 4 г', 940, { weight: 4, color: 0xd2d8de }],
  ['salmo-2', 'spoon-copper', 'Блесна медная 5 г', 1100, { weight: 5, color: 0xa96841 }],
  ['salmo-2', 'spoon-heavy', 'Блесна глубинная 9 г', 1500, { weight: 9, profile: 'heavy' }],
  ['rapala', 'balance-perch', 'Балансир окуневый 5 г', 1400, { weight: 5, color: 0x8caa54 }],
  ['rapala', 'balance-blue', 'Балансир синий 8 г', 1900, { weight: 8, color: 0x497eac }],
  ['mebaru', 'balance-heavy', 'Балансир глубинный 14 г', 2700, { weight: 14 }],
  ['base-tipup', 'tipup-fold', 'Жерлица складная', 650, { limit: 3, round: false }],
  ['round-tipup', 'tipup-insulated', 'Жерлица с утеплённым диском', 1650, { limit: 4, round: true }],
  ['round-tipup', 'tipup-bright', 'Жерлица с высоким флажком', 2100, { limit: 4, round: true }],
];
for (const [baseId, id, name, price, properties] of variants) {
  const base = TACKLE.find(item => item.id === baseId);
  TACKLE.push({ ...base, ...properties, id, name, price });
}
for (const item of TACKLE) {
  if (item.slot === 'rod') item.category = item.cat;
  if (item.slot === 'nod') {
    item.category = item.id.includes('steel') ? 'steel' : 'lavsan';
    item.description = 'Рабочий вес приманки: ' + item.range.join('–') + ' г. Совпадение веса улучшает регистрацию поклёвки.';
  }
  if (item.slot === 'line') {
    item.category = item.limit < .025 ? 'fine' : 'strong';
    item.description = 'Мононить для зимней ловли. ' + (item.limit < .025
      ? 'Меньше сопротивление лёгкой приманке, небольшой запас при рывках.'
      : 'Больше запас при рывках; лёгкая приманка играет менее свободно.');
  }
  if (item.slot === 'hook') {
    item.category = item.size < .95 ? 'small' : item.size <= 1.15 ? 'medium' : 'large';
    item.description = item.category === 'small' ? 'Тонкий крючок для мотыля и осторожных поклёвок.'
      : item.category === 'medium' ? 'Средний крючок для червя.' : 'Крупный крючок для живца.';
  }
  if (item.slot === 'leader') {
    item.protection ??= item.id === 'leader-steel' ? .035 : 0;
    item.category = item.id === 'leader-none' ? 'none' : item.id === 'leader-fluoro' ? 'fluoro' : 'metal';
    item.description = item.category === 'none' ? 'Прямая оснастка без дополнительного поводка.'
      : 'Дополнительный запас при вываживании щуки; оснастка становится грубее.';
  }
  if (item.slot === 'lure') {
    item.category = item.shape === 'balance' ? 'balance' : item.shape === 'spoon' ? 'spoon' : 'jig';
    item.description = (item.category === 'balance' ? 'Балансир' : item.category === 'spoon' ? 'Вертикальная блесна' : 'Мормышка')
      + ', вес ' + item.weight + ' г. ' + (item.profile === 'heavy' ? 'Для глубины и мощной удочки.' : 'Подберите удочку и кивок под рабочий вес.');
  }
  if (item.slot === 'tipup') {
    item.round ??= item.id === 'round-tipup';
    item.category = item.round ? 'disc' : 'bar';
    item.responseTime = 120;
    item.description = 'До ' + item.limit + ' установленных жерлиц. Ожидание поклёвки — 5 минут. После флажка — 2 минуты на подсечку. Нужен живец.';
  }
  if (item.slot === 'supply') item.category = item.id === 'feed' ? 'feed' : 'bait';
}

// Each shelf model has its own dimensions, trim and construction details.
const shelfIndex = {};
for (const item of TACKLE) {
  item.modelIndex = shelfIndex[item.slot] || 0;
  shelfIndex[item.slot] = item.modelIndex + 1;
  item.trimColor = [0xc98d36, 0x397e9c, 0xb64c3c, 0x6f9158, 0x9370a8, 0xd4c596][item.modelIndex % 6];
}
const tipUpFeatures = {
  'base-tipup': { limit: 3, fightCushion: 0, slackBonus: 0, noticeRange: 25, design: 'wood', flagHeight: .47 },
  'tipup-fold': { limit: 4, fightCushion: .02, slackBonus: .12, noticeRange: 35, design: 'fold', flagHeight: .55 },
  'round-tipup': { limit: 5, fightCushion: .035, slackBonus: .20, noticeRange: 45, design: 'disc', flagHeight: .62 },
  'tipup-insulated': { limit: 6, fightCushion: .05, slackBonus: .32, noticeRange: 55, design: 'insulated', flagHeight: .70 },
  'tipup-bright': { limit: 6, fightCushion: .065, slackBonus: .45, noticeRange: 85, design: 'beacon', flagHeight: .90 },
};
for (const item of TACKLE.filter(item => item.slot === 'tipup')) {
  Object.assign(item, tipUpFeatures[item.id]);
  item.description = 'Ожидание поклёвки — 5 минут. На подсечку после флажка — 2 минуты. Нужен живец. '
    + 'Цена за 1 штуку. Одна купленная жерлица — одна установка. Сигнал поклёвки в радиусе ' + item.noticeRange + ' м. '
    + (item.price ? 'Запас по натяжению +' + Math.round(item.fightCushion * 100)
      + ' п.п.; допустимая слабина дольше на ' + item.slackBonus.toFixed(2) + ' с.'
      : 'Базовая катушка без дополнительных допусков при вываживании.');
}

export const ITEMS = Object.fromEntries(TACKLE.map(item => [item.id, item]));
export function fishDiet(fishId, dark = false) {
  const rows = [];
  for (const item of TACKLE) {
    const chance = fishWeights(item, dark)[fishId] || 0;
    if (chance > 0) rows.push({ item, weight: chance });
  }
  rows.sort((a, b) => b.weight - a.weight);
  return rows;
}
export function fishDiet(fishId, dark = false) {
  const rows = [];
  for (const item of TACKLE) {
    const raw = item.targets?.[fishId] || 0;
    if (raw <= 0) continue;
    if (fishId === 'burbot' && !dark) continue;
    rows.push({ item, weight: raw });
  }
  rows.sort((a, b) => b.weight - a.weight);
  return rows;
}
export const SLOT_NAMES = {
  rod: 'Удочки', light: 'Свет', lure: 'Мормышки, блёсны и балансиры', nod: 'Кивки', hook: 'Крючки',
  line: 'Леска', leader: 'Поводки', tipup: 'Жерлицы', supply: 'Наживка и прикормка',
};
export const STARTER = Object.fromEntries(TACKLE.filter(item => !item.price).map(item => [item.slot, item.id]));
export const SUPPLIES = { bloodworm: 14, worm: 9, minnow: 6, feed: 4 };
// Weight boundaries in kg: minimum, qualifying, trophy, rare trophy, maximum.
// cm is the typical length at the trophy boundary.
export const FISH_STOCK = {
  'perch': {"name":"Окунь","weight":21,"limits":[0.07,0.35,1,1.8,2.6],"rate":180,"cm":39,"food":"perch"},
  'bream': {"name":"Лещ","weight":11,"limits":[0.25,1.2,3,5,7],"rate":150,"cm":58,"food":"bream"},
  'pike': {"name":"Щука","weight":7,"limits":[0.45,2.5,7,12,18],"rate":230,"cm":102,"food":"pike"},
  'burbot': {"name":"Налим","weight":6,"limits":[0.35,1.6,4,7,11],"rate":280,"cm":74,"food":"burbot"},
  'roach': {"name":"Плотва","weight":17,"limits":[0.06,0.25,0.65,1.1,1.65],"rate":130,"cm":36,"food":"bream"},
  'zander': {"name":"Судак","weight":6,"limits":[0.35,1.8,5,9,13],"rate":300,"cm":81,"food":"pike"},
  'ruff': {"name":"Ёрш","weight":8,"limits":[0.02,0.08,0.19,0.3,0.43],"rate":110,"cm":21,"food":"perch"},
  'silver-bream': {"name":"Густера","weight":8,"limits":[0.07,0.29,0.7,1.2,1.7],"rate":145,"cm":34,"food":"bream"},
  'ide': {"name":"Язь","weight":3,"limits":[0.22,1,2.4,4,5.8],"rate":235,"cm":53,"food":"bream"},
  'berch': {"name":"Берш","weight":4,"limits":[0.15,0.55,1.25,1.9,2.6],"rate":255,"cm":45,"food":"pike"},
  'dace': {"name":"Елец","weight":4,"limits":[0.04,0.16,0.34,0.55,0.8],"rate":150,"cm":30,"food":"bream"},
  'rudd': {"name":"Краснопёрка","weight":3,"limits":[0.06,0.27,0.68,1.15,1.7],"rate":175,"cm":34,"food":"bream"},
  'bleak': {"name":"Уклейка","weight":6,"limits":[0.01,0.05,0.1,0.16,0.23],"rate":140,"cm":22,"food":"bream"},
  'crucian': {"name":"Карась","weight":2,"limits":[0.13,0.6,1.5,2.5,3.8],"rate":195,"cm":42,"food":"bream"},
  'chub': {"name":"Голавль","weight":2,"limits":[0.19,0.85,2.1,3.6,5.5],"rate":250,"cm":54,"food":"perch"},
  'whitefish': {"name":"Сиг","weight":1,"limits":[0.19,0.9,2.2,3.7,5.4],"rate":365,"cm":55,"food":"perch"},
};

export const CATCH_LABELS = ['', 'Зачётная', 'Трофейная', 'Редкий трофей'];

// Each model has its own target species. Values are relative catch weights.
const LURE_TARGETS = {
  "drop": {
    "perch": 72,
    "ruff": 20,
    "roach": 8
  },
  "drop-silver": {
    "roach": 52,
    "bleak": 36,
    "dace": 12
  },
  "drop-copper": {
    "perch": 62,
    "ruff": 28,
    "roach": 10
  },
  "uralka": {
    "bream": 46,
    "silver-bream": 34,
    "roach": 20
  },
  "uralka-black": {
    "roach": 43,
    "rudd": 32,
    "dace": 25
  },
  "uralka-gold": {
    "ide": 52,
    "bream": 30,
    "chub": 18
  },
  "devil": {
    "bream": 72,
    "silver-bream": 28
  },
  "devil-mini": {
    "roach": 43,
    "silver-bream": 37,
    "rudd": 20
  },
  "devil-heavy": {
    "bream": 68,
    "ide": 32
  },
  "salmo-2": {
    "perch": 60,
    "berch": 30,
    "zander": 10
  },
  "spoon-silver": {
    "whitefish": 62,
    "perch": 23,
    "dace": 15
  },
  "spoon-copper": {
    "perch": 57,
    "chub": 28,
    "ide": 15
  },
  "spoon-heavy": {
    "zander": 72,
    "berch": 28
  },
  "rapala": {
    "pike": 62,
    "perch": 23,
    "zander": 15
  },
  "balance-perch": {
    "perch": 78,
    "berch": 22
  },
  "balance-blue": {
    "zander": 60,
    "berch": 28,
    "pike": 12
  },
  "mebaru": {
    "pike": 83,
    "zander": 17
  },
  "balance-heavy": {
    "zander": 65,
    "pike": 35
  },
  "bloodworm": {
    "roach": 25,
    "bream": 20,
    "silver-bream": 15,
    "ruff": 14,
    "perch": 12,
    "bleak": 8,
    "dace": 4,
    "rudd": 2
  },
  "worm": {
    "burbot": 45,
    "perch": 12,
    "crucian": 17,
    "ide": 10,
    "chub": 8,
    "bream": 5,
    "rudd": 3
  },
  "minnow": {
    "pike": 46,
    "zander": 28,
    "berch": 14,
    "burbot": 12
  }
};
for (const item of TACKLE) {
  if (LURE_TARGETS[item.id]) item.targets = LURE_TARGETS[item.id];
}

export function fishWeights(tackle, dark = false) {
  const targets = LURE_TARGETS[tackle?.id] || tackle?.targets || {};
  const entries = Object.keys(FISH_STOCK).map(id => [
    id, id === 'burbot' && !dark ? 0 : Math.max(0,targets[id] || 0),
  ]);
  const total = entries.reduce((sum,[,weight])=>sum+weight,0);
  return Object.fromEntries(entries.map(([id,weight])=>[id,total ? weight/total : 0]));
}

export function fishPrice(fish) {
  return Math.max(1, Math.round(fish.massKg * (FISH_STOCK[fish.id]?.rate || 150)));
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
  const leaderDrag = subtle && leader.protection > 0 ? 1.09 : 1;
  if (bait !== 'jig') {
    const matchingHook = Math.abs(hook.size - (ITEMS[ITEMS[bait]?.hook]?.size ?? 0)) <= .15;
    return (matchingHook ? .94 : 1.12) * lineDrag * leaderDrag;
  }
  const nodTiming = lure.weight > 3 ? 1 : matchingNod(nod, lure) ? .91 : 1.10;
  return ROD_LURE_TIMING[rod.action][lure.profile] * nodTiming * lineDrag * leaderDrag;
}

export function tackleReactionBonus(rig, bait) {
  if (!rig) return 0;
  return rig.rod.control * 2.7 + (bait === 'jig' && matchingNod(rig.nod, rig.lure) ? .12 : 0);
}
