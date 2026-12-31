import * as T from 'three';
const {smoothstep,clamp}=T.MathUtils;
// One lake-space field shared by depth readings, the camera and feeding.
export function bottomHabitat(x,z){
  const d=Math.abs(z+46*Math.sin(x*.021)+15*Math.sin(x*.053));
  const edge=1-smoothstep(Math.abs(d-17),1,7);
  const channel=1-smoothstep(d,10,24);
  const pool=channel*(.5+.5*Math.cos(x*.083))**3;
  const rocks=1-smoothstep(Math.abs(x+z*.48+19*Math.sin(.046*z)),1,9);
  const wood=smoothstep(Math.sin(.093*x)*Math.cos(.077*z),.27,.85);
  return {edge,pool,rocks,wood,relief:1.75*channel+2.35*pool-1.09*rocks};
}
// First submerged trunk is shared by the rendered bed and fish AI.
export function snagAt({x,z},depth){
  if(bottomHabitat(x,z).wood<=.08&&depth>=6)return null;
  const side=Math.sin(x*19.17-z*31.13)>0?1:-1;
  return {side,x:side*(.56+.26*Math.cos(x)),z:-1.12-.25*Math.sin(z)};
}
export function localShares(weights,p,bait){
  const h=bottomHabitat(p.x,p.z),out={};let sum=0;
  for(const [id,value] of Object.entries(weights)){
    let m=1;
    if(['pike','perch'].includes(id))m+=.84*h.wood+.34*h.edge;
    if(['zander','berch','burbot','ruff'].includes(id))m+=.82*h.rocks+.44*h.edge;
    if(['bream','silver-bream','burbot'].includes(id))m+=.93*h.pool;
    if(bait&&id==='pike')m*=bait.kind==='roach'?1.13:.94;
    if(bait&&id==='perch')m*=bait.kind==='bleak'?1.22:.92;
    if(bait&&id==='burbot')m*=bait.kind==='ruff'?1.3:.9;
    sum+=out[id]=value*m;
  }
  if(sum)for(const id in out)out[id]/=sum;
  return out;
}
export function liveBait(item,t){
  if(item.id!=='minnow')return item;
  const [kind,size,life,name]=[['bleak',6,310,'Уклейка'],['roach',10,490,'Плотва'],['ruff',8,710,'Ёрш']][Math.floor(Math.random()*3)];
  const cm=size+Math.floor(Math.random()*3)-1;
  return {...item,kind,cm,life,born:t,name:name+' · '+cm+' см'};
}
export const vigor=(b,t)=>b?.life ? .18+.82*Math.exp(-(t-b.born)/b.life) : 1;
const marks=['Старый шрам','Тёмные пятна','Надорванный хвост'];
export const rareMark=()=>Math.random()<.03?marks[Math.floor(Math.random()*3)]:null;
// Work in normalized fish space, so both mirrored meshes and morphing tails
// carry the same marking in the camera, in hand and on the ice.
const marked=new WeakMap();
export function identify(model,fish){
  if(!fish?.mark)return model;
  model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model,true),size=bounds.getSize(new T.Vector3()),v=new T.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    const source=o.geometry,tag=fish.id+fish.mark;
    let cache=marked.get(source);
    if(!cache)marked.set(source,cache=new Map());
    if(cache.has(tag)){Object.assign(o,cache.get(tag));return;}
    const geometry=source.clone(),material=o.material.clone(),pos=geometry.attributes.position;
    const rgb=new T.BufferAttribute(new Float32Array(pos.count*3),3);
    const tint=new T.Color();
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(bounds.min).divide(size);
      const x=v.x,y=v.y-.5;
      tint.setRGB(1,1,1);
      if(geometry.attributes.color)tint.fromBufferAttribute(geometry.attributes.color,i);
      if(fish.mark===marks[0]&&Math.abs(y)<.21&&Math.abs(x-.63-y*.22)<.015)tint.setRGB(1.95,1.34,1.14);
      if(fish.mark===marks[1]&&[[.47,.12],[.57,.04],[.41,-.04]].some(([a,b])=>Math.hypot((x-a)*3,y-b)<.092))tint.multiplyScalar(.24);
      if(fish.mark===marks[2]&&x<.14&&y>.045){
        const cut=(1-smoothstep(Math.abs(y-.23),.01,.14))*(1-smoothstep(x,0,.14));
        v.x+=cut*.083;
        v.multiply(size).add(bounds.min);o.worldToLocal(v);pos.setXYZ(i,v.x,v.y,v.z);
      }
      rgb.setXYZ(i,tint.r,tint.g,tint.b);
    }
    geometry.setAttribute('color',rgb);material.vertexColors=true;
    cache.set(tag,{geometry,material});Object.assign(o,{geometry,material});
  });
  return model;
}
export function makeGaff(scene){
  const curve=new T.CatmullRomCurve3([[0,.77,0],[0,.24,0],[0,.04,0],[-.03,0,0],[-.08,.015,0],[-.09,.09,0]].map(p=>new T.Vector3(...p)));
  const tool=new T.Mesh(new T.TubeGeometry(curve,24,.006,7),new T.MeshStandardMaterial({color:0xbac7cd,metalness:.4}));
  const grip=new T.Mesh(new T.CylinderGeometry(.023,.018,.29,10),new T.MeshStandardMaterial({color:0x984323}));
  grip.position.y=.64;tool.add(grip);scene.add(tool);tool.visible=false;
  return tool;
}
