import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeContactPressure, contactCenter, skiYaw, sampleSnowmobileSupport, snowSink, supportPressure } from '../js/60-snowmobile-contact.js?v=rightlane1';
import { createSnowDeformation } from '../js/56-snow-deformation.js?v=rightlane1';
import { createSnowTracks } from '../js/44-snow-tracks.js?v=rightlane1';
import { createSnowImprints, SCAN_REPEAT } from '../js/61-snow-imprints.js?v=rightlane1';
import { createDriveState, stepDrive, steeringRate, steeringGrip, driverViewYaw } from '../js/59-snowmobile-dynamics.js?v=ride3';
import { createSnowGrid, SNOW_FIELDS as F } from '../js/78-snow-terrain.js';
import { createTerrainClearance } from '../js/19-village.js?v=rightlane1';

function fixture(spacing=1.8,half=4,canCompress=()=>true,packed=false){
  const axis=Array.from({length:half*2+1},(_,i)=>(i-half)*spacing),n=axis.length,N=n*n;
  const scene=new THREE.Scene(),ground=new THREE.BufferGeometry(),indices=[];
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;indices.push(a,a+n,a+1,a+1,a+n,a+n+1);}
  ground.setIndex(indices);
  const grid=packed?createSnowGrid(axis,axis,()=>[.10,0,0,1,1,1,1,10],()=>0):null;
  const deformation=createSnowDeformation(scene,new THREE.MeshBasicMaterial(),axis,axis,
    grid?grid.column(F.height):new Float32Array(N).fill(.65),grid?grid.column(F.depth):new Float32Array(N).fill(.5),grid?grid.column(F.bank):new Float32Array(N),
    Float32Array.from({length:N*3},(_,i)=>i%3===1?1:0),new Float32Array(N*3).fill(1),canCompress,grid?{grid,fields:F}:{});
  deformation.registerTile(ground,0,0,n-1,n-1,new Float32Array(N).fill(1));
  return {deformation,ground,scene};
}
const field=()=>createSnowImprints({west:-25,east:1500,north:-25,south:1500},{loadScans:false});
function candidateIds(f,x,z){
  const g=f.uniforms.imprintGrid.value,look=f.uniforms.imprintLookup.value.image.data;
  const index=f.uniforms.imprintIndices.value.image.data;
  const tx=Math.floor((x-g.x)/8),tz=Math.floor((z-g.y)/8),slot=look[(tz*g.z+tx)*4]-1;
  if(slot<0)return [];
  const i=Math.floor(x-g.x)%8,j=Math.floor(z-g.y)%8;
  const start=slot*128*4+(j*8+i)*8;
  return Array.from(index.subarray(start,start+8)).filter(Boolean);
}
test('distinct belt, ski and sled footprints, with actual steering and runner locations',()=>{
  const p=makeContactPressure(0,0,0);
  assert.ok(p(0,-.8)>.90&&p(.20,-.8)>.80);
  assert.equal(p(.45,-.8),0);assert.ok(p(.45,1.10)>.55&&p(-.45,1.10)>.55);
  assert.equal(p(0,1.10),0);assert.equal(p(.45,1.9),0);
  const r=makeContactPressure(3,4,Math.PI/2);
  assert.ok(r(2.2,4)>.90&&r(4.1,3.55)>.55);assert.equal(r(4.1,4),0);
  const turn=makeContactPressure(0,0,0,1),a=skiYaw(1,1);
  assert.ok(turn(.45+Math.sin(a)*.5,.95+Math.cos(a)*.5)>.5);
  assert.ok(turn(.45,.95+.5)<.2);
  const tub=makeContactPressure(0,0,0,0,'sled'),loaded=makeContactPressure(0,0,0,0,'sled',true);
  assert.ok(tub(.30,0)>tub(0,0)&&tub(0,0)>.2);
  assert.ok(loaded(.30,0)>tub(.30,0));
  assert.equal(tub(.68,0),0);
});
test('compaction leaves load-bearing snow, even in a tall drift',()=>{
  assert.equal(snowSink(0,1),0);
  assert.ok(snowSink(.24,.93)>.04&&snowSink(.24,.93)<.05);
  assert.ok(snowSink(0,.93,1)>.025&&snowSink(0,.93,1)<.033);
  assert.ok(snowSink(.7,.93)<.072);
  const base=(x,z)=>z>0?.60:.08;
  const support=(x,z,kind)=>base(x,z)-snowSink(z>0?.65:0,supportPressure(kind));
  const climb=sampleSnowmobileSupport(support,0,.4,0),level=sampleSnowmobileSupport(support,0,-2,0);
  const onBank=sampleSnowmobileSupport(support,0,2,0);
  assert.ok(climb.pitch<-.08);assert.ok(onBank.y-level.y>.20);
});
test('deformation follows three contact patches, including tile seams, and recovers',()=>{
  for(const spacing of [1.8,3.8]){
    const {deformation:d,ground,scene}=fixture(spacing);
    const original=ground.index.array.slice();
    assert.ok(d.stamp(0,0,0).length);
    assert.ok(d.offsetAt(0,-.75)>.045&&d.offsetAt(0,-.75)<.07);
    assert.ok(d.offsetAt(.45,1.10)>.025&&d.offsetAt(-.45,1.10)>.025);
    assert.ok(d.offsetAt(0,1.10)<.025);
    assert.equal(d.offsetAt(.85,1.10),0);
    assert.ok(Math.abs(d.offsetAt(-.00001,-.8)-d.offsetAt(.00001,-.8))<.001);
    for(let i=1;i<=16;i++)d.stamp(0,i*.45,0);
    const before=d.offsetAt(0,2);assert.ok(before>.045);
    assert.ok(d.offsetAt(.45,2)>.024);
    d.tick(410);assert.ok(d.offsetAt(0,2)>0&&d.offsetAt(0,2)<before);
    d.tick(621);assert.equal(d.offsetAt(0,2),0);
    assert.equal(scene.children[0].visible,false);
    assert.deepEqual(ground.index.array,original);
  }
  const {deformation:d}=fixture(1.8,4,(x,z)=>z<.4);
  d.stamp(0,0,0);assert.ok(d.offsetAt(0,-.8)>.045);
  assert.equal(d.offsetAt(.45,1.10),0);
});
test('hull deforms snow without leaving a track-sized trench',()=>{
  const {deformation:d}=fixture(1.8);
  d.stamp(0,0,0,0,'sled',true);
  assert.ok(d.offsetAt(0,0)>.018&&d.offsetAt(0,0)<.035);
  assert.ok(d.offsetAt(.30,0)>d.offsetAt(0,0));
  assert.equal(d.offsetAt(.73,0),0);
});
test('bounded geometry pool continues deforming new snow after long drives',()=>{
  const {deformation:d,scene}=fixture(1.8,106);
  for(let i=0;i<420;i++){
    d.tick(i*.1);
    d.stamp((i%105)*1.78-92,Math.floor(i/105)*4.3-7,0);
  }
  assert.ok(d.offsetAt((419%105)*1.78-92,Math.floor(419/105)*4.3-7-.75)>.038);
  assert.ok(scene.children[0].geometry.drawRange.count<=320*24*24*6);
});
test('surface projection stores actual world-space records, caps overlaps, ages and resets',()=>{
  const f=field();
  f.stamp(0,0,Math.PI/2,.7,-.1,'vehicle');f.stamp(0,0,0,0,3,'sled',true);
  assert.equal(f.count,2);const ids=candidateIds(f,0,0);assert.equal(ids.length,2);
  const data=f.uniforms.imprintRecords.value.image.data;
  assert.ok(Math.abs(data[(ids[0]-1)*16+4]-(SCAN_REPEAT-.1))<.0001);
  assert.equal(data[(ids[1]-1)*16+6],2);assert.equal(data[(ids[1]-1)*16+7],1);
  for(let i=0;i<14;i++)f.stamp(0,0,0,0,i);
  assert.equal(candidateIds(f,0,0).length,8);
  for(let i=0;i<250;i++)f.stamp(i*5,10,0);
  assert.ok(f.activeTiles<=192&&candidateIds(f,1245,10).length);
  f.advance(621);assert.equal(f.count,0);assert.equal(f.activeTiles,0);
  f.stamp(1,1,0);f.reset();assert.equal(f.count,0);assert.equal(candidateIds(f,1,1).length,0);
});
test('scan loading preserves both original local images, instead of drawing a substitute',()=>{
  const doc=globalThis.document,load=THREE.TextureLoader.prototype.load,calls=[];
  globalThis.document={createElementNS(){}};
  THREE.TextureLoader.prototype.load=function(url,success){const texture=new THREE.Texture();calls.push({url,success,texture});return texture;};
  try{
    const f=createSnowImprints({west:0,east:20,north:0,south:20});
    assert.equal(f.uniforms.imprintReady.value,0);
    assert.match(calls[0].url,/assets\/graphics\/snowmobile\/track-color\.webp\?v=scanrestore1$/);
    assert.match(calls[1].url,/assets\/graphics\/snowmobile\/track-bump\.webp\?v=scanrestore1$/);
    calls.forEach(({success,texture})=>success(texture));
    assert.equal(f.uniforms.imprintColor.value,calls[0].texture);
    assert.equal(f.uniforms.imprintBump.value,calls[1].texture);
    assert.equal(f.uniforms.imprintReady.value,1);
  }finally{globalThis.document=doc;THREE.TextureLoader.prototype.load=load;}
});
test('local and remote moving tubs stamp snow; parked and teleported vehicles do not',()=>{
  const doc=globalThis.document,noop=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>noop})})};
  try{
    const imprints=field(),calls=[],scene=new THREE.Scene(),world={imprints,isIce:()=>false,isCleared:()=>false,trackHeight:()=>0,
      deformSnow:(...a)=>{calls.push(a);return [];}};
    const traces=createSnowTracks(scene,world),local={sled:{x:0,z:0,yaw:0,speed:1,tow:'hand',loaded:true}};
    const roster=[{id:'p',phase:'idle',x:3,z:0,sled:{x:3,z:0,yaw:0,speed:0,tow:'none'}}];
    traces.update(.016,{},local,roster);local.sled.z=1.3;traces.update(.016,{},local,roster);
    assert.ok(calls.length>=2&&calls.every(a=>a[4]==='sled'&&a[5]===true));
    const earlier=calls.length;local.sled.z=50;traces.update(.016,{},local,roster);assert.equal(calls.length,earlier);
    roster[0].sled.tow='vehicle';roster[0].sled.speed=1;traces.update(.016,{},local,roster);
    roster[0].sled.z=1.3;traces.update(.016,{},local,roster);assert.ok(calls.length>earlier);
    traces.reset();assert.equal(imprints.count,0);
  }finally{globalThis.document=doc;}
});
test('old gateway spur is gone and the sign sits over the original lake road',()=>{
  const clearance=createTerrainClearance(),point=(u,v)=>[(u-590.64)*3/1.38,(v-223.2)*3/1.40];
  assert.ok(clearance.isCleared(...point(541,216)));
  assert.equal(clearance.isCleared(...point(540.8,225.45)),false);
});
test('bank roll remains symmetric and stable; body-relative camera does not lag turning',()=>{
  const flat=sampleSnowmobileSupport(()=>.5,0,0,0);assert.ok(Math.abs(flat.roll)<1e-8&&Math.abs(flat.pitch)<1e-8);
  const right=sampleSnowmobileSupport(x=>.4+x*.15,0,0,0),left=sampleSnowmobileSupport(x=>.4-x*.15,0,0,0);
  assert.ok(right.roll>.1&&right.roll<.21);assert.ok(Math.abs(right.roll+left.roll)<.00001);
  const rel=.7,oldHead=3.12,newHead=-3.12,view=oldHead+Math.PI+rel;
  const next=driverViewYaw(view,oldHead,newHead,8,.016,true);
  assert.ok(Math.abs(Math.atan2(Math.sin(next-newHead-Math.PI),Math.cos(next-newHead-Math.PI))-rel)<.0001);
  const aligned=driverViewYaw(Math.PI,0,.5,8,.016,false);
  assert.ok(Math.abs(aligned-(Math.PI+.5))<.0001);
});
function stop(surface,dt,brake=true){
  const s=createDriveState();s.speed=10;let time=0,distance=0;
  while(s.speed>0&&time<30){const old=s.speed;stepDrive(s,dt,{brake},surface);distance+=(old+s.speed)*.5*dt;time+=dt;}
  return {time,distance};
}
test('stronger game brakes and steering are progressive and frame-rate independent',()=>{
  const ice=stop({ice:true},1/60),road=stop({},1/60),powder=stop({factor:.7},1/60);
  assert.ok(ice.time>2&&ice.time<3);
  assert.ok(road.time>1.5&&road.time<2.5&&road.time<ice.time);
  assert.ok(powder.time>1.4&&powder.time<road.time);
  assert.ok(stop({ice:true},1/60,false).time>ice.time);
  assert.ok(Math.abs(stop({ice:true},1/30).distance-ice.distance)<.2);
  assert.ok(steeringRate(1,10,0,steeringGrip(true,1))>.7);
  assert.ok(steeringRate(1,20,0,.98)<steeringRate(1,5,0,.98));
  const s=createDriveState();s.speed=10;stepDrive(s,.016,{throttle:-1},{ice:true});
  assert.ok(s.speed>9.9&&s.brake);
  console.log('36 km/h game braking:',{ice,road,powder});
});

