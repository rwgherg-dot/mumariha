import { mobile } from './66-mobile.js';
import { TREE_DETAIL_MAX, TREE_BLEND_START } from './112-forest-views.js?v=treeRange1';
import { createFrameBudget } from './99-frame-budget.js';
import { Quaternion, Vector3, MathUtils } from 'three';
import { createFilmCamera } from './55-cinematic-winter.js?v=mobilePerf2';
import { SNOW_QUALITY } from './52-snowfall.js?v=mobilePerf2';
import { createWinterPost } from './47-winter-post.js?v=night1';

const storageKey = 'mumariha.graphics.v1';

// A preset changes rendering cost without changing the player's view or FPS preference.
const presets = {
  fast:   { scale: 50, distance: 400,  shadows: 0,    aa: 0, filtering: 1, detail: 0, reflections: 0, trees: 50,  snow: 25, snowQuality: 0 },
  medium: { scale: 70, distance: 800,  shadows: 0,    aa: 0, filtering: 2, detail: 1, reflections: 0, trees: 75,  snow: 50, snowQuality: 1 },
  high:   { scale: 85, distance: 1200, shadows: 1024, aa: 1, filtering: 4, detail: 1, reflections: 1, trees: 90,  snow: 75, snowQuality: 2 },
  max:    { scale: 100,distance: 2000, shadows: 2048, aa: 1, filtering: 8, detail: 1, reflections: 1, trees: 100, snow: 100, snowQuality: 2 },
};
for (const preset of Object.values(presets)) Object.assign(preset, { extreme: 0, adaptive: 0, shaders: 0 });
if (mobile) Object.assign(presets.fast, { adaptive: 1, distance: 300, trees: 40 });
presets.extreme = {
  ...presets.max, snowQuality: 3, extreme: 1, adaptive: 1, shaders: mobile ? 1 : 2,
  shadows: mobile ? 1024 : 2048, filtering: mobile ? 4 : 8,
};
const cinemaDefaults = {
  cinematic:0, ice:100,
  haze:65, bloom:70, shafts:95, sharp:25, film:0, portrait:0, focus:0,
};
for (const preset of Object.values(presets)) Object.assign(preset,cinemaDefaults);
const previousSuper = {
  ...presets.extreme, cinematic:1, scale:mobile?70:100, trees:mobile?75:100,
  distance:mobile?1000:2000, snowQuality:mobile?2:3,
};
presets.super = {
  ...presets.max, cinematic:1, extreme:1, adaptive:0, shaders:2,
  snowQuality:3, ice:100, haze:100,
  shafts:150, bloom:150, sharp:100,
};
// Old manual profiles inherit conservative device defaults for the new controls.
const extra={
  targetFPS:mobile?0:48, pixels:mobile?1200:0, stream:mobile?3:0, relief:125,
  textures:1, woods:0, nearTrees:1, treeDetailDistance:0, distantFlakes:1, litSnow:1, tracks:3500,
  villageLights:2, npcRange:0, npcHz:0, shadowHz:0, liveSonar:1
};
for(const preset of Object.values(presets)) Object.assign(preset,extra);
const economy={textures:0,litSnow:0,nearTrees:0,relief:65,stream:3,woods:300,
  tracks:750,npcRange:120,npcHz:15,distantFlakes:0,shadowHz:15,liveSonar:0};
Object.assign(presets.fast,economy);
if(mobile)Object.assign(presets.medium,{stream:3,relief:95,woods:500,npcRange:200,npcHz:20,shadowHz:20,litSnow:0,tracks:1500});
presets.phone={...presets.fast,scale:45,adaptive:1,distance:200,trees:30,snow:15,
  targetFPS:30,pixels:600,stream:2,woods:150,tracks:300,villageLights:0,npcRange:65,npcHz:10};
