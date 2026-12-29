import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {warmTravelSurfaces} from '../js/44-snow-tracks.js';

test('travel warmup restores tracks, overlays and distant terrain even on renderer failure',()=>{
  const scene=new T.Scene(),tracks=new T.Mesh(new T.BoxGeometry()),overlay=new T.Mesh(tracks.geometry);
  const terrain=new T.Mesh(new T.BoxGeometry()),unloaded=new T.Mesh();
  terrain.userData.snowTerrain=unloaded.userData.snowTerrain=true;
  terrain.geometry.setDrawRange(6,12);
  tracks.userData.travelWarmup=true;
  tracks.visible=overlay.visible=false;
  tracks.geometry.setDrawRange(0,0);
  tracks.add(overlay);
  scene.add(tracks,terrain,unloaded);
  assert.throws(()=>warmTravelSurfaces(scene,()=>{
    assert.ok(tracks.visible&&overlay.visible);
    assert.equal(tracks.geometry.drawRange.count,3);
    assert.equal(terrain.frustumCulled,false);
    assert.equal(unloaded.geometry.drawRange.count,Infinity);
    throw Error('draw failed');
  }),/draw failed/);
  assert.ok(!tracks.visible&&!overlay.visible&&terrain.frustumCulled);
  assert.deepEqual(terrain.geometry.drawRange,{start:6,count:12});
  assert.equal(tracks.geometry.drawRange.count,0);
});
