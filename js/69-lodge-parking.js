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

// Sled bays are unmarked snow, with enough space for their full 1.3 × 2.36 m
// footprint. Never count the local sled or an invalid network coordinate.
function overlapsStarter(slot,other){
  if(!other||!Number.isFinite(other.x)||!Number.isFinite(other.z))return false;
  const yaw=Number.isFinite(other.yaw)?other.yaw:Math.PI;
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  return Math.abs(slot.x-other.x)<.65+.65*c+1.18*s+.10&&
    Math.abs(slot.z-other.z)<1.18+.65*s+1.18*c+.10;
}
export function chooseStarterSled(id,roster,spots,keep=0){
  const peers=roster.filter(p=>p?.id!==id&&p?.sled);
  const free=i=>Boolean(spots[i])&&!peers.some(p=>overlapsStarter(spots[i],p.sled));
  if(free(keep))return keep;
  // Default position is the closest one to the player. In the case of two
  // simultaneous arrivals, spread the remaining choices by stable ID.
  if(free(0))return 0;
  const n=spots.length-1;if(n<=0)return -1;
  const h=hashId(id);
  for(let i=0;i<n;i++){const j=1+(h+i)%n;if(free(j))return j;}
  return -1;
}
export function mustYieldStarterSled(id,spot,roster){
  return roster.some(p=>p?.id!==id&&String(id)>String(p.id)&&p.sled&&
    (!p.sled.tow||p.sled.tow==='none')&&Math.abs(p.sled.speed||0)<.1&&overlapsStarter(spot,p.sled));
}