presets.auto={...presets.medium,adaptive:1,targetFPS:0,scale:mobile?80:95,
  pixels:mobile?900:2000,distance:mobile?500:1000,stream:2,relief:mobile?65:95,
  woods:mobile?300:500,trees:mobile?60:75,snow:40,tracks:750,villageLights:1,
  npcRange:120,npcHz:20,shadowHz:20,litSnow:1};
const forestPresets=['high','max','extreme','super'];
for(const key of forestPresets)presets[key].nearTrees=2;
// Automatic quality starts with the lightweight forest on phones and
// standard trees on desktop. Realistic trees remain an explicit choice.
if(mobile)presets.auto.nearTrees=presets.medium.nearTrees=0;
const defaults = { ...presets[mobile ? 'auto' : 'max'], brightness: 105, fov: 52, limit: 0, counter: 1 };
const toggle = [[0, 'Выкл.'], [1, 'Вкл.']];
const rate=[[0,'Каждый кадр'],[10,'10 Гц'],[15,'15 Гц'],[20,'20 Гц'],[30,'30 Гц']];
const groups = [
  ['Разрешение 3D', [
    ['adaptive', 'Режим', [[0,'Вручную'],[1,'Авто по FPS']]],
    ['scale', 'Масштаб', { min: 35, max: 100, step: 5, unit: '%' }],
    ['targetFPS','Цель для авто',[[0,'По экрану · до 120'],[24,'24 FPS'],[30,'30 FPS'],[45,'45 FPS'],[48,'48 FPS'],[60,'60 FPS'],[90,'90 FPS'],[120,'120 FPS']]],
    ['pixels','Максимум пикселей',[[0,'Без лимита'],[400,'0,4 Мп'],[600,'0,6 Мп'],[900,'0,9 Мп'],[1200,'1,2 Мп'],[2000,'2 Мп']]],
  ]],
  ['Экран и частота кадров', [
    ['limit', 'Лимит FPS', [[0, 'Без лимита'], [30, '30'], [45, '45'], [60, '60'], [90, '90'], [120, '120']]],
    ['counter', 'Счётчик FPS', toggle],
    ['brightness', 'Яркость', { min: 60, max: 160, step: 5, unit: '%' }],
    ['fov', 'Угол обзора', { min: 40, max: 90, step: 1, unit: '°' }],
  ]],
  ['Обзор и лес', [
    ['distance', 'Дальность обзора', { min: 200, max: 2000, step: 100, unit: ' м' }],
    ['woods','Дальность леса',[[0,'По обзору'],...[150,300,500,800,1000,1200,1500,2000].map(m=>[m,m+' м'])]],
    ['treeDetailDistance','Дальность детальных деревьев',{min:0,max:TREE_DETAIL_MAX,step:10,unit:' м'}],
    ['trees', 'Густота леса', { min: 25, max: 100, step: 5, unit: '%' }],
    ['nearTrees','Модели деревьев',[[0,'Лёгкие'],[1,'Обычные'],[2,'Реалистичные']]],
  ]],
  ['Снегопад', [
    ['snowQuality', 'Качество снега', SNOW_QUALITY.map((label,i)=>[i,label])],
    ['snow', 'Количество снежинок', { min: 0, max: 100, step: 5, unit: '%' }],
    ['distantFlakes','Дальний снегопад',toggle],
    ['litSnow','Снежинки в свете фар',toggle],
  ]],
  ['Лёд и рельеф', [
    ['textures',mobile?'Текстуры льда':'Текстуры снега и льда',[[0,'Лёгкие'],[1,'Полные 1K']]],
    ['detail', 'Рельеф льда и снега', toggle],
    ['relief','Дальность детализации',[[45,'45 м'],[65,'65 м'],[95,'95 м'],[125,'125 м']]],
    ['tracks','Следы ботинок',[[0,'Выкл.'],[300,'300'],[750,'750'],[1500,'1 500'],[3500,'3 500']]],
    ['stream','Загрузка участков за кадр',[[1,'1'],[2,'2'],[3,'3'],[6,'6'],[0,'Без лимита']]],
  ]],
  ['Свет и тени', [
    ['villageLights','Освещение базы',[[0,'Только вывески'],[1,'Основное'],[2,'Полное']]],
    ['shadows', 'Качество теней', [[0, 'Выкл.'], [512, 'Низкое'], [1024, 'Среднее'], [2048, mobile?'Высокое · до 1024':'Высокое']]],
    ['shadowHz','Обновление теней',rate],
    ['reflections', 'Отражения неба', toggle],
  ]],
  ['Качество изображения', [
    ['aa', 'Сглаживание MSAA', toggle],
    ['filtering', 'Чёткость текстур вдали', [[1, '1×'], [2, '2×'], [4, '4×'], [8, '8×']]],
    ['shaders', 'Эффекты освещения', [[0, 'Выкл.'], [1, 'Сияние'], [2, 'Ультра']]],
    ['extreme', 'Эффекты «Экстрим»', toggle],
  ]],
  ['Рыбаки и эхолот', [
    ['npcRange','Видимость рыбаков базы',[[0,'По обзору'],[65,'65 м'],[120,'120 м'],[200,'200 м']]],
    ['npcHz','Анимация рыбаков',rate],
    ['liveSonar','Экран эхолота на льду',[[0,'Только панель'],[1,'Дублировать в 3D']]],
  ]],
  ['Супер экстрим', [
    ['cinematic', 'Северная зима', toggle],
    ['ice', 'Глубина льда', {min:0,max:100,step:5,unit:'%'}],
    ['haze', 'Дымка', {min:0,max:100,step:5,unit:'%'}],
    ['shafts', 'Световые лучи', {min:0,max:150,step:5,unit:'%'}],
    ['bloom', 'Свечение', {min:0,max:150,step:5,unit:'%'}],
    ['sharp', 'Резкость', {min:0,max:100,step:5,unit:'%'}],
  ]],
  ['Съёмка · Alt + U', [
    ['film', 'Камера', [[0,'Обычная'],[1,'Плавная'],[2,'У поверхности']]],
    ['portrait', 'Формат кадра', [[0,'Весь экран'],[1,'Вертикальный 9:16']]],
    ['focus', 'Фокус по центру', [[0,'Выкл.'],[1,'Мягкий'],[2,'Портретный']]],
  ]],
];

