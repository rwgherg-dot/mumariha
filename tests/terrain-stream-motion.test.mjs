import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BufferAttribute,BufferGeometry,PerspectiveCamera,Vector3} from 'three';
import {createTerrainStream} from '../js/76-terrain-stream.js';

function sector(x,z,onFill){
  const geometry=new BufferGeometry();
  geometry.boundingBox=new Box3(new Vector3(x-1,-1,z-1),new Vector3(x+1,1,z+1));
  return {mesh:{geometry,visible:false},fill(){
    onFill();
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(9),3));
  }};
}

test('approaching hidden terrain prepares one sector per frame before turning',t=>{
  t.mock.method(performance,'now',()=>0);
  const camera=new PerspectiveCamera(60,1,.1,250);
  let fills=0;
  const tiles=[-25,-15,-5,5,15,25].map(x=>sector(x,100,()=>fills++));
  const update=createTerrainStream(tiles);
  for(let i=0;i<15;i++){
    camera.position.z=i;
    fills=0;
    update(camera,false,{stream:3});
    assert.ok(fills<=1);
    assert.ok(tiles.every(tile=>!tile.mesh.visible));
  }
  assert.ok(tiles.every(tile=>tile.mesh.geometry.hasAttribute('position')));
  camera.rotation.y=Math.PI;
  fills=0;
  update(camera,false,{stream:3});
  assert.equal(fills,0);
  assert.ok(tiles.every(tile=>tile.mesh.visible));
});

test('near ground remains immediate, visible work takes priority over speculation and shares its deadline',t=>{
  let time=0;
  t.mock.method(performance,'now',()=>time);
  const camera=new PerspectiveCamera(60,1,.1,260);
  const order=[];
  const near=sector(0,-10,()=>{time+=3;order.push('near');});
  const far=sector(0,-180,()=>order.push('far'));
  const edge=sector(132,-180,()=>order.push('edge'));
  const update=createTerrainStream([edge,far,near]);
  update(camera,false,{stream:2});
  assert.deepEqual(order,['near']);
  assert.equal(near.mesh.visible,true);
  update(camera,false,{stream:1});
  assert.deepEqual(order,['near','far']);
  update(camera,false,{stream:1});
  assert.deepEqual(order,['near','far','edge']);
  assert.equal(edge.mesh.visible,false);
  camera.rotation.y=-.23;
  update(camera,false,{stream:1});
  assert.equal(edge.mesh.visible,true);
  assert.deepEqual(order,['near','far','edge']);
});

test('shadow passes can warm a boundary sector without showing it before its range',t=>{
  t.mock.method(performance,'now',()=>0);
  const camera=new PerspectiveCamera(60,1,.1,100);
  let fills=0;
  const tile=sector(0,-225,()=>fills++),update=createTerrainStream([tile]);
  update(camera,{padding:32},{stream:0});
  assert.equal(fills,1);
  assert.equal(tile.mesh.visible,false);
  camera.position.z=-20;
  update(camera,{padding:32},{stream:0});
  assert.equal(tile.mesh.visible,true);
  assert.equal(fills,1);
});

test('one hidden sector leaves budget for visible ground and shadow casters',t=>{
  t.mock.method(performance,'now',()=>0);
  const view=new PerspectiveCamera(60,1,.1,250),order=[];
  const hidden=sector(0,112,()=>order.push('hidden'));
  const other=sector(0,120,()=>order.push('other'));
  const shadow=sector(0,95,()=>order.push('shadow'));
  const visible=sector(0,-200,()=>order.push('visible'));
  const update=createTerrainStream([hidden,other,shadow,visible]);
  update(view,{shadowRadius:100},{stream:4});
  assert.deepEqual(order,['shadow','visible','hidden']);
  assert.ok(shadow.mesh.visible&&visible.mesh.visible);
  assert.ok(!hidden.mesh.visible&&!other.mesh.visible);
  update(view,false,{stream:4});
  assert.deepEqual(order,['shadow','visible','hidden','other']);
});

test('a turn finishes an in-progress buffer without showing incomplete terrain',t=>{
  let time=0;
  t.mock.method(performance,'now',()=>time);
  const camera=new PerspectiveCamera(60,1,.1,250);
  const order=[];
  const partial=sector(0,100,()=>order.push('finished'));
  const finish=partial.fill;
  let started=false;
  partial.fill=()=>{
    if(started)return finish();
    started=true;
    time+=4;
    return false;
  };
  const next=sector(0,110,()=>order.push('next'));
  const update=createTerrainStream([next,partial]);
  update(camera,false,{stream:3});
  assert.ok(started&&!partial.mesh.visible&&!next.mesh.visible);
  camera.rotation.y=Math.PI;
  update(camera,false,{stream:3});
  assert.deepEqual(order,['finished','next']);
  assert.ok(partial.mesh.visible&&next.mesh.visible);
});
