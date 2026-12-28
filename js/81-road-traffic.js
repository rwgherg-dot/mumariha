// Historic traffic is a network of actual vehicle journeys, not a single
// parametrically painted road texture. Units are metres. This module has
// no Three dependency and produces deterministic paths for the terrain.
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function hash(a,b=0,c=0){
  let h=Math.imul(a|0,0x1f123bb5)^Math.imul(b|0,0x5f356495)^Math.imul(c|0,0x3c6ef35f);
  h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967296;
}
// Bounded, irregular variation instead of repeating sine-wave steering.
function wave(s,step,seed){
  const k=Math.floor(s/step),u=s/step-k,t=u*u*(3-2*u);
  return lerp(hash(k,seed),hash(k+1,seed),t)*2-1;
}
export {hash as trafficHash,wave as trafficWave,smooth as trafficSmooth};

function pointAt(route,s){
  const a=route.nodes;s=clamp(s,0,route.length);
  let lo=0,hi=a.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(a[m].s<=s)lo=m;else hi=m;}
  const t=(s-a[lo].s)/Math.max(.00001,a[hi].s-a[lo].s);
  return {x:lerp(a[lo].x,a[hi].x,t),z:lerp(a[lo].z,a[hi].z,t)};
}
function frameAt(route,s){
  const p=pointAt(route,s),a=pointAt(route,s-1),b=pointAt(route,s+1);
  const dx=b.x-a.x,dz=b.z-a.z,inv=1/Math.max(.001,Math.hypot(dx,dz));
  return {...p,tx:dx*inv,tz:dz*inv,s};
}
function project(route,x,z){
  const nodes=route.nodes;let best=Infinity,station=0;
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const q=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(q<best){best=q;station=lerp(a.s,b.s,t);}
  }
  return {s:station,d:Math.sqrt(best)};
}

