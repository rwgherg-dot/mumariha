import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mobile} from '../js/66-mobile.js';
import { GLTFLoader } from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';
import { createVillage,createTerrainClearance } from '../js/19-village.js';
import { lodgePlan,lodgePoint,lodgeLocal,lodgeServices,lodgeParkingPoint,lodgeServiceApproach,lodgeServiceFront,lodgeCafeFront,lodgeCafeCounter,lodgeCafeContains } from '../js/63-lodge-layout.js';

const noop=()=>{};
function setup(){
  const oldDoc=globalThis.document,oldTexture=T.TextureLoader.prototype.load,oldGltf=GLTFLoader.prototype.loadAsync;
  // Rendering is not needed to exercise real architecture or the collision grid.
  // Vendor asset integrity is tested separately by market-vendors.test.mjs.
  const gradient={addColorStop:noop};
  const ctx=new Proxy({}, {get:(target,key)=>target[key]||(key==='measureText'?()=>({width:200}):
    key==='createLinearGradient'||key==='createRadialGradient'?()=>gradient:noop)});
  globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
  T.TextureLoader.prototype.load=()=>new T.Texture();
  GLTFLoader.prototype.loadAsync=()=>new Promise(()=>{});
  try {
    const scene=new T.Scene(),height=(x,z)=>2.8-.025*lodgeLocal(x,z)[0];
    const village=createVillage(scene,height,height,createTerrainClearance());
    return {scene,village,height,walk:(x,z)=>!village.blocks(...lodgePoint(x,z),.34),
      fit:(x,z,yaw=Math.PI)=>!village.blocks(...lodgePoint(x,z),.94,1.74,yaw)};
  }finally{globalThis.document=oldDoc;T.TextureLoader.prototype.load=oldTexture;GLTFLoader.prototype.loadAsync=oldGltf;}
}
const {scene,village,height,walk,fit}=setup();
function pathClear(points,free,step=.10){
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(bx-ax,bz-az);
    const n=Math.max(1,Math.ceil(length/step));
    for(let j=0;j<=n;j++){
      const t=j/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
      if(!free(x,z,yaw))return {x,z,yaw};
    }
  }
  return null;
}
test('real spawn points, multi-player queues and parking stalls remain accessible',()=>{
  assert.equal(walk(lodgePlan.spawn.x,lodgePlan.spawn.z),true);
  assert.equal(walk(lodgePlan.sled.x,lodgePlan.sled.z),true);
  for(const [kind,[x,z]] of Object.entries(lodgeServices)){
    const dz=kind==='tree'?3.45:kind==='rental'?-2.1:1.75;
    for(const dx of [-1.25,0,1.25]){
      const target=[x+dx,z+dz];
      assert.equal(walk(...target),true,kind+' queue '+dx);
      assert.equal(lodgeServiceApproach(kind,...lodgePoint(...target)),true,kind+' frontage');
    }
  }
  for(let i=0;i<3;i++){
    const [x,z]=lodgeLocal(...lodgeParkingPoint(i));
    assert.equal(fit(x,z),true,'garage stall '+i);
    assert.equal(pathClear([[x,z],[x,4],[15.8,0],...lodgePlan.lane.slice(3)],fit),null,'exit '+i);
  }
});
test('pedestrian routes connect arrival, cafe, rentals and all three kiosks',()=>{
  const {spawn}=lodgePlan;
  const start=[spawn.x,spawn.z];
  for(const [kind,[x,z]] of Object.entries(lodgeServices)){
    const target=[x,z+(kind==='tree'?-3.2:kind==='rental'?-2.1:1.9)];
    const route=kind==='rental'?[start,[6.3,3.8],target]:
      kind==='tree'?[start,[-4,2.5],target]:[start,[2.8,-1.7],[x,-1.7],target];
    if(kind==='cafe')route[route.length-1]=[x,lodgeCafeFront+.85];
    assert.equal(pathClear(route,walk),null,kind);
  }
});
test('actual timber terraces share the collision world height, taper into snow and are absent off the deck',()=>{
  for(const [building,front] of [[lodgePlan.main,lodgeServiceFront],[lodgePlan.cafe,lodgeCafeFront]]){
    const sample=v=>village.deckHeight(...lodgePoint(building.x,front+v));
    const atLanding=sample(1.05),atRamp=sample(1.70);
    assert.ok(atLanding>height(...lodgePoint(building.x,front+1.05)));
    assert.ok(atRamp<atLanding);
    assert.equal(sample(2.7),null);
    assert.ok(walk(building.x,front+1.1));
  }
  assert.equal(village.deckHeight(...lodgePoint(lodgePlan.spawn.x,lodgePlan.spawn.z)),null);
});
test('service cannot be activated from behind a kiosk or across its side wall',()=>{
  for(const [kind,[x,z]] of Object.entries(lodgeServices)){
    if(kind==='tree')continue;
    assert.equal(lodgeServiceApproach(kind,...lodgePoint(x,z+(kind==='rental'?2.5:-2.5))),false,kind+' behind');
    assert.equal(lodgeServiceApproach(kind,...lodgePoint(x+4,z+(kind==='rental'?-1.5:1.9))),false,kind+' side');
  }
});
test('buildings and fences stop players, garage is open only at the front',()=>{
  for(const {x,z} of [lodgePlan.main,lodgePlan.rental])assert.equal(walk(x,z),false);
  const cafe=lodgePlan.cafe;
  assert.equal(walk(cafe.x,cafe.z),true,'central cafe aisle');
  assert.equal(walk(cafe.x,cafe.z-cafe.d/2),false,'cafe rear wall');
  assert.equal(walk(cafe.x+cafe.w/2,cafe.z),false,'cafe side wall');
  assert.equal(walk(cafe.x+2.49,lodgeCafeFront),false,'window is not a doorway');
  assert.equal(walk(cafe.x+2.66,cafe.z+.92),false,'table furniture');
  assert.equal(walk(lodgeCafeCounter.x,lodgeCafeCounter.z),false,'counter');
  const p=lodgePlan.parking;
  assert.equal(walk(p.x,p.z+p.d/2),false,'rear wall');
  assert.equal(walk(p.x+p.w/2,p.z),false,'side wall');
  assert.equal(walk(p.x,p.z-p.d/2),true,'front door');
  for(const tree of village.lodgeTrees)assert.ok(village.blocks(tree.x,tree.z,.34),'landscape trunk');
});
test('new architecture is batched, with no static track or footprint meshes',()=>{
  const root=scene.children.find(o=>o.name.includes('Рыболовная база'));
  const meshes=root.children.filter(o=>o.isMesh),lights=root.children.filter(o=>o.isLight);
  assert.ok(meshes.length<55);assert.ok(lights.length<=17);
  assert.ok(meshes.every(o=>!(/track|footprint|колея|след/i.test(o.name))));
  const vertices=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  assert.ok(vertices<300000);
  for(const m of meshes){
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
    if(m.material.map)assert.ok(m.geometry.attributes.uv?.array.every(Number.isFinite));
  }
});

