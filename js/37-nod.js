// Effective suspended mass for natural baits includes the small split shot and hook.
const naturalLoad = {bloodworm:.32, worm:.65, minnow:2.4,maggot:.34,dough:.5,larva:.44,'fish-cut':1.4,shrimp:.8,corn:.56};
const lengths = new Map();
const key = id => 'mumariha.nod.mm.'+id;
export function defaultLength(nod) {
  return Math.round(61 + 65 * nod.flex);
}
export function extension(nod) {
  if (!lengths.has(nod.id)) {
    const normal = defaultLength(nod);
    let saved;
    try { saved = Number(localStorage.getItem(key(nod.id))); } catch {}
    lengths.set(nod.id, Number.isInteger(saved) && saved>=normal-35 && saved<=normal+15 ? saved : normal);
  }
  return lengths.get(nod.id);
}
export function setExtension(nod, mm) {
  const normal=defaultLength(nod);
  const value=Math.max(normal-35,Math.min(normal+15,Math.round(mm)));
  lengths.set(nod.id,value);
  try { localStorage.setItem(key(nod.id),String(value)); } catch {}
}

// Effective cantilever: the end slope grows with load and free length squared.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const NOD_MAX_ANGLE=66*Math.PI/180;
export function nodSetup(nod,lure,bait,sinker) {
  const mass=bait==='jig'?lure.weight:(naturalLoad[bait]??.5)+Math.max(0,(sinker?.weight||.2)-.2);
  const length=extension(nod);
  const ratio=length/defaultLength(nod);
  const rated=(nod.range[0]+nod.range[1])*.5;
  const stress=mass/rated*ratio*ratio;
  const steel=nod.category==='steel';
  const slope=Math.tan((steel?20:30)*Math.PI/180)*stress;
  const angle=Math.min(NOD_MAX_ANGLE,Math.atan(slope));
  // A shorter or stiffer spring responds faster; a loaded tip adds inertia.
  const omega=clamp((steel?36:25)/(ratio*ratio*Math.sqrt(.58+.42*stress)),12,52);
  const dampingRatio=steel?.64:.78;
  return {mass,length,angle,omega,damping:2*omega*dampingRatio,dampingRatio,stress,slope};
}

// Tension is unilateral: slack line cannot push the spring down.
export function nodLoadAngle(setup,load) {
  return Math.min(NOD_MAX_ANGLE,Math.atan(setup.slope*Math.max(0,load)));
}

// Slope along a cantilever loaded at its free end; continuous at the root.
export function nodCurve(t) { return t*(2-t); }

// Exact underdamped response for a constant target over one frame.
// No frame-rate-dependent overshoot, and no free-running idle oscillation.
export function advanceNod(angle,velocity,target,setup,dt) {
  if(!(dt>0)) return {angle,velocity};
  const omega=setup.omega, decay=omega*setup.dampingRatio;
  const wd=Math.sqrt(omega*omega-decay*decay);
  const x=angle-target, b=(velocity+decay*x)/wd;
  const c=Math.cos(wd*dt), s=Math.sin(wd*dt), e=Math.exp(-decay*dt);
  const wave=x*c+b*s;
  const next=target+e*wave;
  const v=e*(-decay*wave+wd*(-x*s+b*c));
  const limited=clamp(next,-.12,NOD_MAX_ANGLE);
  return {angle:limited,velocity:next===limited?v:0};
}
