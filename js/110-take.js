import {MathUtils} from 'three';
const {clamp,smoothstep}=MathUtils;
const grazers=new Set(['bream','silver-bream','crucian','ruff','whitefish']);
const small=new Set(['roach','rudd','bleak','dace','ide']);

// All decisions here belong to the simulation. The monitor samples them;
// opening it mid-encounter must not roll a second take or extend the window.
export function inspectionTime(fish){
  const p=fish.temperament;
  const slow=grazers.has(fish.id)||fish.id==='burbot';
  return (slow?.24:.175)+.072*p.caution+.038*Math.random();
}

export function strikeTime(fish,depth,hunter){
  const p=fish.temperament;
  if(fish.id==='pike'&&hunter){
    // Snout to target, not centre to target. High-speed feeding sequences
    // (Harper & Blake, 1991, doi:10.1242/jeb.155.1.175) inform the range.
    // Leave a few frames for the preparatory flex at monitor frame rates.
    const gap=Math.max(0,Math.hypot(hunter.x,hunter.z)-.005*fish.lengthCm);
    const reach=Math.hypot(gap,depth+hunter.y);
    return clamp(.096+.25*reach+.018*(1-p.aggression),.12,.215);
  }
  if(fish.id==='burbot')return .24+.095*p.caution;
  if(grazers.has(fish.id))return .185+.072*p.caution;
  return .137+.05*(1-p.aggression)+.025*Math.random();
}

export function chooseTake(fish,drop){
  const p=fish.temperament;
  const low=drop.bottom-drop.depth<.32;
  // A lift can only unload a line which was carrying weight to begin with.
  if(drop.load>.4){
    const lift=grazers.has(fish.id)?(low?.86:.52):small.has(fish.id)?.52:.055;
    if(Math.random()<lift)return 0;
  }
  if(fish.id==='pike'||fish.id==='burbot')return 1;
  return fish.massKg>.55||Math.random()<.12+.5*p.aggression?1:2;
}

// One curve shared by the rod and submerged hook. A series of mouth
// movements dies away into a hold instead of looping until time runs out.
export function takeForce(fish,style,t){
  const p=fish.temperament;
  const delay=.035*p.caution;
  if(style===0)return smoothstep(t,0,.225+delay+.09*(1-p.hunger))*(.92+.08*Math.exp(-t*3));
  if(fish.id==='pike'){
    const clampDown=smoothstep(t,0,.086);
    const carry=smoothstep(t,.23+delay,.58+.21*p.caution);
    return clampDown*(.53+.47*Math.exp(-t*8)+.39*carry);
  }
  if(fish.id==='burbot')return smoothstep(t,0,.28+delay)*(.86+.09*Math.sin(t*5));
  if(style===1)return smoothstep(t,0,.115+delay)*(.84+.16*Math.exp(-t*2)*Math.cos(t*9));
  const second=.27+delay+.09*p.curiosity;
  const nip=(at,width)=>Math.max(0,1-Math.abs(t-at)/width)**2;
  return smoothstep(t,0,.068)*(.25+.68*nip(.088,.115)+.53*nip(second,.123)+.24*smoothstep(t,.45,.86));
}
