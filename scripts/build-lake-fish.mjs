// Rebuild the lake fish from measured-in-body-length profiles and painted UV atlases.
// Offline only: node scripts/build-lake-fish.mjs [species ...] (sharp, three, @gltf-transform/core).
import {Document,NodeIO} from '@gltf-transform/core';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import sharp from 'sharp';
import {fileURLToPath} from 'node:url';

const {sin,cos,PI,abs,sqrt,exp,floor,max,min,pow,hypot}=Math;
const clamp=x=>max(0,min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const bell=x=>exp(-x*x);
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const shade=(c,f)=>c.map(x=>x*f);
// body proportions: back, belly, half-width, head, snout height, snout offset,
// eye position and radius, lateral scale count. Colours from back to ventral fins.
const profiles={
  roach:         [.149,.127,.068,.211,.017,-.017,.100,.022,.025,44,'354633 83917a c4bca0 f5eee0 be5428 685e45 b94020'],
  rudd:          [.171,.135,.078,.200,.018,.010,.091,.032,.024,41,'39391b 89803a d7aa55 f9e9b5 e59531 745531 d72e16'],
  ide:           [.148,.127,.087,.222,.021,-.005,.102,.028,.020,56,'293d38 807855 b9a887 f5eee1 d9ac52 554530 b94024'],
  chub:          [.116,.106,.094,.228,.032,-.008,.108,.022,.020,43,'1e3022 676f44 a89e74 f9edd4 ce9b48 413932 b5451d'],
  dace:          [.099,.086,.055,.192,.015,-.016,.094,.014,.020,49,'273b43 667c7b b3b9ad f9f3e5 dabe73 596166 c3885d'],
  bleak:         [.090,.073,.042,.179,.012,.016,.082,.022,.025,51,'163344 4f7882 c5cfd0 f5f6f7 e0d1a1 647278 b3a498'],
  'silver-bream':[.206,.161,.062,.199,.016,-.042,.096,.002,.028,46,'354450 728180 bcc4c2 f2eeea edce82 646567 c06c49'],
  whitefish:     [.113,.102,.066,.200,.021,-.016,.100,.011,.021,81,'1c2932 576578 abb5bd f6f4ef d1c6a0 4a525c 716862'],
  zander:        [.106,.082,.062,.277,.019,-.017,.145,.025,.020,86,'343e2b 767c52 b2a77b eee6d3 d1bd7c 766d51 948569'],
  berch:         [.123,.094,.066,.249,.018,-.011,.120,.023,.024,75,'35432b 8a8c5d bdb485 f0e9d4 e1c373 8c764d b18147'],
  ruff:          [.138,.115,.088,.287,.021,-.031,.138,.018,.034,39,'303422 7d7849 ae955d f4ddb7 dcc37d 967a45 c08b38'],
  burbot:        [.083,.078,.084,.215,.025,-.014,.106,.020,.012,0,'27231a 51422b 876739 dbbc86 a38844 5c492d 745328'],
};
function noise(x,y){
  const a=floor(x),b=floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);
  const r=(i,j)=>{let k=Math.imul(i,374761393)+Math.imul(j,668265263);k=Math.imul(k^(k>>>13),1274126177);return ((k^(k>>>16))>>>0)/4294967296};
  return mix(mix(r(a,b),r(a+1,b),u),mix(r(a,b+1),r(a+1,b+1),u),v);
}
// Interpolate each anatomical landmark with a tangent shared by adjacent segments.
function curve(points,x){
  let i=0;while(i<points.length-2 && x>points[i+1][0])i++;
  const a=points[i],b=points[i+1],prev=points[i-1]||a,next=points[i+2]||b;
  const dx=b[0]-a[0],t=clamp((x-a[0])/dx);
  return a.slice(1).map((v,k)=>{
    k++;
    const m0=(b[k]-prev[k])*dx/(b[0]-prev[0]),m1=(next[k]-a[k])*dx/(next[0]-a[0]);
    return mix(v,b[k],t*t*(3-2*t))+t*(1-t)*((1-t)*m0-t*m1);
  });
}
const W=1024,H=768,bodyHeight=448;
async function build(id){
  const [back,belly,width,head,snout,offset,eyeX,eyeY,eyeR,scales,palette]=profiles[id];
  const [dorsal,olive,silver,pearl,iris,upper,lower]=palette.split(' ').map(rgb);
  const predator=id==='zander'||id==='berch',ruff=id==='ruff',eel=id==='burbot';
  const deep=id==='silver-bream',up=id==='bleak'||id==='rudd',white=id==='whitefish';
  const narrow=predator||eel||id==='chub',peak=deep?.396:predator?.345:eel?.31:ruff?.335:up?.46:.414;
  const end=eel?.908:.849,neck=eel?.036:back*.25+.009;
  const shape=[
    [0,offset+.003,offset-.005,.002],
    [.009,offset+snout*.71,offset-snout*.85,width*.32],
    [.039,offset+snout+back*(narrow?.10:.15),offset-snout-belly*.22,width*.57],
    [eyeX,eyeY+eyeR*(eel?2.35:1.56),-belly*.61+offset*.47,width*.76],
    [head*.83,back*(predator?.77:deep?.54:.68),-belly*.83,width*.96],
    [head+.018,back*(predator?.95:deep?.73:.86),-belly*.96,width],
    [peak,back,-belly,width*(eel?.85:1.035)],
    [.54,back*(eel?.84:.82),-belly*.90,width*(eel?.57:.86)],
    [.68,back*(eel?.65:.53),-belly*(eel?.66:.58),width*(eel?.34:.56)],
    [end-.048,neck,-neck*.94,width*.245],
    [end,neck*1.13,-neck*1.12,width*.155],
  ];
  const section=x=>curve(shape,x);
  const cover=h=>head*(.985-.22*h*h-.048*h+.021*sin(6*h+.3));
  // h is signed height as a fraction of this cross-section.
  function point(x,h,side,extra=0,sec=section(x)){
    const [top,bottom,w]=sec;
    const y=mix(bottom,top,.5+.5*h),rim=bell((x-cover(h)+.014)/.014);
    const cheek=bell((x-head*.68)/.055)*bell((h+.22)/.48);
    const depth=w*sqrt(max(0,1-h*h))*(1+.073*rim+.08*cheek+.055*h);
    return [x-.5,y,side*(depth+extra)];
  }
  const atY=(x,y,side,extra=0)=>{
    const sec=section(x);
    return point(x,max(-.99,min(.99,(2*y-sec[0]-sec[1])/(sec[0]-sec[1]))),side,extra,sec);
  };
  const pixels=Buffer.alloc(W*H*3);
  function paint(x,y,c){
    const index=(y*W+x)*3;
    for(let k=0;k<3;k++) pixels[index+k]=max(0,min(255,Math.round(c[k])));
  }
  const pos=[],uv=[],idx=[];
  function grid(cols,rows,sample,reverse=false){
    const ids=new Map(),vertices=[];
    // A pole on the eye dome or end cap is a single vertex, not a row
    // of coincident points. Drop the collapsed half of the final quad.
    const tri=(a,b,c)=>{
      if(a!==b&&b!==c&&c!==a)idx.push(a,reverse?c:b,reverse?b:c);
    };
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [v,x,y]=sample(i/cols,j/rows);
      const key=v.map(q=>Math.round(q*1e8)).join(',');
      if(!ids.has(key)){
        ids.set(key,pos.length/3);
        pos.push(...v);uv.push(x/W,y/H);
      }
      const index=vertices.length;
      vertices.push(ids.get(key));
      if(i&&j){
        const a=vertices[index-cols-2],b=vertices[index-cols-1],c=vertices[index-1],d=vertices[index];
        tri(a,b,c);tri(b,d,c);
      }
    }
  }
  for(const side of [-1,1]){
    grid(60,18,(u,v)=>{
      const t=u*u*(2-u),x=end*t;
      return [point(x,sin((v-.5)*PI),side),6+t*(W-12),6+(1-v)*(bodyHeight-12)];
    },side<0);
  }
  // Body paint follows the same section contours as the mesh, including the cheek.
  const mouth=predator?eyeX*1.14:eel?.12:id==='chub'?.078:.05;
  const jawHeight=t=>offset+(up?-.03:predator?-.012:white?-.016:-.009)*t+
      .0025*sin(t*PI)+(white?-.011:0);
  const sections=Array.from({length:W},(_,i)=>section(end*clamp((i-6)/(W-12))));
  for(let j=0;j<bodyHeight;j++){
    const h=cos(clamp((j-6)/(bodyHeight-12))*PI);
    const base=h>0?blend(silver,olive,smooth(.01,.69,h)):blend(silver,pearl,smooth(.08,.84,-h));
    const skin=blend(base,dorsal,smooth(.41,.98,h));
    for(let i=0;i<W;i++){
      const x=end*clamp((i-6)/(W-12)),[top,bottom]=sections[i],y=mix(bottom,top,.5+.5*h);
      const g=x-cover(h),grain=noise(i*.92,j*.89)-.5;
      const n=noise(x*27,y*33),fine=noise(x*120,y*160),mottle=.6*n+.4*fine;
      const sideHeight=y+.005+.013*sin((x-.17)*5);
      const hide=smooth(-.82,-.15,h);
      let col=skin,light=.91+.19*mottle+.097*grain;
      if(eel){
        const islands=noise(x*27+2.1*n,39*y+fine*.48)*.52+noise(x*68,64*y)*.26+.22*fine;
        col=blend(pearl,blend([46,39,26],[173,143,79],smooth(.32,.69,islands)),smooth(-.94,-.28,h+.3*(n-.5)));
      }else if(predator){
        const stripe=sin((x+.022*h+.014*n)*(id==='berch'?73:83));
        light-=.48*smooth(.13,.94,stripe)*smooth(-.4,.62,h+.48*n)*smooth(.17,.34,x);
        light+=.16*(n-.52);
      }else if(ruff){
        light-=.58*smooth(.58,.79,noise(x*65,y*67)+.14*(n-.5))*hide;
        light-=.29*smooth(.45,1,sin(x*44+h*.85))*smooth(.0,.67,h);
      }else{
        col=blend(col,[176,203,207],.3*bell((h-.3)/.26)*n);
        light+=.08*bell((h-.05)/.14);
      }
      if(scales && g>0){
        const count=scales/.84,sy=(sideHeight+sin(x*19)*.0012)*count*1.14;
        const row=floor(sy),v=sy-row-.5;
        const sx=count*x+.5*(row&1)+1.29*v*v+.095*fine+.12*n;
        const u=sx-floor(sx),shine=noise(floor(sx),row);
        const contrast=(id==='chub'?1.27:1)*smooth(.003,.036,g)*(.17+.83*hide);
        const scaleEdge=bell((u-.915)/.065);
        light+=contrast*(.24*(shine-.5)-.24*scaleEdge+.105*bell((u-.74)/.115)+.12*v+
          .31*bell((u-.61)/.16)*bell((v-.22)/.12)*shine);
        light-=.29*bell(sideHeight/.00142)*(.34+.66*bell((u-.44)/.136));
      }
      if(g<.016){
        const seam=bell(g/.003)*smooth(-1,-.61,h);
        const lid=bell((g+.007)/.004);
        light+=.15*lid-.45*seam-.24*bell((g+.029+.008*h)/.003)*bell((h+.24)/.62);
        const plate=bell((g+.032)/.034)*bell((h+.29)/.54);
        col=blend(col,[184,111,78],plate*(.32+.45*fine));
        light+=.18*sin((g+.02)*214+h*3)*plate+.27*(fine-.5)
          +.17*bell((y-eyeY+.032-.011*sin(x*52))/.004)*bell((x-head*.67)/.055);
        const eye=hypot(x-eyeX,y-eyeY)/eyeR;
        light-=.56*bell(eye/1.35);
        light+=.18*bell((eye-1.48)/.20);
        light-=.64*bell((x-eyeX*.49)/.005)*bell((y-eyeY*.62-offset*.33)/.003);
      }
      if(x<mouth){
        const gap=y-jawHeight(x/mouth);
        light-=.65*bell(gap/.0024);
        light+=.14*bell((gap+.005)/.002);
      }
      const tailRoot=smooth(end-.046+.015*(1-h*h),end,x);
      if(tailRoot){
        const finTint=['roach','rudd'].includes(id)?blend(lower,upper,.32):upper;
        col=blend(col,blend(finTint,silver,.33),tailRoot*.93);
        light+=tailRoot*.092*cos(PI*22*h);
      }
      paint(i,j,shade(col,light));
    }
  }
  // Fin atlas: rays fan out from the attachment and split near the distal edge.
  // Each patch has padding so mip levels retain the correct fin colour.
  const rays=[22,predator?13:ruff?12:10,eel?39:16,deep?24:eel?35:13,13,9];
  for(let slot=0;slot<6;slot++){
    const redTail=['roach','rudd'].includes(id);
    const tone=slot===0&&redTail?blend(lower,upper,.32):slot<3?upper:lower;
    for(let j=0;j<160;j++)for(let i=0;i<256;i++){
      const u=clamp((i-6)/244),v=clamp((j-6)/148),ray=u*rays[slot];
      const stem=abs(sin(PI*ray)),twig=abs(sin(PI*ray*2));
      const stripe=bell(stem/.29)+.37*bell(twig/.26)*v;
      const speck=noise(u*40,v*30);
      const baseFin=blend(tone,silver,(1-v)**3*.56+(slot===4?.14:.01));
      let light=.7+.42*stripe+.32*noise(ray*2,v*5)+.16*speck-.34*(v**5)+.14*bell((v-.94)/.02);
      if(slot<=2 && (predator||ruff||eel)){
        const spots=sin(22*v+u*7+speck*2+sin(24*u))*(1-stem*.66);
        light-=.52*smooth(.26,.83,spots)*smooth(0,.25,v);
      }
      paint(i+slot%4*256,448+floor(slot/4)*160+j,shade(baseFin,light));
    }
  }
  function fin(slot,n,fn,flip=false){
    grid(n,7,(u,v)=>{
      const flute=abs(sin(u*PI*rays[slot]));
      const p=fn(u,v*(1-(slot===1&&(predator||ruff)?.25:.012)*flute));
      p[2]+=.0011*flute*v;
      return [p,slot%4*256+6+u*244,448+floor(slot/4)*160+6+v*148];
    },flip);
  }
  // Caudal fan, forked in cyprinids, rounded in burbot.
  const spread=eel?.053:predator?.092:deep?.14:back*.49+.037;
  fin(0,44,(u,v)=>{
    const l=2*u-1;
    const fork=predator||ruff?.034:.066;
    const tip=eel?.912+.088*sqrt(1-l*l):1-fork+fork*pow(abs(l),1.8)-.022*bell((abs(l)-1)/.049);
    return [mix(end-.012,tip,v)-.5,l*mix(neck,spread,v*(.46+.54*v))*(1-.038*smooth(.87,1,abs(l))*v**3),.007*sin(u*4)*v];
  });
  function crest(slot,baseA,baseB,landmarks,sign=1){
    fin(slot,rays[slot]*3,(u,v)=>{
      const x=mix(baseA,baseB,u),y=section(x)[sign>0?0:1];
      const [tip,h]=curve(landmarks,u);
      const base=sign*section(tip)[sign>0?0:1];
      const height=mix(h,base-.003,smooth(.86,1,u));
      return [mix(x,tip,v)-.5,mix(y-sign*.007,height*sign,v),.005*sin(u*5)*v];
    },sign<0);
  }
  if(eel){
    crest(1,.294,.403,[[0,.31,.082],[.32,.347,.113],[.74,.398,.109],[1,.42,.073]]);
    crest(2,.413,.901,[[0,.424,.076],[.08,.46,.109],[.75,.831,.072],[1,.936,.04]]);
  }else if(predator||ruff){
    const high=back+(ruff?.114:.092);
    crest(1,.30,.51,[[0,.309,high-.047],[.19,.363,high],[.62,.47,high-.026],[1,.537,back*.85]]);
    crest(2,.512,.704,[[0,.55,back*1.21],[.24,.593,back*1.42],[.76,.707,back*.97],[1,.735,back*.51]]);
  }else{
    const start=white?.385:up?.506:deep?.454:.418;
    crest(1,start,start+.135,[[0,start+.039,back+.052],[.18,start+.066,back+.079],[.72,start+.139,back+.008],[1,start+.188,back*.67]]);
    if(white)crest(2,.704,.76,[[0,.705,.057],[.55,.742,.083],[1,.773,.058]]);
  }
  if(eel)crest(3,.461,.905,[[0,.47,.072],[.1,.518,.111],[.85,.866,.063],[1,.929,.037]],-1);
  else{
    const start=deep?.533:id==='bleak'?.54:.623;
    crest(3,start,.75,[[0,start+.036,belly*.91],[.19,start+.064,belly*.97],[.7,.736,belly*.56],[1,.781,neck]],-1);
  }
  for(const side of [-1,1]){
    // Paired fins emerge from behind the operculum, with a gentle outward twist.
    fin(4,30,(u,v)=>{
      const base=head+.003+.013*u;
      const origin=point(base,-.19-u*.33,side,-.002);
      const [dx,dy]=curve([[0,.102,-.004],[.33,.147,-.021],[.53,.135,-.034],[.84,.082,-.051],[1,.038,-.049]],u);
      return [mix(origin[0],head+dx*(eel?.76:1)-.5,v),mix(origin[1],-.23*belly+dy,v),
        origin[2]+side*(.012*v+.013*sin(v*PI))];
    },side<0);
    const pelvis=eel?.174:predator||ruff?.316:.442;
    fin(5,20,(u,v)=>{
      const origin=point(pelvis+.042*u,-.91,side);
      return [origin[0]+v*(.037+.054*sin(PI*u)+.027*u),origin[1]-v*(.042-.018*u+.012*sin(PI*u)),
        origin[2]+side*v*(.036-.023*u)];
    },side<0);
  }
  // Paint the iris, limbal ring and a soft corneal highlight on a convex dome.
  for(let j=0;j<160;j++)for(let i=0;i<160;i++){
    const x=(i-80)/71,y=(j-80)/71,d=hypot(x,y),a=Math.atan2(y,x);
    let c=shade(iris,(.77+.24*y+.29*sin(65*a)*sin(a*21)+.38*noise(i*.51,j*.51)));
    c=blend(c,[47,37,24],smooth(.79,.93,d));
    c=blend(c,[9,14,17],smooth(.69,.58,hypot(x+.055,y)));
    c=blend(c,[127,168,191],.51*bell((y+.41)/.22)*bell(x/.54));
    c=blend(c,[255,255,252],bell(hypot(x+.26,y+.34)/.135)+.66*bell(hypot(x-.17,y+.36)/.053));
    paint(512+i,608+j,c);
  }
  const ink=[[45,29,22],[182,136,91],[212,187,141],[120,59,39],[113,96,64]];
  ink.forEach((c,i)=>{for(let y=640;y<752;y++)for(let x=0;x<60;x++)paint(690+i*61+x,y,c)});
  function cord(fn,r,swatch,n=12){
    grid(n,6,(t,s)=>{
      const center=fn(t),next=fn(min(1,t+.001)),prev=fn(max(0,t-.001));
      const axis=next.map((v,i)=>v-prev[i]),len=hypot(...axis)||1;
      const [dx,dy,dz]=axis.map(x=>x/len),q=hypot(dx,dy)||1;
      const radius=r*(.09+.91*pow(sin(t*PI),.52)),a=2*PI*s;
      const c=cos(a)*radius,k=sin(a)*radius;
      return [[center[0]+(-dy*c+dz*dx*k)/q,center[1]+(dx*c+dz*dy*k)/q,center[2]-q*k],
              720+swatch*61,700];
    });
  }
  for(const side of [-1,1]){
    grid(28,6,(u,v)=>{
      const a=u*PI*2,dx=(1-v)*cos(a),dy=(1-v)*sin(a);
      const p=atY(eyeX+dx*eyeR,eyeY+dy*eyeR,side,eyeR*(.05+.32*sqrt(v*(2-v))));
      return [p,592+dx*71,688-dy*71];
    },side<0);
    // The mandible reaches back under the eye in zander; bleak has a tilted gape.
    const jaw=(t,k)=>atY(.0001+t*t*mouth,jawHeight(t*t)+k,side,.0006);
    cord(t=>jaw(t,0),predator?.0028:.0017,0,20);
    cord(t=>jaw(t,-.004),.0025,2,20);
    cord(t=>jaw(t,.0035),.0023,1,20);
    cord(t=>{const h=t*1.48-.83;return point(cover(h),h,side,.0006)},.0012,3,18);
    cord(t=>{const h=t*1.48-.83;return point(cover(h)-.004,h,side,.001)},.0012,2,18);
  }
  if(eel)cord(t=>[.038+.031*t+.026*t*t-.5,-.042-.093*t+.024*t*t,.008*sin(t*PI)],.0025,2);
  // Cap the nose and peduncle without changing the canonical head direction.
  for(const x of [0,end]){
    grid(1,18,(u,v)=>{
      const h=sin((v-.5)*PI);
      return [point(x,h,2*u-1),x===0?842:964,700];
    },x!==0);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  // The two sides share a smooth highlight along back and belly.
  const normals=geo.attributes.normal.array;
  const stride=61;
  for(const row of [0,18])for(let i=0;i<stride;i++){
    const a=3*(row*stride+i),b=a+3*19*stride;
    const x=normals[a]+normals[b],y=normals[a+1]+normals[b+1],length=hypot(x,y);
    for(const k of [a,b]){ normals[k]=x/length; normals[k+1]=y/length; normals[k+2]=0; }
  }
  const doc=new Document(),buffer=doc.createBuffer();
  const attr=(type,array)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
  const image=await sharp(pixels,{raw:{width:W,height:H,channels:3}}).jpeg({quality:86,chromaSubsampling:'4:2:0'}).toBuffer();
  const skin=doc.createTexture(id+'-skin').setImage(image).setMimeType('image/jpeg');
  const mat=doc.createMaterial('Wet scales').setBaseColorTexture(skin).setRoughnessFactor(.39)
    .setMetallicFactor(eel?.015:.085).setDoubleSided(true);
  const prim=doc.createPrimitive().setAttribute('POSITION',attr('VEC3',geo.attributes.position.array))
    .setAttribute('TEXCOORD_0',attr('VEC2',Float32Array.from(uv))).setAttribute('NORMAL',attr('VEC3',geo.attributes.normal.array))
    .setIndices(attr('SCALAR',Uint16Array.from(idx))).setMaterial(mat);
  doc.createScene().addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(prim)));
  await new NodeIO().write(fileURLToPath(new URL('../assets/models/'+id+'.glb',import.meta.url)),doc);
  console.log(id,pos.length/3,'vertices',idx.length/3,'triangles');
}
const selected=process.argv.slice(2);
for(const id of Object.keys(profiles))if(!selected.length||selected.includes(id))await build(id);
