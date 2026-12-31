import * as THREE from 'three';
import { mobile } from './66-mobile.js';
import { contactBounds, previousContact, skiYaw } from './60-snowmobile-contact.js?v=book1';

// World-space imprint lookup. Each occupied 8m tile has 64 one-metre cells,
// each holding only a handful of nearby contact records. The shader samples
// the original 2K scans directly on the terrain, including the actual rut
// floor and the road surface. A separate multiply pass shares surface geometry.
// The downloaded PBR snow never depends on this pass compiling.
const TILE=8, SIDE=8, REFS=8, INDEX_WIDTH=SIDE*SIDE*REFS/4;
const TILE_LIMIT=192, RECORD_LIMIT=4096, RECORD_WIDTH=256, RECORD_TEXELS=4;
const RECORD_ROWS=RECORD_LIMIT*RECORD_TEXELS/RECORD_WIDTH;
// The 512 × 2048 scan has ~96 bars down its long axis (21 px per lug).
// Mapping all of it to 24 lugs collapsed four ribs into each model pitch.
export const TREAD_PITCH=.078, SCAN_REPEAT=TREAD_PITCH*96;
export const IMPRINT_LIFE=620;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=(v,m)=>((v%m)+m)%m;
function dataTexture(array,w,h,type){
  const t=new THREE.DataTexture(array,w,h,THREE.RGBAFormat,type);
  t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;
  t.needsUpdate=true;return t;
}
function neutral(rgba){
  const t=dataTexture(new Uint8Array(rgba),1,1,THREE.UnsignedByteType);
  t.wrapT=THREE.RepeatWrapping;return t;
}

function trackScans(loadScans){
  const scanColor=neutral([244,244,244,255]),scanBump=neutral([128,128,128,255]);
  scanColor.colorSpace=THREE.SRGBColorSpace;
  const uniforms={
    imprintClock:{value:0},
    imprintColor:{value:scanColor},imprintBump:{value:scanBump},
    imprintReady:{value:0},
  };
  if(loadScans&&typeof document!=='undefined'&&typeof document.createElementNS==='function'){
    const loader=new THREE.TextureLoader();
    const load=(file,onLoad)=>loader.load(new URL('../assets/graphics/snowmobile/'+file+'?v=scanrestore1',import.meta.url).href,onLoad,undefined,
      error=>console.warn('Не загрузился оригинальный скан следа:',file,error));
    load('track-color.webp',tex=>{
      tex.colorSpace=THREE.SRGBColorSpace;tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=mobile?1:4;tex.needsUpdate=true;
      uniforms.imprintColor.value=tex;uniforms.imprintReady.value=1;scanColor.dispose();
    });
    if(!mobile)load('track-bump.webp',tex=>{
      tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true;
      uniforms.imprintBump.value=tex;scanBump.dispose();
    });
  }
  return uniforms;
}

// The phone already has the exact contact mesh. Draw only these small
// patches, not a second copy of every 32x32 terrain sector the sled crossed.
// One filtered colour scan replaces the eight-record spatial search.
function contactOverlay(uniforms){
  let mesh=null;
  function bindSurface(source){
    if(!source.geometry.getAttribute('snowContact'))return null;
    mesh=source;
    const material=new THREE.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,depthTest:true,depthFunc:THREE.EqualDepth,
      blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,
      blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,
      blendEquationAlpha:THREE.AddEquation,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      toneMapped:false,
      vertexShader:`
        uniform float imprintClock;
        attribute vec4 snowContact;
        varying vec4 mark;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){
          #include <begin_vertex>
          #include <project_vertex>
          #include <logdepthbuf_vertex>
          float age=max(0.,imprintClock-snowContact.w);
          float strength=(1.-smoothstep(198.4,620.,age))*(1.-smoothstep(16.,40.,-mvPosition.z));
          // Premultiply UVs so untouched neighbours do not distort tread phase.
          float belt=max(0.,snowContact.z)*strength;
          mark=vec4(snowContact.xy*belt,belt,max(0.,-snowContact.z)*strength);
        }`,
      fragmentShader:`
        uniform sampler2D imprintColor;
        uniform float imprintReady;
        varying vec4 mark;
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          vec2 uv=mark.xy/max(mark.z,.0001);
          vec4 pixel=texture2D(imprintColor,vec2(uv.x,uv.y/${SCAN_REPEAT.toFixed(5)}));
          float grooves=pixel.a*smoothstep(.018,.185,.91-dot(pixel.rgb,vec3(.2126,.7152,.0722)));
          float shade=mark.z*(.027+grooves*.26*imprintReady)+mark.w*.063;
          gl_FragColor=vec4(vec3(1.)-shade*vec3(1.,.88,.71),1.);
        }`
    });
    const overlay=new THREE.Mesh(source.geometry,material);
    overlay.name='Следы на примятом снегу';overlay.renderOrder=-5;
    source.add(overlay);
    return overlay;
  }
  return {
    uniforms,bindSurface,contactOnly:true,
    advance(time){uniforms.imprintClock.value=time;},
    reset(){uniforms.imprintClock.value=0;},
    flush(){},
    get count(){return mesh?.userData.snowCells??0;},
  };
}