// Vehicle footprints, with actual distinct widths and gauges. "depth" is
// the compacted trough below adjacent road snow, not a colour multiplier.
// One path can have two tires, a dual tire, or a belt with a pair of skis.
const TYPES={
  car:{gauge:1.55,tracks:[
    {type:1,offset:-.775,width:.51,depth:.143,berm:.073,bermWidth:.22},
    {type:1,offset:.775,width:.51,depth:.143,berm:.073,bermWidth:.22},
  ]},
  van:{gauge:1.72,tracks:[
    {type:1,offset:-.86,width:.58,depth:.155,berm:.082,bermWidth:.27},
    {type:1,offset:.86,width:.58,depth:.155,berm:.082,bermWidth:.27},
  ]},
  truck:{gauge:1.98,tracks:[
    {type:2,offset:-.99,width:.90,depth:.213,berm:.121,bermWidth:.33,dual:true},
    {type:2,offset:.99,width:.90,depth:.213,berm:.121,bermWidth:.33,dual:true},
  ]},
  tractor:{gauge:1.87,tracks:[
    {type:3,offset:-.935,width:.96,depth:.229,berm:.142,bermWidth:.38},
    {type:3,offset:.935,width:.96,depth:.229,berm:.142,bermWidth:.38},
  ]},
  snowmobile:{gauge:.98,tracks:[
    {type:4,offset:0,width:.53,depth:.105,berm:.049,bermWidth:.20},
    {type:5,offset:-.49,width:.22,depth:.057,berm:.024,bermWidth:.13},
    {type:5,offset:.49,width:.22,depth:.057,berm:.024,bermWidth:.13},
  ]},
};
export const TRAFFIC_TYPES=TYPES;
const TYPE_ORDER={car:0,van:1,truck:2,tractor:3,snowmobile:4};
const laneOffset=(route,lane,seed,s,kind,wander=0)=>{
  const body=kind==='snowmobile'?.84:kind==='tractor'||kind==='truck'?1.68:1.38;
  const limit=Math.max(.08,route.radius-body-.35);
  // Individual journeys converge into worn hollows, drift apart, and
  // wander through fresh powder at the edges. They are never rigid rails.
  const shift=wave(s,17,seed)*.39+wave(s,7,seed+1907)*.18+
    wave(s,3.8,seed+107)*.075;
  // Old permanent hollows stay broadly continuous. Secondary trips
  // actually change lanes; people did not drive along identical curves.
  // The long changes overlap and peel away from prior wheel ruts.
  const sweep=wander*(.69*wave(s,23+hash(seed,98)*13,seed+601)+
    .31*wave(s,8.5+hash(seed,73)*7,seed+843));
  return clamp((lane+sweep)*limit+shift,-limit,limit);
};
function lanePoint(route,lane,seed,s,kind,wander=0){
  const p=frameAt(route,s),a=laneOffset(route,lane,seed,s,kind,wander);
  return {x:p.x+p.tz*a,z:p.z-p.tx*a,s,tx:p.tx,tz:p.tz};
}
function sampleLane(route,lane,seed,kind,start=0,end=route.length,wander=0){
  const count=Math.max(2,Math.ceil(Math.abs(end-start)/.66)),out=[];
  for(let i=0;i<=count;i++)out.push(lanePoint(route,lane,seed,lerp(start,end,i/count),kind,wander));
  return out;
}
// Traffic density is shared by the road class but the lane offsets,
// lifetime, direction, width and interruptions differ per journey.
function routePasses(route){
  const shore=route.id===0,main=route.id===1||route.id===2,wide=route.radius>=4.5;
  const base=[
    ['car',-.62,.93,.49,0,1],['car',.63,.88,.45,0,1],
    // These are additional newer impressions, not additional equally
    // deep parallel trenches over the entire carriageway.
    ['van',-.40,.44,.55,0,1],['car',.31,.39,.61,0,1],
    ['car',.07,.31,.52,.03,.97],
    ['truck',-.11,main||shore?1:.79,.72,0,1],
    ['tractor',wide?.59:.16,shore?1:main?.95:.76,.80,0,1],
    ['snowmobile',shore?-.83:-.69,.62,.65,0,1],
    ['snowmobile',shore?.03:.76,.70,.70,0,1],
  ];
  // Old displaced traffic paths and a partially covered newer wheel
  // overlap whichever worn trough is present, leaving short fragments.
  for(let i=0;i<(shore||main?5:3);i++){
    const seed=route.id*231+i*31+317;
    const kind=i===2?'truck':i===3?'snowmobile':i===4?'tractor':'car';
    const start=hash(seed,41)*.53,end=Math.min(1,start+.25+hash(seed,18)*.50);
    base.push([kind,(hash(seed,71)*2-1)*.89,.34+hash(seed,31)*.25,
      .44+hash(seed,59)*.34,start,end]);
  }
  return base.map(([kind,lane,strength,fresh,start,end],i)=>{
    const seed=731+route.id*1019+i*137;
    const first=start*route.length,last=end*route.length;
    const wander=i<2?.13:i===5||i===6?.19:i===7||i===8?.35:i>=9?.95:.64;
    return {kind,lane,strength,fresh,seed,route:route.id,wander,
      start:first,end:last,terminalStart:start===0,terminalEnd:end===1,
      points:sampleLane(route,lane,seed,kind,first,last,wander)};
  });
}

