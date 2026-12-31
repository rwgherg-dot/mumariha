// Run node scripts/build-boreal.mjs from the repository root. The game loads
// only the resulting GLB. No texture synthesis or tree growth on the client.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const tau=2*Math.PI, {sin,cos,sqrt,abs,min,max,floor}=Math;
const clamp=(v,a=0,b=1)=>max(a,min(v,b));
function random(seed){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  };
}
const rng=random(673211);
const N=512,W=N*4, pixels=Buffer.alloc(W*W);
const ramps=[
  [[26,19,17],[164,129,96]],      // bark
  [[32,32,31],[229,225,209]],     // birch
  [[13,30,27],[106,137,99]],      // needles
  [[19,33,27],[149,153,95]],
  [[111,135,156],[255,255,255]],  // snow
  [[49,27,19],[180,102,43]],      // ochre leaves
  [[68,48,32],[215,158,88]],
  [[35,33,30],[153,143,125]],
];
const ink=(ramp,level)=>max(1,ramp*32+Math.round(31*clamp(level)));
let tile=0;
function put(x,y,i){
  if(x>=0&&x<N&&y>=0&&y<N)pixels[tile+(y|0)*W+(x|0)]=i;
}
function disk(x,y,r,i){
  const rr=r*r;
  for(let j=floor(y-r);j<=y+r;j++){
    const dx=sqrt(max(0,rr-(j-y)**2));
    for(let k=Math.ceil(x-dx);k<=x+dx;k++)put(k,j,i);
  }
}
function stroke(x,y,u,v,r,t,color){
  const steps=Math.ceil(max(abs(u-x),abs(v-y),1));
  for(let k=0;k<=steps;k++){
    const f=k/steps;
    disk(x+(u-x)*f,y+(v-y)*f,max(.61,r+(t-r)*f),color);
  }
}
const field=Float32Array.from({length:65536},()=>rng(-1,1));
function grain(x,y){
  const i=floor(x),j=floor(y),u=x-i,v=y-j;
  const at=(a,b)=>field[(a&255)+256*(b&255)];
  return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
}
function bark(kind){
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x+9*grain(x/89,y/76)+3*grain(x/23,y/38);
    const v=y+4*grain(x/52,y/51);
    const fissure=grain(u*.132,v*.019);
    const flake=grain(u*.058,v*.026);
    const fine=grain(u*.41,v*.14);
    let col;
    if(kind===1){
      const curl=grain(u*.024,v*.33),strip=grain(u*.009,v*.05);
      col=ink(1,.83+.14*strip+.07*fine+.06*curl-.26*clamp((abs(curl)-.45)*4)
        -.63*clamp((grain(u*.029,v*.043)+.21*fine-.58)*6)+rng(-.05,.05));
    }else if(kind===3){
      col=ink(4,.87+.08*grain(x/26,y/22)+.04*fine+rng(-.045,.045));
    }else{
      const cut=clamp((.16-abs(fissure+.23*flake))*6);
      col=ink(kind===0?0:7,.48+.19*fissure+.21*flake+.16*fine-.27*cut+rng(-.075,.075));
    }
    put(x,y,col);
  }
  if(kind===1)for(let k=0;k<440;k++){
    const x=rng(0,N),y=rng(0,N),len=rng(3,43);
    stroke(x,y,x+len,y+rng(-2,2),rng(.5,2.4),.45,ink(1,rng(.02,.48)));
    stroke(x,y+3,x+len*.85,y+4,.85,.3,ink(1,.99));
  }
  if(kind!==3){
    // Match the inset UV edges, so a tall trunk can repeat the bark
    // without long vertical seams or horizontal rings.
    for(const step of [1,W])for(let i=0;i<N;i++)for(let j=0;j<25;j++){
      const origin=tile+i*(step===1?W:1);
      const dst=origin+(481+j)*step;
      const src=origin+floor(j*.25)*step;
      pixels[dst]=Math.round(pixels[dst]+(pixels[src]-pixels[dst])*j/24);
    }
  }
}
// Spray textures run from the attachment on the left to the tip on the right.
// Every terminal shoot carries rows of individual needles and uneven snow.
function spray(variant){
  const bend=rng(-29,29), snow=.23+variant*.095;
  function twig(x,y,len,a,width,depth){
    const steps=depth===2?27:depth===1?10:4;
    let u=x,v=y;
    const arc=rng(-.25,.25);
    for(let i=1;i<=steps;i++){
      const t=i/steps,ang=a+arc*(t-.5);
      const px=x+cos(ang)*len*t,py=y+sin(ang)*len*t+bend*t*t*(depth===2?1:.13);
      const r=width*(1-.82*t);
      stroke(u,v,px,py,r+.7,r,ink(0,.35+.33*t));
      for(const side of [-1,1]){
        if(depth>0){
          const size=depth===2?len*(.13+.34*(1-t))*rng(.6,1.05):len*rng(.16,.33)*(1-.5*t);
          twig(px,py,size,ang+side*rng(.42,1.03),r*.48+.35,depth-1);
        }else{
          for(let j=0;j<7;j++){
            const l=rng(6,19),aa=ang+side*rng(.15,1.38),f=j/7;
            const nx=u+(px-u)*f,ny=v+(py-v)*f;
            stroke(nx,ny,nx+l*cos(aa),ny+l*sin(aa),1.25,.6,ink(variant%2?2:3,rng(.13,.74)+.13*t));
          }
        }
      }
      if(depth===1&&rng()<snow){
        for(let k=0;k<6;k++){
          const sx=px+rng(-14,14),sy=py+rng(-12,10),r=rng(3,12);
          disk(sx,sy,r,ink(4,rng(.22,.55)));
          disk(sx,sy-r*.34,r*.85,ink(4,rng(.52,.98)));
        }
      }
      u=px;v=py;
    }
  }
  twig(10,256,468,0,6,2);
}
function twigFan(oak,variant){
  function grow(x,y,a,len,w,level){
    const angle=a+rng(-.12,.12);
    const u=x+cos(angle)*len,v=y+sin(angle)*len;
    if(u<9||u>501||v<9||v>501)return;
    const weight=w*(oak?.85:1.);
    stroke(x,y,u,v,weight,weight*.7,ink(0,rng(.06,.48)));
    if(!oak||rng()<.28){
      stroke(x,y-weight*.70,u,v-weight*.67,weight*.78+.23,weight*.38+.15,ink(4,rng(.36,.96)));
    }
    if(level>0){
      grow(u,v,angle+rng(-.22,.22),len*rng(.68,.87),w*.79,level-1);
      const side=rng()<.5?1:-1;
      for(let j=0;j<2;j++){
        const f=j===0?.37:.82;
        grow(x+f*(u-x),y+f*(v-y),angle+side*(j?-1:1)*rng(.39,.98),len*rng(.42,.84),w*.67,level-1);
      }
    }else if(oak&&rng()<.66){
      const len=rng(5,14),aa=rng(.3,2.7),d=rng(2,5);
      const c=ink(variant%2?5:6,rng(.2,.94));
      for(let j=0;j<7;j++)disk(u+cos(aa)*len*j/7,v+sin(aa)*len*j/7,d*(.32+.68*sin(j*.47)),c);
      stroke(u,v,u+cos(aa)*len,v+sin(aa)*len,.7,.3,ink(0,.42));
    }
  }
  grow(7,256,0,110,4.4,6);
  for(const s of [-1,1])grow(28,255,s*rng(.41,.70),99,3.8,5);
}
for(let i=0;i<16;i++){
  tile=floor(i/4)*N*W+(i%4)*N;
  if(i<4)bark(i);
  else if(i<8)spray(i-4);
  else twigFan(i>=12,i%4);
}
function be32(i){const b=Buffer.alloc(4);b.writeUInt32BE(i>>>0);return b;}
function pngChunk(name,body){
  const data=Buffer.concat([Buffer.from(name),body]);
  let crc=-1;
  for(const byte of data){
    crc^=byte;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return Buffer.concat([be32(body.length),data,be32(~crc)]);
}
function atlas(pixels,W){
  const palette=Buffer.alloc(256*3);
  ramps.forEach(([a,b],k)=>{
    for(let i=0;i<32;i++)for(let j=0;j<3;j++)
      palette[(k*32+i)*3+j]=Math.round(a[j]+(b[j]-a[j])*i/31);
  });
  const raw=Buffer.alloc(W*(W+1));
  for(let j=0;j<W;j++)pixels.copy(raw,j*(W+1)+1,j*W,(j+1)*W);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    pngChunk('IHDR',Buffer.concat([be32(W),be32(W),Buffer.from([8,3,0,0,0])])),
    pngChunk('PLTE',palette),pngChunk('tRNS',Buffer.from([0])),
    pngChunk('IDAT',deflateSync(raw,{level:9})),pngChunk('IEND',Buffer.alloc(0))]);
}

