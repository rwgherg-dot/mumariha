import {createJournal} from './82-journal.js?v=lake28b';
import {touchMode} from './89-touch-editor.js?v=swim1';
import {keyName,steeringAdvice} from './71-guidance.js?v=swim1';
import { createForecastUI } from './54-forecast-ui.js?v=swim1';
import { FISH_STOCK, fishDiet, ITEMS } from './20-tackle.js?v=swim1';
const formatWeight = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
export const weight = (mass) => formatWeight.format(mass || 0) + ' кг';

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

// The closed host can serve a separately cached copy of the help page.
// Refresh those paragraphs without touching its activation form.
function updateFishingHelp(document){
  for(const node of document.querySelectorAll('#tutorial-open ~ details p, .bindings dt, #admin-screen p')){
    const value=node.textContent;
    if(value.startsWith('Подводная камера «Омут 7»')){
      const cost=ITEMS['ice-camera'].price.toLocaleString('ru-RU');
      node.textContent='Подводная камера «Омут 7» стоит '+cost+' ₽. Сначала купи любой эхолот. У лунки нажми 3 или «Камера». Монитор встанет слева. Камеру и эхолот можно использовать по очереди.';
    }else if(value.startsWith('Часть рыб пробует')){
      node.textContent='Часть рыб пробует наживку и отходит. Если мелочь разбежалась, рядом может быть щука. Попробуй подходящий балансир или живца. Щука может просто постоять в засаде и уйти.';
    }else if(value.startsWith('При касании дна')){
      node.textContent=value.split(' Если кончик')[0];
    }else if(value.startsWith('Бурить,')){
      node.textContent='Бурение, взмах, подмотка';
    }else if(value.startsWith('Без ручной настройки шанс')){
      node.textContent='Без ручной настройки шанс настоящей поклёвки зависит от удочки. Флажок поднят 2 минуты.';
    }
  }
}

