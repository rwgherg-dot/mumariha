import { mobile } from './66-mobile.js';
import { Vector3, MathUtils } from 'three';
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
  cinematic:0, planar:mobile?384:768, ice:100, aurora:1,
  haze:65, bloom:70, shafts:95, sharp:25, film:0, portrait:0, focus:0,
};
for (const preset of Object.values(presets)) Object.assign(preset,cinemaDefaults);
const previousSuper = {
  ...presets.extreme, cinematic:1, scale:mobile?70:100, trees:mobile?75:100,
  distance:mobile?1000:2000, snowQuality:mobile?2:3,
};
presets.super = {
  ...presets.max, cinematic:1, extreme:1, adaptive:0, shaders:2,
  snowQuality:3, planar:1280, ice:100, haze:100, aurora:2,
  shafts:150, bloom:150, sharp:100,
};
// Old manual profiles inherit conservative device defaults for the new controls.
const extra={
  targetFPS:mobile?30:48, pixels:mobile?1200:0, stream:mobile?3:0, relief:125,
  textures:1, woods:0, nearTrees:1, distantFlakes:1, litSnow:1, tracks:3500,
  villageLights:2, npcRange:0, npcHz:0, shadowHz:0, mirrorHz:0, liveSonar:1
};
for(const preset of Object.values(presets)) Object.assign(preset,extra);
const economy={textures:0,litSnow:0,nearTrees:0,relief:65,stream:3,woods:300,
  tracks:750,npcRange:120,npcHz:15,distantFlakes:0,shadowHz:15,mirrorHz:10,liveSonar:0};
Object.assign(presets.fast,economy);
if(mobile)Object.assign(presets.medium,{stream:3,relief:95,woods:500,npcRange:200,npcHz:20,shadowHz:20,litSnow:0,tracks:1500});
presets.phone={...presets.fast,scale:45,adaptive:1,distance:200,trees:30,snow:15,
  targetFPS:30,pixels:600,stream:2,woods:150,tracks:300,villageLights:0,npcRange:65,npcHz:10};
