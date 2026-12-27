// Exports the actual Three.js meshes/materials for offline atlas and review rendering.
// Usage: node --experimental-loader ./tests/three-loader.mjs scripts/tackle-preview-export.mjs output [IDs...]
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { TACKLE, ITEMS } from '../js/20-tackle.js';
import { createTackleModel, createRodHandle, disposeTacklePreview } from '../js/21-tackle-models.js';
const out=path.resolve(process.argv[2]||'tackle-preview-data');fs.mkdirSync(out,{recursive:true});
const ids=JSON.parse(fs.readFileSync(new URL('../js/23-market-ui.js',import.meta.url),'utf8').match(/const thumbnailIds = (\[.*?\]);/)[1]);
const slots=new Set(['rod','reel','lure','supply']);
const selected=process.argv.slice(3);
const requests=selected.length?selected.map(k=>({key:k,item:ITEMS[k.replace(/-grip$/,'')],grip:k.endsWith('-grip')})):
    TACKLE.filter(i=>slots.has(i.slot)).map(item=>({key:item.id,item,grip:false}));
const mats=[],mapIds=new Map(),textures=[],models=[];
function material(m){
 const key=m.uuid;if(mapIds.has(key))return mapIds.get(key);
 const n=mats.length;mapIds.set(key,n);
 let texture=-1;
 if(m.map){
   texture=textures.findIndex(x=>x.uuid===m.map.uuid);
   if(texture<0){
     texture=textures.length;const file='tex-'+texture+'.rgba';
     fs.writeFileSync(path.join(out,file),m.map.image.data);
     textures.push({uuid:m.map.uuid,file,w:m.map.image.width,h:m.map.image.height});
   }
 }
 mats.push({color:m.color.toArray(),metal:m.metalness,rough:m.roughness,emissive:m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray(),texture});
 return n;
}
for(const {key,item,grip} of requests){
 if(!item||!slots.has(item.slot))throw Error(key);
 const root=grip?createRodHandle(item):createTackleModel(item);
 root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(root),center=bounds.getCenter(new THREE.Vector3());
 const long=item.slot==='rod'&&!grip, table=item.slot==='supply';
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);
 // Side-biased 3/4 view: maintain readable reel face and rod silhouette.
 cam.position.set(...(long?[5,2.1,2.2]:item.slot==='lure'?(item.shape==='balance'?[5.3,1.9,1.8]:[2.1,1.1,5.5]):table?[4.0,6.0,4.0]:[5,3.0,3.2]));
 cam.position.add(center);cam.lookAt(center);if(long)cam.rotateZ(-.51);
 cam.updateMatrixWorld(true);
 const positions=[],indices=[],draws=[],norm=new THREE.Matrix3(),p=new THREE.Vector3(),n=new THREE.Vector3();
 let lowX=Infinity,lowY=Infinity,highX=-Infinity,highY=-Infinity;
 root.traverse(o=>{
   if(!o.isMesh)return;
   const g=o.geometry, a=g.getAttribute('position'), b=g.getAttribute('normal'),uv=g.getAttribute('uv');
   const startVert=positions.length/8,startIndex=indices.length;
   norm.getNormalMatrix(o.matrixWorld);
   for(let j=0;j<a.count;j++){
     p.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
     n.fromBufferAttribute(b,j).applyMatrix3(norm).normalize();
     positions.push(p.x,p.y,p.z,n.x,n.y,n.z,uv?.getX(j)||0,uv?.getY(j)||0);
     p.applyMatrix4(cam.matrixWorldInverse);
     lowX=Math.min(lowX,p.x);highX=Math.max(highX,p.x);lowY=Math.min(lowY,p.y);highY=Math.max(highY,p.y);
   }
   if(g.index)for(const j of g.index.array)indices.push(j+startVert);
   else for(let j=0;j<a.count;j++)indices.push(j+startVert);
   draws.push({offset:startIndex,count:indices.length-startIndex,material:material(o.material)});
 });
 const size=Math.max(highX-lowX,highY-lowY)*.565;
 const cx=(lowX+highX)/2,cy=(lowY+highY)/2;
 cam.left=cx-size;cam.right=cx+size;cam.bottom=cy-size;cam.top=cy+size;cam.updateProjectionMatrix();
 const matrix=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 const file=key.replace(/[^A-Za-z0-9_-]/g,'_');
 fs.writeFileSync(path.join(out,file+'.verts'),Buffer.from(new Float32Array(positions).buffer));
 fs.writeFileSync(path.join(out,file+'.idx'),Buffer.from(new Uint32Array(indices).buffer));
 models.push({id:key,slot:item.slot,index:grip?-1:ids.indexOf(item.id),file,draws,matrix:matrix.toArray(),view:cam.position.clone().sub(center).normalize().toArray(),triangles:indices.length/3,vertices:positions.length/8});
 disposeTacklePreview(root);
}
fs.writeFileSync(path.join(out,'meta.json'),JSON.stringify({models,materials:mats,textures}));
console.log('Exported',models.length,'models;',mats.length,'materials;',textures.length,'textures');
