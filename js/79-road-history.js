import * as THREE from 'three';

// Old road wear, deliberately separate from dynamic player footprints.
// Metres, not UV repeats: the two lanes weave a little with curves, the
// wheel offset stays plausible, and secondary traffic comes and goes.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const band=(d,w)=>1-smooth(w*.44,w,Math.abs(d));
export function roadHistoryProfile(p){
  if(!Number.isFinite(p.gap)||p.gap>.05||p.plazaGap<=0)return {height:0,car:0,heavy:0,sled:0};
  const {along:s,across:a,route:r,radius:w}=p;
  const edge=(1-smooth(-.85,-.10,p.gap))*smooth(0,1.35,p.plazaGap)*(p.junction??1);
  const c1=w*.33+.24*Math.sin(s*.052+r*2.7)+.13*Math.sin(s*.125+r)+.16*Math.sin(s*.21+r*.65);
  const c2=-w*.32+.27*Math.sin(s*.045+r*.93)+.12*Math.sin(s*.116-r)+.14*Math.sin(s*.19-r*.74);
  const d1=a-c1,d2=a-c2;
  const carA=band(Math.abs(d1)-.79,.29+.04*Math.sin(s*.23+r))*(.50+.50*Math.sin(s*.081+r)**2)*(.72+.28*Math.sin(s*.29-r)**2);
  const carB=band(Math.abs(d2)-.76,.28+.035*Math.sin(s*.19-r))*(.44+.56*Math.sin(s*.067+r*1.41)**2)*(.72+.28*Math.sin(s*.26+r)**2);
  const car=Math.max(carA,carB);
  const heavyCenter=w*.13+.48*Math.sin(s*.042+r*2.1);
  const heavy=band(Math.abs(a-heavyCenter)-.91,.37)*smooth(.12,.77,Math.sin(s*.055+r*2.13))*(r===0?.37:1);
  const sledCenter=.38*Math.sin(s*.072+r*3.1)+.26*Math.sin(s*.031-r)+.09;
  const sledFade=smooth(-.2,.65,Math.sin(s*.098+r*.55))*(r===0?1:.40);
  const snowmobile=band(a-sledCenter,.29)*sledFade;
  const skis=Math.max(band(a-sledCenter-.49,.11),band(a-sledCenter+.49,.11))*sledFade;
  // Real wide depressions and the small snow ridges left between wheels.
  // The finest tread grooves themselves are sampled by the scan shader.
  const rut=Math.max(car*.044,heavy*.058,snowmobile*.031,skis*.014);
  const ridges=Math.max(band(Math.abs(d1)-1.12,.15),band(Math.abs(d2)-1.08,.14))*.018;
  return {height:edge*(.043-rut+ridges),car:car*edge,heavy:heavy*edge,sled:snowmobile*edge};
}

