// Contact dimensions are in metres, in the same local coordinates as 12-snowmobile.
// The track's flat lower run is between the rear and front rollers; raised ski
// tips do not compact the surface as deeply as the load-bearing centres.
export const SKI_X=.45, SKI_Z=.95, TRACK_WIDTH=.47;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export function skiYaw(steer,side){
  steer=clamp(Number(steer)||0,-1,1);
  return -steer*.50*(side>0?(steer>0?.87:1.10):(steer>0?1.10:.87));
}
// A rectangle with a short feather along its actual edges, not a radial brush.
function contact(x,z,halfWidth,back,front,edge){
  return (1-smooth(halfWidth-edge*.4,halfWidth+edge,Math.abs(x)))*
    smooth(back-edge,back+edge,z)*(1-smooth(front-edge,front+edge,z));
}
export function makeContactPressure(x,z,yaw,steer=0){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const skis=[-1,1].map(side=>{
    const a= skiYaw(steer,side);
    return {x:side*SKI_X,c:Math.cos(a),s:Math.sin(a)};
  });
  return (px,pz)=>{
    const dx=px-x,dz=pz-z,side=dx*fz-dz*fx,along=dx*fx+dz*fz;
    let pressure=.93*contact(side,along,TRACK_WIDTH/2,-1.13,.37,.075);
    for(const ski of skis){
      const sx=side-ski.x,sz=along-SKI_Z;
      const r=sx*ski.c-sz*ski.s,f=sx*ski.s+sz*ski.c;
      // .18 m ski, with a small soft shoulder in loose snow.
      const p=.57*contact(r,f,.09,-.36,.62,.06);
      pressure=Math.max(pressure,p);
    }
    return pressure;
  };
}
export function contactBounds(x,z,yaw){
  // Conservative box including both steered skis (and their soft shoulders).
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const points=[[-1.0,-1.22],[-1.0,1.67],[1.0,-1.22],[1.0,1.67]];
  const xs=points.map(([r,f])=>x+c*r+s*f),zs=points.map(([r,f])=>z-s*r+c*f);
  return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
}

// Different ground heights under the four load-bearing areas produce roll;
// the steering angle moves the actual ski contact points, not a random wobble.
export function sampleSnowmobileSupport(height,x,z,yaw,steer=0){
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const at=(r,f,kind)=>height(x+fz*r+fx*f,z-fx*r+fz*f,kind);
  function ski(side){
    const a=skiYaw(steer,side),s=Math.sin(a),c=Math.cos(a);
    return (at(side*SKI_X+s*(-.25),SKI_Z+c*(-.25),'ski')+
      at(side*SKI_X+s*.20,SKI_Z+c*.20,'ski')+
      at(side*SKI_X+s*.46,SKI_Z+c*.46,'ski'))/3;
  }
  function belt(side){
    const r=side*.19;
    return (at(r,-.94,'track')+at(r,-.42,'track')+at(r,.18,'track'))/3;
  }
  const fl=ski(1),fr=ski(-1),rl=belt(1),rr=belt(-1);
  const front=(fl+fr)*.5,rear=(rl+rr)*.5;
  return {y:front*.34+rear*.66,
    pitch:clamp(-Math.atan2(front-rear,1.44),-.33,.33),
    roll:clamp(Math.atan2(fl-fr,.90)*.74+Math.atan2(rl-rr,.38)*.26,-.21,.21)};
}
