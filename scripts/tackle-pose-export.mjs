// Exports simulated first-person controller camera with actual skinned meshes.
// Uses the same metadata format as tackle-preview-export and the same renderer.
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
export function createPoseExporter(out){
 fs.mkdirSync(out,{recursive:true});
 const mats=[],materialIds=new Map(),textures=[],models=[];
 function mat(m){
  if(materialIds.has(m.uuid))return materialIds.get(m.uuid);
  let texture=-1;
  if(m.map?.image?.data||m.map?.image?.encoded){
   texture=textures.findIndex(x=>x.uuid===m.map.uuid);
   if(texture<0){
    const im=m.map.image,encoded=!!im.encoded;
    texture=textures.length;const file='pose-tex-'+texture+(encoded?'.image':'.rgba');
    fs.writeFileSync(path.join(out,file),im.encoded||im.data);
    textures.push({uuid:m.map.uuid,file,w:im.width,h:im.height,encoded});
   }
  }
  const i=mats.length;materialIds.set(m.uuid,i);
  mats.push({color:m.color.toArray(),metal:m.metalness??0,rough:m.roughness??.7,emissive:m.emissive?m.emissive.clone().multiplyScalar(m.emissiveIntensity||0).toArray():[0,0,0],texture});
  return i;
 }
 function snapshot(camera,id){
  camera.updateMatrixWorld(true);
  const positions=[],indices=[],draws=[],p=new T.Vector3(),n=new T.Vector3(),normalMatrix=new T.Matrix3(),world=new T.Matrix4(),instanceMatrix=new T.Matrix4();
  function append(o,matrix){
   const g=o.geometry,a=g.attributes.position,b=g.attributes.normal,uv=g.attributes.uv;
   if(!a)return;
   let vertexNormals=b, localPositions=a;
   if(o.isSkinnedMesh){
    o.skeleton.update();
    const pos=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){o.getVertexPosition(i,p);pos.set(p.toArray(),i*3);}
    const geo=new T.BufferGeometry();geo.setIndex(g.index);geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.computeVertexNormals();
    localPositions=geo.attributes.position;vertexNormals=geo.attributes.normal;
   }
   normalMatrix.getNormalMatrix(matrix);const start=positions.length/8;
   for(let j=0;j<a.count;j++){
    p.fromBufferAttribute(localPositions,j).applyMatrix4(matrix);
    if(vertexNormals)n.fromBufferAttribute(vertexNormals,j).applyMatrix3(normalMatrix).normalize();else n.set(0,1,0);
    positions.push(p.x,p.y,p.z,n.x,n.y,n.z,uv?.getX(j)||0,uv?.getY(j)||0);
   }
   const indexCount=g.index?.count??a.count,groups=Array.isArray(o.material)?g.groups:[{start:0,count:indexCount,materialIndex:0}];
   for(const group of groups){
    const m=Array.isArray(o.material)?o.material[group.materialIndex]:o.material;
    if(!m?.color||m.transparent)continue;
    const begin=Math.max(group.start,g.drawRange.start),end=Math.min(indexCount,group.start+group.count,g.drawRange.start+g.drawRange.count),offset=indices.length;
    for(let j=begin;j<end;j++)indices.push(start+(g.index?g.index.getX(j):j));
    if(indices.length>offset)draws.push({offset,count:indices.length-offset,material:mat(m)});
   }
  }
  camera.traverseVisible(o=>{
   if(!o.isMesh||(!Array.isArray(o.material)&&o.material?.transparent))return;
   if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,instanceMatrix);world.multiplyMatrices(o.matrixWorld,instanceMatrix);append(o,world);}}
   else append(o,o.matrixWorld);
  });
  fs.writeFileSync(path.join(out,id+'.verts'),Buffer.from(Float32Array.from(positions).buffer));
  fs.writeFileSync(path.join(out,id+'.idx'),Buffer.from(Uint32Array.from(indices).buffer));
  models.push({id,file:id,index:-1,aspect:camera.aspect,draws,matrix:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(),view:new T.Vector3(0,0,1).applyQuaternion(camera.quaternion).toArray(),triangles:indices.length/3,vertices:positions.length/8});
 }
 return {snapshot,finish(){fs.writeFileSync(path.join(out,'meta.json'),JSON.stringify({models,materials:mats,textures}));console.log('Exported pose meshes:',models.length);}};
}
