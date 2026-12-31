import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleWeather, snowOptics, normalizeWeatherOverride, weatherLabel } from '../js/51-weather.js';
import * as THREE from '../assets/vendor/three.module.min.js';

import {createSnowfall,snowDrawCount} from "../js/52-snowfall.js";

test('weather independently supports calm snow, dry high wind and blizzards',()=>{
  const calm=sampleWeather(10,{snow:90,wind:0});
  assert.equal(calm.snowfall,.9);assert.equal(calm.wind,0);assert.equal(calm.gustWind,0);assert.equal(calm.storm,0);
  assert.match(weatherLabel({...calm,visibility:101}),/Сильный снегопад.*штиль/);
  const clear=sampleWeather(10,{snow:0,wind:25});
  assert.equal(clear.cloud,0);assert.equal(clear.storm,0);assert.equal(clear.snowfall,0);
  const storm=sampleWeather(10,{snow:100,wind:25});
  assert.equal(storm.storm,1);assert.match(weatherLabel({...storm,visibility:30}),/Метель/);
  assert.deepEqual(normalizeWeatherOverride({snow:1.5,wind:-1}),{snow:null,wind:null});
  assert.deepEqual(normalizeWeatherOverride({snow:0,wind:0}),{snow:0,wind:0});
});

test('natural schedule is deterministic, continuous and contains all combinations',()=>{
  let clear=false,stillSnow=false,storm=false;
  for(let t=0;t<2400;t+=.25){
    const w=sampleWeather(t),next=sampleWeather(t+.25);
    assert.deepEqual(w,sampleWeather(t));
    assert.ok(w.snowfall>=0&&w.snowfall<=1&&w.wind>=0&&w.wind<=25);
    assert.ok(Math.abs(w.snowfall-next.snowfall)<.02);
    assert.ok(Math.abs(w.wind-next.wind)<.5);
    clear ||= w.snowfall<.03&&w.wind>9;
    stillSnow ||= w.snowfall>.75&&w.wind<3;
    storm ||= w.storm>.7;
  }
  assert.ok(clear&&stillSnow&&storm);
});

test('visibility decreases with snow and further with wind, dry wind keeps the same haze',()=>{
  const still=snowOptics(.9,0),windy=snowOptics(.9,20);
  assert.ok(still.visibility>80&&still.visibility<130);
  assert.ok(windy.visibility<still.visibility*.60);
  assert.ok(snowOptics(1,25).visibility>=25&&snowOptics(1,25).visibility<=40);
  assert.equal(snowOptics(0,0).visibility,snowOptics(0,25).visibility);
  for(let wind=0;wind<=25;wind+=5){
    for(let i=1;i<=100;i++)assert.ok(snowOptics(i/100,wind).density>=snowOptics((i-1)/100,wind).density);
  }
});

test('graphics quality has bounded GPU counts; clear weather and disabled snow draw no particles',()=>{
  const total=(q,s,a=100)=>[0,1,2].reduce((n,i)=>n+snowDrawCount(i,q,s,a),0);
  assert.equal(total(0,1),7900);
  assert.equal(total(3,1),105800);
  assert.ok(total(3,.2)>total(0,.2)*10);
  assert.ok(total(3,.3)<total(3,1));
  assert.equal(total(3,0),0);assert.equal(total(3,1,0),0);
  for(let q=1;q<=3;q++)assert.ok(total(q,1)>total(q-1,1));
});

test('real Three scene shares GPU uniforms, changes density without allocating geometry, obeys camera and light',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  camera.position.set(12,1.7,-9);
  const light=new THREE.SpotLight(0xffedce,54,30,.4);
  light.position.set(12,1.3,-9);light.target.position.set(12,1.2,-20);
  scene.add(light,light.target);
  const effect=createSnowfall(scene);
  const volumes=scene.children.filter(m=>m.isPoints);
  assert.equal(volumes.length,3);
  assert.ok(volumes.every(m=>m.material.depthTest&&!m.material.depthWrite&&m.material.fog));
  const arrays=volumes.map(m=>m.geometry.attributes.position.array);
  effect.setSnowAmount(100,3);effect.setViewportHeight(600);
  effect.updateSnow(.016,camera,sampleWeather(10,{snow:100,wind:0}),10,0);
  assert.equal(volumes.reduce((n,m)=>n+m.geometry.drawRange.count,0),105800);
  assert.equal(volumes[0].material.uniforms.wind.value.length(),0);
  assert.deepEqual(volumes[0].material.uniforms.cameraOrigin.value.toArray(),camera.position.toArray());
  assert.equal(volumes[0].material.uniforms.lampPosition.value[0].w,30);
  const storm=sampleWeather(10,{snow:100,wind:25});
  for(let i=0;i<180;i++)effect.updateSnow(1/60,camera,storm,10+i/60,1);
  assert.ok(volumes[0].material.uniforms.wind.value.length()>15);
  effect.setSnowAmount(100,0);effect.updateSnow(.016,camera,storm,13,1);
  assert.equal(volumes.reduce((n,m)=>n+m.geometry.drawRange.count,0),7900);
  effect.setSnowAmount(0,3);effect.updateSnow(.016,camera,storm,14,1);
  assert.ok(volumes.every((m,i)=>!m.visible&&m.geometry.attributes.position.array===arrays[i]));
  effect.reset();effect.setSnowAmount(100,3);effect.updateSnow(.016,camera,sampleWeather(15,{snow:0,wind:25}),15,1);
  assert.ok(volumes.every(m=>!m.visible));
});

test('snow follows moving lights, hidden fixtures and replacements without rescanning scenery',t=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const lodge=new THREE.Group(),fixture=new THREE.SpotLight(0xffffff,4,12);
  lodge.add(fixture);
  scene.add(lodge);
  const snow=createSnowfall(scene);
  const visits=t.mock.method(scene,'traverseVisible');
  const weather=sampleWeather(0,{snow:90,wind:0});
  const lamps=scene.children.find(o=>o.isPoints).material.uniforms.lampPosition.value;
  function step(){
    snow.updateSnow(.016,camera,weather,1,1);
    return lamps.map(l=>l.w);
  }
  assert.deepEqual(step(),[12,0,0]);
  const light=new THREE.SpotLight(0xffffff,3,30);
  light.position.x=4;
  scene.add(light);
  assert.deepEqual(step(),[12,30,0]);
  light.position.x=6;
  step();
  assert.equal(lamps[1].x,6);
  lodge.visible=false;
  assert.deepEqual(step(),[0,30,0]);
  scene.remove(lodge,light);
  assert.deepEqual(step(),[0,0,0]);
  lodge.visible=true;
  scene.add(lodge);
  assert.deepEqual(step(),[12,0,0]);
  assert.equal(visits.mock.callCount(),0);
});
