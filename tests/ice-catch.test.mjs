import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createIceMotion,createIcePicker,TOSS_SECONDS} from '../js/109-ice-catch.js';

function fish(){
  return {model:new T.Group(),baseX:1,baseZ:-1,rollSide:-1,yaw:.73,flopTime:-TOSS_SECONDS,
    tossStart:new T.Vector3(0,1,0),tossRotation:new T.Quaternion(),
    bounds:new T.Box3(new T.Vector3(-.4,-.15,-.08),new T.Vector3(.3,.1,.1))};
}

test('resting fish still follows snow and can be thrown again',()=>{
  let tail=0,splash=0,prints=0;
  const update=createIceMotion(()=>tail++,{contact:()=>prints++},{play:()=>splash++});
  const item=fish(),items=[item];
  for(let i=0;i<61*60;i++)update(items,1/60,()=>0);
  assert.equal(splash,1);
  assert.ok(prints>1);
  const end=item.model.position.clone(),rotation=item.model.quaternion.clone(),calls=tail;
  update(items,1/60,()=>.125);
  assert.equal(tail,calls);
  assert.equal(item.model.position.y,end.y+.125);
  assert.ok(item.model.quaternion.equals(rotation));
  item.flopTime=-TOSS_SECONDS;
  item.restOffset=null;
  update(items,.02,()=>0);
  assert.ok(item.model.position.y>.9);
  update(items,.38,()=>0);
  assert.equal(splash,2);
});

test('only the nearest visible catch within reach is selected, with no stale hits',t=>{
  const pick=createIcePicker(),camera=new T.PerspectiveCamera(65,1,.05,40);
  const a=fish(),b=fish(),items=[a,b];
  for(const item of items){
    const body=new T.Mesh(new T.BoxGeometry(.4,.4,.4),new T.MeshBasicMaterial());
    item.model.add(new T.Group().add(body));
  }
  const move=(item,z)=>{item.model.position.z=z;item.model.updateMatrixWorld();};
  move(a,-1);move(b,-2);
  assert.equal(pick(items,camera,camera.position),a);
  assert.ok(Math.abs(pick.distance-.8)<1e-5);
  a.model.children[0].visible=false;
  assert.equal(pick(items,camera,camera.position),b);
  move(a,-3);move(b,-2.35);
  const rays=t.mock.method(T.Raycaster.prototype,'intersectObjects');
  assert.equal(pick(items,camera,camera.position),null);
  assert.equal(pick.distance,Infinity);
  assert.equal(rays.mock.callCount(),0);
});
