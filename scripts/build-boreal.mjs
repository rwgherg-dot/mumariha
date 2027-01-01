// Run node scripts/build-boreal.mjs from the repository root. The game loads
// the base meshes and baked views first. Only the realistic preset needs
// the separate detail packs. No growth or baking runs on the client.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { MeshoptEncoder } from './vendor/meshopt_encoder.mjs';

import { PROFILES, GRID, TILES, TILE_SIZE, PIVOT, HALF_SPAN, profileSeed } from '../js/112-forest-views.js';

await MeshoptEncoder.ready;

const tau=2*Math.PI, {sin,cos,sqrt,abs,min,max,floor}=Math;
const clamp=(v,a=0,b=1)=>max(a,min(v,b));
function random(seed){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  };
}
const rng=random(673211);
const N=512,W=N*4,H=N*2,pixels=Buffer.alloc(W*H);
const ramps=[
  [[26,19,17],[164,129,96]],      // bark
  [[31,32,34],[242,241,233]],     // birch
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

// A solid eight-tile atlas. No cutouts in the two walkable levels. The
// needle and dry leaf tiles run from a dark rachis into paler new growth.
for(let i=0;i<8;i++){
  tile=floor(i/4)*N*W+(i%4)*N;
  if(i<4){bark(i);continue;}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N,v=y/N,edge=abs(u-.5)*2;
    const vein=grain(x*.24,y*.019),mottle=grain(x*.031,y*.043);
    if(i<6){
      put(x,y,ink(i-2,.27+.39*v+.09*vein+.08*mottle-.08*edge));
    }else{
      const rib=abs(((v-.29*edge+1)*6)%1-.5);
      put(x,y,ink(i-1,.41+.16*v+.19*mottle+.09*vein+.14*edge+
        .21*clamp(1-edge*26)+.22*clamp(1-rib*21)+rng(-.05,.05)));
    }
  }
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
function atlas(pixels,W,H=W){
  const palette=Buffer.alloc(256*3);
  ramps.forEach(([a,b],k)=>{
    for(let i=0;i<32;i++)for(let j=0;j<3;j++)
      palette[(k*32+i)*3+j]=Math.round(a[j]+(b[j]-a[j])*i/31);
  });
  const raw=Buffer.alloc(H*(W+1));
  for(let j=0;j<H;j++)pixels.copy(raw,j*(W+1)+1,j*W,(j+1)*W);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    pngChunk('IHDR',Buffer.concat([be32(W),be32(H),Buffer.from([8,3,0,0,0])])),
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
const WOOD=0,SNOW=123,NEEDLES=173,LEAF=220;
function at(path,t){
  const u=clamp(t)*(path.length-1),k=min(path.length-2,floor(u));
  return mix(path[k],path[k+1],u-k);
}
function frame(axis){
  return unit(cross(axis,abs(axis[1])>.94?[1,0,0]:up));
}
function growTree(kind,variant,level){
  const master=level==='bake',close=level!=='mid';
  const pos=[],norm=[],uv=[],color=[],idx=[],bend=[];
  // Crown, sheltered spire, juvenile and wind-exposed veteran. Geometry
  // and phase at a junction are identical in both solid representations.
  const young=variant===2,exposed=variant===3,spire=variant===1;
  let leader=null,sprout=null;
  function setLeader(origin,angle){
    leader={origin,phase:angle/tau-floor(angle/tau)};
    sprout=null;
  }
  function setSprout(origin,angle){
    sprout={origin,phase:angle/tau-floor(angle/tau)};
  }
  function pivot(p,branch,scale){
    if(!branch){bend.push(0,0);return;}
    const r=branch.origin;
    const d=Math.hypot(p[0]-r[0],p[1]-r[1],p[2]-r[2]);
    bend.push(Math.round(255*clamp(d/scale)),Math.round(255*branch.phase));
  }
  const shape=random(profileSeed(kind,variant));
  const detail=random(4343+variant*709+kind*1025);
  function vertex(p,n,tile,x,y,ao,part,exposure){
    pos.push(...p);
    pivot(p,leader,.46);pivot(p,sprout,.19);
    norm.push(...n.map(v=>Math.round(clamp(v,-1,1)*127)));
    uv.push(...[(tile%4+.012+.976*clamp(x))/4,(floor(tile/4)+.012+.976*clamp(y))/2].map(v=>Math.round(v*65535)));
    color.push(Math.round(clamp(ao)*255),part,Math.round(clamp(exposure)*255));
    return pos.length/3-1;
  }
  function quad(a,b,c,d){idx.push(a,b,c,b,d,c);}
  // Rings share a transported local frame. Both end faces are closed even
  // on broken limbs. Only the larger wood needs a repeating bark UV seam.
  function tube(path,radii,sides,bark,ao,stem=false){
    let side=null;
    const seam=stem||sides>=5;
    const part=bark===3?SNOW:bark>=6?LEAF:bark>=4?NEEDLES:WOOD;
    for(let i=0;i<path.length;i++){
      const axis=unit(sub(path[min(i+1,path.length-1)],path[max(i-1,0)]));
      side=side?unit(cross(cross(axis,side),axis)):frame(axis);
      const other=cross(axis,side);
      const t=i/(path.length-1);
      const stride=sides+Number(seam);
      function ring(v,join){
        const start=pos.length/3;
        for(let j=0;j<stride;j++){
          const a=tau*j/sides,n=add(mul(side,cos(a)),mul(other,sin(a)));
          const flare=stem?1+(.054+.19*(1-t)**9)*cos(5*a+.6*t)+.042*sin(9*a+4*t):
            1+.067*sin(2*a+.8*t);
          const x=seam?j/sides:.5+.37*sin(a+.7);
          vertex(shift(path[i],n,radii[i]*flare),n,bark,x,v,
            ao*(.89+.11*t+.085*n[1]),part,part===SNOW?0:stem?1:.65);
        }
        for(let j=0;j<sides;j++){
          const a=start+j,b=start+(j+1)%stride;
          if(join)quad(a-stride,b-stride,a,b);
          if(j>0&&j<sides-1){
            if(!i)idx.push(start,b,a);
            if(i===path.length-1)idx.push(start,a,b);
          }
        }
      }
      const repeat=stem&&i>0&&i%2===0;
      ring(stem?(i===0?1:repeat?0:.5):1-t,i>0);
      if(repeat&&i<path.length-1)ring(1,false);
    }
  }

  // A tapered solid with a triangular cross section. Arrange these around
  // the twig axis to get the serrated silhouette of short needle clusters.
  function point(base,tip,r,tile,ao,part,rotation=0){
    const axis=unit(sub(tip,base)),u=frame(axis),v=cross(axis,u);
    const start=pos.length/3;
    for(let j=0;j<3;j++){
      const a=rotation+j*tau/3,n=add(mul(u,cos(a)),mul(v,sin(a)));
      vertex(shift(base,n,r),unit(shift(n,axis,.16)),tile,.5+.36*cos(a),.12,
        ao*(.8+.11*n[1]),part,part===SNOW?0:.16);
    }
    const end=vertex(tip,axis,tile,.5,.95,ao,part,part===SNOW?0:1);
    idx.push(start,start+2,start+1,start,start+1,end,start+1,start+2,end,start+2,start,end);
  }

  // A bent, closed cluster around the original branch centreline. The
  // detailed master is sampled offline, never included in the game's GLBs.
  // Six vertices preserve the silhouette both from the side and from below.
  function cluster(base,centre,tip,width,depth,tile,ao,part){
    const axis=unit(sub(tip,base));
    const side=abs(axis[1])<.98?unit(cross(up,axis)):frame(axis);
    const top=cross(axis,side);
    const start=vertex(base,mul(axis,-1),tile,.48,.06,ao*.79,part,0);
    for(let i=0;i<4;i++){
      const sign=i<2?1:-1;
      const n=mul(i%2?top:side,sign);
      const q=shift(centre,n,i%2?depth:width);
      vertex(q,unit(shift(n,axis,.17)),tile,.5+.43*(i%2?0:sign),.5,
        ao*(.87+.13*n[1]),part,part===SNOW?max(0,q[1]-centre[1])/.04:.61);
    }
    const end=vertex(tip,axis,tile,.51,.95,ao,part,part===SNOW?0:1);
    for(let j=0;j<4;j++){
      const a=start+1+j,b=start+1+(j+1)%4;
      idx.push(start,b,a,a,b,end);
    }
  }

  // A snow cornice follows the actual bent wood, with a flatter underside,
  // a windward lip and unevenly settled ridges. The last channel stores
  // height above the support, so reducing the load never lifts the bottom.
  function mantle(path,from,to,width,height,lift,ao,fine=false){
    if(!master&&(!close||fine)){
      cluster(shift(at(path,from),up,lift),shift(at(path,(from+to)/2),up,lift+height*.31),
        shift(at(path,to),up,lift),width*1.14,height,3,ao,SNOW);
      return;
    }
    const segments=master?(fine?3:7):3;
    const sides=master?(fine?5:9):5;
    const phase=detail(0,tau),drift=detail(-.22,.22);
    const base=at(path,from),tip=at(path,to);
    const pole=(p,n)=>vertex(shift(p,up,lift),n,3,.5,.48,ao*.84,SNOW,0);
    const root=pole(base,unit(sub(base,at(path,from+.06*(to-from)))));
    let prev;
    for(let i=0;i<segments;i++){
      const t=(i+.45)/(segments-.1),along=from+(to-from)*t;
      const axis=unit(sub(at(path,along+.04),at(path,along-.04)));
      // Using a horizontal width and world-up height avoids a roll onto
      // the underside of a steeply curving branch.
      const side=abs(axis[1])>.998?frame(axis):unit(cross(up,axis));
      const vertical=cross(axis,side);
      const envelope=(4*t*(1-t))**.45;
      const w=width*envelope*(1+.14*sin(phase+12*t)+.07*sin(8*t));
      const h=height*envelope*(1+.12*cos(phase+9*t));
      const centre=shift(shift(at(path,along),up,lift),side,w*(drift+.11*sin(phase+7*t)));
      const start=pos.length/3;
      for(let j=0;j<sides;j++){
        const a=tau*j/sides,dx=cos(a),dy=sin(a);
        const lobe=1+.09*sin(3*a+phase+8*t)+.05*cos(2*a-10*t);
        const offset=h*(.26+dy*(dy<0?.69:1))*lobe;
        const p=shift(shift(centre,side,dx*w*lobe),vertical,offset);
        const n=unit(add(add(mul(side,dx*h/w),mul(vertical,dy)),
          mul(axis,(2*t-1)*(.18+.82*(2*t-1)**2))));
        vertex(p,n,3,t,.5+.44*dx,ao*(.82+.18*dy),SNOW,max(0,offset*vertical[1])/.04);
      }
      for(let j=0;j<sides;j++){
        const a=start+j,b=start+(j+1)%sides;
        if(!i)idx.push(root,b,a);
        else quad(a-sides,b-sides,a,b);
      }
      prev=start;
    }
    const end=pole(tip,unit(sub(tip,at(path,to-.06*(to-from)))));
    for(let j=0;j<sides;j++)idx.push(prev+j,prev+(j+1)%sides,end);
  }

  // Three-dimensional growth around a leader, not a row of parallel fans.
  // The short fascicles lean towards the bud and rotate by the golden angle.
  function needles(base,tip,r,ao,tile){
    const length=Math.hypot(...sub(tip,base));
    if(!master){
      point(base,tip,r*1.69,tile,ao,NEEDLES,detail(0,tau));
      return;
    }
    const axis=unit(sub(tip,base)),u=frame(axis),v=cross(axis,u);
    const count=Math.floor(clamp(length*405,7,21));
    const turn=detail(0,tau);
    point(base,tip,r*.66,tile,ao*.92,NEEDLES,turn);
    for(let i=0;i<count;i++){
      const t=(i+detail(.08,.94))/count,angle=turn+i*2.39996+detail(-.23,.23);
      const n=add(mul(u,cos(angle)),mul(v,sin(angle)));
      const size=r*(1.8-.77*t)*detail(.71,1.22);
      const p=mix(base,tip,t);
      const end=shift(shift(p,n,size),axis,size*detail(.34,1.1));
      point(p,end,size*detail(.21,.41),tile,ao*detail(.82,1.14),NEEDLES,angle);
    }
  }

  // The outer sprays of a spruce branch sag under their own weight. The
  // next year's tip turns back up. Structural RNG stays identical across
  // distances, even when the close model adds thousands of small needles.
  function bough(base,a,length,pitch,ao,snowy){
    setLeader(base,a+base[1]*11);
    const curve=shape(-.18,.18),bow=shape(.06,.17);
    const path=[0,.19,.41,.62,.84,1].map(t=>add(base,radial(a+curve*t,length*t,
      length*(pitch*t-bow*sin(Math.PI*t)+.12*t**3))));
    const r=length*shape(.021,.031);
    if(master)tube(path,[r,r*.83,r*.65,r*.45,r*.26,r*.1],6,0,ao);
    else if(close)tube([base,path[2],path[4],path[5]],[r,r*.74,r*.43,r*.12],4,0,ao);
    else cluster(base,path[2],path[5],length*.172,length*.094,4,ao,NEEDLES);
    const rows=Math.floor(clamp(3.6+length*22,3,8));
    const green=shape()<.64?4:5;
    const drape=shape(.12,.49);
    for(let k=0;k<rows*2;k++){
      const sign=k%2?-1:1;
      const t=.105+.78*(k+shape(.02,.98))/(rows*2);
      const l=length*(1.09-t)*shape(.38,.62);
      const p=at(path,t),dir=a+curve*t+sign*shape(.56,1.35);
      setSprout(p,dir+t*8);
      const fall=shape(.02,.37)+drape*(1-t)*(young?.53:exposed?1.32:1);
      const twist=shape(-.25,.25);
      const spray=[0,.36,.72,1].map(f=>add(p,radial(dir+twist*f,l*f,l*(-fall*f-.15*sin(f*Math.PI)+.08*f*f))));
      const thickness=clamp(.032*l,.00065,.0027);
      const shade=ao*(.76+.24*t)*shape(.88,1.12);
      const tips=Math.floor(clamp(l*66+2.7,3,8));
      const covered=shape()<(snowy?.81:.34);
      if(master)tube(spray,[thickness,thickness*.86,thickness*.66,thickness*.25],3,green,shade);
      else if(close){
        cluster(p,spray[1],spray[3],l*.17,l*.125,green,shade,NEEDLES);
      }else if(k<2||k===rows||k===rows+1){
        // Keep both sides of the limb, with a broader envelope covering
        // the adjacent sprays that are below a pixel at this range.
        const snow=covered||snowy&&k<2;
        cluster(p,spray[1],spray[3],l*.32,l*.23,snow?3:green,shade,snow?SNOW:NEEDLES);
      }
      // Pendant twigs emerge alternately from the sides and underneath.
      for(let j=0;j<tips;j++){
        const f=.1+.84*(j+shape(.03,.94))/tips;
        const origin=at(spray,f),turn=(j%2?-1:1)*shape(.39,1.27);
        const size=l*shape(.29,.57)*(1.02-.43*f);
        const angle=dir+twist*f+turn;
        const drop=shape(-.22,1.06)+(j%3===0?.37:0);
        const end=add(origin,radial(angle,size,-drop*size));
        const radius=clamp(.132*size,.0015,.0044);
        const tile=shape()<.2?9-green:green;
        const light=shade*shape(.85,1.18);
        const frost=covered&&shape()<.29;
        if(master||(close&&l>.021&&(j===1||j===tips-2)))
          needles(origin,end,radius,light,tile);
        if(frost&&master)mantle([origin,end],.02,.97,radius*1.36,radius*.98,radius*.35,light,true);
      }
      if(master)needles(spray[2],shift(spray[3],up,.0013),clamp(.061*l,.0016,.0048),shade,green);
      // A lower fringe of dark pendent needles is still visible under
      // the snow lip. The drape is most pronounced on older boughs.
      if(close&&l>.024){
        for(let j=0;j<(master?3:1);j++){
          const start=at(spray,.23+.24*j);
          const length=l*(.51-.085*j)*(young?.53:1);
          const end=add(start,radial(dir+sign*(.33+j*.37),length*.52,-length));
          needles(start,end,clamp(.14*length,.002,.0049),shade*.91,4);
        }
      }
      if(covered&&close)mantle(spray,.025,.9,l*.174,l*.126,thickness*.86,shade,!close||l<.034);
    }
    sprout=null;
    // Several contiguous shoots terminate the leader rather than a bare end.
    for(let k=0;k<5;k++){
      const t=.76+k*.056,p=at(path,t);
      const len=length*shape(.104,.173);
      const end=add(p,radial(a+curve+(k%2?1:-1)*shape(.12,.74),len,len*shape(-.58,.44)));
      if(master||(close&&k%2===0))needles(p,end,clamp(len*.137,.0014,.0039),ao,green);
    }
    if(snowy){
      const start=shape(.05,.24),end=shape(.65,.94);
      const width=length*shape(.103,.163),height=length*shape(.054,.107);
      mantle(path,start,end,width*(close?1:1.55),height*(close?1:1.28),r*.61,ao);
      if(master){
        mantle(path,end-.17,.989,length*.065,length*.052,r*.26,ao,true);
        // Uneven caps over the forks leave dark, open galleries below.
        for(let k=0;k<3;k++){
          const t=detail(start+.08,end-.07),side=k%2?1:-1;
          const p=at(path,t),q=shift(at(path,t+.11),radial(a+Math.PI*.5,1,0),length*side*.088);
          mantle([p,q],0,1,length*.064,length*detail(.034,.067),r*1.8,ao,true);
        }
      }
    }
  }

  // Last season's oak leaves. A rolled midrib, lobes of different sizes
  // and a folded underside keep an edge when seen from below or in profile.
  function oakLeaf(base,phi,len,ao,tile){
    const tilt=detail(-1.6,.42),roll=detail(-1.3,1.3);
    const dir=unit(radial(phi,1,tilt));
    const u=frame(dir),v=cross(dir,u);
    const curve=detail(-.35,.35),curl=detail(-.8,.8);
    const outline=[.04,.17,.12,.27,.15,.32,.18,.28,.13,.18,.015];
    for(let i=0;i<outline.length;i++){
      const t=i/(outline.length-1),a=roll+curl*t;
      const side=add(mul(u,cos(a)),mul(v,sin(a))),top=cross(dir,side);
      const centre=shift(shift(base,dir,len*t),top,curve*len*t*t);
      const width=outline[i]*len;
      const d=shift(centre,top,-width*.34);
      const j=vertex(shift(d,side,width),side,tile,.98,t,ao*.94,LEAF,t);
      vertex(shift(centre,top,len*.018),unit(shift(top,dir,-curve*t)),tile,.5,t,ao,LEAF,t);
      vertex(shift(d,side,-width*detail(.79,1.08)),mul(side,-1),tile,.02,t,ao*.98,LEAF,t);
      vertex(shift(d,top,-len*.028),mul(top,-1),tile,.5,t,ao*.73,LEAF,t);
      if(i)for(let k=0;k<4;k++){
        const b=j+(k+1)%4;
        quad(j+k-4,b-4,j+k,b);
      }
      if(!i)idx.push(j,j+2,j+1,j,j+3,j+2);
      if(i===outline.length-1)idx.push(j,j+1,j+2,j,j+2,j+3);
    }
  }

  // Birch ends hang on flexible leaders. Oak shoots terminate in stiff,
  // crooked forks. Branch origins interpolate the parent polyline itself.
  function twigCluster(path,angle,scale,ao,oak,frost,leaves){
    const tile=shape()<.54?6:7;
    const count=Math.floor(shape(4,8));
    for(let k=0;k<count;k++){
      const f=.24+.76*(k+shape(.19,.97))/count;
      const base=at(path,f),dir=angle+(k%2?1:-1)*shape(.41,1.63);
      const len=scale*shape(.46,1.1);
      const rise=oak?len*shape(.27,1.56):len*shape(-.07,.72);
      const drop=oak?0:len*shape(.92,2.56)*f*(young?.76:spire?.91:1.24);
      const curl=shape(-.45,.45);
      const turn=shape(-.46,.46);
      const twig=[0,.37,.69,1].map(t=>add(base,radial(dir+curl*t+turn*sin(t*5),
        len*(oak?t:1.55*t-.81*t*t),rise*t-drop*t*t)));
      const r=clamp(len*.026,.00048,.00113);
      const laden=frost&&shape()<(oak?.41:.95);
      const retain=leaves&&shape()<.56;
      if(!master){
        if(!close||k%2===1)continue;
        // A whole sub-fork per solid taper. Keep the inflection at the
        // drooping ends and the last leaves on the exposed outer twigs.
        const tileId=laden?3:0,part=laden?SNOW:WOOD;
        const radius=r*(laden?(oak?2.36:2.94):1.61);
        if(k===0)cluster(base,twig[2],twig[3],radius,radius,tileId,ao,part);
        else point(base,twig[3],radius,tileId,ao,part);
        if(retain){
          const tip=add(twig[3],radial(dir,.018,-.012));
          cluster(twig[3],mix(twig[3],tip,.55),tip,.009,.003,tile,ao,LEAF);
        }
        continue;
      }
      tube(twig,[r,r*.75,r*.46,r*.14],3,0,ao);
      if(laden){
        // Frost builds a sheath around exposed silver birch twigs. Preserve
        // the dark joint and the taper instead of tinting the entire tree.
        const rim=r*(oak?1.78:2.32);
        mantle(twig,.03,.95,rim,rim*.94,r*.33,ao,true);
      }
      if(retain){
        const n=Math.floor(detail(2,5));
        for(let i=0;i<n;i++){
          const start=at(twig,.46+.54*(i+.83)/n);
          oakLeaf(start,dir+(i%2?1:-1)*detail(.43,1.58),detail(.009,.021),ao,tile);
        }
      }
      // The finest bifurcations are closed, tapered twigs in their own right.
      const forks=detail()<.48?3:2;
      for(let j=0;j<forks;j++){
        const t=.21+j*.28+detail(-.07,.12),p=at(twig,t);
        const phi=dir+(j%2?1:-1)*detail(.34,1.29),size=len*detail(.23,.68);
        const end=add(p,radial(phi,size,oak?size*detail(-.3,1.36):size*detail(-2.2,.56)));
        const mid=shift(mix(p,end,.47),radial(phi+.8,1,.75),size*detail(-.17,.23));
        const ice=laden&&detail()<(oak?.77:.91);
        tube([p,mid,end],[r*.54,r*.41,r*.13],3,ice?3:0,ao);
        if(ice)point(mid,end,r*(oak?.79:1.19),3,ao,SNOW);
        if(oak&&detail()<.46){
          point(end,add(end,radial(phi,.0017,.002)),.00076,6,ao,LEAF);
        }else if(!oak&&detail()<.062){
          const tip=add(end,radial(phi,.001,-detail(.004,.008)));
          tube([end,mix(end,tip,.56),tip],[.00032,.00071,.00036],4,6,ao);
        }
      }
    }
  }

  function hardwoodLimb(base,a,reach,rise,r,ao,oak){
    setLeader(base,a+base[1]*11);
    const curl=shape(-.43,.43),sway=shape(-.15,.15);
    const path=[0,.16,.32,.54,.71,.88,1].map((t,i)=>{
      const kink=(i%2?1:-1)*shape(.018,oak?.16:.054);
      const lift=rise*(.68*t+.32*t*t)+reach*(sway*sin(5*t)+kink*.43*t);
      return add(base,radial(a+curl*t+kink,reach*t,lift));
    });
    const bark=oak?2:1,cover=shape();
    if(close)tube(path,[r,r*.84,r*.73,r*.56,r*.38,r*.22,r*.07],master?9:6,bark,ao);
    else tube([base,path[2],path[4],path[6]],[r,r*.85,r*.56,r*.13],3,bark,ao);
    if(cover>(oak?.49:.08)){
      mantle(path,.06,.55,r*1.12,r*.82,r*.68,ao);
      if(close)mantle(path,.48,.94,r*.74,r*.65,r*.31,ao,true);
    }
    const forks=oak?7:8;
    for(let j=0;j<forks;j++){
      const side=j%2?1:-1,t=.16+.76*(j+shape(.1,.88))/forks;
      const b=at(path,t),phi=a+side*shape(.53,1.42)+curl*t;
      setSprout(b,phi+t*8);
      const len=shape(.27,.58)*reach*(1-.39*t);
      const height=min(1.032-b[1],shape(.37,1.42)*len);
      const hook=shape(-.43,.43);
      const fork=[0,.29,.67,1].map((v,k)=>add(b,radial(phi+hook*v+sin(k*3.9)*.13,
        len*v,height*v-.11*len*sin(v*Math.PI))));
      const thickness=r*(.54-.25*t);
      const frost=shape()>(oak?.63:.045);
      const leaves=oak&&shape()<[.57,.29,.78,.13][variant];
      if(close)tube(fork,[thickness,thickness*.78,thickness*.44,thickness*.13],master?6:4,bark,ao);
      else cluster(b,fork[1],fork[3],thickness*1.55,thickness*1.55,frost?3:bark,ao,frost?SNOW:WOOD);
      if(frost&&close)mantle(fork,.044,.904,thickness*1.24,thickness*.91,thickness*.53,ao,true);
      const n=oak?5:6;
      for(let k=0;k<n;k++){
        const t=.18+.82*(k+shape(.2,.97))/n,origin=at(fork,t);
        const angle=phi+(k%2?1:-1)*shape(.37,1.57)+hook*t;
        const size=clamp(len*shape(.37,.84),.018,.088);
        const rise=min(1.072-origin[1],size*shape(.41,1.36));
        const droop=oak?0:size*shape(.24,1.47)*t;
        const twist=shape(-.45,.45);
        const sprig=[0,.44,.74,1].map(f=>add(origin,radial(angle+twist*f,size*f,
          rise*f-droop*f*f-.077*size*sin(Math.PI*f))));
        const s=clamp(.029*size,.00085,.002);
        const shade=ao*shape(.84,1.16);
        const hoar=frost||shape()<(oak?.14:.58);
        const coat=s*(hoar&&!oak?2.04:1.6);
        if(master){
          tube(sprig,[s,s*.73,s*.42,s*.14],3,0,shade);
          if(hoar)mantle(sprig,.03,.87,coat,coat*.97,s*.48,shade,true);
        }else if(close){
          cluster(origin,sprig[1],sprig[3],coat,coat*.93,hoar?3:0,shade,hoar?SNOW:WOOD);
        }else{
          const leaf=leaves&&k%2===0;
          const radius=leaf?.014:hoar?.0086:.0036;
          const tip=add(sprig[3],radial(angle,.016,oak?.014:-.021));
          point(origin,tip,radius,leaf?6:hoar?3:0,shade,leaf?LEAF:hoar?SNOW:WOOD,k);
        }
        twigCluster(sprig,angle,clamp(size*.65,.015,.048),shade,oak,hoar,leaves);
      }
    }
  }

  // Multi-lobed root flare, a slight lean, and a less dominant leader on
  // broadleaf trees. Sample trunk sections at the exact height of each fork.
  const spruce=kind===0,oak=kind===2;
  const spread=(spruce?.014:oak?.021:.012)*(young?.82:exposed?1.21:1);
  const tilt=shape(0,tau),lean=(spruce?.017:shape(.033,.069))+(exposed?.057:0);
  const height=oak?(exposed?.77:young?.968:.89):.985;
  const stem=[-.024,0,.026,.072,.16,.25,.35,.47,.56,.67,.75,.83,.9,.962,1];
  const centres=stem.map(t=>add(radial(tilt,t*t*lean,t*height),
    radial(tilt+t*(oak?13:10),(oak?.027:spruce?.003:.011)*sin(t*5),0)));
  const radius=t=>spread*(.048+.952*(1-t)**.81)*(1+.59*Math.exp(-max(t,0)*32));
  const radii=stem.map(radius);
  function trunk(t){
    const j=stem.findIndex(h=>h>=t);
    return mix(centres[j-1],centres[j],(t-stem[j-1])/(stem[j]-stem[j-1]));
  }
  tube(centres,radii,master?24:close?16:6,kind,.95,true);
  if(close){
    // Twisting buttress roots fade into the snow instead of ending in a
    // circular cut at ground level.
    for(let i=0;i<8;i++){
      const a=i*2.39+detail(-.22,.22),r=spread*detail(.46,.79);
      const root=[trunk(detail(.048,.089)),radial(a,spread,.022),
        radial(a+.15,spread*1.94,.008),radial(a-.11,spread*detail(2.56,4.2),-.013)];
      tube(root,[r*.57,r,r*.79,r*.27],7,kind,.7);
      if(detail()<.74)mantle(root,.31,.89,r*1.52,r*.86,r*.47,.88);
    }
    // Raised broken bark on the lower stem and the dark scars on birches.
    for(let k=0;k<(master?69:23);k++){
      const t=detail(.012,kind===1?.67:.37),a=detail(0,tau);
      const birch=kind===1,len=detail(.003,.027)*(birch?.22:1);
      const arc=detail(.1,birch?.87:.24);
      const ridge=[-1,0,1].map(f=>{
        const h=t+f*len;
        return add(trunk(h),radial(a+arc*f,radius(h)*(1.003-.09*f*f),0));
      });
      const w=detail(.00041,.00157);
      tube(ridge,[w*.12,w,w*.23],4,0,detail(.56,.92));
    }
  }

  if(spruce){
    const levels=[17,19,12,16][variant];
    const start=[.11,.255,.071,.192][variant];
    for(let i=0;i<levels;i++){
      const y=start+(.965-start)*(i+shape(0,.38))/levels;
      const count=Math.floor(shape(4.5,7.3)),angle=shape(0,tau);
      for(let j=0;j<count;j++){
        const a=angle+tau*(j+shape(-.21,.21))/count;
        const h=y+shape(-.018,.018);
        const lee=cos(tilt-a);
        // Uneven whorls, shorter on the scoured side. Saplings lift
        // their boughs, while old branches start higher and hang lower.
        const span=[1.06,.87,1.12,1+.28*lee][variant];
        const gap=(exposed&&lee<-.25&&shape()<.3)||(!young&&shape()<.04);
        const length=(.02+.211*(1-y)**.79)*shape(.73,1.14)*span*(gap?.33:1);
        const pitch=shape(-.32,-.035)+.53*y*y+(young?.235:exposed?-.043:0);
        const light=shape(.78,1)*(.78+.22*y);
        const snow=shape()<(exposed?.65+.22*lee:spire?.78:.9);
        bough(trunk(h),a,length,pitch,light,snow);
      }
    }
    // Short inter-whorl branches break the regular staircase at the top.
    for(let i=0;i<33;i++){
      const h=.483+i*.0149;
      const a=i*2.39996+shape(-.42,.42);
      bough(trunk(h),a,(.014+.14*(1-h))*shape(.61,1.12),
        shape(-.21,.24)+.34*h,.9,shape()<.47);
    }
    leader=sprout=null;
    // The thin leader is ringed with short upright new shoots.
    for(let i=0;i<21;i++){
      const a=i*2.4,h=.904+i*.00435;
      const p=trunk(h),tip=add(p,radial(a,(1-h)*shape(.24,.62),shape(.012,.036)));
      needles(p,tip,.0044,.94,4);
      if(i%3)mantle([p,tip],.01,.92,.004,.004,.001,.94,true);
    }
    // Short, partly snapped lower limbs in the shadow of the green whorls.
    for(let i=0;i<(young?3:spire?22:13);i++){
      const a=i*2.4,base=trunk(shape(.053,.285));
      const end=add(base,radial(a,shape(.033,.125),shape(-.054,-.014)));
      const path=[base,shift(mix(base,end,.69),up,-.012),end];
      tube(path,[.0029,.0015,.00027],close?5:3,0,.58);
      if(close)for(let k=0;k<4;k++){
        const p=at(path,.27+.17*k);
        point(p,add(p,radial(a+(k%2?1:-1)*.86,detail(.011,.026),detail(-.019,.008))),
          .00097,0,.68,WOOD);
      }
    }
  }else{
    const levels=(oak?[15,15,10,13]:[17,17,12,15])[variant];
    const start=(oak?[.17,.29,.12,.19]:[.16,.33,.13,.19])[variant];
    const angle=shape(0,tau);
    for(let i=0;i<levels;i++){
      const t=start+(.985-start)*(i+shape(-.24,.23))/levels;
      const a=angle+i*2.39996+shape(-.42,.42);
      const width=oak?.366:.295;
      const crown=oak?.77+.23*sin(Math.PI*(t-.1)):.59+.41*sin(Math.PI*(t-.08));
      const taper=1-(oak?.56:.7)*t**4;
      const reach=width*crown*taper*shape(.75,1.06)*
        (young?.73:spire?.81:exposed?.98+.11*cos(a-tilt):1);
      const rise=min(1.007-t*height,shape(.16,.33)*(.78+t*.38)*(young?1.17:exposed?.89:1));
      const r=min(radius(t)*.84,(.011-.006*t)*(oak?1.32:.91));
      hardwoodLimb(trunk(t),a,reach,rise,r,shape(.79,1),oak);
    }
    // On open ground a fork can compete with the main leader for light.
    // Secondary stems start inside the real trunk, never in mid air.
    if(!young&&!spire){
      const h=exposed?.205:.34;
      const start=trunk(h),dir=tilt+shape(2.1,3.8);
      const fork=[0,.17,.42,.64,.82,1].map(t=>add(start,radial(
        dir+.28*sin(5*t),(.18+.05*Number(exposed))*(1.38*t-.38*t*t),(.91-start[1])*t)));
      leader=sprout=null;
      const r=radius(h)*.73;
      tube(fork,[r,.81*r,.68*r,.48*r,.24*r,.06*r],close?11:5,kind,.91);
      if(!oak)mantle(fork,.19,.66,r*.77,r*.61,r*.45,.87);
      for(let j=0;j<5;j++){
        const f=.24+.142*j;
        const origin=at(fork,f),phi=dir+(j%2?1:-1)*shape(.5,1.63);
        hardwoodLimb(origin,phi,shape(.122,.221)*(1-.32*f),
          min(.997-origin[1],shape(.13,.236)),r*(1-.79*f)*.63,.88,oak);
      }
    }
  }
  return {pos,norm,uv,color,idx,bend};
}


// Orthographic depth rasterizer shared by the hemisphere bake and the
// painted horizon. Atlas texels on the physical tree are fully opaque.
function raster(idx,x,y,z,width,height,paint){
  const depth=new Float32Array(width*height).fill(-Infinity);
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const ux=x[b]-x[a],vx=x[c]-x[a],uy=y[b]-y[a],vy=y[c]-y[a];
    const det=ux*vy-uy*vx;
    if(abs(det)<1e-6)continue;
    const minX=max(3,Math.ceil(min(x[a],x[b],x[c]))),maxX=min(width-4,max(x[a],x[b],x[c]));
    const minY=max(3,Math.ceil(min(y[a],y[b],y[c]))),maxY=min(height-4,max(y[a],y[b],y[c]));
    for(let j=minY;j<=maxY;j++)for(let k=minX;k<=maxX;k++){
      const u=((k-x[a])*vy-(j-y[a])*vx)/det;
      const v=((j-y[a])*ux-(k-x[a])*uy)/det, w=1-u-v;
      if(u<0||v<0||w<0)continue;
      const h=w*z[a]+u*z[b]+v*z[c],p=j*width+k;
      if(h<=depth[p])continue;
      depth[p]=h;
      if(paint)paint(k,j,h,a,b,c,w,u,v);
    }
  }
  return depth;
}

// Both levels receive occlusion from the same high-detail crown. Look at
// the sky through the actual gaps between the boughs from several angles.
function bakeSkylight(master,near,mid){
  const resolution=768,scale=resolution*.70;
  const levels=[master,near,mid].map(({pos,idx,norm,color})=>{
    const f=()=>new Float32Array(pos.length/3);
    return {pos,idx,norm,color,x:f(),y:f(),z:f(),visible:f(),total:f()};
  });
  const dot=(p,i,n)=>p[i]*n[0]+p[i+1]*n[1]+p[i+2]*n[2];
  const rays=13;
  for(let i=0;i<rays;i++){
    const elevation=(i+.75)/rays;
    const d=radial(i*2.39996,sqrt(1-elevation*elevation),elevation);
    const right=unit(cross(d,up)),vertical=cross(right,d);
    let depth;
    for(const {pos,idx,norm,x,y,z,total,visible} of levels){
      for(let j=0;j<x.length;j++){
        x[j]=resolution*.5+scale*dot(pos,3*j,right);
        y[j]=resolution*.5+scale*(dot(pos,3*j,vertical)-.5*vertical[1]);
        z[j]=dot(pos,3*j,d);
      }
      if(!depth)depth=raster(idx,x,y,z,resolution,resolution);
      for(let j=0;j<x.length;j++){
        const w=.27+.73*max(0,dot(norm,3*j,d)/127);
        const p=floor(x[j])+resolution*floor(y[j]),h=z[j]+.0018;
        const shade=(depth[p]>h)+(depth[p+1]>h)+(depth[p+resolution]>h)+(depth[p+resolution+1]>h);
        visible[j]+=w*(1-.25*shade);
        total[j]+=w;
      }
    }
  }
  for(const {color,total,visible} of levels)for(let i=0;i<total.length;i++){
    const sky=visible[i]/total[i];
    color[i*3]=Math.round(color[i*3]*(.57+.43*sky));
  }
}


// Hemi-octahedral views. Along the outer rim there are sixteen horizontal
// directions. The inner eight and the pole cover hills and aerial cameras.
// Bake fine normal variation and occlusion into one coverage-weighted atlas.
// Runtime only needs to tint these views with the current sky and sunlight.
const resolution=TILE_SIZE*TILES;
const horizon=Buffer.alloc(resolution**2*4);
const dot=(p,i,n)=>p[i]*n[0]+p[i+1]*n[1]+p[i+2]*n[2];
const palette=ramps.flatMap(([low,high])=>Array.from({length:32},(_,i)=>
  low.map((x,j)=>((x+(high[j]-x)*i/31)/255)**2.2)));
const byte=x=>Math.round(255*clamp(x));
function projectTree({pos,uv,idx,color,norm},variant){
  const n=TILE_SIZE*2,scale=n/(2*HALF_SPAN);
  const x=new Float32Array(pos.length/3),y=new Float32Array(x.length),z=new Float32Array(x.length);
  const sample=new Float32Array(n*n*3);
  for(let row=0;row<GRID;row++)for(let col=0;col<GRID;col++){
    const u=col/(GRID-1),v=row/(GRID-1);
    const dx=u+v-1,dz=u-v;
    const d=unit([dx,1-abs(dx)-abs(dz),dz]);
    const right=dx||dz?unit(cross(up,d)):[1,0,0],vertical=cross(d,right);
    for(let i=0;i<x.length;i++){
      x[i]=(n-1)*.5+scale*dot(pos,3*i,right);
      y[i]=(n-1)*.5-scale*(dot(pos,3*i,vertical)-PIVOT*vertical[1]);
      z[i]=dot(pos,3*i,d)-PIVOT*d[1];
    }
    const depth=raster(idx,x,y,z,n,n,(k,j,h,a,b,c,w,u,v)=>{
      const tx=floor((w*uv[2*a]+u*uv[2*b]+v*uv[2*c])*W/65535);
      const ty=floor((w*uv[2*a+1]+u*uv[2*b+1]+v*uv[2*c+1])*H/65535);
      const ink=palette[pixels[ty*W+tx]];
      const ao=(w*color[3*a]+u*color[3*b]+v*color[3*c])/255;
      const i=3*(j*n+k);
      const ny=(w*norm[3*a+1]+u*norm[3*b+1]+v*norm[3*c+1])/127;
      // Keep the diffuse fill of snow in the baked view. Small branches
      // lose their lit upper face first when reduced to a few texels.
      const snow=color[3*a+1]===SNOW;
      const light=(snow?.22+.82*ao:ao)*(.94+.16*ny+.19*h);
      for(let m=0;m<3;m++)sample[i+m]=ink[m]*light;
    });
    const ox=((variant%2)*GRID+col)*TILE_SIZE,oy=(floor(variant/2)*GRID+row)*TILE_SIZE;
    for(let j=0;j<TILE_SIZE;j++)for(let k=0;k<TILE_SIZE;k++){
      const target=((oy+j)*resolution+ox+k)*4;
      let r=0,g=0,b=0,hit=0;
      for(let m=0;m<4;m++){
        const src=(2*j+(m>>1))*n+2*k+(m&1);
        if(depth[src]===-Infinity)continue;
        const p=src*3;
        r+=sample[p];g+=sample[p+1];b+=sample[p+2];
        hit++;
      }
      if(!hit)continue;
      horizon[target]=byte((r*.25)**(1/2.2));
      horizon[target+1]=byte((g*.25)**(1/2.2));
      horizon[target+2]=byte((b*.25)**(1/2.2));
      horizon[target+3]=byte(hit*.25);
    }
  }
}

function rgbaPng(image){
  const stride=resolution*4;
  const raw=Buffer.alloc((stride+1)*resolution);
  for(let y=0;y<resolution;y++)image.copy(raw,y*(stride+1)+1,y*stride,(y+1)*stride);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    pngChunk('IHDR',Buffer.concat([be32(resolution),be32(resolution),Buffer.from([8,6,0,0,0])])),
    pngChunk('IDAT',deflateSync(raw,{level:7})),pngChunk('IEND',Buffer.alloc(0))]);
}
function horizonMesh(){
  // Four pairs of vertices let the runtime trim transparent corners
  // on the mostly vertical skyline without drawing a full square.
  const pos=[],norm=[],uv=[],color=[],idx=[];
  for(let j=0;j<=3;j++)for(let i=0;i<2;i++){
    const a=pos.length/3;
    pos.push((2*i-1)*HALF_SPAN,PIVOT+(j*2/3-1)*HALF_SPAN,0);
    norm.push(0,0,127);
    uv.push(65535*i,65535-j*21845);
    color.push(255,255,255);
    if(i&&j)idx.push(a-3,a-2,a-1,a-2,a,a-1);
  }
  return {pos,norm,uv,color,idx};
}