export function createRoadHistory(clearance,{loadScans=true}={}){
  const {size,keys}=clearance.roadCells();
  const cells=keys.map(k=>k.split(',').map(Number));
  const minX=Math.min(...cells.map(c=>c[0]))*size,minZ=Math.min(...cells.map(c=>c[1]))*size;
  const width=(Math.max(...cells.map(c=>c[0]))+1)*size-minX,height=(Math.max(...cells.map(c=>c[1]))+1)*size-minZ;
  // Sparse metre-space texture. The first rows are a 12 m tile address
  // table, then only blocks containing actual road texels. This avoids
  // allocating a full rectangular float atlas for mostly untouched fields,
  // and needs no additional sampler (important on mobile GPUs).
  const mapWidth=width/size,mapHeight=height/size,atlasWidth=Math.max(512,mapWidth);
  const blockArea=size*size,blocks=[];
  for(const [cx,cz] of cells){
    const data=new Float32Array(blockArea*4);let used=false;
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=cx*size+i,z=cz*size+j,p=clearance.roadProjection(x+.5,z+.5);
      if(p.gap>1.0||p.plazaGap<=.40||!Number.isFinite(p.along))continue;
      used=true;const k=(j*size+i)*4;
      data.set([p.across,p.along,p.angle,256*(p.route+1)+2*Math.round(p.radius*10)+.98*p.junction],k);
    }
    if(used)blocks.push({x:cx-minX/size,z:cz-minZ/size,data});
  }
  const first=mapHeight*atlasWidth,atlasHeight=Math.ceil((first+blocks.length*blockArea)/atlasWidth);
  const data=new Float32Array(atlasWidth*atlasHeight*4);
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i],start=first+i*blockArea;
    data[(b.z*atlasWidth+b.x)*4]=start+1;data.set(b.data,start*4);
  }
  const lookup=new THREE.DataTexture(data,atlasWidth,atlasHeight,THREE.RGBAFormat,THREE.FloatType);
  lookup.minFilter=lookup.magFilter=THREE.NearestFilter;lookup.generateMipmaps=false;lookup.needsUpdate=true;
  const placeholder=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
  placeholder.needsUpdate=true;
  const uniforms={
    roadHistoryCoords:{value:lookup},roadHistoryBounds:{value:new THREE.Vector4(minX,minZ,width,height)},
    roadHistoryLayout:{value:new THREE.Vector4(atlasWidth,atlasHeight,size,mapHeight)},
    roadHistoryScan:{value:placeholder},roadHistoryReady:{value:0},
  };
  if(loadScans&&typeof document!=='undefined'&&typeof document.createElementNS==='function'){
    new THREE.TextureLoader().load(new URL('../assets/graphics/materials/road-history-scans.webp?v=terrain3',import.meta.url).href,tex=>{
      tex.colorSpace=THREE.NoColorSpace;tex.wrapS=THREE.ClampToEdgeWrapping;tex.wrapT=THREE.RepeatWrapping;
      tex.anisotropy=4;tex.needsUpdate=true;uniforms.roadHistoryScan.value=tex;uniforms.roadHistoryReady.value=1;placeholder.dispose();
    },undefined,error=>console.warn('Не загрузились сканы колеи:',error));
  }
  return uniforms;
}
// CPU decoder for tests and terrain diagnostics; the shader uses the same
// integer addressing (float stores the exact linear index).
export function roadCoordTexel(uniforms,x,z){
  const [minX,minZ,w,h]=uniforms.roadHistoryBounds.value.toArray();
  const [aw,,s]=uniforms.roadHistoryLayout.value.toArray(),data=uniforms.roadHistoryCoords.value.image.data;
  const u=Math.floor(x-minX),v=Math.floor(z-minZ);
  if(u<0||v<0||u>=w||v>=h)return null;
  const address=data[(Math.floor(v/s)*aw+Math.floor(u/s))*4];
  if(address<1)return null;
  const k=(address-1+(v%s)*s+u%s)*4;return data.subarray(k,k+4);
}

