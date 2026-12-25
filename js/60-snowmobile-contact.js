// Game-model contact dimensions in metres. The track's flat lower run is
// between the rear/front rollers; raised ski tips only lightly touch snow.
export const SKI_X=.45, SKI_Z=.95, TRACK_WIDTH=.47;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function skiYaw(steer,side){
  steer=clamp(Number(steer)||0,-1,1);
  return -steer*.55*(side>0?(steer>0?.87:1.10):(steer>0?1.10:.87));
}
// Pack snow rather than excavating it. A thin cover compacts by about half;
// a tall drift still supports the vehicle instead of collapsing completely.
export function snowSink(looseDepth,pressure){
  const depth=Math.max(0,Number(looseDepth)||0);
  const maximum=Math.min(depth*.52,.24+.075*smooth(.28,.85,depth));
  return maximum*clamp(pressure,0,1);
}
export function supportPressure(contact){
  return contact==='ski'?.57:contact==='sled'?.31:.93;
}
function contact(x,z,halfWidth,back,front,edge,endEdge=edge){
  return (1-smooth(halfWidth-edge*.4,halfWidth+edge,Math.abs(x)))*
    smooth(back-endEdge,back+endEdge,z)*(1-smooth(front-endEdge,front+endEdge,z));
}
export function makeContactPressure(x,z,yaw,steer=0,kind='vehicle',loaded=false){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const sled=kind==='sled';
  const skis=sled?[]:[-1,1].map(side=>{
    const a=skiYaw(steer,side);
    return {x:side*SKI_X,c:Math.cos(a),s:Math.sin(a)};
  });
  return (px,pz)=>{
    const dx=px-x,dz=pz-z,side=dx*fz-dz*fx,along=dx*fx+dz*fz;
    if(sled){
      const base=(loaded?.38:.27)*contact(side,along,.42,-.75,.58,.085,.13);
      const runner=(loaded?.54:.41)*Math.max(contact(side-.30,along,.029,-.70,.57,.047,.09),contact(side+.30,along,.029,-.70,.57,.047,.09));
      return Math.max(base,runner);
    }
    let pressure=.93*contact(side,along,TRACK_WIDTH/2,-1.13,.37,.075,.105);
    for(const ski of skis){
      const sx=side-ski.x,sz=along-SKI_Z;
      const r=sx*ski.c-sz*ski.s,f=sx*ski.s+sz*ski.c;
      pressure=Math.max(pressure,.57*contact(r,f,.09,-.36,.62,.06,.105));
    }
    return pressure;
  };
}
export function contactBounds(x,z,yaw,kind='vehicle'){
  const c=Math.cos(yaw),s=Math.sin(yaw),sled=kind==='sled';
  const w=sled?.52:1.04,back=sled?-.89:-1.24,front=sled?.72:1.78;
  const points=[[-w,back],[-w,front],[w,back],[w,front]];
  const xs=points.map(([r,f])=>x+c*r+s*f),zs=points.map(([r,f])=>z-s*r+c*f);
  return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}
// Support the load at actual ski/belt contacts. A crest under one section of
// the track lifts it a little instead of disappearing into a mean height.
function contactSupport(a,b,c){
  return (a+b+c)*.20+Math.max(a,b,c)*.40;
}
export function sampleSnowmobileSupport(height,x,z,yaw,steer=0){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const at=(r,f,kind)=>height(x+fz*r+fx*f,z-fx*r+fz*f,kind);
  function ski(side){
    const a=skiYaw(steer,side),s=Math.sin(a),c=Math.cos(a);
    return contactSupport(at(side*SKI_X+s*(-.25),SKI_Z+c*(-.25),'ski'),
      at(side*SKI_X+s*.20,SKI_Z+c*.20,'ski'),at(side*SKI_X+s*.46,SKI_Z+c*.46,'ski'));
  }
  function belt(side){
    const r=side*.19;
    return contactSupport(at(r,-.94,'track'),at(r,-.42,'track'),at(r,.18,'track'));
  }
  const fl=ski(1),fr=ski(-1),rl=belt(1),rr=belt(-1);
  const front=(fl+fr)*.5,rear=(rl+rr)*.5;
  return {y:front*.34+rear*.66,
    pitch:clamp(-Math.atan2(front-rear,1.44),-.33,.33),
    roll:clamp(Math.atan2(fl-fr,.90)*.74+Math.atan2(rl-rr,.38)*.26,-.21,.21)};
}
