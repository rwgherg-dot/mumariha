import { mobile } from './66-mobile.js';
import { panel } from './59-parking.js?v=lot1';
import * as THREE from 'three';
import { GLTFLoader } from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';
import { createTrader } from './22-market-scene.js?v=hill1';
import { stringLights } from './30-lighting.js?v=holiday1';

// Locally stored and decoded CC0 models from tevy.dev. One GLTF load per model;
// subsequent stalls share the exact same geometry and texture objects.
const loader=new GLTFLoader();
const assets=new Map();
function model(name) {
  if(!assets.has(name)) assets.set(name,loader.loadAsync(new URL('../assets/graphics/market/'+name+'.glb',import.meta.url).href).then(gltf=>{
    const scene=gltf.scene;
    scene.traverse(m=>{
      if(!m.isMesh)return;
      const materials=Array.isArray(m.material)?m.material:[m.material];
      const isGlow=materials.some(mat=>/bulb|light|lamp/i.test(mat?.name||''));
      m.castShadow=!isGlow;m.receiveShadow=!isGlow;
      if(isGlow) for(const mat of materials)if(mat.emissive){mat.emissiveIntensity=Math.max(2.5,mat.emissiveIntensity||0);}
      for(const mat of materials)if(mat.map)mat.map.anisotropy=4;
    });
    return scene;
  }));
  return assets.get(name);
}
function box(root,color,x,y,z,w,h,d,angle=0) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.88}));
  mesh.position.set(x,y,z);mesh.rotation.x=angle;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh;
}
// The interaction remains available even if a browser fails to load the GLB.
// A deliberately simple emergency hut, removed as soon as the real model loads.
function emergencyStall() {
  const root=new THREE.Group(),wood=0x59402e;
  box(root,wood,0,.49,0,3.2,.98,2.52);
  box(root,wood,0,1.34,-1.15,3.2,2.68,.17);
  for(const s of [-1,1]) {
    box(root,wood,s*1.52,1.34,0,.17,2.68,2.45);
    box(root,0xeaf0f6,0,2.38,s*.68,3.48,.13,1.65,s*.47);
  }
  box(root,0x96673f,0,1.01,1.17,2.55,.09,.46);
  return root;
}
function replaceWhenReady(root,fallback,name,scale=1,targetHeight=0) {
  model(name).then(template=>{
    const imported=template.clone(true);imported.name=name+'-model';
    if(targetHeight>0) {
      imported.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(imported);
      const gain=targetHeight/Math.max(.001,bounds.max.y-bounds.min.y);
      imported.scale.multiplyScalar(gain);
      imported.position.add(new THREE.Vector3(-(bounds.min.x+bounds.max.x)*.5*gain,-bounds.min.y*gain,-(bounds.min.z+bounds.max.z)*.5*gain));
    } else imported.scale.setScalar(scale);
    root.remove(fallback);
    // The lightweight tree also serves as a distant silhouette on phones.
    if(mobile && name==='christmas-tree'){
      const lod=new THREE.LOD();
      lod.addLevel(imported,0);
      lod.addLevel(fallback,65,.12);
      root.add(lod);
      root.userData.assetReady=true;
      return;
    }
    fallback.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    root.add(imported);root.userData.assetReady=true;
  }).catch(error=>console.warn('Holiday market: fallback retained for '+name,error));
}
// Keep the interaction anchor alive even if the network or GLB fails.
async function dressTrader(trader, kind) {
  const [name, phase] = {fish:['Petrovich',0], tackle:['Alexey',1.6], map:['Marina',3.2], rental:['Alexey',.7]}[kind];
  const url = new URL('../assets/models/'+name+'.glb?v=vendors1', import.meta.url);
  const {scene} = await loader.loadAsync(url.href);
  function part(id) {
    const mesh = scene.getObjectByName(name+'_'+id);
    if (!mesh?.isMesh) throw new Error(name+' missing '+id);
    return mesh;
  }
  const coat = part('Coat'), head = part('Head'), eyes = part('Eyes');
  const lod = new THREE.LOD();
  lod.name = name;
  lod.addLevel(coat,0);
  lod.addLevel(part('LOD1'),9,.1);
  lod.addLevel(part('LOD2'),23,.1);
  // Align the palms with the open counter without moving the shop target.
  lod.position.set(-.19,-.005,-.10/trader.scale.z);
  lod.scale.setScalar(.94/trader.scale.y);
  lod.traverse(o => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = o === coat || o === head;
  });
  const rest = head.position.y;
  trader.userData.updateVendor = (player, dt, seconds) => {
    const c=Math.cos(trader.rotation.y),s=Math.sin(trader.rotation.y),X=player.x-trader.position.x,Z=player.z-trader.position.z;
    const dx=c*X-s*Z-lod.position.x*trader.scale.x,dz=s*X+c*Z-lod.position.z*trader.scale.z;
    const d2 = dx*dx+dz*dz;
    if (d2 > 100) return;
    const t = seconds+phase;
    const yaw = dz>0 && d2<25 ? THREE.MathUtils.clamp(Math.atan2(dx,dz),-.45,.45) : 0;
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y,yaw,5,dt);
    head.position.y = rest + .005*Math.sin(t*1.9);
    eyes.scale.y = Math.min(1,.05+Math.abs(t%(4.2+phase*.2)-2)*12);
  };
  // Fallback primitives share materials and geometry with other market objects.
  trader.clear();
  trader.add(lod);
}

