import { speciesActivity } from './84-lake-life.js';
import { TIPUP_CHECK_SECONDS, NORMAL_GRADES, speciesHotspot } from './40-economy-rules.js?v=betaBalance1';
import { FISH_STOCK, fishWeights } from './20-tackle.js?v=betaBalance1';

// Grade probabilities use tenths of a percent. Species multipliers apply only
// to compatible baits, after the night restriction has been applied.
export const standardRules = {
  speed:100, real:0, reaction:100, tip:TIPUP_CHECK_SECONDS, grades:[...NORMAL_GRADES],
  weights:Object.fromEntries(Object.keys(FISH_STOCK).map(id => [id,100])),
};

export function catchShares(lure, dark, rules) {
  const shares=fishWeights(lure,dark);
  let sum=0;
  for (const id of Object.keys(shares)) {
    shares[id] *= rules.weights[id] / 100;
    sum += shares[id];
  }
  if (sum) for (const id of Object.keys(shares)) shares[id] /= sum;
  return shares;
}

export function catchGrade(grades) {
  let roll=Math.floor(Math.random()*1000);
  for (let grade=0;grade<grades.length;grade++) {
    roll-=grades[grade];
    if (roll<0) return grade;
  }
  return 0;
}


// The same conditional species distribution drives the real catch and the guide.
export function contextualCatchShares(tackle,dark,rules,water=null,hotspot=false,deepZone=false,school=null,deepTrophy=false,climate=null) {
  const weights = {...catchShares(tackle, dark, rules)};
  if (hotspot||deepTrophy) {
    let total = 0;
    for (const id of Object.keys(weights)) total += weights[id] *= speciesHotspot(id,hotspot,deepTrophy) ? 1.2 : 1;
    if (total > 0) for (const id of Object.keys(weights)) weights[id] /= total;
  }
  if(deepZone){let total=0;for(const id of Object.keys(weights))total+=weights[id]*=['zander','berch','burbot','bream','silver-bream','ruff'].includes(id)?1.35:1; if(total>0)for(const id of Object.keys(weights))weights[id]/=total;}
  if (water) {
    const height = water.bottom-water.depth;
    let total = 0;
    for (const id of Object.keys(weights)) {
      const bottomFish = ['bream','silver-bream','burbot','ruff','crucian','berch'].includes(id);
      const highFish = ['bleak','rudd','dace'].includes(id);
      const factor = bottomFish ? .025+.975*Math.exp(-height/.68)
        : highFish ? .45+1.5*Math.min(1,height/1.6) : 1;
      total += weights[id] *= factor;
    }
    if (total>0) for (const id of Object.keys(weights)) weights[id] /= total;
  }
  if(climate){
    let total=0;
    for(const id of Object.keys(weights)) total+=weights[id]*=speciesActivity(id,climate,water,deepZone);
    if(total>0)for(const id of Object.keys(weights))weights[id]/=total;
  }
  // A passing school cannot override bait,
  // time of day or species disabled by a moderator.
  if (school && weights[school.id]>0) {
    const extra=weights[school.id]*2.2*(school.density??1);
    weights[school.id]+=extra;
    for(const id of Object.keys(weights)) weights[id]/=1+extra;
  }
  return weights;
}

// Factor scales the wait. Species preferences are applied before normalization.
export function fishingWeather(weather) {
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const kind=typeof weather==='string'?weather:weather?.kind??weather?.condition??weather?.id;
  const temperature=Number(weather?.temperature??weather?.temp);
  const wind=Number(weather?.wind??weather?.windSpeed);
  const light=Number(weather?.daylight??weather?.light);
  const dark=weather?.night??(kind==='night'||(Number.isFinite(light)&&light<.33));
  const extremes=(Number.isFinite(temperature)?clamp((-14-temperature)*.013,-.09,.30):0)
    +(Number.isFinite(wind)?clamp((wind-4)*.014,-.05,.20):0);
  const storm=Number.isFinite(weather?.storm)?clamp(weather.storm,0,1)
    :['storm','blizzard','windy','snowstorm'].includes(kind)?.74:0;
  const flurry=clamp(Number.isFinite(weather?.snowfall)?weather.snowfall:.12+storm*.88,0,1);
  const dawn=weather?.time>=360 && weather.time<450;
  const abrupt=Boolean(weather?.abrupt),stable=Boolean(weather?.stable);
  const factor=clamp(((Number(weather?.biteFactor)||1)+extremes+storm*.39)*(abrupt?1.32:stable?.82:1),.68,1.9);
  return {dark,storm,flurry,factor,dawn,stable,abrupt,frost:temperature<=-18,seconds:weather?.lakeSeconds??0};
}

// Match the existing fallback if all compatible species are disabled. Tiny shares are represented
// by the UI as <0.1% rather than being mistaken for incompatible species.
export function forecastShares(weights) {
  const total=Object.values(weights).reduce((sum,n)=>sum+n,0);
  if(!total)return {...weights,perch:1}; // same fallback as rollFish
  return weights;
}
