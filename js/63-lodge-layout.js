// Canonical plan of the fishing base. Metres; local +Z is south, +X east.
// Terrain, architecture, vehicle reset, service interactions and tests share
// these coordinates, so moving a building cannot leave its old spawn behind.
export const worldPoint=(u,v)=>[(u-590.64)*(3/1.38),(v-223.2)*(3/1.40)];
const [ox,oz]=worldPoint(528,229);
export const lodgeOrigin={x:ox,z:oz};
export const lodgePoint=(x,z)=>[ox+x,oz+z];
export const lodgeLocal=(x,z)=>[x-ox,z-oz];
export const lodgeBounds={west:(517-528)*3/1.38,east:(539-528)*3/1.38,north:(222-229)*3/1.40,south:(236-229)*3/1.40};

const main={x:-11.1,z:-7.85,w:15,d:4.7}; // Three 5 m storefront bays on the west.
const cafe={x:3.0,z:-8.9,w:8.5,d:5.8}; // Slightly behind the storefronts on the east.
const parking={x:15.10,z:10.25,yaw:Math.PI,w:10.2,d:6.5,slots:[0,-2.7,2.7]};
const rental={x:parking.x-parking.w/2-4.3/2,z:parking.z-parking.d/2+4.4/2,w:4.3,d:4.4,yaw:Math.PI};
const tree={x:-9.8,z:6.7,height:6.8,coreWidth:4.1};
export const lodgePlan={
  main,cafe,parking,rental,tree,
  // The new arrival zone is pedestrian-only, clear of the garage and roadway.
  spawn:{x:2.8,z:3.7,yaw:Math.PI},
  sled:{x:4.55,z:4.85,yaw:Math.PI},
  // A continuous curve area, with the original road connection unchanged.
  lane:[[15.1,10.25],[15.1,4.0],[15.8,.0],[18.0,-4.2],[20.7,-8.8],[21.74,-15]],
  // Furniture is outside the 6 m-deep service apron and main vehicle area.
  benches:[[-14.3,6.7,Math.PI/2],[-9.8,11.3,Math.PI],[-5.3,6.7,-Math.PI/2]],
  planters:[[-20.0,-2.5,1.05,.72,0],[-16.5,11.0,1.25,.78,.08],[-3.9,11.75,1.2,.78,-.08],[7.6,-4.85,1.05,.70,0]],
  lanterns:[[-19.5,3.8,1.13,true],[-15.7,10.15,1.06,false],[-4.7,7.9,1.06,true],[-4.0,12.5,1.06,false],[21.7,11.7,1.06,false]],
  festoonPoles:[[-21.0,10.0],[-2.65,11.3]],
  fences:[[[-23.05,-13.7],[-23.05,13.85],[5.3,13.85]],
          [[-23.05,-13.7],[15.4,-13.7]],
          [[20.9,13.85],[22.85,13.85],[22.85,8.05]]],
};
export const lodgeServiceFront=main.z+main.d/2;
export const lodgeCafeFront=cafe.z+cafe.d/2;
export const lodgeRentalFront=rental.z-rental.d/2;
export const lodgeBayCenters=Array.from({length:3},(_,i)=>main.x+(i-1)*main.w/3);
// Interaction positions coincide with NPC roots, and with the closed cafe
// entrance (cafe is a menu, not a walk-through interior).
export const lodgeServices={
  fish:[lodgeBayCenters[0],lodgeServiceFront-.65],
  shop:[lodgeBayCenters[1],lodgeServiceFront-.65],
  map:[lodgeBayCenters[2],lodgeServiceFront-.65],
  cafe:[cafe.x,lodgeCafeFront+.30],
  rental:[rental.x,lodgeRentalFront+.64],
  tree:[tree.x,tree.z],
};
export function lodgeParkingPoint(index=0) {
  const offset=parking.slots[((index%parking.slots.length)+parking.slots.length)%parking.slots.length];
  return lodgePoint(parking.x+offset*Math.cos(parking.yaw),parking.z-offset*Math.sin(parking.yaw));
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
