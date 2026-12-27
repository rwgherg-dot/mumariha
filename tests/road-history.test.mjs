import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainClearance} from '../js/19-village.js';
import {roadHistoryProfile,createRoadHistory,roadCoordTexel} from '../js/79-road-history.js';
import {worldPoint,lodgePoint} from '../js/63-lodge-layout.js';
import {readFileSync} from 'node:fs';

test('road wear shape is varied, physically subtle and absent from the whole lodge plaza and fields',()=>{
  let hMin=Infinity,hMax=-Infinity,types=[false,false,false];
  for(let s=0;s<180;s+=.47)for(let a=-4;a<=4;a+=.1){
    const p=roadHistoryProfile({route:2,along:s,across:a,radius:5,gap:Math.abs(a)-5,plazaGap:16});
    hMin=Math.min(hMin,p.height);hMax=Math.max(hMax,p.height);
    [p.car,p.heavy,p.sled].forEach((value,i)=>{if(value>.3)types[i]=true;});
    assert.ok(p.height>=-.016&&p.height<=.062);
  }
  assert.ok(hMax-hMin>.05&&types.every(Boolean));
  const clearance=createTerrainClearance();
  for(let x=-22;x<23;x+=1.2)for(let z=-14;z<15;z+=1.2){
    assert.equal(roadHistoryProfile(clearance.roadProjection(...lodgePoint(x,z))).height,0);
  }
  assert.equal(roadHistoryProfile({gap:2,plazaGap:20}).height,0);
});

test('sparse road coordinates match the actual routes, with no slab or second road',()=>{
  const clearance=createTerrainClearance();
  const uniforms=createRoadHistory(clearance,{loadScans:false}),atlas=uniforms.roadHistoryCoords.value;
  const [minX,minZ,w,h]=uniforms.roadHistoryBounds.value.toArray();
  assert.ok(w<2048&&h<2048&&w*h*16<14e6);
  const [x,z]=worldPoint(556,216);
  assert.ok(roadCoordTexel(uniforms,x,z)?.[3]>256);
  const [px,pz]=lodgePoint(2.8,3.7);
  assert.equal(roadCoordTexel(uniforms,px,pz)?.[3]||0,0);
  assert.ok(atlas.image.data.byteLength<w*h*16*.55);
  for(let dz=0;dz<15;dz+=.71)for(let dx=0;dx<15;dx+=.73){
    const xx=x+dx-7,zz=z+dz-7;
    const p=clearance.roadProjection(Math.floor(xx)+.5,Math.floor(zz)+.5),t=roadCoordTexel(uniforms,xx,zz);
    if(p.gap<=1&&p.plazaGap>.40&&Number.isFinite(p.along)){
      assert.ok(t?.[3]>256);assert.ok(Math.abs(t[0]-p.across)<1e-4);assert.ok(Math.abs(t[1]-p.along)<1e-4);
    }else assert.equal(t?.[3]||0,0);
  }
  assert.equal(readFileSync(new URL('../assets/graphics/materials/road-history-scans.webp',import.meta.url)).subarray(8,12).toString(),'WEBP');
});

test('road junctions fade old wear and centreline heights are measured at real route points',()=>{
  const c=createTerrainClearance(),height=(x,z)=>3+.021*x-.014*z;
  c.setRoadGrade(height);
  const intersection=c.roadProjection(...worldPoint(552,215));
  assert.ok(intersection.junction<.1&&intersection.secondGap<0);
  assert.equal(roadHistoryProfile(intersection).height,0);
  const straight=c.roadProjection(...worldPoint(564,220));
  assert.ok(straight.junction>.9);
  assert.ok(Math.abs(straight.grade-height(straight.x,straight.z))<1e-8);
});
