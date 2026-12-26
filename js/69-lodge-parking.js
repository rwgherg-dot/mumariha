// Occupancy-aware choice of a covered bay, with overflow on the cleared
// lot. Pure helpers; no networking or player state mutations.
function hashId(id){
  let h=2166136261;
  for(const c of String(id||''))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  return h;
}
export function chooseLodgeParking(id,roster,spots,keep=-1){
  const peers=roster.filter(p=>p?.id!==id&&p?.vehicle&&Number.isFinite(p.vehicle.x)&&Number.isFinite(p.vehicle.z));
  const free=i=>Boolean(spots[i])&&!peers.some(({vehicle:v})=>Math.hypot(v.x-spots[i].x,v.z-spots[i].z)<2.25);
  if(free(keep))return keep;
  const primary=Math.min(3,spots.length),h=hashId(id);
  for(let i=0;i<primary;i++){const j=(h+i)%primary;if(free(j))return j;}
  const extra=spots.length-primary;
  for(let i=0;i<extra;i++){const j=primary+(h+i)%extra;if(free(j))return j;}
  return -1;
}
// Reconcile simultaneous arrivals only when both vehicles are stationary
// and parked in the same footprint. Stable ID order means one client yields,
// not two clients continually chasing one another's latest position.
export function mustYieldParking(id,position,roster,hasVehicle){
  return roster.some(p=>{
    const v=p?.vehicle;
    if(!v||p.id===id||Math.abs(v.speed||0)>.25||p.phase==='vehicle')return false;
    return Math.hypot(v.x-position.x,v.z-position.z)<1.9&&(!hasVehicle||String(id)>String(p.id));
  });
}