export const roadHistoryGLSL=`
uniform sampler2D roadHistoryCoords,roadHistoryScan;
uniform vec4 roadHistoryBounds;
uniform vec4 roadHistoryLayout;
uniform float roadHistoryReady;
float oldBand(float d,float w){return 1.-smoothstep(w*.44,w,abs(d));}
vec4 oldRoadWear(vec2 world,vec2 dx,vec2 dy,float pack){
  vec2 local=world-roadHistoryBounds.xy;
  ivec2 cell=ivec2(floor(local));
  float farFade=1.-smoothstep(.20,.75,max(length(dx),length(dy)));
  if(pack<.35||farFade<.002||any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(roadHistoryBounds.zw))))return vec4(0.);
  int tileSize=int(roadHistoryLayout.z),atlasWidth=int(roadHistoryLayout.x);
  ivec2 tile=cell/tileSize,sub=cell-tile*tileSize;
  int address=int(texelFetch(roadHistoryCoords,tile,0).r);
  if(address<1)return vec4(0.);
  int k=address-1+sub.y*tileSize+sub.x;
  vec4 p=texelFetch(roadHistoryCoords,ivec2(k%atlasWidth,k/atlasWidth),0);
  if(p.w<256.)return vec4(0.);
  float r=floor(p.w/256.)-1.,w=floor(mod(p.w,256.)*.5)*.1;
  float junction=clamp(fract(p.w)/.98,0.,1.);
  vec2 t=vec2(cos(p.z),sin(p.z)),n=vec2(t.y,-t.x),off=fract(local)-.5;
  float s=p.y+dot(off,t),a=p.x+dot(off,n);
  float edge=(1.-smoothstep(w-.85,w-.1,abs(a)))*smoothstep(.35,.91,pack)*junction*farFade;
  if(edge<.002)return vec4(0.);
  float c1=w*.33+.24*sin(s*.052+r*2.7)+.13*sin(s*.125+r)+.16*sin(s*.21+r*.65);
  float c2=-w*.32+.27*sin(s*.045+r*.93)+.12*sin(s*.116-r)+.14*sin(s*.19-r*.74);
  float d1=abs(a-c1)-.79,d2=abs(a-c2)-.76;
  float carA=oldBand(d1,.29+.04*sin(s*.23+r))*(.50+.50*pow(abs(sin(s*.081+r)),2.))*(.72+.28*pow(abs(sin(s*.29-r)),2.));
  float carB=oldBand(d2,.28+.035*sin(s*.19-r))*(.44+.56*pow(abs(sin(s*.067+r*1.41)),2.))*(.72+.28*pow(abs(sin(s*.26+r)),2.));
  float car=max(carA,carB),wheel=carA>carB?d1:d2;
  float hd=abs(a-w*.13-.48*sin(s*.042+r*2.1))-.91;
  float heavy=oldBand(hd,.37)*smoothstep(.12,.77,sin(s*.055+r*2.13))*mix(.37,1.,step(.5,r));
  float sc=.38*sin(s*.072+r*3.1)+.26*sin(s*.031-r)+.09;
  float sledFade=smoothstep(-.2,.65,sin(s*.098+r*.55))*mix(1.,.40,step(.5,r));
  float sled=oldBand(a-sc,.29)*sledFade;
  float skis=max(oldBand(a-sc-.49,.105),oldBand(a-sc+.49,.105))*sledFade;
  // Separate scans, at physical scale. Mirror one wheel and break the
  // contrast with slow changes in wear; never tile an entire road picture.
  float carScan=.55,heavyScan=.55,grit=.5;
  if(roadHistoryReady>.5){
    vec2 cd=vec2(dot(dx,n)/.44,-dot(dx,t)/1.46),ce=vec2(dot(dy,n)/.44,-dot(dy,t)/1.46);
    vec2 hd1=vec2(dot(dx,n)/.74,-dot(dx,t)/1.8),he=vec2(dot(dy,n)/.74,-dot(dy,t)/1.8);
    carScan=textureGrad(roadHistoryScan,vec2(clamp(.5+wheel/.44,.001,.999),-s/1.46+r*.39),cd,ce).r;
    heavyScan=textureGrad(roadHistoryScan,vec2(clamp(.5+hd/.74,.001,.999),-s/1.8+r*.17),hd1,he).g;
    grit=textureGrad(roadHistoryScan,vec2(fract(a*.36+r*.41),-s*.49),vec2(dot(dx,n)*.36,-dot(dx,t)*.49),vec2(dot(dy,n)*.36,-dot(dy,t)*.49)).b;
  }
  // Old sled marks are broken by snow, with two narrow smooth ski lines.
  float lugs=.25+.75*smoothstep(.34,.75,.5+.5*cos(s*74.+sin(a*23.)*.32));
  // A tire print is narrower than its accumulated snow rut. Avoid producing
  // dark painted rails: broad compression and sharper residual tread are separate.
  float tireCore=oldBand(wheel,.205+.025*sin(s*.27+r));
  float truckCore=oldBand(hd,.31);
  float tread=pow(smoothstep(.12,.87,carScan),.83);
  float truck=pow(smoothstep(.10,.90,heavyScan),.82);
  float eroded=.37+.63*smoothstep(.13,.82,.5+.5*sin(s*.19+r*1.72+sin(s*.052)*1.5));
  float pattern=max(max(car*(.14+.93*tireCore*tread*eroded),heavy*(.18+.86*truckCore*truck)),max(sled*(.18+.75*lugs),skis*.55));
  float compression=max(max(car,heavy),max(sled,skis));
  float slick= compression*smoothstep(.28,.78,.5+.5*sin(s*.105+r*2.7+sin(a*.71)*.73))*(1.-.52*min(1.,pattern));
  return vec4(pattern*edge,compression*edge,(grit-.5)*edge,slick*edge);
}
`;
