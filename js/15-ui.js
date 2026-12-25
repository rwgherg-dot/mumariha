import { createForecastUI } from './54-forecast-ui.js?v=bitefix1';
import { FISH_STOCK, fishDiet } from './20-tackle.js?v=market3';
const formatWeight = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
export const weight = (mass) => formatWeight.format(mass || 0) + ' кг';

const ITEMS = { drill: 'Ледобур', chair: 'Стул', rod: 'Удочка', box: 'Ящик с приманками' };

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export function createUI(document) {
  const find = (id) => document.getElementById(id);
  const forecastUI=createForecastUI(document);
  const site = find('site');
  const game = find('game');
  const hud = find('hud');
  const gearLoad=document.createElement('section');
  gearLoad.className='gear-load-panel'; gearLoad.hidden=true;
  const gearLoadRows=Object.entries({rod:'Удилище',reel:'Катушка',line:'Леска'}).map(([id,label])=>{
    const row=document.createElement('div'), head=document.createElement('span'), value=document.createElement('b'), meter=document.createElement('progress');
    head.textContent=label;meter.max=100;meter.value=0;meter.setAttribute('aria-label',label);
    row.append(head,value,meter);gearLoad.append(row);return {id,row,value,meter};
  });
  hud.append(gearLoad);
  const overlay = find('overlay');
  const notice = find('notice');
  const action = find('action-title').closest('.interaction');
  const key = find('action-key');
  const title = find('action-title');
  const detail = find('action-detail');
  const value = find('action-value');
  const meter = find('action-meter');
  const fill = find('action-fill');
  const drillProgress = find('drill-progress');
  const fishCount = find('fish-count');
  const fishWeight = find('fish-weight');
  const heat = find('warmth');
  const weatherLabel = find('weather-label');
  const pauseWeather = find('pause-weather');
  const touchUse = find('touch-use');
  const touchSecondary = find('touch-secondary');
  const touchFeed = find('touch-feed');
  const touchHitch = find('touch-hitch');
  const touchHeadlight = document.createElement('button');
  touchHeadlight.type = 'button';
  touchHeadlight.id = 'touch-headlight';
  touchHeadlight.dataset.action = 'KeyL';
  touchHeadlight.hidden = true;
  touchHeadlight.style.gridColumn = '1 / -1';
  touchHeadlight.setAttribute('aria-label', 'Фары снегохода');
  touchHeadlight.setAttribute('aria-pressed', 'true');
  touchHeadlight.textContent = 'Фары: вкл';
  touchHitch.parentElement.appendChild(touchHeadlight);
  const pause = find('pause');
  const gearButtons = Array.from(find('gear-items').querySelectorAll('[data-item]'));
   const screens = new Map(['loading', 'start', 'pause', 'admin', 'settings', 'graphics', 'tutorial', 'account', 'records', 'catch', 'journal', 'fish', 'gear', 'drink', 'actions', 'rooms', 'market', 'holiday', 'specimen']
    .map((name) => [name, find(name === 'loading' ? name : name + '-screen')]));
  let noticeUntil = 0;
  let lastPhase = '';
  let lastTravel = null;

  const touchStrike = find('touch-strike');
  const touchDepth = find('touch-depth');
  const touchDepthDown = find('touch-depth-down');

  function showSite() {
    site.hidden = false;
    game.hidden = true;
    document.querySelector('[data-launch]').focus({ preventScroll: true });
  }

  function showGame() {
    site.hidden = true;
    game.hidden = false;
  }

  function show(screen) {
    const playing = screen === 'playing';
    overlay.hidden = playing;
    hud.hidden = !playing;
    pause.disabled = !playing;
    game.dataset.screen = screen;
    for (const [name, section] of screens) section.hidden = name !== screen;
    if (playing) find('viewport').focus({ preventScroll: true });
    else screens.get(screen)?.querySelector('button:not(:disabled), input')?.focus({ preventScroll: true });
  }

  function toast(message, duration = 3600) {
    if (!message) return;
    notice.hidden = false;
    text(notice, message);
    noticeUntil = performance.now() + duration;
  }

  function showTouchAction(button, target) {
    const visible = Boolean(target);
    if (button.hidden === visible) button.hidden = !visible;
    if (!target) return;
    if (button.dataset.action !== target.code) button.dataset.action = target.code;
    text(button, target.label);
  }

  function draw(fishing, warmth, weather, context) {
    const { phase, nearHole, tension = 0 } = fishing;
    gearLoad.hidden=phase!=='reeling'||!fishing.gearLoads;
    if(!gearLoad.hidden) for(const {id,row,value,meter} of gearLoadRows){
      const n=Math.round(fishing.gearLoads[id]*100);text(value,n+'%');meter.value=Math.min(100,n);row.dataset.over=String(n>=100);
    }
    const seated = Boolean(fishing.seated);

    const isTouch = hud.classList.contains('is-touch');
    touchHeadlight.hidden = !(isTouch && context.travelMode === 'driver');
    touchHeadlight.setAttribute('aria-pressed', String(Boolean(context.headlight)));
    text(touchHeadlight, context.headlight ? 'Фары: вкл' : 'Фары: выкл');
    const showHitch = isTouch && context.canHitch;
    if (touchHitch.hidden === showHitch) touchHitch.hidden = !showHitch;
    const limits = fishing.tensionLimits;
    const strain = phase === 'reeling' && limits
      ? (tension >= limits.high - .05 ? 'high' : tension < limits.low ? 'low' : '') : '';
    let label, headline, hint, amount = '', progress;

    if (context.travelMode) {
      label = context.travelMode === 'driver' ? 'M' : 'X';
      headline = context.travelMode === 'driver' ? 'Снегоход' : 'Пассажир';
      hint = context.travelStatus;
      if (context.travelMode === 'driver') {
        const kmh = Math.round(Math.abs(context.vehicleSpeed) * 3.6);
        const gear = context.vehicleSpeed < -.15 ? 'R' : kmh ? 'D' : 'N';
        headline = gear + (context.headlight ? '  ·  Фары вкл.' : '  ·  Фары выкл.');
        amount = kmh + ' км/ч';
      }
    } else if (context.trader==='tree' || context.trader==='radio') {
      label='E';
      headline=context.touchTarget.label;
      hint=context.holidayHint;
    } else if (context.trader==='map') {
      label = 'E';
      headline = context.mapLabel || 'Карта трофейного места';
      hint = context.mapHint || 'Клёв и трофеи в отмеченной зоне';
    } else if (context.trader) {
      label = 'E';
      headline = context.trader === 'fish' ? 'Продать рыбу' : 'Купить снасти';
      hint = context.trader === 'fish' ? 'Ларёк «Приём рыбы»' : 'Ларёк «Рыболовные снасти»';
    } else if (phase === 'drilling') {
      label = isTouch ? '' : 'Пробел';
      headline = 'Бурим лёд';
      hint = isTouch ? 'Удерживай «Бурить» до конца шкалы' : 'Удерживай Пробел. E — отмена';
      progress = fishing.progress;
      amount = Math.round(progress * 100) + '%';
    } else if (phase === 'clearing') {
      headline = 'Расчищаем лунку';
      hint = 'Убираем снег и шугу';
      progress = fishing.progress;
      amount = Math.round(progress * 100) + '%';
    } else if (phase === 'bite') {
      label='Пробел';headline='Клюёт!';hint=isTouch?'Нажми «Подсечь»':'Нажми Пробел для подсечки';
      amount=fishing.biteRemaining.toFixed(1).replace('.',',')+' с';
      progress=fishing.biteRemaining/Math.max(.01,fishing.biteDuration);
    } else if (phase === 'waiting') {
      headline=fishing.lineReady?'Ожидаем поклёвку':'Приманка опускается';
      hint=fishing.lineReady?'Следи за кивком · C — игра приманкой':'Дождись погружения снасти';
      amount=fishing.lineDepth.toFixed(1).replace('.',',')+' / '+fishing.lineBottom.toFixed(1).replace('.',',')+' м';
    } else if (phase === 'holding') {
      label=seated?'R':'E';
      headline=fishing.heldFish?.name||'Рыба в руках';
      hint=seated?'Встань, чтобы отнести рыбу в корыто':context.nearSled?'Положить рыбу в корыто':'Подойди к своему корыту';
      amount=weight(fishing.heldFish?.massKg);
    } else if (context.gearTarget) {
      label=context.gearTarget.code==='KeyQ'?'Q':context.gearTarget.code==='KeyR'?'R':'E';
      headline=context.gearTarget.label;
      hint=context.gearTarget.secondary?.label||'';
    } else if (phase === 'idle' && fishing.nearIceFish && !context.heldGear.length) {
      label='E';headline=fishing.nearIceFish.name;hint='Подними и отнеси в корыто';
      amount=weight(fishing.nearIceFish.massKg);

    } else if (phase === 'reeling') {
      label = fishing.landing ? '' : 'Пробел';
      if (fishing.landing) {
        headline = 'Рыба у лунки';
        hint = 'Поднимаем рыбу в руки';
      } else if (strain === 'high') {
        headline = 'Леска натянута';
        hint = 'Отпусти кнопку, чтобы ослабить натяжение';
      } else {
        headline = strain === 'low' ? 'Леска провисла' : 'Вываживание';
        hint = isTouch ? 'Удерживай «Подматывать»' : 'Удерживай Пробел, чтобы подматывать';
      }
      amount = fishing.landing ? '' : (fishing.fishDepth || 0).toFixed(1).replace('.', ',') + ' м';
      progress = fishing.landing ? undefined : tension;

    } else if (fishing.snowBlocked) {
      label = 'E';
      headline = 'Лунку замело';
      hint = 'Расчисти её, чтобы вернуться к рыбалке';
      amount = Math.round((nearHole?.snow ?? fishing.activeHole?.snow ?? 0) * 100) + '%';
    } else if (fishing.nearTipUp?.ready || fishing.nearTipUp?.biting) {
      label = 'T';
      headline = 'Поднялся флажок';
      hint = 'Подсеки рыбу на жерлице';
    } else if (fishing.nearTipUp) {
      label = 'T';
      headline = 'Жерлица установлена';
      hint = 'Дождись, пока поднимется флажок';
    } else if (nearHole || phase === 'seated') {
      label = 'F';
      headline = context.heldGear.length===1&&context.heldGear.includes('rod')?'Забросить удочку':'Возьми удочку';
      hint = context.heldGear.length===1&&context.heldGear.includes('rod')?(isTouch?'Забрось снасть':'F · Забросить  R · Встать'):'R · Встать и взять удочку';
    } else if (!context.heldGear.includes('drill')) {
      label = 'Q';
      headline = 'Возьми ледобур';
      hint = 'Он лежит в корыте';
    } else {
      label = 'E';
      headline = 'Пробурить лунку';
      hint = context.nearNpc ? 'B · Поговорить с рыбаком' : 'Найди свободное место на льду';
    }

    // Show an explicit bite cue as well as the animated nod.
    const lineDown = phase === 'waiting' || phase === 'bite';
    action.hidden = (!isTouch && phase === 'idle' && !context.heldGear.includes('drill') && headline === 'Возьми ледобур');
    touchStrike.hidden = !isTouch || !lineDown;
    touchDepth.hidden = !isTouch || !lineDown;
    touchDepthDown.hidden = !isTouch || !lineDown;
    const displayedPhase = phase;

    if (lastPhase !== displayedPhase) {
      lastPhase = displayedPhase;
      action.dataset.phase = displayedPhase;
    }
    if (lastTravel !== context.travelMode) {
      lastTravel = context.travelMode;
      hud.classList.toggle('driving', lastTravel === 'driver');
      hud.classList.toggle('riding', Boolean(lastTravel));
    }
    if (isTouch) {
      showTouchAction(touchUse, context.touchTarget);
      showTouchAction(touchSecondary, context.touchTarget?.secondary);
      showTouchAction(touchFeed, context.touchTarget?.feed);
    }

    key.hidden = !label || isTouch;
    text(key, label);
    text(title, headline);
    text(detail, hint);
    text(value, amount);
    meter.hidden = progress === undefined;
    drillProgress.hidden = phase !== 'drilling';
    if (phase === 'drilling') drillProgress.value = progress;
    if (progress !== undefined) {
      fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')';
      action.dataset.strain = strain;
    }
    text(fishCount, String(fishing.catchCount || 0));
    text(fishWeight, weight(fishing.totalMassKg));
    heat.value = warmth;
    text(heat, Math.round(warmth * 100) + '%');
    const minutes = weather?.time ?? 480;
    const time = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    const weatherText = (weather?.label || 'Морозное утро') + ' · ' + time;
    text(weatherLabel, weatherText);
    if(pauseWeather)text(pauseWeather, weatherText);
    if (!notice.hidden && performance.now() >= noticeUntil) notice.hidden = true;
  }

  function updateGear(equipment, near, busy) {
    const held=equipment.held,any=held.length>0;
    text(find('gear-title'),near?'Корыто':'Снаряжение');
    text(find('gear-detail'), busy?'Закончи действие, прежде чем брать снасти.':
      'В руках: '+held.length+'/4. '+(near?'Бери несколько предметов или возвращай их в корыто.':'Нажми на предмет, чтобы положить его на снег.'));
    for(const button of gearButtons){
      const id=button.dataset.item,location=equipment.locations[id];
      button.disabled=busy||location==='ground'||location==='sled'&&(!near||equipment.tow==='hand');
      const state=document.createElement('small');
      state.textContent=location==='hand'?(near?'В руках · вернуть':'В руках · на снег'):location==='ground'?'На снегу':'В корыте · взять';
      button.replaceChildren(document.createTextNode(ITEMS[id]),state);
      const drop=find('gear-drop-'+id);
      drop.hidden=!near||location!=='hand';drop.disabled=busy;
    }
    const takeAll=find('gear-take-all'),returnAll=find('gear-return-all'),placeAll=find('gear-place-all');
    takeAll.hidden=!near;takeAll.disabled=busy||equipment.tow==='hand'||!Object.values(equipment.locations).includes('sled');
    returnAll.hidden=!near||!any;returnAll.disabled=busy||!any;
    placeAll.hidden=!any;placeAll.disabled=busy||!any;
    find('rope').disabled=busy||(!near&&!equipment.attached)||any;
    text(find('rope'),equipment.attached?'Отпустить верёвку':'Взять верёвку');
  }

  function showFishList(list, entries, journal = false) {
    list.replaceChildren(...entries.map((fish) => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      const details = document.createElement('span');
      text(label, fish.rarity ? fish.name + ' · ' + fish.rarity : fish.name);
      text(details, journal ? fish.count + ' шт. · рекорд ' + weight(fish.massKg) : weight(fish.massKg));
      row.append(label, details);
      return row;
    }));
  }

  function renderSession(items) {
    const total = items.reduce((sum, fish) => sum + fish.massKg, 0);
    text(find('session-total'), items.length ? items.length + ' шт. · ' + weight(total) : 'За эту сессию рыба не поймана.');
    showFishList(find('session-fish'), items);
  }

 function renderFish(state) {
    const records = state?.species || {};
    const entries = Object.entries(FISH_STOCK).sort((a, b) => b[1].rate - a[1].rate);
    text(find('fish-summary'), 'Справочник по рыбам озера. Цена за килограмм и примеры подходящих типов наживок и приманок. Текущие шансы смотри в разделе «Прогноз клёва».');
    const list = find('fish-list');
    list.replaceChildren(...entries.map(([id, stock]) => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = stock.name + (id === 'burbot' ? ' · только ночью' : '');
      const details = document.createElement('span');
      details.appendChild(document.createTextNode(stock.rate + ' ₽/кг'));
      const record = records[id];
      if (record && Number.isFinite(record.massKg)) {
        details.appendChild(document.createElement('br'));
        details.appendChild(document.createTextNode('Твой рекорд: ' + weight(record.massKg)));
      }
      const examples = {drop:'мелкие мормышки',uralka:'удлинённые мормышки',devil:'безмотыльные мормышки',spoon:'вертикальные блёсны',balance:'балансиры',bloodworm:'мотыль',worm:'червь',minnow:'живец',maggot:'опарыш',dough:'тесто',larva:'личинки','fish-cut':'рыбная нарезка',shrimp:'креветка',corn:'кукуруза'};
      const hints=[...new Set(fishDiet(id,id==='burbot').map(({item})=>examples[item.shape||item.id]).filter(Boolean))].slice(0,4);
      if(hints.length){details.appendChild(document.createElement('br'));details.appendChild(document.createTextNode('Попробуй: '+hints.join(', ')+'.'));}
      row.append(label, details);
      return row;
    }));
  }
  function renderJournal(state) {
    const species = Object.values(state.species).sort((a, b) => b.massKg - a.massKg);
    const summary = species.length ? 'Виды ' + species.length + ' · ' + state.fishCount + ' шт. · ' + weight(state.totalWeight) : 'Первый улов откроет вид и добавит запись.';
    text(find('journal-summary'), summary);
    showFishList(find('journal-fish'), species, true);
  }

  function updateThermos(servings, warmth, nearby) {
    text(find('thermos-detail'), 'Порций ' + servings + ' · тепло ' + Math.round(warmth * 100) + '%');
    find('drink').disabled = servings <= 0;
    find('offer').disabled = servings <= 0 || !nearby;
  }

  return { show, showGame, showSite, toast, draw, updateGear, renderSession, renderJournal, renderFish, ...forecastUI, updateThermos };
}

