import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {lowFog,runningGear,struggle} from '../js/107-weather-effects.js';

test('mist covers all six layers across the complete fade range',()=>{
  const scene=new T.Scene(),update=lowFog(scene),mesh=scene.children[0];
  const camera=new T.PerspectiveCamera();
  camera.position.set(50,1.6,-90);
  update(60,camera,{mist:1},1,-15);
  assert.equal(mesh.visible,true);
  assert.equal(mesh.count,6);
  assert.equal(mesh.position.x,50);
  assert.equal(mesh.position.z,-90);
  const {innerRadius,outerRadius,thetaSegments}=mesh.geometry.parameters;
  assert.ok(innerRadius<=3 && innerRadius>2.9);
  assert.ok(outerRadius*Math.cos(Math.PI/thetaSegments)>=115);
  update(60,camera,{mist:1},1,30);
  assert.equal(mesh.visible,false);
});

test('expired wet prints stop updating and a new catch restarts the batch',()=>{
  const scene=new T.Scene(),marks=struggle(scene),mesh=scene.children[0];
  const stamp=()=>marks.contact({lengthCm:42},1,0,2,.2,1);
  for(let i=0;i<60;i++)stamp();
  marks.tick(.01,0);
  assert.equal(mesh.count,96);
  assert.ok(mesh.visible);
  marks.tick(30,1);
  assert.equal(mesh.count,0);
  assert.equal(mesh.visible,false);
  stamp();marks.tick(.01,0);
  assert.equal(mesh.count,2);
  assert.ok(mesh.visible);
  marks.clear();
  assert.equal(mesh.visible,false);
});

test('exhaust dissipates on shutdown and resumes on restart',()=>{
  const scene=new T.Scene(),root=new T.Group();
  const gear=runningGear(scene,root,{},{},true),cloud=scene.children[0];
  const step=active=>gear.step(1/60,4,.7,true,{snowfall:.3,temperature:-16,gustWind:7,direction:.35,light:.9},active);
  step(false);assert.equal(cloud.visible,false);
  for(let i=0;i<120;i++)step(true);
  assert.ok(cloud.geometry.drawRange.count>10);
  step(false);assert.ok(cloud.visible);
  const opacity=cloud.geometry.getAttribute("puff");
  const levels=Array.from({length:cloud.geometry.drawRange.count},(_,i)=>opacity.getY(i));
  assert.ok(Math.min(...levels)<.1 && Math.max(...levels)>.2);
  for(let i=0;i<100;i++)step(false);
  assert.equal(cloud.visible,false);
  step(true);assert.equal(cloud.geometry.drawRange.count,1);
  gear.dispose();assert.equal(scene.children.length,0);
});
