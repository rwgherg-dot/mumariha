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
const parking={x:15.10,z:10.25,yaw:Math.PI,w:10.2,d:6.5,slots:[-2.7,0,2.7]};
const rental={x:parking.x-parking.w/2-4.3/2,z:parking.z-parking.d/2+4.4/2,w:4.3,d:4.4,yaw:Math.PI};
const tree={x:-9.8,z:6.7,height:6.8,coreWidth:4.1};
export const lodgePlan={
  main,cafe,parking,rental,tree,
  // Overflow remains open snow, with no markings or ghost vehicles. Only
  // used when the three sheltered bays are occupied by other online players.
  overflow:[{x:10.7,z:-10.9,yaw:0},{x:13.6,z:-10.9,yaw:0},{x:16.5,z:-10.9,yaw:0}],
  // The new arrival zone is pedestrian-only, clear of the garage and roadway.
  spawn:{x:2.8,z:3.7,yaw:Math.PI},
  sled:{x:4.55,z:4.85,yaw:Math.PI},
  // Free snow beside the pedestrian arrival. Additional starter sled spots
  // prevent several new players from spawning their gear inside one another.
  sledOverflow:[{x:.10,z:8.0},{x:2.30,z:8.0},{x:4.50,z:8.0},{x:.10,z:11.2},{x:2.30,z:11.2},{x:4.50,z:11.2}],
  // A continuous curve area, with the original road connection unchanged.
  lane:[[15.1,10.25],[15.1,4.0],[15.8,.0],[18.0,-4.2],[20.7,-8.8],[21.74,-15]],
  // Sparse tree clusters create a sheltered woodland edge. Tall crowns stay
  // outside the actual vehicle/service paths; compact saplings sit in corners.
  landscape:[[-21.45,-10.65,4.2,'spruceFar'],[-21.4,-5.7,3.8,'spruceFar'],
    [-22.0,1.1,4.6,'spruceFar'],[-20.8,12.25,4.4,'spruceFar'],
    [-25.7,-9.6,8.2,'spruceFar'],[-26.1,-2.5,6.6,'winter2'],
    [-26.2,6.8,8.8,'spruceFar'],[-24.7,16.9,7.7,'winter5'],
    [-18.2,17.1,8.5,'spruceFar'],[-11.3,17.5,6.8,'spruceFar'],
    [-5.0,17.0,5.7,'winter1'],[-20.0,-17.4,8.5,'spruceFar'],
    [-12.5,-17.1,6.9,'winter4'],[-5.0,-17.6,8.7,'spruceFar'],
    [1.5,-16.9,6.3,'spruceFar'],[8.5,-16.9,8.1,'winter3'],
    // A staggered woodland backdrop, not a row of equally sized trees.
    // Tighter near the western/northern boundary and progressively taller
    // behind it. The east side remains open for the approach and helipad.
    [-30.3,-13.1,10.4,'spruceFar'],[-31.1,-7.0,7.8,'winter3'],
    [-31.9,-1.7,10.8,'spruceFar'],[-30.5,4.0,6.8,'spruceFar'],
    [-32.3,9.3,9.9,'spruceFar'],[-29.8,15.2,9.4,'winter2'],
    [-26.9,21.6,10.0,'spruceFar'],[-20.9,22.0,9.1,'winter5'],
    [-15.0,21.7,11.3,'spruceFar'],[-8.4,22.1,8.2,'spruceFar'],
    [-2.3,22.2,10.2,'winter4'],[2.8,18.9,6.4,'spruceFar'],
    [-27.2,-19.2,8.6,'winter6'],[-22.3,-23.0,10.8,'spruceFar'],
    [-16.5,-21.7,8.1,'spruceFar'],[-10.6,-23.7,10.6,'winter2'],
    [-4.6,-23.8,10.0,'spruceFar'],[1.4,-22.3,8.4,'winter1'],
    [7.6,-23.5,10.7,'spruceFar'],[12.7,-20.3,7.2,'spruceFar'],
    [-31.0,-24.3,11.6,'spruceFar'],[-24.4,-29.3,11.7,'spruceFar'],
    [-17.2,-28.3,9.8,'winter8'],[-8.8,-28.9,11.1,'spruceFar'],
    [-1.0,-28.3,10.4,'spruceFar'],[6.1,-29.1,9.9,'winter4']],
  // Furniture is outside the 6 m-deep service apron and main vehicle area.
  benches:[[-14.3,6.7,Math.PI/2],[-9.8,11.3,Math.PI],[-5.3,6.7,-Math.PI/2]],
  // Cafe seating uses the edge of its own forecourt, out of the three
  // queues and the shared walk/drive paths. A small woodshed sits by the
  // western windbreak rather than occupying the central courtyard.
  picnic:[[-1.85,-3.12,-.06],[6.35,-2.90,.12]],
  woodRack:{x:-21.45,z:7.85,w:2.40,d:1.28,yaw:Math.PI/2},
  planters:[[-20.0,-2.5,1.05,.72,0],[-16.5,11.0,1.25,.78,.08],[-3.9,11.75,1.2,.78,-.08],[7.6,-4.85,1.05,.70,0]],
  lanterns:[[-19.5,3.8,1.13,true],[-15.7,10.15,1.06,false],[-4.7,7.9,1.06,true],[-4.0,12.5,1.06,false],[21.7,11.7,1.06,false]],
  festoonPoles:[[-21.0,10.0],[-2.65,11.3]],
  fences:[[[-23.05,-13.7],[-23.05,13.85],[5.3,13.85]],
          [[-23.05,-13.7],[15.4,-13.7]],
          [[20.9,13.85],[22.85,13.85],[22.85,8.05]]],
};
// Facing west, slightly towards the arriving vehicle. On its printed face
// +X (right arrow) points roughly south, to the ice; -X north to the village.
export const lodgeJunctionYaw=-Math.PI/2-.10;
export const lodgeServiceFront=main.z+main.d/2;
export const lodgeCafeFront=cafe.z+cafe.d/2;
export const lodgeCafeDoorWidth=1.38;
export const lodgeCafeCounter={x:cafe.x,z:cafe.z-cafe.d/2+1.30,w:2.80,d:.82};
// True room bounds, in world coordinates. Used for interaction, floor height,
// snow and shelter; facade/traffic geometry keeps using the original plan.
export function lodgeCafeContains(x,z,margin=0){
  [x,z]=lodgeLocal(x,z);
  return Math.abs(x-cafe.x)<cafe.w/2-.13+margin&&Math.abs(z-cafe.z)<cafe.d/2-.13+margin;
}
export const lodgeRentalFront=rental.z-rental.d/2;
export const lodgeBayCenters=Array.from({length:3},(_,i)=>main.x+(i-1)*main.w/3);
// Interaction positions coincide with the actual NPC roots. Cafe orders are
// taken inside the cottage, at the staff side of its counter.
export const lodgeServices={
  fish:[lodgeBayCenters[0],lodgeServiceFront-.65],
  shop:[lodgeBayCenters[1],lodgeServiceFront-.65],
  map:[lodgeBayCenters[2],lodgeServiceFront-.65],
  cafe:[cafe.x,cafe.z-cafe.d/2+.63],
  rental:[rental.x,lodgeRentalFront+.64],
  tree:[tree.x,tree.z],
};
// Service targets are inside or immediately in front of their actual facade.
export function lodgeServiceApproach(kind,x,z) {
  const pos=lodgeServices[kind];
  if(!pos||kind==='tree')return Boolean(pos);
  if(kind==='cafe'){
    if(!lodgeCafeContains(x,z))return false;
    [x,z]=lodgeLocal(x,z);
    const front=lodgeCafeCounter.z+lodgeCafeCounter.d/2;
    return z>=front+.16&&Math.abs(x-pos[0])<=1.55&&Math.hypot(x-pos[0],z-pos[1])<=3.25;
  }
  [x,z]=lodgeLocal(x,z);
  if(kind==='rental')return z<=lodgeRentalFront-.22&&Math.abs(x-pos[0])<=2.45;
  // Players cannot open a stall through its side or rear wall. The width
  // admits friends standing beside each other at a 3.7 m counter.
  return z>=lodgeServiceFront+.30&&Math.abs(x-pos[0])<=2.20;
}
export const lodgeSledCount=1+lodgePlan.sledOverflow.length;
export function lodgeSledPose(index=0){
  const spot=index===0?lodgePlan.sled:lodgePlan.sledOverflow[index-1]??lodgePlan.sled;
  const [x,z]=lodgePoint(spot.x,spot.z);return {x,z,yaw:lodgePlan.sled.yaw};
}
export const lodgeParkingCount=parking.slots.length+lodgePlan.overflow.length;
export function lodgeParkingPose(index=0) {
  index=((Math.trunc(index)%lodgeParkingCount)+lodgeParkingCount)%lodgeParkingCount;
  if(index>=parking.slots.length){
    const p=lodgePlan.overflow[index-parking.slots.length];
    const [x,z]=lodgePoint(p.x,p.z);return {x,z,yaw:p.yaw,covered:false};
  }
  const offset=parking.slots[index];
  const [x,z]=lodgePoint(parking.x+offset*Math.cos(parking.yaw),parking.z-offset*Math.sin(parking.yaw));
  return {x,z,yaw:parking.yaw,covered:true};
}
export function lodgeParkingPoint(index=0) {
  const {x,z}=lodgeParkingPose(index);return [x,z];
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

// A soft, broad winter maintenance plan: areas that should naturally be
// packed snow, not pre-painted ski marks or footsteps. Local metres.
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const apron=(x,z,cx,cz,w,d,fade)=>{
  const dx=Math.max(0,Math.abs(x-cx)-w/2),dz=Math.max(0,Math.abs(z-cz)-d/2);
  return 1-smooth(0,fade,Math.hypot(dx,dz));
};
export function lodgePackingWeight(x,z){
  const [X,Z]=lodgeLocal(x,z);
  if(lodgeGap(x,z)>6)return 0;
  let amount=1-smooth(2.40,5.0,lodgeLaneDistance(x,z));
  // broad forecourts and the path between the services, not individual tracks
  amount=Math.max(amount,
    apron(X,Z,main.x,-4.25,main.w+.8,7.8,2.4),
    apron(X,Z,cafe.x,-5.5,cafe.w+.9,7.4,2.1),
    apron(X,Z,rental.x,6.6,rental.w+.9,5.9,1.65),
    apron(X,Z,parking.x,parking.z,parking.w+.6,parking.d+.7,1.4),
    apron(X,Z,13.7,-9.6,8.0,4.7,1.65),
    apron(X,Z,2.8,1.3,9.0,7.6,2.2),
    apron(X,Z,-7.0,1.8,9.0,5.6,2.0),
    1-smooth(.70,1.29,Math.hypot((X-tree.x)/6.7,(Z-tree.z)/5.65)));
  return amount*(1-smooth(0,3.8,Math.max(0,lodgeGap(x,z))));
}
export function lodgeEdgeBankWeight(x,z){
  const [X,Z]=lodgeLocal(x,z),inside=-lodgeGap(x,z);
  if(inside< -2.6||inside>4.5)return 0;
  // Irregular low banks only near the perimeter and away from maintained
  // pedestrian/vehicle zones. Smooth geometry, rather than stacked snowballs.
  const edge=smooth(-2.6,.15,inside)*(1-smooth(1.0,4.5,inside));
  const wind=.72+.17*Math.sin(X*.73+Z*.38)+.11*Math.cos(X*1.63-Z*.74);
  return edge*wind*(1-lodgePackingWeight(x,z));
}