const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,n)=>[a[0]*n,a[1]*n,a[2]*n];
const shift=(a,b,n)=>add(a,mul(b,n));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const up=[0,1,0];
const radial=(a,r,y)=>[cos(a)*r,y,sin(a)*r];
const mix=(a,b,t)=>shift(a,sub(b,a),t);

// Build in local space at one metre height. The runtime scales each tree
// around the foot of the trunk to match its distant silhouette.
function growTree(kind,variant,close){
  const pos=[],norm=[],uv=[],color=[],idx=[];
  const shape=random(97512+variant*175+kind*8417);
  const detail=random(4343+variant*709+kind*1025);
  function vertex(p,n,tile,x,y,ao,part,flex){
    pos.push(...p);
    norm.push(...n.map(v=>Math.round(clamp(v,-1,1)*127)));
    uv.push(...[(tile%4+.012+.976*clamp(x))/4,(floor(tile/4)+.012+.976*clamp(y))/4].map(v=>Math.round(v*65535)));
    color.push(Math.round(clamp(ao)*255),part,Math.round(clamp(flex)*255));
    return pos.length/3-1;
  }
  function quad(a,b,c,d){idx.push(a,b,c,b,d,c);}
  function tube(path,radii,sides,bark,ao,flex=0,stem=false){
    // Transport the section along the curve to keep fork joints closed.
    let side=null;
    for(let i=0;i<path.length;i++){
      const axis=unit(sub(path[min(i+1,path.length-1)],path[max(i-1,0)]));
      side=side?unit(cross(cross(axis,side),axis)):unit(cross(axis,abs(axis[1])>.86?[1,0,0]:up));
      const other=cross(axis,side);
      const t=i/(path.length-1);
      function ring(v,join){
        for(let j=0;j<=sides;j++){
          const a=tau*j/sides,n=add(mul(side,cos(a)),mul(other,sin(a)));
          const flare=1+(.05+.19*(1-t)**9)*cos(5*a+.6*t);
          const k=vertex(shift(path[i],n,radii[i]*flare),n,bark,j/sides,v,
            ao*(.91+.09*t+.06*n[1]),0,flex*t);
          if(join&&j)quad(k-sides-2,k-sides-1,k-1,k);
        }
      }
      const repeat=stem&&i>0&&i%2===0;
      ring(stem?(i===0?1:repeat?0:.5):1-t,i>0);
      if(repeat&&i<path.length-1)ring(1,false);
    }
  }
  // Rounded pillows of settled snow. Vary their width, thickness and
  // continuity independently, and leave the shaded wood visible below.
  function snowPad(base,tip,width,h,ao){
    const tangent=unit(sub(tip,base));
    if(abs(tangent[1])>.94)return;
    const side=unit(cross(tangent,up)),vertical=cross(side,tangent);
    const sections=close?5:3,steps=close?6:4;
    for(let i=0;i<=sections;i++){
      const t=i/sections,cap=.07+.93*sqrt(max(0,1-(2*t-1)**2));
      const p=shift(mix(base,tip,t),up,h*.24*cap);
      const r=width*cap*detail(.79,1.14);
      for(let j=0;j<=steps;j++){
        const a=(j/steps-.5)*3.95;
        const n=unit(add(mul(side,sin(a)),mul(vertical,cos(a)*1.32)));
        const q=shift(shift(p,side,sin(a)*r),vertical,h*cap*cos(a)*detail(.87,1.09));
        const k=vertex(q,unit(shift(n,tangent,(t-.5)*.8)),3,t,j/steps,ao*(.76+.24*cos(a)),123,.5+24*(q[1]-p[1]));
        if(i&&j)quad(k-steps-2,k-steps-1,k-1,k);
      }
    }
  }
  // Curve each spray in two directions to distinguish the underside from
  // lit tips. The mid-distance mesh uses the same branch anchors.
  function fan(base,tip,span,tile,roll,sag,ao,flex,segments=close?3:1){
    const axis=unit(sub(tip,base));
    const across=unit(cross(axis,up));
    const lateral=add(mul(across,cos(roll)),mul(cross(across,axis),sin(roll)));
    const n=unit(cross(lateral,axis));
    for(let i=0;i<=segments;i++){
      const t=i/segments;
      const p=shift(mix(base,tip,t),up,-sin(t*Math.PI)*sag);
      const steps=segments>1?2:1;
      for(let j=0;j<=steps;j++){
        const u=j/steps,q=shift(p,lateral,(u-.5)*span);
        if(steps>1)q[1]-=abs(u-.5)*span*.18;
        const normal=unit(shift(shift(n,lateral,.54*(u-.5)),axis,(.5-t)*.48));
        const k=vertex(q,normal,tile,t,u,ao*(.79+.21*t),255,flex*(.48+.52*t));
        if(i&&j)quad(k-steps-2,k-steps-1,k-1,k);
      }
    }
  }

  const spread=kind===0?.0165:kind===1?.0137:.021;
  const tilt=shape(0,tau),lean=kind===0?.013:shape(.033,.072);
  const trunk=t=>add(radial(tilt,t*t*lean,t),radial(tilt+t*10,(kind?.011:.003)*sin(t*5),0));
  const radius=t=>spread*(.065+.935*(1-t)**.81)*(1+.57*Math.exp(-t*32));
  const stem=[-.024,0,.026,.072,.16,.25,.35,.47,.56,.67,.75,.83,.9,.962,1];
  tube(stem.map(trunk),stem.map(radius),close?15:7,kind,.9,0,true);
  if(close)for(let i=0;i<7;i++){
    const a=i*2.39,b=radial(a,detail(.033,.064),-.013);
    tube([trunk(.064),radial(a,.016,.013),b],[.007,.010,.004],6,kind,.66);
  }
  if(kind===0){
    const levels=variant?16:14;
    for(let i=0;i<levels;i++){
      const y=.115+.845*(i+shape(0,.35))/levels;
      const count=shape(4,7)|0;
      const angle=shape(0,tau);
      for(let j=0;j<count;j++){
        const a=angle+tau*(j+shape(-.19,.19))/count;
        const anchor=y+shape(-.016,.016);
        const base=trunk(anchor);
        const length=(.018+.213*(1-y)**.77)*shape(.76,1.12)*(variant?.95:1.04);
        const curve=shape(-.15,.15);
        const pitch=shape(-.31,-.06)+.53*y*y;
        const bend=shape(.05,.17);
        const point=t=>add(base,radial(a+curve*t,length*t,length*(pitch*t-bend*sin(Math.PI*t)+.104*t*t*t)));
        const ao=shape(.78,1)*(.78+.22*y);
        const snowy=shape()<.73;
        const subtype=4+floor(shape(0,4));
        const width=length*shape(.38,.57);
        if(close){
          const shaft=[0,.24,.53,.73,.96];
          tube(shaft.map(point),shaft.map(t=>length*.027*(1-.91*t)),4,0,ao,.25);
          // Side shoots droop below the bough, leaving light between tiers.
          for(let k=0;k<5;k++)for(const side of [-1,1]){
            const t=.14+k*.15+detail(-.02,.02);
            const l=length*(1.12-t)*detail(.33,.56);
            const end=add(point(t),radial(a+side*detail(.54,1.19),l,-l*detail(.18,.83)));
            fan(point(t),end,l*detail(.70,1.03),4+floor(detail(0,4)),side*detail(-1.32,-.37),l*.13,ao,.78,2);
          }
          if(snowy){
            const start=detail(.16,.42),end=detail(.60,.88);
            snowPad(point(start),point(end),width*.27,length*.081,ao);
            if(detail()<.6)snowPad(point(end-.11),point(.96),width*.15,length*.043,ao);
          }
        }
        fan(point(.02),point(1.09),width*1.41,subtype,curve,length*bend,ao,.39);
        fan(point(.12),point(1.05),width*.92,subtype,1.43,length*bend,ao,.48);
        if(!close){
          for(const d of [-1,1]){
            const b=point(.32),end=add(b,radial(a+d*.54,.64*length,-.31*length));
            fan(b,end,width,subtype,-d*.61,0,ao,.7);
          }
          if(snowy)snowPad(point(.24),point(.83),width*.28,length*.072,ao);
        }
      }
    }
    for(let i=0;i<11;i++){
      const a=i*2.4;
      fan(trunk(.91+i*.006),add(trunk(.962+i*.003),radial(a,.029,0)),.033,4+i%4,a,.003,.98,.85);
    }
    // Sun-starved, partly bare lower limbs.
    if(close)for(let k=0;k<12;k++){
      const a=k*2.4,base=trunk(detail(.06,.27)),end=add(base,radial(a,detail(.026,.10),-.026));
      tube([base,mix(base,end,.62),end],[.0024,.0016,.00035],4,0,.58);
      const b=mix(base,end,.6);
      tube([b,add(b,radial(a+.81,.025,.009))],[.0014,.0002],3,0,.73);
    }
  }else{
    const oak=kind===2;
    const stages=oak?15:18;
    for(let i=0;i<stages;i++){
      const h=.19+.72*(i+shape(-.23,.23))/stages;
      const a=i*2.399+shape(-.34,.34);
      const reach=(oak?.322:.248)*(.48+.52*sin(Math.PI*(h-.10)))*(1-.68*h**4)*shape(.79,1.10);
      const rise=min(1.018-h,shape(.18,.32)*(.76+h*.38));
      const curl=shape(-.4,.4);
      const point=t=>add(trunk(h),radial(a+curl*t,reach*t,rise*(.71*t+.29*t*t)));
      const path=[0,.24,.5,.75,1].map(point);
      const r=(.011-.006*h)*(oak?1.26:1);
      const ao=shape(.77,1);
      tube(path,[r,r*.83,r*.65,r*.38,.0009],close?7:4,kind,ao,.24);
      if(!oak||i%3===0) snowPad(shift(path[1],up,r*.6),shift(path[3],up,r*.3),r*1.19,r*.94,ao);
      for(let j=0;j<7;j++){
        const side=j%2===0?1:-1, t=.25+.11*j;
        const b=point(t),phi=a+side*shape(.44,1.32)+curl*t;
        const len=shape(.24,.57)*reach*(1-.38*t);
        const end=add(b,radial(phi,len,min(1.024-b[1],shape(.37,1.45)*len)));
        const mid=shift(mix(b,end,.54),up,-.012);
        const tile=(oak?12:8)+floor(shape(0,4));
        const drop=oak?.004:shape(.015,.078);
        const tip=add(end,radial(phi,len*.28,-drop));
        if(close){
          tube([b,mid,end],[r*.43,r*.29,.0006],4,kind,ao,.6);
          for(let k=0;k<3;k++){
            const start=mix(mid,end,k*.37);
            const twig=add(start,radial(phi+(k===1?-1:1)*detail(.44,1.21),len*.51,-drop*.34+detail(.011,.05)));
            tube([start,twig],[.0011,.00031],3,kind,ao,.7);
            fan(start,twig,len*.67,tile,detail(-1.5,1.5),-.008,ao,1,2);
          }
          if(!oak)fan(end,shift(tip,up,-drop*.73),len*.64,tile,1.5,.008,ao,1,2);
        }
        fan(close?mid:b,tip,len*(close?.97:1.48),tile,side*1.21,.002,ao,.88,close?2:1);
        fan(close?mid:b,end,len*1.35,tile,-side*.44,-.012,ao,.86,close?2:1);
      }
    }
  }
  return {pos,norm,uv,color,idx};
}

