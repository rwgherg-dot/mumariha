import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,BufferAttribute,BufferGeometry,PerspectiveCamera,Vector3} from 'three';
import {createTerrainStream,cameraRadius} from '../js/76-terrain-stream.js';

function tile(x,z){
  const geometry=new BufferGeometry();
  geometry.setIndex([0,1,2]);
  geometry.boundingBox=new Box3(new Vector3(x-2,-1,z-2),new Vector3(x+2,1,z+2));
  const mesh={geometry,visible:false};
  let fills=0,evictions=0;
  geometry.addEventListener('dispose',()=>evictions++);
  return {mesh,fill(){
    fills++;
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(9),3));
  },counts:()=>[fills,evictions]};
}
test('streaming retains terrain indices, unloads distant tiles and supports return trips',()=>{
  const camera=new PerspectiveCamera(60,1,.1,100);
  const a=tile(0,-50),b=tile(0,-750),behind=tile(0,50);
  const update=createTerrainStream([a,b,behind]);
  update(camera);
  assert.equal(a.mesh.visible,true);
  assert.equal(behind.mesh.visible,false);
  assert.deepEqual(b.counts(),[0,0]);
  const index=a.mesh.geometry.index;
  camera.rotation.y=Math.PI;
  update(camera);
  assert.equal(behind.mesh.visible,true);
  assert.equal(a.mesh.visible,false);
  camera.rotation.y=0;
  camera.position.z=-700;
  update(camera);
  assert.deepEqual(a.counts(),[1,1]);
  assert.equal(a.mesh.geometry.attributes.position,undefined);
  assert.equal(b.mesh.visible,true);
  index.array[2]=0;
  camera.position.z=0;
  update(camera);
  assert.equal(a.mesh.geometry.index,index);
  assert.equal(index.array[2],0);
  assert.deepEqual(a.counts(),[2,1]);
  update(camera,true);
  assert.ok([a,b,behind].every(t=>t.mesh.visible&&t.mesh.geometry.attributes.position));
});
test('wide view includes far corners and avoids repeated allocation when reversing',()=>{
  const camera=new PerspectiveCamera(90,2,.1,100);
  const edge=tile(195,-99);
  const update=createTerrainStream([edge]);
  assert.ok(cameraRadius(camera)>240);
  update(camera);
  assert.equal(edge.mesh.visible,true);
  for(const z of [115,145,115,145,0]){
    camera.position.z=z;
    update(camera);
  }
  assert.deepEqual(edge.counts(),[1,0]);
  camera.aspect=.5;camera.updateProjectionMatrix();
  update(camera);
  assert.equal(edge.mesh.visible,false);
});
