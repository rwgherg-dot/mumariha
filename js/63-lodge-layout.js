// One coordinate system for the fishing base, terrain, collision grid,
// parking positions, signs and the starter gear. Metres, +Z is south.
export const worldPoint=(u,v)=>[(u-590.64)*(3/1.38),(v-223.2)*(3/1.40)];
const [ox,oz]=worldPoint(528,229);
export const lodgeOrigin={x:ox,z:oz};
export const lodgePoint=(x,z)=>[ox+x,oz+z];
export const lodgeBounds={west:(517-528)*3/1.38,east:(539-528)*3/1.38,north:(222-229)*3/1.40,south:(236-229)*3/1.40};
export const lodgePlan={
  main:{x:-.55,z:-8.75,w:17.65,d:7.25},
  cafe:{x:12.90,z:-7.68,w:9.25,d:9.38},
  parking:{x:-17.35,z:-.45,yaw:Math.PI/2,w:9.65,d:6.25,slots:[0,-2.27,2.27]},
  tree:{x:.65,z:6.45,height:7.35},
  spawn:{x:-14.45,z:1.30,yaw:Math.PI/2},
  sled:{x:-12.90,z:3.28,yaw:Math.PI/2},
  // The actual exit to the ice is the original road, not a second track.
  lane:[[-18,-.45],[-11,-.45],[-2,-.35],[9,-.2],[15,-.76],[19.1,-3.5],[21.0,-9.8],[21.74,-15]],
};
export function lodgeParkingPoint(index=0) {
  const p=lodgePlan.parking;
  const offset=p.slots[((index%p.slots.length)+p.slots.length)%p.slots.length];
  return lodgePoint(p.x+offset*Math.cos(p.yaw),p.z-offset*Math.sin(p.yaw));
}
export function lodgeGap(x,z) {
  const {west,east,north,south}=lodgeBounds;
  return Math.max(west-(x-ox),x-ox-east,north-(z-oz),z-oz-south);
}
export function lodgeOuterDistance(x,z) {
  const {west,east,north,south}=lodgeBounds;
  return Math.hypot(Math.max(0,west-(x-ox),x-ox-east),Math.max(0,north-(z-oz),z-oz-south));
}
export function lodgeLaneDistance(x,z) {
  x-=ox;z-=oz;
  let gap=Infinity;
  for(let i=1;i<lodgePlan.lane.length;i++){
    const [ax,az]=lodgePlan.lane[i-1],[bx,bz]=lodgePlan.lane[i];
    const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    gap=Math.min(gap,Math.hypot(x-ax-t*dx,z-az-t*dz));
  }
  return gap;
}