test('three overflow spots fit without blocking garage or the northern road',()=>{
  for(let i=3;i<6;i++){
    const [x,z]=lodgeLocal(...lodgeParkingPoint(i));
    assert.equal(fit(x,z,0),true,'overflow '+i);
    assert.equal(pathClear([[x,z],[x,-6.2],[17.7,-5.7],[20.7,-8.8],[21.74,-15]],fit),null,'overflow exit '+i);
  }
  // With the full parked fleet, any single vehicle can emerge without
  // brushing other parked models in the row; all slots share adequate pitch.
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
    const a=lodgeParkingPoint(i),b=lodgeParkingPoint(j);
    assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=2.7-.00001);
  }
});

test('packed plaza and its banks use one continuous ground instead of permanent overlay meshes',()=>{
  const clearance=createTerrainClearance();
  assert.equal(scene.getObjectByName('Расчищенная парковка'),undefined);
  assert.equal(scene.getObjectByName('Дороги Мумарихи'),undefined);
  const packed=clearance.snowProfile(...lodgePoint(15.1,4));
  assert.ok(packed.packed>.95&&packed.bank<.01);
  const points=[];
  for(let x=-25;x<=25;x+=.5)for(let z=-20;z<=16;z+=.5)
    points.push(clearance.snowProfile(...lodgePoint(x,z)));
  assert.ok(points.some(p=>p.bank>.3&&p.packed<.2));
  assert.ok(points.some(p=>p.packed>.25&&p.packed<.75));
});
test('terrace ramp is pedestrian-only; snow contact vehicles cannot clip through it',()=>{
  for(const [b,front] of [[lodgePlan.main,lodgeServiceFront],[lodgePlan.cafe,lodgeCafeFront]]){
    const x=b.x,z=front+1.6;
    assert.ok(walk(x,z));
    assert.equal(fit(x,z),false);
  }
});
test('only broad lighting remains at medium distances, full fixtures restored near the lodge',()=>{
  const root=scene.children.find(o=>o.name.includes('Рыболовная база'));
  const all=root.children.filter(o=>o.isLight),active=()=>all.filter(o=>o.visible);
  const camera={position:new T.Vector3()};
  const update=x=>{camera.position.set(...[lodgePoint(x,0)[0],3,lodgePoint(x,0)[1]]);village.updateLighting(0,camera);};
  update(0);assert.equal(active().length,all.length);
  update(63);assert.ok(active().length<all.length&&active().length>=3);
  assert.ok(active().some(o=>o.isSpotLight&&o.distance>=20),'central broad lights remain active');
  update(130);assert.equal(active().length,0);
  update(mobile?54:94);assert.ok(active().length>0&&active().length<all.length);
  update(0);assert.equal(active().length,all.length);
});
test('all six parking numbers occupy their own cells in one batched sign atlas',()=>{
  const root=scene.children.find(o=>o.name.includes('Рыболовная база'));
  const sign=root.children.find(o=>o.isMesh&&o.material.map?.image?.width===768&&o.material.map.image.height===128);
  assert.ok(sign);
  const u=sign.geometry.attributes.uv,seen=new Set();
  for(let i=0;i<u.count;i++)seen.add(Math.floor(u.getX(i)*6));
  assert.deepEqual([...seen].sort((a,b)=>a-b),[0,1,2,3,4,5]);
});


