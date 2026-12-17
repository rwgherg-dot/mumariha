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

// Approximate a loaded cantilever. The slope varies with force and free length squared.
// Calibrate the middle of each model's rated weight range to about 32 degrees.
export function nodSetup(nod,lure,bait,sinker) {
  const mass=bait==='jig'?lure.weight:(naturalLoad[bait]??.5)+Math.max(0,(sinker?.weight||.2)-.2);
  const length=extension(nod);
  const ratio=length/defaultLength(nod);
  const rated=(nod.range[0]+nod.range[1])*.5;
  const stress=mass/rated*ratio*ratio;
  const angle=Math.atan(.625*stress);
  const steel=nod.category==='steel';
  const omega=Math.max(12,Math.min(39,(steel?31:23)/(ratio*ratio*Math.sqrt(.58+.42*stress))));
  const damping=2*omega*(steel ? .24 : .38);
  return {mass,length,angle,omega,damping,stress};
}
