import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,PerspectiveCamera} from 'three';
import {createRoadVisibility} from '../js/75-road-visibility.js';

test('road visibility preserves triangle order, draws the final partial chunk and restores full views',()=>{
  const g=new BufferGeometry(),vertices=[],indices=[];
  for(const [x,z,count] of [[0,-50,128],[0,50,128],[0,-80,3]]){
    const base=vertices.length/3;
    vertices.push(x-3,0,z,x+3,0,z,x,1,z);
    for(let i=0;i<count;i++)indices.push(base,base+1,base+2);
  }
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));g.setIndex(indices);
  const camera=new PerspectiveCamera(60,1,.1,100);
  const update=createRoadVisibility(g);
  const draw=()=>Array.from(g.index.array.slice(0,g.drawRange.count));
  update(camera);
  assert.deepEqual(draw(),indices.slice(0,384).concat(indices.slice(768)));
  const version=g.index.version;
  update(camera);assert.equal(g.index.version,version);
  camera.rotation.y=Math.PI;update(camera);
  assert.deepEqual(draw(),indices.slice(384,768));
  camera.far=20;camera.updateProjectionMatrix();update(camera);
  assert.equal(g.drawRange.count,0);
  update(null);assert.deepEqual(draw(),indices);
  update(camera);assert.equal(g.drawRange.count,0);
  camera.far=100;camera.updateProjectionMatrix();update(camera);
  assert.deepEqual(draw(),indices.slice(384,768));
});
