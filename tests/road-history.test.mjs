import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainClearance} from '../js/19-village.js';
import {roadHistoryProfile,roadNetworkSignature,createRoadHistory,ROAD_FIELD_VERSION} from '../js/79-road-history.js';
import {buildTrafficNetwork,wheelStrokes} from '../js/81-road-traffic.js';
import {worldPoint,lodgePoint} from '../js/63-lodge-layout.js';
import {readFileSync} from 'node:fs';
import {loadLocalRoadField} from '../scripts/load-road-field.mjs';

const clearance=createTerrainClearance(),surface=loadLocalRoadField(),network=buildTrafficNetwork(clearance.roadNetwork(),clearance.roadProjection);
test('historic journeys use distinct physical wheel, tractor and sled strokes with continuing cornering paths',()=>{
  assert.ok(network.passes.length>=100);
  assert.ok(network.junctions.some(j=>j.a===0&&j.b===2));
  assert.ok(network.passes.some(p=>p.turn&&p.kind==='tractor'));
  const all=network.passes.flatMap(wheelStrokes);
  const families=new Set(all.map(s=>s.type));
  assert.deepEqual([...families].sort(),[1,2,3,4,5]);
  assert.ok(all.some(s=>s.type===3&&s.width>.8&&s.depth>.18));
  assert.ok(all.some(s=>s.type===2&&s.dual&&s.width>.7));
});
test('baked sparse field is compatible with current road network and contains real ruts and raised displaced edges',()=>{
  assert.ok(surface,'regenerate the versioned road field with scripts/build-road-field.mjs');
  assert.equal(surface.signature,roadNetworkSignature(clearance));
  const manifest=JSON.parse(readFileSync(new URL('../assets/graphics/materials/road-history-field-r'+ROAD_FIELD_VERSION+'.json',import.meta.url),'utf8'));
  assert.equal(manifest.signature,surface.signature);
  assert.ok(surface.stats.turns>30&&surface.stats.strokes>200);
  assert.ok(surface.lookup.image.width<=2048&&surface.lookup.image.height<=4096);
  assert.ok(surface.stats.bytes<24e6);
  let min=0,max=0,deep=0,rim=0;
  const [x,z]=worldPoint(556,216),f=new Float32Array(4);
  for(let dz=-6;dz<6;dz+=.20)for(let dx=-6;dx<6;dx+=.20){
    const value=surface.fieldAt(x+dx,z+dz,f);
    min=Math.min(min,value);max=Math.max(max,value);deep=Math.max(deep,f[0]);rim=Math.max(rim,f[1]);
  }
  assert.ok(min<-.07&&max>.015&&deep>.08&&rim>.025);
  const road=createRoadHistory(clearance,{loadScans:false,prepared:surface});
  assert.equal(road.surface,surface);
  assert.equal(road.uniforms.roadHistoryCoords.value,surface.lookup);
  let liveDepth=0,liveRim=0,liveMin=0;
  for(let dz=-6;dz<6;dz+=.20)for(let dx=-6;dx<6;dx+=.20){
    liveMin=Math.min(liveMin,surface.fieldAt(x+dx,z+dz,f));
    liveDepth=Math.max(liveDepth,f[0]);liveRim=Math.max(liveRim,f[1]);
  }
  assert.ok(liveDepth<.052&&liveMin>min&&liveRim<.032);
  assert.ok(liveDepth>.025,'Historic machinery still leaves a visible physical rut');
  createRoadHistory(clearance,{loadScans:false,prepared:surface});
  let reapplied=0;
  for(let dz=-6;dz<6;dz+=.20)for(let dx=-6;dx<6;dx+=.20){
    surface.fieldAt(x+dx,z+dz,f);reapplied=Math.max(reapplied,f[0]);
  }
  assert.equal(reapplied,liveDepth,'Reusing the prepared field does not flatten it again');
  assert.equal(readFileSync(new URL('../assets/graphics/materials/road-history-scans.webp',import.meta.url)).subarray(8,12).toString(),'WEBP');
});
test('the real junction retains layered traffic; plaza and surrounding untouched snow contain no static tracks',()=>{
  const [x,z]=worldPoint(552,215),intersection=clearance.roadProjection(x,z);
  assert.ok(intersection.junction<.1&&intersection.secondGap<0);
  let relief=0,profiles=[];
  for(let dz=-3;dz<3;dz+=.24)for(let dx=-3;dx<3;dx+=.24){
    const xx=x+dx,zz=z+dz,p=clearance.roadProjection(xx,zz);
    if(p.gap<-.6&&p.plazaGap>2.1){
      relief=Math.max(relief,Math.abs(surface.fieldAt(xx,zz)));
      profiles.push(roadHistoryProfile(surface,xx,zz,p));
    }
  }
  assert.ok(relief>.02&&relief<.053&&Math.max(...profiles)-Math.min(...profiles)>.02);
  for(let x=-22;x<23;x+=1.2)for(let z=-14;z<15;z+=1.2){
    const [xx,zz]=lodgePoint(x,z),p=clearance.roadProjection(xx,zz);
    if(p.plazaGap<=.4||p.gap>.16)assert.equal(roadHistoryProfile(surface,xx,zz,p),0);
  }
  assert.equal(roadHistoryProfile(surface,0,0,{gap:2,plazaGap:20}),0);
});
