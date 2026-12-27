import * as THREE from 'three';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';

// Original generic tackle designs, not manufacturer CAD. All dimensions in metres.
// Meshes are baked by material; only the named crank stays articulated.
const tau = Math.PI * 2;
const V = a => new THREE.Vector3(...a);
const materials = new Map(), textures = new Map();
function grain(type) {
  if (textures.has(type)) return textures.get(type);
  const size=128, data=new Uint8Array(size*size*4);
  const hash=(x,y)=>{let n=Math.imul(x+971,374761393)^Math.imul(y+129,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const v=hash(x,y), low=hash(x>>2,y>>2);
    let gray=type==='cork' ? 205+v*39-low*20-(low<.13?52:0) :
      type==='carbon' ? 158+(((x>>2)+(y>>2))%2)*30+Math.sin((x+y)*Math.PI/8)*20+v*14 : 208+v*39-low*14;
    const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=Math.max(0,Math.min(255,gray));data[i+3]=255;
  }
  const map=new THREE.DataTexture(data,size,size);map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;
  map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;map.name='tackle-'+type;
  textures.set(type,map); return map;
}
function mat(color, metalness=0, roughness=.55, finish='') {
  const key=[color,metalness,roughness,finish].join(':');
  if(!materials.has(key)) {
    const m=new THREE.MeshStandardMaterial({color,metalness,roughness,map:finish?grain(finish):null});
    m.name='tackle:'+key;materials.set(key,m);
  }
  return materials.get(key);
}
const steel=mat(0xb9c2c7,.68,.27), darkSteel=mat(0x46525b,.55,.31), graphite=mat(0x282e33,.25,.48,'carbon');
const black=mat(0x293034,0,.92,'eva'), plastic=mat(0x343e45,.14,.56), rubber=mat(0x333333,0,.78);
const line=mat(0xb8c4ac,.14,.45), cork=mat(0xbc9361,0,.87,'cork'), chrome=mat(0xe2e3dd,.72,.23);
const colors=[0xb86c32,0x467c93,0x983f38,0x718b54,0x716583,0xb6ac8a];
const accent=item=>mat(item.trimColor??colors[(item.modelIndex||0)%colors.length],.42,.35);

class Parts {
  constructor(){this.batches=new Map();}
  add(g,m,at=[0,0,0],scale=[1,1,1],q=null){
    if(q)g.applyQuaternion(q);
    // Scale first in local part coordinates; spheres used below are already axis-aligned.
    if(scale.some(v=>v!==1))g.scale(...scale);
    g.translate(...at);
    if(!this.batches.has(m))this.batches.set(m,[]);
    this.batches.get(m).push(g);
  }
  box(m,at,size){this.add(new THREE.BoxGeometry(...size),m,at);}
  oval(m,at,size,segments=16){this.add(new THREE.SphereGeometry(1,segments,10),m,at,size);}
  tube(m,points,r=.0015,steps=14,sides=7){
    const c=new THREE.CatmullRomCurve3(points.map(V));this.add(new THREE.TubeGeometry(c,steps,r,sides,false),m);
  }
  bar(m,a,b,r,r2=r,sides=12){
    const start=V(a),end=V(b),d=end.clone().sub(start); const len=d.length(); if(len<1e-8)return;
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
    this.add(new THREE.CylinderGeometry(r2,r,len,sides),m,start.lerp(end,.5).toArray(),[1,1,1],q);
  }
  ring(m,at,r,t,axis='z',segments=24){
    const q=axis==='x'?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2):
      axis==='y'?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2):null;
    this.add(new THREE.TorusGeometry(r,t,6,segments),m,at,[1,1,1],q);
  }
  lathe(m,points,at=[0,0,0],axis='z',segments=24){
    const q=axis==='z'?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2):
      axis==='x'?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-Math.PI/2):null;
    this.add(new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),segments),m,at,[1,1,1],q);
  }
  finish(root) {
    for(const [m,source] of this.batches){
      // All parts retain normals and UVs. Merging indexed triangles avoids duplicating vertices.
      const gs=source.map(g=>{if(g.index)return g;if(g.getAttribute('position').count===0)return g;
        g.setIndex(Array.from({length:g.getAttribute('position').count},(_,i)=>i));return g;});
      const g=mergeGeometries(gs,false);
      for(const src of gs)src.dispose();
      if(!g)throw new Error('incompatible tackle geometry');
      g.computeBoundingSphere();g.computeBoundingBox();
      const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    }
    this.batches.clear();return root;
  }
}
// Rounded machined components with a continuous radial profile and inset ends.
function sleeve(p,m,a,b,r,axis='z',at=[0,0,0],bevel=.0015){
  const inset=Math.min(bevel,(b-a)*.22,r*.2);
  p.lathe(m,[[0,a],[r-inset,a],[r,a+inset],[r,b-inset],[r-inset,b],[0,b]],at,axis);
}
function washer(p,m,a,b,inner,outer,at=[0,0,0],axis='x'){
  const fillet=Math.min(.0008,(b-a)*.25,(outer-inner)*.17);
  p.lathe(m,[[inner,a],[outer-fillet,a],[outer,a+fillet],[outer,b-fillet],[outer-fillet,b],[inner,b],[inner,a]],at,axis);
}
function screw(p,at,r=.0027,axis='x'){
  const a=at.slice(),b=at.slice(),index=axis==='x'?0:axis==='y'?1:2;b[index]+=.001;
  p.bar(steel,a,b,r,r,8);const s=b.slice();s[index]+=.0002;
  const slot=axis==='x'?[.0004,r*1.35,.0007]:axis==='y'?[r*1.35,.0004,.0007]:[r*1.35,.0007,.0004];
  p.box(darkSteel,s,slot);
}
function reelFoot(p,m,at,width,length){
  const sh=new THREE.Shape(),w=width/2,l=length/2;
  sh.moveTo(-w*.54,-l);sh.quadraticCurveTo(-w,-l*.92,-w,-l*.62);sh.lineTo(-w,l*.64);
  sh.quadraticCurveTo(-w,l*.98,-w*.52,l);sh.lineTo(w*.52,l);
  sh.quadraticCurveTo(w,l*.98,w,l*.64);sh.lineTo(w,-l*.62);
  sh.quadraticCurveTo(w,-l*.92,w*.54,-l);sh.closePath();
  const g=new THREE.ExtrudeGeometry(sh,{depth:.0025,bevelEnabled:true,bevelSize:.0008,bevelThickness:.0005,bevelSegments:1,curveSegments:5});
  g.rotateX(Math.PI/2);p.add(g,m,at);
}
function buildCrank(root,at,length,offset,trim,double=false){
  const crank=new THREE.Group();crank.name='crank';crank.position.set(...at);
  const p=new Parts();
  sleeve(p,darkSteel,-.003,.006,.008,'x');
  const directions=double?[-1,1]:[1];
  for(const s of directions){
    p.tube(steel,[[.003,0,0],[.008,s*length*.42,0],[offset,s*length,0]],.0033,10,8);
    p.bar(steel,[offset,s*length,0],[offset+.015,s*length,0],.0037);
    p.lathe(black,[[0,offset+.003],[.005,offset+.003],[.007,offset+.006],[.008,offset+.012],[.006,offset+.019],[0,offset+.019]], [0,s*length,0],'x',16);
    p.bar(trim,[offset+.019,s*length,0],[offset+.020,s*length,0],.0045);
  }
  p.finish(crank);root.add(crank);
}
function drumReel(root,item,at=[0,0,0],integrated=false){
  const p=new Parts(), i=(item.modelIndex||0)%6, medium=item.category==='medium';
  const size=(medium?.044:.032)*(1+i*.047), width=(medium?.019:.013)*(1+i*.035);
  const trim=accent(item), frame=medium?darkSteel:mat([0x354854,0x4b514c,0x46555e][i%3],.3,.46);
  const X=(x,y=0,z=0)=>[at[0]+x,at[1]+y,at[2]+z];
  // Open winding channel, concentric machined rims and actual gaps between spokes.
  sleeve(p,line,-width*.88,width*.88,size*.62,'x',at,.0007);
  for(let k=0;k<9;k++)p.ring(line,X(-width*.8+2*width*.8*k/8),size*.624,.00064,'x',24);
  for(const side of [-1,1]){
    const a=side*width;
    washer(p,frame,a-.0026,a+.0026,size*.75,size,at);
    washer(p,trim,a-.0029,a+.0029,size*.92,size*.98,at);
    sleeve(p,darkSteel,a-.0034,a+.0034,size*.30,'x',at);
    const spokes=medium?5+(i%2):3+(i%3);
    for(let j=0;j<spokes;j++){
      const t=tau*j/spokes, u=t+.12*side;
      p.tube(frame,[X(a,Math.cos(t)*size*.23,Math.sin(t)*size*.23),X(a,Math.cos(u)*size*.54,Math.sin(u)*size*.54),X(a,Math.cos(t+.18)*size*.8,Math.sin(t+.18)*size*.8)],size*(medium?.073:.093),7,8);
    }
    screw(p,X(a+.0035),size*.15);
  }
  if(medium){
    for(let k=0;k<4;k++){
      const angle=Math.PI*.48+k*Math.PI*.35;
      p.bar(steel,X(-width,Math.cos(angle)*size*.96,Math.sin(angle)*size*.96),X(width,Math.cos(angle)*size*.96,Math.sin(angle)*size*.96),.0025);
    }
    p.tube(frame,[X(-width,-size*.73,-size*.35),X(-width*.5,-size*.98,0),X(width,-size*.73,size*.23)],.0046);
    p.bar(steel,X(-width-.003,-size*.48,0),X(-width-.011,-size*.48,0),.0062);
  }
  if(!integrated){
    p.tube(frame,[X(-width*.5,-size*.54,0),X(0,-size-.010,0),X(0,-size-.017,-.011)],.0065,10,8);
    reelFoot(p,frame,X(0,-size-.0155,0),.019,medium?.066:.044);
  }else{
    washer(p,frame,-width-.006,-width-.002,size*.24,size*1.065,at);
    washer(p,trim,-width-.002,-width+.001,size*.91,size*1.06,at);
    p.oval(frame,X(-width-.005),[.007,size*.96,size*.96],20);
  }
  p.finish(root);
  buildCrank(root,X(width+.005),size*(medium?.78:.66),.007,trim,medium&&i%2===1);
}
function spinningReel(root,item,at=[0,0,0]){
  const p=new Parts(),i=(item.modelIndex||0)%6, s=.85+i*.075, trim=accent(item), housing=mat([0x37434d,0x4b555d,0x303b43][i%3],.42,.36);
  const A=(x,y,z)=>[at[0]+x*s,at[1]+y*s,at[2]+z*s];
  const R=(r)=>r*s;
  // Side body + arched support, rotor cup, shallow axial spool, drag stack and bail.
  p.oval(housing,A(0,-.005,-.024),[R(.027),R(.032),R(.034)]);
  p.oval(graphite,A(.019,-.002,-.026),[R(.013),R(.024),R(.025)]);
  p.tube(housing,[A(0,-.019,-.028),A(0,-.043,-.043),A(0,-.070,-.015),A(0,-.075,.004)],R(.008),14,10);
  reelFoot(p,housing,A(0,-.074,.007),R(.021),R(.088));
  sleeve(p,darkSteel,R(-.005),R(.013),R(.033),'z',A(0,0,0));
  p.lathe(trim,[[R(.020),R(.006)],[R(.034),R(.006)],[R(.036),R(.010)],[R(.034),R(.020)],[R(.027),R(.023)]],A(0,0,0));
  sleeve(p,line,R(.021),R(.046),R(.026),'z',A(0,0,0),R(.001));
  for(let k=0;k<10;k++)p.ring(line,A(0,0,.023+k*.00230),R(.0263),R(.00074));
  for(const z of [.021,.048])washer(p,steel,R(z-.002),R(z+.002),R(.012),R(.034),A(0,0,0),'z');
  p.lathe(darkSteel,[[0,R(.048)],[R(.017),R(.048)],[R(.017),R(.055)],[R(.012),R(.058)],[0,R(.058)]],A(0,0,0));
  for(let k=0;k<8;k++){const a=tau*k/8;p.bar(graphite,A(Math.cos(a)*.016,Math.sin(a)*.016,.050),A(Math.cos(a)*.016,Math.sin(a)*.016,.055),R(.0014));}
  washer(p,trim,R(.0495),R(.051),R(.030),R(.0335),A(0,0,0),'z');
  washer(p,graphite,R(.049),R(.0505),R(.0195),R(.022),A(0,0,0),'z');
  for(let k=0;k<6;k++){const a=k*tau/6;p.oval(darkSteel,A(Math.cos(a)*.025,Math.sin(a)*.025,.0505),[R(.0021),R(.0021),R(.00065)],10);}
  for(const side of [-1,1]){
    p.oval(housing,A(side*.032,0,.014),[R(.009),R(.017),R(.023)]);
    screw(p,A(side*.038,.006,.012),R(.003));
  }
  const bail=[];for(let k=0;k<=20;k++){const t=Math.PI*k/20;bail.push(A(.038*Math.cos(t),.037*Math.sin(t),.017+.017*Math.sin(t)));}
  p.tube(chrome,bail,R(.0018),24,8);
  p.bar(steel,A(-.042,0,.019),A(-.042,.009,.021),R(.006));
  for(const z of [-.039,-.013])screw(p,A(.028,.006,z),R(.0026));
  p.finish(root);
  buildCrank(root,A(.027,-.004,-.026),R(.037),R(.014),trim);
}
function reelForRod(item){
  const cat=['mormyshka','bezmotyl'].includes(item.cat)?'light':item.cat==='predator'?'medium':'heavy';
  return {category:cat,modelIndex:(item.tier||1)-1,trimColor:item.trimColor};
}
export function detailedReel(item){
  const root=new THREE.Group();
  (item.category==='heavy'?spinningReel:drumReel)(root,item);
  return root;
}
function palmHandle(item,chosen){
  const root=new THREE.Group(),p=new Parts(),idx=item.modelIndex||0,trim=accent(item);
  const housing=mat(idx%3===0?0x415b70:idx%3===1?0x56614c:0x594e43,.20,.53);
  // Compact insulated shape of an ice-fishing palm reel, not a copy of a brand.
  p.oval(housing,[0,.000,-.035],[.020,.037,.053],24);
  p.oval(black,[-.013,-.012,-.048],[.010,.025,.038],18);
  p.lathe(graphite,[[0,-.021],[.014,-.021],[.019,-.010],[.015,.026],[.011,.063],[0,.092]]);
  p.lathe(idx%2===0?cork:black,[[0,.013],[.016,.013],[.019,.025],[.017,.053],[.013,.079],[0,.089]]);
  sleeve(p,trim,.078,.082,.014);
  sleeve(p,darkSteel,.080,.110,.0105);
  p.oval(rubber,[0,-.005,-.083],[.020,.024,.021],14);
  p.finish(root);
  drumReel(root,chosen,[.010,.007,-.035],true);
  root.userData.blankAnchor=.108;root.userData.reelId=chosen.id||chosen.category;
  return root;
}
export function detailedRodHandle(item,reel){
  const root=new THREE.Group(), p=new Parts(), tier=item.tier||1, variant=item.modelIndex||0;
  const cat=item.cat, light=cat==='mormyshka'||cat==='bezmotyl', trim=accent(item);
  const chosen=reel||reelForRod(item);
  if(cat==='mormyshka'&&chosen.category==='light'&&(variant%3===0||variant%3===1&&tier>=3))return palmHandle(item,chosen);
  const r=light?(cat==='bezmotyl'?.017:.019):cat==='heavy'?.027:.023;
  const grip=cat==='bezmotyl'||(light&&variant%3===0)||(!light&&variant%4===0)?cork:black;
  const split=!light&&variant%3!==0 || cat==='bezmotyl'&&tier>=3;
  const base=cat==='bezmotyl'?-.090:cat==='heavy'?-.107:-.100, front=.107;
  sleeve(p,graphite,base,front,r*.56);
  // Bulged/waisted ergonomics, correct z anchor for the flexible blank.
  const rearEnd=split?-.040:.026;
  p.lathe(grip,[[0,base],[r*.92,base],[r,base+.008],[r*.94,base+.021],[r*.79,rearEnd-.018],[r*.89,rearEnd-.005],[r*.72,rearEnd],[0,rearEnd]]);
  sleeve(p,black,base-.009,base,r*1.04);
  sleeve(p,trim,base-.004,base-.0005,r*1.057);
  if(split && rearEnd<-.04+.001){
    sleeve(p,graphite,rearEnd,.014,r*.61);
    sleeve(p,trim,rearEnd,rearEnd+.003,r*.79);
  }
  sleeve(p,graphite,.010,.066,r*.76);
  sleeve(p,darkSteel,.012,.022,r*.86);
  sleeve(p,darkSteel,.052,.065,r*.87);
  for(let k=0;k<5;k++)p.ring(graphite,[0,0,.053+k*.002],r*.875,.00065);
  p.lathe(grip,[[0,.065],[r*.72,.065],[r*.92,.071],[r*.85,.083],[r*.62,.099],[r*.48,.105],[0,.105]]);
  sleeve(p,trim,.101,.105,r*.59);
  sleeve(p,darkSteel,.105,.112,r*.49);
  if(cat==='heavy'){
    for(let i=0;i<5;i++)p.ring(rubber,[0,0,base+.013+i*.007],r*.91,.0012);
  }else if(cat==='bezmotyl'){
    sleeve(p,trim,.003,.006,r*.76);
  }
  p.finish(root);
  const i=(chosen.modelIndex||0)%6;
  const radius=(chosen.category==='medium'?.044:.032)*(1+i*.047);
  const reelY=chosen.category==='heavy'?r*.77+.076*(.85+i*.075):r*.77+radius+.017;
  if(chosen.category==='heavy')spinningReel(root,chosen,[0,reelY,.035]);
  else drumReel(root,chosen,[0,reelY,.035],false);
  root.userData.blankAnchor=.108;
  root.userData.reelId=chosen.id||chosen.category;
  return root;
}
// A live guide sits on the flexible blank, with its local +Y facing the
// line. Two small feet, wrap, polished hoop and dark ceramic insert.
const guideTemplates=new Map();
export function detailedLiveGuide(radius,shaft){
  const key=radius+':'+shaft;if(guideTemplates.has(key))return guideTemplates.get(key).clone(true);
  const root=new THREE.Group(), p=new Parts(), center=radius+shaft*.55;
  p.ring(steel,[0,center,0],radius,.00125,'z',20);
  p.ring(graphite,[0,center,0],radius*.89,.00090,'z',20);
  for(const side of [-1,1]){
    p.bar(darkSteel,[side*radius*.68,center-radius*.64,0],[side*shaft*.52,shaft*.57,-.009],.00115,.00095,8);
  }
  p.bar(graphite,[0,0,-.013],[0,0,-.003],shaft*1.10,shaft*1.10,12);
  p.finish(root);guideTemplates.set(key,root);return root.clone(true);
}
export function detailedRod(item){
  const root=detailedRodHandle(item), p=new Parts(), light=item.action==='light', heavy=item.action==='heavy';
  const length=Math.max(.12,item.length-.108), count=light?4:heavy?6:5, radius=heavy?.009:light?.006:.0075;
  const blank=mat(0x4b555d,.26,.38,'carbon'), trim=accent(item);
  const center=t=>[0,-.022*t*t,.108+length*t];
  let prev=center(0);
  for(let k=1;k<=20;k++){
    const t=k/20,c=center(t),r0=radius*(1-(k-1)/20*.73),r1=radius*(1-t*.73);
    p.bar(light&&t>.90?trim:blank,prev,c,r0,r1,12);prev=c;
  }
  for(let j=1;j<=count;j++){
    const t=(j/count)**1.17, c=center(t),rad=radius*(1-.73*t), guide=(heavy?.013:light?.009:.011)*(1-.55*t);
    const y=c[1]-rad-guide*.80;
    p.ring(steel,[0,y,c[2]],guide,.0011);
    p.ring(graphite,[0,y,c[2]],guide*.89,.00082);
    for(const side of [-1,1])p.bar(darkSteel,[side*guide*.75,y,c[2]],[side*rad*.55,c[1]-rad*.55,c[2]-.008],.00095);
    p.bar(trim,[0,c[1],c[2]-.014],[0,c[1],c[2]-.003],rad*1.14,rad*1.14);
  }
  p.finish(root);return root;
}