const defaults = { ...presets[mobile ? 'fast' : 'max'], brightness: 105, fov: 52, limit: 0, counter: 1 };
const toggle = [[0, 'Выкл.'], [1, 'Вкл.']];
const rate=[[0,'Каждый кадр'],[10,'10 Гц'],[15,'15 Гц'],[20,'20 Гц'],[30,'30 Гц']];
const groups = [
  ['Экран', [
    ['scale', 'Разрешение 3D', { min: 35, max: 100, step: 5, unit: '%' }],
    ['adaptive', 'Авторазрешение', toggle],
    ['limit', 'Лимит FPS', [[0, 'Без лимита'], [30, '30'], [45, '45'], [60, '60'], [90, '90'], [120, '120']]],
    ['counter', 'Счётчик FPS', toggle],
    ['brightness', 'Яркость', { min: 60, max: 160, step: 5, unit: '%' }],
    ['fov', 'Угол обзора', { min: 40, max: 90, step: 1, unit: '°' }],
  ]],
  ['Плавность и память', [
    ['targetFPS','Цель авторазрешения',[[24,'24 FPS'],[30,'30 FPS'],[45,'45 FPS'],[48,'48 FPS'],[60,'60 FPS']]],
    ['pixels','Лимит пикселей 3D',[[0,'Без лимита'],[400,'0,4 Мп'],[600,'0,6 Мп'],[900,'0,9 Мп'],[1200,'1,2 Мп'],[2000,'2 Мп']]],
    ['stream','Дальние участки за кадр',[[1,'1'],[2,'2'],[3,'3'],[6,'6'],[0,'Без лимита']]],
    ['relief','Детальный рельеф',[[45,'45 м'],[65,'65 м'],[95,'95 м'],[125,'125 м']]],
    ['textures','Текстуры снега и льда',[[0,'Лёгкие'],[1,'Полные 1K']]],
    ['liveSonar','Экран эхолота на льду',[[0,'Только панель'],[1,'Дублировать в 3D']]],
  ]],
  ['Окружение', [
    ['woods','Дальность леса',[[0,'По обзору'],[150,'150 м'],[300,'300 м'],[500,'500 м'],[800,'800 м']]],
    ['nearTrees','Детальные ели вблизи',toggle],
    ['tracks','Следы ботинок',[[0,'Выкл.'],[300,'300'],[750,'750'],[1500,'1 500'],[3500,'3 500']]],
    ['npcRange','Видимость рыбаков базы',[[0,'По обзору'],[65,'65 м'],[120,'120 м'],[200,'200 м']]],
    ['npcHz','Анимация рыбаков',rate],
    ['distantFlakes','Дальний снегопад',toggle],
    ['litSnow','Снежинки в свете фар',toggle],
  ]],
  ['Освещение', [
    ['villageLights','Освещение базы',[[0,'Только вывески'],[1,'Основное'],[2,'Полное']]],
    ['shadowHz','Обновление теней',rate],
    ['mirrorHz','Отражения на льду',[[0,'Авто'],[5,'5 Гц'],[10,'10 Гц'],[15,'15 Гц'],[20,'20 Гц']]],
  ]],
  ['Мир', [
    ['shaders', 'Шейдеры', [[0, 'Выкл.'], [1, 'Сияние'], [2, 'Ультра']]],
    ['extreme', 'Эффекты «Экстрим»', toggle],
    ['distance', 'Дальность', { min: 200, max: 2000, step: 100, unit: ' м' }],
    ['trees', 'Густота леса', { min: 25, max: 100, step: 5, unit: '%' }],
    ['snowQuality', 'Снег', SNOW_QUALITY.map((label,i)=>[i,label])],
    ['snow', 'Количество снежинок', { min: 0, max: 100, step: 5, unit: '%' }],
    ['detail', 'Рельеф льда и снега', toggle],
    ['reflections', 'Отражения неба', toggle],
  ]],
  ['Супер экстрим', [
    ['cinematic', 'Северная зима', toggle],
    ['planar', 'Отражения на льду', [[0,'Выкл.'],[384,'384 px'],[768,'768 px'],[1280,'1 280 px']]],
    ['ice', 'Глубина льда', {min:0,max:100,step:5,unit:'%'}],
    ['haze', 'Дымка', {min:0,max:100,step:5,unit:'%'}],
    ['aurora', 'Северное сияние', [[0,'Выкл.'],[1,'Редко'],[2,'Ясные ночи']]],
    ['shafts', 'Световые лучи', {min:0,max:150,step:5,unit:'%'}],
    ['bloom', 'Свечение', {min:0,max:150,step:5,unit:'%'}],
    ['sharp', 'Резкость', {min:0,max:100,step:5,unit:'%'}],
  ]],
  ['Съёмка · Alt + U', [
    ['film', 'Камера', [[0,'Обычная'],[1,'Плавная'],[2,'У поверхности']]],
    ['portrait', 'Формат кадра', [[0,'Весь экран'],[1,'Вертикальный 9:16']]],
    ['focus', 'Фокус по центру', [[0,'Выкл.'],[1,'Мягкий'],[2,'Портретный']]],
  ]],
  ['Качество изображения', [
    ['shadows', 'Тени', [[0, 'Выкл.'], [512, 'Низкие'], [1024, 'Средние'], [2048, 'Высокие']]],
    ['aa', 'Сглаживание MSAA', toggle],
    ['filtering', 'Фильтрация текстур', [[1, 'Обычная'], [2, '2×'], [4, '4×'], [8, '8×']]],
  ]],
];

