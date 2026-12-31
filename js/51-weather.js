// Shared by the client and the relay. Seconds are measured from the server's
// world clock, not the player's FPS, local clock, graphics preset or random seed.
export const MAX_WIND = 25; // m/s
const PERIOD = 750;
const fronts = [
  // time (seconds), snowfall (0–1), sustained wind (m/s)
  [0, .17, 1.4], [45, .24, 2.4], [100, .12, 4.5],
  [145, 0, 8.5], [185, 0, 13], [220, .06, 9.5],
  [260, .62, 2.5], [300, .90, .8], [345, .82, 1.7],
  [390, .30, 3.2], [445, .08, 4.5], [500, .17, 2],
  [550, .35, 6.5], [580, .65, 11], [610, .98, 18],
  [650, .95, 20], [680, .65, 11], [710, .17, 2.5],
  [PERIOD, .17, 1.4],
];
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const smooth = (x, a, b) => { const t = clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
const lerp = (a,b,t) => a+(b-a)*t;

export function normalizeWeatherOverride(value) {
  return {
    snow: Number.isInteger(value?.snow) && value.snow >= 0 && value.snow <= 100 ? value.snow : null,
    wind: Number.isInteger(value?.wind) && value.wind >= 0 && value.wind <= MAX_WIND ? value.wind : null,
  };
}

// A physical extinction coefficient for unresolved flakes + a thin background
// haze. FogExp2 represents the aggregate of distant/subpixel crystals, while
// nearby and mid-distance crystals are rendered individually.
export function snowOptics(snowfall, wind, darkness = 0) {
  const snow = clamp(snowfall,0,1), flow = smooth(wind,2,MAX_WIND);
  const haze = .00155 + .0013 * clamp(darkness,0,1);
  const suspended = .017 * snow ** 1.75 + .035 * snow ** 1.65 * flow;
  const density = haze + suspended;
  return { density, visibility: Math.round(1.59/density), suspended };
}

export function sampleWeather(elapsed, override = null) {
  const t = Number.isFinite(elapsed) ? Math.max(0,elapsed) : 0;
  const phase = (t / 4) % PERIOD;
  const next = fronts.findIndex((front,i)=>i>0 && phase<front[0]);
  const a = fronts[next-1], b = fronts[next];
  const mix = smooth(phase,a[0],b[0]);
  const limits = normalizeWeatherOverride(override);
  // Long waves make each cycle a little different, without discontinuities at
  // cycle boundaries. A clear spell stays clear; a manual zero stays zero.
  const snowfall = limits.snow === null
    ? clamp(lerp(a[1],b[1],mix)*(1+.08*Math.sin(t*.047)*Math.sin(t*.013)),0,1)
    : limits.snow/100;
  const wind = limits.wind === null
    ? clamp(lerp(a[2],b[2],mix)*(1+.12*Math.sin(t*.031)),0,MAX_WIND)
    : limits.wind;
  const gustWind = clamp(wind*(1+.19*Math.sin(t*.72)+.08*Math.sin(t*1.83)+.06*Math.sin(t*.19)),0,MAX_WIND*1.15);
  const direction = .44+.40*Math.sin(t*.009)+.28*Math.sin(t*.021);
  const storm = smooth(snowfall,.30,.9)*smooth(wind,5,18);
  const cloud = Math.max(.86*smooth(snowfall,.18,.89),storm);
  // Moist air after precipitation, with little mixing near the ice.
  const humidity=.64+.25*Math.cos(t*.0021)+.09*Math.sin(t*.005);
  const mist=smooth(humidity,.61,.89)*(1-smooth(wind,1.4,4))*(1-smooth(snowfall,.15,.46));
  return { snowfall, wind, gustWind, direction, storm, cloud, mist };
}

export function weatherLabel({snowfall, wind, storm, visibility, night, mist}) {
  const flow = wind < .5 ? 'штиль' : 'ветер '+Math.round(wind)+' м/с';
  const type = storm > .58 ? 'Метель'
    : snowfall >= .65 ? 'Сильный снегопад'
    : snowfall >= .28 ? 'Снегопад'
    : mist>.53 ? 'Низовой туман'
    : snowfall > .025 ? 'Лёгкий снег'
    : night ? 'Ясная ночь' : 'Ясно';
  const detail = snowfall >= .50 ? ' · видимость '+visibility+' м' : '';
  return type+' · '+flow+detail;
}
