import * as THREE from 'three';
import {createSnowDeformation} from '../js/56-snow-deformation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnowGrid,SNOW_FIELDS as F,SNOW_SUBDIVISIONS,ploughClumps,snowShoulderHeight,appendDistantSnowIndices} from '../js/78-snow-terrain.js';
import {createTerrainClearance} from '../js/19-village.js';
import {worldPoint,lodgePoint} from '../js/63-lodge-layout.js';
const eps=1e-6;
test('fine snow field joins coarse cells and neighboring fine cells with matching heights, masks and normal vectors',()=>{
  const gx=[0,1.8,3.6,7.4,11.2],gz=[0,1.8,3.6,7.4];
  const grid=createSnowGrid(gx,gz,(x,z)=>{
    const bank=(Math.sin(x*2+z)+1)/2;
    return [.12+bank*.25,.08+bank*.13,bank,1-bank,1,1,1,3];
  },(x,z)=>x>1.8&&x<7.4);
  for(let j=0;j<gz.length-1;j++)for(let i=1;i<gx.length-1;i++)
    for(let k=0;k<=24;k++)for(let c=0;c<10;c++)
      assert.ok(Math.abs(grid.sampleCell(j*gx.length+i-1,1,k/24,c)-grid.sampleCell(j*gx.length+i,0,k/24,c))<eps);
  for(let j=1;j<gz.length-1;j++)for(let i=0;i<gx.length-1;i++)
    for(let k=0;k<=24;k++)for(let c=0;c<10;c++)
      assert.ok(Math.abs(grid.sampleCell((j-1)*gx.length+i,k/24,1,c)-grid.sampleCell(j*gx.length+i,k/24,0,c))<eps);
  assert.equal(24%SNOW_SUBDIVISIONS,0);
  assert.ok(grid.fine.size>0&&grid.fine.size<(gx.length-1)*(gz.length-1));
  assert.ok([...grid.fine.values()].every(arr=>arr.every(Number.isFinite)));
});
test('refinement preserves subtle bank shape that coarse corners would miss',()=>{
  const grid=createSnowGrid([0,3.6,7.2],[0,3.6,7.2],(x,z)=>{
    const bank=Math.exp(-((x-1.8)**2)/.35);
    return [.1+.2*bank,.05+.1*bank,bank,1-bank,1,1,1,3];
  },x=>x<3.6);
  assert.ok(grid.sample(1.8,1.8,F.height)>.29);
  assert.ok(grid.sample(3.6,1.8,F.height)<.101);
  assert.ok(grid.sample(1.8,1.8,F.bank)>.99);
});
test('existing road and apron have gradual packing and raised shoulders, never a second painted road',()=>{
  const c=createTerrainClearance(),[x,z]=worldPoint(556,216);
  const center=c.snowProfile(x,z);
  assert.ok(center.packed>.99&&center.bank===0);
  assert.ok(c.snowProfile(...lodgePoint(15.1,4)).packed>.96);
  const profiles=Array.from({length:201},(_,i)=>c.snowProfile(x,z-10+i*.1));
  assert.ok(profiles.some(p=>p.packed>.1&&p.packed<.9));
  assert.ok(profiles.some(p=>p.bank>.25));
  for(let i=1;i<profiles.length;i++){
    assert.ok(Math.abs(profiles[i].packed-profiles[i-1].packed)<.16);
    assert.ok(Math.abs(profiles[i].bank-profiles[i-1].bank)<.18);
  }
});