// Cross-section loft with continuous UVs and closed ends. Profile: axial coordinate,
// transverse centre, vertical/depth centre, radii. All sections run bottom to top.
function smoothProfile(sections,steps=4){
  const out=[];
  const cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
  for(let i=0;i<sections.length-1;i++){
    const a=sections[Math.max(0,i-1)],b=sections[i],c=sections[i+1],d=sections[Math.min(sections.length-1,i+2)];
    for(let k=0;k<steps;k++){
      const t=k/steps;
      const row=[THREE.MathUtils.lerp(b[0],c[0],t)];
      for(let j=1;j<5;j++)row.push(j>=3?Math.max(.0000001,cat(a[j],b[j],c[j],d[j],t)):cat(a[j],b[j],c[j],d[j],t));
      out.push(row);
    }
  }
  out.push(sections.at(-1));return out;
}
function loft(sections,axis='y',sides=20){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<sections.length;i++){
    const [a,c,d,r,h]=sections[i];
    for(let k=0;k<=sides;k++){
      const t=k*tau/sides,x=c+Math.cos(t)*r,z=d+Math.sin(t)*h;
      pos.push(...(axis==='y'?[x,a,z]:[x,z,a]));uv.push(k/sides,i/(sections.length-1));
    }
  }
  for(let i=0;i<sections.length-1;i++)for(let k=0;k<sides;k++){
    const a=i*(sides+1)+k,b=a+sides+1;
    // y axis: tangent(theta) cross tangent(axial) is outward with this winding.
    if(axis==='y')idx.push(a,b,a+1,b,b+1,a+1);
    else idx.push(a,a+1,b,b,a+1,b+1);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo;
}
function hookAt(p,at,size,yaw=0,{eye=true,barb=true}={}){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const local=(x,y,z=0)=>[at[0]+size*(x*c+z*s),at[1]+size*y,at[2]+size*(-x*s+z*c)];
  const wire=Math.max(.00016,size*.037);
  p.tube(steel,[[0,0],[0,-.22],[.025,-.58],[.18,-.81],[.43,-.87],[.65,-.72],[.70,-.47],[.62,-.25]].map(a=>local(...a)),wire,22,7);
  p.bar(steel,local(.70,-.44),local(.59,-.18),wire,.000035,7);
  if(barb)p.bar(steel,local(.65,-.31),local(.51,-.39),wire*.75,.00004,6);
  if(eye){
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
    p.add(new THREE.TorusGeometry(size*.10,wire,6,16),steel,local(0,.086),[1,1,1],q);
  }
}
function treble(p,at,size){
  p.ring(steel,[at[0],at[1]+size*.08,at[2]],size*.11,size*.034);
  for(let k=0;k<3;k++)hookAt(p,at,size,tau*k/3,{eye:false});
}
function lureFinish(item){
  const hue=item.color??0x9b9f9e, painted=/color-(red|chartreuse|glow)$/.test(item.id)||item.shape==='balance';
  if(item.id.endsWith('-glow')){
    const m=mat(hue,.10,.46);m.emissive.setHex(0x9cae92);m.emissiveIntensity=.08;return m;
  }
  return mat(hue,painted?.13:.66,painted?.32:.27);
}
function lureBase(item){
  const id=item.targetSource||item.id.split('-color-')[0];
  if(id.startsWith('drop-'))return 'drop';
  if(id.startsWith('uralka-'))return 'uralka';
  if(id.startsWith('devil-'))return 'devil';
  if(['spoon-silver','spoon-copper','spoon-heavy'].includes(id))return 'salmo-2';
  if(['balance-blue','balance-perch'].includes(id))return 'rapala';
  if(id==='balance-heavy')return 'mebaru';
  return id;
}
function jig(root,item,base){
  const p=new Parts(), m=lureFinish(item), s=Math.max(.75,Math.min(1.48,(item.weight/.55)**.26)), L=.012*s;
  const shape={
    drop:[[-.40,0,0,.001,.001],[-.32,0,0,.32,.3],[-.10,0,0,.41,.38],[.13,0,0,.33,.32],[.36,0,0,.21,.21],[.54,0,0,.10,.10],[.58,0,0,.001,.001]],
    uralka:[[-.68,.22,0,.001,.001],[-.56,.18,0,.14,.12],[-.28,.02,0,.24,.21],[.03,-.08,0,.28,.26],[.32,-.05,0,.25,.23],[.55,.09,0,.13,.14],[.62,.14,0,.001,.001]],
    devil:[[-.76,0,0,.001,.001],[-.66,0,0,.13,.13],[-.29,0,0,.23,.22],[.22,0,0,.29,.28],[.48,0,0,.22,.21],[.58,0,0,.10,.10],[.63,0,0,.001,.001]],
    ant:[[-.53,.1,0,.001,.001],[-.49,.08,0,.23,.22],[-.32,.08,0,.32,.31],[-.13,.02,0,.16,.15],[.03,-.03,0,.12,.12],[.15,-.06,0,.27,.25],[.38,-.04,0,.29,.27],[.53,.02,0,.17,.15],[.58,.02,0,.001,.001]],
    nymph:[[-.63,.18,0,.001,.001],[-.56,.14,0,.12,.13],[-.38,.05,0,.14,.12],[-.31,0,0,.21,.19],[-.12,-.06,0,.23,.21],[.0,-.1,0,.28,.25],[.13,-.12,0,.24,.23],[.25,-.11,0,.30,.27],[.48,.02,0,.21,.20],[.59,.05,0,.001,.001]],
    goat:[[-.53,0,0,.001,.001],[-.45,.03,0,.16,.13],[-.15,.01,0,.28,.22],[.17,-.04,0,.31,.24],[.43,-.02,0,.21,.17],[.57,.05,0,.09,.08],[.60,.05,0,.001,.001]],
    banana:[[-.76,.33,0,.001,.001],[-.64,.21,0,.12,.12],[-.34,-.03,0,.20,.18],[.02,-.20,0,.23,.21],[.32,-.17,0,.22,.20],[.63,.05,0,.15,.13],[.78,.24,0,.001,.001]],
    ball:[[-.40,0,0,.001,.001],[-.36,0,0,.17,.17],[-.25,0,0,.31,.31],[0,0,0,.4,.4],[.25,0,0,.31,.31],[.36,0,0,.17,.17],[.40,0,0,.001,.001]],
    cone:[[-.68,0,0,.001,.001],[-.63,0,0,.12,.12],[-.54,0,0,.16,.16],[.27,0,0,.38,.38],[.44,0,0,.40,.40],[.53,0,0,.28,.28],[.60,0,0,.001,.001]]
  }[base]||null;
  const rows=(shape||[[ -.4,0,0,0,0],[0,0,0,.34,.34],[.5,0,0,0,0]]).map(a=>a.map(v=>v*L));
  p.add(loft(smoothProfile(rows,3), 'y', 24),m);
  const bottom=rows[0],top=rows.at(-1), hs=L*(base==='ball'?.83:1);
  const eye=[top[1],top[0]+L*.09,top[2]];
  p.ring(steel,eye,L*.115,L*.035);
  if(base==='devil'||base==='cone')treble(p,[bottom[1],bottom[0]+L*.08,0],hs);
  else if(base==='goat')for(const a of [0,Math.PI])hookAt(p,[0,bottom[0]+L*.06,0],hs,a,{eye:false});
  else hookAt(p,[bottom[1],bottom[0]+L*.14,0],hs,base==='banana'?Math.PI:0,{eye:false});
  if(base==='nymph'){
    const bead=mat(0xe4c657,.05,.41);
    for(let i=0;i<3;i++)p.oval(bead,[bottom[1],bottom[0]-L*.10-i*L*.16,0],[L*.11,L*.087,L*.11],10);
  }else if(['devil','goat','ant'].includes(base))p.oval(mat(0xc85135,.1,.4),[bottom[1],bottom[0]-L*.04,0],[L*.15,L*.10,L*.15],12);
  return p.finish(root);
}
function spoonShape(base){
  // Length-to-width and cross-section differ even with the same paint.
  return {
    'spoon-nail':{L:.036,W:.0047,depth:.0026,curve:.003,style:'nail'},
    'spoon-tri':{L:.053,W:.0075,depth:.0054,curve:.0011,style:'tri'},
    'spoon-cast':{L:.039,W:.0088,depth:.0049,curve:.0010,style:'cast'},
    'spoon-deep':{L:.075,W:.0085,depth:.0062,curve:.0024,style:'deep'},
    'salmo-2':{L:.042,W:.008,depth:.0015,curve:.0038,style:'leaf'}
  }[base]||{L:.045,W:.008,depth:.002,curve:.0025,style:'leaf'};
}
function spoon(root,item,base){
  const p=new Parts(),m=lureFinish(item),spec=spoonShape(base), f=base==='salmo-2' ? Math.max(.85,Math.min(1.5,(item.weight/3)**.28)):1;
  const L=spec.L*f,W=spec.W*f,D=spec.depth*f,C=spec.curve*f;
  const outline=new THREE.Shape();
  const half=L/2, profile=spec.style;
  outline.moveTo(0,-half);
  if(profile==='cast'){
    outline.lineTo(W*.8,-half+L*.08);outline.lineTo(W,half-L*.13);outline.lineTo(W*.15,half);
    outline.lineTo(-W*.8,half-L*.07);outline.lineTo(-W,-half+L*.19);outline.closePath();
  }else if(profile==='tri'||profile==='deep'){
    outline.lineTo(W*.70,-half+L*.13);outline.lineTo(W*.92,half*.30);outline.lineTo(W*.30,half-L*.04);outline.lineTo(0,half);
    outline.lineTo(-W*.36,half-L*.035);outline.lineTo(-W*.94,-half*.20);outline.lineTo(-W*.60,-half+L*.08);outline.closePath();
  }else{
    outline.bezierCurveTo(W*.60,-half,W*.98,-half*.30,W,0);
    outline.bezierCurveTo(W*.91,half*.55,W*.42,half*.94,0,half);
    outline.bezierCurveTo(-W*.48,half*.92,-W*.97,half*.30,-W*.84,-half*.14);
    outline.bezierCurveTo(-W*.74,-half*.67,-W*.39,-half,0,-half);outline.closePath();
  }
  const holeR=Math.min(.00125*f,W*.28);
  for(const sign of [-1,1]){
    const hole=new THREE.Path();hole.absarc(0,sign*(half-.004*f),holeR,tau,0,true);outline.holes.push(hole);
  }
  const g=new THREE.ExtrudeGeometry(outline,{depth:D,bevelEnabled:true,bevelSize:Math.min(.00065,D*.22),bevelThickness:Math.min(.0005,D*.2),bevelSegments:2,steps:1,curveSegments:18});
  const a=g.getAttribute('position');for(let i=0;i<a.count;i++){
    const x=a.getX(i), y=a.getY(i),z=a.getZ(i);
    const bend=C*(1-(y/half)**2)+((profile==='tri')?D*.4*(1-Math.abs(x)/W):C*.31*(x/W)**2);
    a.setZ(i,z-D*.5+bend);
  }
  g.computeVertexNormals();p.add(g,m);
  const link=.0022*f;
  for(const sign of [-1,1])p.ring(steel,[0,sign*(half-.0018*f),0],link,.00048*f,'x',18);
  treble(p,[0,-half-link*2,0],Math.max(.009,L*.31));
  if(profile==='leaf'||profile==='nail') {
    // Centred coloured strike marker set into the lower face, not full-body paint.
    p.oval(mat(0xb64335,.1,.4),[0,-half*.54,D*.5+C*(1-.54**2)+.0003],[W*.26,L*.046,.00038],12);
  }
  return p.finish(root);
}
function fishBody(p,body,belly,back,L,W,H,shape='normal'){
  const sections=[[-.50,0,0,.001,.001],[-.45,0,0,.22,.25],[-.31,0,.025,.44,.47],[-.10,0,.04,.82,.80],[.12,0,.03,1,1],[.31,0,0,.78,.85],[.44,0,-.03,.39,.45],[.50,0,-.035,.001,.001]].map(([z,x,y,w,h])=>[z*L,x*W,y*H,w*W,h*H]);
  // One continuous shell with three paint bands sharing seam vertices. No stacked ovals.
  const g=loft(smoothProfile(sections,3),'z',32);
  const idx=g.index.array,groups=[[],[],[]];
  for(let i=0;i<idx.length;i+=6){
    const k=(i/6)%32,s=Math.sin((k+.5)*tau/32);
    groups[s>.53?2:s<-.45?1:0].push(...idx.slice(i,i+6));
  }
  for(let k=0;k<3;k++){
    const q=g.clone();q.setIndex(groups[k]);p.add(q,[body,belly,back][k]);
  }
  g.dispose();
}
function balance(root,item,base){
  const p=new Parts(), m=lureFinish(item);
  const dims={'balance-small':[.025,.0033,.0041],'balance-wide':[.050,.007,.0085],'balance-long':[.075,.0065,.0078],'balance-slim':[.040,.0036,.0048],rapala:[.037,.005,.0064],mebaru:[.067,.0085,.0095]};
  const [L,W,H]=dims[base]||dims.rapala, f=base==='rapala'?Math.max(.85,Math.min(1.3,(item.weight/6)**.18)):1;
  const l=L*f,w=W*f,h=H*f;
  const c=new THREE.Color(item.color??0x909a99);
  const back=mat(c.clone().multiplyScalar(.67).getHex(),.3,.42),belly=mat(c.clone().lerp(new THREE.Color(0xd2d2c2),.49).getHex(),.26,.40);
  fishBody(p,m,belly,back,l,w,h);
  for(const side of [-1,1]){
    const x=side*w*.77,y=h*.23,z=l*.295;
    p.oval(mat(0xcda34d,.25,.33),[x,y,z],[w*.16,h*.26,h*.26],16);
    p.oval(mat(0x141b1c,.05,.28),[x+side*w*.12,y,z+.00015],[w*.075,h*.15,h*.15],12);
    p.tube(back,[[side*w*.84,h*.65,l*.18],[side*w*.92,h*.08,l*.15],[side*w*.72,-h*.55,l*.21]],h*.055,8,6);
    if(base==='rapala'||item.id.includes('perch'))for(let i=0;i<4;i++){
      const z=l*(.05-i*.095),x=side*w*(.99-i*.095);
      p.tube(back,[[x*.76,h*.63,z],[x,h*.22,z-.002],[x*.92,-h*.32,z-.004]],h*.07,7,5);
    }
  }
  const tail=mat(c.clone().lerp(new THREE.Color(0x7d8f8e),.42).getHex(),.15,.36);
  // Swept forked stabilizer: the two wings angle up from the tail root.
  for(const side of [-1,1]){
    const v=[
      [0,-h*.15,-l*.30],
      [side*w*.85,h*.16,-l*.35],
      [side*w*2.35,h*.55,-l*.53],
      [side*w*1.52,h*.38,-l*.62],
      [0,-h*.14,-l*.50]
    ];
    const positions=[],indices=[],uv=[];
    for(const zOff of [-.00034,.00034])for(let i=0;i<v.length;i++){
      const a=v[i];positions.push(a[0],a[1]+zOff,a[2]);uv.push(i/4,zOff>0?1:0);
    }
    const top=[0,1,2,0,2,3,0,3,4];if(side>0)top.reverse();
    indices.push(...top,...top.slice().reverse().map(i=>i+5));
    for(let i=0;i<5;i++){const j=(i+1)%5;indices.push(i,j,i+5,j,j+5,i+5);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();p.add(geo,tail);
  }
  p.ring(steel,[0,h+.001,0],Math.max(.0014,h*.23),.00044);
  p.ring(steel,[0,-h-.001,-l*.025],Math.max(.0013,h*.20),.00045);
  treble(p,[0,-h-.003,-l*.025],Math.max(.006,l*.23));
  // End hooks sweep outwards and then rise toward the body.
  const hookSize=Math.max(.005,l*.19);
  hookAt(p,[0,-h*.16,l*.48],hookSize,-Math.PI/2,{eye:false});
  hookAt(p,[0,-h*.16,-l*.48],hookSize,Math.PI/2,{eye:false});
  return p.finish(root);
}
export function detailedLure(item){
  const root=new THREE.Group(),base=lureBase(item);
  root.userData.lureForm=base;
  if(item.shape==='balance')return balance(root,item,base);
  if(item.shape==='spoon')return spoon(root,item,base);
  return jig(root,item,base);
}

function tray(p,{color=0x5b625b,r=.051,depth=.016}={}){
  const outside=mat(color,.02,.72),inside=mat(new THREE.Color(color).multiplyScalar(1.38).getHex(),.02,.66);
  p.lathe(outside,[[0,0],[r*.83,0],[r*.94,.003],[r,depth-.001],[r*1.025,depth],[r*.96,depth+.003],[r*.90,depth],[r*.81,.003],[0,.003]], [0,0,0],'y',32);
  p.bar(inside,[0,.003,0],[0,.004,0],r*.81);
  return depth;
}
const seeded=(i)=>{let n=Math.imul(i+13,2654435761);return ((n^(n>>>16))>>>0)/4294967295;};
function curvedWorm(p,at,len,r,col,kind,index){
  const curve=[];
  const phase=seeded(index*13)*tau;
  for(let k=0;k<=7;k++){
    const t=k/7;curve.push([at[0]+Math.sin(t*5+phase)*len*.15,at[1]+Math.sin(Math.PI*t)*r*.65,at[2]+(t-.5)*len]);
  }
  const c=new THREE.CatmullRomCurve3(curve.map(V));
  // Variable radii with soft segment creases; not separate floating beads.
  const sides=9,steps=34,frames=c.computeFrenetFrames(steps,false),positions=[],uv=[],indices=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,v=c.getPointAt(t),end=Math.min(1,Math.sin(Math.PI*t)*5+.20);
    const radius=r*end*(.88+.12*Math.cos(t*tau*(kind==='maggot'?9:kind==='worm'?13:11)))*(kind==='maggot'?1.10-.40*t:1);
    for(let k=0;k<=sides;k++){
      const a=k*tau/sides,a1=v.clone().addScaledVector(frames.normals[i],radius*Math.cos(a)).addScaledVector(frames.binormals[i],radius*Math.sin(a));
      positions.push(a1.x,a1.y,a1.z);uv.push(k/sides,t);
    }
  }
  for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();p.add(g,col);
  if(kind==='maggot'||kind==='larva'){
    const head=c.getPointAt(1).toArray();p.oval(mat(kind==='larva'?0x584b32:0xa98d6a,.02,.62),head,[r*.57,r*.59,r*.75],10);
  }
}
function feedBag(p){
  const body=mat(0xb39a6f,0,.86,'cork'), front=mat(0xc8b891,0,.8), label=mat(0x465747,.03,.69);
  const rows=[[0,0,0,.043,.027],[.012,0,0,.053,.035],[.058,-.002,0,.056,.035],[.092,0,0,.045,.026],[.105,0,0,.045,.006],[.112,0,0,.045,.004]];
  // A rounded rectangular pillow pouch, with seams and folded closure.
  const sides=28,ps=[],uv=[],idx=[];
  for(let i=0;i<rows.length;i++){
    const [y,c,d,w,h]=rows[i];
    for(let k=0;k<=sides;k++){const a=k*tau/sides;ps.push(c+w*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.35,y,d+h*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.52);uv.push(k/sides,i/(rows.length-1));}
  }
  for(let i=0;i<rows.length-1;i++)for(let k=0;k<sides;k++){const a=i*(sides+1)+k,b=a+sides+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();p.add(g,body);
  p.box(body,[0,.002,0],[.088,.004,.046]);
  p.box(front,[0,.111,0],[.091,.009,.009]);
  p.box(label,[0,.058,.0353],[.071,.048,.0011]);
  p.box(front,[0,.074,.0362],[.055,.006,.0007]);
  for(let j=0;j<3;j++)p.box(front,[0,.056-j*.008,.0362],[.040-j*.005,.002,.00065]);
  for(const sign of [-1,1])p.tube(front,[[sign*.042,.003,.022],[sign*.054,.038,.023],[sign*.049,.072,.020],[sign*.044,.106,.004]],.0014,12,6);
}
export function detailedSupply(item){
  const root=new THREE.Group(), p=new Parts(),id=item.id;
  if(id==='feed'){feedBag(p);return p.finish(root);}
  if(id==='minnow'){
    const r=.052, h=.061;
    p.lathe(mat(0x859491,.22,.52),[[0,0],[r*.69,0],[r*.79,.004],[r*.98,h-.003],[r*1.05,h],[r*.96,h+.003],[r*.89,h],[r*.73,.006],[0,.006]],[0,0,0],'y',32);
    p.bar(mat(0x537a82,.19,.25),[0,.045,0],[0,.047,0],r*.89);
    p.ring(steel,[0,h+.001,0],r*.99,.0019,'y');
    const handle=[];for(let i=0;i<=18;i++){const a=i*Math.PI/18;handle.push([r*Math.cos(a),h*.81+r*.73*Math.sin(a),0]);}
    p.tube(steel,handle,.0016,24);
    for(let i=0;i<3;i++){
      const f=new Parts(),len=.040+i*.002;
      fishBody(f,mat(0x92a19b,.35,.39),mat(0xd5dad0,.28,.45),mat(0x435f57,.22,.5),len,.0032,.0052);
      f.oval(mat(0x1b2425,.1,.4),[.0029,.001,len*.32],[.001,.0012,.0012],10);
      const tail=new THREE.Shape();tail.moveTo(0,-len*.44);tail.lineTo(.007,-len*.68);tail.lineTo(0,-len*.59);tail.lineTo(-.007,-len*.68);tail.closePath();
      const shape=new THREE.ExtrudeGeometry(tail,{depth:.0007,bevelEnabled:false});shape.rotateX(Math.PI/2);f.add(shape,mat(0x778784,.16,.53));
      const child=f.finish(new THREE.Group());child.position.set((i-1)*.025,.049,-.003+i*.002);child.rotation.y=(i-1)*.55;child.rotation.z=.50;root.add(child);
    }
    return p.finish(root);
  }
  const color=id==='corn'||id==='dough'?0x899083:id==='fish-cut'||id==='shrimp'?0x677981:0x5b6052;
  const depth=tray(p,{color,depth:.013});
  if(['maggot','larva','bloodworm','worm'].includes(id)){
    const count=id==='bloodworm'?16:id==='maggot'?13:id==='larva'?8:6;
    const lens={maggot:.016,larva:.029,bloodworm:.033,worm:.063},rs={maggot:.0022,larva:.0024,bloodworm:.0010,worm:.0030};
    const palette={maggot:[0xd8c6a1,0xe5d5b3,0xcbb593],larva:[0x817453,0x948560,0x71694b],bloodworm:[0x9f252c,0x7d2630,0xb03d36],worm:[0x9a675b,0xb77b6c,0x815b51]}[id];
    for(let i=0;i<count;i++){
      const t=i*tau/count+.45*seeded(i*7),rad=.010+.017*(i%3)/2, at=[Math.cos(t)*rad,depth+.002+(i%3)*.0009,Math.sin(t)*rad*.70];
      if(id==='worm'){at[0]=(i-2.5)*.011;at[2]=0;}
      curvedWorm(p,at,lens[id]*(.84+.24*seeded(i*4)),rs[id],mat(palette[i%3],.02,.56),id,i);
    }
  }else if(id==='corn'||id==='dough'){
    const palette=id==='corn'?[0xd8ab38,0xe5c24d,0xc9972b]:[0xd7d0ac,0xe1d7b6,0xc6bc9d];
    for(let i=0;i<(id==='corn'?16:8);i++){
      const a=i*2.399, r=Math.sqrt(i/(id==='corn'?16:8))*.035, x=Math.cos(a)*r,z=Math.sin(a)*r;
      const sz=id==='corn'?.0058:.0092;
      p.oval(mat(palette[i%3],0,id==='corn'?.43:.84),[x,depth+.002,z],[sz*(.85+seeded(i)*.3),sz*.75,sz*(.8+seeded(i*3)*.35)],16);
      if(id==='corn')p.oval(mat(0xb7852e,0,.65),[x,depth+.005,z+.0028],[.0018,.001,.0024],10);
    }
  }else if(id==='fish-cut'){
    for(let i=0;i<5;i++){
      const x=(i%3-1)*.024,z=(Math.floor(i/3)-.5)*.030;
      const meat=mat(i%2?0xb99c86:0xd3c0a3,.02,.70);
      p.oval(meat,[x,depth+.004,z],[.011,.0056,.016],16);
      p.oval(mat(0x70858a,.43,.42),[x,depth+.0075,z-.003],[.010,.0025,.012],16);
      p.tube(mat(0xe1d7c6,.02,.78),[[x-.009,depth+.009,z],[x,depth+.010,z+.0015],[x+.009,depth+.009,z]],.001,8,6);
    }
  }else if(id==='shrimp'){
    for(let n=0;n<3;n++){
      const ox=(n-1)*.024,oz=(n%2-.5)*.021,sh=mat(0xc97855,.02,.48),edge=mat(0xe1af89,.02,.55);
      for(let k=0;k<8;k++){
        const a=-1.25+k*.37, r=.014, at=[ox+Math.cos(a)*r,depth+.005,oz+Math.sin(a)*r];
        p.oval(k%3===0?edge:sh,at,[.0046-k*.00026,.0043-k*.00025,.0056-k*.00034],12);
        if(k<4)for(const side of [-1,1])p.tube(edge,[[at[0],at[1]-.001,at[2]],[at[0]-.004,depth+.001,at[2]+side*.003],[at[0]-.006,depth+.0007,at[2]+side*.004]],.00055,5,5);
      }
      p.oval(edge,[ox-.002,depth+.003,oz+.014],[.006,.0025,.004],12);
    }
  }
  return p.finish(root);
}
