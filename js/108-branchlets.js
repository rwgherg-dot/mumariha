import * as T from 'three';

// Each leaf spray in the boreal atlas has a 3x3 bent grid. Grow solid
// tapered forks off its centreline, in and out of that plane. Reuse the
// existing bark/snow tiles, shadows and instanced wind pass.
export function branchlets(geometry,species){
  const {position,normal,uv,color}=geometry.attributes;
  if(!geometry.index||!color||color.itemSize!==4)return geometry;
  const xyz=[],norm=[],tex=[],tint=[],index=[];
  const point=i=>new T.Vector3().fromBufferAttribute(position,i);
  const up=new T.Vector3(0,1,0);
  let seed=135+species;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function stem(a,b,r,shade,flex,cap=false){
    const axis=b.clone().sub(a).normalize(),right=axis.clone().cross(up);
    if(right.lengthSq()<.001)right.set(1,0,0);
    right.normalize();
    const top=right.clone().cross(axis),first=position.count+xyz.length/3;
    for(let i=0;i<3;i++){
      const n=top.clone().multiplyScalar(Math.cos(i*2.0944)).addScaledVector(right,Math.sin(i*2.0944));
      for(let j=0;j<2;j++){
        const p=(j?b:a).clone().addScaledVector(n,r*(j?.22:1));
        xyz.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
        tex.push((cap?.75:species===1?.25:0)+.035+i*.08,.05+j*.14);
        tint.push(shade,cap?.48:0,cap?.5:flex,1);
      }
      const k=first+i*2,l=first+((i+1)%3)*2;
      index.push(k,l,k+1,l,l+1,k+1);
    }
  }
  // A fan of needles breaks the flat silhouette of spruce sprays. Its
  // triangular tips are double sided, using the same atlas as the wood.
  function needles(a,b,normal,shade,flex){
    const slope=b.clone().sub(a),length=slope.length();
    const lateral=slope.clone().cross(normal).normalize();
    for(let j=0;j<8;j++){
      const side=j%2?1:-1,t=.23+.09*j;
      const base=a.clone().addScaledVector(slope,t);
      const apex=base.clone().addScaledVector(slope,.16)
        .addScaledVector(lateral,side*(.09+random()*.12)*length)
        .addScaledVector(normal,(random()-.6)*.25*length);
      const start=position.count+xyz.length/3;
      for(const p of [base,base.clone().addScaledVector(slope,.049),apex]){
        xyz.push(p.x,p.y,p.z);norm.push(normal.x,normal.y,normal.z);
        tex.push(.087,.12);tint.push(shade,.68,flex,1);
      }
      index.push(start,start+1,start+2);
    }
  }
  for(let i=0;i+8<position.count;i++){
    if(color.getY(i)<.95||color.getY(i+8)<.95||Math.abs(uv.getX(i+8)-uv.getX(i))<.2)continue;
    const root=point(i+1),mid=point(i+4),end=point(i+7);
    const span=point(i+5).sub(point(i+3));
    const flex=color.getZ(i+4),shade=color.getX(i+4);
    i+=8;
    if(random()>.36||index.length>33000)continue;
    const axis=end.clone().sub(root),len=axis.length();
    const face=axis.clone().cross(span).normalize();
    const r=T.MathUtils.clamp(len*.018,.00046,.00145);
    stem(root,mid,r,shade,flex);
    const tip=end.clone().addScaledVector(axis,.05+random()*.15);
    stem(mid,tip,r*.66,shade,flex);
    for(const sign of [-1,1]){
      const fork=mid.clone().addScaledVector(axis,.22+random()*.2)
        .addScaledVector(span,sign*(.27+random()*.25)).addScaledVector(face,sign*len*(.13+.21*random()));
      fork.y+=len*(species===0?-.11:.14);
      stem(mid,fork,r*.6,shade,flex);
      const neck=mid.clone().lerp(fork,.52);
      const bud=fork.clone().addScaledVector(span,-sign*.17).addScaledVector(face,len*.16);
      stem(neck,bud,r*.35,shade,flex);
      if(species===0)needles(mid,fork,face,shade,flex);
      else {
        const node=neck.clone().lerp(fork,.68);
        const spur=node.clone().addScaledVector(axis,.115).addScaledVector(face,-len*.11);
        stem(node,spur,r*.28,shade,flex);
      }
      if(random()<.54){
        const ridge=mid.clone().lerp(fork,.16);ridge.y+=r*.94;
        const dust=mid.clone().lerp(fork,.84);dust.y+=r*.61;
        stem(ridge,dust,r*1.17,.95,flex,true);
      }
    }
  }
  if(!xyz.length||position.count+xyz.length/3>65535)return geometry;
  const out=new T.BufferGeometry();
  for(const [name,old,extra] of [['position',position,xyz],['normal',normal,norm],['uv',uv,tex],['color',color,tint]]){
    const data=new old.array.constructor(old.array.length+extra.length);
    data.set(old.array);
    const factor=old.normalized?(old.array.BYTES_PER_ELEMENT===1?255:65535):1;
    for(let i=0;i<extra.length;i++)data[old.array.length+i]=extra[i]*factor;
    out.setAttribute(name,new T.BufferAttribute(data,old.itemSize,old.normalized));
  }
  out.setIndex(new T.BufferAttribute(Uint16Array.from([...geometry.index.array,...index]),1));
  out.computeBoundingSphere();return out;
}