test('adaptive 4/8 refinement matches coarse and mixed-resolution borders at all 24 deformation subdivisions',()=>{
  const gx=[0,1.8,3.6,6.8,10.6],gz=[0,1.8,3.6,6.8];
  const grid=createSnowGrid(gx,gz,(x,z)=>{
    const bank=(Math.sin(x*5+z*2)+1)/2;
    return [.12+bank*.18,.08+bank*.10,bank,1-bank,1,1,1,3];
  },(x,z)=>x<1.8?8:x<6.8?(z<3.6?4:8):0);
  assert.ok([...grid.fine.values()].some(a=>a.div===4));
  assert.ok([...grid.fine.values()].some(a=>a.div===8));
  for(let j=0;j<gz.length-1;j++)for(let i=1;i<gx.length-1;i++)
    for(let k=0;k<=24;k++)for(let c=0;c<10;c++)
      assert.ok(Math.abs(grid.sampleCell(j*gx.length+i-1,1,k/24,c)-grid.sampleCell(j*gx.length+i,0,k/24,c))<eps);
  for(let j=1;j<gz.length-1;j++)for(let i=0;i<gx.length-1;i++)
    for(let k=0;k<=24;k++)for(let c=0;c<10;c++)
      assert.ok(Math.abs(grid.sampleCell((j-1)*gx.length+i,k/24,1,c)-grid.sampleCell(j*gx.length+i,k/24,0,c))<eps);
  assert.ok([...grid.fine.values()].every(arr=>arr.every(Number.isFinite)));
});

test('scraped clumps have real rounded relief and low crests; packed centre and field are unaffected',()=>{
  const clumps=[],crests=[];
  for(let z=0;z<80;z+=.15)for(let x=0;x<5;x+=.15){
    const c=ploughClumps(x,z);
    assert.ok(c>=0&&c<=.301);clumps.push(c);
    assert.ok(Math.abs(c-ploughClumps(x+.01,z))<.025);
    const crest=snowShoulderHeight(.43,0,1,1,c,.5,.5).snow;
    crests.push(crest);
    assert.equal(snowShoulderHeight(.14,1,0,1,c,.5,.5).snow,.022);
    assert.equal(snowShoulderHeight(.14,0,0,1,c,.5,.5).snow,.14);
    assert.equal(snowShoulderHeight(.14,0,1,0,c,.5,.5).snow,0);
  }
  crests.sort((a,b)=>a-b);
  assert.ok(clumps.some(c=>c<.008)&&clumps.some(c=>c>.12));
  assert.ok(crests[Math.floor(crests.length*.75)]>.60);
  assert.ok(crests.at(-1)<=.94);
});

test('distant ground indices cover exactly the same cell and keep every fine edge segment',()=>{
  for(const d of [4,8]){
    const side=d+1,ids=Array.from({length:side*side},(_,i)=>i),out=[];
    appendDistantSnowIndices(out,ids,d);
    assert.ok(out.length/3<=d*d&&out.length%3===0);
    const edges=new Map();let area=0;
    for(let i=0;i<out.length;i+=3){
      const [a,b,c]=out.slice(i,i+3),ax=a%side,az=Math.floor(a/side),bx=b%side,bz=Math.floor(b/side),cx=c%side,cz=Math.floor(c/side);
      const signed=(bz-az)*(cx-ax)-(bx-ax)*(cz-az);
      assert.ok(signed>0);area+=signed/2;
      for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=[Math.min(x,y),Math.max(x,y)].join(',');edges.set(key,(edges.get(key)||0)+1);}
    }
    assert.equal(area,d*d);
    const boundary=[...edges].filter(([,n])=>n===1);
    assert.equal(boundary.length,4*d);
    for(const [key] of boundary){const [a,b]=key.split(',').map(Number);assert.ok(Math.abs(a-b)===1||Math.abs(a-b)===side);}
  }
});

