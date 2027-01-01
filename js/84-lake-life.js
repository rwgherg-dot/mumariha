// The same world second and coordinates produce the same conditions for every angler.
const clamp01 = n => Math.max(0, Math.min(1, n));
const predators = new Set(['perch','pike','zander','berch','chub']);
const wintering = new Set(['perch','roach','bream','silver-bream','zander','berch','ruff']);
const shoals = ['perch','roach','bream','dace','ruff','perch','silver-bream','rudd','bleak','roach'];
const pressureAt = t => 751 + 6*Math.cos(t*.008) + 2*Math.sin(t*.021);

export function lakeClimate(t, now, earlier) {
  const pressure = pressureAt(t);
  const trend = pressure - pressureAt(t-45);
  const front = Math.max(Math.abs(trend)/2.6, Math.abs(now.wind-earlier.wind)/7,
    Math.abs(now.snowfall-earlier.snowfall)/.45);
  return {
    lakeSeconds:t, pressure, trend,
    temperature:Math.round(-13-8*Math.sin(t*.006)-3*Math.cos(t*.015)),
    abrupt:front>=1, stable:front<1 && Math.abs(trend)<.85,
  };
}

// A lattice of moving shoal centres. Only the nine closest routes can intersect
// the hole. Vertical position follows local bottom relief, even across a slope.
export function passingSchool(position, water, climate, angle=0) {
  if (!water || !position) return null;
  const t=climate.seconds, cell=32;
  const x=position.x-.17*t, z=position.z-.09*t;
  const col=Math.floor(x/cell), row=Math.floor(z/cell);
  let nearest=null, best=0;
  for(let i=col-1;i<=col+1;i++) for(let j=row-1;j<=row+1;j++){
    const seed=Math.abs(Math.imul(i,73856093)^Math.imul(j,19349663)^6839);
    const dx=x-(i+.5)*cell-7*Math.sin(seed+t*.012);
    const dz=z-(j+.5)*cell-8*Math.cos(seed+t*.016);
    const distance=Math.hypot(dx,dz);
    if(distance>=13+(angle?water.bottom*Math.tan(angle*Math.PI/360):0)) continue;
    const id=shoals[seed%shoals.length];
    const high=['bleak','rudd','dace'].includes(id);
    const bottom=['bream','silver-bream','ruff'].includes(id);
    const lift=high ? 1.5+.65*Math.sin(seed+t*.03) : bottom ? .18 : .58+.44*Math.sin(seed+t*.032);
    const depth=Math.max(.4,water.bottom-lift*(climate.frost&&wintering.has(id)?.35:1));
    // A transducer scans the full water column. A lure attracts only nearby fish.
    const radius=depth*Math.tan(angle*Math.PI/360);
    const density=clamp01((13+radius-distance)/7)*(angle?1:clamp01(1-Math.abs(water.depth-depth)/1.1));
    if(density>best) {
      // Position relative to this hole in lake coordinates. The camera
      // follows the same passing group the transducer has detected.
      nearest={id,depth,density,seed,x:-dx,z:-dz};
      best=density;
    }
  }
  return nearest;
}

export function speciesActivity(id, climate, water, deepZone) {
  let rate=1;
  if(climate.dawn && predators.has(id))rate*=1.8;
  if(climate.dark && id==='burbot')rate*=2.3;
  if(climate.frost && water && wintering.has(id)){
    const deep=deepZone ? 1 : clamp01((water.bottom-2)/4);
    rate*=(.55+deep*1.12)*(.58+.42*clamp01(1-(water.bottom-water.depth)/2));
  }
  return rate;
}

export function fishTemperament() {
  return {hunger:Math.random(),caution:Math.random(),aggression:Math.random(),
    curiosity:Math.random(), prefersLive:Math.random()<.5, prefersMotion:Math.random()<.5, taps:0, stage:0};
}

export function approachRate(fish, moving, bait) {
  const preference=fish.prefersMotion===moving ? .10 : -.10;
  const diet=fish.prefersLive===(bait!=='jig') ? .08 : -.08;
  return 1+diet+.28*(fish.hunger-.5)+.22*(fish.curiosity-fish.caution)+preference;
}

export function describeCatch(fish, fight) {
  const p=fish.temperament;
  const take=fight.tipUp ? 'Поклёвка на живца под жерлицей' :
    (p.taps>2?'Несколько касаний, затем хватка':p.taps===2?'Два касания, затем хватка':p.taps===1?'Касание, затем хватка':'Хватка без касаний')
    +(p.moving?' на движении':p.paused?' на паузе':' на неподвижной приманке');
  const notes=[take];
  if(fight.payout>=.1) notes.push('Фрикцион отдал '+fight.payout.toFixed(1).replace('.',',')+' м лески');
  if(fight.energy<.35) notes.push('К концу борьбы рыба устала');
  return notes.join('. ')+'.';
}
