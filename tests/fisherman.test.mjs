import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function glb(name) {
  const b=readFileSync(new URL('../assets/models/'+name+'.glb',import.meta.url));
  assert.equal(b.toString('ascii',0,4),'glTF');
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const end=20+b.readUInt32LE(12);
  return {json:JSON.parse(b.toString('utf8',20,end)),bin:b.subarray(end+8)};
}

test('fisherman has independent clothing, real scale, normals and three triangle budgets',()=>{
  const {json:g}=glb('fisherman_pro');
  for(const [i,target] of [null,15000,5000].entries()){
    const parts=g.nodes.filter(n=>n.name?.startsWith('LOD'+i+'_'));
    const names=parts.map(n=>n.name.slice(5));
    for (const key of ['Helmet','Goggles','Balaclava','Jacket','Pack','Trousers','GloveL','GloveR','Boots','SleeveL','SleeveR']) assert.ok(names.includes(key));
    let count=0,yMin=Infinity,yMax=-Infinity;
    for(const n of parts){
      assert.equal(n.skin,0);
      for(const p of g.meshes[n.mesh].primitives){
        count+=g.accessors[p.indices].count/3;
        for(const a of ['NORMAL','POSITION','TEXCOORD_0','JOINTS_0','WEIGHTS_0'])assert.ok(a in p.attributes);
        const position=g.accessors[p.attributes.POSITION];
        yMin=Math.min(yMin,position.min[1]);yMax=Math.max(yMax,position.max[1]);
      }
    }
    if(i===0) {
      assert.ok(count>=35000 && count<=50000);
      assert.ok(Math.abs(yMax-yMin-1.85)<.005);
    } else assert.equal(count,target);
  }
  assert.ok(!g.nodes.some(n=>n.name?.includes('Auger')));
  const auger=glb('ice_auger').json;
  assert.ok(auger.materials.some(m=>m.name==='Enamel'));
  assert.ok(!auger.skins);
});

test('one skeleton, articulated digits, normalized vertex weights and tiled PBR',()=>{
  const {json:g,bin}=glb('fisherman_pro');
  assert.equal(g.skins.length,1);
  const names=g.skins[0].joints.map(i=>g.nodes[i].name);
  for(const s of ['L','R']) for(const finger of ['Thumb','Index','Middle','Ring','Little'])
    for(let i=0;i<3;i++) assert.ok(names.includes(finger+i+s));
  for(const mesh of g.meshes) for(const p of mesh.primitives){
    const w=g.accessors[p.attributes.WEIGHTS_0],view=g.bufferViews[w.bufferView];
    assert.equal(w.componentType,5126);
    for(let i=0;i<w.count;i++){
      const offset=(view.byteOffset||0)+(w.byteOffset||0)+(view.byteStride||16)*i;
      let total=0;
      for(let j=0;j<4;j++)total+=bin.readFloatLE(offset+4*j);
      assert.ok(Math.abs(total-1)<.0001);
    }
  }
  const coat=g.materials.find(m=>m.name==='Membrane');
  assert.ok(coat.normalTexture && coat.occlusionTexture);
  assert.ok(coat.pbrMetallicRoughness.baseColorTexture && coat.pbrMetallicRoughness.metallicRoughnessTexture);
  assert.ok(coat.pbrMetallicRoughness.baseColorFactor[0]<.05);
  const lens=g.materials.find(m=>m.name==='Chrome').pbrMetallicRoughness;
  assert.ok(!lens.baseColorTexture && lens.roughnessFactor<.12);
});
