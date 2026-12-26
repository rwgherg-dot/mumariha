// One coordinate system for the fishing base, terrain, collision grid,
// parking positions, signs and the starter gear. Metres, +Z is south.
export const worldPoint=(u,v)=>[(u-590.64)*(3/1.38),(v-223.2)*(3/1.40)];
const [ox,oz]=worldPoint(528,229);
export const lodgeOrigin={x:ox,z:oz};
export const lodgePoint=(x,z)=>[ox+x,oz+z];
export const lodgeBounds={west:(517-528)*3/1.38,east:(539-528)*3/1.38,north:(222-229)*3/1.40,south:(236-229)*3/1.40};
export const lodgePlan={
  main:{x:.10,z:-7.55,w:14.70,d:3.70},
  cafe:{x:-11.875,z:-7.68,w:9.25,d:9.38},
  parking:{x:14.40,z:10.15,yaw:Math.PI,w:9.65,d:6.25,slots:[0,-2.35,2.35]},
  // The western wall of the garage is shared by the rental annex.
  rental:{x:7.70,z:8.825,w:3.75,d:3.60,yaw:Math.PI},
  tree:{x:-13.70,z:8.60,height:7.35},
  spawn:{x:12.15,z:5.25,yaw:Math.PI},
  sled:{x:9.65,z:4.15,yaw:Math.PI},
  // The actual exit to the ice is the original road, not a second track.
  lane:[[14.4,10.15],[14.4,4.0],[15.2,.0],[18.0,-4.2],[20.7,-8.8],[21.74,-15]],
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
