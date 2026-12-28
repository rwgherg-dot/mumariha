import {loadLocalRoadField} from './load-road-field.mjs';
// Sweep actual village routes and open shoulders using the world physics API.
// Reports junctions, coastal transitions and buildings separately from natural fields.
import * as T from 'three';
import fs from 'node:fs';
import {GLTFLoader} from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
import {GLTFLoader as MarketLoader} from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';
const noop=()=>{},gradient={addColorStop:noop};
const ctx=new Proxy({}, {get:(target,key)=>target[key]||(key==='measureText'?()=>({width:200}):key==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):key==='createLinearGradient'||key==='createRadialGradient'?()=>gradient:noop)});
globalThis.matchMedia=()=>({matches:false,addEventListener:noop,removeEventListener:noop});
globalThis.window=globalThis;globalThis.innerWidth=1600;globalThis.innerHeight=900;globalThis.screen={width:1600,height:900};globalThis.devicePixelRatio=1;
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>ctx}),createElementNS:()=>({width:1,height:1,getContext:()=>ctx})};
T.TextureLoader.prototype.load=function(url,success){const tex=new T.Texture({width:1,height:1});if(success)queueMicrotask(()=>success(tex));return tex;};
for(const Loader of [GLTFLoader,MarketLoader]){Loader.prototype.load=()=>{};Loader.prototype.loadAsync=()=>new Promise(()=>{});}
const {createWorld}=await import('../js/04-world.js');
const {createTerrainClearance}=await import('../js/19-village.js');
const {lodgePoint,lodgeBounds}=await import('../js/63-lodge-layout.js');
const scene=new T.Scene(),world=createWorld(scene,loadLocalRoadField()),clearance=createTerrainClearance();
const {size,keys}=clearance.roadCells();
const stations=new Map();
for(const key of keys){
 const [cx,cz]=key.split(',').map(Number);
 for(const ox of [.15,.50,.85])for(const oz of [.15,.50,.85]){
  const p=clearance.roadProjection((cx+ox)*size,(cz+oz)*size);
  if(!Number.isFinite(p.along))continue;
  const id=p.route+':'+Math.round(p.along/5);
  const c=clearance.roadProjection(p.x,p.z);
  if(!Number.isFinite(c.along)||c.route!==p.route)continue;
  if(!stations.has(id)||Math.abs(stations.get(id).along%5-2.5)>Math.abs(c.along%5-2.5))stations.set(id,c);
 }
}
const rows=[],centers=[];
function sample(x,z){
 const p=clearance.roadProjection(x,z),s=clearance.snowProfile(x,z,p);
 return {x,z,route:p.route,gap:p.gap,junction:p.junction,plaza:p.plazaGap,protect:s.protect,bank:s.bank,ice:world.isIce(x,z),height:world.surfaceHeight(x,z),depth:world.snowDepthAt(x,z),pack:world.snowPackingAt(x,z),walk:world.travelFactor(x,z),ride:world.travelFactor(x,z,true),clear:world.canWalk(x,z)};
}
for(const p of stations.values()){
 const c=sample(p.x,p.z);centers.push({...c,station:p.along});
 const dx=Math.sin(p.angle),dz=-Math.cos(p.angle);
 for(const sign of [-1,1]){
  const points=[];
  for(let offset=-.25;offset<=4.51;offset+=.25){const r=sign*(p.radius+offset);points.push(sample(p.x+dx*r,p.z+dz*r));}
  const field=points.at(-1),crest=points.reduce((best,q)=>q.height>best.height?q:best,points[0]),inLand=points.every(q=>!q.ice);
  const isolated=points.every(q=>q.route===p.route&&q.junction>.94&&q.plaza>2&&q.protect>.93);
  const open=isolated&&inLand&&c.clear&&field.clear&&c.junction>.94&&c.plaza>2;
  rows.push({route:p.route,station:p.along,x:p.x,z:p.z,side:sign,open,isolated,inLand,
   roadHeight:c.height,fieldHeight:field.height,aboveRoad:field.height-c.height,crest:crest.height-c.height,crestDepth:crest.depth,fieldDepth:field.depth,pack:c.pack,walk:c.walk,ride:c.ride,
   crestAboveField:crest.height-field.height,fieldPack:field.pack,fieldWalk:field.walk,centerClear:c.clear,fieldClear:field.clear,points});
 }
}
const open=rows.filter(q=>q.open),road=centers.filter(q=>!q.ice&&q.plaza>2&&q.junction>.94&&q.clear);
const bounds={minX:lodgeBounds.west,maxX:lodgeBounds.east,minZ:lodgeBounds.north,maxZ:lodgeBounds.south};
let plazaSamples=0,plazaBad=[];
for(let z=bounds.minZ+.5;z<bounds.maxZ-.5;z+=.75)for(let x=bounds.minX+.5;x<bounds.maxX-.5;x+=.75){
 const q=sample(...lodgePoint(x,z));if(!q.clear||q.ice)continue;plazaSamples++;if(q.pack<.98||q.depth>.055)plazaBad.push(q);
}
const stat=a=>{const s=[...a].sort((a,b)=>a-b);return s.length?{min:s[0],p10:s[Math.floor(s.length*.10)],median:s[Math.floor(s.length*.50)],p90:s[Math.floor(s.length*.90)],max:s.at(-1)}:null;};
// Verify actual rendered close triangles agree with the player/vehicle height
// API, not merely with another evaluation of the mathematical snow profile.
const tiles=scene.children.filter(o=>o.userData.snowTerrain&&o.isMesh);
scene.updateMatrixWorld(true);
const tileBounds=tiles.map(t=>{if(!t.geometry.boundingBox)t.geometry.computeBoundingBox();const b=t.geometry.boundingBox.clone().applyMatrix4(t.matrixWorld);return {t,b};});
const ray=new T.Raycaster(),direction=new T.Vector3(0,-1,0),origin=new T.Vector3(),hits=[];
let rayErrors=[],missing=0;
const camera=new T.PerspectiveCamera(52,16/9,.045,70);
function rayHeight(q){
  origin.set(q.x,q.height+5,q.z);ray.set(origin,direction);
  const candidates=tileBounds.filter(({b})=>q.x>=b.min.x-1e-5&&q.x<=b.max.x+1e-5&&q.z>=b.min.z-1e-5&&q.z<=b.max.z+1e-5);
  if(candidates.some(({t})=>!t.geometry.attributes.position)){
    camera.position.set(q.x,q.height+2,q.z);camera.lookAt(q.x,q.height,q.z-4);world.updateTerrain(camera);
  }
  hits.length=0;
  for(const {t} of candidates){
    if(!t.geometry.attributes.position)continue;
    const g=t.geometry,old=g.drawRange,range=[old.start,old.count];
    if(g.userData.snowLOD)g.setDrawRange(0,g.userData.snowLOD.fullCount);
    ray.intersectObject(t,false,hits);
    g.setDrawRange(...range);
  }
  if(!hits.length){missing++;return;}
  rayErrors.push(Math.abs(hits.sort((a,b)=>a.distance-b.distance)[0].point.y-(world.trackHeight(q.x,q.z)-.014)));
}
for(let i=0;i<open.length;i+=7){
  const q=open[i];rayHeight(sample(q.x,q.z));
  const crest=q.points.reduce((best,p)=>p.height>best.height?p:best,q.points[0]);rayHeight(crest);
  rayHeight(q.points.at(-1));
}
const summary={stations:centers.length,sections:rows.length,openSections:open.length,plazaSamples,plazaBad:plazaBad.length,roadPack:stat(road.map(x=>x.pack)),roadDepth:stat(road.map(x=>x.depth)),roadWalk:stat(road.map(x=>x.walk)),fieldHeight:stat(open.map(x=>x.aboveRoad)),crestHeight:stat(open.map(x=>x.crest)),fieldDepth:stat(open.map(x=>x.fieldDepth)),fieldWalk:stat(open.map(x=>x.fieldWalk)),lowFields:open.filter(x=>x.aboveRoad<.22).length,lowBanks:open.filter(x=>x.crest<.45).length,coastalOrProtectedSections:rows.length-open.length,rayCount:rayErrors.length,rayMissing:missing,meshHeightError:stat(rayErrors)};
console.log(JSON.stringify(summary,null,2));
if(summary.openSections<1000||summary.plazaBad!==0||summary.lowFields!==0||summary.lowBanks!==0||summary.rayMissing!==0||summary.meshHeightError.max>.001)throw Error('terrain route audit failed');
const out=process.argv[2];if(out&&!out.startsWith('--'))fs.writeFileSync(out,JSON.stringify({summary,rows,centers,plazaBad},null,2));
