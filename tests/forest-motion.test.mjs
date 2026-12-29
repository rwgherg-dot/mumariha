import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
import {createMappedForest} from '../js/58-mapped-forest.js';

function fixture(t,options){
  let now=0;
  t.mock.method(performance,'now',()=>now);
  const previous=globalThis.matchMedia;
  globalThis.matchMedia=()=>({matches:false});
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
  const forest=createMappedForest(scene,{clearsTree:()=>false},()=>0,()=>20,
    {west:-958,east:460,north:-1045,south:529});
  forest.apply(options);
  forest.load();
  function move(x,z,yaw=0){
    now+=290;
    camera.position.set(x,1.65,z);
    camera.rotation.y=yaw;
    camera.updateMatrixWorld();
    forest.update(camera);
    return scene.children.filter(m=>m.visible&&m.name==='Detailed spruce LOD');
  }
  return {forest,camera,move};
}

test('turns cull each spruce and walking only changes trees crossing the near limit',t=>{
  const {move,forest,camera}=fixture(t,{trees:100,detail:1,stream:0});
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
  forest.restore();
  for(const p of forest.points){
    p.mesh.getMatrixAt(p.index,matrix);
    assert.ok(Math.abs(matrix.elements[12]-p.x)<.001);
  }
});

test('distant tree queue respects the frame budget and abandons stale regions',t=>{
  const {move,forest}=fixture(t,{trees:75,detail:0,stream:1,woods:300});
  move(-507,-981);
  const initial=forest.meshes.length;
  for(let i=1;i<=4;i++){
    move(-507,-981,i);
    assert.equal(forest.meshes.length,initial+i);
  }
  for(let i=0;i<10;i++)move(370,335,i);
  assert.ok(forest.meshes.length>0);
  assert.ok(!forest.points.some(p=>p.mesh && p.x< -300 && p.z< -700));
});