export function createSnowImprints(area,{loadScans=true}={}){
  const uniforms=trackScans(loadScans);
  if(mobile&&loadScans)return contactOverlay(uniforms);
  const ox=Math.floor(area.west/TILE)*TILE,oz=Math.floor(area.north/TILE)*TILE;
  const w=Math.ceil((area.east-ox)/TILE)+1,h=Math.ceil((area.south-oz)/TILE)+1;
  const lookupData=new Uint8Array(w*h*4),indexData=new Float32Array(INDEX_WIDTH*TILE_LIMIT*4);
  const recordData=new Float32Array(RECORD_WIDTH*RECORD_ROWS*4);
  const lookup=dataTexture(lookupData,w,h,THREE.UnsignedByteType);
  const indices=dataTexture(indexData,INDEX_WIDTH,TILE_LIMIT,THREE.FloatType);
  const records=dataTexture(recordData,RECORD_WIDTH,RECORD_ROWS,THREE.FloatType);
  Object.assign(uniforms,{
    imprintLookup:{value:lookup},imprintIndices:{value:indices},imprintRecords:{value:records},
    imprintGrid:{value:new THREE.Vector4(ox,oz,w,h)}
  });
  const tiles=new Map(),free=[],liveRecords=new Array(RECORD_LIMIT);
  for(let i=0;i<TILE_LIMIT;i++)free.push(TILE_LIMIT-1-i);
  const dirtyLookup=new Set(),dirtyIndices=new Set(),dirtyRecords=new Set();
  const surfaces=[],materials=new Map();
  let next=0,serial=0,count=0,lastSweep=0;
  const tileKey=(x,z)=>z*w+x;
  function retireTile(tile){
    if(!tile.active)return;
    tile.active=false;tiles.delete(tile.key);
    lookupData[tile.key*4]=0;dirtyLookup.add(tile.z);
    const start=tile.slot*INDEX_WIDTH*4;
    indexData.fill(0,start,start+INDEX_WIDTH*4);dirtyIndices.add(tile.slot);
    free.push(tile.slot);
  }
  function tileAt(tx,tz){
    const key=tileKey(tx,tz);
    let tile=tiles.get(key);
    if(tile){tile.touched=serial;return tile;}
    if(!free.length){
      let oldest;
      for(const candidate of tiles.values())if(!oldest||candidate.touched<oldest.touched)oldest=candidate;
      if(oldest)retireTile(oldest);
    }
    const slot=free.pop();
    tile={key,x:tx,z:tz,slot,active:true,refs:0,touched:serial};
    tiles.set(key,tile);lookupData[key*4]=slot+1;dirtyLookup.add(tz);
    return tile;
  }
  function removeRecord(slot){
    const record=liveRecords[slot];if(!record)return;
    liveRecords[slot]=null;count--;
    for(const entry of record.cells){
      const {tile,cell}=entry;if(!tile.active)continue;
      const start=tile.slot*INDEX_WIDTH*4+cell*REFS;
      for(let j=0;j<REFS;j++)if(indexData[start+j]===slot+1){
        // Keep the list contiguous so the shader can terminate at the first 0.
        for(let k=j;k<REFS-1;k++)indexData[start+k]=indexData[start+k+1];
        indexData[start+REFS-1]=0;tile.refs--;dirtyIndices.add(tile.slot);break;
      }
      if(tile.refs===0)retireTile(tile);
    }
  }
  function addToCell(tile,cell,record,slot){
    const start=tile.slot*INDEX_WIDTH*4+cell*REFS;
    let j=0;while(j<REFS&&indexData[start+j]>0)j++;
    if(j===REFS){
      // A frequently driven junction needs only the most recent contacts.
      // Their shadows are combined by max, never stacked into a black stain.
      for(let k=0;k<REFS-1;k++)indexData[start+k]=indexData[start+k+1];
      j=REFS-1;
    }else tile.refs++;
    indexData[start+j]=slot+1;dirtyIndices.add(tile.slot);
    record.cells.push({tile,cell});
  }
  function stamp(x,z,yaw,steer=0,distance=0,kind='vehicle',loaded=false,previous=null){
    if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(yaw))return;
    const sled=kind==='sled';
    previous=previousContact(x,z,previous);
    const bounds=contactBounds(x,z,yaw,kind,previous);
    // Only the thin segment between two centres contributes to the overlay.
    // Avoid evicting valid earlier tread samples with future empty AABBs.
    if(previous&&!sled){
      bounds.minX=Math.max(bounds.minX,Math.min(previous.x,x)-1.24);
      bounds.maxX=Math.min(bounds.maxX,Math.max(previous.x,x)+1.24);
      bounds.minZ=Math.max(bounds.minZ,Math.min(previous.z,z)-1.24);
      bounds.maxZ=Math.min(bounds.maxZ,Math.max(previous.z,z)+1.24);
    }
    const minX=clamp(Math.floor(bounds.minX-ox),0,w*TILE-1),maxX=clamp(Math.floor(bounds.maxX-ox),0,w*TILE-1);
    const minZ=clamp(Math.floor(bounds.minZ-oz),0,h*TILE-1),maxZ=clamp(Math.floor(bounds.maxZ-oz),0,h*TILE-1);
    if(bounds.maxX<ox||bounds.minX>=ox+w*TILE||bounds.maxZ<oz||bounds.minZ>=oz+h*TILE)return;
    const slot=next;next=(next+1)%RECORD_LIMIT;removeRecord(slot);
    serial++;
    const record={born:uniforms.imprintClock.value,cells:[]};
    liveRecords[slot]=record;count++;
    const start=slot*RECORD_TEXELS*4;
    const twin=kind==='utility';
    const a=skiYaw(steer,twin?0:1),b=skiYaw(steer,-1);
    recordData.set([x,z,Math.sin(yaw),Math.cos(yaw),
      wrap(distance,SCAN_REPEAT),record.born,sled?2:twin?1.25:1,loaded?1:0,
      Math.sin(a),Math.cos(a),Math.sin(b),Math.cos(b),
      previous?.x??x,previous?.z??z,Math.sin(previous?.yaw??yaw),Math.cos(previous?.yaw??yaw)],start);
    dirtyRecords.add(Math.floor(slot*RECORD_TEXELS/RECORD_WIDTH));
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++){
      const tx=Math.floor(i/TILE),tz=Math.floor(j/TILE);
      addToCell(tileAt(tx,tz),(j%TILE)*SIDE+i%TILE,record,slot);
    }
  }
  function advance(value){
    uniforms.imprintClock.value=value;
    if(value-lastSweep<2)return;lastSweep=value;
    for(let i=0;i<RECORD_LIMIT;i++)if(liveRecords[i]&&value-liveRecords[i].born>=IMPRINT_LIFE+.01)removeRecord(i);
  }
  function upload(tex,rows,stride){
    if(!rows.size)return;
    // Three r180 supports partial DataTexture row updates. Several stamps in
    // the same frame are coalesced, and no bytes are uploaded while idle.
    for(const row of rows)tex.addUpdateRange(row*stride,stride);
    rows.clear();tex.needsUpdate=true;
  }
  function intersects(bounds){
    if(!bounds)return tiles.size>0;
    for(const tile of tiles.values()){
      const x=ox+tile.x*TILE,z=oz+tile.z*TILE;
      if(x+TILE>=bounds.min.x&&x<=bounds.max.x&&z+TILE>=bounds.min.z&&z<=bounds.max.z)return true;
    }
    return false;
  }
  function bindSurface(source,packed=false){
    const base=source.material;
    const key=[packed,!!base.polygonOffset,base.polygonOffsetFactor,base.polygonOffsetUnits,base.side].join(':');
    let mat=materials.get(key);
    if(!mat){
      mat=new THREE.ShaderMaterial({
        uniforms:{...uniforms, imprintFogDensity:{value:0}},
        vertexShader:packed==="terrain"?snowImprintVertexGLSL.replace("varying vec2 imprintWorld;","attribute float snowPacked; varying float imprintPacking; varying vec2 imprintWorld;").replace("imprintWorld=position.xz;","imprintWorld=position.xz; imprintPacking=snowPacked;"):snowImprintVertexGLSL,
        fragmentShader:snowImprintOverlayGLSL(packed),
        transparent:true,depthWrite:false,depthTest:true,depthFunc:THREE.EqualDepth,
        // Multiplication changes only the already rendered snow colour;
        // it cannot replace the original map, normal map or roughness.
        blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,
        blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,
        blendEquationAlpha:THREE.AddEquation,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
        polygonOffset:!!base.polygonOffset,polygonOffsetFactor:base.polygonOffsetFactor,
        polygonOffsetUnits:base.polygonOffsetUnits,side:base.side,toneMapped:false,
      });
      materials.set(key,mat);
    }
    const overlay=new THREE.Mesh(source.geometry,mat);
    overlay.name='Отметки гусениц и корыта — отдельный слой';
    overlay.renderOrder=-5;
    overlay.frustumCulled=source.frustumCulled;
    overlay.layers.mask=source.layers.mask;
    // The deformation batch changes its drawRange and vertices in place;
    // the child sees those changes at once, with precisely the same depth.
    overlay.castShadow=overlay.receiveShadow=false;
    overlay.onBeforeRender=(renderer,scene)=>{
      mat.uniforms.imprintFogDensity.value=scene.fog?.density??0;
    };
    let bounds=null;
    if(source.frustumCulled&&!source.userData.travelWarmup){
      if(!source.geometry.boundingBox)source.geometry.computeBoundingBox();
      bounds=source.geometry.boundingBox;
    }
    overlay.visible=intersects(bounds);
    source.add(overlay);
    surfaces.push({overlay,bounds});
    return overlay;
  }
  function syncSurfaces(){
    for(const {overlay,bounds} of surfaces)overlay.visible=intersects(bounds);
  }
  function flush(){
    // Visibility changes only when occupied tiles are created or retired.
    if(dirtyLookup.size)syncSurfaces();
    upload(lookup,dirtyLookup,w*4);upload(indices,dirtyIndices,INDEX_WIDTH*4);upload(records,dirtyRecords,RECORD_WIDTH*4);
  }
  function reset(){
    for(const tile of [...tiles.values()])retireTile(tile);
    liveRecords.fill(null);count=next=serial=lastSweep=0;uniforms.imprintClock.value=0;
    recordData.fill(0);for(let i=0;i<RECORD_ROWS;i++)dirtyRecords.add(i);
    flush();
  }
  return {uniforms,stamp,advance,flush,reset,bindSurface,get count(){return count;},get activeTiles(){return tiles.size;}};
}