// Bake each real crown twice, looking down the two horizontal axes. This
// makes the far side of the lake inexpensive even at maximum draw range.
const horizonSize=1536, horizon=Buffer.alloc(horizonSize**2);
const bounds=kind=>[kind===0?.315:kind===1?.44:.535,kind===0?1.05:1.16];
function projectTree({pos,uv,idx,color,norm},kind,variant,side){
  const [radius,top]=bounds(kind);
  const x0=384*(2*variant+side),y0=512*kind;
  const depth=new Float32Array(384*512).fill(-Infinity);
  const x=[],y=[],z=[];
  for(let i=0;i<pos.length;i+=3){
    x.push(192+pos[i+side*2]*191/radius);
    y.push((top-pos[i+1])*511/(top+.018));
    z.push(pos[i+2-side*2]);
  }
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const ux=x[b]-x[a],vx=x[c]-x[a],uy=y[b]-y[a],vy=y[c]-y[a];
    const det=ux*vy-uy*vx;
    if(abs(det)<1e-6)continue;
    const minX=max(3,Math.ceil(min(x[a],x[b],x[c]))),maxX=min(380,max(x[a],x[b],x[c]));
    const minY=max(3,Math.ceil(min(y[a],y[b],y[c]))),maxY=min(508,max(y[a],y[b],y[c]));
    for(let j=minY;j<=maxY;j++)for(let k=minX;k<=maxX;k++){
      const u=((k-x[a])*vy-(j-y[a])*vx)/det;
      const v=((j-y[a])*ux-(k-x[a])*uy)/det, w=1-u-v;
      if(u<0||v<0||w<0)continue;
      const h=w*z[a]+u*z[b]+v*z[c],p=j*384+k;
      if(h<=depth[p])continue;
      const tx=floor((w*uv[2*a]+u*uv[2*b]+v*uv[2*c])*W/65535);
      const ty=floor((w*uv[2*a+1]+u*uv[2*b+1]+v*uv[2*c+1])*W/65535);
      const sample=pixels[ty*W+tx];
      if(!sample)continue;
      const brightness=color[3*a]/255;
      const light=.88+.16*brightness+.06*norm[3*a+1]/127+.14*h/radius;
      horizon[(y0+j)*horizonSize+x0+k]=ink(sample>>5,(sample&31)*light/31);
      depth[p]=h;
    }
  }
}
function horizonMesh(kind){
  const [r,top]=bounds(kind);
  const pos=[],norm=[],uv=[],color=[],idx=[];
  for(let side=0;side<2;side++)for(let y=0;y<=1;y++)for(let j=0;j<=2;j++){
    const i=pos.length/3,dx=(j-1)*r;
    pos.push(side?0:dx,y?top:-.018,side?dx:0);
    norm.push(side?127:0,0,side?0:127);
    uv.push(Math.round(65535*(side+j/2)/4),Math.round(65535*(kind+1-y)/3));
    color.push(230,255,y*170);
    if(j&&y)idx.push(i-4,i-3,i-1,i-3,i,i-1);
  }
  return {pos,norm,uv,color,idx};
}

