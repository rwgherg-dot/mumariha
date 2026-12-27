import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Vector3} from 'three';
import {createVehicleLights} from '../js/77-vehicle-lights.js';

function source(x,on=true){
  const root=new Group(),chassis=new Group();
  root.add(chassis);root.position.x=x;
  return {root,chassis,yl:1,zl:1,on,brake:false};
}
function setup(){
  const scene=new Scene(),view={position:new Vector3()};
  const update=createVehicleLights(scene);
  const lamps=()=>{const result=[];scene.traverseVisible(o=>{if(o.isLight)result.push(o);});return result;};
  const lights=lamps();
  return {lights,step(local,...others){
    update(view,local,new Map(others.map((lights,i)=>[i,{vehicle:{lights}}])));
    assert.deepEqual(lamps().map(l=>l.uuid),lights.map(l=>l.uuid));
    assert.equal(lamps().filter(l=>l.castShadow).length,1);
    return lights.map(l=>l.intensity);
  }};
}
test('vehicle issue, lights, braking and return keep shader light counts stable',()=>{
  const {lights,step}=setup(),local=source(4);
  assert.deepEqual(step(null),[0,0,0]);
  assert.deepEqual(step(local),[880,115,.24]);
  assert.equal(lights[0].position.x,4);
  local.on=false;local.brake=true;
  assert.deepEqual(step(local),[0,0,5.4]);
  local.root.visible=false;
  assert.deepEqual(step(local),[0,0,0]);
  assert.equal(lights[0].shadow.autoUpdate,false);
});
test('local high beam takes priority and remote beams follow nearest lit models',()=>{
  const {lights,step}=setup(),local=source(4),a=source(16),b=source(9),c=source(110);
  assert.deepEqual(step(local,a,b,c),[880,660,.24]);
  assert.equal(lights[1].position.x,9);
  assert.deepEqual(step(null,a,b,c),[660,660,.24]);
  assert.equal(lights[0].position.x,9);
  assert.equal(lights[1].position.x,16);
  assert.deepEqual(step(null,c),[0,0,0]);
});

test('parked headlights reuse shadows and movement invalidates them immediately',t=>{
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const {lights,step}=setup(),local=source(4);
  const shadow=lights[0].shadow;
  let passes=0;
  for(let i=0;i<240;i++){
    now=i*1000/240;
    step(local);
    if(shadow.needsUpdate)passes++;
    shadow.needsUpdate=false;
  }
  assert.equal(passes,10);
  local.root.position.x+=.2;
  step(local);
  assert.ok(shadow.needsUpdate);
  shadow.needsUpdate=false;
  step(null);
  step(local);
  assert.ok(shadow.needsUpdate);
});
