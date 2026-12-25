import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeContactPressure, skiYaw, sampleSnowmobileSupport } from '../js/60-snowmobile-contact.js?v=snowcontact1';
import { createSnowDeformation } from '../js/56-snow-deformation.js?v=snowcontact1';
import { createSnowTracks } from '../js/44-snow-tracks.js?v=snowcontact1';
import { createDriveState, stepDrive } from '../js/59-snowmobile-dynamics.js?v=snowcontact1';

function fixture(spacing=1.8,half=4,canCompress=()=>true){
  const axis=Array.from({length:half*2+1},(_,i)=>(i-half)*spacing),n=axis.length,N=n*n;
  const scene=new THREE.Scene(),ground=new THREE.BufferGeometry(),indices=[];
  for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;indices.push(a,a+n,a+1,a+1,a+n,a+n+1);}
  ground.setIndex(indices);
  const deformation=createSnowDeformation(scene,new THREE.MeshBasicMaterial(),axis,axis,
    new Float32Array(N).fill(.65),new Float32Array(N).fill(.5),new Float32Array(N),
    Float32Array.from({length:N*3},(_,i)=>i%3===1?1:0),new Float32Array(N*3).fill(1),canCompress);
  deformation.registerTile(ground,0,0,n-1,n-1,new Float32Array(N).fill(1));
  return {deformation,ground,scene};
}

test('the belt and two separately steered skis press their actual contact patches',()=>{
  const p=makeContactPressure(0,0,0);
  assert.ok(p(0,-.8)>.90);
  assert.ok(p(.20,-.8)>.80);
  assert.equal(p(.45,-.8),0);
  assert.ok(p(.45,1.10)>.55&&p(-.45,1.10)>.55);
  assert.equal(p(0,1.10),0);
  assert.equal(p(.45,1.9),0);
  const r=makeContactPressure(3,4,Math.PI/2);
  assert.ok(r(2.2,4)>.90);
  assert.ok(r(4.1,3.55)>.55);
  assert.equal(r(4.1,4),0);
  const turn=makeContactPressure(0,0,0,1);
  const a=skiYaw(1,1);
  assert.ok(turn(.45+Math.sin(a)*.5,.95+Math.cos(a)*.5)>.5);
  assert.ok(turn(.45,.95+.5)<.2);
});

test('rendered snow forms three distinct depressions in both terrain resolutions and refills',()=>{
  for(const spacing of [1.8,3.8]){
    const {deformation:d,ground,scene}=fixture(spacing);
    const original=ground.index.array.slice();
    assert.ok(d.stamp(0,0,0).length);
    assert.ok(d.offsetAt(0,-.75)>.30);
    assert.ok(d.offsetAt(.45,1.10)>.10&&d.offsetAt(-.45,1.10)>.10);
    assert.ok(d.offsetAt(0,1.10)<.025);
    assert.equal(d.offsetAt(.85,1.10),0);
    // Shared tile edges remain continuous.
    assert.ok(Math.abs(d.offsetAt(-.00001,-.8)-d.offsetAt(.00001,-.8))<.001);
    for(let i=1;i<=16;i++)d.stamp(0,i*.45,0);
    assert.ok(d.offsetAt(0,2)>.30);
    assert.ok(d.offsetAt(.45,2)>.10);
    d.tick(410);assert.ok(d.offsetAt(0,2)>0&&d.offsetAt(0,2)<.30);
    d.tick(621);assert.equal(d.offsetAt(0,2),0);
    assert.equal(scene.children[0].visible,false);
    assert.deepEqual(ground.index.array,original);
  }
  const {deformation:d}=fixture(1.8,4,(x,z)=>z<.4);
  d.stamp(0,0,0);
  assert.ok(d.offsetAt(0,-.8)>.3);
  assert.equal(d.offsetAt(.45,1.10),0);
});

test('bounded geometry pool continues deforming new snow after long drives',()=>{
  const {deformation:d,scene}=fixture(1.8,106);
  // 400+ coarse patches in a long route; older geometry is recycled.
  for(let i=0;i<420;i++){
    d.tick(i*.1);
    d.stamp((i%105)*1.78-92,Math.floor(i/105)*4.3-7,0);
  }
  assert.ok(d.offsetAt((419%105)*1.78-92,Math.floor(419/105)*4.3-7-.75)>.28);
  assert.ok(scene.children[0].geometry.drawRange.count<=320*20*20*6);
});