// Embedded texture atlases and indexed meshes for all three levels.
const glb={
  asset:{version:'2.0',generator:'Mumariha winter forest'},buffers:[{byteLength:0}],
  bufferViews:[],accessors:[],images:[],textures:[{source:0}],
  materials:[{name:'Boreal',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1},
    alphaMode:'MASK',alphaCutoff:.26,doubleSided:true}],
  meshes:[],nodes:[],scenes:[{nodes:[]}],scene:0
};
const chunks=[];
function view(data,target){
  const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  const buffer=glb.buffers[0],pad=Buffer.alloc((4-bytes.length%4)%4);
  chunks.push(bytes,pad);
  const v=glb.bufferViews.push({buffer:0,byteOffset:buffer.byteLength,byteLength:bytes.length,target})-1;
  buffer.byteLength+=bytes.length+pad.length;
  return v;
}
function attribute(data,componentType,type,size,extra={}){
  const bufferView=view(data,type==='SCALAR'?34963:34962);
  return glb.accessors.push({bufferView,componentType,type,count:data.length/size,...extra})-1;
}
function addMesh(name,{pos,norm,uv,color,idx},material){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  const rgba=new Uint8Array(pos.length/3*4);
  for(let i=0;i<pos.length;i+=3){
    for(let k=0;k<3;k++){
      lo[k]=min(lo[k],pos[i+k]);
      hi[k]=max(hi[k],pos[i+k]);
      rgba[i/3*4+k]=color[i+k];
    }
    rgba[i/3*4+3]=255;
  }
  const attributes={
    POSITION:attribute(new Float32Array(pos),5126,'VEC3',3,{min:lo,max:hi}),
    NORMAL:attribute(Float32Array.from(norm,n=>n/127),5126,'VEC3',3),
    TEXCOORD_0:attribute(new Uint16Array(uv),5123,'VEC2',2,{normalized:true}),
    COLOR_0:attribute(rgba,5121,'VEC4',4,{normalized:true})
  };
  const indices=pos.length/3<65535?attribute(new Uint16Array(idx),5123,'SCALAR',1):attribute(new Uint32Array(idx),5125,'SCALAR',1);
  const mesh=glb.meshes.push({name,primitives:[{attributes,indices,material}]})-1;
  glb.scenes[0].nodes.push(glb.nodes.push({mesh,name})-1);
}
for(let kind=0;kind<3;kind++){
  for(let variant=0;variant<2;variant++)for(const close of [true,false]){
    const model=growTree(kind,variant,close);
    if(close)for(let side=0;side<2;side++)projectTree(model,kind,variant,side);
    addMesh('boreal'+kind+'_'+variant+(close?'_near':'_mid'),model,0);
  }
  addMesh('boreal'+kind+'_far',horizonMesh(kind),1);
}
glb.materials.push({...glb.materials[0],name:'Horizon',pbrMetallicRoughness:{
  ...glb.materials[0].pbrMetallicRoughness,baseColorTexture:{index:1}}});
glb.textures.push({source:1});
glb.images.push({mimeType:'image/png',bufferView:view(atlas(pixels,W))},
  {mimeType:'image/png',bufferView:view(atlas(horizon,horizonSize))});
const json=Buffer.from(JSON.stringify(glb));
const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
const le32=v=>{const b=Buffer.alloc(4);b.writeUInt32LE(v);return b;};
const bytes=glb.buffers[0].byteLength;
writeFileSync('assets/models/boreal-winter.glb',Buffer.concat([
  le32(0x46546c67),le32(2),le32(28+padded.length+bytes),
  le32(padded.length),le32(0x4e4f534a),padded,le32(bytes),le32(0x004e4942),...chunks
]));
