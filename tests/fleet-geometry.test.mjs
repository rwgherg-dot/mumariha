import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createSnowmobileModel,createSnowmobile} from '../js/12-snowmobile.js';
import {fleet} from '../js/68-career.js';

test('each garage model has moving runners, a supported track and a smaller mobile mesh',()=>{
  const scene=new T.Scene();
  const unique=new Set();
  for(const edition of fleet){
    const twin=edition.id==='trail';
    let fullCount;
    for(const lite of [false,true]){
      const model=createSnowmobileModel(scene,{edition,lite});
      const {root}=model;
      const tracks=root.getObjectsByProperty('name','track');
      assert.equal(tracks.length,twin?2:1);
      const runner=root.getObjectByName(twin?'skiCenter':'skiLeft');
      assert.ok(runner);
      assert.equal(!!root.getObjectByName('skiRight'),!twin);
      const glass=root.getObjectByName('windshield');
      assert.ok(glass);
      if(!lite)unique.add(new T.Box3().setFromObject(glass).max.y.toFixed(3));
      model.setSteer(.83);
      assert.ok(runner.rotation.y<0);
      model.setSuspension(.05,-.042);
      model.stepMotion(.033,6.32);
      let triangles=0;
      root.traverseVisible(o=>{
        if(!o.isMesh)return;
        const g=o.geometry;
        triangles+=(g.index||g.attributes.position).count/3*(o.isInstancedMesh?o.count:1);
        g.computeBoundingBox();
        for(const n of [...g.boundingBox.min,...g.boundingBox.max])assert.ok(Number.isFinite(n));
        if(o.isInstancedMesh){
          for(let i=0;i<o.count;i++){
            const m=new T.Matrix4();o.getMatrixAt(i,m);
            assert.ok(m.determinant()>0);
            if(o.parent.name==='undercarriage')assert.ok(Math.abs(m.determinant()-1)<.00001);
          }
        }
      });
      if(!lite)fullCount=triangles;
      else assert.ok(triangles<.68*fullCount);
      for(const id of [1,2,3,4,0])model.setSkins([id,0,0],edition.color);
      model.dispose();assert.equal(scene.children.length,0);
    }
  }
  assert.equal(unique.size,fleet.length);
});

test('changing edition keeps the parking position and retires every old assembly',()=>{
  const scene=new T.Scene(),point=new T.Vector3(18,0,23);
  const world={getParkingSpot:()=>point,parkingYaw:.93,surfaceHeight:()=>0,canWalkPath:()=>true};
  const vehicle=createSnowmobile(scene,world,point);
  const position=vehicle.position;
  for(const edition of [...fleet,undefined,...fleet]){
    vehicle.setEdition(edition);
    vehicle.setSkins([0,0,0]);
    assert.equal(vehicle.position,position);
    assert.equal(vehicle.position.distanceTo(point),0);
    assert.equal(vehicle.getSnapshot().edition,edition?.id);
    assert.equal(scene.children.filter(o=>o.isGroup).length,1);
    assert.equal(scene.children.filter(o=>o.isPoints).length,1);
    const current=scene.children.find(o=>o.isGroup);
    vehicle.setEdition(edition);
    assert.ok(scene.children.includes(current));
    const eye=vehicle.getDriverEyePosition(new T.Vector3());
    assert.ok(eye.y>1.3&&eye.y<1.9);
    assert.ok(vehicle.hitch.distanceTo(position)>1);
  }
});