// Keep these masks consistent with the physical contact footprints. The scan
// contributes its real colour/height structure at its native resolution;
// the downloaded straight treads stay distinct from the smooth ski grooves.
export const snowImprintGLSL=`
uniform sampler2D imprintLookup;
uniform sampler2D imprintIndices;
uniform sampler2D imprintRecords;
uniform sampler2D imprintColor;
uniform sampler2D imprintBump;
uniform vec4 imprintGrid;
uniform float imprintClock;
uniform float imprintReady;

float imprintRect(float x,float z,float w,float back,float front,float edge,float endEdge){
  return (1.-smoothstep(w-edge*.4,w+edge,abs(x)))*
    smoothstep(back-endEdge,back+endEdge,z)*(1.-smoothstep(front-endEdge,front+endEdge,z));
}
vec4 imprintRecord(float ref,float column){
  float n=(ref-1.)*4.+column;
  return texture2D(imprintRecords,vec2((mod(n,256.)+.5)/256.,(floor(n/256.)+.5)/64.));
}
// The scans are almost white in RGB and centred on .5 in the height map.
// Use their local contrast as a material change, not their white background.
float imprintScan(vec2 uv,float pixel){
  // Explicit gradients: neighbours can belong to different contact records,
  // so implicit derivatives would select a wildly overblurred mip level.
  vec2 du=vec2(max(.00001,pixel*.52),0.),dv=vec2(0.,max(.00001,pixel/${SCAN_REPEAT.toFixed(5)}));
  vec4 c=textureGrad(imprintColor,uv,du,dv);
  float grey=dot(c.rgb,vec3(.2126,.7152,.0722));
  float relief=textureGrad(imprintBump,uv,du,dv).r;
  // Midtones of the nearly white albedo are ~0.88 in linear space.
  // Read only the scanned grooves. A diffuse white source is neutral.
  float grooves=smoothstep(.018,.185,.91-grey);
  float crevice=smoothstep(.015,.16,.50-relief);
  return c.a*clamp(grooves*.79+crevice*.35,0.,1.);
}
float imprintTread(float phase,float pixel){
  // Fallback only: one set of straight transverse ribs, never over the real scan.
  float v=fract(phase/.078);
  float softness=clamp(pixel/.078*.43,.045,.30);
  return (1.-smoothstep(.15-softness,.15+softness,abs(v-.5)))*(1.-smoothstep(.045,.13,pixel));
}
// A ski slides; it does not print individual copies of its sole. Join the
// two consecutive real ski centres, with rounded ends and no tread pattern.
// The roughness is fixed in world coordinates, so it never jumps per sample.
vec2 imprintCentre(vec4 pose,float r,float f){
  return pose.xy+vec2(pose.w,-pose.z)*r+pose.zw*f;
}
// One continuous piece of the centre track between successive rear-contact
// samples. Select the nearest piece at joints, never overlay several tread
// phases on top of each other in turns.
vec4 imprintTrack(vec2 p,vec4 pose,vec4 previous,vec4 data,float pixel,float packedSurface,float grain){
  bool twin=data.z>1.125;
  float scaleZ=twin?.96:1.09;
  vec2 a=imprintCentre(previous,0.,-.38*scaleZ),b=imprintCentre(pose,0.,-.38*scaleZ);
  float endPhase=data.x-.38*scaleZ;
  if(length(b-a)<.001){
    a=imprintCentre(pose,0.,-1.13*scaleZ);b=imprintCentre(pose,0.,.37*scaleZ);endPhase=data.x+.37*scaleZ;
  }
  vec2 axis=b-a;float len=max(.001,length(axis));vec2 direction=axis/len;
  vec2 delta=p-a;float along=dot(delta,direction);
  float directionSign=dot(direction,pose.zw)<0.?-1.:1.;
  float lateral=dot(delta,vec2(direction.y,-direction.x))*directionSign;
  float aa=clamp(pixel*.4,.005,.045);
  if(twin)lateral=(abs(lateral)-.222)*1.237;
  // Soft, irregular lips rather than the edge of a drawn stripe.
  float edgeDistance=abs(lateral)+(grain-.5)*.045;
  float mask=(1.-smoothstep(.177-aa,.285+aa,edgeDistance))*
    smoothstep(-.12,-.025,along)*(1.-smoothstep(len+.025,len+.12,along));
  if(mask<.001)return vec4(0.,-100.,0.,0.);
  float phase=endPhase+(along-len)*directionSign;
  float scan=imprintReady>.5?imprintScan(vec2(.54+lateral*.52,phase/${SCAN_REPEAT.toFixed(5)}),pixel):0.;
  float fallback=imprintReady>.5?0.:imprintTread(phase,pixel)*.21;
  // The terrain already depresses beneath the track on soft snow.
  // Only narrow crevice shading remains in this separate material pass.
  float value=mask*(mix(.018,.026,packedSurface)+scan*.30+fallback*.64)*(.85+.22*grain);
  float outside=max(max(-along,along-len),0.);
  float score=-abs(lateral)-outside*4.;
  return vec4(value,score,mask,0.);
}
float imprintStrokeDistance(vec2 p,vec2 a,vec2 b){
  vec2 ab=b-a;
  return length(p-a-ab*clamp(dot(p-a,ab)/max(dot(ab,ab),.00000001),0.,1.));
}
float imprintHash(vec2 v){
  vec3 p=fract(vec3(v.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float imprintGrain(vec2 sw){
  vec2 p=sw*18.,i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(imprintHash(i),imprintHash(i+vec2(1.,0.)),f.x),
    mix(imprintHash(i+vec2(0.,1.)),imprintHash(i+vec2(1.,1.)),f.x),f.y);
}
float imprintSki(vec2 p,vec4 pose,vec4 previous,vec2 angle,float side,float packedSurface,float pixel,float grain){
  float f=side==0.?.912:1.0355;
  vec2 a=imprintCentre(previous,side*.45,f),b=imprintCentre(pose,side*.45,f);
  if(length(b-a)<.001){
    vec2 direction=vec2(pose.z*angle.y+pose.w*angle.x,pose.w*angle.y-pose.z*angle.x);
    a-=direction*.34;b+=direction*.56;
  }
  float d=imprintStrokeDistance(p,a,b)*(side==0.?.71:1.)+(grain-.5)*.014;
  float aa=clamp(pixel*.4,.005,.042);
  float body=1.-smoothstep(.052-aa,.119+aa,d);
  float keel=1.-smoothstep(.012-aa*.35,.044+aa*.35,d);
  float edge=1.-smoothstep(.008,.04,abs(d-.072));
  return body*(mix(.023,.037,packedSurface)+keel*.038+edge*.013+grain*.011);
}
float imprintHull(vec2 p,vec4 pose,vec4 previous,float loaded,float pixel,float grain){
  vec2 a=previous.xy,b=pose.xy;
  bool first=length(b-a)<.001;
  if(first){a-=pose.zw*.70;b+=pose.zw*.56;}
  float d=imprintStrokeDistance(p,a,b)+(grain-.5)*.025;
  float aa=clamp(pixel*.4,.006,.05);
  float base=1.-smoothstep(.34-aa,.45+aa,d);
  float runners=0.;
  for(int s=0;s<2;s++){
    float r=s==0?.30:-.30;
    vec2 c=imprintCentre(previous,r,0.),e=imprintCentre(pose,r,0.);
    if(first){c-=pose.zw*.70;e+=pose.zw*.56;}
    float runner=imprintStrokeDistance(p,c,e);
    runners=max(runners,1.-smoothstep(.019-aa*.3,.056+aa*.3,runner));
  }
  // Plastic tub: one continuous flattened strip, with shallower skid grooves.
  return (base*(.036+grain*.015)+runners*.048)*(.95+loaded*.26);
}
vec3 snowImprintShade(vec2 sw,float packedSurface){
  float pixel=max(length(dFdx(sw)),length(dFdy(sw)));
  vec2 grid=(sw-imprintGrid.xy)/8.;
  vec2 tile=floor(grid);
  if(any(lessThan(tile,vec2(0.)))||any(greaterThanEqual(tile,imprintGrid.zw)))return vec3(1.);
  float slot=floor(texture2D(imprintLookup,(tile+.5)/imprintGrid.zw).r*255.+.5)-1.;
  if(slot<0.)return vec3(1.);
  vec2 cell=floor(fract(grid)*8.);
  float cellIndex=cell.y*8.+cell.x;
  vec4 first=texture2D(imprintIndices,vec2((cellIndex*2.+.5)/128.,(slot+.5)/192.));
  if(first.x<.5)return vec3(1.);
  vec4 second=first.w>.5?texture2D(imprintIndices,vec2((cellIndex*2.+1.5)/128.,(slot+.5)/192.)):vec4(0.);
  float shade=0.,trackShade=0.,trackScore=-100.,grain=imprintGrain(sw);
  grain=mix(grain,.5,smoothstep(.02,.1,pixel));
  for(int n=0;n<8;n++){
    float ref=n<4?first[n]:second[n-4];
    if(ref<.5)break;
    vec4 pose=imprintRecord(ref,0.);
    vec2 d=sw-pose.xy;
    float r=d.x*pose.w-d.y*pose.z, f=d.x*pose.z+d.y*pose.w;
    if(dot(d,d)>10.0)continue;
    vec4 data=imprintRecord(ref,1.);
    float fade=1.-smoothstep(198.4,620.,max(0.,imprintClock-data.y));
    if(fade<.005)continue;
    float value=0.;
    vec4 previous=imprintRecord(ref,3.);
    if(data.z<1.5){
      vec4 track=imprintTrack(sw,pose,previous,data,pixel,packedSurface,grain);
      if(track.z>.001&&track.y>trackScore){trackScore=track.y;trackShade=track.x*fade;}
      vec4 angles=imprintRecord(ref,2.);
      if(data.z>1.125){
        value=imprintSki(sw,pose,previous,angles.xy,0.,packedSurface,pixel,grain);
      }else{
        value=max(value,imprintSki(sw,pose,previous,angles.xy,1.,packedSurface,pixel,grain));
        value=max(value,imprintSki(sw,pose,previous,angles.zw,-1.,packedSurface,pixel,grain));
      }
    }else{
      value=imprintHull(sw,pose,previous,data.w,pixel,grain);
    }
    shade=max(shade,value*fade);
  }
  // No opaque layer, no white paint: the snow's own colour, lighting, fog
  // and geometry remain visible through each compressed material change.
  // Cool ambient crevice shadow, not a black/grey layer covering the
  // sculpted snow and its existing lighting. A fresh mark is still
  // readable on packed snow; loose ground has physical depression too.
  return vec3(1.)-clamp(max(shade,trackShade),0.,.32)*vec3(1.0,.88,.71);
}
`;

// The base terrain uses the Three standard projection. Use the same chunk,
// same vertices, same polygon offset and EqualDepth: only the visible surface
// (not covered objects, ice, nor buried terrain under a road) receives marks.
export const snowImprintVertexGLSL=`
varying vec2 imprintWorld;
varying float imprintViewDepth;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  imprintWorld=position.xz;
  #include <begin_vertex>
  #include <project_vertex>
  imprintViewDepth=-mvPosition.z;
  #include <logdepthbuf_vertex>
}
`;
export const snowImprintOverlayGLSL=packed=>`
${packed==="terrain"?"varying float imprintPacking;":""}
varying vec2 imprintWorld;
varying float imprintViewDepth;
uniform float imprintFogDensity;
#include <logdepthbuf_pars_fragment>
${snowImprintGLSL}
void main(){
  #include <logdepthbuf_fragment>
  vec3 factor=snowImprintShade(imprintWorld,${packed==="terrain"?"imprintPacking":packed?"1.":"0."});
  if(min(factor.r,min(factor.g,factor.b))>.998)discard;
  float visible=exp(-imprintFogDensity*imprintFogDensity*imprintViewDepth*imprintViewDepth);
  gl_FragColor=vec4(mix(vec3(1.),factor,visible),1.);
}
`;