test('loaded vehicle decals use the original scanned colour and bump, and follow changed terrain',()=>{
  const savedDocument=globalThis.document,savedLoad=THREE.TextureLoader.prototype.load;
  const noop=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>noop})}),createElementNS:noop};
  const calls=[];
  THREE.TextureLoader.prototype.load=function(url,success){const texture=new THREE.Texture();calls.push({url,success,texture});return texture;};
  try{
    const scene=new THREE.Scene();let height=0;
    const world={isIce:()=>false,isCleared:()=>false,trackHeight:()=>height,
      deformSnow:()=>[{minX:-2,maxX:2,minZ:-2,maxZ:3}]};
    const traces=createSnowTracks(scene,world),mesh=scene.children[1],loc={driving:true,vehicle:{x:0,z:0,yaw:0,steer:0}};
    traces.update(.016,{},loc);loc.vehicle.z=.7;traces.update(.016,{},loc);
    assert.equal(mesh.visible,false);
    assert.equal(calls.length,2);
    assert.match(calls[0].url,/assets\/graphics\/snowmobile\/track-color\.webp\?v=scanrestore1$/);
    assert.match(calls[1].url,/assets\/graphics\/snowmobile\/track-bump\.webp\?v=scanrestore1$/);
    calls.forEach(({success,texture})=>success(texture));
    traces.update(.016,{},loc);
    assert.equal(mesh.visible,true);
    assert.equal(mesh.material.map,calls[0].texture);assert.equal(mesh.material.bumpMap,calls[1].texture);
    const pos=mesh.geometry.attributes.position;
    assert.ok(Math.abs(pos.getX(16)-pos.getX(0)-1.55)<.0001);
    height=-.2;loc.vehicle.z=1.4;traces.update(.016,{},loc);
    assert.ok(Math.abs(pos.getY(0)+.2)<.001);
  }finally{globalThis.document=savedDocument;THREE.TextureLoader.prototype.load=savedLoad;}
});

test('ground-induced roll is symmetric, limited, and absent on level ground',()=>{
  const flat=sampleSnowmobileSupport(()=>.5,0,0,0);
  assert.ok(Math.abs(flat.roll)<1e-8);assert.ok(Math.abs(flat.pitch)<1e-8);
  const right=sampleSnowmobileSupport((x,z)=>.4+x*.15,0,0,0);
  const left=sampleSnowmobileSupport((x,z)=>.4-x*.15,0,0,0);
  assert.ok(right.roll>.1&&right.roll<.21);
  assert.ok(Math.abs(right.roll+left.roll)<.00001);
  assert.ok(Math.abs(sampleSnowmobileSupport(x=>x*4,0,0,0).roll)<=.21);
});
function stop(surface,dt,brake=true){
  const state=createDriveState();state.speed=10;
  let time=0,distance=0;
  while(state.speed>0&&time<30){const old=state.speed;stepDrive(state,dt,{brake},surface);distance+=(old+state.speed)*.5*dt;time+=dt;}
  return {time,distance};
}
test('braking is progressive and moderate on ice and snow; opposite throttle cannot instantly reverse',()=>{
  const ice=stop({ice:true},1/60),road=stop({},1/60),powder=stop({factor:.7},1/60);
  assert.ok(ice.time>3&&ice.time<5);
  assert.ok(road.time>2&&road.time<4&&road.time<ice.time);
  assert.ok(powder.time>1.8&&powder.time<road.time);
  assert.ok(stop({ice:true},1/60,false).time>ice.time);
  assert.ok(Math.abs(stop({ice:true},1/30).distance-ice.distance)<.2);
  const state=createDriveState();state.speed=10;
  stepDrive(state,.016,{throttle:-1},{ice:true});
  assert.ok(state.speed>9.9&&state.brake);
  console.log('36 km/h game braking:',{ice,road,powder});
});