// Discover links between the real routes. Junctions can occur at an
// endpoint on another road, or in the interior at an actual intersection.
function findJunctions(routes){
  const found=[];
  function add(a,b,sa,sb,dist){
    if(dist>2.65)return;
    const pa=pointAt(a,sa),pb=pointAt(b,sb),x=(pa.x+pb.x)*.5,z=(pa.z+pb.z)*.5;
    if(found.some(j=>j.a===a.id&&j.b===b.id&&Math.hypot(j.x-x,j.z-z)<9))return;
    found.push({a:a.id,b:b.id,sa,sb,x,z});
  }
  for(let ai=0;ai<routes.length;ai++)for(let bi=ai+1;bi<routes.length;bi++){
    const a=routes[ai],b=routes[bi];
    for(const sa of [0,a.length]){const p=pointAt(a,sa),q=project(b,p.x,p.z);add(a,b,sa,q.s,q.d);}
    for(const sb of [0,b.length]){const p=pointAt(b,sb),q=project(a,p.x,p.z);add(a,b,q.s,sb,q.d);}
    // The sample spacing is below 1m. Every three metres find the
    // closest station only near the two route bounding boxes.
    const minX=Math.min(...b.nodes.map(n=>n.x))-1.0,maxX=Math.max(...b.nodes.map(n=>n.x))+1.0;
    const minZ=Math.min(...b.nodes.map(n=>n.z))-1.0,maxZ=Math.max(...b.nodes.map(n=>n.z))+1.0;
    for(let i=1;i<a.nodes.length-1;i+=3){
      const p=a.nodes[i];if(p.x<minX||p.x>maxX||p.z<minZ||p.z>maxZ)continue;
      const q=project(b,p.x,p.z);if(q.d<.92)add(a,b,p.s,q.s,q.d);
    }
  }
  return found;
}
function approachDirection(route,station,dir){
  const available=dir<0?station:route.length-station;
  return available>=5?available:0;
}
function bezier(p,c1,c2,q,t){
  const u=1-t;return {x:u*u*u*p.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*q.x,
    z:u*u*u*p.z+3*u*u*t*c1.z+3*u*t*t*c2.z+t*t*t*q.z};
}
function turningPath(routeA,routeB,sa,sb,dirA,dirB,passA,passB,seed,projection){
  const aLen=approachDirection(routeA,sa,dirA),bLen=approachDirection(routeB,sb,dirB);
  if(!aLen||!bLen)return null;
  const aReach=Math.min(aLen,7.8+hash(seed,23)*4.2),bReach=Math.min(bLen,7.8+hash(seed,51)*4.2);
  const aS=sa+dirA*aReach,bS=sb+dirB*bReach;
  const p=lanePoint(routeA,passA.lane,passA.seed,aS,passA.kind,passA.wander),
    q=lanePoint(routeB,passB.lane,passB.seed,bS,passB.kind,passB.wander);
  // Enter from the actual lane, exit into the actual lane. A cubic gives
  // continuous tangents, no abrupt nearest-road handoffs or erased X.
  const incoming=lanePoint(routeA,passA.lane,passA.seed,aS+dirA*.6,passA.kind,passA.wander),
    outgoing=lanePoint(routeB,passB.lane,passB.seed,bS+dirB*.6,passB.kind,passB.wander);
  const pd=Math.hypot(p.x-incoming.x,p.z-incoming.z)||1,qd=Math.hypot(outgoing.x-q.x,outgoing.z-q.z)||1;
  const dx=(p.x-incoming.x)/pd,dz=(p.z-incoming.z)/pd,ex=(outgoing.x-q.x)/qd,ez=(outgoing.z-q.z)/qd;
  const len=Math.hypot(q.x-p.x,q.z-p.z),control=clamp(len*.43,3.0,8.5);
  const c1={x:p.x+dx*control,z:p.z+dz*control},c2={x:q.x-ex*control,z:q.z-ez*control};
  // The shore junction is the busiest fork: a vehicle coming from
  // the village continues toward either the ice or the base, and leaves
  // a genuinely long connected history beyond the junction. Other
  // intersections receive shorter, less dominant turning journeys.
  const shoreLink=routeA.id===0||routeB.id===0;
  const extension=shoreLink?42+hash(seed,107)*25:13+hash(seed,107)*18;
  const extA=Math.min(aLen,aReach+extension),extB=Math.min(bLen,bReach+extension);
  const points=sampleLane(routeA,passA.lane,passA.seed,passA.kind,sa+dirA*extA,aS,passA.wander);
  const count=Math.max(12,Math.ceil(len/.4));
  const body=passA.kind==='truck'||passA.kind==='tractor'?1.54:passA.kind==='snowmobile'?.72:1.32;
  // Keep the turning envelope inside the actual cleared road union.
  // A road-centre projection is used only as a gentle constraint, never
  // to select the visible tyre path from the closest road.
  const middle=[];
  for(let i=1;i<count;i++){
    let v=bezier(p,c1,c2,q,i/count);
    if(projection){
      const road=projection(v.x,v.z),pull=clamp(road.gap+body+.08,0,3.5);
      if(pull>0&&Number.isFinite(road.x)){
        const dx=road.x-v.x,dz=road.z-v.z,d=Math.hypot(dx,dz)||1;
        v.x+=dx/d*pull;v.z+=dz/d*pull;
      }
    }
    middle.push(v);
  }
  for(let i=0;i<middle.length;i++){
    const a=middle[i-1]||p,b=middle[i+1]||q,v=middle[i];
    points.push({x:v.x*.80+(a.x+b.x)*.10,z:v.z*.80+(a.z+b.z)*.10});
  }
  points.push(...sampleLane(routeB,passB.lane,passB.seed,passB.kind,bS,sb+dirB*extB,passB.wander));
  // Curve length is re-parameterised by the renderer. A turn is a whole
  // vehicle pass, so left and right tracks have the correct turning radius.
  const heavy=passA.kind==='truck'||passA.kind==='tractor';
  // Wide, conspicuous old machinery curves at the main fork have the
  // same physical continuity as the finer car tracks.
  const turnStrength=shoreLink&&heavy?.93:.74;
  return {kind:passA.kind,strength:Math.max(passA.strength,passB.strength)*turnStrength,
    fresh:Math.min(shoreLink&&heavy?.94:.85,Math.max(passA.fresh,passB.fresh)*1.12),seed,route:-1,points,turn:true};
}