export function createHolidayStall(scene, colliders, height, x,z,kind) {
  const descriptions={
    fish:{name:'fish-trader',panel:2,supplies:false},
    tackle:{name:'tackle-trader',panel:3,supplies:true},
    map:{name:'map-trader',panel:4,supplies:false},
  };
  const d=descriptions[kind], y=height(x,z)+.065;
  const root=new THREE.Group();root.name='market-stall-'+kind;root.position.set(x,y,z);
  const backup=emergencyStall();root.add(backup);replaceWhenReady(root,backup,'christmas-stall');
  const sign=panel(d.panel,2.77);
  sign.position.set(0,2.32,1.49);
  root.add(sign);
  // Warm interior and counter illumination; no expensive shadow-casting lights.
  const lantern=new THREE.PointLight(0xffd5a4,2.7,4,2);lantern.position.set(0,1.94,1.65);root.add(lantern);
  const glimmer=stringLights(2.8,.11,11);glimmer.position.set(0,1.98,1.54);root.add(glimmer);
  scene.add(root);
  // NPCs have world-space positions: existing aiming, touch action, and shop
  // transaction logic continue to reference their original named objects.
  const trader=createTrader(d.supplies);trader.name=d.name;trader.position.set(x,y+.045,z+.45);trader.rotation.y=0;
  if(kind==='map')trader.scale.setScalar(1.015);
  trader.userData.marketStall=kind;scene.add(trader);
  dressTrader(trader,kind).catch(error=>console.warn('Market trader fallback: '+kind,error));
  colliders.add(x,z,1.76,1.53,0);
  return trader;
}

// A trader anchored directly in the scene keeps the same targeting and shop
// identifiers as the original stalls, even though several now share a roof.
export function createLodgeTrader(scene,x,y,z,kind,yaw=0) {
  const trader=createTrader(kind==='tackle');
  trader.name=kind+'-trader';
  trader.position.set(x,y,z);trader.rotation.y=yaw;
  if(kind==='map')trader.scale.setScalar(1.015);
  trader.userData.marketStall=kind;
  scene.add(trader);
  dressTrader(trader,kind).catch(error=>console.warn('Lodge trader fallback: '+kind,error));
  return trader;
}

export function addHolidayTree(parent,x,y,z,targetHeight=0) {
  const root=new THREE.Group();root.name='market-christmas-tree';root.position.set(x,y,z);
  // Temporary low-cost tree, visible only during loading or on asset error.
  const fallback=new THREE.Group();
  for(let i=0;i<5;i++){
    const cone=new THREE.Mesh(new THREE.ConeGeometry(2.1-i*.34,2.05,16),new THREE.MeshStandardMaterial({color:0x154738,roughness:.95}));
    cone.position.y=1.2+i*.9;cone.castShadow=cone.receiveShadow=true;fallback.add(cone);
  }
  if(targetHeight>0)fallback.scale.setScalar(targetHeight/5.825);
  root.add(fallback);replaceWhenReady(root,fallback,'christmas-tree',2.55,targetHeight);parent.add(root);
  const light=new THREE.PointLight(0xffc36e,16,10,2);light.position.set(x,y+2.6,z-1.6);parent.add(light);
  return root;
}

