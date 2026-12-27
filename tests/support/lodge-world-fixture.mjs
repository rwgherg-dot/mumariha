import * as T from 'three';
import {GLTFLoader} from '../../assets/vendor/market-three-addons/loaders/GLTFLoader.js';
import {GLTFLoader as GeneralLoader} from '../../assets/vendor/three-addons/loaders/GLTFLoader.js';
export async function inspectLodgeWorld(mobile=false){
globalThis.matchMedia=()=>({matches:mobile,addEventListener(){},removeEventListener(){}});
globalThis.screen={width:mobile?390:1600,height:mobile?844:900};
globalThis.innerWidth=screen.width;globalThis.innerHeight=screen.height;globalThis.devicePixelRatio=1;globalThis.window=globalThis;
const noop=()=>{},gradient={addColorStop:noop};
const ctx=new Proxy({}, {get:(target,key)=>target[key]||(key==='measureText'?()=>({width:200}):
  key==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):
  key==='createLinearGradient'||key==='createRadialGradient'?()=>gradient:noop)});
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
const textureLoads=[];
T.TextureLoader.prototype.load=function(url,success){textureLoads.push(url);const tex=new T.Texture({width:1,height:1});if(success)queueMicrotask(()=>success(tex));return tex;};
for(const Loader of [GLTFLoader,GeneralLoader]){
  Loader.prototype.load=()=>{};Loader.prototype.loadAsync=()=>new Promise(()=>{});
}
const {createWorld}=await import('../../js/04-world.js');
const {lodgePlan,lodgePoint,lodgeOrigin,lodgeServices,lodgeLocal,lodgeParkingPoint,lodgeParkingPose,lodgeServiceFront,lodgeCafeFront,lodgeJunctionYaw,worldPoint}=await import('../../js/63-lodge-layout.js');
const {createSnowmobile}=await import('../../js/12-snowmobile.js');
const {fleet}=await import('../../js/68-career.js');
const {createEquipment}=await import('../../js/10-equipment.js');
const scene=new T.Scene(),world=createWorld(scene);
const options={shadows:mobile?0:1024,distance:1200,trees:90,snow:0,snowQuality:0,reflections:0,detail:mobile?0:1,filtering:4,extreme:0,cinematic:0,planar:0,ice:100,aurora:0,haze:65,bloom:70,shafts:95,sharp:25};
const normalLoads=()=>textureLoads.filter(url=>url.includes('/lodge/')&&url.endsWith('-normal.webp'));
world.applyGraphics(options);
const initialNormals=normalLoads().length;
world.applyGraphics({...options,detail:1});
await Promise.resolve();const detailNormals=normalLoads().length;
world.applyGraphics(options);
world.setWeatherPreview('snow',0);world.setWeatherPreview('wind',0);
const {spawn}=lodgePlan,cam=new T.PerspectiveCamera();cam.position.set(...[lodgeOrigin.x,3,lodgeOrigin.z]);world.setNetworkClock(0,-540,{snow:0,wind:0});for(let i=0;i<8;i++)world.update(.2,cam);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const V=(x,z)=>new T.Vector3(x,0,z);
const vec=([x,z])=>V(x,z);
const slotPath=(i)=>{
 const [x,z]=lodgeLocal(...lodgeParkingPoint(i));
 const points=i<3?[[x,z],[x,4],[15.8,0],...lodgePlan.lane.slice(3)]:[[x,z],[x,-6.2],[17.7,-5.7],[20.7,-8.8],[21.74,-15]];
 return new T.CatmullRomCurve3(points.map(vec),false,'centripetal');
};
const result={mobile,curve:[],driver:[],pedestrian:{},terraces:[],lights:[],materials:{initialNormals,detailNormals}};
// The merged mobile road culling must retain the actual entrance and
// share its index buffer with dynamic tire imprints. Check the real road,
// not just the synthetic visibility fixture from the base project.
const road=scene.getObjectByName('Дороги Мумарихи'),plaza=scene.getObjectByName('Расчищенная парковка');
const originalIndices=road.geometry.index.array.slice(),originalPlaza=plaza.geometry.index.array.slice();
const roadOverlay=road.children.find(o=>o.geometry===road.geometry);
const view=new T.PerspectiveCamera(52,1.0,.045,2000),startPos=world.getSpawnPoint();
view.position.copy(startPos);view.position.y+=1.65;
const [rx,rz]=lodgePoint(...lodgePlan.lane.at(-1));view.lookAt(rx,world.surfaceHeight(rx,rz)+1.4,rz);
world.updateRoads?.(view);
const visibleCount=mobile?road.geometry.drawRange.count:originalIndices.length;
const visibleIndices=road.geometry.index.array.slice(0,visibleCount),vertices=road.geometry.attributes.position;
const entranceVisible=Array.from(visibleIndices).some(i=>Math.hypot(vertices.getX(i)-rx,vertices.getZ(i)-rz)<4);
world.updateRoads?.(null);
result.road={total:originalIndices.length,visible:visibleCount,entranceVisible,sharedOverlay:Boolean(roadOverlay),
  restored:road.geometry.index.array.every((v,i)=>v===originalIndices[i]),plazaUnchanged:plaza.geometry.index.array.every((v,i)=>v===originalPlaza[i])};
