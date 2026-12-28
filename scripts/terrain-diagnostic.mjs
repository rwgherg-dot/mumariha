import {loadLocalRoadField} from './load-road-field.mjs';
// Offline, actual project geometry/material diagnostics. No network or browser.
// This is not a game screenshot: props use flat material colours, no live
// NPCs, textured trees, particle postprocessing, or renderer shadow maps.
import * as T from 'three';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {GLTFLoader} from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
import {GLTFLoader as MarketLoader} from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';
const out=resolve(process.argv[2]||'terrain-diagnostic-data');mkdirSync(out,{recursive:true});
const names=process.argv.slice(3);
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.innerWidth=1600;globalThis.innerHeight=900;globalThis.screen={width:1600,height:900};globalThis.devicePixelRatio=1;globalThis.window=globalThis;
const noop=()=>{},gradient={addColorStop:noop};
const ctx=new Proxy({}, {get:(target,key)=>target[key]||(key==='measureText'?()=>({width:200}):key==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):key==='createLinearGradient'||key==='createRadialGradient'?()=>gradient:noop)});
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>ctx}),createElementNS:()=>({width:1,height:1,getContext:()=>ctx})};
T.TextureLoader.prototype.load=function(url,success){const tex=new T.Texture({width:1,height:1});if(success)queueMicrotask(()=>success(tex));return tex;};
for(const Loader of [GLTFLoader,MarketLoader]){Loader.prototype.load=()=>{};Loader.prototype.loadAsync=()=>new Promise(()=>{});}
const {START_TIME}=await import('../js/64-world-clock.js');
const {createWorld}=await import('../js/04-world.js');
const {worldPoint,lodgePoint}=await import('../js/63-lodge-layout.js');
const {createTerrainClearance}=await import('../js/19-village.js');
const worldScene=new T.Scene(),world=createWorld(worldScene,loadLocalRoadField()),camera=new T.PerspectiveCamera(52,16/9,.045,330);
const terrain=worldScene.children.filter(o=>o.userData.snowTerrain),mat=terrain[0].material;
world.applyGraphics({shadows:0,distance:330,trees:90,snow:.25,snowQuality:0,reflections:0,detail:1,filtering:4,extreme:0,cinematic:0,planar:0,ice:100,aurora:0,haze:65,bloom:70,shafts:95,sharp:25});
// Allow texture-loader placeholders to resolve before extracting shader.
await Promise.resolve();
const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{...T.UniformsUtils.clone(T.ShaderLib.standard.uniforms)}};
mat.onBeforeCompile(shader);
const expand=s=>s.replace(/#include <(\w+)>/g,(_,name)=>expand(T.ShaderChunk[name]));
writeFileSync(resolve(out,'ground.vert'),expand(shader.vertexShader));
writeFileSync(resolve(out,'ground.frag'),expand(shader.fragmentShader));
writeFileSync(resolve(out,'tonemapping.glsl'),expand(T.ShaderChunk.tonemapping_pars_fragment));
const road=shader.uniforms.roadHistoryCoords.value;
writeFileSync(resolve(out,'road-coords.raw'),Buffer.from(road.image.data.buffer));
const meta={views:{},materials:[{id:'ground'}],metrics:{},profiles:{},roadBounds:shader.uniforms.roadHistoryBounds.value.toArray(),roadLayout:shader.uniforms.roadHistoryLayout.value.toArray(),roadDataType:road.image.data instanceof Uint8Array?'rgba8':'rgba32f'};
const cameras=JSON.parse(readFileSync(new URL('../docs/terrain-review/cameras.json',import.meta.url),'utf8'));
const v=new T.Vector3(),n=new T.Vector3(),c=new T.Color(),cl=new T.Color(),box=new T.Box3(),sphere=new T.Sphere(),mx=new T.Matrix4(),normalMatrix=new T.Matrix3(),frustum=new T.Frustum();
function exportView(name,view){
  const [x,z]=view.position||worldPoint(...view.photo),y=world.surfaceHeight(x,z)+view.eye;
  camera.fov=view.fov||52;camera.updateProjectionMatrix();camera.position.set(x,y,z);
  if(view.direction)camera.lookAt(camera.position.clone().add(new T.Vector3(...view.direction)));else{const [tx,tz]=worldPoint(...view.lookPhoto);camera.lookAt(tx,world.surfaceHeight(tx,tz)+.75,tz);}
  camera.updateMatrixWorld(true);world.setNetworkClock(0,(view.timeMinutes??12*60)-START_TIME,view.weather||{snow:.25,wind:.1});
  for(let i=0;i<8;i++)world.update(.2,camera);world.updateTerrain(camera);worldScene.updateMatrixWorld(true);
  frustum.setFromProjectionMatrix(mx.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const vertices=[],indices=[],groups=[];let terrainTriangles=0,fullTerrainTriangles=0,visibleVertices=0,tiles=0,farTiles=0;
  function mesh(g,matrix,material,kind,instanceColor=null){
    const pos=g.attributes.position;if(!pos)return;const norm=g.attributes.normal,co=g.attributes.color,uv=g.attributes.uv,bank=g.attributes.snowBank,pack=g.attributes.snowPacked;
    const start=vertices.length/13,offset=indices.length;normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix);if(norm)n.fromBufferAttribute(norm,i).applyMatrix3(normalMatrix).normalize();else n.set(0,1,0);
      c.copy(material.color||WHITE);if(instanceColor)c.multiply(instanceColor);if(co)c.multiply(cl.fromBufferAttribute(co,i));
      vertices.push(v.x,v.y,v.z,n.x,n.y,n.z,c.r,c.g,c.b,uv?uv.getX(i):0,uv?uv.getY(i):0,bank?bank.getX(i):0,pack?pack.getX(i):0);
    }
    const begin=g.drawRange.start,end=Math.min(g.index?.count??pos.count,begin+g.drawRange.count);
    if(g.index)for(let i=begin;i<end;i++)indices.push(start+g.index.getX(i));else for(let i=begin;i<end;i++)indices.push(start+i);
    const count=indices.length-offset;if(count)groups.push({type:kind,offset,count});
    if(kind==='ground'){
      terrainTriangles+=count/3;fullTerrainTriangles+=(g.userData.snowLOD?.fullCount??count)/3;
      if(g.userData.snowLOD?.far)farTiles++;
      visibleVertices+=pos.count;tiles++;
    }
  }
  for(const o of terrain)if(o.visible)mesh(o.geometry,o.matrixWorld,mat,'ground');
  worldScene.traverseVisible(o=>{
    if(!o.isMesh||o.userData.snowTerrain||o.parent?.userData.snowTerrain||!o.geometry.attributes.position||o.material?.transparent||Array.isArray(o.material)||!o.material?.color)return;
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();if(!g.boundingSphere||g.boundingSphere.radius>800)return;
    const kind=o.material.onBeforeCompile.toString().includes('iceSky')?'ice':'object';
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,mx);mx.premultiply(o.matrixWorld);sphere.copy(g.boundingSphere).applyMatrix4(mx);if(!frustum.intersectsSphere(sphere))continue;
        if(o.instanceColor)o.getColorAt(i,INSTANCE);mesh(g,mx,o.material,kind,o.instanceColor?INSTANCE:null);}
    }else{sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);if(frustum.intersectsSphere(sphere))mesh(g,o.matrixWorld,o.material,kind);}
  });
  const dl=worldScene.children.find(o=>o.isDirectionalLight),hemi=worldScene.children.find(o=>o.isHemisphereLight);
  const direction=dl.position.clone().sub(dl.target.position).transformDirection(camera.matrixWorldInverse).toArray();
  meta.views[name]={matrix:camera.projectionMatrix.toArray(),view:camera.matrixWorldInverse.toArray(),position:camera.position.toArray(),groups,fog:worldScene.fog.color.toArray(),density:worldScene.fog.density,sun:{direction,color:dl.color.toArray(),strength:dl.intensity},hemi:{color:hemi.color.toArray(),ground:hemi.groundColor.toArray(),strength:hemi.intensity},weather:world.state};
  meta.metrics[name]={visibleTiles:tiles,farTiles,visibleVerts:visibleVertices,terrainTriangles,fullTerrainTriangles,residentVerts:terrain.reduce((a,t)=>a+(t.geometry.attributes.position?.count||0),0)};
  writeFileSync(resolve(out,name+'.verts'),Buffer.from(Float32Array.from(vertices).buffer));writeFileSync(resolve(out,name+'.idx'),Buffer.from(Uint32Array.from(indices).buffer));
  console.log(name,meta.metrics[name]);
}
const WHITE=new T.Color(0xffffff),INSTANCE=new T.Color();
for(const [name,view] of Object.entries(cameras))if(!names.length||names.includes(name))exportView(name,view);
const clearance=createTerrainClearance();
for(const [name,photo] of Object.entries({shore:[564,220],village:[300,423],side:[283,285],fence:[316,293]})){
 const center=clearance.roadProjection(...worldPoint(...photo)),rows=[];
 for(let d=-center.radius-6;d<=center.radius+6;d+=.25){const x=center.x+Math.sin(center.angle)*d,z=center.z-Math.cos(center.angle)*d;
  rows.push({across:d,aboveRoad:world.surfaceHeight(x,z)-world.surfaceHeight(center.x,center.z),snowDepth:world.snowDepthAt(x,z),packing:world.snowPackingAt(x,z),bank:clearance.snowProfile(x,z).bank,ice:world.isIce(x,z)});}
 meta.profiles[name]=rows;
}
writeFileSync(resolve(out,'meta.json'),JSON.stringify(meta));