export function createUI(document,adjustDrag=()=>{}) {
  updateFishingHelp(document);
  const find = (id) => document.getElementById(id);
  const forecastUI=createForecastUI(document);
  const site = find('site');
  const game = find('game');
  const hud = find('hud');
  const gearLoad=document.createElement('section');
  gearLoad.className='gear-load-panel'; hide(gearLoad,true);
  const loadHeader=document.createElement('header'),loadTitle=document.createElement('strong');
  const tensionValue=document.createElement('output'),clutch=document.createElement('small');
  loadTitle.textContent='Натяжение';
  loadHeader.append(loadTitle,tensionValue);
  const dial=document.createElement('section'),setting=document.createElement('span');
  dial.className='drag-dial';
  dial.setAttribute('aria-label','Фрикцион');
  function dragButton(step,label){
    const button=document.createElement('button');
    button.type='button';
    button.title=label;
    button.setAttribute('aria-label',label);
    button.textContent=step>0?'+':'−';
    let timer;
    function stop(){clearTimeout(timer);}
    function repeat(){
      if(gearLoad.hidden||!adjustDrag(step))return;
      timer=setTimeout(repeat,130);
    }
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.preventDefault();
      event.stopPropagation();
      button.setPointerCapture(event.pointerId);
      stop();
      if(adjustDrag(step))timer=setTimeout(repeat,350);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,stop);
    window.addEventListener('blur',stop);
    button.addEventListener('click',event=>{if(!event.detail)adjustDrag(step);});
    button.addEventListener('contextmenu',event=>event.preventDefault());
    return button;
  }
  dial.append(dragButton(-1,'Ослабить фрикцион'),setting,dragButton(1,'Затянуть фрикцион'));
  gearLoad.append(loadHeader,clutch,dial);
  const gearLoadRows=Object.entries({rod:'Удилище',reel:'Катушка',line:'Леска',hook:'Крючок'}).map(([id,label])=>{
    const row=document.createElement('div'), head=document.createElement('span'), value=document.createElement('b'), meter=document.createElement('progress');
    head.textContent=label;meter.max=100;meter.value=0;meter.setAttribute('aria-label',label);
    row.append(head,value,meter);gearLoad.append(row);return {id,row,value,meter};
  });
  hud.append(gearLoad);
  const overlay = find('overlay');
  const notice = find('notice');
  const ride=find('ride-status'),motion=find('ride-motion'),lamp=find('ride-light'),lease=find('rental-hint');
  const guideMode=find('guide-mode'),touchStand=find('touch-stand');
  const modeKey='mumariha.guide.v1';
  let driveUntil=0;
  try{
    const saved=localStorage.getItem(modeKey);
    if(['auto','off','full'].includes(saved))guideMode.value=saved;
  }catch{}
  guideMode.onchange=()=>{try{localStorage.setItem(modeKey,guideMode.value);}catch{}};
  function hide(node,hidden){
    if(node.hidden!==hidden)node.hidden=hidden;
  }
  function updateRide({travelMode,vehicleSpeed,headlight,rentalTime}){
    hide(ride,!travelMode&&!rentalTime);
    if(ride.hidden)return;
    const driving=travelMode==='driver';
    hide(motion,!travelMode);
    if(lamp.hasAttribute('hidden')===driving)lamp.toggleAttribute('hidden',!driving);
    hide(lease,!rentalTime);
    text(lease,rentalTime||'');
    if(driving){
      const speed=Math.round(Math.abs(vehicleSpeed)*3.6);
      const gear=vehicleSpeed<-.15?'R':speed?'D':'N';
      text(motion,gear+'   '+speed+' км/ч');
      const state=headlight?'Фары включены':'Фары выключены';
      if(lamp.getAttribute('aria-label')!==state){
        lamp.setAttribute('aria-label',state);
        lamp.classList.toggle('lit',Boolean(headlight));
      }
    }else if(travelMode)text(motion,'Пассажир');
  }
  const action = find('action-title').closest('.interaction');
  const key = find('action-key');
  const title = find('action-title');
  const detail = find('action-detail');
  const value = find('action-value');
  const meter = find('action-meter');
  const fill = find('action-fill');
  const legend = find('tension-legend');
  const drillProgress = find('drill-progress');
  const fishCount = find('fish-count');
  const fishWeight = find('fish-weight');
  const heatLabel = find('heat-label');
  const heat = find('warmth');
  const heatNumber = find('heat-number');
  const clock = find('lake-clock');
  const weatherLabel = find('weather-label');
  const pauseWeather = find('pause-weather');
  const touchUse = find('touch-use');
  const touchPickup=find('touch-pickup');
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
   const screens = new Map(['loading', 'start', 'pause', 'admin', 'settings', 'graphics', 'tutorial', 'account', 'records', 'catch', 'journal', 'fish', 'gear', 'drink', 'actions', 'rooms', 'market', 'holiday', 'cafe', 'rental', 'mapshop', 'specimen']
    .map((name) => [name, find(name === 'loading' ? name : name + '-screen')]));
  let noticeUntil = 0;
  let lastPhase = '';
  let lastTravel = null;

  const touchStrike = find('touch-strike');
  touchStrike.textContent = 'Взмах';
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

  function toast(message, duration = 3600, kind = '') {
    if (!message) return;
    notice.dataset.kind=kind;
    notice.hidden = false;
    text(notice, message);
    noticeUntil = performance.now() + duration;
  }

  function showTouchAction(button, target) {
    const visible = Boolean(target?.code);
    if (button.hidden === visible) button.hidden = !visible;
    if (!visible) return;
    if (button.dataset.action !== target.code) button.dataset.action = target.code;
    text(button, target.label);
  }

  function draw(fishing, warmth, weather, context) {
    const { nearHole, tension = 0 } = fishing;
    // The rod and the fish are the only cues. Keep the HUD identical through a take.
    const phase = fishing.phase === 'bite' ? 'waiting' : fishing.phase;
    touchMode(phase,context.travelMode);
    hide(gearLoad,phase!=='reeling'||!fishing.gearLoads);
    if(!gearLoad.hidden) {
      text(tensionValue,Math.round(tension*100)+'%');
      text(setting,fishing.dragPercent+'%');
      const slipping=fishing.dragSpeed>.04;
      const mode=slipping?'slip':fishing.strainPart?'over':tension<fishing.tensionLimits.low?'slack':'normal';
      if(gearLoad.dataset.mode!==mode)gearLoad.dataset.mode=mode;
      text(clutch,slipping?'Фрикцион · '+fishing.dragSpeed.toFixed(2).replace('.',',')+' м/с':
        mode==='over'?'Перегрузка · отпусти':mode==='slack'?'Слабина · подмотай':'Фрикцион держит');
    }
    if(!gearLoad.hidden) for(const {id,row,value,meter} of gearLoadRows){
      const n=Math.round((fishing.gearLoads[id]||0)*100);text(value,n+'%');
      const level=n>=95?'danger':n>=75?'warn':'safe';
      if(row.dataset.level!==level)row.dataset.level=level;
      if(meter.value!==Math.min(100,n))meter.value=Math.min(100,n);
      if(row.dataset.over!==String(n>=100))row.dataset.over=String(n>=100);
    }
    const seated = Boolean(fishing.seated);
    const isTouch = hud.classList.contains('is-touch');
    hide(touchHeadlight,!(isTouch && context.travelMode === 'driver'));
    const lightState=String(Boolean(context.headlight));
    if(touchHeadlight.getAttribute('aria-pressed')!==lightState)touchHeadlight.setAttribute('aria-pressed',lightState);
    text(touchHeadlight, context.headlight ? 'Фары: вкл' : 'Фары: выкл');
    const showHitch = isTouch && context.canHitch;
    if (touchHitch.hidden === showHitch) touchHitch.hidden = !showHitch;
    if(showHitch)text(touchHitch,context.tow==='vehicle'?'Отцепить корыто':'Прицепить корыто');
    const target=context.touchTarget;
    const full=guideMode.value==='full',quiet=guideMode.value==='off';
    const passive=phase==='idle'||Boolean(context.travelMode);
    updateRide(context);
    hide(touchPickup,!isTouch||context.piloting||!!context.travelMode||
      !['idle','seated'].includes(phase)||!(context.aimedIceFish||fishing.nearIceFish));
    hide(touchStand,!(isTouch&&phase==='seated'&&target?.code!=='KeyR'&&target?.secondary?.code!=='KeyR'&&!context.travelMode));
    const limits = fishing.tensionLimits;
    const strain = phase === 'reeling' && limits
      ? (fishing.strainPart || tension >= limits.high - .05 ? 'high' : tension < limits.low ? 'low' : '') : '';
    let label, headline, hint, amount = '', progress;
    let suppress=Boolean(context.piloting);
    if (context.travelMode) {
      if(lastTravel!==context.travelMode)driveUntil=performance.now()+7000;
      const moving=context.travelMode==='driver'?!context.vehicleStopped:Math.abs(context.vehicleSpeed)>.38;
      headline=steeringAdvice(context.travelMode,moving,isTouch);
      if(context.travelMode==='driver'&&context.canHitch)
        headline=(isTouch?'':'G  ')+(context.tow==='vehicle'?'Отцепить корыто':'Прицепить корыто');
      else suppress=!full&&performance.now()>driveUntil;
    } else if (context.trader==='tree') {
      label='E';
      headline=target?.label;
      hint=context.holidayHint;
    } else if(context.trader==='door'||context.trader==='cafe'){
      label='E';headline=target?.label;hint='';
    } else if(context.trader==='rental'){
      label='E';headline=context.rentalLabel;hint=context.rentalInfo;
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
      headline = 'Бурим · '+fishing.diameter+' мм';
      hint = isTouch ? 'Удерживай «Бурить» до конца шкалы' : 'Удерживай Пробел. E — отмена';
      progress = fishing.progress;
      amount = Math.round(progress * 100) + '%';
    } else if (phase === 'clearing') {
      headline = 'Расчищаем лунку';
      hint = 'Убираем снег и шугу';
      progress = fishing.progress;
      amount = Math.round(progress * 100) + '%';
    } else if (phase === 'waiting') {
      headline=fishing.lineReady ? 'Ожидаем поклёвку'
        : fishing.lineStage==='bottom' ? 'Приманка коснулась дна'
        : fishing.lineStage==='raising' ? 'Приманка поднимается'
        : fishing.lineStage==='settling' ? 'Приманка выравнивается'
        : 'Приманка опускается';
      if(fishing.lineReady){
        const mode=fishing.technique;
        headline=fishing.jigPause?'Пауза · '+fishing.jigSeconds.toFixed(1).replace('.',',')+' с':
          fishing.jigRunning?mode+' · проводка':'Проводка · '+mode;
        hint=fishing.manualJig?(isTouch?'Удерживай «Играть» для подъёма':'C · подъём   2 · смена проводки'):
          (isTouch?'«Играть» один раз или удерживай':'C · играть или удерживать   2 · сменить');
      }else hint='Дождись остановки приманки';
      amount=fishing.lineDepth.toFixed(1).replace('.',',')+' / '+fishing.lineBottom.toFixed(1).replace('.',',')+' м';
    } else if (phase === 'holding') {
      label=keyName(target?.code);
      headline=target?.label || fishing.heldFish?.name;
      hint=target?.help || '';
      if(!isTouch&&target?.secondary)hint+=seated?' · R — встать с рыбой':' · V — на лёд';
      amount = weight(fishing.heldFish?.massKg);
    } else if ((phase==='idle'||phase==='seated')&&(context.aimedIceFish||fishing.nearIceFish)) {
      const pickup=context.aimedIceFish||fishing.nearIceFish;
      label = 'V';
      headline = pickup.name;
      hint = !isTouch&&fishing.nearTipUp ? 'Поднять рыбу · T — жерлица' : 'Поднять рыбу';
      amount = weight(pickup.massKg);
    } else if (phase === 'reeling') {
      label = fishing.landing ? '' : 'Пробел';
      if (fishing.landing) {
        headline = 'Рыба у лунки';
        hint = 'Поднимаем рыбу в руки';
      } else if (strain === 'high') {
        headline = ({
          hook:'Крючок на пределе', rod:'Удилище на пределе', reel:'Катушка на пределе',
          tipUp:'Жерлица на пределе',
        })[fishing.strainPart] || 'Леска натянута';
        hint = fishing.handPull!=null?'Сделай паузу, пока рыба тянет':fishing.reelHeld ? 'Отпусти и дай рыбе уйти глубже' : 'Дождись ослабления рывка';
      } else {
        headline = strain === 'low' ? 'Леска провисла' : 'Вываживание';
        hint = isTouch ? 'Удерживай «Подматывать»' : 'Удерживай для подмотки';
        if (fishing.tipUpLoad != null) {
          if (!strain) headline='Жерлица · '+Math.round(fishing.tipUpLoad*100)+'% нагрузки';
          hint=isTouch?'Каждое нажатие «Потянуть» — один перехват':'Нажимай пробел для каждого перехвата';
        }
      }
      amount = fishing.landing ? '' : (fishing.fishDepth || 0).toFixed(1).replace('.', ',') + ' м';
      progress = fishing.landing ? undefined : tension;

    } else if (fishing.snowBlocked&&!fishing.nearTipUp) {
      label = 'E';
      headline = 'Лунку замело';
      hint = 'Расчисти её, чтобы вернуться к рыбалке';
      amount = Math.round((nearHole?.snow ?? fishing.activeHole?.snow ?? 0) * 100) + '%';
    } else if (fishing.nearTipUp?.ready || fishing.nearTipUp?.biting) {
      label = 'T';
      headline = 'Поднялся флажок';
      hint = 'Жерлица';
    } else if (fishing.nearTipUp) {
      label = 'T';
      headline = 'Жерлица установлена';
      const seconds=Math.ceil(fishing.nearTipUp.remaining);
      hint = isTouch?'До проверки клёва':'Снять жерлицу · до проверки клёва';
      amount = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    } else if (nearHole || phase === 'seated') {
      label=keyName(target?.code);
      headline=target?.label||target?.help;
      hint=target?.help?(target.code?target.help:''):isTouch?'':[
        target?.secondary?'T  Жерлица':'',target?.feed?'C  Прикормить':'',seated?'R  Встать':'R  Сесть'
      ].filter(Boolean).join('   ·   ');
    } else {
      label=keyName(target?.code);
      headline=target?.label||target?.help;
      hint=target?.code?target.help:'';
      if(target?.code==='KeyM'){
        headline='Сесть на снегоход';
        hint=target.secondary?.code==='KeyL'?'L  '+(context.headlight?'Выключить фару':'Включить фару'):'После остановки можно слезть';
      }
      if(target?.code==='KeyQ'&&target.secondary&&!isTouch)hint='G  '+target.secondary.label;
      if(target?.code==='KeyE'&&!isTouch){headline=target.help;hint='';}
    }

    const lineDown = phase === 'waiting';
    if(isTouch&&passive&&!context.travelMode&&target?.code){
      // The primary touch button already names the action.
      if(target.code==='KeyE'&&!context.trader&&!fishing.snowBlocked)headline='Бур · '+fishing.diameter+' мм';
      else if(hint)headline=hint;
      else if(!full) suppress=true;
      hint='';
    }
    if(!isTouch&&phase==='holding')hint=(hint||'')+' · F8 — фото';
    if(isTouch&&phase==='holding'){
      headline=fishing.heldFish?.name||'Улов';
      if(!full&&context.nearSled&&!seated)hint='';
    }
    if(isTouch&&phase==='seated'&&target?.code==='KeyF'){
      if(full)headline='Забрось снасть или поставь жерлицу';
      else suppress=true;
    }
    if(fishing.lip){
      const lip=fishing.lip;
      label=isTouch?'':'E';
      headline=lip.turn<1?'Рыба поперёк лунки · '+Math.round(lip.turn*100)+'%':'Голова в лунке';
      hint=lip.turn<1?(isTouch?'Веди джойстик ':'Веди удочку ')+(lip.side>0?'влево':'вправо'):lip.heavy?(isTouch?'Подбери багориком':'E · Багорик'):'Подъём';
      if(lip.tight){
        headline='Лунка мала · '+fishing.diameter+' / '+lip.required+' мм';
        hint=isTouch?'Расшири лунку пешнёй':'E · Расширить пешнёй';
      }
      suppress=false;
    }
    if(!fishing.lip&&full&&phase==='reeling'&&!strain&&!fishing.landing&&Math.abs(fishing.fishSide)>.35){
      const left=fishing.fishSide>0;
      hint+=(isTouch?' · Джойстик '+(left?'влево':'вправо'):' · '+(left?'A  Влево':'D  Вправо'));
    }
    if(full&&phase==='idle'&&!context.trader&&target?.code==='KeyE'&&!fishing.snowBlocked&&!isTouch)
      hint='F7 · Ø '+fishing.diameter+' мм · затем удерживай Пробел'+(target.secondary?.code==='KeyG'?'   ·   G  Отпустить верёвку':'');
    if(target?.bearing){
      if(phase==='holding'){
        headline='Корыто '+target.bearing;
        hint=isTouch?'Донеси улов до корыта':'V  Положить на лёд';
        label='';
      }else headline+=' '+target.bearing;
    }
    const assist=passive||phase==='seated'||phase==='holding';
    action.classList.toggle('compact-guide',assist);
    if(quiet&&!assist){label='';hint='';}
    hide(action,suppress||!headline||(quiet&&assist));
    const method=find('touch-technique'),boxButton=find('touch-box');
    hide(method,!isTouch||phase!=='waiting');
    if(!method.hidden)text(method,'↻ '+fishing.technique);
    hide(boxButton,!isTouch||!context.inventory.box||phase!=='seated'||Boolean(context.travelMode));
    hide(touchStrike,!isTouch || !lineDown);
    hide(touchDepth,!isTouch || !lineDown);
    hide(touchDepthDown,!isTouch || !lineDown);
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

    hide(key,!label || isTouch);
    text(key,label||'');
    text(title,headline||'');
    text(detail,hint||'');
    text(value, amount);
    hide(meter,progress === undefined);
    const fighting=phase==='reeling' && !fishing.landing;
    hide(legend,!fighting);
    if(fighting) {
      text(legend.children[1],'Натяжение · '+Math.round(tension*100)+'%');
      meter.style.setProperty('--low',(limits.low*100)+'%');
      meter.style.setProperty('--high',(limits.high*100)+'%');
      meter.style.setProperty('--pull',(tension*100)+'%');
    }
    hide(drillProgress,phase !== 'drilling');
    if (phase === 'drilling') drillProgress.value = progress;
    if (progress !== undefined) {
      fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')';
      if(action.dataset.strain!==strain)action.dataset.strain = strain;
    }
    text(fishCount, String(fishing.catchCount || 0));
    text(fishWeight, weight(fishing.totalMassKg));
    const seconds=Math.ceil(context.insulated||0);
    text(heatLabel,seconds?'Тепло '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Тепло');
    const shownWarmth=Math.round(warmth*100)/100;
    if(heat.value!==shownWarmth)heat.value=shownWarmth;
    const percent = Math.round(warmth * 100) + '%';
    if (heatNumber.textContent !== percent) {
      text(heat, percent);
      text(heatNumber, percent);
      heat.parentElement.style.setProperty('--heat', percent);
    }
    const minutes = weather?.time ?? 480;
    const time = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    const weatherText = (weather?.label || 'Морозное утро') + ' · ' + time;
    text(clock, time);
    text(weatherLabel, weather?.label || 'Морозное утро');
    if(pauseWeather)text(pauseWeather, weatherText);
    if (!notice.hidden && (performance.now() >= noticeUntil || (phase==='reeling' && notice.dataset.kind==='tipup-bite' && fishing.handPull!=null))) notice.hidden = true;
  }

  function updateGear(equipment, near, busy) {
    text(find('gear-detail'), busy ? 'Закончи рыбалку перед сменой снаряжения.' :
      near ? 'Нажми на предмет, чтобы взять его или положить обратно.' : 'Подойди к корыту, чтобы взять снасти.');
    for (const button of gearButtons) {
      const item = button.dataset.item;
      button.disabled = !near || busy;
      text(button.querySelector('small'), equipment.inventory[item] ? 'При себе' : 'В корыте');
    }
    find('take-all').disabled = !near || busy || Object.values(equipment.inventory).every(Boolean);
    find('rope').disabled = busy || !near && !equipment.attached;
    text(find('rope'), equipment.attached ? 'Отпустить верёвку' : 'Взять верёвку');
  }

  function showFishList(list, entries) {
    list.replaceChildren(...entries.map((fish) => {
      const row = document.createElement('li');
      const label = document.createElement('strong');
      const details = document.createElement('span');
      text(label, fish.rarity ? fish.name + ' · ' + fish.rarity : fish.name);
      text(details, weight(fish.massKg));
      row.append(label, details);
      return row;
    }));
  }

  function renderSession(items,state) {
    const pending=[];
    if(state.heldFish)pending.push('В руках — '+state.heldFish.name.toLowerCase());
    if(state.iceFishCount)pending.push('На льду — '+state.iceFishCount+' шт.');
    if(state.phase==='reeling')pending.push('Рыба на крючке');
    if(state.tipUpCount)pending.push('Жерлиц на льду — '+state.tipUpCount);
    const note=find('session-pending');
    note.hidden=!pending.length;
    text(note,pending.length?pending.join(' · ')+'. В новую сессию перейдёт только улов в корыте.':'');
    find('again').hidden=false;
    find('session-confirm').hidden=true;
    const total = items.reduce((sum, fish) => sum + fish.massKg, 0);
    text(find('session-total'), items.length ? items.length + ' шт. · ' + weight(total) : 'В этой сессии в корыто ещё не положили рыбу.');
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
  const renderJournal=createJournal(document,weight);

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

  // On a hybrid device prefer the most recent deliberate input.
  const coarse=matchMedia('(pointer: coarse)');
  hud.classList.toggle('is-touch',coarse.matches||(!matchMedia('(pointer: fine)').matches&&navigator.maxTouchPoints>0));
  function useKeyboard(){
    if(movePointer===null&&lookPointer===null&&!held.size)hud.classList.remove('is-touch');
  }
  window.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen')hud.classList.add('is-touch');
    else if(event.pointerType==='mouse'&&!touchControls.contains(event.target))useKeyboard();
  },{capture:true,passive:true});
  window.addEventListener('keydown',event=>{
    if(!event.repeat&&active()&&['KeyW','KeyA','KeyS','KeyD','KeyF','KeyE','KeyQ','Tab'].includes(event.code))useKeyboard();
  });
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

  // Touch buttons respond on press so that holding the brake or reel works.
  // When the HUD disappears Chrome can deliver the resulting click to the
  // control now under that finger. Consume only that gesture's click.
  let releasePoint=null;
  window.addEventListener('pointerdown',()=>{releasePoint=null;},true);
  window.addEventListener('pointerup',event=>{
    if(!event.target.closest?.('[data-action]'))return;
    releasePoint={id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp};
  },true);
  window.addEventListener('click',event=>{
    const p=releasePoint;
    if(!p||!event.detail||event.timeStamp-p.time>650)return;
    if(event.pointerId>0?event.pointerId!==p.id:Math.hypot(event.clientX-p.x,event.clientY-p.y)>5)return;
    releasePoint=null;
    event.preventDefault();
    event.stopImmediatePropagation();
  },true);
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

