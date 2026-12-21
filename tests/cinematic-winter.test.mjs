import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { polarActivity, createCinematicWinter, createFilmCamera } from '../js/55-cinematic-winter.js';

test('aurora responds to the shared clock, day, clouds and user preference',()=>{
  const night=977;
  assert.equal(polarActivity(night,0,1,1),1);
  assert.equal(polarActivity(night+1440,0,1,1),0);
  assert.equal(polarActivity(night+4*1440,0,1,1),1);
  assert.equal(polarActivity(night,1,1,2),0);
  assert.equal(polarActivity(night,0,0,2),0);
  assert.equal(polarActivity(night,0,1,0),0);
  assert.equal(polarActivity(night+1440,0,.5,2),.25);
});

function fixture() {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,16/9,.045,2000);
  const lake=new T.Mesh(undefined,new T.MeshStandardMaterial());
  const sky=new T.Mesh(undefined,new T.ShaderMaterial());
  const glass=new T.MeshStandardMaterial();
  scene.add(lake,sky,camera);
  sky.position.set(1,2,3);
  camera.position.copy(sky.position);
  const fx=createCinematicWinter(scene,sky,lake,new T.DirectionalLight(),new T.HemisphereLight(),glass);
  const settings={cinematic:1,extreme:1,reflections:1,planar:768,ice:100,sharp:25,
    bloom:70,shafts:95,haze:65,clouds:1,aurora:1};
  const apply=(changes={})=>fx.apply({...settings,...changes},[lake.material]);
  const previous={};
  let bound=previous;
  const renderer={
    extensions:{has:()=>false},shadowMap:{autoUpdate:true},
    getDrawingBufferSize:s=>s.set(1920,1080),
    setRenderTarget:t=>{bound=t;},getRenderTarget:()=>bound,
  };
  return {renderer,fx,camera,lake,sky,previous,glass,apply};
}

test('reflection throttles captures, reuses the target, releases it when disabled',()=>{
  const {renderer,fx,camera,lake,sky,previous,glass,apply}=fixture();
  const targets=[];
  renderer.render=(scene,view)=>{
    targets.push(renderer.getRenderTarget());
    assert.equal(view.position.y,-2);
    assert.ok(sky.position.equals(view.position));
    assert.equal(lake.visible,false);
    assert.equal(camera.visible,false);
    assert.equal(renderer.shadowMap.autoUpdate,false);
  };
  fx.capture(renderer,camera,0);
  assert.equal(targets.length,0);
  apply();
  assert.equal(lake.material.defines.SUPER_WINTER,1);
  fx.capture(renderer,camera,1);
  fx.capture(renderer,camera,15);
  fx.capture(renderer,camera,65);
  assert.equal(targets.length,2);
  assert.equal(targets[0],targets[1]);
  assert.deepEqual([targets[0].width,targets[0].height],[768,432]);
  assert.equal(fx.uniforms.lakeMirror.value,targets[0].texture);
  assert.equal(renderer.getRenderTarget(),previous);
  let released=false;
  targets[0].addEventListener('dispose',()=>{released=true;});
  apply({planar:0});
  assert.equal(released,true);
  assert.equal(fx.uniforms.lakeMirror.value,null);
  assert.equal(fx.uniforms.mirrorReady.value,0);
  glass.emissiveIntensity=1;
  apply({cinematic:0});
  assert.equal(glass.emissiveIntensity,0);
  assert.equal('SUPER_WINTER' in lake.material.defines,false);
  assert.equal('SUPER_WINTER' in sky.material.defines,false);
});

test('a failed reflection pass still restores the original camera, lake, sky and target',()=>{
  const {renderer,fx,camera,lake,sky,previous,apply}=fixture();
  apply();
  renderer.render=()=>{throw new Error('test interruption');};
  assert.throws(()=>fx.capture(renderer,camera,0),/test interruption/);
  assert.equal(renderer.getRenderTarget(),previous);
  assert.equal(renderer.shadowMap.autoUpdate,true);
  assert.ok(sky.position.equals(camera.position));
  assert.equal(camera.visible,true);
  assert.equal(lake.visible,true);
  assert.equal(fx.uniforms.mirrorReady.value,0);
});

test('low shot and stabilisation leave the gameplay camera unchanged',()=>{
  const shot=createFilmCamera();
  const {camera}=fixture();
  const game={camera,world:{surfaceHeight:()=>0},transport:{mode:()=>null},helicopter:{active:false}};
  const low=shot(game,2,10);
  assert.notEqual(low,camera);
  assert.equal(low.position.y,.24);
  assert.equal(low.aspect,camera.aspect);
  assert.equal(camera.position.y,2);
  camera.position.x=2;
  const smooth=shot(game,2,26);
  assert.ok(smooth.position.x>1 && smooth.position.x<2);
  assert.equal(shot(game,0,30),camera);
  game.transport.mode=()=>'driver';
  assert.equal(shot(game,2,42).position.y,2);
});
