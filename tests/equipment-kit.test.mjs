import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {createEquipment} from '../js/10-equipment.js';

const world={surfaceHeight:()=>0,parkingYaw:0,canWalkPath:()=>true,canStretchRope:()=>true,advanceFootprint:()=>1};
test('equipment exists in one physical location, and a second load cannot be carried',()=>{
  const scene=new THREE.Scene(),kit=createEquipment(scene,world,[0,0]),p=new THREE.Vector3(kit.state.x,0,kit.state.z);
  const forward=new THREE.Vector3(0,0,1);
  assert.deepEqual(kit.state.locations,{drill:'sled',chair:'sled',rod:'sled',box:'sled'});
  assert.equal(kit.interact('drill',p).ok,true);
  assert.equal(kit.interact('rod',p).ok,false);
  assert.equal(kit.toggle(p).reason,'hands');
  assert.equal(kit.place(p,forward),'drill');
  assert.equal(kit.state.locations.drill,'ground');
  assert.equal(kit.interact('drill',p).ok,false);
  assert.equal(kit.pickup('drill').ok,true);assert.equal(kit.interact('drill',p).ok,true);
  assert.equal(kit.state.locations.drill,'sled');
  assert.equal(kit.interact('chair',p).ok,true);kit.place(p,forward,true);
  assert.equal(kit.nearChair(p),true);
  assert.equal(kit.interact('rod',p).ok,true);
  assert.equal(kit.state.locations.chair,'ground');
  kit.reset([0,0]);
  assert.equal(kit.held,null);assert.equal(kit.nearChair(p),false);
  assert.ok(Object.values(kit.state.locations).every(v=>v==='sled'));
});

test('the original model supplies a lid hinge with the expected closed rotation',()=>{
  const b=readFileSync(new URL('../assets/models/tackle-box.glb',import.meta.url));
  assert.equal(b.readUInt32LE(0),0x46546c67);
  const gltf=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.ok(gltf.nodes.some(n=>n.name==='tackle-box_lid'));
  assert.ok(gltf.nodes.some(n=>n.extras?.license==='CC0-1.0'));
  const scene=new THREE.Scene(),kit=createEquipment(scene,world,[0,0]),p=new THREE.Vector3(kit.state.x,0,kit.state.z);
  const f=new THREE.Vector3(0,0,1),camera=new THREE.PerspectiveCamera(60,1,.05,30);scene.add(camera);
  kit.interact('box',p);kit.place(p,f);
  const box=scene.children.find(o=>o.userData.setOpen);
  camera.position.copy(p).add(new THREE.Vector3(0,1.4,0));
  camera.lookAt(box.position.clone().add(new THREE.Vector3(0,.08,0)));scene.updateMatrixWorld(true);
  assert.equal(kit.aim(camera,p,'idle'),'box');
  assert.equal(kit.openBox(),true);
  for(let i=0;i<60;i++)kit.updateVisuals(1/60,camera,'idle');
  assert.equal(kit.updateVisuals(1/60,camera,'idle'),true);
  kit.closeBox();assert.equal(kit.updateVisuals(1/60,camera,'idle'),false);
});
test('a caught fish is an actual sled child and sold fish are removed',()=>{
  const scene=new THREE.Scene(),kit=createEquipment(scene,world,[0,0]);
  const model=new THREE.Mesh(new THREE.BoxGeometry(.4,.1,.07));
  scene.add(model);kit.storeFish({model,bounds:new THREE.Box3().setFromObject(model)});
  kit.tagFish(42);
  assert.equal(kit.state.fishCount,1);assert.notEqual(model.parent,scene);
  kit.syncFish([],()=>{throw Error('not needed');});
  assert.equal(model.parent,null);assert.equal(kit.state.fishCount,0);
});
