import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {partitionInstances,treeDrawCount,refreshInstanceBounds} from '../js/53-render-optimise.js';
import {createPublicMultiplayer} from '../js/26-public-network.js?v=polish1';
import {createSnowTracks} from '../js/44-snow-tracks.js?v=snowcontact1';

test('spatial batches preserve instance colour, transforms, density prefix and bounds',()=>{
  const geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshBasicMaterial();
  const original=new THREE.InstancedMesh(geometry,material,12);
  original.userData.treeCount=12;original.castShadow=true;
  const matrix=new THREE.Matrix4();
  for(let i=0;i<12;i++){
    original.setMatrixAt(i,matrix.makeTranslation((i%3)*400,0,Math.floor(i/3)*10));
    original.setColorAt(i,new THREE.Color(i/12,.3,.7));
  }
  const scene=new THREE.Scene();partitionInstances(scene,original);
  assert.equal(scene.children.length,3);
  for(const density of [0,20,50,80,100]){
    const indices=[];
    for(const m of scene.children){
      assert.equal(m.material,material);assert.equal(m.geometry,geometry);assert.equal(m.castShadow,true);
      m.count=treeDrawCount(m,density);
      for(let j=0;j<m.count;j++){
        const i=m.userData.instanceOrder[j];indices.push(i);
        assert.deepEqual(m.instanceMatrix.array.slice(j*16,j*16+16),original.instanceMatrix.array.slice(i*16,i*16+16));
        assert.deepEqual(m.instanceColor.array.slice(j*3,j*3+3),original.instanceColor.array.slice(i*3,i*3+3));
      }
      const previous=m.count;
      refreshInstanceBounds(m);assert.equal(m.count,previous);
      assert.ok(m.boundingSphere.radius>0);
    }
    assert.deepEqual(indices.sort((a,b)=>a-b),Array.from({length:Math.round(12*density/100)},(_,i)=>i));
  }
});

test('pose payload is built only for hello and when a packet is actually due',async()=>{
  const saved=globalThis.WebSocket;
  let link;
  class Socket{
    static OPEN=1;
    constructor(){link=this;this.readyState=1;this.bufferedAmount=0;this.packets=[];}
    send(s){this.packets.push(JSON.parse(s));}
    close(){this.readyState=3;}
  }
  globalThis.WebSocket=Socket;
  try{
    const network=createPublicMultiplayer({onState(){},onRoster(){},onHole(){}});
    let builds=0;
    const provider=()=>({x:++builds,y:0,z:0});
    network.tick(0,provider);assert.equal(builds,0);
    network.connect('test');
    await new Promise(r=>setTimeout(r,5));
    link.onopen();assert.equal(builds,1);
    link.onmessage({data:JSON.stringify({type:'welcome',id:'a',players:[]})});
    network.tick(100,provider);
    for(let i=101;i<180;i++)network.tick(i,provider);
    assert.equal(builds,2);
    link.bufferedAmount=20000;network.tick(180,provider);assert.equal(builds,2);
    link.bufferedAmount=0;network.tick(181,provider);assert.equal(builds,3);
    assert.deepEqual(link.packets.map(p=>p.type),['hello','pose','pose']);
    network.leave();
    assert.equal(link.readyState,3);
    link.onclose({code:1000}); // old socket must not schedule an automatic reconnect
    await new Promise(r=>setTimeout(r,5));
    assert.equal(link.readyState,3);

  }finally{globalThis.WebSocket=saved;}
});

test('snow tracks retain live stamps and release expired triangles, including a wrapped ring',()=>{
  const saved=globalThis.document;
  const noop=()=>{},gradient={addColorStop:noop};
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({createLinearGradient:()=>gradient},{get:(o,k)=>o[k]||noop})})};
  try{
    const scene=new THREE.Scene(),world={isIce:()=>false,isCleared:()=>false,trackHeight:()=>0};
    const tracks=createSnowTracks(scene,world),foot=scene.children[0],weather={snowfall:0,storm:0};
    let x=0;
    const step=(dt=.016)=>tracks.update(dt,weather,{walking:true,position:{x,z:0}});
    step();x=1.1;step();assert.equal(tracks.counts.foot,2);
    tracks.update(300,weather,{});assert.equal(tracks.counts.foot,2);
    tracks.update(500,weather,{});assert.equal(tracks.counts.foot,0);assert.equal(foot.geometry.drawRange.count,0);
    tracks.reset();x=0;step();
    for(let i=0;i<3600;i++){x+=.511;step();}
    assert.equal(tracks.counts.foot,3500);
    assert.equal(foot.geometry.groups.length,2);
    assert.equal(foot.geometry.groups.reduce((n,g)=>n+g.count,0),3500*24);
    assert.equal(foot.geometry.groups[0].start,0);
    assert.ok(foot.geometry.groups[1].start>=foot.geometry.groups[0].count);
    tracks.update(800,weather,{});
    assert.equal(foot.geometry.drawRange.count,0);
    assert.equal(foot.geometry.groups.length,0);
  }finally{globalThis.document=saved;}
});