export function buildTrafficNetwork(routes,projection=null){
  const passes=routes.map(routePasses),all=passes.flat(),junctions=findJunctions(routes);
  for(const [j,link] of junctions.entries()){
    const a=routes[link.a],b=routes[link.b];
    // All traversable directions get some turning history; the more
    // heavily used trunk links get both narrow tyre and broad tractor turns.
    for(const da of [-1,1])for(const db of [-1,1]){
      if(!approachDirection(a,link.sa,da)||!approachDirection(b,link.sb,db))continue;
      const seed=11939+j*1297+(da+1)*101+(db+1)*509;
      // Preserve the driver's side through the turn for a natural merge.
      const inbound=da<0?0:1,outbound=db>0?0:1;
      const choices=[['car',inbound,outbound],['truck',5,5],
        ['snowmobile',hash(seed,81)>.5?7:8,hash(seed,91)>.5?7:8]];
      if(a.id===0||b.id===0||hash(seed,56)>.45)choices.push(['tractor',6,6]);
      for(const [kind,pa,pb] of choices){
        const p=turningPath(a,b,link.sa,link.sb,da,db,passes[a.id][pa],passes[b.id][pb],seed+TYPE_ORDER[kind]*227,projection);
        if(p)all.push(p);
      }
    }
  }
  // Old broad ruts are deposited first; an intersecting recent print may
  // naturally overwrite a patch of tread without flattening the underlying
  // accumulated track relief. Sort by age rather than route index.
  all.sort((a,b)=>a.fresh-b.fresh||a.seed-b.seed);
  return {passes:all,junctions};
}

export function wheelStrokes(pass){
  const type=TYPES[pass.kind],p=pass.points;
  if(p.length<2)return [];
  const stations=[0];
  for(let i=1;i<p.length;i++)stations.push(stations[i-1]+Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z));
  const length=stations.at(-1),result=[];
  for(const [wheel,track] of type.tracks.entries()){
    const points=[];
    for(let i=0;i<p.length;i++){
      const a=p[Math.max(0,i-1)],b=p[Math.min(i+1,p.length-1)],
        dx=b.x-a.x,dz=b.z-a.z,l=Math.max(.001,Math.hypot(dx,dz));
      const s=stations[i],w=wave(s,5.3,pass.seed+wheel*61);
      const lateral=track.offset+wave(s,4.6,pass.seed+wheel*471)*.021;
      // All journeys taper smoothly at their true endpoints (which can
      // overlap the full continuing lanes). Their centreline never fades
      // merely because another road lies alongside.
      const taper=Math.min(smooth(0,pass.turn?3.8:5.0,s),smooth(0,pass.turn?3.8:5.0,length-s));
      const natural=.76+.24*smooth(-.85,.92,wave(s,11.4,pass.seed+233));
      const curveAngle=i>0&&i<p.length-1?Math.abs((p[i].x-a.x)*(b.z-p[i].z)-(p[i].z-a.z)*(b.x-p[i].x))/Math.max(.05,l*l):0;
      const width=track.width*(1+.13*w+.075*wave(s,1.9,pass.seed+943)+Math.min(.12,curveAngle*.4));
      const depth=track.depth*pass.strength*natural*taper;
      const fresh=pass.fresh*(.10+.90*smooth(-.72,.70,wave(s,4.7,pass.seed+wheel*137+113)))*
        (.48+.52*smooth(-1,.8,wave(s,15,pass.seed+23)))*taper;
      const mound=.67+.33*smooth(-.8,.85,wave(s,1.1,pass.seed+wheel*137));
      points.push({x:p[i].x+dz/l*lateral,z:p[i].z-dx/l*lateral,s,width,depth,fresh,taper,mound});
    }
    result.push({...track,seed:pass.seed+wheel*361,points});
  }
  return result;
}