export function createGraphics(onChange) {
  const find = id => document.getElementById(id);
  const preset = find('graphics-preset');
  const controls = find('graphics-controls');
  const counter = find('graphics-fps');
  const status = find('graphics-status');
  const settings = { ...defaults };
  const fields = [];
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
      label.textContent = name;
      const select = Array.isArray(spec);
      const input = document.createElement(select ? 'select' : 'input');
      input.id = label.htmlFor = 'graphics-' + key;
      const value = saved?.[key];
      let output;
      if (select) {
        for (const [number, text] of spec) input.add(new Option(text, number));
        if (spec.some(([number]) => value === number)) settings[key] = value;
      } else {
        const { min, max, step, unit } = spec;
        Object.assign(input, { type: 'range', min, max, step });
        if (Number.isInteger(value) && value >= min && value <= max && (value - min) % step === 0) settings[key] = value;
        output = document.createElement('output');
        output.setAttribute('for', input.id);
        label.append(output);
        input.addEventListener('input', () => { output.value = input.value + unit; });
      }
      input.addEventListener('change', () => {
        settings[key] = Number(input.value);
        // Selecting Extreme must visibly increase the snow even from a mobile preset.
        if (key === 'snowQuality' && settings.snowQuality === 3) settings.snow = 100;
        if (key==='cinematic' && settings.cinematic) {
          settings.extreme=1;
          settings.shaders ||= presets.super.shaders;
          settings.reflections=1;
        }
        if (key==='extreme' && !settings.extreme) settings.cinematic=0;
        if (key==='planar' && settings.planar) settings.reflections=1;
        commit(key === "counter");
      });
      fields.push(() => {
        if (key in cinemaDefaults && key !== 'cinematic') {
          input.disabled = !settings.cinematic || (!settings.shaders && ['sharp','bloom','shafts','focus'].includes(key));
        }
        if(key==='targetFPS')input.disabled=!settings.adaptive;
        if(key==='shadowHz')input.disabled=!settings.shadows;
        if(key==='mirrorHz')input.disabled=!(settings.cinematic&&settings.reflections&&settings.planar);
        if(key==='nearTrees')input.disabled=!settings.detail||settings.trees<(mobile?90:75);
        if(key==='distantFlakes')input.disabled=!settings.snowQuality||!settings.snow;
        if(key==='litSnow')input.disabled=!settings.snow;
        input.value = settings[key];
        if (output) output.value = input.value + spec.unit;
      });
      row.append(label, input);
      group.append(row);
    }
    controls.append(group);
  }

  if (!settings.extreme) settings.cinematic = 0;
  const initialAA = settings.aa;
  let nextShadow=0,lastResize=-Infinity;
  let nextDraw = 0, lastScreen, sampleStart = 0, frames = 0, covered = false;
  let scaleFactor = 1, sampleAt = 0, rendered = 0, stable = 0;
  function refresh() {
    preset.value = Object.keys(presets).find(name =>
      Object.entries(presets[name]).every(([key, value]) => settings[key] === value)
    ) || 'custom';
    for (const sync of fields) sync();
    counter.hidden = !settings.counter;
    status.textContent = !persistent ? 'Браузер не сохранил настройки. Изменения действуют до перезагрузки.'
      : postKey && settings.shaders && !post ? 'HDR недоступен на этом устройстве. Игра продолжит работу без постобработки.'
      : !settings.shaders && initialAA !== settings.aa ? 'Для смены сглаживания обновите страницу после рыбалки. Остальные настройки применены.'
      : settings.cinematic ? 'Северная зима · '+(settings.planar && settings.reflections?'отражения '+settings.planar+' px':'без зеркальных отражений')+(settings.adaptive?' · авторазрешение':'')
      : settings.shaders ? (settings.shaders === 2 ? 'Солнечные лучи, свечение и контактные тени.' : 'Солнечные лучи и мягкое свечение.')
        + (settings.adaptive ? ' Разрешение 3D подстраивается под FPS.' : '')
      : settings.extreme ? 'Динамичный свет, облака, детальный лес и лёд.'
      : 'Изменения сохраняются на этом устройстве.';
    if(preset.value==='phone')status.textContent='Экономный режим · цель 30 FPS. Дальний берег загружается постепенно.';
    if (settings.snowQuality === 3 && settings.snow > 0) status.textContent += ' Снег «Экстрим» повышает нагрузку на GPU.';
  }
  function commit(counterOnly=false) {
    try { localStorage.setItem(storageKey, JSON.stringify({...settings,fpsHudVersion:1})); persistent = true; }
    catch { persistent = false; }
    if(counterOnly){refresh();return;}
    nextShadow=0;lastResize=-Infinity;
    scaleFactor = 1;
    sampleAt = rendered = stable = nextDraw = 0;
    refresh();
    onChange();
  }
  preset.addEventListener('change', () => {
    Object.assign(settings, presets[preset.value]);
    commit();
  });
  find('graphics-reset').addEventListener('click', () => {
    Object.assign(settings, defaults);
    commit();
  });
  refresh();

  return {
    terrainMs:0,
    antialias: Boolean(initialAA),
    get portrait() { return Boolean(settings.cinematic && settings.portrait); },
    // Sample actual draws, independently of the FPS overlay. Ignore pauses,
    // menu transitions and single slow frames during shader compilation.
    adapt(now, screen) {
      if (!settings.adaptive || screen !== 'playing') return false;
      if (!sampleAt || now - sampleAt > 3200) {
        sampleAt = now;
        rendered = stable = 0;
        return false;
      }
      rendered++;
      if (now - sampleAt < 2000) return false;
      const fps = rendered * 1000 / (now - sampleAt);
      const target = Math.min(settings.limit || 60, settings.targetFPS);
      sampleAt = now;
      rendered = 0;
      // Avoid repeated framebuffer allocations around the target FPS.
      if(now-lastResize<4500)return false;
      const before = scaleFactor;
      if (fps < target * .85) {
        scaleFactor = Math.max(.60, scaleFactor - .1);
        stable = 0;
      } else if (fps >= target * 1.12 || (settings.limit && fps >= settings.limit * .97)) {
        if (++stable >= 4) {
          scaleFactor = Math.min(1, scaleFactor + .05);
          stable = 0;
        }
      } else stable = 0;
      if(before!==scaleFactor)lastResize=now;
      return before !== scaleFactor;
    },
    pixelRatio(width, height) {
      const native = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      const cap=settings.pixels?Math.sqrt(settings.pixels*1000/(width*height)):Infinity;
      const requested = Math.min(cap,native * settings.scale / 100);
      if (!settings.adaptive) return requested;
      const budget = mobile ? 1200000 : 3700000;
      const peak = Math.min(requested, Math.sqrt(budget / (width * height)));
      return Math.min(peak, Math.max(native * .35, peak * scaleFactor));
    },
    apply({ renderer, world, camera, sonar, snowTracks, npc }) {
      sonar.setMirror(settings.liveSonar);
      snowTracks.setFootLimit(settings.tracks);
      npc.applyGraphics(settings);
      renderer.shadowMap.enabled = settings.shadows > 0;
      renderer.toneMappingExposure = settings.brightness / 100;
      camera.far = settings.distance;
      camera.fov = settings.fov;
      camera.updateProjectionMatrix();
      world.applyGraphics(settings);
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
      const secondaryTerrain=settings.cinematic||settings.shadows||settings.reflections||settings.extreme;
      const terrainStart=performance.now();
      world.updateTerrain(view,secondaryTerrain?{padding:128}:false,settings);
      this.terrainMs=performance.now()-terrainStart;
      const shadows=renderer.shadowMap;
      shadows.autoUpdate=!settings.shadowHz;
      if(settings.shadows && settings.shadowHz && now>=nextShadow){
        shadows.needsUpdate=true;
        nextShadow=now+1000/settings.shadowHz-1;
      }
      // Roads and shoulders now stream with terrain on every graphics preset.
      // There is no separate road ribbon for a mobile frame to update.
      if(mobile)game.transport.updateVisibility(view);
      game.transport.updateLights(view);
      const visible = camera.visible;
      const exposure=renderer.toneMappingExposure;
      const adapt=nightExposure(game,view,now);
      renderer.toneMappingExposure=settings.brightness/100*adapt;
      try {
        if (view !== camera) camera.visible = false;
        if (settings.cinematic && !inspection) world.captureLake(renderer, view, now);
        // Keep small type clear of film grading, glare and depth of field.
        if (post && !inspection) {
          if (post.render(scene, view, world.postLight, filming ? settings.focus : 0)) return;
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
      if (lastScreen !== screen) {
        lastScreen = screen;
        // Opaque menus and their own previews need no background lake pass.
        // Pause still uses the live blurred view; specimen draws its own scene.
        covered = (['site','loading','start','account','admin','holiday','market'].includes(screen)
          || document.getElementById(screen + '-screen')?.classList.contains('lake-page'));
        sampleAt = rendered = stable = 0;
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
      if (settings.counter && screen === 'playing') {
        if (now > sampleStart) frames++;
        if (now - sampleStart >= 750) {
          const reading = Math.round(frames * 1000 / (now - sampleStart)) + ' FPS';
          if (counter.textContent !== reading) counter.textContent = reading;
          sampleStart = now;
          frames = 0;
        }
      }
      return true;
    },
  };
}