test('scan impressions use a separate depth-matched multiply layer, preserving downloaded snow materials',()=>{
  const f=field();
  const map=new THREE.Texture(),normalMap=new THREE.Texture();
  const material=new THREE.MeshStandardMaterial({map,normalMap});
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(10,10).rotateX(-Math.PI/2),material);
  const far=new THREE.Mesh(new THREE.PlaneGeometry(10,10).rotateX(-Math.PI/2).translate(100,0,100),material);
  const layer=f.bindSurface(ground),farLayer=f.bindSurface(far);
  assert.equal(ground.material,material);assert.equal(material.map,map);assert.equal(material.normalMap,normalMap);
  assert.equal(layer.geometry,ground.geometry);assert.equal(layer.material.depthFunc,THREE.EqualDepth);
  assert.equal(layer.material.blendSrc,THREE.ZeroFactor);assert.equal(layer.material.blendDst,THREE.SrcColorFactor);
  assert.equal(layer.material.depthWrite,false);assert.equal(layer.visible,false);
  f.stamp(0,0,0);f.flush();assert.equal(layer.visible,true);assert.equal(farLayer.visible,false);
  f.reset();assert.equal(layer.visible,false);
});

test('ski and tub pressure join consecutive contact centres through turns',()=>{
  const from={x:0,z:0,yaw:0},to={x:.15,z:.45,yaw:.55};
  const pressure=makeContactPressure(to.x,to.z,to.yaw,-.45,'vehicle',false,from);
  for(const side of [-1,1]){
    const a=contactCenter(from.x,from.z,from.yaw,side*.45,.95),b=contactCenter(to.x,to.z,to.yaw,side*.45,.95);
    for(let i=0;i<=10;i++)assert.ok(pressure(a[0]+(b[0]-a[0])*i/10,a[1]+(b[1]-a[1])*i/10)>.55);
  }
  const tub=makeContactPressure(.2,.6,.35,0,'sled',false,from);
  assert.ok(tub(.1,.3)>.26);
  const f=field();
  f.stamp(to.x,to.z,to.yaw,-.45,0,'vehicle',false,from);
  const record=f.uniforms.imprintRecords.value.image.data;
  assert.deepEqual(Array.from(record.subarray(12,16)),[0,0,0,1]);
  f.stamp(50,50,1,0,0,'vehicle',false,from);
  assert.equal(record[28],50);assert.equal(record[29],50);
});
test('original cleared route remains continuous all the way to the ice',()=>{
  const clearance=createTerrainClearance(),points=[[538,222],[541,216],[548,214.5],[552,215],[556,216],[562,219],[566,221],[570,222]];
  for(let i=1;i<points.length;i++){
    const [u,v]=points[i-1],[u1,v1]=points[i];
    for(let t=0;t<=1;t+=.05){
      const x=(u+(u1-u)*t-590.64)*3/1.38,z=(v+(v1-v)*t-223.2)*3/1.4;
      for(const lateral of [-1.25,0,1.25]){
        assert.ok(clearance.isCleared(x+lateral,z));assert.equal(clearance.bankWeight(x+lateral,z),0);
      }
    }
  }
});