// SAT overlap with another parked standard vehicle.
function overlap(a,b,w=.94,d=1.74){
  const axes=y=>[[Math.cos(y),-Math.sin(y)],[Math.sin(y),Math.cos(y)]];
  const A=axes(a.yaw),B=axes(b.yaw),dx=b.x-a.x,dz=b.z-a.z;
  return [...A,...B].every(U=>{
    const dot=v=>Math.abs(v[0]*U[0]+v[1]*U[1]);
    return Math.abs(dx*U[0]+dz*U[1])<w*(dot(A[0])+dot(B[0]))+d*(dot(A[1])+dot(B[1]))-.015;
  });
}
for(let i=0;i<6;i++){
 const path=slotPath(i),n=Math.ceil(path.getLength()/.10);
 let prev=null,blocked=[],peerBlocked=[];
 for(let k=0;k<=n;k++){
  const t=k/n,p=path.getPointAt(t),v=path.getTangentAt(t),yaw=Math.atan2(v.x,v.z),[x,z]=lodgePoint(p.x,p.z);
  const a={x,z,yaw};
  if(!world.canFit(x,z,.94,1.74,yaw)||(prev&&world.advanceFootprint(prev.x,prev.z,x,z,.94,1.74,prev.yaw,wrap(yaw-prev.yaw))<.999))blocked.push(k/n);
  for(let j=0;j<6;j++)if(j!==i&&overlap(a,lodgeParkingPose(j)))peerBlocked.push({at:k/n,other:j});
  prev=a;
 }
 result.curve.push({slot:i,blocked:blocked.length,peerBlocked:peerBlocked.length,first:blocked[0],peer:peerBlocked[0]});
}
const vehicle=createSnowmobile(scene,world,world.getParkingSpot(0));
for(const edition of [undefined,...fleet])for(let i=0;i<6;i++){
 vehicle.setEdition(edition);
 const curve=slotPath(i),len=curve.getLength(),n=Math.ceil(len/.15),samples=Array.from({length:n+1},(_,k)=>{
  const p=curve.getPointAt(k/n);return V(...lodgePoint(p.x,p.z))});
 const point=world.getParkingSpot(i);vehicle.reset();vehicle.parkAt(point,world.getParkingYaw(i));
 const player=point.clone(),mount=vehicle.toggle(player);let nearest=0,maxErr=0,stuck=0,last=point.clone(),done=false,elapsed=0;
 for(let step=0;step<60*60;step++){
  const p=vehicle.position;let best=Infinity;
  for(let k=nearest;k<=Math.min(n,nearest+30);k++){
   const d=(samples[k].x-p.x)**2+(samples[k].z-p.z)**2;if(d<best){best=d;nearest=k;}
  }
  maxErr=Math.max(maxErr,Math.sqrt(best));
  const remain=len*(1-nearest/n),target=samples[Math.min(n,nearest+Math.ceil((2.3+Math.abs(vehicle.speed)*.25)/.15))];
  const error=wrap(Math.atan2(target.x-p.x,target.z-p.z)-vehicle.yaw);
  const desired=clamp(remain*.72,.55,2.1);
  const throttle=clamp((desired-vehicle.speed)*.47+.09,0,1);
  vehicle.update(1/60,{throttle,steer:clamp(-error*1.55,-1,1),brake:vehicle.speed>desired+.6});
  elapsed=step/60;
  if(Math.hypot(p.x-samples[n].x,p.z-samples[n].z)<.75){done=true;break;}
  if(p.distanceToSquared(last)<1e-8)stuck++;else stuck=0;
  if(stuck>120)break;
  last.copy(p);
 }
 result.driver.push({edition:edition?.id||'rental',slot:i,mount,done,seconds:+elapsed.toFixed(2),progress:nearest/n,maxError:+maxErr.toFixed(3),x:vehicle.position.x,z:vehicle.position.z,remaining:Math.hypot(vehicle.position.x-samples[n].x,vehicle.position.z-samples[n].z)});
}
// Flood-fill the actual walk collision grid with conservative four-neighbour steps.
const dim=.4,west=-23.6,north=-14.8,N=119,M=76,cell=(x,z)=>[Math.round((x-west)/dim),Math.round((z-north)/dim)],pos=(i,j)=>[west+i*dim,north+j*dim],key=(i,j)=>i+j*N;
const start=cell(spawn.x,spawn.z),queue=[start],seen=new Set([key(...start)]);
for(let k=0;k<queue.length;k++){
 const [i,j]=queue[k],a=pos(i,j);
 for(const [di,dj] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const I=i+di,J=j+dj,id=key(I,J);if(I<0||I>=N||J<0||J>=M||seen.has(id))continue;
  const b=pos(I,J);
  if(world.canWalkPath(...lodgePoint(...a),...lodgePoint(...b))){seen.add(id);queue.push([I,J]);}
 }
}
result.pedestrian.reachable=seen.size;
for(const [kind,[x,z]] of Object.entries(lodgeServices)){
 const off=kind==='tree'?3.45:kind==='rental'?-2.1:1.75;
 result.pedestrian[kind]=[-1.25,0,1.25].map(dx=>seen.has(key(...cell(x+dx,z+off))));
}
// Compare actual walk height to the merged timber deck geometry from a
// ray cast just above the walking surface (not from above the roof).
scene.updateMatrixWorld(true);
const lodge=scene.children.find(o=>o.name.includes('Рыболовная база'));
const wood=lodge.children.filter(o=>o.isMesh&&o.material.userData.grain&&o.material.userData.tile===1.15);
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.50);
for(const [b,front,depth] of [[lodgePlan.main,lodgeServiceFront,2.05],[lodgePlan.cafe,lodgeCafeFront,1.92]]){
 let maximum=0,count=0,miss=0;
 for(let x=b.x-b.w*.5+.35;x<=b.x+b.w*.5-.35;x+=.31)for(let v=.42;v<depth-.15;v+=.21){
  const [X,Z]=lodgePoint(x,front+v),y=world.surfaceHeight(X,Z);
  ray.ray.origin.set(X,y+.20,Z);
  const hit=ray.intersectObjects(wood,false)[0];
  if(!hit){miss++;continue;}
  maximum=Math.max(maximum,Math.abs(hit.point.y-y));count++;
 }
 result.terraces.push({count,miss,maxHeightError:maximum});
}
// Three point/spot attenuation at ground level. This is diagnostic only,
// not a renderer FPS/brightness measurement.
const lightObjs=lodge.children.filter(o=>o.isLight);
 const lighting=()=>lightObjs.map(l=>l.visible);
 const original=lighting();
 const levels=[];
 await world.prepareLighting(()=>levels.push(lighting().filter(Boolean).length));
 if(levels.length!==3||levels[0]<levels[1]||levels[1]<=levels[2]||String(original)!==String(lighting()))
   throw Error('Unexpected warmup light levels or lost lighting state: '+levels);
 const aborted=new Error('compile aborted');
 try{await world.prepareLighting(level=>{if(level===0)throw aborted;});}
 catch(error){if(error!==aborted)throw error;}
 if(String(original)!==String(lighting()))throw Error('Lost lighting state on shader failure');