export function createGraphics(onChange) {
  const find = id => document.getElementById(id);
  const preset = find('graphics-preset');
  const controls = find('graphics-controls');
  const counter = find('graphics-fps');
  const status = find('graphics-status');
  const resolution = find('graphics-resolution');
  const resolutionHint = find('graphics-resolution-hint');
  const nativeButton = find('graphics-native');
  const settings = { ...defaults };
  const fields = [];
  let extendedView=false;
  const filmCamera = createFilmCamera();
  let saved, persistent = true;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); }
  catch { saved = null; }

  // Old profiles included counter:0 even when only quality was changed.
  // Enable the new HUD once, then remember the player's choice.
  if (saved && !saved.fpsHudVersion) delete saved.counter;
  // Upgrade only exact legacy presets, preserving custom configurations.
  if(saved && Object.entries(previousSuper).every(([key,value])=>saved[key]===value)){
    Object.assign(saved,presets.super);
  }
  if(saved){
    const legacy=Object.values(presets).find(p=>Object.keys(p).every(k=>k in extra||saved[k]===p[k]));
    if(legacy)for(const key in extra)if(saved[key]===undefined)saved[key]=legacy[key];
  }
  // Keep old custom choices. Only migrate unmodified named presets.
  if(saved&&!saved.manualMode&&(saved.forestVersion||0)<4){
    const sameExceptTrees=preset=>Object.entries(preset).every(
      ([key,value])=>key==='nearTrees'||saved[key]===value);
    if(sameExceptTrees(presets.auto)){
      if(saved.nearTrees===2 || (mobile&&!saved.forestVersion&&saved.nearTrees===1))
        saved.nearTrees=presets.auto.nearTrees;
    }else if(saved.nearTrees===1 && (saved.forestVersion||0)<2){
      if(forestPresets.some(key=>sameExceptTrees(presets[key])))saved.nearTrees=2;
      else if(mobile&&!saved.forestVersion&&sameExceptTrees(presets.medium))saved.nearTrees=0;
    }
  }
  // Upgrade already-saved Extreme profiles without changing other presets.
  if (saved?.extreme === 1 && saved.shaders === undefined) settings.shaders = presets.extreme.shaders;
  if (saved && saved.snowQuality === undefined) settings.snowQuality = saved.extreme === 1 ? 3 : 0;
  let post = null, postKey = '';
  let eyeLight=0, exposureAt=0;
  const eyeDirection=new Vector3(), beamDelta=new Vector3();
  function nightExposure(game,view,now) {
    const night=1-game.world.postLight.day;
    const transport=game.transport;
    let target=0;
    const light=transport?.headlightLevel??0;
    if(night>.001&&light>0){
      if(transport.mode()==='driver'){
        target=1;
      }else{
        // Adapt while looking at the illuminated snow near the parked sled.
        const p=transport.vehiclePosition,yaw=transport.vehicleYaw;
        if(p){
          beamDelta.set(p.x+Math.sin(yaw)*8,p.y+.10,p.z+Math.cos(yaw)*8).sub(view.position);
          const d=beamDelta.length();
          if(d>.1&&d<24){
            view.getWorldDirection(eyeDirection);
            const facing=MathUtils.smoothstep(beamDelta.multiplyScalar(1/d).dot(eyeDirection),.2,.72);
            target=.85*facing*(1-MathUtils.smoothstep(d,6,24));
          }
        }
      }
    }
    // Adapt to sustained light, not individual engine beats. Only the beam
    // and nearby objects should pulse, never the entire night sky.
    if(target)target*=Math.pow(light,.35);
    const dt=exposureAt?Math.min(.25,Math.max(0,(now-exposureAt)/1000)):1/60;
    exposureAt=now;
    // Rapid constriction; gradual dark adaptation, measured in actual seconds.
    eyeLight=MathUtils.damp(eyeLight,target,target>eyeLight?5.5:1.35,dt);
    return 1-.68*eyeLight*night*night;
  }

  for (const [title, rows] of groups) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title;
    group.append(legend);
    for (const [key, name, spec] of rows) {
      const row = document.createElement('div');
      row.className = 'graphics-row';
      const label = document.createElement('label');
      const caption = document.createTextNode(name);
      label.append(caption);
      const select = Array.isArray(spec);
      const input = document.createElement(select ? 'select' : 'input');
      input.id = label.htmlFor = 'graphics-' + key;
      const value = saved?.[key];
      let syncOutput, hint;
      if (select) {
        for (const [number, text] of spec) input.add(new Option(text, number));
        if (spec.some(([number]) => value === number)) settings[key] = value;
      } else {
        const { min, max, step, unit } = spec;
        Object.assign(input, { type: 'range', min, max, step });
        if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0) settings[key] = value;
        const output = document.createElement('output');
        output.setAttribute('for', input.id);
        label.append(output);
        if(key==='treeDetailDistance'){
          row.classList.add('tree-detail');
          hint=document.createElement('small');
          hint.id='graphics-tree-detail-hint';
          input.setAttribute('aria-describedby',hint.id);
        }
        syncOutput=()=>{
          const distance=Number(input.value);
          output.value=hint&&!distance?'Авто':input.value+unit;
          if(!hint)return;
          input.setAttribute('aria-valuetext',output.value);
          hint.textContent=distance
            ? 'С '+distance*TREE_BLEND_START+' до '+distance+' м объёмные ветки плавно сменяются упрощённой кроной.'+
              (distance>=60?' В густом лесу может снизиться FPS.':'')
            : 'Авто учитывает устройство и густоту леса. Для фиксированной дальности выбери расстояние в метрах.';
        };
        input.addEventListener('input',syncOutput);
      }
      input.addEventListener('change', () => {
        settings[key] = Number(input.value);
        // The camera far plane and distance haze must actually reach the
        // forest. Only an explicit change here can extend the player's view.
        extendedView=key==='woods' && settings.woods>settings.distance;
        if(extendedView)settings.distance=settings.woods;
        if(key==='adaptive')manualMode=!settings.adaptive;
        if (key==='cinematic' && settings.cinematic) {
          settings.extreme=1;
          settings.shaders ||= presets.super.shaders;
          settings.reflections=1;
        }
        if (key==='extreme' && !settings.extreme) settings.cinematic=0;
        commit(key === "counter");
      });
      fields.push(() => {
        if (key in cinemaDefaults && key !== 'cinematic') {
          input.disabled = !settings.cinematic || (!settings.shaders && ['sharp','bloom','shafts','focus'].includes(key));
        }
        if(key==='targetFPS'||key==='pixels')row.hidden=input.disabled=!settings.adaptive;
        if(key==='scale')caption.data=settings.adaptive?'Макс. масштаб':'Масштаб';
        if(key==='shadowHz')input.disabled=!settings.shadows;
        if(key==='distantFlakes')input.disabled=!settings.snowQuality||!settings.snow;
        if(key==='litSnow')input.disabled=!settings.snow;
        input.value = settings[key];
        syncOutput?.();
      });
      row.append(label, input);
      if(hint)row.append(hint);
      group.append(row);
    }
    controls.append(group);
  }

  if (!settings.extreme) settings.cinematic = 0;
  let manualMode=!settings.adaptive && saved?.manualMode===true;
  const initialAA = settings.aa;
  const budget=createFrameBudget();
  document.addEventListener('visibilitychange',()=>{
    budget.restart();
    slowFrames=drawGap=lastDraw=worst=frames=0;
    sampleStart=performance.now();
  });
  const previousView=new Quaternion();
  const shadowView={padding:0,shadowRadius:96};
  // This layer never gets serialized or fed back into a preset.
  let runtime=Object.create(settings);
  let nextShadow=0,viewAt=0,motionUntil=0,appliedLevel=-1,appliedMotion=false;
  // Emergency reductions belong exclusively to automatic mode.
  let rescue=false,slowFrames=0,stableMs=0,rescues=0;
  let drawGap=0,lastFps=0,lastWorst=0,worst=0,lastDraw=0;
  // Manual profiles stored before the distance slider used automatic LOD.
  let manual=saved?.beforeAuto?{treeDetailDistance:0,...saved.beforeAuto}:null;
  // Accept only persisted values supported by the current controls.
  if(!manual || !groups.every(([,rows])=>rows.every(([key,,spec])=>{
    if(!Object.hasOwn(presets.auto,key))return true;
    const value=manual[key];
    return Array.isArray(spec)?spec.some(([n])=>value===n):Number.isInteger(value)&&
      value>=spec.min&&value<=spec.max&&(value-spec.min)%spec.step===0;
  })))manual=null;
  function restoreQuality(source) {
    for(const key of Object.keys(presets.auto))settings[key]=source[key];
  }
  function adjustWork(game,view,now) {
    const level=rescue?5:budget.level;
    const dt=(now-viewAt)*.001;
    if(dt>0 && dt<.25 && Math.abs(view.quaternion.dot(previousView))<Math.cos(.6*dt))
      motionUntil=now+320;
    previousView.copy(view.quaternion);
    viewAt=now;
    const riding=game.transport.mode()==='driver' &&
      (Math.abs(game.transport.getVehicleThrottle())>.08 || Math.abs(game.transport.getVehicleSpeed())>.45);
    const moving=riding || now<motionUntil;
    runtime.targetFPS=budget.target(settings);
    if(appliedLevel===level && moving===appliedMotion)return;
    const wasLevel=appliedLevel;
    appliedLevel=level;
    appliedMotion=moving;
    runtime.stream=level>=2||moving ? 1 : mobile?Math.min(settings.stream||2,2):settings.stream;
    runtime.relief=Math.min(settings.relief,level>=4?22:mobile?45:level>=2?65:125);
    runtime.flakeBudget=[1,.88,.68,.5,.32,.18][level]*(moving?.54:1);
    game.world.setSnowAmount(settings.snow,settings.snowQuality,runtime);
    if(wasLevel!==level){
      runtime.npcHz=level>=2?Math.min(settings.npcHz||60,level>=4?10:15):settings.npcHz;
      game.npc.applyGraphics(runtime);
      game.world.setForestDetail(level<3 && Boolean(settings.nearTrees),level);
    }
    const cap=level>=4?10:level>=2?15:mobile&&moving?20:mobile?30:0;
    runtime.shadowHz=cap?Math.min(settings.shadowHz||cap,cap):settings.shadowHz;
  }
  let nextDraw = 0, lastScreen, sampleStart = 0, frames = 0, covered = false;
  function refresh() {
    const match = Object.keys(presets).find(name =>
      Object.entries(presets[name]).every(([key, value]) => settings[key] === value)
    );
    preset.value = manualMode ? 'custom' : match || (settings.adaptive?'custom-auto':'custom');
    preset.querySelector('[value=restore]').hidden=!manual;
    for (const sync of fields) sync();
    nativeButton.disabled=!settings.adaptive && settings.scale===100;
    resolutionHint.textContent=settings.adaptive
      ? 'Авто меняет разрешение и детализацию ради FPS. Кнопка «100% экрана» отключает автоматику.'
      : 'Масштаб зафиксирован на '+settings.scale+'%. При падении FPS игра его не снизит.';
    counter.hidden = !settings.counter;
    status.textContent = !persistent ? 'Браузер не сохранил настройки. Изменения действуют до перезагрузки.'
      : postKey && settings.shaders && !post ? 'HDR недоступен на этом устройстве. Игра продолжит работу без постобработки.'
      : !settings.shaders && initialAA !== settings.aa ? 'Для смены сглаживания обновите страницу после рыбалки. Остальные настройки применены.'
      : settings.cinematic ? 'Северная зима · солнечные блики на льду'+(settings.adaptive?' · авторазрешение':'')
      : settings.shaders ? (settings.shaders === 2 ? 'Солнечные лучи, свечение и контактные тени.' : 'Солнечные лучи и мягкое свечение.')
        + (settings.adaptive ? ' Разрешение 3D подстраивается под FPS.' : '')
      : settings.extreme ? 'Динамичный свет, облака, детальный лес и лёд.'
      : 'Изменения сохраняются на этом устройстве.';
    if(persistent && initialAA===settings.aa && preset.value==='auto')status.textContent='Приоритет FPS · до '+(settings.limit||120)+' кадров/с. Игра подстраивает разрешение и дальние эффекты под нагрузку.';
    if(persistent && initialAA===settings.aa && preset.value==='phone')status.textContent='Экономный режим · цель 30 FPS. Дальний берег загружается постепенно.';
    if(settings.woods>settings.distance)status.textContent+=' Лес виден в пределах обзора до '+settings.distance+' м.';
    else if(extendedView&&settings.woods===settings.distance)status.textContent+=' Для леса дальность обзора увеличена до '+settings.distance+' м.';
    if (mobile && settings.nearTrees === 2) status.textContent += ' Реалистичные деревья повышают нагрузку. Для большего FPS снизь густоту леса.';
    if (settings.snowQuality === 3 && settings.snow > 0) status.textContent += ' Снег «Экстрим» повышает нагрузку на GPU.';
  }
  function commit(counterOnly=false) {
    try { localStorage.setItem(storageKey, JSON.stringify({...settings,manualMode,fpsHudVersion:1,forestVersion:4,beforeAuto:manual})); persistent = true; }
    catch { persistent = false; }
    if(counterOnly){refresh();return;}
    budget.reset();
    rescue=false;stableMs=slowFrames=0;
    appliedLevel=-1;
    nextShadow=nextDraw=motionUntil=viewAt=0;
    refresh();
    onChange();
  }
  preset.addEventListener('change', () => {
    extendedView=false;
    if(preset.value==='auto' && Object.entries(presets.auto).some(([k,v])=>settings[k]!==v)){
      manual=Object.fromEntries(Object.keys(presets.auto).map(k=>[k,settings[k]]));
    }
    manualMode=preset.value==='custom';
    if(manualMode)settings.adaptive=0;
    const profile=preset.value==='restore'?manual:presets[preset.value];
    if(profile)restoreQuality(profile);
    commit();
  });
  nativeButton.addEventListener('click',()=>{
    manualMode=true;
    settings.adaptive=0;
    settings.scale=100;
    commit();
  });
  find('graphics-reset').addEventListener('click', () => {
    manualMode=false;
    Object.assign(settings, defaults);
    commit();
  });
  refresh();

  return {
    terrainMs:0,
    antialias: Boolean(initialAA),
    get portrait() { return Boolean(settings.cinematic && settings.portrait); },
    report() {
      const reading=lastFps?lastFps+' FPS · самый долгий кадр за интервал '+lastWorst+' мс\n':'';
      const fallback=rescues?'Срабатываний защиты за сеанс · '+rescues+(rescue?' (активна)':'')+'\n':'';
      return reading+fallback+(settings.adaptive?'Цель '+budget.target(settings)+' FPS · снижение нагрузки '+budget.level+'/5':'Автонастройка выключена');
    },
    adapt(now, screen) {
      if(!settings.adaptive||screen!=='playing'||document.hidden)return false;
      if(mobile && drawGap>0){
        slowFrames=drawGap>120?slowFrames+1:0;
        if(!rescue && (slowFrames>=2 || drawGap>=700)){
          rescue=true;rescues++;stableMs=0;appliedLevel=-1;
          budget.restart();
          return true;
        }
        if(rescue){
          stableMs=drawGap<55?stableMs+drawGap:0;
          if(stableMs<15000)return false;
          rescue=false;slowFrames=0;appliedLevel=-1;
          budget.restart();
          return true;
        }
      }
      return budget.step(now,settings);
    },
    pixelRatio(width, height, reading=false) {
      // 100% is one rendered pixel per device pixel, including high-DPI phones.
      const requested=(window.devicePixelRatio||1)*settings.scale/100;
      if(!settings.adaptive)return requested;
      const cap=settings.pixels?Math.sqrt(settings.pixels*1000/(width*height)):Infinity;
      const peak=Math.min(requested,cap);
      if(reading)return peak;
      return rescue?Math.min(peak*budget.scale,Math.sqrt(300000/(width*height))):peak*budget.scale;
    },
    showResolution(width,height) {
      const value=width+' × '+height+' пикс.';
      if(resolution.textContent!==value)resolution.textContent=value;
    },
    apply({ renderer, world, camera, sonar, snowTracks, npc }) {
      // Discard all transient overrides, including those from an earlier auto profile.
      runtime=Object.create(settings);
      runtime.targetFPS=settings.adaptive?budget.target(settings):settings.limit||60;
      sonar.setMirror(settings.liveSonar);
      snowTracks.setFootLimit(settings.tracks);
      npc.applyGraphics(settings);
      renderer.shadowMap.enabled = settings.shadows > 0;
      renderer.toneMappingExposure = settings.brightness / 100;
      camera.far = settings.distance;
      camera.fov = settings.fov;
      camera.updateProjectionMatrix();
      world.applyGraphics(settings);
      appliedLevel=-1;
      const key = settings.shaders + '/' + settings.aa;
      if (key !== postKey) {
        post?.dispose();
        post = settings.shaders ? createWinterPost(renderer, settings.shaders, settings.aa) : null;
        postKey = key;
        refresh();
      }
    },
    render(game, cleanView=false, inspection=null) {
      const {renderer, world, scene, camera} = game;
      const filming = cleanView && settings.cinematic;
      const now = performance.now();
      const view = inspection || filmCamera(game, filming ? settings.film : 0, now);
      if(settings.adaptive)adjustWork(game,view,now);
      const shadows=renderer.shadowMap;
      shadows.autoUpdate=!runtime.shadowHz;
      if(settings.shadows && runtime.shadowHz && now>=nextShadow){
        shadows.needsUpdate=true;
        nextShadow=now+1000/runtime.shadowHz-1;
      }
      const refreshShadows=settings.shadows && (shadows.autoUpdate||shadows.needsUpdate);
      const terrainStart=performance.now();
      world.updateTerrain(view,refreshShadows?shadowView:false,runtime);
      this.terrainMs=performance.now()-terrainStart;
      if(mobile)game.transport.updateVisibility(view);
      game.transport.updateLights(view);
      const visible = camera.visible;
      const exposure=renderer.toneMappingExposure;
      const adapt=nightExposure(game,view,now);
      renderer.toneMappingExposure=settings.brightness/100*adapt;
      try {
        if (view !== camera) camera.visible = false;
        // Keep small type clear of film grading, glare and depth of field.
        if (post && !inspection) {
          if (post.render(scene, view, world.postLight, filming ? settings.focus : 0, rescue?5:budget.level)) return;
          post.dispose();
          post = null;
          refresh();
        }
        // In the direct render path fog blends after tone mapping.
        // Match night exposure there; HDR post already grades the fog.
        const fog=scene.fog?.color;
        if(fog&&adapt<.999){
          const r=fog.r,g=fog.g,b=fog.b;
          fog.multiplyScalar(adapt);
          try{renderer.render(scene,view);}
          finally{fog.setRGB(r,g,b);}
        }else renderer.render(scene, view);
      } finally {
        renderer.toneMappingExposure=exposure;
        camera.visible = visible;
      }
    },
    shouldRender(now, screen) {
      budget.observe(now);
      if (lastScreen !== screen) {
        lastScreen = screen;
        // Opaque menus and their own previews need no background lake pass.
        // Pause still uses the live blurred view; specimen draws its own scene.
        covered = (['site','loading','start','account','admin','holiday','market'].includes(screen)
          || document.getElementById(screen + '-screen')?.classList.contains('lake-page'));
        budget.restart();
        slowFrames=drawGap=lastDraw=worst=viewAt=motionUntil=0;
        nextDraw = frames = 0;
        sampleStart = now;
        if (settings.counter && screen === 'playing') counter.textContent = '— FPS';
      }
      if (covered) return false;
      const menuLimit=screen==='playing'?0:screen==='specimen'||screen==='cafe'?45:mobile?10:20;
      const limit=settings.limit&&menuLimit?Math.min(settings.limit,menuLimit):settings.limit||menuLimit;
      if (limit) {
        const interval = 1000 / limit;
        if (now + 0.5 < nextDraw) return false;
        nextDraw = nextDraw && now - nextDraw < interval ? nextDraw + interval : now + interval;
      }
      if (screen === 'playing') {
        drawGap=lastDraw?now-lastDraw:0;
        worst=Math.max(worst,drawGap);
        lastDraw=now;
        if (now > sampleStart) frames++;
        if (now - sampleStart >= 750) {
          lastFps=Math.round(frames*1000/(now-sampleStart));
          lastWorst=Math.round(worst);
          worst=0;
          const reading = lastFps + ' FPS';
          if (settings.counter && counter.textContent !== reading) counter.textContent = reading;
          sampleStart = now;
          frames = 0;
        }
      }
      return true;
    },
  };
}

