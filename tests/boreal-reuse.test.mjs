import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBorealForest} from '../js/100-boreal.js';

test('groves retain transforms and colours across rescan, density change and return',()=>{
  const scene=new T.Scene(),models=new T.Group();
  const material=new T.MeshStandardMaterial({map:new T.Texture()});
  const geometry=new T.BoxGeometry(.6,1,.6);
  for(const level of ['near','mid','far']){
    for(let i=0;i<(level==='far'?3:6);i++){
      const obj=new T.Mesh(geometry,material);
      obj.name='boreal'+(level==='far'?i:Math.floor(i/2)+'_'+(i%2))+'_'+level;
      models.add(obj);
    }
  }
  const trees=Array.from({length:90},(_,i)=>({
    x:25+i%10,z:1+Math.floor(i/10),angle:0,foliage:0,tone:.8+i/500,snow:.55
  }));
  const cell={minX:25,maxX:34,minZ:1,maxZ:9,mesh:new T.InstancedMesh(geometry,material,90),trees};
  const pose=new T.Matrix4(),color=new T.Color(),camera=new T.PerspectiveCamera();
  let writes=0;
  const forest=createBorealForest(scene,{load:(url,done)=>done({scene:models})},[cell],p=>{
    writes++;
    return pose.makeTranslation(p.x,0,p.z);
  });
  function scan(count){
    cell.mesh.count=count;
    forest.configure({nearTrees:2,shadows:1});
    writes=0;
    forest.position(camera);
    const visible=scene.children.filter(mesh=>mesh.visible);
    assert.equal(visible.length,count?2:0);
    for(const mesh of visible){
      assert.equal(mesh.count,count);
      for(let i=0;i<count;i++){
        mesh.getMatrixAt(i,pose);
        mesh.getColorAt(i,color);
        assert.equal(pose.elements[12],trees[i].x);
        assert.equal(pose.elements[14],trees[i].z);
        assert.equal(color.r,Math.fround(trees[i].tone));
        assert.ok(mesh.boundingSphere.containsPoint(new T.Vector3(trees[i].x,0,trees[i].z)));
      }
    }
  }
  scan(12);
  assert.equal(writes,24);
  scan(12);
  assert.equal(writes,0);
  scan(90);
  scan(7);
  assert.equal(writes,0);
  scan(0);
  scan(90);
  camera.position.x=500;
  forest.position(camera);
  assert.ok(scene.children.every(m=>!m.visible));
  camera.position.x=0;
  scan(90);
});
