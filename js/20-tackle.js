import { MAX_ACTIVE_TIPUPS } from './40-economy-rules.js?v=betaBalance1';
import { ALL_RODS, REELS, SINKERS, EXTRA_LINES, EXTRA_HOOKS, EXTRA_BAITS, EXTRA_LURES, COLORS } from './41-shop-data.js?v=betaBalance1';
export { ALL_RODS };
const ROD_ITEMS = ALL_RODS.map(item => {
  const t=item.tier, styles={mormyshka:['perch','rod6','rod6','rod10','rod6'],bezmotyl:['split','rod8','rod7','rod10','rod9'],predator:['zander','rod11','zander','rod11','rod12'],heavy:['rod9','rod10','telescopic','rod11','rod12']};
  return {...item,slot:'rod',line:item.maxLine,sensitivity:item.sens,description:item.desc,style:styles[item.cat][t-1],length:.32+t*.11,flex:1.02-t*.08};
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
  {id:'deep-map',slot:'chart',name:'Карта глубин',price:200,description:'Постоянная карта глубинной зоны. Отмечает одну общую для сервера точку. Увеличивает относительный шанс донных видов в этой зоне с подходящей приманкой. Не даёт бонус к трофейности.'},
  ...ROD_ITEMS, ...[...REELS,...SINKERS,...EXTRA_LINES,...EXTRA_HOOKS,...EXTRA_BAITS,...EXTRA_LURES].map(item=>({...item})),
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
  { id: 'minnow', slot: 'supply', hook: 'hook-8', preference: { perch: 0.4, bream: 0.08, pike: 4, burbot: 1.76 }, name: 'Живец', price: 100, quantity: 4, color: 0x98aa9d, description: '4 рыбки по 25 ₽. Мелкий собственный улов можно сохранить как живца вместо продажи.' },
  { id: 'feed', slot: 'supply', name: 'Зимняя прикормка', price: 115, quantity: 5, color: 0x8e7352, description: '5 порций. Начинает действовать через 1 реальную минуту и работает 7 минут. Ускоряет клёв мирной рыбы.' },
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
for (const base of TACKLE.filter(item=>item.slot==='lure')) {
  for (const [key,label,color,condition] of COLORS) TACKLE.push({...base,id:base.id+'-color-'+key,name:base.name+' · '+label,color,condition,targetSource:base.id,price:Math.max(100,base.price+Math.max(60,Math.round(base.price*.08)))});
}
const nodCatalog={
 'lavsan-soft': ['mormyshka','Мормышечный кивок 0,1–0,5 г',[.1,.5],1.15],
 'lavsan-mid': ['mormyshka','Мормышечный кивок 0,5–2,5 г',[.5,2.5],.85],
 'steel-nod': ['spoon','Кивок для блесны 1–5 г',[1,5],.52],
 'nod-steel-4': ['spoon','Кивок для блесны 5–18 г',[5,18],.36],
 'nod-steel-2': ['balance','Балансирный кивок 2–8 г',[2,8],.50],
 'nod-steel-6': ['balance','Балансирный кивок 8–25 г',[8,25],.26]
};
for(const item of TACKLE.filter(item=>item.slot==='nod')){
 const model=nodCatalog[item.id];
 if(model){[item.nodClass,item.name,item.range,item.flex]=model;}
 else item.legacy=true;
}
for (const item of TACKLE) {
  if (item.slot === 'rod') item.category = item.cat;
  if (item.slot === 'nod') {
    item.category = item.id.includes('steel') ? 'steel' : 'lavsan';
    item.description = 'Рабочий вес приманки: ' + item.range.join('–') + ' г. Вне диапазона заброс недоступен.';
  }
  if (item.slot === 'line') {
    item.diameter ??= Number(item.id.slice(-3))/100;
    item.strength ??= Math.round((item.diameter/.10)**1.65*10)/10;
    item.category = item.material ? 'premium' : item.limit < .025 ? 'fine' : 'strong';
    item.description = (item.material || 'Мононить') + ' · '+item.diameter+' мм · разрывная нагрузка '+item.strength+' кгс. ' + (item.limit < .025
      ? 'Меньше сопротивление лёгкой приманке, небольшой запас при рывках.'
      : 'Больше запас при рывках; лёгкая приманка играет менее свободно.');
  }
  if (item.slot === 'hook') {
    item.strength = Math.round(item.size**2*4.65*10)/10;
    item.category = item.size < .95 ? 'small' : item.size <= 1.15 ? 'medium' : 'large';
    item.description = item.category === 'small' ? 'Тонкий крючок для мотыля и осторожных поклёвок.'
      : item.category === 'medium' ? 'Средний крючок для червя.' : 'Крупный крючок для живца.';
    item.description += ' Нагрузка до '+item.strength+' кгс. Размер должен соответствовать наживке.';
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
      + ', вес ' + item.weight + ' г. ' + (item.profile === 'heavy' ? 'Для глубины и мощной удочки.' : 'Подберите удочку и кивок под рабочий вес.') + (item.condition ? ' На 12% быстрее клёв '+({clear:'при ясном свете',cloud:'в непогоду',dark:'ночью'}[item.condition])+'.' : '');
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
TACKLE.push(
  {id:'ice-camera',slot:'camera',name:'Подводная камера «Омут 7»',price:4200,
    description:'Камера с подсветкой и монитором на подставке. На льду видно, как рыба подходит к приманке. Направление и глубину задаёшь вручную. В комплекте кабель и датчик.'},
  {id:'sonar-20',slot:'sonar',name:'Эхолот «Плёс 20»',price:2200,angle:20,hz:5,minutes:25,trim:0x42c7b5,
    description:'Узкий луч 20° для точной работы под лункой. 5 замеров в секунду, 25 минут работы. Видно дно, приманку и проходящую рыбу.'},
  {id:'sonar-40',slot:'sonar',name:'Эхолот «Плёс 40»',price:3600,angle:40,hz:10,minutes:40,trim:0xff9d46,
    description:'Широкий луч 40° замечает стаю раньше. 10 замеров в секунду, 40 минут работы. Удобно следить за быстрой проводкой.'}
);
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
  item.strength=({'base-tipup':5,'tipup-fold':7,'round-tipup':9,'tipup-insulated':12,'tipup-bright':15})[item.id];
  item.limit = MAX_ACTIVE_TIPUPS;
  item.description = 'Общий лимит — ' + MAX_ACTIVE_TIPUPS + ' жерлицы всех моделей. Базовый шанс за проверку 40%. Текущий шанс зависит от погоды. На подсечку после флажка — 2 минуты. Живец расходуется при поклёвке. '
    + 'Цена за штуку. Одна купленная жерлица — одна установка. Сигнал поклёвки в радиусе ' + item.noticeRange + ' м. Нагрузка '+item.strength+' кгс. '
    + (item.price ? 'Запас по натяжению +' + Math.round(item.fightCushion * 100)
      + ' п.п.; допустимая слабина дольше на ' + item.slackBonus.toFixed(2) + ' с.'
      : 'Базовая катушка без дополнительных допусков при вываживании.');
}

export const ITEMS = Object.fromEntries(TACKLE.map(item => [item.id, item]));
export function fishDiet(fishId, dark = false) {
  const rows = [];
  for (const item of TACKLE) {
    const chance = fishWeights(item, dark)[fishId] || 0;
    if (chance > 0 && !item.targetSource) rows.push({ item, weight: chance });
  }
  rows.sort((a, b) => b.weight - a.weight);
  return rows;
}
export const SLOT_NAMES = {
  rod: 'Удочки', chart:'Карты', sonar:'Эхолоты', camera:'Подводные камеры', light: 'Свет', lure: 'Мормышки, блёсны и балансиры', nod: 'Кивки', hook: 'Крючки',
  reel: 'Катушки', sinker: 'Грузила', line: 'Леска', leader: 'Поводки', tipup: 'Жерлицы', supply: 'Наживка и прикормка',
};
export const STARTER = Object.fromEntries(TACKLE.filter(item => !item.price).map(item => [item.slot, item.id]));
export const SUPPLIES = { bloodworm: 14, worm: 9, minnow: 6, feed: 4, ...Object.fromEntries(EXTRA_BAITS.map(b=>[b.id,0])) };
// Weight boundaries in kg: minimum, qualifying, trophy, rare trophy, maximum.
// cm is the typical length at the trophy boundary.
export const FISH_STOCK = {
  'perch': {"name":"Окунь","weight":21,"limits":[0.07,0.35,1,1.8,2.6],"rate":350,"cm":39,"food":"perch"},
  'bream': {"name":"Лещ","weight":11,"limits":[0.25,1.2,3,5,7],"rate":165,"cm":58,"food":"bream"},
  'pike': {"name":"Щука","weight":7,"limits":[0.45,2.5,7,12,18],"rate":105,"cm":102,"food":"pike"},
  'burbot': {"name":"Налим","weight":6,"limits":[0.35,1.6,4,7,11],"rate":155,"cm":74,"food":"burbot"},
  'roach': {"name":"Плотва","weight":17,"limits":[0.06,0.25,0.65,1.1,1.65],"rate":130,"cm":36,"food":"bream"},
  'zander': {"name":"Судак","weight":6,"limits":[0.35,1.8,5,9,13],"rate":150,"cm":81,"food":"pike"},
  'ruff': {"name":"Ёрш","weight":8,"limits":[0.02,0.08,0.19,0.3,0.43],"rate":125,"cm":21,"food":"perch"},
  'silver-bream': {"name":"Густера","weight":8,"limits":[0.07,0.29,0.7,1.2,1.7],"rate":165,"cm":34,"food":"bream"},
  'ide': {"name":"Язь","weight":3,"limits":[0.22,1,2.4,4,5.8],"rate":235,"cm":53,"food":"bream"},
  'berch': {"name":"Берш","weight":4,"limits":[0.15,0.55,1.25,1.9,2.6],"rate":255,"cm":45,"food":"pike"},
  'dace': {"name":"Елец","weight":4,"limits":[0.04,0.16,0.34,0.55,0.8],"rate":170,"cm":30,"food":"bream"},
  'rudd': {"name":"Краснопёрка","weight":3,"limits":[0.06,0.27,0.68,1.15,1.7],"rate":190,"cm":34,"food":"bream"},
  'bleak': {"name":"Уклейка","weight":6,"limits":[0.01,0.05,0.1,0.16,0.23],"rate":170,"cm":22,"food":"bream"},
  'crucian': {"name":"Карась","weight":2,"limits":[0.13,0.6,1.5,2.5,3.8],"rate":205,"cm":42,"food":"bream"},
  'chub': {"name":"Голавль","weight":2,"limits":[0.19,0.85,2.1,3.6,5.5],"rate":250,"cm":54,"food":"perch"},
  'whitefish': {"name":"Сиг","weight":1,"limits":[0.19,0.9,2.2,3.7,5.4],"rate":300,"cm":55,"food":"perch"},
};

export const CATCH_LABELS = ['Обычная', 'Обычная', 'Трофейная', 'Редкий трофей'];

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
    "zander": 46,
    "berch": 34,
    "perch": 20
  },
  "rapala": {
    "pike": 41,
    "perch": 34,
    "berch": 10,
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
    "pike": 54,
    "zander": 19,
    "berch": 12,
    "perch": 15
  },
  "balance-heavy": {
    "zander": 44,
    "pike": 24,
    "berch": 20,
    "perch": 12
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
    "pike": 23,
    "zander": 16,
    "berch": 20,
    "perch": 25,
    "burbot": 16
  }
};
// Combine each model's specialty with a shared diet for similar shapes/weights.
// Color editions retain the exact same species distribution; weather affects bite frequency.
const families = {
 drop:{perch:25,ruff:22,roach:22,bleak:12,dace:10,rudd:5,'silver-bream':4},
 uralka:{roach:17,bream:18,'silver-bream':15,ide:12,chub:10,dace:10,rudd:10,crucian:8},
 devil:{bream:26,'silver-bream':21,ide:14,crucian:17,roach:10,rudd:8,ruff:4},
 spoonLight:{perch:33,berch:15,zander:9,pike:7,whitefish:19,chub:11,dace:6},
 spoonHeavy:{zander:25,berch:28,pike:12,burbot:12,perch:19,whitefish:4},
 balanceLight:{perch:42,berch:24,zander:15,pike:10,whitefish:7,burbot:2},
 balanceHeavy:{pike:24,zander:22,berch:22,burbot:12,perch:20}
};
const naturalFamilies={
 'hook-16':{roach:24,bleak:15,dace:15,rudd:12,ruff:12,'silver-bream':12,perch:10},
 'hook-14':{roach:15,dace:20,rudd:12,'silver-bream':12,crucian:15,ide:8,whitefish:12,chub:6},
 'hook-12':{bream:19,crucian:20,ide:17,chub:12,whitefish:10,perch:9,burbot:8,rudd:5},
 'hook-8':{pike:20,zander:21,berch:22,burbot:18,perch:19}
};
function blendTargets(primary, family, share=.45){
 const sum=obj=>Object.values(obj).reduce((a,b)=>a+b,0);
 const a=sum(primary),b=sum(family);
 return Object.fromEntries(Object.keys(FISH_STOCK).map(id=>[id,(a?(primary[id]||0)/a*(1-share):0)+(b?(family[id]||0)/b*share:0)]).filter(([,v])=>v>0));
}
for(const item of TACKLE.filter(item=>(item.slot==='lure'||item.hook)&&!item.targetSource)){
 const original=LURE_TARGETS[item.id]||item.targets||{};
 let family=item.hook?naturalFamilies[item.hook]:families[item.shape==='spoon'?'spoon'+(item.weight<8?'Light':'Heavy'):item.shape==='balance'?'balance'+(item.weight<8?'Light':'Heavy'):item.shape];
 item.targets=blendTargets(original,family||original);
}
for(const item of TACKLE.filter(item=>item.targetSource))item.targets=ITEMS[item.targetSource].targets;

export function fishWeights(tackle, dark = false) {
  const targets = tackle?.targets || LURE_TARGETS[tackle?.id] || {};
  const entries = Object.keys(FISH_STOCK).map(id => [
    id, id === 'burbot' && !dark ? 0 : Math.max(0,targets[id] || 0),
  ]);
  const total = entries.reduce((sum,[,weight])=>sum+weight,0);
  return Object.fromEntries(entries.map(([id,weight])=>[id,total ? weight/total : 0]));
}

// Honor the original price for fish already in the sled before this update.
const previousRates = {pike:160, zander:225, burbot:205, whitefish:365};
export function fishPrice(fish) {
  const legacy=fish.saleId && fish.priceVersion==null && Object.hasOwn(previousRates,fish.id);
  const rate=legacy ? previousRates[fish.id] : FISH_STOCK[fish.id]?.rate ?? 150;
  return Math.max(1, Math.round(fish.massKg * rate));
}

function matchingNod(nod, lure) {
  return lure.weight >= nod.range[0] && lure.weight <= nod.range[1] && (!nod.nodClass || nod.nodClass === (lure.category==='jig'?'mormyshka':lure.category));
}

const ROD_LURE_TIMING = {
  light: { light: .89, medium: 1.18, heavy: 1.30 },
  versatile: { light: .98, medium: .88, heavy: 1.16 },
  heavy: { light: 1.16, medium: 1.02, heavy: .88 },
};

const LINE_TIMING=[[.08,.85],[.10,1],[.12,1.2],[.14,1.45],[.16,1.8],[.20,2.4],[.25,3.2],[.37,4.3]];
export function lineTiming(diameter){
  if(diameter<=LINE_TIMING[0][0])return LINE_TIMING[0][1];
  for(let i=1;i<LINE_TIMING.length;i++){
    const [a,m]=LINE_TIMING[i-1],[b,n]=LINE_TIMING[i];
    if(diameter<=b)return m+(n-m)*(diameter-a)/(b-a);
  }
  return LINE_TIMING.at(-1)[1];
}
export function leaderTiming(leader){
  return leader?.id==='leader-fluoro'?1.125:leader?.id==='leader-titanium'?1.25:leader?.category==='metal'?1.4:1;
}
export function rodSensitivityFactor(rod,delicacy=1){
  const sens=Math.max(0,Math.min(10,rod?.sensitivity??5));
  // Every rod improves registration, while a true light rod gets the greatest gain on light lures.
  const effective=(rod?.action==='light'?1:rod?.action==='heavy'?.3:.55)*delicacy;
  return Math.max(.27,1-(sens-5)*(.035+.11*effective));
}
export function tackleTiming(rig,bait) {
  if(!rig)return 1;
  const {rod,lure,nod,line,leader,hook}=rig;
  const natural=bait!=='jig';
  const finesse=natural?(['minnow','fish-cut'].includes(bait)?.15:bait==='worm'?.65:1):
    lure.profile==='light'?1:lure.profile==='medium'?.35:.12;
  const lineDrag=1+(lineTiming(line.diameter)-1)*finesse;
  const leaderDrag=1+(leaderTiming(leader)-1)*finesse;
  const sens=rodSensitivityFactor(rod,finesse);
  if(natural){
    const matchingHook=Math.abs(hook.size-(ITEMS[ITEMS[bait]?.hook]?.size??0))<=.15;
    const naturalSpeed=bait==='minnow' ? 1.18 : bait==='fish-cut' ? 1.14 :
      ['bloodworm','maggot','dough','larva','shrimp','corn'].includes(bait) ? .74 : 1;
    return (matchingHook?.94:1.18)*lineDrag*leaderDrag*sens*naturalSpeed*(1+Math.max(0,(rig.sinker?.weight||.2)-1)*.075*finesse);
  }
  return ROD_LURE_TIMING[rod.action][lure.profile]*(matchingNod(nod,lure)?.91:1.10)*sens*lineDrag*leaderDrag*(lure.profile==='heavy'?1.32:lure.profile==='medium'?1.12:1);
}

export function tackleReactionBonus(rig,bait){
  if(!rig)return 0;
  return (rig.rod.sensitivity??5)*.045+(bait==='jig'&&matchingNod(rig.nod,rig.lure)?.12:0);
}
export function rigHookStrength(rig,bait){
  if(bait==='jig')return ({light:3.8,medium:9,heavy:16})[rig?.lure?.profile]||3.8;
  return rig?.hook?.strength||1;
}
export function canKeepMinnow(fish){return ['roach','ruff','perch','bleak','dace','rudd','silver-bream'].includes(fish.id) && fish.massKg<=.12 && fish.grade<2;}
export function fishForce(species,tension){
  const mass=Math.max(0,species.massKg);
  return tension*Math.max(.35,Math.sqrt(mass)*1.25+.40*mass)*(.8+.2*species.strength);
}
export function rigLoads(rig,species,tension,tipUp){
  const force=fishForce(species,tension),reserve=tipUp?.strength||4;
  return {rod:force/(rig?.rod?.maxLine||reserve),reel:force/(rig?.reel?.maxDrag||reserve),line:force/(rig?.line?.strength||reserve)};
}
