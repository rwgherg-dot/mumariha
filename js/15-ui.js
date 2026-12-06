const formatWeight = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const weight = (mass) => formatWeight.format(mass || 0) + ' кг';

const ITEMS = { drill: 'Ледобур', chair: 'Стул', rod: 'Удочка', bag: 'Большой пакет' };

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export function createUI(document) {
  const find = (id) => document.getElementById(id);
  const site = find('site');
  const game = find('game');
  const hud = find('hud');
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
  const touchUse = find('touch-controls').querySelector('[data-action="KeyE"]');
  const touchBeat = find('touch-controls').querySelector('[data-action="Space"]');
  const touchRod = find('touch-controls').querySelector('[data-action="KeyF"]');
  const touchGear = find('touch-controls').querySelector('[data-action="KeyQ"]');
  const pause = find('pause');
  const gearButtons = Array.from(find('gear-items').querySelectorAll('[data-item]'));
  const screens = new Map(['loading', 'start', 'pause', 'settings', 'catch', 'journal', 'gear', 'drink', 'actions', 'rooms', 'market']
    .map((name) => [name, find(name === 'loading' ? name : name + '-screen')]));
  let noticeUntil = 0;
  let lastPhase = '';
  let lastTravel = null;
  let lastSeated = false;
  let lastBag = false;
  let lastTrader = '';
  let lastTouchAction = '';

  let jigPanel = find('jig-panel');
  if (!jigPanel) {
    jigPanel = document.createElement('aside');
    jigPanel.id = 'jig-panel';
    jigPanel.className = 'jig-panel';
    jigPanel.hidden = true;
    jigPanel.innerHTML = `
      <div class="jig-title">Игра приманкой</div>
      <div class="jig-body">
        <div class="jig-track">
          <div class="jig-mark" style="bottom: 82%"></div>
          <div class="jig-mark" style="bottom: 25%"></div>
          <div id="jig-fill"></div>
        </div>
        <div class="jig-labels">
          <span data-level="ideal">100% · Топ</span>
          <span data-level="medium">60% · Средне</span>
          <span data-level="idle">5% · Мин</span>
        </div>
      </div>
      <strong id="jig-status">Минимум · 5%</strong>
      <p id="jig-hint">Подъём C: 0.3–0.5с</p>
    `;
    hud.appendChild(jigPanel);
  }
  const jigStatus = find('jig-status');
  const jigFill = find('jig-fill');
  const jigHint = find('jig-hint');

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

  function draw(fishing, warmth, weather, context) {
    const { phase, nearHole, tension = 0 } = fishing;
    const seated = Boolean(fishing.seated);
    const hasBag = Boolean(context.inventory.bag);
    const isTouch = hud.classList.contains('is-touch');
    const limits = fishing.tensionLimits;
    const strain = phase === 'reeling' && limits
      ? (tension >= limits.high - .05 ? 'high' : tension < limits.low ? 'low' : '') : '';
    let label, headline, hint, amount = '', progress;

    if (context.travelMode) {
      label = context.travelMode === 'driver' ? 'M' : 'X';
      headline = context.travelMode === 'driver' ? 'Снегоход' : 'Пассажир';
      hint = context.travelStatus;
    } else if (context.trader) {
      label = 'E';
      headline = context.trader === 'fish' ? 'Продать рыбу' : 'Купить снасти';
      hint = context.trader === 'fish' ? 'Приёмщик у Газели' : 'Продавец у зелёного УАЗа';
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
    } else if (phase === 'holding') {
      if (seated) {
        label = 'R';
        headline = fishing.heldFish?.name || 'Рыба в руках';
        hint = 'Встань со стула, чтобы бросить рыбу на лёд';
      } else {
        label = 'E';
        headline = fishing.heldFish?.name || 'Рыба в руках';
        hint = 'Бросить рыбу на лёд';
      }
      amount = weight(fishing.heldFish?.massKg);
    } else if (hasBag) {
      if (fishing.nearIceFish) {
        label = 'E';
        headline = fishing.nearIceFish.name || 'Рыба на льду';
        hint = 'Убрать рыбу в пакет';
        amount = weight(fishing.nearIceFish.massKg);
      } else {
        label = 'Q';
        headline = 'Пакет в руках';
        hint = 'Подойди к рыбе на льду (E) · Q — убрать пакет в корыто';
      }
    } else if (phase === 'idle' && fishing.nearIceFish) {
      label = 'E';
      headline = fishing.nearIceFish.name;
      hint = 'Подними рыбу или возьми пакет из корыта';
      amount = weight(fishing.nearIceFish.massKg);
    } else if (phase === 'bite') {
      label = 'Пробел';
      headline = 'Поклёвка!';
      hint = isTouch ? 'Нажми «Подсечь», пока шкала не опустела' : 'Нажми Пробел, пока шкала не опустела';
      progress = fishing.biteProgress ?? 1;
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
    } else if (phase === 'waiting' || phase === 'cast' || phase === 'casting') {
      label = 'C';
      headline = 'Игра приманкой';
      hint = isTouch ? 'Удерживай «Играть» по ритму · Удочка — поднять' : 'C — играть приманкой · F — поднять снасть';
    } else if (fishing.snowBlocked) {
      label = 'E';
      headline = 'Лунку замело';
      hint = 'Расчисти её, чтобы вернуться к рыбалке';
      amount = Math.round((nearHole?.snow ?? fishing.activeHole?.snow ?? 0) * 100) + '%';
    } else if (fishing.nearTipUp?.ready || fishing.nearTipUp?.biting) {
      label = 'T';
      headline = 'Поднялся флажок';
      hint = 'Подсеки рыбу на жерлице';
    } else if (nearHole || phase === 'seated') {
      label = 'F';
      headline = 'Забросить удочку';
      hint = 'T · Жерлица   C · Прикормить   R · Сесть / встать';
    } else if (!context.inventory.drill) {
      label = 'Q';
      headline = 'Возьми ледобур';
      hint = 'Он лежит в корыте';
    } else {
      label = 'E';
      headline = 'Пробурить лунку';
      hint = context.nearNpc ? 'B · Поговорить с рыбаком' : 'Найди свободное место на льду';
    }

    const showJigPanel = !context.travelMode && !hasBag && (phase === 'waiting' || phase === 'bite');
    jigPanel.hidden = !showJigPanel;
    if (showJigPanel) {
      const quality = Math.max(0, Math.min(1, fishing.jigQuality ?? 0));
      const tier = fishing.jigTier || (quality >= 0.82 ? 'ideal' : quality >= 0.25 ? 'medium' : 'idle');
      const rate = fishing.jigRate ?? (tier === 'ideal' ? 100 : tier === 'medium' ? 60 : 5);
      const tierText = fishing.jigLabel || (tier === 'ideal' ? 'Топ · Идеал' : tier === 'medium' ? 'Средняя игра' : 'Минимум');
      jigPanel.dataset.tier = tier;
      text(jigStatus, `${tierText} · ${rate}%`);
      jigFill.style.transform = 'scaleY(' + Math.max(0.06, quality) + ')';
      text(jigHint, fishing.jigHint || 'Подъём C: 0.3–0.5с');
    }

    const targetKey = context.touchTarget ? context.touchTarget.code + ':' + context.touchTarget.label : '';
    if (lastPhase !== phase || lastTravel !== context.travelMode || lastSeated !== seated || lastBag !== hasBag || lastTrader !== context.trader || lastTouchAction !== targetKey) {
      lastPhase = phase;
      lastTravel = context.travelMode;
      lastSeated = seated;
      lastBag = hasBag;
      lastTrader = context.trader;
      lastTouchAction = targetKey;
      action.dataset.phase = phase;
      hud.classList.toggle('riding', Boolean(lastTravel));
      const driver = lastTravel === 'driver';
      const jiggingPhase = !lastTravel && !hasBag && (phase === 'waiting' || phase === 'bite');
      const holdingSeated = !lastTravel && phase === 'holding' && seated;
      const holdingStanding = !lastTravel && phase === 'holding' && !seated;

      touchUse.dataset.action = driver ? 'KeyM' : lastTravel ? 'KeyX' : context.touchTarget?.code || (holdingSeated ? 'KeyR' : 'KeyE');
      touchRod.dataset.action = driver ? 'KeyG' : 'KeyF';
      touchRod.hidden = lastTravel === 'passenger' || hasBag || phase === 'holding';
      touchGear.hidden = Boolean(lastTravel) || phase === 'holding';
      touchGear.dataset.action = jiggingPhase ? 'KeyC' : 'KeyQ';
      touchBeat.hidden = lastTravel === 'passenger' || hasBag || phase === 'holding';
      touchBeat.dataset.action = !lastTravel && phase === 'drilling' ? 'DrillTurn' : 'Space';

      text(
        touchUse,
        lastTravel ? 'Слезть'
          : context.touchTarget?.label ? context.touchTarget.label
          : holdingSeated ? 'Встать'
          : holdingStanding ? 'На лёд'
          : lastTrader === 'fish' ? 'Продать'
          : lastTrader === 'shop' ? 'Магазин'
          : hasBag ? 'В пакет'
          : 'Действие',
      );
      text(touchRod, driver ? 'Верёвка' : 'Удочка');
      text(touchGear, jiggingPhase ? 'Играть' : 'Корыто');
      text(touchBeat, driver ? 'Тормоз' : phase === 'drilling' ? 'Бурить' : phase === 'reeling' ? 'Подматывать' : 'Подсечь');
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
    text(weatherLabel, (weather?.label || 'Морозное утро') + ' · ' + time);
    if (!notice.hidden && performance.now() >= noticeUntil) notice.hidden = true;
  }

  function updateGear(equipment, near, busy) {
    text(find('gear-detail'), busy ? 'Закончи рыбалку перед сменой снаряжения.' :
      near ? 'Нажми на предмет, чтобы взять его или положить обратно.' : 'Подойди к корыту, чтобы взять снасти.');
    for (const button of gearButtons) {
      const raw = button.dataset.item;
      const item = raw === 'bucket' ? 'bag' : raw;
      button.dataset.item = item;
      button.disabled = !near || busy;
      const state = document.createElement('small');
      state.textContent = equipment.inventory[item] ? 'При себе' : 'В корыте';
      button.replaceChildren(document.createTextNode(ITEMS[item] || raw), state);
    }
    find('take-all').disabled = !near || busy || Object.values(equipment.inventory).every(Boolean);
    find('rope').disabled = busy || !near && !equipment.attached;
    text(find('rope'), equipment.attached ? 'Отпустить верёвку' : 'Взять верёвку');
  }

  function showFishList(list, entries, journal = false) {
    list.replaceChildren(...entries.map((fish) => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      const details = document.createElement('span');
      text(label, fish.name);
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

  return { show, showGame, showSite, toast, draw, updateGear, renderSession, renderJournal, updateThermos };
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
    .jig-panel[hidden] { display: none !important; }
    .jig-panel {
      position: fixed;
      right: 20px;
      top: 50%;
      transform: translateY(-50%);
      width: 172px;
      padding: 12px 14px;
      border-radius: 14px;
      background: rgba(16, 28, 36, 0.84);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.34);
      color: #f2f7fa;
      z-index: 40;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    #hud.is-touch .jig-panel {
      top: 68px;
      right: 12px;
      transform: none;
      width: 156px;
      padding: 10px 11px;
      gap: 7px;
    }
    .jig-title {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: rgba(235, 244, 248, 0.85);
    }
    .jig-body {
      display: flex;
      align-items: stretch;
      gap: 11px;
      height: 116px;
    }
    #hud.is-touch .jig-body {
      height: 88px;
    }
    .jig-track {
      position: relative;
      width: 14px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
      flex-shrink: 0;
    }
    .jig-mark {
      position: absolute;
      left: 0;
      right: 0;
      height: 1px;
      background: rgba(255, 255, 255, 0.32);
      z-index: 2;
    }
    #jig-fill {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 100%;
      transform-origin: bottom center;
      transform: scaleY(0.06);
      background: #8da3b0;
      transition: transform 0.08s linear, background-color 0.2s ease;
    }
    .jig-panel[data-tier="medium"] #jig-fill { background: #f5b841; }
    .jig-panel[data-tier="ideal"] #jig-fill { background: #3ce38a; }
    .jig-labels {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      font-size: 11px;
      color: rgba(225, 236, 242, 0.48);
    }
    .jig-panel[data-tier="ideal"] .jig-labels [data-level="ideal"] {
      color: #54f09d;
      font-weight: 700;
    }
    .jig-panel[data-tier="medium"] .jig-labels [data-level="medium"] {
      color: #ffd06b;
      font-weight: 700;
    }
    .jig-panel[data-tier="idle"] .jig-labels [data-level="idle"] {
      color: #ffffff;
      font-weight: 700;
    }
    .interaction[data-strain="low"] #action-fill { background: #e5bb71; }
    #jig-status {
      font-size: 12px;
      color: #d6e2e8;
    }
    .jig-panel[data-tier="medium"] #jig-status { color: #ffd06b; }
    .jig-panel[data-tier="ideal"] #jig-status { color: #54f09d; }
    #jig-hint {
      margin: 0;
      font-size: 11px;
      line-height: 1.3;
      color: rgba(235, 244, 248, 0.86);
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
    move(x, -y);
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
      held.set(event.pointerId, code);
      press(code);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, (event) => {
      const code = held.get(event.pointerId);
      if (!code) return;
      held.delete(event.pointerId);
      release(code);
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && active()) {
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
    for (const code of held.values()) release(code);
    held.clear();
  };
}
