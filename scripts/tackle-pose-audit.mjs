// Actual player controller and local GLB arm geometry, no browser/GPU required.
// Texture decode is stubbed: this verifies transforms, articulation, clipping
// and real projected geometry, not rendered materials or animation FPS.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { GLTFLoader } from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
const mobile=process.argv.includes('--mobile');
const renderDir=process.argv.find(a=>a.startsWith('--render-data='))?.slice(14);
const exporter=renderDir?(await import('./tackle-pose-export.mjs')).createPoseExporter(renderDir):null;
globalThis.window=globalThis;globalThis.self=globalThis;
globalThis.addEventListener=()=>{};
globalThis.matchMedia=()=>({matches:mobile,addEventListener(){},removeEventListener(){}});
globalThis.innerWidth=mobile?390:1600;globalThis.innerHeight=mobile?844:900;globalThis.screen={width:innerWidth,height:innerHeight};
globalThis.ProgressEvent=class extends Event {constructor(type,values={}){super(type);Object.assign(this,values);}};
globalThis.createImageBitmap=async(blob)=>({width:1,height:1,encoded:exporter?new Uint8Array(await blob.arrayBuffer()):undefined,close(){}});
const noop=()=>{}, gradient={addColorStop:noop};
const ctx=new Proxy({}, {get:(target,key)=>target[key]||(key==='measureText'?()=>({width:200}):key==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):key==='createLinearGradient'||key==='createRadialGradient'?()=>gradient:noop)});
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>ctx}),createElementNS:()=>({width:1,height:1,getContext:()=>ctx}),addEventListener:noop};
T.TextureLoader.prototype.load=function(url,success){const tex=new T.Texture({width:1,height:1});if(success)queueMicrotask(()=>success(tex));return tex;};
const pending=[];
GLTFLoader.prototype.loadAsync=function(url){const data=fs.readFileSync(fileURLToPath(url));const p=this.parseAsync(Uint8Array.from(data).buffer,'');pending.push(p);return p;};
const {createPlayer}=await import('../js/08-player.js');
const {ITEMS}=await import('../js/20-tackle.js');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,16/9,.045,330);
const player=createPlayer(scene,camera,{addEventListener:noop});
player.relocate(0,0,0);player.setEquipment({rod:true});
const move={canWalk:()=>true,busy:true,surfaceHeight:()=>0};
const hole=new T.Vector3(0,0,-.75);
const frames=(number=25)=>{for(let i=0;i<number;i++)player.update(1/30,move);scene.updateMatrixWorld(true);};
player.setTackle(ITEMS.U1,ITEMS['lavsan-soft'],ITEMS['reel-0']);
player.setPose('fishing',hole,{seated:true});
frames(2);
await Promise.all(pending);await new Promise(r=>setImmediate(r));frames(28);
const pro=camera.getObjectByName('ProArms');if(!pro)throw Error('real first-person arms unavailable');
const ray=new T.Raycaster(),vec=new T.Vector3(),clip=new T.Vector3(),results=[];
const visibleChain=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
function currentHandle(){
 let handle;camera.traverse(o=>{if(o.userData.blankAnchor&&visibleChain(o))handle=o;});
 if(!handle)throw Error('no visible equipped rod');return handle;
}
function auditView(rod,reel,aspect,pose){
 const h=currentHandle(),crank=h.getObjectByName('crank');const tip=player.getRodTip(new T.Vector3());
 const ndc=tip.clone().project(camera);
 const bounds=new T.Box3().setFromObject(h),center=bounds.getCenter(new T.Vector3()).project(camera);
 const cb=new T.Box3().setFromObject(crank),corners=[];
 for(const x of [cb.min.x,cb.max.x])for(const y of [cb.min.y,cb.max.y])for(const z of [cb.min.z,cb.max.z])corners.push(new T.Vector3(x,y,z).project(camera));
 const x0=Math.max(-1,Math.min(...corners.map(v=>v.x))),x1=Math.min(1,Math.max(...corners.map(v=>v.x)));
 const y0=Math.max(-1,Math.min(...corners.map(v=>v.y))),y1=Math.min(1,Math.max(...corners.map(v=>v.y)));
 const armMeshes=[];pro.traverse(o=>{if(o.isMesh&&visibleChain(o))armMeshes.push(o);});
 for(const m of armMeshes){if(m.isSkinnedMesh){m.skeleton.update();m.computeBoundingSphere();}}
 let rays=0,crankHits=0,blocked=0;
 if(x1>x0&&y1>y0){
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
   ray.setFromCamera(new T.Vector2(T.MathUtils.lerp(x0,x1,(i+.5)/7),T.MathUtils.lerp(y0,y1,(j+.5)/7)),camera);
   const target=ray.intersectObject(crank,true)[0];if(!target)continue;rays++;
   const hand=ray.intersectObjects(armMeshes,false)[0];
   if(hand&&hand.distance+1e-4<target.distance)blocked++;
   else crankHits++;
  }
 }
 const phaseBefore=crank.rotation.x;frames(2);const phaseAfter=crank.rotation.x;
 const result={rod,reel,aspect,fov:camera.fov,pose,actualReel:h.userData.reelId,tip:tip.toArray(),tipNdc:ndc.toArray(),handleNdc:center.toArray(),crankRays:rays,crankVisibleRays:crankHits,blockedByArms:blocked,crankDelta:phaseAfter-phaseBefore,glbArmMeshes:armMeshes.length};
 if(h.userData.reelId!==reel||!tip.toArray().every(Number.isFinite)||!ndc.toArray().every(Number.isFinite)||tip.y<-.01)throw Error(JSON.stringify(result));
 if(Math.abs(center.x)>.95||Math.abs(center.y)>.99||Math.abs(ndc.x)>1.02||Math.abs(ndc.y)>1.02)throw Error('offscreen '+JSON.stringify(result));
 if(!crankHits)throw Error('crank completely blocked '+JSON.stringify(result));
 if(pose==='reeling'&&Math.abs(result.crankDelta)<.03)throw Error('crank failed '+JSON.stringify(result));
 results.push(result);
 if(exporter&&camera.fov===52&&((rod==='U1'&&reel==='reel-0')||(rod==='S5'&&reel==='reel-17'))){
   exporter.snapshot(camera,rod+'-'+pose+'-'+(aspect<.85?'portrait':'wide'));
 }
}
for(const [aspect,fov] of mobile?[[390/844,52],[390/844,40],[844/390,52],[844/390,90]]:[[16/9,52],[4/3,40],[16/9,90],[390/844,52],[390/844,40]]){
 camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
 for(const [rod,reel,nod] of [['U1','reel-0','lavsan-soft'],['U5','reel-5','lavsan-mid'],['P5','reel-8','steel-nod'],['S5','reel-17','steel-nod'],['U1','reel-17','lavsan-soft']]){
  player.setTackle(ITEMS[rod],ITEMS[nod],ITEMS[reel]);
  for(const pose of ['fishing','reeling']){
   player.setPose(pose,hole,{seated:true,reelHeld:pose==='reeling',tension:pose==='reeling'?.6:.1,rodSide:.15,fishSide:-.13,jigNod:.20});
   frames();auditView(rod,reel,aspect,pose);
  }
 }
}
exporter?.finish();
const out=process.argv.find(a=>a.endsWith('.json'))||'tackle-pose-audit.json';
if(!process.argv.includes('--check'))fs.writeFileSync(out,JSON.stringify({mobile,views:results},null,2)+'\n');
console.log({mobile,count:results.length,tipBelowScreen:results.filter(x=>x.tipNdc[1]<-1).length,handleOutside:results.filter(x=>Math.abs(x.handleNdc[0])>1||Math.abs(x.handleNdc[1])>1).length,crankFullyBlocked:results.filter(x=>x.crankRays&&x.crankVisibleRays===0).length,crankNoRays:results.filter(x=>!x.crankRays).length});