export function bindTouch(document, { move, look, press, release, active }) {
  const hud = document.getElementById('hud');
  const touchControls = document.getElementById('touch-controls');
  const joystick = document.getElementById('joystick');
  const stick = document.getElementById('stick');
  const viewport = document.getElementById('viewport');
  let movePointer = null;
  let lookPointer = null;
  let lookX = 0;
  let lookY = 0;
  const held = new Map();

  let style = document.getElementById('touch-controls-fix');
  if (!style) {
    style = document.createElement('style');
    style.id = 'touch-controls-fix';
    document.head.appendChild(style);
  }
  style.textContent = `
    #viewport { touch-action: none; }
    #hud:not(.is-touch) #touch-controls { display: none !important; }
    #hud.is-touch .desktop-controls { display: none !important; }
    #hud.is-touch #touch-controls { display: flex !important; }
    #hud.is-touch #joystick,
    #hud.is-touch .touch-actions,
    #hud.is-touch [data-action] {
      pointer-events: auto !important;
      touch-action: none !important;
      user-select: none !important;
      -webkit-user-select: none !important;
      -webkit-touch-callout: none !important;
    }

  `;

  function syncTouchMode() {
    const isTouchDevice = 'ontouchstart' in window
      || navigator.maxTouchPoints > 0
      || matchMedia('(pointer: coarse)').matches;
    if (isTouchDevice) hud.classList.add('is-touch');
  }

  syncTouchMode();
  window.addEventListener('resize', syncTouchMode);
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') hud.classList.add('is-touch');
  }, { passive: true });
  touchControls.addEventListener('contextmenu', (event) => event.preventDefault());

  function updateStick(event) {
    const box = joystick.getBoundingClientRect();
    const radius = Math.max(24, box.width * 0.36);
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    const distance = Math.max(radius, Math.hypot(dx, dy));
    const x = dx / distance;
    const y = dy / distance;
    stick.style.transform = 'translate(' + x * radius + 'px,' + y * radius + 'px)';
    const strength=Math.hypot(x,y);
    const gain=strength>.12 ? (strength-.12)/(.88*strength) : 0;
    move(x*gain, -y*gain);
  }

  joystick.addEventListener('pointerdown', (event) => {
    if (!active() || movePointer !== null) return;
    event.preventDefault();
    event.stopPropagation();
    movePointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    updateStick(event);
  });
  joystick.addEventListener('pointermove', (event) => {
    if (movePointer === event.pointerId) updateStick(event);
  });
  function finishMove(event) {
    if (movePointer !== event.pointerId) return;
    movePointer = null;
    move(0, 0);
    stick.style.transform = '';
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) joystick.addEventListener(name, finishMove);

  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !active() || lookPointer !== null) return;
    event.preventDefault();
    lookPointer = event.pointerId;
    lookX = event.clientX;
    lookY = event.clientY;
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', (event) => {
    if (lookPointer !== event.pointerId || !active()) return;
    look(event.clientX - lookX, event.clientY - lookY);
    lookX = event.clientX;
    lookY = event.clientY;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(name, (event) => {
    if (lookPointer === event.pointerId) lookPointer = null;
  });

  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('pointerdown', (event) => {
      if (!active()) return;
      event.preventDefault();
      event.stopPropagation();
      const code = button.dataset.action;
      button.setPointerCapture(event.pointerId);
      if(!code||held.has(event.pointerId))return;
      const already=[...held.values()].includes(code);
      held.set(event.pointerId, code);
      if(!already)press(code);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, (event) => {
      const code = held.get(event.pointerId);
      if (!code) return;
      held.delete(event.pointerId);
      if(![...held.values()].includes(code))release(code);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && active() && ![...held.values()].includes(button.dataset.action)) {
        press(button.dataset.action);
        release(button.dataset.action);
      }
    });
  }

  return () => {
    movePointer = null;
    lookPointer = null;
    move(0, 0);
    stick.style.transform = '';
    for (const code of new Set(held.values())) release(code);
    held.clear();
  };
}