test('single ski utility sled rests on the centre runner and on two separate belts',()=>{
  for(const yaw of [0,.8,Math.PI/2,-2.3]){
    const mark=makeContactPressure(4,7,yaw,0,'utility');
    const at=(r,f)=>mark(...contactCenter(4,7,yaw,r,f));
    assert.ok(at(0,.75)>.5);
    assert.equal(at(.45,.75),0);
    assert.ok(at(.222,-.41)>.9);
    assert.ok(at(-.222,-.41)>.9);
    assert.equal(at(0,-.41),0);
    assert.equal(at(.47,-.41),0);
  }
  const samples=[];
  const flat=sampleSnowmobileSupport((r,f,k)=>{samples.push({r,f,k});return .31;},0,0,0,0,true);
  assert.ok(Math.abs(flat.y-.31)<1e-7);
  assert.ok(samples.filter(p=>p.k==='ski').every(p=>p.r===0));
  const slope=sampleSnowmobileSupport(r=>r*.15,0,0,0,0,true);
  assert.ok(Math.abs(slope.roll-Math.atan(.15))<1e-6);
  assert.ok(Math.abs(slope.pitch)<1e-6);
  assert.ok(Math.abs(skiYaw(1,0)+skiYaw(-1,0))<1e-9);
});

test('packed road gets actual shallow deformation even with no loose powder',()=>{
  const {deformation:d}=fixture(1.8,4,()=>true,true);
  d.stamp(0,0,0);
  assert.ok(d.offsetAt(0,-.75)>.024&&d.offsetAt(0,-.75)<.032);
  assert.ok(d.offsetAt(.45,1.10)>.011&&d.offsetAt(.45,1.10)<.019);
  assert.equal(d.offsetAt(.85,1.10),0);
  const old=d.offsetAt(0,-.75);
  for(let i=0;i<30;i++)d.stamp(0,0,0);
  assert.ok(Math.abs(d.offsetAt(0,-.75)-old)<1e-6,'Repeated crossings cannot dig through the crust');
  d.tick(621);assert.equal(d.offsetAt(0,-.75),0);
});
test('compressed track has a rounded cross-section, small unevenness and bounded depth',()=>{
  const {deformation:d}=fixture(1.8);
  for(let i=-6;i<=6;i++)d.stamp(0,i*.30,0);
  const a=d.offsetAt(0,0),b=d.offsetAt(.17,0),c=d.offsetAt(.29,0);
  assert.ok(a>.045&&a<.068);
  assert.ok(a>b&&b>c&&c>0, [a,b,c].join(', '));
  assert.ok(Math.abs(d.offsetAt(0,.4)-d.offsetAt(0,.8))>.0005);
  assert.equal(d.offsetAt(.85,0),0);
});
test('physical compression follows slow motion before the next tread stamp',()=>{
  const doc=globalThis.document,noop=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>noop})})};
  try{
    const imprints=field(),calls=[],scene=new THREE.Scene();
    const world={imprints,isIce:()=>false,isCleared:()=>true,trackHeight:()=>0,
      deformSnow:(...a)=>{calls.push(a);return [];}};
    const traces=createSnowTracks(scene,world),local={driving:true,vehicle:{x:0,z:0,yaw:0,steer:0}};
    traces.update(.016,{},local);assert.equal(calls.length,0);
    local.vehicle.z=.08;traces.update(.016,{},local);
    assert.equal(calls.length,1);assert.equal(calls[0][1],.08);assert.equal(imprints.count,0);
    traces.update(.016,{},local);assert.equal(calls.length,1);
    local.vehicle.z=.39;traces.update(.016,{},local);
    assert.equal(calls.at(-1)[1],.39);assert.equal(imprints.count,0);
    local.vehicle.z=.5;traces.update(.016,{},local);
    assert.equal(imprints.count,1);
  }finally{globalThis.document=doc;}
});

