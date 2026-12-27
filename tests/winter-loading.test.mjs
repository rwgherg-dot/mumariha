import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture,TextureLoader} from 'three';
import {loadWinterMaterial,prepareWinterMaps} from '../js/43-winter-materials.js';

test('low detail skips normals and toggling detail reuses downloaded textures',async t=>{
  const requests=[];
  t.mock.method(TextureLoader.prototype,'loadAsync',async url=>{
    requests.push(url);
    return new Texture();
  });
  for(const kind of ['fresh','packed','bank','ice','scraped','plough']){
    const low=prepareWinterMaps(await loadWinterMaterial(kind,false),4);
    assert.equal(low.normalMap,null);
    assert.ok(!requests.at(-1).includes('NormalGL'));
    const [high,again]=await Promise.all([loadWinterMaterial(kind),loadWinterMaterial(kind,true)]);
    assert.equal(high.map,low.map);
    assert.equal(high.roughnessMap,low.roughnessMap);
    assert.ok(high.normalMap instanceof Texture);
    assert.equal(again.normalMap,high.normalMap);
    assert.equal((await loadWinterMaterial(kind,false)).normalMap,null);
  }
  assert.equal(requests.length,18);
  assert.equal(requests.filter(url=>url.includes('NormalGL')||url.includes('_nor_gl_')).length,6);
});