function lux(x,z,day){
 world.setNetworkClock(0,day?180:-540,{snow:0,wind:0});world.update(.2,cam);scene.updateMatrixWorld(true);
 const [X,Z]=lodgePoint(x,z),p=new T.Vector3(X,world.surfaceHeight(X,Z),Z);
 return lightObjs.reduce((total,l)=>{
  if(!l.visible)return total;const delta=l.getWorldPosition(new T.Vector3()).sub(p),d=delta.length();
  if(d>=l.distance)return total;
  let fall=Math.max(0,1-(d/l.distance)**4)**2/Math.max(d*d,.01);
  if(l.isSpotLight){
   const axis=l.target.getWorldPosition(new T.Vector3()).sub(l.getWorldPosition(new T.Vector3())).normalize(),cos=axis.dot(delta.clone().multiplyScalar(-1/d));
   const a=Math.cos(l.angle),b=Math.cos(l.angle*(1-l.penumbra));const t=clamp((cos-a)/(b-a),0,1);fall*=t*t*(3-2*t);
  }
  return total+l.intensity*fall*Math.max(0,delta.y/d);
 },0);
}
for(const [x,z] of [[2.8,3.7],[0,0],[-6,0],[-11,1],[9,1],[15.1,4],[15.1,10.25],[-9.8,9.5],[35,0],[90,0]]){
 result.lights.push({p:[x,z],night:lux(x,z,false),day:lux(x,z,true)});
}
// Verify the real geometry, the exact printed sign atlas, and the space
// beneath the nearby roof/wood rack without relying on an image comparison.
const meshes=lodge.children.filter(o=>o.isMesh);
const atlas=meshes.find(o=>o.material.userData.signRows);
const rows=atlas?.material.userData.signRows||[];
const uvs=atlas?.geometry.attributes.uv;
const h=atlas?.material.map.image.height;
const printed=rows.map(({top,h:height,id})=>({id,vertices:uvs?Array.from({length:uvs.count},(_,i)=>uvs.getY(i)).filter(y=>y>=(h-top-height)/h&&y<=(h-top)/h).length:0}));
const signVisibility=[];
if(atlas&&uvs){
 const positions=atlas.geometry.attributes.position,normals=atlas.geometry.attributes.normal;
 const ray=new T.Raycaster();
 for(const row of rows){
   const verts=[];for(let i=0;i<uvs.count;i++){const y=uvs.getY(i);if(y>=(h-row.top-row.h)/h&&y<=(h-row.top)/h)verts.push(i);}
   const center=new T.Vector3(),normal=new T.Vector3();
   for(const i of verts){center.add(new T.Vector3().fromBufferAttribute(positions,i));normal.add(new T.Vector3().fromBufferAttribute(normals,i));}
   center.multiplyScalar(1/verts.length);normal.normalize().transformDirection(atlas.matrixWorld);center.applyMatrix4(atlas.matrixWorld);
   const tangent=new T.Vector3(normal.z,0,-normal.x);
   const corners=verts.map(i=>new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(atlas.matrixWorld).sub(center));
   const width=Math.max(...corners.map(p=>p.dot(tangent))),height=Math.max(...corners.map(p=>Math.abs(p.y)));
   const hits=[];
   for(const distance of [4.6,9.0]){
    const eye=center.clone().addScaledVector(normal,distance);
    eye.y=world.surfaceHeight(eye.x,eye.z)+1.65;
    for(const offset of [-.61,0,.61])for(const vert of [-.71,0,.71]){
     const target=center.clone().addScaledVector(tangent,width*offset);target.y+=height*vert;
     ray.set(eye,target.clone().sub(eye).normalize());ray.far=eye.distanceTo(target)+.02;
     const hit=ray.intersectObjects(meshes,false)[0];
     // On a triangle's shared diagonal Raycaster can miss the
     // printed plane by float precision. A hit *behind* its target does
     // not occlude it; genuine blockers in front still fail.
     const targetDistance=eye.distanceTo(target);
     hits.push({visible:hit?.object===atlas||Boolean(hit&&hit.distance>=targetDistance-.001),
       blocker:hit?.object.name??null,distance:hit?.distance??null,view:distance,offset,vert});
    }
   }
   signVisibility.push({id:row.id,hits});
 }
}
const parkingNumberVisibility=[];
const numbers=meshes.find(o=>o.material.userData.worldSign&&!o.material.userData.signRows);
if(numbers){
 const uv=numbers.geometry.attributes.uv,position=numbers.geometry.attributes.position,ray=new T.Raycaster();
 for(let index=0;index<3;index++){
  const center=new T.Vector3();let count=0;
  for(let i=0;i<uv.count;i++)if(Math.floor(uv.getX(i)*6)===index){
   center.add(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(numbers.matrixWorld));count++;
  }
  center.multiplyScalar(1/count);
  for(const height of [1.65,2.4])for(const x of [13.5,15.1,17.6]){
   const [X,Z]=lodgePoint(x,1.3),eye=new T.Vector3(X,world.surfaceHeight(X,Z)+height,Z);
   const targetDistance=eye.distanceTo(center);
   ray.set(eye,center.clone().sub(eye).normalize());ray.far=targetDistance+.02;
   const hit=ray.intersectObjects(meshes,false)[0];
   parkingNumberVisibility.push({index,height,x,visible:hit?.object===numbers||Boolean(hit&&hit.distance>=targetDistance-.001)});
  }
 }
}
const [jx,jz]=worldPoint(552,215),axis=[Math.cos(lodgeJunctionYaw),-Math.sin(lodgeJunctionYaw)];
const projected=(u,v)=>{const [x,z]=worldPoint(u,v);return (x-jx)*axis[0]+(z-jz)*axis[1];};
const tree=scene.getObjectByName('Christmas tree — snowy LOD');
let treeLights=0,treeMeshes=0,triangles=0,treeTriangles=0;
tree?.traverse(o=>{if(o.isMesh){treeMeshes++;const tris=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;treeTriangles+=tris*(o.isInstancedMesh?o.count:1);if(o.isInstancedMesh)treeLights=o.count;}});
lodge.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);});
result.scene={meshes:meshes.length,triangles,lights:lightObjs.length,printed,signVisibility,parkingNumberVisibility,left:projected(532,200),right:projected(556,216),imprints:world.imprints.count,woodRack:meshes.some(o=>o.material.userData.logEnd),treeMeshes,treeLights,treeTriangles};