test('old wheel floors leave only a few mm of additional give and scans use full rib spacing',()=>{
  assert.equal(SCAN_REPEAT,.078*96);
  const bare=snowSink(0,.93,1);
  for(const old of [.01,.02,.03,.046]){
    const extra=snowSink(0,.93,1,old);
    assert.ok(extra<bare&&extra>0&&old+extra<=Math.max(.033,old+.003));
  }
});

test('moving track bounds cover live geometry and recovery spreads across ticks',()=>{
  const {deformation,scene}=fixture(1.8,35);
  const g=scene.children[0].geometry;
  for(let i=0;i<40;i++)deformation.stamp(0,i*1.8-36,0);
  const live=g.drawRange.count/(24*24*6);
  assert.ok(live>30);
  const p=new THREE.Vector3();
  for(let i=0;i<g.drawRange.count;i+=23){
    p.fromBufferAttribute(g.attributes.position,g.index.getX(i));
    assert.ok(g.boundingSphere.containsPoint(p));
    assert.ok(g.boundingBox.containsPoint(p));
  }
  deformation.tick(199);
  let processed=0;
  for(let i=1;i<=120;i++){
    const changes=deformation.tick(199+i/60);
    assert.ok(changes.length<=3);
    processed+=changes.length;
  }
  assert.equal(processed,live);
  deformation.tick(625);
  assert.equal(g.drawRange.count,0);
  deformation.stamp(15,12,0);
  assert.ok(g.boundingSphere.containsPoint(new THREE.Vector3(15,.65,12)));
  assert.equal(deformation.offsetAt(0,0),0);
});