test('actual raycast, mixed index ranges, material and deformed snow share one surface and restore byte-for-byte',()=>{
  const axis=[-3.6,-1.8,0,1.8,3.6],nx=axis.length;
  const grid=createSnowGrid(axis,axis,(x,z)=>{
    const bank=.5+.3*Math.sin(x*3+z);
    return [.22+bank*.18,.12+bank*.10,bank,1-bank,1,1,1,3];
  },x=>x<0?8:x<1.8?4:0);
  const scene=new THREE.Scene(),geometry=new THREE.BufferGeometry(),positions=[],indices=[],distant=[],ranges=[];
  for(let j=0;j<nx-1;j++)for(let i=0;i<nx-1;i++){
    const k=j*nx+i,d=grid.fine.get(k)?.div||1,side=d+1,first=positions.length/3,offset=indices.length;
    for(let v=0;v<=d;v++)for(let u=0;u<=d;u++){
      positions.push(axis[i]+(axis[i+1]-axis[i])*u/d,grid.sampleCell(k,u/d,v/d,F.height),
        axis[j]+(axis[j+1]-axis[j])*v/d);
    }
    for(let v=0;v<d;v++)for(let u=0;u<d;u++){
      const n=first+v*side+u;indices.push(n,n+side,n+1,n+1,n+side,n+side+1);
    }
    if(d>1)appendDistantSnowIndices(distant,Array.from({length:side*side},(_,n)=>first+n),d);
    else distant.push(...indices.slice(offset));
    ranges.push({k,offset,count:indices.length-offset});
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.userData.snowLOD={fullCount:indices.length,farCount:distant.length,active:0,far:false};
  geometry.setIndex(indices.concat(distant));geometry.setDrawRange(0,indices.length);const original=geometry.index.array.slice();
  const mat=new THREE.MeshBasicMaterial(),ground=new THREE.Mesh(geometry,mat);
  scene.add(ground);
  const def=createSnowDeformation(scene,mat,axis,axis,grid.column(F.height),grid.column(F.depth),grid.column(F.bank),
    null,null,()=>true,{grid,fields:F});
  def.registerTile(geometry,0,0,nx-1,nx-1,grid.coast,ranges);
  const patch=scene.children[1],ray=new THREE.Raycaster();
  const probe=(x,z)=>{
    ray.set(new THREE.Vector3(x,3,z),new THREE.Vector3(0,-1,0));
    const hits=ray.intersectObjects([ground,patch],false);
    assert.ok(hits.length,`no surface at ${x},${z}`);
    assert.ok(Math.abs(hits[0].point.y-grid.sample(x,z,F.height)+def.offsetAt(x,z))<1e-5);
  };
  assert.equal(patch.geometry.drawRange.count,0);
  for(const x of [-.08,-.013,.013,.08,.45,1.77,1.83])for(const z of [-1.77,-.81,.19,1.13])probe(x,z);
  geometry.userData.snowLOD.far=true;geometry.setDrawRange(indices.length,distant.length);
  assert.ok(def.stamp(0,0,0).length);
  assert.equal(geometry.userData.snowLOD.far,false);
  assert.ok(geometry.userData.snowLOD.active>0);
  assert.equal(geometry.drawRange.start,0);
  assert.ok(def.offsetAt(0,-.8)>.019&&def.offsetAt(0,-.8)<.041);
  const firstCount=patch.geometry.drawRange.count;
  assert.ok(firstCount>0);
  assert.notDeepEqual(geometry.index.array,original);
  for(const x of [-.08,-.013,.013,.08,.45,1.77,1.83])for(const z of [-1.77,-.81,.19,1.13])probe(x,z);
  const position=patch.geometry.attributes.position,packing=patch.geometry.attributes.snowPacked;
  const activeIndices=patch.geometry.index.array.subarray(0,patch.geometry.drawRange.count);
  for(let i=0;i<activeIndices.length;i+=13){const n=activeIndices[i];
    assert.ok(Math.abs(packing.getX(n)-grid.sample(position.getX(n),position.getZ(n),F.packed))<1e-5);}
  def.tick(500);def.stamp(2.6,2.4,0);
  const bothCount=patch.geometry.drawRange.count;
  assert.ok(bothCount>firstCount);
  def.tick(621);
  assert.ok(patch.geometry.drawRange.count<bothCount&&patch.geometry.drawRange.count>0);
  assert.equal(def.offsetAt(0,-.8),0);
  // New draw ranges always point only into live, correctly packed patches.
  for(const x of [-.08,.08,2.57,2.61])for(const z of [-.81,.19,1.65,2.73])probe(x,z);
  def.reset();assert.equal(patch.geometry.drawRange.count,0);
  assert.equal(geometry.userData.snowLOD.active,0);
  assert.deepEqual(geometry.index.array,original);
});