// Test the actual deformable terrain where the plaza meets loose snow. The
// at-rest world remains free of pre-painted prints. Reset is part of the test.
world.resetSnowDeformation();
const stamp=(x,z)=>{const [X,Z]=lodgePoint(x,z),y=world.trackHeight(X,Z);
 const changed=world.deformSnow(X,Z,0,0,'vehicle',false,null);
 return {x,z,cleared:world.isCleared(X,Z),changed:changed.length,sink:y-world.trackHeight(X,Z),Y:y};
};
const packed=stamp(15.1,4);
world.resetSnowDeformation();
let loose;
for(let x=-25;x<=-18&&!loose;x+=.5)for(let z=-2;z<=12&&!loose;z+=.5){
 const [X,Z]=lodgePoint(x,z);
 if(world.isCleared(X,Z)||!world.canWalk(X,Z)||world.isIce(X,Z))continue;
 const old=world.trackHeight(X,Z),outside=world.trackHeight(X+1.5,Z);
 const s=stamp(x,z);
 if(s.sink>.025){s.outside=outside-world.trackHeight(X+1.5,Z);world.resetSnowDeformation();s.restored=Math.abs(old-world.trackHeight(X,Z));loose=s;}
 else world.resetSnowDeformation();
}
result.deformation={packed,loose};
// Verify grade along the connected road rather than measuring the visual
// roof meshes. Use the same height as physical suspension.
let maxGrade=0;
for(let i=1;i<lodgePlan.lane.length;i++){
 const a=lodgePlan.lane[i-1],b=lodgePlan.lane[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.2);
 let prev=null;
 for(let k=0;k<=n;k++){const t=k/n,[x,z]=lodgePoint(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),y=world.vehicleSurfaceHeight(x,z);
 if(prev)maxGrade=Math.max(maxGrade,Math.abs(y-prev.y)/Math.hypot(x-prev.x,z-prev.z));prev={x,z,y};}
}
result.maxGrade=maxGrade;
result.starters=[];
const equipment=createEquipment(scene,world,world.getSpawnPoint());
for(let i=0;i<world.starterSledCapacity;i++){
 equipment.reset();if(i)equipment.relocateStarter(i);
 const s=world.getStarterSledSpot(i),[x,z]=lodgeLocal(s.x,s.z);
 const fit=world.canFit(s.x,s.z,.65,1.18,s.yaw);
 const playerReach=seen.has(key(...cell(x,z)));
 const pickupYaw=i===0?Math.PI/2:Math.PI,fx=Math.sin(pickupYaw),fz=Math.cos(pickupYaw);
 const px=s.x+3.8*fx,pz=s.z+3.8*fz;
 const hitchNorth=world.canFit(px,pz,.94,1.74,pickupYaw)&&world.canStretchRope(s.x,s.z-1.11,s.x+2.3*fx,s.z+2.3*fz);
 const matching=Math.hypot(equipment.state.x-s.x,equipment.state.z-s.z)<.01;
 vehicle.setEdition(undefined);vehicle.reset();vehicle.parkAt(new T.Vector3(px,world.surfaceHeight(px,pz),pz),pickupYaw);
 const player=vehicle.position.clone(),mount=vehicle.toggle(player);
 const hitched=equipment.toggleVehicle(vehicle.hitch).ok;
 let snagged=false;const start=equipment.state,initialVehicle=vehicle.position.clone();
 const travel=()=>Math.hypot(initialVehicle.x-vehicle.position.x,initialVehicle.z-vehicle.position.z);
 for(let k=0;k<600&&travel()<4.2;k++){
   const throttle=clamp((1.5-vehicle.speed)*.55+.10,0,1);
   vehicle.update(1/60,{throttle,steer:0,towing:true});
   player.copy(vehicle.position);
   if(equipment.update(1/60,player,vehicle.forward,vehicle.hitch))snagged=true;
 }
 const firstLeg={moved:Math.hypot(start.x-equipment.state.x,start.z-equipment.state.z),vehicleMoved:travel()};
 // Continue the entire trip with the actual rope and sled, not merely a
 // footprint check. Each alternate pickup has a broad turn onto the lane.
 // The northern reserve row needs to turn before the café furniture.
 // The southern row can use the northbound straight pull as its lead-in.
 if(i<4){
   equipment.reset();if(i)equipment.relocateStarter(i);
   vehicle.reset();vehicle.parkAt(new T.Vector3(px,world.surfaceHeight(px,pz),pz),pickupYaw);
   vehicle.toggle(vehicle.position.clone());equipment.toggleVehicle(vehicle.hitch);
 }
 const [vx,vz]=lodgeLocal(vehicle.position.x,vehicle.position.z);
 const route=i===0?[[vx,vz],[12.2,4.85],[14.5,3.8],[15.8,0],...lodgePlan.lane.slice(3)]:
   i<4?[[vx,vz],[vx+.2,vz-.7],[vx+1.5,vz-1.6],[vx+3.4,vz-1.9],[11.3,1.4],[15.8,0],...lodgePlan.lane.slice(3)]:
   [[vx,vz],[vx+.9,vz-1.6],[vx+3.1,vz-2.2],[11.3,-.25],[15.8,0],...lodgePlan.lane.slice(3)];
 // Continue along the existing road until the rear of the sled is
 // outside the base too, not only the snowmobile's skis.
 route.push([25,-21.5],lodgeLocal(...worldPoint(541,216)));
 const curve=new T.CatmullRomCurve3(route.map(vec),false,'centripetal'),length=curve.getLength(),n=Math.ceil(length/.15);
 const samples=Array.from({length:n+1},(_,k)=>{const p=curve.getPointAt(k/n);return V(...lodgePoint(p.x,p.z));});
 let nearest=0,maxErr=0,done=false,elapsed=0,stuck=0,last=vehicle.position.clone();
 for(let step=0;step<60*60;step++){
   const p=vehicle.position;let best=Infinity;
   for(let k=nearest;k<=Math.min(n,nearest+30);k++){
     const d=(samples[k].x-p.x)**2+(samples[k].z-p.z)**2;if(d<best){best=d;nearest=k;}
   }
   maxErr=Math.max(maxErr,Math.sqrt(best));
   const remain=length*(1-nearest/n),target=samples[Math.min(n,nearest+Math.ceil((2.3+Math.abs(vehicle.speed)*.25)/.15))];
   const error=wrap(Math.atan2(target.x-p.x,target.z-p.z)-vehicle.yaw),desired=clamp(remain*.72,.55,1.8);
   vehicle.update(1/60,{throttle:clamp((desired-vehicle.speed)*.47+.09,0,1),steer:clamp(-error*1.55,-1,1),brake:vehicle.speed>desired+.6,towing:true});
   player.copy(p);if(equipment.update(1/60,player,vehicle.forward,vehicle.hitch))snagged=true;
   elapsed=step/60;
   if(Math.hypot(p.x-samples[n].x,p.z-samples[n].z)<.75){done=true;break;}
   if(p.distanceToSquared(last)<1e-8)stuck++;else stuck=0;
   if(stuck>120)break;
   last.copy(p);
 }
 result.starters.push({i,x,z,fit,playerReach,hitchNorth,matching,mount,hitched,snagged,
   tow:equipment.state.tow,...firstLeg,locked:!equipment.canRelocateStarter(),
   exit:{done,elapsed,progress:nearest/n,maxError:maxErr,vehicle:lodgeLocal(vehicle.position.x,vehicle.position.z),sled:lodgeLocal(equipment.state.x,equipment.state.z)}});
}
return result;
}
