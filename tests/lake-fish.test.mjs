import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const ids=['roach','rudd','ide','chub','dace','bleak','silver-bream','whitefish','zander','berch','ruff','burbot'];

test('lake fish have valid surfaces, embedded textures and a centered X axis for tail bending',()=>{
  for(const id of ids){
    const bytes=readFileSync(new URL('../assets/models/'+id+'.glb',import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'glTF',id);
    assert.equal(bytes.readUInt32LE(8),bytes.length,id);
    const end=20+bytes.readUInt32LE(12);
    const gltf=JSON.parse(bytes.toString('utf8',20,end));
    const prim=gltf.meshes[0].primitives[0];
    const p=gltf.accessors[prim.attributes.POSITION];
    assert.ok(Math.abs(p.min[0]+.5)<.01 && Math.abs(p.max[0]-.5)<.03,id);
    assert.equal(gltf.nodes[0].name,id);
    const tex=gltf.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index;
    assert.ok(gltf.bufferViews[gltf.images[gltf.textures[tex].source].bufferView].byteLength>0,id);
    const buffer=bytes.subarray(end+8);
    const offset=a=>gltf.bufferViews[a.bufferView].byteOffset+(a.byteOffset||0);
    for(const key of ['POSITION','NORMAL','TEXCOORD_0']){
      const a=gltf.accessors[prim.attributes[key]];
      assert.equal(a.componentType,5126,id);
      assert.equal(a.count,p.count,id);
      const size=key==='TEXCOORD_0'?2:3;
      const stride=gltf.bufferViews[a.bufferView].byteStride||size*4;
      for(let i=0;i<a.count;i++){
        const start=offset(a)+i*stride;
        let lengthSq=0;
        for(let j=0;j<size;j++)lengthSq+=buffer.readFloatLE(start+4*j)**2;
        assert.ok(Number.isFinite(lengthSq),id);
        if(key==='NORMAL')assert.ok(Math.abs(lengthSq-1)<.001,id+' normal '+i);
      }
    }
  }
});
