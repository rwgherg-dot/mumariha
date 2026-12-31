// Game-model contact dimensions in metres. The track's flat lower run is
// between the rear/front rollers; raised ski tips only lightly touch snow.
export const SKI_X=.45, SKI_Z=.95*1.09, TRACK_WIDTH=.47, MAX_SKI_ANGLE=.72;
// Utility chassis uses one central runner and two 380 mm belts.
export const UTILITY=Object.freeze({x:.92,y:.82,z:.96,ski:.95*.96,belt:.222,halfWidth:.19});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function skiYaw(steer,side){
  steer=clamp(Number(steer)||0,-1,1);
  if(side===0)return -steer*.71;
  return -steer*MAX_SKI_ANGLE*(side>0?(steer>0?.87:1.10):(steer>0?1.10:.87));
}
// A compacted tread should resemble pressed snow, not an excavated trench.
// Even deep powder still carries the chassis on the underlying snow.
export function snowSink(looseDepth,pressure,packed=0,oldRut=0){
  const depth=Math.max(0,Number(looseDepth)||0);
  const loose=Math.min(depth*.19,.060+.016*smooth(.28,.85,depth))
    +.08*smooth(.18,.72,depth)*smooth(.78,1,pressure)*(1-.85*clamp(packed,0,1));
  // Ordinary tyre grooves and a fresh belt share the same pressure budget.
  // On existing wheel floors the remaining crust yields by a few mm.
  const crust=Math.max(.003,.032-Math.max(0,oldRut))*clamp(Number(packed)||0,0,1);
  return Math.max(loose,crust)*clamp(pressure,0,1);
}
// Stable, metre-scale variations in compaction and crumbly edges.
export function compressionVariation(x,z){
  return .93+.045*Math.sin(x*6.37+z*3.83)+.025*Math.sin(x*13.9-z*9.71);
}
export function supportPressure(contact){
  return contact==='ski'?.57:contact==='sled'?.31:.93;
}
function contact(x,z,halfWidth,back,front,edge,endEdge=edge){
  if(Math.abs(x)>=halfWidth+edge||z<=back-endEdge||z>=front+endEdge)return 0;
  return (1-smooth(halfWidth-edge*.85,halfWidth+edge,Math.abs(x)))*
    smooth(back-endEdge,back+endEdge,z)*(1-smooth(front-endEdge,front+endEdge,z));
}
// A footprint swept between consecutive path samples. Never connect different
// vehicles, teleports, or separated pieces of trail.
export function previousContact(x,z,previous){
  return previous&&Number.isFinite(previous.x)&&Number.isFinite(previous.z)&&Number.isFinite(previous.yaw)
    &&Math.hypot(previous.x-x,previous.z-z)<=1.6?previous:null;
}
export function contactCenter(x,z,yaw,r,f){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [x+c*r+s*f,z-s*r+c*f];
}
export function strokeDistance(px,pz,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  const t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/Math.max(dx*dx+dz*dz,1e-8),0,1);
  return Math.hypot(px-a[0]-t*dx,pz-a[1]-t*dz);
}
function contactStroke(a,b,halfWidth,edge){
  // The same stroke is queried for every fine vertex in a contact patch.
  const x=a[0],z=a[1],dx=b[0]-x,dz=b[1]-z;
  const scale=1/Math.max(dx*dx+dz*dz,1e-8);
  const inner=halfWidth-edge*.85,outer=halfWidth+edge;
  const minX=Math.min(x,b[0])-outer,maxX=Math.max(x,b[0])+outer;
  const minZ=Math.min(z,b[1])-outer,maxZ=Math.max(z,b[1])+outer;
  return (px,pz)=>{
    if(px<minX||px>maxX||pz<minZ||pz>maxZ)return 0;
    const ox=px-x,oz=pz-z,t=clamp((ox*dx+oz*dz)*scale,0,1);
    const sx=ox-t*dx,sz=oz-t*dz;
    return 1-smooth(inner,outer,Math.sqrt(sx*sx+sz*sz));
  };
}
export function makeContactPressure(x,z,yaw,steer=0,kind='vehicle',loaded=false,previous=null){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const sled=kind==='sled';
  const twin=kind==='utility',front=twin?UTILITY.ski:SKI_Z,width=twin?.127:.09;
  const skis=sled?[]:(twin?[0]:[-1,1]).map(side=>{
    const a=skiYaw(steer,side);
    return {x:side*SKI_X,c:Math.cos(a),s:Math.sin(a)};
  });
  previous=previousContact(x,z,previous);
  const sweep=(r,f,w,edge)=>previous?contactStroke(
    contactCenter(previous.x,previous.z,previous.yaw,r,f),contactCenter(x,z,yaw,r,f),w,edge):null;
  const skiSweeps=skis.map(ski=>sweep(ski.x,front,width,.07));
  const beltSweeps=sled?[]:(twin?[-UTILITY.belt,UTILITY.belt]:[0]).map(r=>sweep(r,twin?-.365:-.414,twin?UTILITY.halfWidth:TRACK_WIDTH/2,twin?.031:.085));
  const hullSweep=sled?sweep(0,0,.42,.085):null;
  const runnerSweeps=sled?[-.30,.30].map(r=>sweep(r,0,.029,.047)):[];
  return (px,pz)=>{
    const dx=px-x,dz=pz-z;
    // A centimetre-scale waviness is fixed to the snow, not the sample
    // number, so it remains continuous across stamps and cell seams.
    const crumbs=twin?0:.008*Math.sin(px*5.7+pz*3.1)+.005*Math.sin(px*14.1-pz*9.2);
    const side=dx*fz-dz*fx+crumbs,along=dx*fx+dz*fz;
    if(sled){
      const base=(loaded?.38:.27)*Math.max(hullSweep?hullSweep(px,pz):0,contact(side,along,.42,-.75,.58,.085,.13));
      const runner=(loaded?.54:.41)*Math.max(hullSweep?Math.max(runnerSweeps[0](px,pz),runnerSweeps[1](px,pz)):0,
        contact(side-.30,along,.029,-.70,.57,.047,.09),contact(side+.30,along,.029,-.70,.57,.047,.09));
      return Math.max(base,runner);
    }
    let pressure=twin
      ?.93*contact(Math.abs(side)-UTILITY.belt,along,UTILITY.halfWidth,-1.085,.355,.031,.08)
      :.93*contact(side,along,TRACK_WIDTH/2,-1.232,.403,.100,.16);
    if(pressure>=.93)return pressure;
    for(let i=0;i<beltSweeps.length;i++){
      const belt=beltSweeps[i];
      if(belt)pressure=Math.max(pressure,.93*belt(px,pz));
    }
    if(pressure>=.57)return pressure; // neither ski can apply more than this
    for(let i=0;i<skis.length;i++){
      const ski=skis[i];
      if(skiSweeps[i])pressure=Math.max(pressure,.57*skiSweeps[i](px,pz));
      const sx=side-ski.x,sz=along-front;
      const r=sx*ski.c-sz*ski.s,f=sx*ski.s+sz*ski.c;
      pressure=Math.max(pressure,.57*contact(r,f,width,twin?-.25:-.36,twin?.45:.62,.07,.14));
    }
    return pressure;
  };
}
export function contactBounds(x,z,yaw,kind='vehicle',previous=null){
  const c=Math.cos(yaw),s=Math.sin(yaw),sled=kind==='sled';
  const w=sled?.52:1.04,back=sled?-.89:-1.30,front=sled?.72:1.80;
  const points=[[-w,back],[-w,front],[w,back],[w,front]];
  const xs=points.map(([r,f])=>x+c*r+s*f),zs=points.map(([r,f])=>z-s*r+c*f);
  const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  previous=previousContact(x,z,previous);
  if(previous){
    const from=contactBounds(previous.x,previous.z,previous.yaw,kind);
    bounds.minX=Math.min(bounds.minX,from.minX);bounds.maxX=Math.max(bounds.maxX,from.maxX);
    bounds.minZ=Math.min(bounds.minZ,from.minZ);bounds.maxZ=Math.max(bounds.maxZ,from.maxZ);
  }
  return bounds;
}
// Support the load at actual ski/belt contacts. A crest under one section of
// the track lifts it a little instead of disappearing into a mean height.
function contactSupport(a,b,c){
  return (a+b+c)*.20+Math.max(a,b,c)*.40;
}
export function sampleSnowmobileSupport(height,x,z,yaw,steer=0,twin=false){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const at=(r,f,kind)=>height(x+fz*r+fx*f,z-fx*r+fz*f,kind);
  if(twin){
    const a=skiYaw(steer,0),sn=Math.sin(a),cs=Math.cos(a);
    const tip=f=>at(sn*f,UTILITY.ski+cs*f,'ski');
    const back=tip(-.2),nose=tip(.367),front=contactSupport(back,tip(.14),nose);
    const belt=r=>contactSupport(at(r,-.90,'track'),at(r,-.40,'track'),at(r,.17,'track'));
    const left=belt(UTILITY.belt),right=belt(-UTILITY.belt);
    const rear=(left+right)*.5;
    return {skiLeft:front,angleLeft:Math.atan2(back-nose,.567),y:front*.31+rear*.69,pitch:clamp(-Math.atan2(front-rear,1.38),-.33,.33),
      roll:clamp(Math.atan2(left-right,2*UTILITY.belt),-.21,.21)};
  }
  let angleLeft,angleRight;
  function ski(side){
    const a=skiYaw(steer,side),s=Math.sin(a),c=Math.cos(a);
    const back=at(side*SKI_X-s*.25,SKI_Z-c*.25,'ski'),nose=at(side*SKI_X+s*.46,SKI_Z+c*.46,'ski');
    if(side>0)angleLeft=Math.atan2(back-nose,.71);
    else angleRight=Math.atan2(back-nose,.71);
    return contactSupport(back,at(side*SKI_X+s*.20,SKI_Z+c*.20,'ski'),nose);
  }
  function belt(side){
    const r=side*.19;
    return contactSupport(at(r,-1.025,'track'),at(r,-.46,'track'),at(r,.196,'track'));
  }
  const fl=ski(1),fr=ski(-1),rl=belt(1),rr=belt(-1);
  const front=(fl+fr)*.5,rear=(rl+rr)*.5;
  return {skiLeft:fl,skiRight:fr,angleLeft,angleRight,y:front*.34+rear*.66,
    pitch:clamp(-Math.atan2(front-rear,1.44),-.33,.33),
    roll:clamp(Math.atan2(fl-fr,.90)*.74+Math.atan2(rl-rr,.38)*.26,-.21,.21)};
}