// The middle meshes use a smaller copy of the bark tile set. Every 4x4
// block is in one palette ramp, so averaging the indices preserves hue.
function reducedBark(){
  const w=W/4,h=H/4,small=Buffer.alloc(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0;
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)sum+=pixels[(4*y+j)*W+4*x+i];
    small[y*w+x]=Math.round(sum/16);
  }
  return atlas(small,w,h);
}
const extensions=['KHR_mesh_quantization','EXT_meshopt_compression'];
function writePack(file,kind,level,models){
  const glb={
    extensionsUsed:extensions,extensionsRequired:extensions,
    asset:{version:'2.0',generator:'Mumariha winter forest'},
    buffers:[{byteLength:0},{byteLength:0,extensions:{EXT_meshopt_compression:{fallback:true}}}],
    bufferViews:[],accessors:[],images:[],textures:[{source:0}],
    materials:[{name:'Boreal',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1},
      alphaMode:'OPAQUE'}],
    meshes:[],nodes:[],scenes:[{nodes:[]}],scene:0
  };
  const chunks=[];
  function append(data){
    const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
    const buffer=glb.buffers[0],pad=Buffer.alloc((4-bytes.length%4)%4);
    chunks.push(bytes,pad);
    const byteOffset=buffer.byteLength;
    buffer.byteLength+=bytes.length+pad.length;
    return {buffer:0,byteOffset,byteLength:bytes.length};
  }
  function imageView(data){
    return glb.bufferViews.push(append(data))-1;
  }
  function attribute(data,componentType,type,size,extra={}){
    // The GLB contains the compressed streams only. Buffer 1 describes the
    // decoded layout required by EXT_meshopt_compression, with no second copy.
    const index=type==='SCALAR',mode=index?'TRIANGLES':'ATTRIBUTES';
    const byteStride=size*data.BYTES_PER_ELEMENT,count=data.length/size;
    const raw=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
    const stream=MeshoptEncoder.encodeGltfBuffer(raw,count,byteStride,mode);
    const packed={...append(stream),count,byteStride,mode,filter:'NONE'};
    const decoded=glb.buffers[1];
    const view={buffer:1,byteOffset:decoded.byteLength,byteLength:raw.length,
      target:index?34963:34962,extensions:{EXT_meshopt_compression:packed}};
    if(!index)view.byteStride=byteStride;
    decoded.byteLength+=Math.ceil(raw.length/4)*4;
    const bufferView=glb.bufferViews.push(view)-1;
    return glb.accessors.push({bufferView,componentType,type,count,...extra})-1;
  }
  function addMesh(name,{pos,norm,uv,color,idx,bend},material){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    const rgba=new Uint8Array(pos.length/3*4);
    // Normals are already signed bytes. Pad their stride to a whole word
    // as required for glTF vertex attributes and WebGL buffer binding.
    const normals=new Int8Array(rgba.length);
    for(let i=0;i<pos.length;i+=3){
      for(let k=0;k<3;k++){
        lo[k]=min(lo[k],pos[i+k]);
        hi[k]=max(hi[k],pos[i+k]);
        rgba[i/3*4+k]=color[i+k];
        normals[i/3*4+k]=norm[i+k];
      }
      rgba[i/3*4+3]=255;
    }
    const attributes={
      POSITION:attribute(new Float32Array(pos),5126,'VEC3',3,{min:lo,max:hi}),
      NORMAL:attribute(normals,5120,'VEC3',4,{normalized:true}),
      TEXCOORD_0:attribute(new Uint16Array(uv),5123,'VEC2',2,{normalized:true}),
      COLOR_0:attribute(rgba,5121,'VEC4',4,{normalized:true})
    };
    if(bend)attributes._BEND=attribute(new Uint8Array(bend),5121,'VEC4',4,{normalized:true});
    const indices=pos.length/3<65535?attribute(new Uint16Array(idx),5123,'SCALAR',1):attribute(new Uint32Array(idx),5125,'SCALAR',1);
    const mesh=glb.meshes.push({name,primitives:[{attributes,indices,material}]})-1;
    glb.scenes[0].nodes.push(glb.nodes.push({mesh,name})-1);
  }
  for(const [variant,mesh] of models.entries())addMesh('boreal'+kind+'_'+variant+'_'+level,mesh,0);
  const base=level==='mid';
  glb.images.push({mimeType:'image/png',bufferView:imageView(base?reducedBark():atlas(pixels,W,H))});
  if(base){
    addMesh('boreal'+kind+'_far',horizonMesh(),1);
    glb.materials.push({...glb.materials[0],name:'Horizon',alphaMode:'MASK',alphaCutoff:.22,doubleSided:true,
      pbrMetallicRoughness:{...glb.materials[0].pbrMetallicRoughness,
        baseColorTexture:{index:1}}});
    glb.textures.push({source:1});
    glb.images.push({mimeType:'image/png',bufferView:imageView(rgbaPng(horizon))});
  }
  const json=Buffer.from(JSON.stringify(glb));
  const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const le32=v=>{const b=Buffer.alloc(4);b.writeUInt32LE(v);return b;};
  const bytes=glb.buffers[0].byteLength;
  const asset=Buffer.concat([
    le32(0x46546c67),le32(2),le32(28+padded.length+bytes),
    le32(padded.length),le32(0x4e4f534a),padded,le32(bytes),le32(0x004e4942),...chunks
  ]);
  writeFileSync('assets/models/'+file,asset);
  console.log(file,'written, '+(asset.length/1048576).toFixed(1)+' MiB.');
}

function buildSpecies(kind,file){
  horizon.fill(0);
  const near=[],mid=[];
  for(let variant=0;variant<PROFILES;variant++){
    const master=growTree(kind,variant,'bake');
    near.push(growTree(kind,variant,'near'));
    mid.push(growTree(kind,variant,'mid'));
    bakeSkylight(master,near[variant],mid[variant]);
    projectTree(master,variant);
    console.log(file,variant+1,'triangles in near/mid:',near[variant].idx.length/3,mid[variant].idx.length/3);
  }
  writePack(file,kind,'mid',mid);
  writePack(file.replace('.glb','-detail.glb'),kind,'near',near);
}

const files=['boreal-winter.glb','boreal-birch.glb'];
for(const [kind,file] of files.entries()){
  if(!process.argv[2]||process.argv[2]===file)buildSpecies(kind,file);
}
