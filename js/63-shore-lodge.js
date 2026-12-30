import { createTableMenus } from './83-table-menu.js?v=book1';
import { mobile } from './66-mobile.js';
import * as T from 'three';
import { loadWinterMaterial } from './43-winter-materials.js?v=plaza2';
import { festoonParts } from './65-festoon-model.js';
import { lodgeSignAtlas,parkingNumberMaterial,setWorldSignFiltering } from './65-world-signs.js?v=base27r';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';
import { addHolidayTree, createLodgeTrader } from './45-holiday-market.js?v=cafeWalk1';
import { lodgeOrigin, lodgePoint, lodgePlan, lodgeServiceFront, lodgeCafeFront, lodgeCafeDoorWidth, lodgeCafeCounter, lodgeBayCenters, lodgeServices, lodgeJunctionYaw, worldPoint } from './63-lodge-layout.js?v=cafeWalk1';

// All static surfaces are merged by material. This gives the building actual
// openings, joinery, rafters and roof snow without one draw call per board.
const M = T.MathUtils;
const UP=new T.Vector3(0,1,0);
const url=new URL('../assets/graphics/lodge/',import.meta.url);
const loader=new T.TextureLoader(),textureCache=new Map();
function texture(name,color=false){
  const key=name+':'+color;
  if(textureCache.has(key))return textureCache.get(key);
  const t=loader.load(new URL(name,url).href,undefined,undefined,e=>console.warn('Lodge texture',name,e));
  t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;textureCache.set(key,t);
  return t;
}
// Small original end-grain tile for decorative firewood. It can later be
// replaced with a licensed PBR end-grain scan without changing dimensions.
function endGrainTexture(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'),cx=125,cy=137;
  const base=g.createRadialGradient(cx,cy,1,cx,cy,142);
  base.addColorStop(0,'#a97a4e');base.addColorStop(.35,'#c7a275');
  base.addColorStop(.83,'#d7b889');base.addColorStop(1,'#8c633e');
  g.fillStyle=base;g.fillRect(0,0,256,256);
  for(let n=0,r=5;r<150;n++,r+=3.8+(n%4)*.68){
    g.beginPath();
    for(let i=0;i<=60;i++){
      const a=i/60*Math.PI*2,k=r*(1+.035*Math.sin(a*3+n*.23)+.023*Math.cos(a*7+n*.2));
      const x=cx+Math.cos(a)*k,y=cy+Math.sin(a)*k*.96;
      if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
    }
    g.closePath();g.strokeStyle=n%4===0?'#855c3c99':'#8c634b42';g.lineWidth=n%4===0?2.0:.82;g.stroke();
  }
  for(const [a,f] of [[.33,.64],[2.12,.73],[3.77,.84],[5.06,.77]]){
    g.beginPath();g.moveTo(cx+Math.cos(a)*130,cy+Math.sin(a)*130);
    g.lineTo(cx+Math.cos(a+.024)*108,cy+Math.sin(a+.024)*108);
    g.lineTo(cx+Math.cos(a-.032)*130*f,cy+Math.sin(a-.032)*130*f);
    g.strokeStyle='#65472f99';g.lineWidth=1.55;g.stroke();
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function materials(){
  const standard=(color,roughness=.86,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  // Start with sensible colours even while the scanned textures load.
  const scans=[];
  function scan(id,color,size,scale,metal=false,vertical=false){
    const map=texture(id+'-color.webp',true);
    const normalName=id+'-normal.webp',normal=mobile?null:texture(normalName);
    const rough=texture(id+(metal?'-rough-metal':'-rough')+'.webp');
    const mat=standard(color,1,metal?1:0,{map,normalMap:normal,roughnessMap:rough,
      ...(metal?{metalnessMap:rough}:{}),normalScale:new T.Vector2(scale,scale)});
    mat.userData.tile=size;mat.userData.vertical=vertical;scans.push({mat,normal,normalName,maps:[map,rough,...(normal?[normal]:[])]});
    return mat;
  }
  // The old blue-painted boards remain in the project for other buildings.
  // Local lodge palette follows the new warm timber reference, using the
  // existing real wood scan rather than a solid flat brown.
  const siding=scan('timber',0xe8c9a9,1.75,.39,false,false);
  siding.userData.grain=true;
  const verticalBoards=scan('timber',0xf0d4b8,1.22,.39,false,true);
  verticalBoards.userData.grain=true;
  const wood=scan('timber',0xf3ddc2,1.15,.42);
  wood.userData.grain=true;
  const stone=scan('stone',0xd3dbdf,1.9,.68);
  const roofing=scan('roof',0x70818a,2.7,.58,true);
  const snow=standard(0xedf2f5,.99), packedSnow=standard(0xdbe4e9,.99);
  // Reuse the game's licensed snow scan rather than downloading a new one.
  // Normal/roughness remain optional on low detail presets.
  // The bank material is already fetched by the terrain. Independent texture
  // transforms share the same underlying image without issuing 3 more loads.
  const roofSnow=standard(0xf4f8fa,1,0,{normalScale:new T.Vector2(.19,.19)});
  const roofScan={mat:roofSnow,normal:null,maps:[],detail:true,anisotropy:4};
  scans.push(roofScan);
  loadWinterMaterial('bank').then(source=>{
    const clone=t=>{
      const copy=t.clone();copy.repeat.set(1,1);
      copy.anisotropy=roofScan.anisotropy;copy.needsUpdate=true;return copy;
    };
    const color=clone(source.map),normal=clone(source.normalMap),rough=clone(source.roughnessMap);
    roofScan.maps=[color,normal,rough];roofScan.normal=normal;
    roofSnow.map=color;roofSnow.normalMap=roofScan.detail?normal:null;
    roofSnow.roughnessMap=rough;roofSnow.needsUpdate=true;
  }).catch(error=>console.warn('Lodge roof snow unavailable; using local fallback',error));
  const dark=standard(0x26373d,.78,.08), iron=standard(0x293138,.55,.42), bronze=standard(0x936a3e,.52,.45);
  const cream=standard(0xcbbba1,.86), inside=standard(0x796451,.89), shelf=standard(0x705543,.8);
  const glass=standard(0xeeb26e,.6,.05,{emissive:0xffae56,emissiveIntensity:.3});
  // Real room and transparent double-sided panes on every graphics tier.
  // Furniture is merged into existing material batches on phones, too.
  const cafeGlass=standard(0xc9d2ce,.27,0,{transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide,envMapIntensity:.30,emissive:0x9d8b63,emissiveIntensity:.02});
  const shade=standard(0x39464a,.78), bulb=standard(0xffe6ad,.37,.03,{emissive:0xffcd74,emissiveIntensity:2});
  const signFrame=standard(0x171717,.8,.2);
  const logEnd=standard(0xe4c7a3,.95,0,{map:endGrainTexture()});logEnd.userData.logEnd=true;
  const festiveGlass=standard(0xffcf72,.35,.02,{emissive:0xffb646,emissiveIntensity:1.0});
  const festiveSocket=standard(0x222821,.82,.04);
  const lens=new T.MeshBasicMaterial({color:0xffdf9a,toneMapped:false});
  const mark=standard(0xe5d3ab,.99,.0,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const trimMark=standard(0x59707a,.96);
  const gift=[standard(0x9d2936),standard(0x315e4f),standard(0x355d7a),standard(0xd7ae69)];
  const tape=standard(0xddb66c,.7,.04);
  const prop=[standard(0x31474e),standard(0x87523b),standard(0xc9bb9a),standard(0x596c51),standard(0x745464)];
  return {siding,verticalBoards,wood,stone,roofing,snow,roofSnow,packedSnow,dark,iron,bronze,cream,inside,shelf,glass,cafeGlass,shade,bulb,signFrame,festiveGlass,festiveSocket,lens,mark,trimMark,gift,tape,prop,logEnd,scans};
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
  // A bulb occupies only a few pixels on a phone. Keep its silhouette,
  // warm material and halo while using a much simpler batched mesh.
  const [glassModel,socketModel]=mobile ? [
    new T.SphereGeometry(.044,5,4).scale(1,1.14,1).translate(0,-.104,0),
    new T.CylinderGeometry(.019,.024,.062,5,1,true).translate(0,-.031,0)
  ] : festoonParts();
  const distanceBatches=[];
  let detailBand=0;
  const closeDetails=[],deckProfiles=[],deckVehicleBounds=[],landscape=[],signRequests=[];
  const ground=(x,z)=>surfaceHeight(...lodgePoint(x,z))+.035;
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
  function sphere(mat,x,y,z,w,h,d,segments=12,rings=8){
    const g=new T.SphereGeometry(1,segments,rings);g.scale(w,h,d);return add(mat,g,x,y,z);
  }
  function tube(mat,a,b,r=.028,segments=8,open=false){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(r,r,v.length(),segments,1,open);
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
  function lamp(x,y,z,intensity,reach,color=0xffc98d,dayFloor=.09) {
    const light=new T.PointLight(color,intensity,reach,2);
    light.position.set(x,y,z);light.castShadow=false;root.add(light);
    lightFixtures.push({light,intensity,dayFloor});
    return light;
  }

  // Broad, overlapping local light cones illuminate snow and characters
  // without raising the lake's ambient/night exposure.
  function areaLamp(x,y,z,tx,ty,tz,intensity,reach,angle=1.05,color=0xffd29a,dayFloor=.09){
    const light=new T.SpotLight(color,intensity,reach,angle,.84,2);
    light.position.set(x,y,z);light.target.position.set(tx,ty,tz);
    light.castShadow=false;root.add(light,light.target);
    lightFixtures.push({light,intensity,dayFloor});
    return light;
  }

  // Wiring follows the timber structure. Every bulb is batched, with a
  // smooth sag between anchors, and no separate real light for each bulb.
  function festoon(a,b,sag=.16,spacing=.42) {
    const A=new T.Vector3(...a),B=new T.Vector3(...b),n=Math.max(2,Math.ceil(A.distanceTo(B)/spacing));
    let last=A;
    for(let i=1;i<=n;i++){
      const t=i/n,P=A.clone().lerp(B,t);P.y-=4*sag*t*(1-t);
      tube(m.festiveSocket,last.toArray(),P.toArray(),.006,6);
      if(i<n){
        add(m.festiveGlass,glassModel.clone(),P.x,P.y,P.z);
        // Match the cable's vertex attributes for a single merged socket/cable batch.
        add(m.festiveSocket,socketModel.clone().setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(socketModel.attributes.position.count*2),2)),P.x,P.y,P.z);
        haloPositions.push(P.x,P.y-.105,P.z);new T.Color(0xffbe59).toArray(haloColors,haloColors.length);
      }
      last=P;
    }
  }

  function snowMound(x,z,r=.45,h=.19,seed=0){
    // Each small bank sits on the existing terrain, rather than a flat white
    // disk. Uneven low-poly silhouette, smooth shading on rounded surfaces.
    const y=ground(x,z)-.028,geo=new T.SphereGeometry(1,mobile ? 7 : 12,mobile ? 5 : 8),p=geo.attributes.position;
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
    const n=mobile?8:16,rows=mobile?7:12,c=Math.cos(yaw),s=Math.sin(yaw);
    const run=shed?w:w/2,margin=shed?.05:.025;
    const pos=[],uv=[],faces=[];
    const roofY=u=>shed?eave+rise*(.5-u/w):eave+rise*(1-Math.abs(u)/(w/2));
    const world=(u,v,Y)=>[x+c*u+s*v,Y,z-s*u+c*v];
    const point=(i,j,top)=>{
      const t=i/n,f=j/rows;
      const edge=.070*Math.sin(f*19+seed)+.047*Math.cos(f*43-seed);
      const u=shed?(-w/2+margin+t*(w-2*margin)):side*(.018+t*(run-margin-edge));
      const lip=.032*Math.sin(t*17+seed)+.021*Math.cos(t*38-seed);
      const v=-d/2+.032+f*(d-.064)+lip*(f*2-1);
      // A softly overhanging, uneven edge accumulates more snow than the
      // middle of the metal roof. Preserve the actual pitch under the cap.
      const lipWeight=shed?Math.abs(t*2-1)**5:t**5;
      const thickness=.125+.09*(.5+.5*Math.sin(t*12+f*10+seed))+.028*Math.sin(f*35+t*6)+.046*lipWeight;
      const y=roofY(u)+.092+(top?thickness:.015);
      return world(u,v,y);
    };
    for(let layer=0;layer<2;layer++)for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
      pos.push(...point(i,j,layer===0));uv.push(i/n*run/1.7,j/rows*d/1.7);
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
    add(m.roofSnow,rawGeometry(pos,uv,faces));
  }
  function gableFace(cx,z,eave,w,rise,material,front) {
    const p=[cx-w/2,eave,z,cx+w/2,eave,z,cx,eave+rise,z];
    const uv=[0,0,0,-w/material.userData.tile,rise/material.userData.tile,-w/(material.userData.tile*2)];
    add(material,rawGeometry(p,uv,front?[0,1,2]:[2,1,0]));
  }

  function pitchedRoof(cx,cz,w,d,eave,rise,chimneyXs=[],frontDecor=true,overhangX=.84,overhangZ=.9) {
    const overW=w+overhangX,overD=d+overhangZ,run=overW/2,actualRise=rise*overW/w;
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

  // Monochrome service signs use the shared interface typography.
  function sign(id,x,y,z,w,h,yaw=0){
    // Thin dark metal backing; keep the printed face ahead of timber trim.
    box(m.signFrame,x,y,z,w+.055,h+.045,.075,0,yaw);
    signRequests.push({id,aspect:w/h,w,h,x:x+Math.sin(yaw)*.041,y,z:z+Math.cos(yaw)*.041,yaw});
  }

  function foundation(cx,cz,w,d,floor){
    const {min}=cornerHeight(cx,cz,w,d);
    const bottom=min-.26,top=floor+.015;
    box(m.stone,cx,(top+bottom)/2,cz,w+.11,top-bottom,d+.10);
    box(m.wood,cx,floor+.045,cz,w+.18,.115,d+.16);
  }
  // Low wooden landing plus an integrated ramp: identical top surface for
  // rendering and pedestrian height queries. The terrain itself stays snow.
  function deck(cx,front,w,floor,landing=1.36,depth=2.40) {
    const half=w/2,flat=floor+.082;
    const profile=(x,z)=>{
      const u=x-cx,v=z-front;
      if(Math.abs(u)>half||v<0||v>depth)return null;
      const end=M.clamp((half-Math.abs(u))/.50,0,1);
      const blend=end*(1-M.clamp((v-landing)/(depth-landing),0,1));
      const y=ground(x,z)+.026;
      return M.lerp(y,Math.max(y,flat),blend);
    };
    deckProfiles.push(profile);
    deckVehicleBounds.push([...lodgePoint(cx,front+depth/2),w/2,depth/2,0]);
    // Use a linear triangulation in Z and fine metre-scale subdivisions in X.
    const cols=Math.ceil(w/.21),zs=[0,.36,landing,depth],pos=[],uv=[],idx=[];
    for(const v of zs)for(let i=0;i<=cols;i++){
      const x=cx-half+w*i/cols,z=front+v;
      pos.push(x,profile(x,z),z);uv.push((x-cx)/1.15,v/1.15);
    }
    for(let j=0;j<zs.length-1;j++)for(let i=0;i<cols;i++){
      const a=j*(cols+1)+i,b=a+1,cc=a+cols+1;idx.push(a,cc,b,b,cc,cc+1);
    }
    add(m.wood,rawGeometry(pos,uv,idx));
    // Plank joints follow the ramp, rather than floating over its surface.
    const seams=[],suv=[],si=[];
    for(let i=1;i<cols;i++){
      const x=cx-half+w*i/cols;let k=seams.length/3;
      for(const v of zs)for(const d of [-.006,.006]){
        const X=x+d,z=front+v;seams.push(X,profile(X,z)+.004,z);suv.push(d,v);
      }
      for(let j=0;j<zs.length-1;j++){let a=k+j*2;si.push(a,a+2,a+1,a+1,a+2,a+3);}
    }
    add(m.dark,rawGeometry(seams,suv,si));
    // A very thin windblown snow fringe along the outer deck edge, not any
    // permanent footprints. Leave the useful walking surface clear.
    const fp=[],fu=[],fi=[];
    for(let i=0;i<=cols;i++){
      const x=cx-half+w*i/cols;
      const fringe=.08+.08*(.5+.5*Math.sin(i*1.17))+.025*Math.cos(i*.43);
      for(const v of [depth-fringe,depth-.008]){
        const z=front+v;fp.push(x,profile(x,z)+.008,z);fu.push(x/1.7,z/1.7);
      }
      if(i<cols){const a=i*2;fi.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    add(m.snow,rawGeometry(fp,fu,fi));
  }
  function wall(cx,cz,w,d,floor,h,sides=[1,-1]){
    for(const side of sides){
      box(m.siding,cx+side*w/2,floor+h/2,cz,.16,h,d);
      // Horizontal joints in the stained plank cladding are shallow geometry,
      // not a repeated decal. Bottom and top rails give the facade depth.
      for(let y=.43;y<h-.24;y+=.31)box(m.dark,cx+side*(w/2+.083),floor+y,cz,.012,.014,d-.24);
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
    // Actual glazing on desktop and phones: a solid frame, clear aperture.
    if(cafe){
      for(const side of [-1,1]){
        part(m.dark,side*(w/2+.011),y,.006,.13,h+.17,.13);
        part(m.dark,0,y+side*(h/2+.012),.006,w+.17,.13,.13);
      }
    }else part(m.dark,0,y,.006,w+.17,h+.17,.11);
    const [gx,gz]=at(0,.073);
    add(cafe?m.cafeGlass:m.glass,new T.PlaneGeometry(w-.13,h-.14),gx,y,gz,0,yaw);
    for(const side of [-1,1]){
      part(m.wood,side*(w/2-.025),y,.096,.105,h+.09,.07);
      part(m.wood,0,y+side*(h/2-.025),.096,w+.06,.106,.08);
    }
    part(m.wood,0,y,.101,.063,h-.1,.059);
    part(m.wood,0,y+.045,.101,w-.08,.058,.059);
    part(m.wood,0,y-h/2-.075,.147,w+.19,.10,.25);
    part(m.snow,0,y-h/2-.005,.17,w+.16,.035,.23);

  }

  const main=lodgePlan.main,annex=lodgePlan.cafe;
  const front=lodgeServiceFront,back=main.z-main.d/2;
  const floor=cornerHeight(main.x,main.z,main.w,main.d).max+.055;
  const cafeFloor=cornerHeight(annex.x,annex.z,annex.w,annex.d).max+.065;
  // Three independently readable service bays, a shared vaulted roof and
  // continuous timber/foundation lines. No over-sized second floor.
  const h=2.78,eave=floor+h,rise=1.38;
  const bayW=main.w/3,opening=3.70,centers=lodgeBayCenters;
  foundation(main.x,main.z,main.w,main.d,floor);
  foundation(annex.x,annex.z,annex.w,annex.d,cafeFloor);
  solid(main.x,main.z+.28,main.w+.18,main.d+.75);
  // Raised cafe is pedestrian-only; replace its old solid building collider
  // with the actual walls, staff counter and furniture below.
  deckVehicleBounds.push([...lodgePoint(annex.x,annex.z),annex.w/2+.12,annex.d/2+.16,0]);
  box(m.siding,main.x,floor+h/2,back,main.w,h,.17);
  box(m.inside,main.x,floor+h/2,back+.12,main.w-.13,h-.08,.09);
  box(m.inside,main.x,floor+.075,main.z,main.w-.12,.095,main.d-.15);
  // One common end wall on each end, plus solid partitions between services.
  wall(main.x,main.z,main.w,main.d,floor,h,[1,-1]);
  for(const x of [main.x-bayW/2,main.x+bayW/2]){
    box(m.wood,x,floor+h/2,main.z,.20,h,main.d-.12);
    box(m.inside,x-.12,floor+h/2,main.z,.055,h-.10,main.d-.15);
    box(m.inside,x+.12,floor+h/2,main.z,.055,h-.10,main.d-.15);
  }

  function counter(cx,i,kind){
    const z=front,sy=floor,flank=(bayW-opening)/2;
    // Open from waist level to the fascia, not a small window at head height.
    // The countertop and shopkeeper are visible from normal standing height.
    for(const side of [-1,1]){
      const x=cx+side*(opening/2+flank/2);
      box(m.siding,x,sy+h/2,z,flank,h,.18);
      box(m.wood,cx+side*(opening/2+.065),sy+h/2,z+.11,.18,h,.23);
      box(m.stone,cx+side*(opening/2+.065),sy+.17,z+.13,.29,.34,.29);
      box(m.iron,cx+side*(opening/2+.065),sy+.38,z+.15,.205,.10,.215);
      box(m.wood,cx+side*(bayW/2-.09),sy+h/2,z+.10,.16,h,.21);
      // The posts support the roof; no diagonal braces cover the fascia.
      box(m.wood,cx+side*(opening/2-.105),sy+1.43,z+.09,.08,1.10,.10);
    }
    box(m.stone,cx,sy+.16,z,opening,.32,.19);
    box(m.verticalBoards,cx,sy+.55,z,opening,.56,.17);
    box(m.wood,cx,sy+.88,z+.18,opening+.08,.14,.76);
    box(m.wood,cx,sy+.745,z+.33,opening-.08,.085,.23);
    for(let n=-1;n<=1;n++){
      const x=cx+n*(opening/3);
      box(m.wood,x,sy+.54,z+.105,opening/3-.085,.45,.11);
      box(m.verticalBoards,x,sy+.54,z+.17,opening/3-.24,.31,.035);
    }
    box(m.siding,cx,sy+2.44,z,bayW-.11,.57,.19);
    box(m.wood,cx,sy+2.12,z+.10,opening+.13,.12,.22);
    box(m.wood,cx,sy+2.74,z+.10,bayW+.03,.16,.21);
    sign(i,cx,sy+2.43,z+.225,opening-.10,.47);

    // Low ceiling and shallow, individual rear shelves inside each booth.
    box(m.inside,cx,sy+h-.10,main.z,bayW-.22,.13,main.d-.17);
    const shelfZ=z-1.48,shelfW=3.08;
    box(m.wood,cx,sy+1.15,shelfZ,shelfW,2.04,.24);
    box(m.inside,cx,sy+1.15,shelfZ+.15,shelfW-.20,1.87,.08);
    for(const side of [-1,1])box(m.wood,cx+side*(shelfW/2-.05),sy+1.15,shelfZ+.22,.105,2.03,.39);
    for(const Y of [.32,.83,1.35,1.85,2.15])box(m.wood,cx,sy+Y,shelfZ+.18,shelfW,.075,.42);
    for(let row=0;row<3;row++){
      const count=i===1?6:4,step=i===1?.44:.64;
      for(let j=0;j<count;j++){
        const sx=cx+(j-(count-1)/2)*step,yy=sy+.38+row*.51,zz=shelfZ+.25;
        if(i===2){
          box(m.cream,sx,yy+.065,zz,.42,.13,.26);
          box(m.prop[(j+row+2)%m.prop.length],sx,yy+.148,zz,.44,.03,.27);
          box(m.cream,sx,yy+.177,zz,.38,.025,.22);
        }else if(i===1){
          const tall=.12+.055*((j+row)%3);
          box(m.prop[(j+row)%m.prop.length],sx,yy+tall/2,zz,.25,tall,.25);
          box(m.cream,sx,yy+tall*.55,zz+.13,.16,.06,.008);
        }else{
          box(m.shelf,sx,yy+.11,zz,.49,.22,.33);
          for(const side of [-1,1])box(m.wood,sx+side*.19,yy+.11,zz+.17,.045,.22,.040);
          box(m.cream,sx,yy+.14,zz+.18,.19,.055,.012);
        }
      }
    }
    // Warm work lights and small counter props; each kiosk has its own look.
    tube(m.iron,[cx,sy+2.67,z-.42],[cx,sy+2.48,z-.42],.018);
    cylinder(m.shade,cx,sy+2.43,z-.42,.16,.12,.075,14);
    cylinder(m.bulb,cx,sy+2.355,z-.42,.086,.025,.086,12);
    // Warm downward source outside the face of the shop; no glare on the NPC.
    lamp(cx,sy+2.27,z-.30,13,7.5,0xffddb2,.32);
    const a=cx+(i===1?1.26:-1.23);
    if(i===0){
      box(m.iron,a,sy+.98,z+.04,.35,.075,.28);
      box(m.dark,a,sy+1.08,z-.04,.25,.16,.13);
      box(m.glass,a,sy+1.12,z+.044,.18,.07,.012);
    }else if(i===1){
      box(m.iron,a,sy+.98,z+.075,.34,.083,.26);
      box(m.dark,a,sy+1.08,z-.014,.27,.20,.06,-.20);
      box(m.trimMark,a,sy+1.08,z+.03,.23,.15,.012,-.20);
    }else{
      for(let j=0;j<3;j++)box(m.cream,a+.02*j,sy+.98+j*.024,z+.075,.38,.021,.27,0,j*.08);
      box(m.prop[3],a+.34,sy+1.04,z+.10,.10,.15,.10);
    }
    if(i===1){
      // A tiny display of actual winter rods hung against the left end wall.
      // Keep every shaft on the flank, never across the sign or counter.
      const rackX=cx-opening/2-.35,frontZ=z+.225;
      box(m.wood,rackX,sy+1.23,frontZ,.45,.12,.17);
      box(m.wood,rackX,sy+1.91,frontZ,.45,.12,.17);
      for(let j=0;j<2;j++){
        const X=rackX+(j-.5)*.18,Y=sy+1.27+j*.055,Z=frontZ+.115;
        const tip=[X-.067,Y+.69,Z-.006];
        cylinder(m.prop[j===0?2:3],X,Y+.09,Z,.034,.18,.03,8);
        tube(m.iron,[X,Y+.17,Z],tip,.009,6);
        sphere(m.iron,X+.035,Y+.16,Z,.055,.058,.022,10);
        sphere(m.trimMark,X+.047,Y+.16,Z+.018,.031,.033,.011,8);
        tube(m.iron,[tip[0]-.008,tip[1]-.02,tip[2]],[tip[0]+.018,tip[1]+.045,tip[2]],.006,5);
      }
    }
    const [wx,wz]=lodgePoint(...lodgeServices[i===0?'fish':i===1?'shop':'map']);
    createLodgeTrader(scene,wx,sy+.025,wz,kind);
    // Shared roof added once below, leaving each stall its own fascia.
  }
  counter(centers[0],0,'fish');counter(centers[1],1,'tackle');counter(centers[2],2,'map');
  // Three equal shelter bays with a common deck, floor, back wall and
  // continuous horizontal fascia. Roof valleys are closed by metal flashing:
  // readable individual gables, not a row of unrelated sheds or one huge attic.
  for(const cx of centers){
    pitchedRoof(cx,main.z+.24,bayW,main.d+.48,eave,.95,[],true,.08,2.05);
  }
  for(const x of [main.x-bayW/2,main.x+bayW/2]){
    box(m.iron,x,eave+.025,main.z,.20,.10,main.d+2.53);
    box(m.wood,x,floor+h/2,front+.16,.20,h,.26);
    box(m.stone,x,floor+.19,front+.19,.29,.38,.31);
  }
  // An accessible low timber apron under the roof, with individually cut
  // plank seams and a dark nosing. Keep it close to the facade, not a stage.
  deck(main.x,front,main.w+.10,floor,1.17,2.05);
  // Four porch supports lie on the bay boundaries; signs stay between
  // posts and visible, and the 3.7 m counter openings remain unobstructed.
  for(const x of [main.x-main.w/2+.11,main.x-bayW/2,main.x+bayW/2,main.x+main.w/2-.11]){
    const z=front+.78,y=ground(x,z),top=eave+.025;
    box(m.stone,x,floor+.19,z,.29,.35,.30);
    box(m.wood,x,(floor+.24+top)/2,z,.17,top-floor-.24,.19);
    box(m.iron,x,floor+.35,z,.20,.095,.21);
    box(m.wood,x,top-.07,z,.26,.18,.26);
    solid(x,z,.30,.31);
  }
  // Upper header aligned above the signs, not across the printed text.
  box(m.wood,main.x,eave+.065,front+.78,main.w+.17,.20,.23);
  box(m.wood,main.x,eave-.135,front+.11,main.w+.13,.19,.29);
  // Narrow roof overhangs frame the signs without blocking them.
  box(m.iron,main.x,eave-.25,front+1.23,main.w+.36,.055,.075);

  // Cafe is a distinct, cozy side cottage behind the trading apron.
  // True walk-in interior, with a hinged entrance and a staffed counter.
  const cafeFront=lodgeCafeFront,cafeBack=annex.z-annex.d/2;
  const cafeH=2.91,cafeEave=cafeFloor+cafeH,cafeRise=1.13;
  // Cafe faces in local coordinates; openings are real cutouts on every device.
  // Lower/upper cladding and trim are the same material as the trading row.
  function cafeFacade(cx,cz,width,yaw,openings){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const at=(u,v)=>[cx+c*u+s*v,cz-s*u+c*v];
    const part=(material,u,Y,v,W,H,D)=>{
      if(W<=.001||H<=.001)return;
      const [x,z]=at(u,v);box(material,x,cafeFloor+Y,z,W,H,D,0,yaw);
    };
    const pieces=[];
    {
      let end=-width/2;
      for(const {u,w,h,y} of [...openings].sort((a,b)=>a.u-b.u)){
        const left=u-w/2,right=u+w/2,low=Math.max(0,y-h/2),high=Math.min(cafeH,y+h/2);
        if(left>end)pieces.push([end,left,0,cafeH]);
        if(low>.001)pieces.push([left,right,0,low]);
        if(high<cafeH)pieces.push([left,right,high,cafeH]);
        end=right;
      }
      if(end<width/2)pieces.push([end,width/2,0,cafeH]);
    }
    for(const [a,b,low,high] of pieces){
      part(m.siding,(a+b)/2,(low+high)/2,0,b-a,high-low,.18);
      part(m.inside,(a+b)/2,(low+high)/2,-.10,b-a,high-low,.055);
      for(let y=.36;y<cafeH-.20;y+=.31)if(y>low+.025&&y<high-.025)
        part(m.dark,(a+b)/2,y,.094,b-a,.014,.010);
    }
    for(const side of [-1,1])part(m.wood,side*(width/2-.075),cafeH/2,.055,.20,cafeH,.25);
    part(m.wood,0,cafeH-.10,.095,width+.04,.18,.20);
    // Door opening starts at floor level; do not put a rail across it.
    if(!openings.some(p=>p.door))part(m.wood,0,.18,.095,width,.14,.18);
    else for(const side of [-1,1])part(m.wood,side*(width/4+.37),.18,.095,width/2-.74,.14,.18);
    for(const o of openings)if(!o.door){
      const [x,z]=at(o.u,.113);window(x,cafeFloor+o.y,z,o.w+.03,o.h+.03,yaw,true);
    }
  }
  cafeFacade(annex.x,cafeFront,annex.w,0,[
    {u:-2.49,w:1.75,h:1.33,y:1.49},{u:0,w:lodgeCafeDoorWidth,h:2.27,y:1.135,door:true},{u:2.49,w:1.75,h:1.33,y:1.49}]);
  cafeFacade(annex.x,cafeBack,annex.w,Math.PI,[{u:-2.35,w:1.57,h:1.22,y:1.54},{u:2.35,w:1.57,h:1.22,y:1.54}]);
  for(const side of [-1,1])cafeFacade(annex.x+side*annex.w/2,annex.z,annex.d,side*Math.PI/2,
    [{u:-1.62,w:1.57,h:1.37,y:1.56},{u:1.62,w:1.57,h:1.37,y:1.56}]);
  const doorX=annex.x,cafeWalkY=cafeFloor+.105;
  // Collide with the actual wall perimeter, never with the interior.
  // The framed opening is 1.27 m clear, more than the .68 m player.
  const clearDoor=lodgeCafeDoorWidth-.11;
  for(const side of [-1,1]){
    solid(annex.x+side*annex.w/2,annex.z,.24,annex.d+.18);
    const halfWall=(annex.w-clearDoor)/2;
    solid(doorX+side*(clearDoor/2+halfWall/2),cafeFront,halfWall,.25);
    box(m.dark,doorX+side*.70,cafeFloor+1.15,cafeFront+.115,.13,2.30,.16);
  }
  solid(annex.x,cafeBack,annex.w+.18,.25);
  box(m.wood,doorX,cafeFloor+2.24,cafeFront+.14,1.41,.14,.21);
  // A real pivoting timber/glass leaf. Keep its rendering separate from
  // static architecture, but merge its panels by material as well.
  const cafeDoor=new T.Group();cafeDoor.name='Дверь кафе';
  cafeDoor.position.set(doorX-clearDoor/2,cafeWalkY,cafeFront+.10);
  root.add(cafeDoor);
  const dw=clearDoor,doorParts=new Map();
  function leaf(mat,g,x,y,z){
    g.translate(x,y,z);
    if(!doorParts.has(mat))doorParts.set(mat,[]);
    doorParts.get(mat).push(g);
  }
  const leafBox=(mat,x,y,z,w,h,d)=>leaf(mat,boxUV(new T.BoxGeometry(w,h,d),w,h,d,mat),x,y,z);
  for(const x of [.095,dw-.095])leafBox(m.wood,x,1.065,0,.19,2.13,.115);
  leafBox(m.wood,dw/2,.545,0,dw-.38,1.09,.115);
  leafBox(m.wood,dw/2,2.035,0,dw-.38,.19,.115);
  for(const side of [-1,1]){
    leafBox(m.wood,dw/2,.53,side*.068,.82,.82,.027);
    leafBox(m.verticalBoards,dw/2,.53,side*.088,.76,.76,.018);
    leafBox(m.wood,dw/2,1.55,side*.065,.055,.83,.038);
    leafBox(m.wood,dw/2,1.55,side*.065,dw-.38,.055,.038);
    leafBox(m.iron,dw-.16,1.02,side*.067,.057,.16,.037);
    leafBox(m.bronze,dw-.21,1.06,side*.099,.16,.035,.059);
  }
  leaf(m.cafeGlass,new T.PlaneGeometry(dw-.38,.85),dw/2,1.55,0);
  for(const [mat,parts] of doorParts){
    const geo=mergeGeometries(parts,false);
    const mesh=new T.Mesh(geo,mat);mesh.castShadow=mat!==m.cafeGlass;mesh.receiveShadow=mat!==m.cafeGlass;
    cafeDoor.add(mesh);for(const g of parts)g.dispose();
  }
  const hingeX=lodgeOrigin.x+cafeDoor.position.x,hingeZ=lodgeOrigin.z+cafeDoor.position.z;
  let doorTarget=0;
  const menus=createTableMenus(root,box,m);
  function hitsLeaf(x,z,radius,angle=cafeDoor.rotation.y){
    const dx=x-hingeX,dz=z-hingeZ;
    if(Math.abs(dx)>dw+radius+.12||Math.abs(dz)>dw+radius+.12)return false;
    const c=Math.cos(angle),s=Math.sin(angle),along=dx*c-dz*s;
    const end=Math.max(-along,along-dw,0),side=Math.max(0,Math.abs(dx*s+dz*c)-.065);
    return end*end+side*side<radius*radius;
  }
  function inSwing(p,angle){
    if(!p||Math.abs(p.y-cafeWalkY)>2.7)return false;
    const x=p.x-hingeX,z=(hingeZ-p.z)*Math.sign(angle);
    // Quarter-disc swept by the door, including the two radial edges.
    return (x>=0&&z>=0&&x*x+z*z<(dw+.41)**2)||
      hitsLeaf(p.x,p.z,.34,0)||hitsLeaf(p.x,p.z,.34,angle);
  }
  const cafeAccess={
    menus,blocks:hitsLeaf,
    get open(){return doorTarget!==0;},
    aimed(p,dir){
      if(Math.abs(p.y-cafeWalkY)>2.7)return false;
      const dx=hingeX+dw/2-p.x,dz=hingeZ-p.z;
      const range=Math.hypot(dx,dz);
      if(range>2.25||Math.abs(dx)>1.65)return false;
      const aimedAt=(x,z)=>dir.x*x+dir.z*z>.68*Math.hypot(x,z);
      return aimedAt(dx,dz)||aimedAt(dx+dw*(Math.cos(cafeDoor.rotation.y)-.5),dz-dw*Math.sin(cafeDoor.rotation.y));
    },
    toggle(p,visitors=[]){
      if(Math.hypot(p.x-hingeX-dw/2,p.z-hingeZ)>2.25||Math.abs(p.y-cafeWalkY)>2.7)return false;
      if(Math.abs(doorTarget-cafeDoor.rotation.y)>.03)return false;
      const next=doorTarget?0:(p.z>=hingeZ?1:-1)*Math.PI/2;
      if(inSwing(p,next||doorTarget)||visitors.some(v=>inSwing(v,next||doorTarget)))return false;
      doorTarget=next;
      return true;
    },
  };
  function updateCafeDoor(camera,dt,visitors=[]){
    const a=cafeDoor.rotation.y;
    if(a===doorTarget)return;
    const next=M.damp(a,doorTarget,13,Math.max(0,dt));
    // Stop closing if a player steps into the opening during the swing.
    if(!doorTarget&&(hitsLeaf(camera?.position.x,camera?.position.z,.34,next)||
      visitors.some(p=>hitsLeaf(p.x,p.z,.34,next)))){
      doorTarget=Math.sign(a)*Math.PI/2;
      return;
    }
    cafeDoor.rotation.y=Math.abs(next-doorTarget)<.003?doorTarget:next;
  }
  // The floor top is flush with the entrance landing (only ~2 cm change).
  box(m.stone,doorX,cafeFloor+.045,cafeFront+.19,1.55,.09,.38);
  const cafeFloorProfile=(x,z)=>Math.abs(x-annex.x)<=annex.w/2&&Math.abs(z-annex.z)<=annex.d/2?cafeWalkY:null;
  deckProfiles.push(cafeFloorProfile);
  const cafeShelter={minX:lodgeOrigin.x+annex.x-annex.w/2+.10,maxX:lodgeOrigin.x+annex.x+annex.w/2-.10,
    minZ:lodgeOrigin.z+cafeBack+.10,maxZ:lodgeOrigin.z+cafeFront-.10,minY:cafeFloor-.05,maxY:cafeFloor+2.82};
  pitchedRoof(annex.x,annex.z,annex.w,annex.d,cafeEave,cafeRise,[-2.42],true,.45,1.0);

  {
    // Same furnished interior as before, now walkable on all devices.
    // Furniture stays in the material batches, with a clear central aisle.
    const S=cafeFloor;
    box(m.wood,annex.x,S+.040,annex.z,annex.w-.22,.13,annex.d-.22);
    box(m.cream,annex.x,S+2.75,annex.z,annex.w-.18,.13,annex.d-.18);
    for(const x of [annex.x-2.95,annex.x,annex.x+2.95])box(m.wood,x,S+2.59,annex.z,.18,.22,annex.d-.25);
    const chair=(x,z,yaw=0)=>{
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const part=(mat,u,Y,v,w,h,d)=>box(mat,x+c*u+s*v,S+Y,z-s*u+c*v,w,h,d,0,yaw);
      for(const a of [-1,1])for(const b of [-1,1])part(m.wood,a*.15,.2825,b*.15,.055,.355,.055);
      part(m.wood,0,.49,0,.38,.07,.37);part(m.prop[3],0,.535,0,.345,.045,.34);
      for(const a of [-1,1])part(m.wood,a*.15,.78,-.166,.048,.55,.055);
      part(m.wood,0,.995,-.166,.38,.15,.064);
      part(m.wood,0,.81,-.166,.34,.075,.05);
      solid(x,z,.41,.42,yaw);
    };
    function table(x,z,seed){
      for(const a of [-1,1])for(const b of [-1,1])box(m.wood,x+a*.40,S+.45,z+b*.26,.085,.68,.085);
      box(m.wood,x,S+.81,z,1.14,.085,.84);
      solid(x,z,1.14,.84);
      for(const side of [-1,1]){
        const xx=x+side*.82;chair(xx,z,-side*Math.PI/2);
      }
      // Two mugs and a napkin holder, very small and understated.
      for(const side of [-1,1]){
        const cx=x+side*.416,cz=z+.09*side;
        cylinder(m.cream,cx,S+.894,cz,.047,.085,.047,10);
        cylinder(m.dark,cx,S+.939,cz,.038,.007,.038,9);
        box(m.cream,cx+.056,S+.90,cz,.035,.042,.016);
      }
      box(m.prop[seed%m.prop.length],x,S+.9025,z-.302,.115,.10,.08);
      menus.place(x,S+.8525,z+.025);
    }
    for(let i=0;i<4;i++)table(annex.x+(i%2===0?-2.66:2.66),annex.z+(i<2?.92:-.96),i);
    const {x:bx,z:bz,w:counterW,d:counterD}=lodgeCafeCounter;
    solid(bx,bz,counterW,counterD);
    box(m.verticalBoards,bx,S+.54,bz,2.65,.91,.72);
    box(m.wood,bx,S+1.025,bz,2.80,.13,.82);
    menus.place(bx,S+1.09,bz+.105,true);
    box(m.iron,bx+.80,S+1.18,bz,.35,.23,.34);box(m.dark,bx+.80,S+1.225,bz+.19,.23,.10,.03);
    for(const Y of [1.32,1.79,2.25]){
      box(m.wood,bx,S+Y,cafeBack+.23,2.76,.08,.37);
      for(let k=0;k<6;k++){
        const x=bx+(k-2.5)*.37,h=.12+.05*(k%3);
        box(m.prop[(k+Math.round(Y))%m.prop.length],x,S+Y+.04+h/2,cafeBack+.29,.20,h,.19);
      }
    }
    for(const x of [annex.x-2.1,annex.x+2.1]){
      tube(m.iron,[x,S+2.70,annex.z+.20],[x,S+2.30,annex.z+.20],.021);
      cylinder(m.shade,x,S+2.25,annex.z+.20,.23,.17,.092,14);
      cylinder(m.bulb,x,S+2.148,annex.z+.20,.13,.035,.13,14);
    }
    // Existing Marina character (a separate instance, not the map seller).
    const [staffX,staffZ]=lodgeServices.cafe,[wx,wz]=lodgePoint(staffX,staffZ);
    createLodgeTrader(scene,wx,cafeWalkY,wz,'cafe');
    solid(staffX-.16,staffZ-.08,.62,.56);
    // One warm source with a short reach keeps the whole cabin readable,
    // including the staff member, without flooding the snow outside.
    lamp(annex.x,S+2.31,annex.z-.35,44,5.7,0xffd2a0,.78);
  }
  // Entry canopy and warm exterior fixture.
  const awningY=cafeFloor+2.48;
  box(m.roofing,doorX,awningY,cafeFront+.43,2.17,.14,.86,.19);
  box(m.snow,doorX,awningY+.135,cafeFront+.43,2.09,.12,.80,.19);
  for(const side of [-1,1]){
    timberBeam([doorX+side*.89,cafeFloor+2.12,cafeFront+.13],[doorX+side*.89,awningY-.085,cafeFront+.79],.105);
  }
  // Mount the sign on the gable, not behind the snow-covered door canopy.
  sign(7,doorX,cafeEave+.49,cafeFront+.25,2.30,.42);
  deck(annex.x,cafeFront,annex.w+.10,cafeFloor,1.15,1.92);
  lamp(doorX,awningY+.22,cafeFront+.91,26,12,0xffd19a);
  // An open covered link joins the two buildings while retaining their
  // separate silhouettes and a walkable passage between front and back.
  const linkLeft=main.x+main.w/2,linkRight=annex.x-annex.w/2;
  const linkX=(linkLeft+linkRight)/2,linkWidth=linkRight-linkLeft;
  const linkZ=-8.35,linkY=Math.min(eave,cafeEave)-.13;
  box(m.wood,linkX,linkY-.12,linkZ,linkWidth+.12,.20,1.97);
  box(m.roofing,linkX,linkY+.035,linkZ,linkWidth+.23,.12,2.15);
  box(m.snow,linkX,linkY+.135,linkZ,linkWidth+.20,.12,2.05);
  box(m.wood,linkX,linkY-.28,linkZ+.96,linkWidth+.12,.18,.16);
  box(m.wood,linkX,linkY-.28,linkZ-.96,linkWidth+.12,.18,.16);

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
    if(actual&&!mobile)lamp(x,base+L*.48,z,large?12:5,large?12:9,0xffd39c);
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
  function picnicTable(x,z,yaw=0) {
    const w=1.76,d=1.43,y=cornerHeight(x,z,w,d,yaw).max+.025;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const part=(material,u,Y,v,W,H,D,rx=0,rz=0)=>{
      box(material,x+c*u+s*v,y+Y,z-s*u+c*v,W,H,D,rx,yaw,rz);
    };
    // Two trestles, an actual diagonally braced tabletop and attached seats.
    for(const a of [-1,1]){
      const u=a*.60;
      for(const b of [-1,1]){
        part(m.wood,u,.36,b*.28,.14,.67,.14,b*.26);
        part(m.wood,u,.26,b*.60,.14,.47,.12,-b*.15);
        part(m.stone,u,.062,b*.60,.20,.14,.19);
      }
      part(m.wood,u,.44,0,.15,.13,1.36);
      part(m.wood,u,.68,0,.15,.12,.64);
    }
    part(m.wood,0,.36,0,1.50,.12,.13);
    for(let k=0;k<4;k++)part(m.wood,0,.79,(k-1.5)*.177,w,.09,.169);
    for(const b of [-1,1]){
      for(const u of [-.084,.084])part(m.wood,0,.50,b*.60+u,w,.095,.160);
      part(m.snow,0,.56,b*.60+b*.08,w*.94,.048,.118);
    }
    // Dust snow along the outer edges, leaving the central wood visible.
    for(const b of [-1,1])part(m.snow,b*.76,.848,0,.20,.035,.68);
    solid(x,z,w+.08,d+.18,yaw);
  }
  function woodRack(spec){
    const {x,z,w,d,yaw}=spec,base=cornerHeight(x,z,w,d,yaw).max+.025;
    const c=Math.cos(yaw),s=Math.sin(yaw),front=1.79,back=2.04;
    const at=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
    const part=(mat,u,Y,v,W,H,D,rx=0,rz=0)=>{
      const [X,Z]=at(u,v);box(mat,X,base+Y,Z,W,H,D,rx,yaw,rz);
    };
    const positionOk=roadGap(...lodgePoint(x,z))>1.3&&!collisions.blocks(...lodgePoint(x,z),w/2,d/2,yaw);
    if(!positionOk)return;
    for(const u of [-w/2+.11,w/2-.11]){
      for(const v of [-d/2+.09,d/2-.09]){
        const Y=v<0?back:front;
        part(m.stone,u,.12,v,.29,.26,.29);
        part(m.wood,u,(Y+.21)/2,v,.16,Y-.21,.17);
      }
      for(const Y of [.37,.76,1.16])part(m.siding,u,Y,0,.11,.14,d-.12);
    }
    for(const Y of [.37,.76,1.16])part(m.siding,0,Y,-d/2+.08,w-.22,.14,.105);
    part(m.wood,0,.19,0,w,.14,d-.09);
    part(m.wood,0,front-.17,d/2-.07,w,.19,.15);
    part(m.wood,0,back-.17,-d/2+.07,w,.19,.15);
    // Stacked lengths of timber, with irregular spacing and real circular ends.
    for(let row=0;row<4;row++){
      const count=row===3?4:5,spacing=(w-.42)/5;
      for(let j=0;j<count;j++){
        const u=(j-(count-1)/2)*spacing+.024*Math.sin(row*3+j),R=.176+.027*Math.sin(j*4.3+row);
        const Y=.39+row*.296+.015*Math.cos(j+row*2),length=.94+.09*Math.sin(j*3.4+row);
        const v=-.055+.045*Math.cos(j*2.7+row);
        const [X,Z]=at(u,v);const log=new T.CylinderGeometry(R,R*.91,length,mobile?8:12,1);
        log.rotateX(Math.PI/2);
        add(m.siding,log,X,base+Y,Z,0,yaw);
        const [EX,EZ]=at(u,v+length/2+.006);
        const end=new T.CircleGeometry(R*.95,mobile?8:12);
        // Rotate the end grain independently so adjacent logs aren't copies.
        end.rotateZ(Math.sin(j*2.5+row)*Math.PI);
        add(m.logEnd,end,EX,base+Y,EZ,0,yaw);
      }
    }
    const width=w+.40,depth=d+.42,rise=back-front,angle=Math.atan2(rise,d);
    part(m.roofing,0,(front+back)/2,0,width,.12,depth,angle);
    part(m.wood,0,front-.065,depth/2,width,.17,.13);
    part(m.wood,0,back-.065,-depth/2,width,.17,.13);
    roofSnow(x,z,base+front-(depth-d)*.5*rise/d,rise*depth/d,depth,width,1,yaw-Math.PI/2,true,46);
    solid(x,z,w+.12,d+.12,yaw);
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
    for(let i=0;i<6;i++){
      const a=i*2.399+seed,dx=(.14+.09*(i%3))*Math.cos(a),dz=(.12+.05*(i%3))*Math.sin(a);
      const X=x+c*dx+s*dz,Z=z-s*dx+c*dz,H=.22+(i%4)*.068;
      const end=[X+dx*.92,y+.54+H,Z+dz*.93];
      tube(m.wood,[X,y+.48,Z],end,.017,6);
      sphere(m.prop[3],end[0],end[1],end[2],.09,.13,.085,8);
      sphere(m.snow,end[0],end[1]+.045,end[2],.10,.076,.085,8);
    }
    solid(x,z,w+.12,d+.12,yaw);
  }
  // Sparse winter shrubs hug the outside of the enclosure. Their stems
  // are original low-poly geometry, not repeated green summer bushes.
  function winterShrub(x,z,h,seed){
    const Y=ground(x,z);
    for(let i=0;i<(mobile?4:5);i++){
      const a=i*2.399+seed,dx=(.14+.055*(i%3))*Math.cos(a),dz=(.14+.06*(i%3))*Math.sin(a);
      const H=h*(.68+.21*Math.sin(i*2.7+seed)),bottom=[x+.04*Math.cos(a),Y+.09,z+.04*Math.sin(a)];
      const mid=[x+dx*.62,Y+H*.54,z+dz*.62],end=[x+dx,Y+H,z+dz];
      tube(m.shelf,bottom,mid,.014,mobile?3:5,true);tube(m.shelf,mid,end,.009,mobile?3:5,true);
      for(const side of [-1,1]){
        const v=[mid[0]+dx*.36-Math.sin(a)*side*.075,mid[1]+H*.24,mid[2]+dz*.36+Math.cos(a)*side*.075];
        tube(m.shelf,mid,v,.007,mobile?3:5,true);
      }
      if(i%2===0)sphere(m.snow,mid[0],mid[1]+.025,mid[2],.067,.041,.070,mobile?5:7,mobile?3:5);
    }
    // Shallow wind-deposited snow at the base, only outside player routes.
    snowMound(x,z,.29+.055*Math.sin(seed),.15,seed);
  }
  for(const [x,z,h,seed] of [[-24.25,-8.2,.56,1],[-24.4,-1.7,.74,2],[-24.33,4.7,.52,3],
    [-24.35,10.3,.63,4],[-20.8,15.15,.66,5],[-16.1,15.20,.52,6],[-11.8,15.4,.74,7],
    [-6.9,15.18,.56,8],[-1.95,15.33,.68,9],[-18.6,-15.0,.62,10],[-8.2,-15.1,.55,11]]){
    const [X,Z]=lodgePoint(x,z);
    if(roadGap(X,Z)>1.25&&!collisions.blocks(X,Z,.38))winterShrub(x,z,h,seed);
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
  // Follow the sloping apron under the walls, instead of leaving a daylight
  // slit below an otherwise solid garage. The footing sinks into the snow.
  function garageFooting(u,v,w,d){
    const [x,z]=bayAt(u,v),bottom=cornerHeight(x,z,w,d,p.yaw).min-.09,top=bayBase+.385;
    box(m.stone,x,(top+bottom)/2,z,w,top-bottom,d,0,p.yaw);
  }
  for(const u of [-3.825,-1.275,1.275,3.825])garageFooting(u,-deep+.095,p.w/4+.012,.21);
  for(const side of [-1,1])for(const v of [-2.4,-.8,.8,2.4])
    garageFooting(side*(wide-.095),v,.21,1.61);
  // Three enclosed walls, with solid colliders along the outside edge.
  // Leave the entire northern opening clear so the three bays can be driven into.
  bayBox(m.siding,0,(roofBack-.33+.37)/2,-deep+.095,p.w-.34,roofBack-.70,.18);
  bayBox(m.wood,0,.42,-deep+.025,p.w,.15,.22);
  bayBox(m.wood,0,roofBack-.35,-deep+.025,p.w,.18,.22);
  // Exterior framing is visible from the southern rest area as well as
  // the entrance. Keep battens shallow, within the wall's collision band.
  for(const u of [-2.55,0,2.55]){
    bayBox(m.wood,u,(roofBack-.33+.39)/2,-deep+.015,.17,roofBack-.72,.080);
    bayBox(m.iron,u,.45,-deep-.024,.18,.12,.028);
  }
  for(let y=.76;y<roofBack-.44;y+=.31)
    bayBox(m.dark,0,y,-deep+.004,p.w-.35,.015,.022);
  // Three protected ventilation grilles below the back beam give the
  // workshop wall a plausible structure without introducing an opening.
  for(const u of [-3.78,1.27,3.78]){
    bayBox(m.wood,u,roofBack-.72,-deep+.010,.68,.34,.094);
    bayBox(m.dark,u,roofBack-.72,-deep-.042,.54,.24,.028);
    for(let i=0;i<4;i++)bayBox(m.iron,u,roofBack-.81+i*.060,-deep-.062,.49,.022,.035,.16);
  }
  {const [x,z]=bayAt(0,-deep+.070);solid(x,z,p.w,.30,p.yaw);}
  for(const side of [-1,1]){
    const u=side*(wide-.095);
    // Segments follow the sloping roof with narrow overlapping seams.
    const n=20,step=(p.d-.23)/n;
    for(let i=0;i<n;i++){
      const vv=-deep+.115+(i+.5)*step;
      const roof=roofBack+(roofFront-roofBack)*(vv+deep)/p.d;
      const top=roof-.27;
      bayBox(m.siding,u,(top+.37)/2,vv,.18,top-.37,step+.009);
    }
    bayBox(m.wood,u,.43,0,.22,.15,p.d-.20);
    // Sidewall framing follows the roof slope. Vertical battens are
    // integrated into the same material batches rather than separate props.
    for(const v of [-1.6,0,1.6]){
      const top=roofBack+(roofFront-roofBack)*(v+deep)/p.d-.27;
      bayBox(m.wood,side*(wide-.015),(top+.42)/2,v,.075,top-.42,.15);
    }
    const [x,z]=bayAt(side*(wide-.075),0);solid(x,z,.28,p.d-.18,p.yaw);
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
  roofSnow(p.x,p.z,bayBase+roofFront-(roofDepth-p.d)*.5*roofRise/p.d,roofRise*roofDepth/p.d,roofDepth,roofWidth,1,p.yaw-Math.PI/2,true,8);
  const [saX,saZ]=bayAt(0,deep+.063);
  sign(4,saX,bayBase+roofFront-.50,saZ,3.70,.57,p.yaw);
  const [laX,laZ]=bayAt(-wide+.27,deep-.04),[lbX,lbZ]=bayAt(wide-.27,deep-.04);
  festoon([laX,bayBase+roofFront-.36,laZ],[lbX,bayBase+roofFront-.36,lbZ],.18,.39);
  if(mobile){
    const [x,z]=bayAt(0,0);
    areaLamp(x,bayBase+2.80,z,x,bayBase+.1,p.z+.85,32,15,1.14,0xffd49d,.30);
  }else for(const u of [-2.55,2.55]){
    const [x,z]=bayAt(u,1.05);
    areaLamp(x,bayBase+2.73,z,x,bayBase+.40,p.z+.85,45,13,1.02,0xffdba7,.34);
  }
  // The sheltered work lights above illuminate parked machines, but they
  // cannot light the open approach by themselves. One real exterior lamp
  // is attached to the eastern fascia and aimed down the exit aisle.
  {
    const x=p.x+2.91,z=p.z-p.d/2-.29,y=bayBase+roofFront-.24;
    tube(m.iron,[x,y,z+.25],[x,y,z],.037,8);
    box(m.iron,x,y,z,.34,.15,.25,-.28);
    box(m.bulb,x,y-.088,z,.264,.039,.18,-.28);
    areaLamp(x,y-.10,z,15.8,ground(15.8,2.4),2.4,88,16,1.08,0xffd29a,.11);
  }
  // Two warm rectangular fixtures actually belong to the roof, not the snow.
  for(const u of mobile?[0]:[-2.7,2.7]){
    const [x,z]=bayAt(u,0);
    box(m.iron,x,bayBase+2.90,z,.50,.083,.22,0,p.yaw);
    box(m.bulb,x,bayBase+2.851,z,.427,.036,.158,0,p.yaw);
    haloPositions.push(x,bayBase+2.83,z);new T.Color(0xffd28a).toArray(haloColors,haloColors.length);
  }
  function parkingPlate(index,x,y,z,yaw){
    const size=.41;
    box(m.signFrame,x,y,z,size+.035,size+.035,.045,0,yaw);
    const geo=new T.PlaneGeometry(size,size),uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(index+(.025+.95*uv.getX(i)))/6);
    add(parkingNumberMaterial(),geo,x+Math.sin(yaw)*.026,y,z+Math.cos(yaw)*.026,0,yaw);
  }
  for(const [index,u] of p.slots.entries()){
    const [x,z]=bayAt(u,-deep+.245);
    // The large front sign must not hide the smaller bay numbers.
    parkingPlate(index,x,bayBase+1.66,z,p.yaw);
  }
  // Signs identify open overflow spots without painted tire or ski trails.
  // Their supports are behind the actual parking envelope (facing south).
  for(const [i,spot] of lodgePlan.overflow.entries()){
    const z=spot.z-2.27;
    // The eastern slot lies close to the existing road. Shift its small
    // plate sideways within the same parking bay, not into the road verge.
    for(const offset of [0,-.34,.34,-.60,.60]){
      const x=spot.x+offset,y=ground(x,z);
      if(roadGap(...lodgePoint(x,z))<.75||collisions.blocks(...lodgePoint(x,z),.26))continue;
      box(m.wood,x,y+.57,z,.105,1.14,.11);
      parkingPlate(i+3,x,y+.95,z+.07,0);
      solid(x,z,.15,.15);
      break;
    }
  }

  // The snow remains untouched: no baked tracks or long stripes. Small
  // timber stops at the back identify the bays without entering the driving
  // footprint or suggesting a fake vehicle trail.
  for(const u of p.slots){
    for(const side of [-1,1]){
      const [x,z]=bayAt(u+side*.69,-deep+.34),y=ground(x,z);
      box(m.wood,x,y+.055,z,.24,.11,.44,0,p.yaw);
    }
  }

  // Rental office is attached to the garage's western wall. Its window
  // and roof edge align with the garage front, leaving all three bays open.
  const k=lodgePlan.rental, kf=Math.max(bayBase+.035,cornerHeight(k.x,k.z,k.w,k.d).max+.06);
  const kz=k.z-k.d/2,kBack=k.z+k.d/2;
  const slopeK=roofRise/p.d,kRoofFront=bayBase+roofFront-.21,kRoofBack=kRoofFront+slopeK*k.d;
  const kh=kRoofFront-kf-.10,ke=kf+kh;
  foundation(k.x,k.z,k.w,k.d,kf);
  solid(k.x,k.z-.10,k.w+.10,k.d+.27);
  // The eastern side is the existing garage wall, not a duplicated facade.
  wall(k.x,k.z,k.w,k.d,kf,kh,[-1]);
  const backH=kRoofBack-kf-.10;
  box(m.siding,k.x,kf+backH/2,kBack,k.w,backH,.16);
  // Rear of the rental booth uses the same timber joinery as the garage.
  for(const side of [-1,1])box(m.wood,k.x+side*(k.w/2-.11),kf+backH/2,kBack+.073,.18,backH,.096);
  box(m.wood,k.x,kf+.19,kBack+.075,k.w,.14,.10);
  box(m.wood,k.x,kf+backH-.13,kBack+.075,k.w,.15,.10);
  for(let y=.47;y<backH-.28;y+=.31)box(m.dark,k.x,kf+y,kBack+.085,k.w-.29,.014,.025);
  box(m.inside,k.x,kf+backH/2,kBack-.12,k.w-.25,backH-.12,.10);
  box(m.inside,k.x+k.w/2-.045,kf+kh/2,k.z,.09,kh,k.d-.20);
  box(m.inside,k.x,kf+.07,k.z,k.w-.27,.10,k.d-.20);
  // Fill the shallow taper under the sloped roof on the exposed outer side.
  for(let n=0;n<12;n++){
    const step=k.d/12,z=kz+(n+.5)*step,extra=slopeK*(z-kz);
    if(extra>.015)box(m.siding,k.x-k.w/2,ke+extra/2,z,.17,extra+.025,step+.009);
  }
  box(m.siding,k.x,kf+.42,kz,k.w,.84,.18);
  box(m.siding,k.x,kf+(kh+2.13)*.5,kz,k.w,kh-2.13,.19);
  for(const side of [-1,1]){
    box(m.wood,k.x+side*(k.w/2-.13),kf+kh/2,kz,.26,kh+.05,.27);
    box(m.wood,k.x+side*(k.w/2-.43),kf+1.48,kz,.13,1.30,.19);
    box(m.wood,k.x+side*(k.w/2-.46),kf+.30,kz-.09,.52,.33,.10);
  }
  box(m.wood,k.x,kf+.86,kz-.12,k.w-.33,.14,.67);
  box(m.wood,k.x,kf+.69,kz-.26,k.w-.48,.12,.19);
  box(m.iron,k.x+1.08,kf+1.00,kz,.34,.19,.28);
  box(m.glass,k.x+1.08,kf+1.04,kz-.155,.22,.09,.028);
  // The fascia extends in front of the booth. Mount the lettering on
  // two short hidden timber brackets ahead of that overhang: the top row
  // stays visible even from eye level across the forecourt.
  for(const side of [-1,1])box(m.wood,k.x+side*1.48,kf+2.34,kz-.23,.16,.16,.40);
  sign(3,k.x,kf+2.34,kz-.44,k.w-.44,.43,Math.PI);
  const kd=k.d+.52,kw=k.w+.42,kr=slopeK*kd,kangle=Math.atan(slopeK);
  const mid=(kRoofFront+kRoofBack)*.5;
  box(m.roofing,k.x,mid,k.z,kw,.14,kd,-kangle);
  box(m.wood,k.x,kRoofFront-.055,kz-.23,kw,.22,.16);
  box(m.wood,k.x,kRoofBack-.055,kBack+.23,kw,.22,.16);
  roofSnow(k.x,k.z,kRoofFront-(kd-k.d)*.5*slopeK,kr,kd,kw,1,Math.PI/2,true,16);
  // A continuous vertical beam joins the office and the garage facade.
  const joinX=k.x+k.w/2,joinY=Math.min(kRoofFront,bayBase+roofFront);
  box(m.wood,joinX,(joinY+kf)/2,kz-.06,.24,joinY-kf,.27);
  // Keep the illuminated string deliberately below the printed board,
  // not in front of its lettering. Both ends are fixed to the jambs.
  festoon([k.x-k.w/2+.09,kf+2.06,kz-.29],[joinX-.08,kf+2.06,kz-.29],.075,.34);
  lamp(k.x,kf+2.15,kz+.32,14,7.5,0xffd9aa,.28);
  const [kxw,kzw]=lodgePoint(...lodgeServices.rental);
  createLodgeTrader(scene,kxw,kf+.025,kzw,'rental',Math.PI);

  const tree=lodgePlan.tree,[tx,tz]=lodgePoint(tree.x,tree.z),ty=ground(tree.x,tree.z);
  addHolidayTree(scene,tx,ty,tz,tree.height,false);
  lamp(tree.x,ty+2.6,tree.z-1.6,16,10,0xffc36e,.11);
  solid(tree.x,tree.z,tree.coreWidth,tree.coreWidth);
  // No raised wooden stage. The tree stands in the snow with low snow banks
  // and a handful of presents clustered where branches hang, leaving a broad
  // open ring for players celebrating or approaching the shared tree event.
  for(let i=0;i<6;i++){
    const a=i*2.399+1.3,dist=1.45+.19*(i%3);
    const x=tree.x+Math.cos(a)*dist,z=tree.z+Math.sin(a)*dist;
    const w=.43+.075*(i%3),d=.39+.058*(i%2),h=.32+.115*(i%3),y=ground(x,z);
    box(m.gift[i%m.gift.length],x,y+h/2,z,w,h,d,0,a);
    box(m.tape,x,y+h/2,z,.065,h+.016,d+.014,0,a);
    box(m.tape,x,y+h/2,z,w+.014,h+.018,.062,0,a);
    const cx=Math.cos(a),sz=Math.sin(a);
    for(const side of [-1,1])sphere(m.tape,x+side*cx*.074,y+h+.036,z-side*sz*.074,.085,.043,.035,8);
    snowMound(x+.11,z-.12,.28,.10,a);
  }
  // Sparse local trees share the actual woodland asset batches, not separate
  // individual mesh loads. Place trunks only on dry land clear of structures.
  for(const [x,z,height,variant] of lodgePlan.landscape){
    const [X,Z]=lodgePoint(x,z),radius=height*.055+.16;
    if(surfaceHeight(X,Z)<.35||roadGap(X,Z)<height*.26+.55||collisions.blocks(X,Z,radius+.18))continue;
    solid(x,z,radius*2,radius*2);
    landscape.push({x:X,z:Z,height,variant});
  }
  // A quiet pedestrian lounge faces the tree; all benches sit outside the
  // central circulation loop. No objects at the doors or in the garage aisle.
  for(const [x,z,yaw] of lodgePlan.benches)bench(x,z,yaw);
  for(const [x,z,yaw] of lodgePlan.picnic)picnicTable(x,z,yaw);
  woodRack(lodgePlan.woodRack);
  for(const [x,z,w,d,yaw] of lodgePlan.planters)planter(x,z,w,d,yaw,x);
  for(const [x,z,h,actual] of lodgePlan.lanterns)postLantern(x,z,h,false,0,actual);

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
      postLantern(x,z,1.95,true,Math.atan2(vx,vz),side===-1);
      break;
    }
  }
  // Junction direction board, well beyond the ploughed road edge. The
  // north branch goes to the village, the east branch to the lake.
  const [jx,jz]=worldPoint(552,215);
  for(let off=6.5;off<13;off+=.35){
    const X=jx-.9,Z=jz+off,yaw=lodgeJunctionYaw;
    const c=Math.cos(yaw),s=Math.sin(yaw),faceOffset=.145;
    // Check the board itself as well as the post. Its arrows correspond
    // to the actual left (village) and right (lake) turn for arriving drivers.
    if(roadGap(X,Z)<1.4||collisions.blocks(X,Z,1.05)||
       [-1,0,1].some(t=>roadGap(X+s*faceOffset+c*t*1.42,Z+c*faceOffset-s*t*1.42)<.55))continue;
    const x=X-lodgeOrigin.x,z=Z-lodgeOrigin.z,y=ground(x,z);
    box(m.stone,x,y+.16,z,.42,.33,.42,0,yaw);
    box(m.wood,x,y+1.32,z,.18,2.52,.18,0,yaw);
    // Board faces must sit in front of the central post, not through it.
    sign(5,x+s*faceOffset,y+2.10,z+c*faceOffset,2.78,.53,yaw);
    sign(6,x+s*faceOffset,y+1.39,z+c*faceOffset,2.78,.53,yaw);
    solid(x,z,.45,.45,yaw);
    break;
  }
  // The former direct village road is closed. Keep only the northeast
  // opening for the shared junction and leave the right drive aisle unobstructed.
  for(const span of lodgePlan.fences)fence(span);
  // Small snow caps along the base of fence and building. Keep the front
  // access, rental lane and all bay exits completely unobstructed.
  for(let i=0;i<18;i++){
    const x=-22.85,z=-3.6+i*.96;
    if(fenceClear(x,z))snowMound(x,z,.30+.12*(i%3),.15+.05*Math.sin(i),i*2);
  }
  for(const x of [annex.x-annex.w/2-.17,main.x+main.w/2+.22]){
    const z=x<main.x?front:cafeFront;
    for(let i=0;i<3;i++)snowMound(x+.09*Math.sin(i*3),z-.44-i*.55,.36+.07*i,.19,i+x);
  }

  // A few sheltered string lights from the porch across the west seating
  // area, but none across the vehicle exit. Roof bulbs are the visual focus.
  for(const [x,z] of lodgePlan.festoonPoles){
    const y=ground(x,z);
    box(m.wood,x,y+1.64,z,.125,3.32,.125);
    box(m.iron,x,y+3.24,z,.19,.11,.19);
    box(m.snow,x,y+3.34,z,.22,.07,.22);
    solid(x,z,.23,.23);
    const end=x<-15?[centers[0]-bayW/2+.24,eave-.18,front+.74]:[annex.x-2.7,cafeEave+.25,cafeFront+.52];
    festoon([x,y+3.19,z],end,.48,.34);
    // Actual courtyard lighting comes from the overhead pole, not each bulb.
    const tx=x<-15?-13:-1,tz=3.0;
    cylinder(m.iron,x,y+3.12,z,.13,.06,.10,12);
    cylinder(m.bulb,x,y+3.078,z,.088,.028,.088,12);
    if(!mobile)areaLamp(x,y+3.075,z,tx,ground(tx,tz),tz,225,25,1.10);
  }

  // A pair of wide, sheltered facade lights overlap in the centre of the
  // plaza and reach the pedestrian route to the parking bay. They are aimed
  // downwards, so neither the distant lake nor the night sky gets lit up.
  function porchFlood(x,y,z,anchorZ,tx,tz,power,reach){
    tube(m.iron,[x,y,anchorZ],[x,y,z],.042,8);
    box(m.iron,x,y,z,.32,.15,.25,-.28);
    box(m.bulb,x,y-.085,z,.25,.034,.18,-.28);
    areaLamp(x,y-.10,z,tx,ground(tx,tz),tz,power,reach,1.12);
  }
  porchFlood(main.x-3.0,eave+.03,front+.75,front+.24,-10.0,2.2,195,22);
  porchFlood(annex.x+2.7,cafeEave+.03,cafeFront+.70,cafeFront+.15,3.3,3.8,220,24);
  // All shop, garage, cafe and directional boards share one atlas. Physically
  // distinct signs still keep their true aspect and printed resolution.
  const signAtlas=lodgeSignAtlas(signRequests);
  for(const [i,s] of signRequests.entries())add(signAtlas.mat,signAtlas.geometry(i,s.w,s.h),s.x,s.y,s.z,0,s.yaw);
  // Tiny source meshes are merged, so no extra draw call per bulb.
  glassModel.dispose();socketModel.dispose();
  // Geometry helpers all supply position, normal, uv and indices. For the
  // atlas planes normalize to a shared unindexed representation if necessary.
  for(const [mat,parts] of batches){
    const nonIndexed=parts.some(g=>!g.index);
    const sources=nonIndexed?parts.map(g=>g.index?g.toNonIndexed():g):parts;
    // Keep the silhouette first in each opaque batch. LOD then only changes
    // a draw range, never geometry, textures or materials on a camera turn.
    let nearCount=0,midCount=0,fullCount=0;
    if(mobile && !mat.transparent && !mat.userData.worldSign && parts.length>1){
      const size=new T.Vector3(),groups=[[],[],[]];
      for(const part of sources){
        if(!part.boundingBox)part.computeBoundingBox();
        part.boundingBox.getSize(size);
        const extent=Math.max(size.x,size.y,size.z);
        const tier=extent<.14?2:extent<.42?1:0;
        const count=part.index?.count??part.attributes.position.count;
        if(tier===0)midCount+=count;
        if(tier<2)nearCount+=count;
        fullCount+=count;
        groups[tier].push(part);
      }
      let i=0;
      for(const group of groups)for(const part of group)sources[i++]=part;
    }
    const merged=mergeGeometries(sources,false);
    if(merged){
      merged.computeBoundingSphere();
      const mesh=new T.Mesh(merged,mat);
      mesh.castShadow=mat!==m.bulb&&mat!==m.festiveGlass&&mat!==m.lens&&mat!==m.mark&&!mat.userData.worldSign&&mat!==m.glass&&mat!==m.cafeGlass;
      mesh.receiveShadow=mat!==m.bulb&&mat!==m.festiveGlass&&mat!==m.lens&&mat!==m.cafeGlass&&!mat.userData.worldSign;
      if(fullCount>midCount)distanceBatches.push({merged,counts:[fullCount,nearCount,midCount]});
      mesh.name='Base — '+(mat===m.siding?'stained timber':mat===m.stone?'stone':mat===m.roofing?'metal roof':mat===m.roofSnow?'scanned roof snow':mat===m.snow?'snow caps':mat.userData.worldSign?'service signs':'detail');
      root.add(mesh);
      if(mobile&&(mat===m.festiveGlass||mat===m.festiveSocket))closeDetails.push(mesh);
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
  const haloMat=new T.PointsMaterial({map:new T.CanvasTexture(map),size:.24,transparent:true,opacity:.30,
    vertexColors:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  root.add(new T.Points(haloG,haloMat));

  let lightingLevel=2;
  const mobileLamp=intensity=>lightingLevel>0 && (intensity>=190 || lightingLevel===2 && intensity>=80);
  function applyGraphics(options){
    lightingLevel=options.villageLights??2;
    if(mobile)for(const {light,intensity} of lightFixtures)
      light.visible=mobileLamp(intensity);
    const anisotropy=options.filtering||1,detail=!!options.detail;
    for(const entry of m.scans){
      const {mat,maps}=entry;entry.detail=detail;entry.anisotropy=anisotropy;
      // Weak phones need not fetch/upload normal maps until the user actually
      // chooses a detail preset which uses them.
      if(detail&&!entry.normal&&entry.normalName){entry.normal=texture(entry.normalName);maps.push(entry.normal);}
      const next=detail?entry.normal:null;
      if(mat.normalMap!==next){mat.normalMap=next;mat.needsUpdate=true;}
      for(const t of maps)if(t.anisotropy!==anisotropy){t.anisotropy=anisotropy;t.needsUpdate=true;}
    }
    if(m.logEnd.map.anisotropy!==anisotropy){m.logEnd.map.anisotropy=anisotropy;m.logEnd.map.needsUpdate=true;}
    setWorldSignFiltering(anisotropy);
  }
  const wideLight=({intensity,light})=>intensity>=45||light.distance>=12;
  let localLightsActive=true,closeLightsActive=true;
  function updateLighting(day,camera,dt=1/60,visitors=[]){
    updateCafeDoor(camera,dt,visitors);
    const darkness=1-day;
    if(camera){
      const far=Math.hypot(camera.position.x-lodgeOrigin.x,camera.position.z-lodgeOrigin.z);
      if(mobile){
        const band=far>(detailBand===2?78:90)?2:far>(detailBand>0?38:45)?1:0;
        if(band!==detailBand){
          detailBand=band;
          for(const batch of distanceBatches)batch.merged.setDrawRange(0,batch.counts[band]);
        }
      }
      for(const mesh of closeDetails) mesh.visible=far < (mesh.visible ? 48 : 42);
      if(closeLightsActive&&far>(mobile?43:58))closeLightsActive=false;
      else if(!closeLightsActive&&far<(mobile?36:48))closeLightsActive=true;
      if(localLightsActive&&far>(mobile?65:115))localLightsActive=false;
      else if(!localLightsActive&&far<(mobile?55:95))localLightsActive=true;
    }
    for(const fixture of lightFixtures){
      const {light,intensity,dayFloor}=fixture;
      if(mobile){
        // Keep the light count invariant across the shoreline. Switching it
        // changes program keys on every lit material, including the snow.
        light.visible=mobileLamp(intensity);
        light.intensity=localLightsActive?intensity*(dayFloor+(1-dayFloor)*darkness):0;
        continue;
      }
      light.visible=lightingLevel>0&&localLightsActive&&((lightingLevel===2&&closeLightsActive)||wideLight(fixture));
      light.intensity=intensity*(dayFloor+(1-dayFloor)*darkness);
    }
    m.bulb.emissiveIntensity=.48+.72*darkness;
    m.festiveGlass.emissiveIntensity=.42+.85*darkness;
    m.glass.emissiveIntensity=.25+1.00*darkness;
    m.cafeGlass.emissiveIntensity=.015+.065*darkness;
    haloMat.opacity=.10+.24*darkness;
  }
  // Three.js specializes the shaders for each number of point and spot lights.
  // Prepare the same combinations used by the distance switches above.
  async function prepareLighting(compile){
    if(mobile)return compile(lightingLevel);
    const saved=lightFixtures.map(({light})=>light.visible);
    try{
      for(const level of [2,1,0].filter(n=>n<=lightingLevel)){
        for(const fixture of lightFixtures)fixture.light.visible=level===2||level===1&&wideLight(fixture);
        await compile(level);
      }
    }finally{
      lightFixtures.forEach(({light},i)=>{light.visible=saved[i];});
    }
  }
  updateLighting(1);
  return {root,applyGraphics,updateLighting,prepareLighting,landscape,cafeAccess,cafeShelter,deckVehicleBounds,deckHeight(x,z){const X=x-lodgeOrigin.x,Z=z-lodgeOrigin.z;for(const profile of deckProfiles){const h=profile(X,Z);if(h!==null)return h;}return null;}};
}
