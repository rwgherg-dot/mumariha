import * as T from 'three';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';
import { addHolidayTree, createLodgeTrader } from './45-holiday-market.js?v=rental2';
import { lodgeOrigin, lodgePoint, lodgePlan, lodgeBounds, lodgeGap, worldPoint } from './63-lodge-layout.js?v=rental2';

// All static surfaces are merged by material. This gives the building actual
// openings, joinery, rafters and roof snow without one draw call per board.
const M = T.MathUtils;
const UP=new T.Vector3(0,1,0);
const url=new URL('../assets/graphics/lodge/',import.meta.url);
const loader=new T.TextureLoader();
function texture(name,color=false){
  const t=loader.load(new URL(name,url).href,undefined,undefined,e=>console.warn('Lodge texture',name,e));
  t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
  return t;
}
function materials(){
  const standard=(color,roughness=.86,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  // Start with sensible colours even while the scanned textures load.
  const scans=[];
  function scan(id,color,size,scale,metal=false,vertical=false){
    const map=texture(id+'-color.webp',true);
    const normal=texture(id+'-normal.webp');
    const rough=texture(id+(metal?'-rough-metal':'-rough')+'.webp');
    const mat=standard(color,1,metal?1:0,{map,normalMap:normal,roughnessMap:rough,
      ...(metal?{metalnessMap:rough}:{}),normalScale:new T.Vector2(scale,scale)});
    mat.userData.tile=size;mat.userData.vertical=vertical;scans.push({mat,normal,maps:[map,normal,rough]});
    return mat;
  }
  const siding=scan('siding',0xffffff,2.4,.42,false,true);
  const wood=scan('timber',0xffffff,1.15,.42);
  wood.userData.grain=true;
  const stone=scan('stone',0xd3dbdf,1.9,.68);
  const roofing=scan('roof',0x70818a,2.7,.58,true);
  const snow=standard(0xedf2f5,.99), packedSnow=standard(0xdbe4e9,.99);
  const dark=standard(0x26373d,.78,.08), iron=standard(0x293138,.55,.42), bronze=standard(0x936a3e,.52,.45);
  const cream=standard(0xcbbba1,.86), inside=standard(0x796451,.89), shelf=standard(0x705543,.8);
  const glass=standard(0xeeb26e,.6,.05,{emissive:0xffae56,emissiveIntensity:.3});
  const cafeGlass=standard(0xd4a16d,.55,.08,{emissive:0xffb565,emissiveIntensity:.15});
  const shade=standard(0x39464a,.78), bulb=standard(0xffe6ad,.37,.03,{emissive:0xffcd74,emissiveIntensity:2});
  const lens=new T.MeshBasicMaterial({color:0xffdf9a,toneMapped:false});
  const mark=standard(0xe5d3ab,.99,.0,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const trimMark=standard(0x59707a,.96);
  const gift=[standard(0x9d2936),standard(0x315e4f),standard(0x355d7a),standard(0xd7ae69)];
  const tape=standard(0xddb66c,.7,.04);
  const prop=[standard(0x31474e),standard(0x87523b),standard(0xc9bb9a),standard(0x596c51),standard(0x745464)];
  return {siding,wood,stone,roofing,snow,packedSnow,dark,iron,bronze,cream,inside,shelf,glass,cafeGlass,shade,bulb,lens,mark,trimMark,gift,tape,prop,scans};
}

// A UV metre scale rather than stretching one scan across a whole building.
function boxUV(g,w,h,d,mat) {
  const size=mat.userData.tile;
  if(!size)return g;
  const uv=g.attributes.uv,nor=g.attributes.normal;
  const vertical=mat.userData.vertical,grain=mat.userData.grain;
  for(let i=0;i<uv.count;i++){
    const nx=Math.abs(nor.getX(i)),ny=Math.abs(nor.getY(i));
    let a=nx>.5?d:w,b=ny>.5?d:h;
    let u=uv.getX(i)*a/size,v=uv.getY(i)*b/size;
    // The source planks run horizontally. Rotate their UVs on wall faces
    // to make the actual board grain/splits vertical, including the normal map.
    if(vertical&&ny<.5){[u,v]=[v,-u];}
    else if(grain&&a>b){[u,v]=[v,-u];}
    uv.setXY(i,u,v);
  }
  return g;
}
function rawGeometry(positions,uvs,indices){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function createShoreLodge(scene,surfaceHeight,terrainHeight,collisions,roadGap) {
  const m=materials(),root=new T.Group();
  root.name='Рыболовная база — деревянный павильон';
  root.position.set(lodgeOrigin.x,0,lodgeOrigin.z);scene.add(root);
  const batches=new Map(),haloPositions=[],haloColors=[],lightFixtures=[];
  const transform=new T.Matrix4(),rotation=new T.Euler(0,0,0,'YXZ');
  const q=new T.Quaternion(),position=new T.Vector3(),one=new T.Vector3(1,1,1);
  const ground=(x,z)=>surfaceHeight(...lodgePoint(x,z))+.035;
  const contact=(x,z)=>terrainHeight(...lodgePoint(x,z))+.063;
  const solid=(x,z,w,d,yaw=0)=>collisions.add(...lodgePoint(x,z),w/2,d/2,yaw);
  const cornerHeight=(x,z,w,d,yaw=0)=>{
    const c=Math.cos(yaw),s=Math.sin(yaw),values=[ground(x,z)];
    for(const a of [-1,1])for(const b of [-1,1])
      values.push(ground(x+c*a*w/2+s*b*d/2,z-s*a*w/2+c*b*d/2));
    return {min:Math.min(...values),max:Math.max(...values)};
  };
  function add(mat,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    rotation.set(rx,ry,rz,'YXZ');q.setFromEuler(rotation);position.set(x,y,z);
    transform.compose(position,q,one);g.applyMatrix4(transform);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);return g;
  }
  function box(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(w<=0||h<=0||d<=0)return;
    return add(mat,boxUV(new T.BoxGeometry(w,h,d),w,h,d,mat),x,y,z,rx,ry,rz);
  }
  function cylinder(mat,x,y,z,r,h,top=r,segments=12,rx=0,ry=0,rz=0){
    return add(mat,new T.CylinderGeometry(top,r,h,segments),x,y,z,rx,ry,rz);
  }
  function sphere(mat,x,y,z,w,h,d,segments=12){
    const g=new T.SphereGeometry(1,segments,8);g.scale(w,h,d);return add(mat,g,x,y,z);
  }
  function tube(mat,a,b,r=.028,segments=8){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r,r,v.length(),segments);
    q.setFromUnitVectors(UP,v.normalize());
    const mid=new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5);
    g.applyMatrix4(transform.compose(mid,q,one));
    if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(g);
  }
  function timberBeam(a,b,w=.18,d=w){
    // Rectangular braces with the grain along their long axis.
    const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
    const n=delta.length(),geo=boxUV(new T.BoxGeometry(w,n,d),w,n,d,m.wood);
    q.setFromUnitVectors(UP,delta.normalize());
    geo.applyMatrix4(transform.compose(new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5),q,one));
    if(!batches.has(m.wood))batches.set(m.wood,[]);batches.get(m.wood).push(geo);
  }
  function glow(x,y,z,r=.047,color=0xffd998){
    sphere(m.bulb,x,y,z,r,r*1.14,r,8);
    haloPositions.push(x,y,z);new T.Color(color).toArray(haloColors,haloColors.length);
  }
  function lamp(x,y,z,intensity,reach,color=0xffc98d) {
    const light=new T.PointLight(color,intensity,reach,2);
    light.position.set(x,y,z);light.castShadow=false;root.add(light);
    lightFixtures.push({light,intensity});
    return light;
  }

  // Wiring follows the timber structure. Every bulb is batched, with a
  // smooth sag between anchors, and no separate real light for each bulb.
  function festoon(a,b,sag=.16,spacing=.42) {
    const A=new T.Vector3(...a),B=new T.Vector3(...b),n=Math.max(2,Math.ceil(A.distanceTo(B)/spacing));
    let last=A;
    for(let i=1;i<=n;i++){
      const t=i/n,P=A.clone().lerp(B,t);P.y-=4*sag*t*(1-t);
      tube(m.iron,last.toArray(),P.toArray(),.011,6);
      if(i<n){
        cylinder(m.iron,P.x,P.y-.025,P.z,.025,.060,.020,8);
        glow(P.x,P.y-.082,P.z,.047,i%4===0?0xffbe6b:0xffe5b3);
      }
      last=P;
    }
  }

  function snowMound(x,z,r=.45,h=.19,seed=0){
    // Each small bank sits on the existing terrain, rather than a flat white
    // disk. Uneven low-poly silhouette, smooth shading on rounded surfaces.
    const y=ground(x,z)-.028,geo=new T.SphereGeometry(1,12,8),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
      const noise=1+.07*Math.sin(px*7.7+pz*13.9+seed);
      p.setXYZ(i,px*r*noise,py*h*(1+.09*Math.sin(seed+pz*4.4)),pz*r*noise);
    }
    geo.computeVertexNormals();add(m.snow,geo,x,y,z);
  }

  // Snow caps are gently uneven solid layers over the actual roof profile.
  // Their closed eave edge gives a convincing thickness, even without
  // ambient occlusion or expensive displacement maps on a phone.
  function roofSnow(x,z,eave,rise,w,d,side,yaw=0,shed=false,seed=0) {
    const n=16,rows=12,c=Math.cos(yaw),s=Math.sin(yaw);
    const run=shed?w:w/2,margin=.11;
    const pos=[],uv=[],faces=[];
    const roofY=u=>shed?eave+rise*(.5-u/w):eave+rise*(1-Math.abs(u)/(w/2));
    const world=(u,v,Y)=>[x+c*u+s*v,Y,z-s*u+c*v];
    const point=(i,j,top)=>{
      const t=i/n,f=j/rows;
      const edge=.05*Math.sin(f*19+seed)+.035*Math.cos(f*43-seed);
      const u=shed?(-w/2+margin+t*(w-2*margin)):side*(.018+t*(run-margin-edge));
      const v=-d/2+.065+f*(d-.13)+.03*Math.sin(t*16+seed)*Math.sin(f*Math.PI);
      const thickness=.105+.082*(.5+.5*Math.sin(t*12+f*10+seed))+.028*Math.sin(f*35+t*6);
      const y=roofY(u)+.092+(top?thickness:.015);
      return world(u,v,y);
    };
    for(let layer=0;layer<2;layer++)for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
      pos.push(...point(i,j,layer===0));uv.push(i/n,j/rows);
    }
    const stride=n+1,count=stride*(rows+1);
    // Face orientation changes for the negative half of the pitched roof.
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const a=j*stride+i,b=a+1,cc=a+stride,dd=cc+1;
      if(shed||side>0)faces.push(a,cc,b,b,cc,dd);
      else faces.push(a,b,cc,b,dd,cc);
    }
    const rim=[];
    for(let i=0;i<=n;i++)rim.push(i);
    for(let j=1;j<=rows;j++)rim.push(j*stride+n);
    for(let i=n-1;i>=0;i--)rim.push(rows*stride+i);
    for(let j=rows-1;j>=1;j--)rim.push(j*stride);
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length];
      if(shed||side>0)faces.push(a,b,a+count,b,b+count,a+count);
      else faces.push(b,a,a+count,b,a+count,b+count);
    }
    add(m.snow,rawGeometry(pos,uv,faces));
  }
  function gableFace(cx,z,eave,w,rise,material,front) {
    const p=[cx-w/2,eave,z,cx+w/2,eave,z,cx,eave+rise,z];
    const uv=[0,0,0,-w/material.userData.tile,rise/material.userData.tile,-w/(material.userData.tile*2)];
    add(material,rawGeometry(p,uv,front?[0,1,2]:[2,1,0]));
  }

  function pitchedRoof(cx,cz,w,d,eave,rise,chimneyXs=[],frontDecor=true) {
    const overW=w+.84,overD=d+.9,run=overW/2,actualRise=rise*overW/w;
    const actualEave=eave+rise-actualRise;
    const angle=Math.atan2(actualRise,run),length=Math.hypot(run,actualRise);
    for(const side of [-1,1]){
      const midX=cx+side*run/2,midY=actualEave+actualRise/2;
      box(m.roofing,midX,midY,cz,length,.145,overD,0,0,-side*angle);
      // Three-sided timber fascia; real folded-metal drip edge underneath.
      for(const end of [-1,1]){
        box(m.wood,midX,midY-.13,cz+end*(overD/2-.025),length,.245,.15,0,0,-side*angle);
        box(m.iron,midX,midY+.042,cz+end*overD/2,length,.06,.045,0,0,-side*angle);
      }
      box(m.wood,cx+side*(run-.022),actualEave-.105,cz,.17,.28,overD);
      box(m.iron,cx+side*(run+.055),actualEave-.015,cz,.075,.11,overD);
      roofSnow(cx,cz,actualEave,actualRise,overW,overD,side,0,false,cx+side*3.71);
      // Visible short rafter tails, regularly spaced below the overhang.
      for(let v=-d/2+.15;v<=d/2;v+=.62){
        box(m.wood,cx+side*(w/2+.085),actualEave-.22,cz+v,.53,.15,.13,0,0,-side*angle);
      }
    }
    box(m.iron,cx,eave+rise+.08,cz,.155,.095,overD+.03);
    // Snow rounding closes the ridge; never an exposed floating white slab.
    box(m.snow,cx,eave+rise+.19,cz,.24,.14,overD-.15);
    gableFace(cx,cz+d/2+.005,eave,w,rise,m.siding,true);
    gableFace(cx,cz-d/2-.005,eave,w,rise,m.siding,false);
    for(const end of [-1,1]){
      const z=cz+end*(d/2+.072);
      timberBeam([cx-w/2,eave,z],[cx,eave+rise-.09,z],.18);
      timberBeam([cx,eave+rise-.09,z],[cx+w/2,eave,z],.18);
      box(m.wood,cx,eave+.025,z,w+.08,.225,.13);
      box(m.wood,cx,eave+rise*.47,z,.22,rise*.89,.125);
      for(const side of [-1,1]){
        timberBeam([cx+side*w*.24,eave+.115,z],[cx,eave+rise*.77,z],.135,.12);
      }
    }
    if(frontDecor){
      const f=cz+overD/2+.01;
      festoon([cx-run+.14,actualEave-.16,f],[cx,eave+rise-.17,f],.10,.42);
      festoon([cx,eave+rise-.17,f],[cx+run-.14,actualEave-.16,f],.10,.42);
    }
    for(const chX of chimneyXs){
      const x=cx+chX,z=cz-d*.22,base=eave+rise*(1-Math.abs(chX)/(w/2));
      box(m.stone,x,base+.43,z,.59,1.22,.67);
      box(m.iron,x,base+.93,z,.76,.10,.80);
      box(m.iron,x,base+1.045,z,.68,.14,.72);
      box(m.snow,x,base+1.14,z,.79,.095,.85);
      box(m.iron,x,base+.033,z,.84,.105,.87);
    }
  }

  // Sign atlas is new artwork for the game, not a crop from the reference.
  function makeSigns(){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1792;
    const ctx=canvas.getContext('2d');
    const names=['ПРИЁМ РЫБЫ','РЫБОЛОВНЫЕ СНАСТИ','КАРТЫ КЛЁВА','ПРОКАТ СНЕГОХОДОВ','СТОЯНКА','В ДЕРЕВНЮ','НА ЛЁД'];
    function glyph(i,x,y){
      ctx.save();ctx.translate(x,y);ctx.strokeStyle='#efcf8e';ctx.fillStyle='#efcf8e';ctx.lineWidth=7;ctx.lineJoin='round';ctx.lineCap='round';
      ctx.beginPath();
      if(i===0){
        ctx.moveTo(-44,0);ctx.quadraticCurveTo(-8,-33,34,-8);ctx.lineTo(53,-26);
        ctx.lineTo(53,26);ctx.lineTo(34,8);ctx.quadraticCurveTo(-8,33,-44,0);ctx.stroke();
        ctx.beginPath();ctx.arc(-24,-3,3.8,0,Math.PI*2);ctx.fill();
      }else if(i===1){
        ctx.moveTo(-29,-22);ctx.quadraticCurveTo(14,-40,32,-3);ctx.lineTo(27,13);
        ctx.quadraticCurveTo(24,30,6,30);ctx.quadraticCurveTo(-9,30,-12,16);ctx.moveTo(-12,16);ctx.lineTo(-2,18);
        ctx.stroke();ctx.beginPath();ctx.arc(32,-10,8,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(-44,26);ctx.lineTo(-26,5);ctx.stroke();
      }else if(i===2){
        ctx.moveTo(-46,-22);ctx.lineTo(-15,-32);ctx.lineTo(15,-19);ctx.lineTo(46,-29);ctx.lineTo(46,27);
        ctx.lineTo(15,35);ctx.lineTo(-15,23);ctx.lineTo(-46,31);ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.moveTo(-15,-32);ctx.lineTo(-15,23);ctx.moveTo(15,-19);ctx.lineTo(15,35);ctx.stroke();
        ctx.beginPath();ctx.arc(24,0,9,0,Math.PI*2);ctx.stroke();
      }else if(i>=5){
        const d=i===5?-1:1;
        ctx.moveTo(-d*42,0);ctx.lineTo(d*40,0);
        ctx.moveTo(d*8,-29);ctx.lineTo(d*40,0);ctx.lineTo(d*8,29);ctx.stroke();
      }else{
        ctx.moveTo(-40,20);ctx.lineTo(38,20);ctx.quadraticCurveTo(53,15,53,5);
        ctx.moveTo(-34,1);ctx.lineTo(-9,-12);ctx.lineTo(10,-12);ctx.lineTo(25,1);ctx.lineTo(39,1);
        ctx.moveTo(-6,-12);ctx.lineTo(9,-31);ctx.lineTo(23,-31);ctx.moveTo(12,-31);ctx.lineTo(29,-34);
        ctx.moveTo(-14,1);ctx.lineTo(-28,18);ctx.stroke();
      }
      ctx.restore();
    }
    for(let i=0;i<7;i++){
      const y=i*256;
      const g=ctx.createLinearGradient(0,y,0,y+256);g.addColorStop(0,'#263b40');g.addColorStop(1,'#172a30');ctx.fillStyle=g;ctx.fillRect(0,y,1024,256);
      ctx.strokeStyle='#b89a67';ctx.lineWidth=3;ctx.strokeRect(17,y+17,990,222);
      ctx.strokeStyle='#5e7779';ctx.lineWidth=1;ctx.strokeRect(26,y+26,972,204);
      for(const x of [36,988])for(const dy of [36,220]){
        ctx.fillStyle='#b8a382';ctx.beginPath();ctx.arc(x,y+dy,4.2,0,Math.PI*2);ctx.fill();
      }
      glyph(i,125,y+128);
      ctx.fillStyle='#f6ead1';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 '+(i===1||i===3?54:69)+'px Arial, sans-serif';
      ctx.fillText(names[i],591,y+128,770);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mat=new T.MeshStandardMaterial({map,roughness:.72,emissive:0xffd296,emissiveMap:map,emissiveIntensity:.6});
    return {mat,map};
  }
  const signs=makeSigns();
  function sign(id,x,y,z,w,h,yaw=0){
    box(m.wood,x,y,z,w+.20,h+.17,.115,0,yaw);
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const U=.008+.984*uv.getX(i),v=1-(id*256+5+(1-uv.getY(i))*246)/1792;
      uv.setXY(i,U,v);
    }
    add(signs.mat,g.toNonIndexed(),x+Math.sin(yaw)*.064,y,z+Math.cos(yaw)*.064,0,yaw);
  }

  function foundation(cx,cz,w,d,floor){
    const {min}=cornerHeight(cx,cz,w,d);
    const bottom=min-.26,top=floor+.015;
    box(m.stone,cx,(top+bottom)/2,cz,w+.11,top-bottom,d+.10);
    box(m.wood,cx,floor+.045,cz,w+.18,.115,d+.16);
  }
  function wall(cx,cz,w,d,floor,h,sides=[1,-1]){
    for(const side of sides){
      box(m.siding,cx+side*w/2,floor+h/2,cz,.16,h,d);
      for(const off of [-d/2+.10,d/2-.10])
        box(m.wood,cx+side*(w/2+.025),floor+h/2,cz+off,.22,h,.22);
      box(m.wood,cx+side*(w/2+.024),floor+.21,cz,.20,.16,d+.05);
      box(m.wood,cx+side*(w/2+.024),floor+h-.14,cz,.19,.19,d+.08);
    }
  }
  function window(cx,y,cz,w,h,yaw=0,cafe=false) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at=(u,v)=>[cx+c*u+s*v,cz-s*u+c*v];
    const part=(material,u,Y,v,W,H,D)=>{
      const [x,z]=at(u,v);box(material,x,Y,z,W,H,D,0,yaw);
    };
    // Golden panes have framed recesses, sills and reflected trim.
    part(m.dark,0,y,.006,w+.17,h+.17,.11);
    part(cafe?m.cafeGlass:m.glass,0,y,.071,w-.13,h-.14,.035);
    for(const side of [-1,1]){
      part(m.wood,side*(w/2-.025),y,.096,.105,h+.09,.07);
      part(m.wood,0,y+side*(h/2-.025),.096,w+.06,.106,.08);
    }
    part(m.wood,0,y,.101,.063,h-.1,.059);
    part(m.wood,0,y+.045,.101,w-.08,.058,.059);
    part(m.wood,0,y-h/2-.075,.147,w+.19,.10,.25);
    part(m.snow,0,y-h/2-.005,.17,w+.16,.035,.23);
    // A soft unreadable interior silhouette keeps the glass from looking like
    // a flat neon rectangle, without another expensive transparent render.
    for(const side of [-1,1]){
      part(m.inside,side*w*.33,y+h*.32,.094,w*.14,h*.22,.009);
    }
  }

  const main=lodgePlan.main,annex=lodgePlan.cafe;
  const front=main.z+main.d/2,back=main.z-main.d/2;
  const xMin=main.x-main.w/2,xMax=main.x+main.w/2;
  const floor=Math.max(cornerHeight(main.x,main.z,main.w,main.d).max,
    cornerHeight(annex.x,annex.z,annex.w,annex.d).max)+.09;
  const h=3.62,eave=floor+h,rise=2.76;
  foundation(main.x,main.z,main.w,main.d,floor);
  foundation(annex.x,annex.z,annex.w,annex.d,floor);
  solid(main.x,main.z,main.w+.22,main.d+.20);
  solid(annex.x,annex.z,annex.w+.22,annex.d+.20);

  // The actual counter fronts are openings. There is no large invisible
  // outer model obstructing the existing trader interaction anchor.
  wall(main.x,main.z,main.w,main.d,floor,h,[1]);
  box(m.siding,main.x,floor+h/2,back,main.w,h,.17);
  box(m.inside,main.x,floor+h/2,back+.20,main.w-.25,h-.08,.11);
  box(m.inside,main.x,floor+.08,main.z,main.w-.19,.095,main.d-.15);
  box(m.inside,main.x,eave-.15,main.z,main.w-.10,.14,main.d-.08);
  const centers=[main.x-5.50,main.x,main.x+5.50],opening=4.16;
  const limits=[xMin,...centers.flatMap(x=>[x-opening/2,x+opening/2]),xMax];
  for(let k=0;k<limits.length-1;k++){
    const a=limits[k],b=limits[k+1];
    if(k%2===0)box(m.siding,(a+b)/2,floor+h/2,front,b-a,h,.18);
  }
  box(m.siding,main.x,floor+.51,front,main.w,1.02,.18);
  box(m.siding,main.x,floor+3.26,front,main.w,.72,.19);
  box(m.wood,main.x,eave-.10,front+.10,main.w+.13,.245,.21);
  box(m.wood,main.x,floor+.17,front+.10,main.w+.12,.13,.19);
  for(const x of [xMin+.08,...centers.flatMap(c=>[c-opening/2-.055,c+opening/2+.055]),xMax-.10]){
    box(m.stone,x,floor+.16,front+.16,.41,.42,.41);
    box(m.wood,x,floor+1.96,front+.16,.27,3.22,.29);
    box(m.iron,x,floor+.40,front+.16,.29,.12,.32);
    for(const y of [floor+.53,floor+3.17]){
      cylinder(m.bronze,x,y,front+.324,.030,.018,.030,8,Math.PI/2);
    }
  }

  function counter(cx,i,kind){
    const z=front,sy=floor;
    // Deep opening, solid counter with framed panels and a lip of dark end-grain.
    box(m.wood,cx,sy+1.00,z+.105,opening-.08,.14,.68);
    box(m.wood,cx,sy+.84,z+.32,opening-.12,.105,.22);
    for(const side of [-1,1]){
      box(m.wood,cx+side*(opening/2-.14),sy+.53,z+.17,.19,.77,.30);
      box(m.wood,cx+side*(opening/2-.045),sy+1.95,z+.083,.095,1.72,.17);
    }
    for(let k=-1;k<=1;k++){
      const x=cx+k*1.26;
      box(m.wood,x,sy+.47,z+.115,1.22,.67,.10);
      box(m.siding,x,sy+.47,z+.178,1.08,.46,.046);
      box(m.wood,x,sy+.29,z+.205,1.12,.061,.047);
    }
    box(m.wood,cx,sy+2.94,z+.112,opening+.06,.16,.22);
    // Small fascia with exactly the appropriate service name and new icon.
    sign(i,cx,sy+3.25,z+.137,opening-.13,.56);
    // The side returns separate the visible bays and hide the edges of the NPC.
    for(const side of [-1,1])
      box(m.inside,cx+side*(opening/2+.10),sy+1.55,z-1.65,.105,3.10,3.1);

    // Recessed shelves: each trade has its own objects, not generic clutter.
    const shelfZ=z-2.18;
    box(m.wood,cx,sy+1.53,shelfZ,3.42,2.50,.27);
    box(m.inside,cx,sy+1.55,shelfZ+.18,3.19,2.28,.08);
    for(const side of [-1,1])box(m.wood,cx+side*1.66,sy+1.52,shelfZ+.31,.12,2.48,.46);
    for(const Y of [.43,1.04,1.66,2.27,2.73])
      box(m.wood,cx,sy+Y,shelfZ+.24,3.35,.10,.48);
    for(let row=0;row<3;row++){
      const step=i===0?.73:i===1?.49:.65;
      const n=i===1?6:4;
      for(let j=0;j<n;j++){
        const sx=cx+(j-(n-1)/2)*step,yy=sy+.50+row*.615,zz=shelfZ+.31;
        if(i===2){
          box(m.cream,sx,yy+.075,zz,.48,.15,.28,0,.02*(j%3-1));
          box(m.prop[(j+row+2)%m.prop.length],sx,yy+.157,zz,.49,.034,.29);
          box(m.cream,sx,yy+.193,zz,.42,.035,.24);
        }else if(i===1){
          const tall=.14+.095*((j+row)%3);
          box(m.prop[(j+row)%m.prop.length],sx,yy+tall/2,zz,.27,tall,.27);
          box(m.cream,sx,yy+tall*.55,zz+.14,.19,.08,.008);
        }else{
          const tall=.23+.036*(j%2);
          box(m.shelf,sx,yy+tall/2,zz,.52,tall,.34);
          for(const side of [-1,1])box(m.wood,sx+side*.20,yy+tall/2,zz+.184,.055,tall,.045);
          box(m.cream,sx,yy+tall*.65,zz+.18,.20,.065,.012);
        }
      }
    }
    // A real hanging industrial shade and a warm pool of light at each stall.
    tube(m.iron,[cx,sy+3.1,z-.47],[cx,sy+2.62,z-.47],.021);
    cylinder(m.shade,cx,sy+2.52,z-.47,.21,.18,.092,18);
    cylinder(m.bulb,cx,sy+2.423,z-.47,.111,.044,.111,14);
    glow(cx,sy+2.385,z-.47,.045);
    lamp(cx,sy+2.39,z-.16,36,6.6);
    // The counter props sit to one side so the seller's face and hands stay clear.
    const a=cx+(i===1?1.32:-1.31);
    if(i===0){
      box(m.iron,a,sy+1.096,z+.08,.41,.077,.32);
      box(m.dark,a,sy+1.17,z-.05,.32,.16,.16,0,0,.10);
      box(m.glass,a,sy+1.20,z+.045,.22,.07,.012);
    }else if(i===1){
      box(m.iron,a,sy+1.11,z+.06,.36,.105,.28);
      box(m.dark,a,sy+1.25,z-.007,.27,.25,.07,-.20);
      box(m.trimMark,a,sy+1.25,z+.035,.237,.19,.012,-.20);
    }else{
      for(let n=0;n<3;n++)box(m.cream,a+.02*n,sy+1.085+n*.025,z+.075,.43,.021,.28,0,n*.08);
      box(m.prop[3],a+.44,sy+1.14,z+.10,.12,.19,.12);
    }
    const [wx,wz]=lodgePoint(cx,z-.87);
    createLodgeTrader(scene,wx,sy+.036,wz,kind);
  }
  // Existing named seller groups are attached directly to the scene and
  // keep their original shop/probability/economy logic.
  counter(centers[0],0,'fish');counter(centers[1],1,'tackle');counter(centers[2],2,'map');
  for(const cz of [main.z-1.45,main.z+1.45])
    window(xMax+.105,floor+1.75,cz,1.57,1.35,Math.PI/2,false);
  pitchedRoof(main.x,main.z,main.w,main.d,eave,rise,[-5.65,5.75],true);

  // Future cafe wing: part of the same building, finished exterior only.
  // Its door is closed and no fake shop interaction is installed.
  const cafeFront=annex.z+annex.d/2,cafeBack=annex.z-annex.d/2;
  const cafeH=3.17,cafeEave=floor+cafeH,cafeRise=1.48;
  wall(annex.x,annex.z,annex.w,annex.d,floor,cafeH);
  box(m.siding,annex.x,floor+cafeH/2,cafeBack,annex.w,cafeH,.18);
  box(m.siding,annex.x,floor+cafeH/2,cafeFront,annex.w,cafeH,.18);
  box(m.wood,annex.x,floor+.18,cafeFront+.11,annex.w,.14,.16);
  box(m.wood,annex.x,cafeEave-.10,cafeFront+.11,annex.w+.06,.19,.20);
  for(const side of [-1,1]){
    box(m.wood,annex.x+side*(annex.w/2-.045),floor+cafeH/2,cafeFront+.09,.21,cafeH,.25);
    window(annex.x+side*2.7,floor+1.57,cafeFront+.112,1.89,1.47,0,true);
  }
  const doorX=annex.x;
  box(m.dark,doorX,floor+1.14,cafeFront+.115,1.52,2.30,.14);
  box(m.wood,doorX,floor+1.11,cafeFront+.19,1.16,2.17,.085);
  box(m.cafeGlass,doorX,floor+1.58,cafeFront+.24,.80,.78,.025);
  box(m.wood,doorX,floor+1.58,cafeFront+.265,.055,.78,.028);
  box(m.wood,doorX,floor+1.58,cafeFront+.265,.8,.060,.028);
  box(m.iron,doorX+.43,floor+1.05,cafeFront+.272,.057,.16,.037);
  box(m.bronze,doorX+.46,floor+1.09,cafeFront+.298,.16,.035,.059);
  box(m.stone,doorX,floor-.025,cafeFront+.29,1.66,.19,.65);
  for(const z of [annex.z-2.31,annex.z+.91,annex.z+3.20])
    window(annex.x-annex.w/2-.105,floor+1.56,z,1.6,1.40,-Math.PI/2,true);
  pitchedRoof(annex.x,annex.z,annex.w,annex.d,cafeEave,cafeRise,[2.8],true);
  // A small sheltered entrance canopy and one practical exterior light.
  const awningY=floor+2.59;
  box(m.roofing,doorX,awningY,cafeFront+.43,2.17,.14,.86,.19);
  box(m.snow,doorX,awningY+.135,cafeFront+.43,2.09,.12,.80,.19);
  for(const side of [-1,1]){
    timberBeam([doorX+side*.89,floor+2.12,cafeFront+.13],[doorX+side*.89,awningY-.085,cafeFront+.79],.105);
  }
  lamp(doorX,awningY-.18,cafeFront+.38,16,5.8);

  // Furniture is placed on snow with a small footprint collider. No bench,
  // stone, ticket board or pillar is allowed to protrude into the drive lane.
  function postLantern(x,z,h=1.06,large=false,yaw=0,actual=true){
    const y=ground(x,z),width=large?.55:.18;
    if(large){
      box(m.stone,x,y+.50,z,.91,1.04,.91,0,yaw);
      box(m.stone,x,y+.98,z,.74,.15,.74,0,yaw);
      box(m.wood,x,y+1.15,z,.48,.29,.48,0,yaw);
    }else{
      box(m.stone,x,y+.085,z,.30,.21,.30,0,yaw);
      box(m.wood,x,y+h*.46,z,width,h*.90,width,0,yaw);
      box(m.iron,x,y+.275,z,width+.04,.28,width+.04,0,yaw);
    }
    const base=large?y+1.29:y+h;
    const r=large?.47:.235,L=large?.40:.22;
    box(m.iron,x,base,z,r+.10,.085,r+.10,0,yaw);
    box(m.bulb,x,base+L/2+.04,z,r-.07,L,r-.07,0,yaw);
    for(const a of [-1,1])for(const b of [-1,1]){
      box(m.iron,x+a*(r/2-.022),base+L/2+.04,z+b*(r/2-.022),.044,L+.02,.044,0,yaw);
    }
    box(m.iron,x,base+L+.076,z,r+.12,.075,r+.12,0,yaw);
    box(m.snow,x,base+L+.13,z,r+.12,.077,r+.12,0,yaw);
    glow(x,base+L*.52,z,large?.065:.038);
    if(actual)lamp(x,base+L*.48,z,large?24:11,large?7.4:5.1);
    solid(x,z,large?1.00:.31,large?1.00:.31,yaw);
    snowMound(x-.29,z+.20,large?.52:.27,large?.19:.11,x);
  }

  function bench(x,z,yaw=0) {
    const y=cornerHeight(x,z,2.35,.62,yaw).max+.015,c=Math.cos(yaw),s=Math.sin(yaw);
    function piece(material,u,Y,v,W,H,D,rx=0,rz=0){
      box(material,x+c*u+s*v,y+Y,z-s*u+c*v,W,H,D,rx,yaw,rz);
    }
    for(const a of [-1,1]){
      piece(m.stone,a*.91,.15,0,.35,.34,.49);
      piece(m.wood,a*.91,.355,0,.20,.25,.54);
      for(const v of [-.21,.21])piece(m.iron,a*.91,.475,v,.039,.037,.039);
    }
    for(let i=0;i<3;i++)piece(m.wood,0,.49,(i-1)*.172,2.38,.11,.162);
    // A thin irregular cap leaves some seat edges visible.
    piece(m.snow,0,.571,-.116,2.26,.072,.28);
    piece(m.wood,0,.79,-.261,2.38,.16,.105,-.10);
    piece(m.wood,0,1.00,-.280,2.38,.15,.104,-.10);
    for(const a of [-1,1])piece(m.wood,a*.89,.79,-.263,.09,.63,.11,-.10);
    piece(m.snow,0,1.105,-.285,2.37,.055,.13);
    solid(x,z,2.47,.78,yaw);
  }
  function planter(x,z,w=1.2,d=.78,yaw=0,seed=0){
    const y=cornerHeight(x,z,w,d,yaw).max,c=Math.cos(yaw),s=Math.sin(yaw);
    box(m.wood,x,y+.23,z,w,.46,d,0,yaw);
    box(m.wood,x,y+.47,z,w+.08,.10,d+.07,0,yaw);
    box(m.packedSnow,x,y+.48,z,w-.10,.085,d-.10,0,yaw);
    for(const a of [-1,1])for(const b of [-1,1]){
      const dx=a*(w/2-.055),dz=b*(d/2-.045);
      box(m.iron,x+c*dx+s*dz,y+.25,z-s*dx+c*dz,.065,.40,.065,0,yaw);
    }
    for(let i=0;i<9;i++){
      const a=i*2.399+seed,dx=(.14+.09*(i%3))*Math.cos(a),dz=(.12+.05*(i%3))*Math.sin(a);
      const X=x+c*dx+s*dz,Z=z-s*dx+c*dz,H=.22+(i%4)*.068;
      const end=[X+dx*.92,y+.54+H,Z+dz*.93];
      tube(m.wood,[X,y+.48,Z],end,.017,6);
      sphere(m.prop[3],end[0],end[1],end[2],.09,.13,.085,8);
      sphere(m.snow,end[0],end[1]+.045,end[2],.10,.076,.085,8);
    }
    solid(x,z,w+.12,d+.12,yaw);
  }
  const fenceClear=(x,z)=>roadGap(...lodgePoint(x,z))>.85;
  function fence(points,spacing=2.45){
    for(let j=1;j<points.length;j++){
      const [ax,az]=points[j-1],[bx,bz]=points[j];
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),n=Math.ceil(len/spacing);
      if(!n)continue;
      const yaw=Math.atan2(-dz,dx);
      for(let i=0;i<=n;i++){
        const t=i/n,x=ax+dx*t,z=az+dz*t,y=ground(x,z);
        if((i>0||j===1)&&fenceClear(x,z)){
          box(m.stone,x,y+.10,z,.235,.25,.235,0,yaw);
          box(m.wood,x,y+.565,z,.16,1.03,.16,0,yaw);
          box(m.snow,x,y+1.12,z,.23,.09,.23,0,yaw);
          solid(x,z,.23,.23,yaw);
        }
        if(i===0)continue;
        const a=(i-1)/n,X=ax+dx*a,Z=az+dz*a,Y=ground(X,Z);
        if(![0,.25,.5,.75,1].every(t=>fenceClear(X+(x-X)*t,Z+(z-Z)*t)))continue;
        for(const h of [.39,.80])timberBeam([X,Y+h,Z],[x,y+h,z],.125,.10);
        timberBeam([X,Y+.887,Z],[x,y+.887,z],.055,.16);
        box(m.snow,(X+x)/2,(Y+y)/2+.922,(Z+z)/2,len/n,.043,.15,0,yaw,Math.atan2(y-Y,len/n));
        solid((x+X)/2,(z+Z)/2,len/n,.16,yaw);
      }
    }
  }

  // Three sided covered garage, open only to the north and the shared exit.
  // Its THREE real network bay positions
  // are the same coordinates used by the markings and the vehicle reset.
  const p=lodgePlan.parking,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  function bayAt(u,v){return [p.x+c*u+s*v,p.z-s*u+c*v];}
  const bayBase=cornerHeight(p.x,p.z,p.w,p.d,p.yaw).max+.035;
  function bayBox(mat,u,y,v,w,h,d,rx=0,rz=0) {
    const [x,z]=bayAt(u,v);box(mat,x,bayBase+y,z,w,h,d,rx,p.yaw,rz);
  }
  const deep=p.d/2,wide=p.w/2,roofFront=2.99,roofBack=3.48;
  for(const u of [-wide+.17,wide-.17]){
    for(const v of [-deep+.13,deep-.13]){
      const [x,z]=bayAt(u,v),y=ground(x,z),top=bayBase+(v>0?roofFront:roofBack)-.09;
      box(m.stone,x,y+.23,z,.51,.51,.51,0,p.yaw);
      box(m.wood,x,(top+y+.41)/2,z,.30,top-y-.41,.31,0,p.yaw);
      box(m.iron,x,y+.48,z,.32,.13,.33,0,p.yaw);
      box(m.wood,x,top-.10,z,.43,.25,.43,0,p.yaw);
      solid(x,z,.57,.57,p.yaw);
    }
  }
  // Three enclosed walls, with solid colliders along the outside edge.
  // Leave the entire northern opening clear so the three bays can be driven into.
  bayBox(m.stone,0,.19,-deep+.095,p.w,.38,.20);
  bayBox(m.siding,0,(roofBack-.33+.37)/2,-deep+.095,p.w-.34,roofBack-.70,.18);
  bayBox(m.wood,0,.42,-deep+.025,p.w,.15,.22);
  bayBox(m.wood,0,roofBack-.35,-deep+.025,p.w,.18,.22);
  {const [x,z]=bayAt(0,-deep+.095);solid(x,z,p.w,.22,p.yaw);}
  for(const side of [-1,1]){
    const u=side*(wide-.095);
    bayBox(m.stone,u,.19,0,.20,.38,p.d-.18);
    // Segments follow the sloping roof with narrow overlapping seams.
    const n=20,step=(p.d-.23)/n;
    for(let i=0;i<n;i++){
      const vv=-deep+.115+(i+.5)*step;
      const roof=roofBack+(roofFront-roofBack)*(vv+deep)/p.d;
      const top=roof-.27;
      bayBox(m.siding,u,(top+.37)/2,vv,.18,top-.37,step+.009);
    }
    bayBox(m.wood,u,.43,0,.22,.15,p.d-.20);
    const [x,z]=bayAt(u,0);solid(x,z,.22,p.d-.18,p.yaw);
  }
  // Beams span the entire width (no posts splitting the three parking slots).
  bayBox(m.wood,0,roofFront-.18,deep-.13,p.w+.12,.30,.30);
  bayBox(m.wood,0,roofBack-.18,-deep+.13,p.w+.12,.30,.30);
  for(const u of [-wide+.17,wide-.17]){
    const [x1,z1]=bayAt(u,-deep+.15),[x2,z2]=bayAt(u,deep-.15);
    timberBeam([x1,bayBase+roofBack-.24,z1],[x2,bayBase+roofFront-.24,z2],.23,.25);
    const [x,z]=bayAt(u,deep-.13),[ix,iz]=bayAt(u===0?u:u-Math.sign(u)*.91,deep-.13);
    timberBeam([x,bayBase+roofFront-1.05,z],[ix,bayBase+roofFront-.28,iz],.145);
  }
  const roofDepth=p.d+.71,roofWidth=p.w+.74,roofRise=roofBack-roofFront;
  const roofAngle=Math.atan2(roofRise,p.d);
  // The shed roof falls towards the actual exit side. Front beam and roof
  // use the same local yaw and parking slot arrangement.
  for(let u=-wide;u<=wide+.01;u+=.67)
    bayBox(m.wood,u,(roofBack+roofFront)*.5-.14,0,.135,.17,roofDepth,roofAngle);
  bayBox(m.roofing,0,(roofBack+roofFront)*.5,0,roofWidth,.145,roofDepth,roofAngle);
  bayBox(m.wood,0,roofFront-.08,roofDepth/2,roofWidth,.235,.15);
  bayBox(m.wood,0,roofBack-.08,-roofDepth/2,roofWidth,.235,.15);
  // roofSnow runs along local X. Turn its coordinate system by a quarter turn
  // so its slope follows the parking shed's local forward axis.
  roofSnow(p.x,p.z,bayBase+(roofBack+roofFront)*.5,roofRise*roofDepth/p.d,roofDepth,roofWidth,1,p.yaw-Math.PI/2,true,8);
  const [saX,saZ]=bayAt(0,deep+.063);
  sign(4,saX,bayBase+roofFront-.50,saZ,3.70,.57,p.yaw);
  const [laX,laZ]=bayAt(-wide+.27,deep-.04),[lbX,lbZ]=bayAt(wide-.27,deep-.04);
  festoon([laX,bayBase+roofFront-.36,laZ],[lbX,bayBase+roofFront-.36,lbZ],.18,.39);
  const [lpx,lpz]=bayAt(0,1.2);
  lamp(lpx,bayBase+2.66,lpz,32,8.0);
  // Two warm rectangular fixtures actually belong to the roof, not the snow.
  for(const u of [-2.7,2.7]){
    const [x,z]=bayAt(u,0);
    box(m.iron,x,bayBase+2.90,z,.50,.083,.22,0,p.yaw);
    box(m.bulb,x,bayBase+2.851,z,.427,.036,.158,0,p.yaw);
    haloPositions.push(x,bayBase+2.83,z);new T.Color(0xffd28a).toArray(haloColors,haloColors.length);
  }
  // The stripes are tessellated onto the exact snow surface, not floating
  // planes. They mark actual usable parking bays, never fake snowmobiles.
  function line(a,b,width=.10){
    const [ax,az]=a,[bx,bz]=b,dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    const n=Math.max(1,Math.ceil(len/.48)),nx=-dz/len*width/2,nz=dx/len*width/2;
    const pos=[],uv=[],idx=[];
    for(let i=0;i<=n;i++){
      const t=i/n,x=ax+t*dx,z=az+t*dz;
      for(const side of [-1,1]){
        const X=x+side*nx,Z=z+side*nz;
        pos.push(X,contact(X,Z)+.010,Z);uv.push((side+1)*.5,t);
      }
      if(i<n){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    // Raw mark faces are double-sided, so their normal never disappears on a
    // steep bank. They remain entirely on the ploughed apron.
    add(m.mark,rawGeometry(pos,uv,idx));
  }
  m.mark.side=T.DoubleSide;
  for(const u of [-3.47,-1.15,1.15,3.47])
    line(bayAt(u,-2.16),bayAt(u,2.32),.11);
  for(const u of [-2.3,0,2.3]){
    line(bayAt(u-.72,-2.12),bayAt(u+.72,-2.12),.11);
    const [x,z]=bayAt(u,-2.54),y=ground(x,z);
    box(m.wood,x,y+.055,z,.15,.11,.74,0,p.yaw);
  }

  // Rental cashier beside the western end of the garage. Face the parking
  // apron rather than the fence, keeping the payment counter out of traffic.
  const k=lodgePlan.rental, kf=cornerHeight(k.x,k.z,k.w,k.d).max+.10;
  const kz=k.z-k.d/2,kh=2.76,ke=kf+kh;
  foundation(k.x,k.z,k.w,k.d,kf);
  solid(k.x,k.z,k.w+.12,k.d+.12);
  wall(k.x,k.z,k.w,k.d,kf,kh);
  box(m.siding,k.x,kf+kh/2,k.z+k.d/2,k.w,kh,.16);
  box(m.inside,k.x,kf+kh/2,k.z+k.d/2-.12,k.w-.32,kh-.12,.10);
  box(m.inside,k.x,kf+.07,k.z,k.w-.27,.10,k.d-.20);
  box(m.siding,k.x,kf+.49,kz,k.w,.98,.18);
  box(m.siding,k.x,kf+2.55,kz,k.w,.43,.18);
  for(const side of [-1,1]){
    box(m.wood,k.x+side*(k.w/2-.13),kf+1.48,kz,.26,2.94,.27);
    box(m.wood,k.x+side*(k.w/2-.43),kf+1.76,kz,.13,1.51,.19);
    box(m.wood,k.x+side*(k.w/2-.46),kf+.30,kz-.09,.52,.33,.10);
  }
  box(m.wood,k.x,kf+1.01,kz-.12,k.w-.33,.14,.67);
  box(m.wood,k.x,kf+.82,kz-.26,k.w-.48,.12,.19);
  box(m.iron,k.x+1.08,kf+1.16,kz,.34,.19,.28);
  box(m.glass,k.x+1.08,kf+1.20,kz-.155,.22,.09,.028);
  sign(3,k.x,kf+2.55,kz-.13,k.w-.45,.47,Math.PI);
  pitchedRoof(k.x,k.z,k.w,k.d,ke,.98,[],false);
  festoon([k.x-k.w/2+.09,ke-.10,kz-.30],[k.x+k.w/2-.09,ke-.10,kz-.30],.18,.34);
  lamp(k.x,kf+2.20,kz-.15,27,5.6);
  const [kxw,kzw]=lodgePoint(k.x,kz+.68);
  createLodgeTrader(scene,kxw,kf+.035,kzw,'rental',Math.PI);

  const tree=lodgePlan.tree,[tx,tz]=lodgePoint(tree.x,tree.z),ty=ground(tree.x,tree.z);
  addHolidayTree(scene,tx,ty,tz,tree.height);
  solid(tree.x,tree.z,3.70,3.70);
  // No raised wooden stage. The tree stands in the snow with low snow banks
  // and a handful of presents clustered where branches hang, leaving a broad
  // open ring for players celebrating or approaching the shared tree event.
  for(let i=0;i<9;i++){
    const a=i*2.399+1.3,dist=1.64+.29*(i%3);
    const x=tree.x+Math.cos(a)*dist,z=tree.z+Math.sin(a)*dist;
    const w=.43+.075*(i%3),d=.39+.058*(i%2),h=.32+.115*(i%3),y=ground(x,z);
    box(m.gift[i%m.gift.length],x,y+h/2,z,w,h,d,0,a);
    box(m.tape,x,y+h/2,z,.065,h+.016,d+.014,0,a);
    box(m.tape,x,y+h/2,z,w+.014,h+.018,.062,0,a);
    const cx=Math.cos(a),sz=Math.sin(a);
    for(const side of [-1,1])sphere(m.tape,x+side*cx*.074,y+h+.036,z-side*sz*.074,.085,.043,.035,8);
    snowMound(x+.11,z-.12,.28,.10,a);
  }
  // A compact pedestrian corner around the tree, with open access to the
  // shop fronts and to the one exit; no radio or its former collision box.
  bench(-17.65,7.55,Math.PI/2);bench(-13.25,12.05,.08);
  bench(-7.75,9.95,-.10);
  planter(-19.1,10.0,1.25,.84,.04,2);
  planter(-8.05,12.35,1.31,.91,.08,4);
  planter(-17.9,-1.15,.92,.60,0,1);
  planter(7.85,-3.95,.93,.62,0,3);
  postLantern(-19.0,5.25,1.04,false,0,true);
  postLantern(-7.9,6.20,1.04,false,0,true);
  postLantern(-19.2,12.75,1.04,false,0,false);
  postLantern(-5.3,12.65,1.04,false,0,false);
  postLantern(21.3,11.8,1.04,false,0,false);

  // Separate approach columns, no overhead sign saying «Мумариха».
  // Place them beyond the actual road's snowbank, not in the drivable lane.
  const [gx,gz]=worldPoint(539.5,219.3),[ex,ez]=worldPoint(541,216);
  const vx=ex-gx,vz=ez-gz,len=Math.hypot(vx,vz),nx=-vz/len,nz=vx/len;
  for(const side of [-1,1]){
    for(let distance=6.4;distance<12.5;distance+=.35){
      const X=gx+nx*side*distance,Z=gz+nz*side*distance;
      if(roadGap(X,Z)<1.07||collisions.blocks(X,Z,.82))continue;
      const x=X-lodgeOrigin.x,z=Z-lodgeOrigin.z;
      // Preserve the helipad and all other roads at the edge of the lot.
      const [hx,hz]=worldPoint(544,225);
      if(Math.hypot(X-hx,Z-hz)<6.7)continue;
      postLantern(x,z,1.95,true,Math.atan2(vx,vz),true);
      break;
    }
  }
  // Junction direction board, well beyond the ploughed road edge. The
  // north branch goes to the village, the east branch to the lake.
  const [jx,jz]=worldPoint(552,215),[ax,az]=worldPoint(548,214.5);
  for(let off=6.5;off<13;off+=.35){
    const X=jx-.9,Z=jz+off;
    if(roadGap(X,Z)<1.4||collisions.blocks(X,Z,1.05))continue;
    const x=X-lodgeOrigin.x,z=Z-lodgeOrigin.z,y=ground(x,z);
    const yaw=Math.atan2(ax-X,az-Z);
    box(m.stone,x,y+.16,z,.42,.33,.42,0,yaw);
    box(m.wood,x,y+1.32,z,.18,2.52,.18,0,yaw);
    sign(5,x,y+2.10,z,2.78,.53,yaw);
    sign(6,x,y+1.39,z,2.78,.53,yaw);
    solid(x,z,.45,.45,yaw);
    break;
  }
  // The former direct village road is closed. Keep only the northeast
  // opening for the shared junction and leave the right drive aisle unobstructed.
  fence([[-23.05,-13.7],[-23.05,13.85],[9.1,13.85]]);
  fence([[-23.05,-13.7],[15.8,-13.7]]);
  fence([[20.0,13.85],[22.85,13.85],[22.85,8.05]]);
  // Small snow caps along the base of fence and building. Keep the front
  // access, rental lane and all bay exits completely unobstructed.
  for(let i=0;i<18;i++){
    const x=-22.85,z=-3.6+i*.96;
    if(fenceClear(x,z))snowMound(x,z,.30+.12*(i%3),.15+.05*Math.sin(i),i*2);
  }
  for(const x of [-18.5,-9.1,8.15]){
    const z=x<-9.2?cafeFront:front;
    for(let i=0;i<3;i++)snowMound(x+.09*Math.sin(i*3),z-.44-i*.55,.36+.07*i,.19,i+x);
  }

  // A few sheltered string lights from the porch across the west seating
  // area, but none across the vehicle exit. Roof bulbs are the visual focus.
  for(const [x,z] of [[-20.55,11.9],[-6.3,12.0]]){
    const y=ground(x,z);
    box(m.wood,x,y+1.64,z,.125,3.32,.125);
    box(m.iron,x,y+3.24,z,.19,.11,.19);
    box(m.snow,x,y+3.34,z,.22,.07,.22);
    solid(x,z,.23,.23);
    const end=x<-15?[annex.x-3.95,cafeEave-.12,cafeFront+.50]:[main.x-7.9,eave-.12,front+.52];
    festoon([x,y+3.19,z],end,.48,.46);
  }

  // Geometry helpers all supply position, normal, uv and indices. For the
  // atlas planes normalize to a shared unindexed representation if necessary.
  for(const [mat,parts] of batches){
    const nonIndexed=parts.some(g=>!g.index);
    const sources=nonIndexed?parts.map(g=>g.index?g.toNonIndexed():g):parts;
    const merged=mergeGeometries(sources,false);
    if(merged){
      merged.computeBoundingSphere();
      const mesh=new T.Mesh(merged,mat);
      mesh.castShadow=mat!==m.bulb&&mat!==m.lens&&mat!==m.mark&&mat!==signs.mat&&mat!==m.glass&&mat!==m.cafeGlass;
      mesh.receiveShadow=mat!==m.bulb&&mat!==m.lens;
      mesh.name='Base — '+(mat===m.siding?'painted timber':mat===m.stone?'stone':mat===m.roofing?'metal roof':mat===m.snow?'roof snow':mat===signs.mat?'service signs':'detail');
      root.add(mesh);
    }
    for(const g of new Set([...parts,...sources]))g.dispose();
  }
  const haloG=new T.BufferGeometry();
  haloG.setAttribute('position',new T.Float32BufferAttribute(haloPositions,3));
  haloG.setAttribute('color',new T.Float32BufferAttribute(haloColors,3));
  const map=document.createElement('canvas');map.width=map.height=64;
  const ctx=map.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.24,'#ffffff90');gradient.addColorStop(.56,'#ffffff26');gradient.addColorStop(1,'#ffffff00');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const haloMat=new T.PointsMaterial({map:new T.CanvasTexture(map),size:.45,transparent:true,opacity:.45,
    vertexColors:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  root.add(new T.Points(haloG,haloMat));

  function applyGraphics(options){
    const anisotropy=options.filtering||1,detail=!!options.detail;
    for(const {mat,normal,maps} of m.scans){
      const next=detail?normal:null;
      if(mat.normalMap!==next){mat.normalMap=next;mat.needsUpdate=true;}
      for(const t of maps)if(t.anisotropy!==anisotropy){t.anisotropy=anisotropy;t.needsUpdate=true;}
    }
    signs.map.anisotropy=anisotropy;signs.map.needsUpdate=true;
  }
  function updateLighting(day){
    const darkness=1-day,amount=.36+.64*darkness;
    for(const {light,intensity} of lightFixtures)light.intensity=intensity*amount;
    m.bulb.emissiveIntensity=.9+1.55*darkness;
    m.glass.emissiveIntensity=.25+1.00*darkness;
    m.cafeGlass.emissiveIntensity=.12+.59*darkness;
    signs.mat.emissiveIntensity=.35+.75*darkness;
    haloMat.opacity=.18+.40*darkness;
  }
  updateLighting(1);
  return {root,applyGraphics,updateLighting};
}
