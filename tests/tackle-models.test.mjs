import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import { TACKLE, ITEMS } from '../js/20-tackle.js';
import { createTackleModel, createRodHandle, disposeTacklePreview } from '../js/21-tackle-models.js';
const slots=new Set(['rod','reel','lure','supply']);
function audit(root){
  const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());
  assert.ok(!bounds.isEmpty()&&size.toArray().every(v=>Number.isFinite(v)&&v>0&&v<2));
  let triangles=0,meshes=0;
  root.traverse(m=>{
    if(!m.isMesh)return;meshes++;
    const g=m.geometry, p=g.getAttribute('position'), n=g.getAttribute('normal'), u=g.getAttribute('uv');
    assert.ok(p.count>0&&n.count===p.count&&u.count===p.count&&g.index);
    for(const a of [p,n,u])assert.ok(a.array.every(Number.isFinite));
    assert.ok(g.index.array.every(v=>v>=0&&v<p.count));
    assert.ok(g.index.count%3===0);
    triangles+=g.index.count/3;
    assert.ok(m.material.isMeshStandardMaterial);
    assert.ok(m.material.roughness>=0&&m.material.roughness<=1&&m.material.metalness>=0&&m.material.metalness<=1);
  });
  assert.ok(triangles>=100&&triangles<26000,`triangles: ${triangles}`);
  assert.ok(meshes<=30,`meshes: ${meshes}`);
  return {bounds,size,triangles,meshes};
}
test('all redesigned catalog objects have finite indexed UV and normal geometry and a bounded draw budget',()=>{
  let count=0;
  for(const item of TACKLE.filter(i=>slots.has(i.slot))){
    const root=createTackleModel(item);
    try{audit(root);}catch(error){throw new Error(item.id+': '+error.message,{cause:error});}
    finally{disposeTacklePreview(root);}
    count++;
  }
  assert.ok(count>=330);
});
test('equipped reel is visible on the real handle, with one independent crank and a fixed blank attachment',()=>{
  for(const rod of ['U1','U5','P5','S5'])for(const reel of ['reel-0','reel-8','reel-17']){
    const model=createRodHandle(ITEMS[rod],ITEMS[reel]);
    const crank=model.getObjectByName('crank');assert.ok(crank?.isGroup);
    assert.equal(model.userData.blankAnchor,.108);
    assert.equal(model.userData.reelId,reel);
    model.updateMatrixWorld(true);
    const before=model.children.filter(c=>c!==crank).map(c=>c.matrix.clone());
    crank.rotation.x-=.4;model.updateMatrixWorld(true);
    assert.equal(crank.rotation.x,-.4);
    assert.deepEqual(model.children.filter(c=>c!==crank).map(c=>c.matrix.toArray()),before.map(m=>m.toArray()));
    audit(model);disposeTacklePreview(model);
  }
});
function signature(item){
  const root=createTackleModel(item),arr=[];
  root.traverse(m=>{if(m.isMesh)arr.push([m.geometry.getAttribute('position').count,m.geometry.index.count]);});
  const b=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  disposeTacklePreview(root);return JSON.stringify([arr,b.toArray()]);
}
test('jigs, spoons, balances and three reel mechanisms differ in geometry, not only material',()=>{
  for(const ids of [
    ['drop','ant','nymph','goat','banana','ball','cone','devil','uralka'],
    ['spoon-nail','spoon-tri','spoon-cast','spoon-deep','salmo-2'],
    ['balance-small','balance-wide','balance-long','balance-slim'],
    ['reel-0','reel-8','reel-17'],
    ['maggot','dough','larva','fish-cut','shrimp','corn','bloodworm','worm','minnow','feed']]){
    assert.equal(new Set(ids.map(id=>signature(ITEMS[id]))).size,ids.length);
  }
});
test('color variants retain their geometry and family, and do not alter gameplay item data',()=>{
  for(const id of ['ant','drop','spoon-cast','balance-long','rapala']){
    const a=ITEMS[id],b=ITEMS[id+'-color-red'];
    const root=createTackleModel(b);assert.ok(root.userData.lureForm);disposeTacklePreview(root);
    // Merging depends on material grouping, but extents and total triangles must match.
    const aa=createTackleModel(a),bb=createTackleModel(b);
    const x=audit(aa),y=audit(bb);assert.equal(x.triangles,y.triangles);
    assert.ok(x.size.distanceTo(y.size)<1e-8);
    assert.equal(a.shape,b.shape);assert.equal(a.weight,b.weight);
    disposeTacklePreview(aa);disposeTacklePreview(bb);
  }
});
test('every redesigned item has a stable cell in supplemental atlases',()=>{
  const text=fs.readFileSync(new URL('../js/23-market-ui.js',import.meta.url),'utf8');
  const ids=JSON.parse(text.match(/const thumbnailIds = (\[.*?\]);/)[1]);
  for(const i of TACKLE.filter(i=>slots.has(i.slot))){
    const cell=ids.indexOf(i.id);assert.ok(cell>=0,i.id);
    assert.ok(fs.existsSync(new URL('../assets/images/tackle-thumbs-'+Math.floor(cell/108)+'.webp',import.meta.url)));
  }
});
