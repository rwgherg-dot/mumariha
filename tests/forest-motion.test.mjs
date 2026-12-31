import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
import {createMappedForest} from '../js/58-mapped-forest.js';

function fixture(t,options,mobile=false){
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const previous=globalThis.matchMedia;
  globalThis.matchMedia=()=>({matches:mobile});
  t.after(()=>{if(previous)globalThis.matchMedia=previous;else delete globalThis.matchMedia;});
  // The real near model has these proportions. A box exercises exactly the
  // same instance culling and streaming code without browser image decoding.
  t.mock.method(GLTFLoader.prototype,'load',(url,done)=>{
    const geometry=new T.BoxGeometry(.41,1,.42).translate(0,.5,0);
    const tree=new T.Mesh(geometry,new T.MeshStandardMaterial());
    tree.name=url.includes('near')?'spruceNear':'spruceFar';
    done({scene:tree});
  });
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1.78,.1,2000);
  const forest=createMappedForest(scene,{clearsTree:()=>false,lodgeTrees:[]},()=>0,()=>20,
    {west:-958,east:460,north:-1045,south:529},()=>.6);
  forest.apply(options);
  forest.load();
  function move(x,z,yaw=0){
    now+=290;
    camera.position.set(x,1.65,z);
    camera.rotation.y=yaw;
    camera.updateMatrixWorld();
    forest.update(camera,1/60,{direction:0,wind:3,gustWind:5});
    return scene.children.filter(m=>m.visible&&m.name==='Detailed spruce LOD');
  }
  return {forest,camera,move};
}

test('turns cull each spruce and walking only changes trees crossing the near limit',t=>{
  const {move,forest,camera}=fixture(t,{trees:100,nearTrees:1,stream:0});
  const matrix=new T.Matrix4();
  let writes=0,peak=0,culled=0;
  move(-507,-981);
  const original=T.InstancedMesh.prototype.setMatrixAt;
  t.mock.method(T.InstancedMesh.prototype,'setMatrixAt',function(...args){
    writes++;
    return original.apply(this,args);
  });
  for(let step=0;step<120;step++){
    const before=writes;
    const trees=move(-507+step*.6,-981,step*.13);
    assert.equal(trees.length,16);
    const frustum=new T.Frustum().setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const tree of trees){
      assert.ok(tree.frustumCulled);
      tree.getMatrixAt(0,matrix);
      const expected=tree.geometry.boundingSphere.clone().applyMatrix4(matrix);
      assert.deepEqual(tree.boundingSphere,expected);
      if(!frustum.intersectsObject(tree))culled++;
    }
    peak=Math.max(peak,writes-before);
  }
  assert.ok(peak<12 && writes>0,'reordering must not rewrite all 16 slots');
  assert.ok(culled>0,'off-screen high detail should not be submitted');
  forest.setNearTrees(false);
  for(const {trees,mesh} of forest.cells)if(mesh)for(const p of trees){
    p.mesh.getMatrixAt(p.index,matrix);
    assert.ok(Math.abs(matrix.elements[12]-p.x)<.001);
  }
});

test('distant tree queue respects the frame budget and abandons stale regions',t=>{
  const {move,forest}=fixture(t,{trees:75,nearTrees:0,stream:1,woods:300});
  move(-507,-981);
  const initial=forest.cells.filter(c=>c.mesh).length;
  for(let i=1;i<=4;i++){
    move(-507,-981,i);
    assert.equal(forest.cells.filter(c=>c.mesh).length,initial+i);
  }
  for(let i=0;i<10;i++)move(370,335,i);
  assert.ok(forest.cells.filter(c=>c.mesh).length>0);
  assert.ok(!forest.cells.some(c=>c.mesh && c.trees.some(p=>p.x< -300 && p.z< -700)));
});

test('mobile streaming preserves tree transforms and full-density bounds on return',t=>{
  const {move,forest}=fixture(t,{trees:40,nearTrees:0,stream:0,woods:300},true);
  move(-507,-981);
  const resident=forest.cells.filter(c=>c.mesh);
  assert.ok(resident.length);
  const reference=new T.Object3D(),matrix=new T.Matrix4();
  for(const {mesh,trees,bounds} of resident){
    const box=new T.Box3();
    for(const [i,p] of trees.entries()){
      reference.position.set(p.x,p.y,p.z);
      reference.rotation.set(p.lean,p.angle,0);
      reference.scale.set(p.height*p.width,p.height,p.height*p.width);
      reference.updateMatrix();
      mesh.getMatrixAt(i,matrix);
      for(let j=0;j<16;j++)assert.ok(Math.abs(matrix.elements[j]-Math.fround(reference.matrix.elements[j]))<1e-5);
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(matrix));
    }
    assert.ok(mesh.boundingBox.containsBox(box));
    assert.ok(box.expandByScalar(1e-5).containsBox(mesh.boundingBox));
    assert.notEqual(bounds,mesh.boundingBox);
  }
  const cached=resident.map(c=>c.bounds);
  move(370,335);
  assert.ok(resident.every(c=>!c.mesh));
  forest.apply({trees:100,nearTrees:0,stream:0,woods:300});
  move(-507,-981);
  resident.forEach((c,i)=>{
    assert.equal(c.bounds,cached[i]);
    assert.ok(c.mesh.boundingBox.equals(cached[i]));
    assert.equal(c.mesh.count,c.trees.length);
  });
});