test('cafe doorway, floor, counter service and exit use real geometry on both device types',()=>{
  const {x,z,w,d}=lodgePlan.cafe,front=lodgeCafeFront;
  const customer=lodgeServices.cafe[1]+1.75;
  const path=[[x,front+2.2],[x,front+.8],[x,front-.5],[x,customer]];
  const access=village.cafeAccess,door=scene.getObjectByName('Дверь кафе');
  const visitor=dz=>{const [X,Z]=lodgePoint(x,front+dz);return {x:X,y:village.deckHeight(X,Z),z:Z};};
  const outside=visitor(.85),inside=visitor(-1.85);
  const camera={position:new T.Vector3(outside.x,outside.y+1.62,outside.z)};
  const advance=()=>{for(let i=0;i<20;i++)village.updateLighting(0,camera,.05,[outside]);};
  advance();
  assert.equal(door.rotation.y,0,'proximity alone never opens the door');
  assert.equal(walk(x,front),false,'closed door blocks entry');
  assert.ok(access.aimed(outside,{x:0,z:-1}));
  assert.ok(access.toggle(visitor(.506)),'can open when standing right against the leaf');
  advance();assert.ok(door.rotation.y>1.5);
  assert.equal(access.toggle(visitor(.1)),false,'cannot close through a player');
  assert.equal(pathClear(path,walk),null,'entry and central aisle');
  assert.equal(pathClear(path.slice().reverse(),walk),null,'exit');
  assert.equal(fit(x,front),false,'no snowmobile through cafe door');
  assert.ok(lodgeCafeContains(...lodgePoint(x,customer)));
  assert.equal(lodgeCafeContains(...lodgePoint(x,front+.6)),false);
  assert.equal(lodgeServiceApproach('cafe',...lodgePoint(x,front+.6)),false,'no service through front door');
  assert.equal(lodgeServiceApproach('cafe',...lodgePoint(x,customer)),true);
  const floor=village.deckHeight(...lodgePoint(x,customer));
  const porch=village.deckHeight(...lodgePoint(x,front+.3));
  assert.ok(Math.abs(floor-porch)<.08,'small floor transition');
  assert.equal(village.deckHeight(...lodgePoint(x,front-.75)),floor,'fixed floor height');
  const npc=scene.getObjectByName('cafe-trader');
  assert.ok(npc&&scene.getObjectByName('map-trader'),'separate staff anchors');
  const [wx,wz]=lodgePoint(...lodgeServices.cafe);
  assert.ok(Math.hypot(npc.position.x-wx,npc.position.z-wz)<.001);
  assert.equal(npc.position.y,floor);
  assert.equal(access.menus.books.length,5);
  const book=access.menus.nearest({...inside,x:inside.x+1.1},{x:1,z:0});
  assert.equal(book?.name,'Меню на столе');
  assert.equal(access.menus.nearest(visitor(-2.6),{x:0,z:-1})?.name,'Меню на стойке');
  assert.ok(access.toggle(inside));advance();
  assert.equal(walk(x,front),false,'manual close');
  assert.ok(access.toggle(inside));advance();
  assert.ok(door.rotation.y< -1.5,'opens away from player inside');
  assert.equal(pathClear(path.slice().reverse(),walk),null);
});
