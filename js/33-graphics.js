import { SNOW_QUALITY } from './52-snowfall.js?v=snowstorm1';
import { createWinterPost } from './47-winter-post.js?v=polar2';

const storageKey = 'mumariha.graphics.v1';
const mobile = matchMedia('(pointer: coarse), (hover: none)').matches ||
  (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 820);

// A preset changes rendering cost without changing the player's view or FPS preference.
const presets = {
  fast:   { scale: 50, distance: 400,  shadows: 0,    aa: 0, filtering: 1, detail: 0, reflections: 0, trees: 50,  snow: 25, snowQuality: 0 },
  medium: { scale: 70, distance: 800,  shadows: 0,    aa: 0, filtering: 2, detail: 1, reflections: 0, trees: 75,  snow: 50, snowQuality: 1 },
  high:   { scale: 85, distance: 1200, shadows: 1024, aa: 1, filtering: 4, detail: 1, reflections: 1, trees: 90,  snow: 75, snowQuality: 2 },
  max:    { scale: 100,distance: 2000, shadows: 2048, aa: 1, filtering: 8, detail: 1, reflections: 1, trees: 100, snow: 100, snowQuality: 2 },
};
for (const preset of Object.values(presets)) Object.assign(preset, { extreme: 0, adaptive: 0, shaders: 0 });
presets.extreme = {
  ...presets.max, snowQuality: 3, extreme: 1, adaptive: 1, shaders: mobile ? 1 : 2,
  shadows: mobile ? 1024 : 2048, filtering: mobile ? 4 : 8,
};
const defaults = { ...presets[mobile ? 'fast' : 'max'], brightness: 105, fov: 52, limit: 0, counter: 0 };
const toggle = [[0, 'Выкл.'], [1, 'Вкл.']];
const groups = [
  ['Экран', [
    ['scale', 'Разрешение 3D', { min: 35, max: 100, step: 5, unit: '%' }],
    ['adaptive', 'Авторазрешение', toggle],
    ['limit', 'Лимит FPS', [[0, 'Без лимита'], [30, '30'], [45, '45'], [60, '60'], [90, '90'], [120, '120']]],
    ['counter', 'Счётчик FPS', toggle],
    ['brightness', 'Яркость', { min: 60, max: 160, step: 5, unit: '%' }],
    ['fov', 'Угол обзора', { min: 40, max: 90, step: 1, unit: '°' }],
  ]],
  ['Мир', [
    ['shaders', 'Шейдеры', [[0, 'Выкл.'], [1, 'Сияние'], [2, 'Ультра']]],
    ['extreme', 'Эффекты «Экстрим»', toggle],
    ['distance', 'Дальность', { min: 300, max: 2000, step: 100, unit: ' м' }],
    ['trees', 'Густота леса', { min: 25, max: 100, step: 5, unit: '%' }],
    ['snowQuality', 'Снег', SNOW_QUALITY.map((label,i)=>[i,label])],
    ['snow', 'Количество снежинок', { min: 0, max: 100, step: 5, unit: '%' }],
    ['detail', 'Рельеф льда и снега', toggle],
    ['reflections', 'Отражения неба', toggle],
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
  let saved, persistent = true;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); }
  catch { saved = null; }

  // Upgrade already-saved Extreme profiles without changing other presets.
  if (saved?.extreme === 1 && saved.shaders === undefined) settings.shaders = presets.extreme.shaders;
  if (saved && saved.snowQuality === undefined) settings.snowQuality = saved.extreme === 1 ? 3 : 0;
  let post = null, postKey = '';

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
        commit();
      });
      fields.push(() => {
        input.value = settings[key];
        if (output) output.value = input.value + spec.unit;
      });
      row.append(label, input);
      group.append(row);
    }
    controls.append(group);
  }

  const initialAA = settings.aa;
  let nextDraw = 0, lastScreen, sampleStart = 0, frames = 0;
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
      : settings.shaders ? (settings.shaders === 2 ? 'Солнечные лучи, свечение и контактные тени.' : 'Солнечные лучи и мягкое свечение.')
        + (settings.adaptive ? ' Разрешение 3D подстраивается под FPS.' : '')
      : settings.extreme ? 'Динамичный свет, облака, детальный лес и лёд.'
      : 'Изменения сохраняются на этом устройстве.';
    if (settings.snowQuality === 3 && settings.snow > 0) status.textContent += ' Снег «Экстрим» повышает нагрузку на GPU.';
  }
  function commit() {
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); persistent = true; }
    catch { persistent = false; }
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
    antialias: Boolean(initialAA),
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
      const target = Math.min(settings.limit || 60, mobile ? 30 : 48);
      sampleAt = now;
      rendered = 0;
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
      return before !== scaleFactor;
    },
    pixelRatio(width, height) {
      const native = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      const requested = native * settings.scale / 100;
      if (!settings.adaptive) return requested;
      const budget = mobile ? 1200000 : 3700000;
      const peak = Math.min(requested, Math.sqrt(budget / (width * height)));
      return Math.min(peak, Math.max(native * .35, peak * scaleFactor));
    },
    apply({ renderer, world, camera }) {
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
    render({ renderer, world, scene, camera }) {
      if (post) {
        if (post.render(scene, camera, world.postLight)) return;
        post.dispose();
        post = null;
        refresh();
      }
      renderer.render(scene, camera);
    },
    shouldRender(now, screen) {
      if (lastScreen !== screen) {
        lastScreen = screen;
        sampleAt = rendered = stable = 0;
        nextDraw = frames = 0;
        sampleStart = now;
      }
      if (settings.limit) {
        const interval = 1000 / settings.limit;
        if (now + 0.5 < nextDraw) return false;
        nextDraw = nextDraw && now - nextDraw < interval ? nextDraw + interval : now + interval;
      }
      if (settings.counter && screen === 'playing') {
        frames++;
        if (now - sampleStart >= 750) {
          counter.textContent = Math.round(frames * 1000 / (now - sampleStart)) + ' FPS';
          sampleStart = now;
          frames = 0;
        }
      }
      return true;
    },
  };
}

