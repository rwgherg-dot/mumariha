import * as THREE from 'three';
import {buildTrafficNetwork,wheelStrokes,trafficHash,trafficWave,trafficSmooth} from './81-road-traffic.js?v=ruts1';

// Sparse road-surface field. One 0.20 m texel is shared by the CPU terrain
// builder and the shader. Each tile has a one-texel guard from its neighbour.
// The second plane stores the *individual* latest tread coordinates, not
// UVs from the closest road. Both fit in the original two texture samplers.
// Historic track volume is quantised at <1 mm: geometric height is sampled
// from this very field, and remains in low graphics and dynamic snow patches.
const TILE=6, RES=5, N=TILE*RES, P=N+2, DEPTH=.30, RIDGE=.19;
const ROAD_RUT_SCALE=.17, ROAD_RIM_SCALE=.16;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=trafficSmooth,lerp=(a,b,t)=>a+(b-a)*t;
const byte=x=>Math.round(clamp(x,0,1)*255);
const band=(x,w)=>1-smooth(w*.32,w,Math.abs(x));
const wrap=x=>x-Math.floor(x);
const PERIOD=[1,1.53,1.84,1.92,1.31,1.0];
// Bump this when changing raster parameters, the track family or the
// atlas format. The local generator always remains a fallback.
export const ROAD_FIELD_VERSION=4;
const MAGIC=0x34545552;
const HEADER_WORDS=16;
export function roadNetworkSignature(clearance){
  let h=2166136261;
  const put=v=>{h=Math.imul(h^(Math.round(v*100)|0),16777619)>>>0;};
  for(const r of clearance.roadNetwork()){
    put(r.id);put(r.radius);put(r.nodes.length);
    for(const n of r.nodes){put(n.x);put(n.z);}
  }
  for(const v of clearance.trafficParkingBounds||[])put(v);
  return h;
}

// Rasterise rounded track cross-sections as accumulated compacted snow.
// A second vehicle cannot deepen one point indefinitely. Its displaced
// snow may cover/erase the visible tread of the older one instead.
export function makeRoadSurface(clearance){
  const traffic=buildTrafficNetwork(clearance.roadNetwork(),clearance.roadProjection);
  const tiles=new Map(),key=(x,z)=>x+','+z;
  function get(tx,tz,create=false){
    const k=key(tx,tz);let t=tiles.get(k);
    if(!t&&create){t={tx,tz,field:new Uint8Array(N*N*4),print:new Uint8Array(N*N*4)};tiles.set(k,t);}
    return t;
  }
  let strokes=0;
  function raster(stroke){
    strokes++;
    const points=stroke.points,type=stroke.type,period=PERIOD[type],seed=stroke.seed;
    const phase=trafficHash(seed,411);
    // Continuous along-track phase per vertex saves noise calculations
    // at every raster point and matches the shader's subtexel reconstruction.
    const phases=points.map(p=>p.s/period+phase+.035*trafficWave(p.s,6,seed+351));
    // Snow-filled compression lasts longer than the sharp imprint.
    // Path age/overlap controls intensity, but this width is real geometry.
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(len<.002||Math.max(a.depth,b.depth)<.0008)continue;
      const tx=dx/len,tz=dz/len,nx=tz,nz=-tx;
      const ang=byte(wrap(Math.atan2(tz,tx)/(Math.PI*2)));
      const maxHalf=Math.max(a.width,b.width)*.5;
      const reach=maxHalf+stroke.bermWidth+.23;
      const x0=Math.floor((Math.min(a.x,b.x)-reach)*RES-.5),x1=Math.ceil((Math.max(a.x,b.x)+reach)*RES-.5);
      const z0=Math.floor((Math.min(a.z,b.z)-reach)*RES-.5),z1=Math.ceil((Math.max(a.z,b.z)+reach)*RES-.5);
      for(let cz=Math.floor(z0/N);cz<=Math.floor(z1/N);cz++)for(let cx=Math.floor(x0/N);cx<=Math.floor(x1/N);cx++){
        // Delay allocation until at least one valid point needs it.
        let tile=get(cx,cz),gX=cx*N,gZ=cz*N;
        const ix0=Math.max(gX,x0),ix1=Math.min(gX+N-1,x1),iz0=Math.max(gZ,z0),iz1=Math.min(gZ+N-1,z1);
        for(let gz=iz0;gz<=iz1;gz++){
          const pz=(gz+.5)/RES,oz=pz-a.z;
          for(let gx=ix0;gx<=ix1;gx++){
            const px=(gx+.5)/RES,ox=px-a.x,t=clamp((ox*tx+oz*tz)/len,0,1);
            const sx=ox-dx*t,sz=oz-dz*t,signed=sx*nx+sz*nz,dist=Math.hypot(sx,sz);
            if(dist>reach)continue;
            const width=lerp(a.width,b.width,t),half=width*.5,s=lerp(a.s,b.s,t);
            // Old wheel rut is broader than the imprint and similarly
            // irregular. The raised sides are rounded piles of moved snow.
            let rut=1-smooth(half*.38,half+.095,dist);
            if(stroke.dual){
              // A subtle hump between paired truck tyres, not two identical
              // narrow grey rails from a passenger-car texture.
              const split=Math.max(band(signed-width*.225,width*.28),band(signed+width*.225,width*.28));
              rut*=.58+.42*split;
            }
            const taper=lerp(a.taper,b.taper,t);
            if(taper<=.001)continue;
            const wav=(.87+.13*trafficHash(gx,gz,seed+21))*lerp(a.mound,b.mound,t);
            const bermCenter=half+.105+stroke.bermWidth*.19;
            const berm=band(dist-bermCenter,stroke.bermWidth+.055)*wav;
            const compact=1-smooth(half*.60,half+.115,dist);
            if(rut<.001&&berm<.001&&compact<.001)continue;
            const plaza=clearance.trafficPlazaMask(px,pz);
            if(plaza<.002)continue;
            if(!tile)tile=get(cx,cz,true);
            const k=((gz-gZ)*N+gx-gX)*4,F=tile.field,I=tile.print;
            const rawDepth=lerp(a.depth,b.depth,t);
            const treadPhase=lerp(phases[i-1],phases[i],t);
            // The broad tractor lugs are large enough to have physical
            // relief in the fine terrain mesh. A truck's split double tyre
            // leaves a shallower uneven depression. Fine passenger tread
            // remains scan-based micro-normal relief, not fake mesh spikes.
            let physicalLug=0;
            if(type===3){
              const slot=wrap(treadPhase*5+Math.abs(signed)/Math.max(width,.01)*.86);
              physicalLug=(1-smooth(.10,.30,Math.abs(slot-.29)))*
                smooth(.035,.12,Math.abs(signed))*.041;
            }else if(type===2){
              const slot=wrap(treadPhase*6.5+Math.abs(signed)*.4);
              physicalLug=(1-smooth(.08,.30,Math.abs(slot-.38)))*.011;
            }else if(type===4){
              physicalLug=(1-smooth(.08,.25,Math.abs(wrap(treadPhase*10)-.5)))*.009;
            }
            const relief=(rawDepth+physicalLug*clamp(rawDepth/.11,0,1))*rut*plaza;
            // Small fragments of snow left by a heavy tyre are part of
            // the raised volume too, rather than a strip of dark pixels.
            const snowPush=stroke.berm*berm*taper*(.50+.50*clamp(rawDepth/.145,0,1))*plaza;
            F[k]=Math.max(F[k],byte(relief/DEPTH));
            F[k+1]=Math.max(F[k+1],byte(snowPush/RIDGE));
            F[k+2]=Math.max(F[k+2],byte(compact*(.40+.60*clamp(rawDepth/.13,0,1))*plaza));
            F[k+3]=Math.max(F[k+3],byte((berm*.82+rut*.14)*wav*taper*plaza));
            const printCore=1-smooth(half*.72,half+.045,dist);
            let fresh=lerp(a.fresh,b.fresh,t)*printCore*plaza;
            // A footprint can be covered in little broken patches rather
            // than fading its *entire* stripe in regular intervals.
            // Do not introduce square 40 cm noise cells into the winning
            // imprint coordinates. Fine snow fill is continuous in GLSL.
            fresh*=.92;
            const amt=Math.round(clamp(fresh,0,1)*31);
            if(amt>0&&amt>=I[k+3]%32){
              I[k]=byte(.5+signed/width);
              // Imperceptibly stretch phase at different stations.
              I[k+1]=byte(wrap(treadPhase));
              I[k+2]=ang;I[k+3]=type*32+amt;
            }
          }
        }
      }
    }
  }
  for(const pass of traffic.passes)for(const stroke of wheelStrokes(pass))raster(stroke);

  // Snowfall and wind have already partly covered the older traffic.
  // Continuous, anisotropic drifts fill short stretches of troughs and
  // break up the treads in the ACTUAL height data. No repetitive fading
  // pattern and no road-wide image. Recent deep machinery ruts remain
  // apparent, shallow secondary marks can practically disappear/reappear.
  for(const tile of tiles.values()){
    const F=tile.field,I=tile.print;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const k=(j*N+i)*4;if(!(F[k]||F[k+1]||F[k+2]||F[k+3]))continue;
      const x=(tile.tx*N+i+.5)/RES,z=(tile.tz*N+j+.5)/RES;
      const u=x*.84+z*.54,v=-x*.54+z*.84;
      const large=groundVariation(u*.57,v*1.36,3.8,145201);
      const small=groundVariation(u*.77,v*1.27,1.27,703841);
      const fill=smooth(.04,.77,large*.72+small*.28);
      const original=F[k]/255,shallow=1-smooth(.20,.80,original);
      const fillAmount=fill*(.27+.25*shallow);
      F[k]=Math.round(F[k]*(1-fillAmount));
      F[k+1]=Math.round(F[k+1]*(1-fill*.30));
      F[k+2]=Math.round(Math.round(F[k+2]*(1-fill*.40)*63/255)*255/63);
      // The soft material and height of a filled trough gradually become
      // powder again, including small irregular crystal-filled recesses.
      F[k+3]=Math.round(Math.round(Math.max(F[k+3],byte(fill*.52*(.45+.55*shallow)))*63/255)*255/63);
      const type=Math.floor(I[k+3]/32),amt=I[k+3]%32;
      I[k+3]=type*32+Math.round(amt*(1-fill*(.58+.21*shallow)));
    }
  }

  // The atlas is a sparse tiled field with the indirection header at the top.
  // Empty fields allocate no ground texels. The guard seam guarantees that
  // hardware bilinear filtering sees the same four samples as terrain height.
  // If a nonzero sample reaches a tile border, one neighbouring zero
  // block lets the bilinear interpolation feather all the way to zero.
  // Most tiles are interior; this is cheaper than branching through
  // up to eight atlas addresses for every fragment.
  for(const t of [...tiles.values()]){
    const f=t.field;
    let left=false,right=false,top=false,bottom=false;
    const occupied=k=>f[k]||f[k+1]||f[k+2]||f[k+3];
    for(let i=0;i<N;i++){
      left ||= Boolean(occupied(i*N*4));right ||= Boolean(occupied((i*N+N-1)*4));
      top ||= Boolean(occupied(i*4));bottom ||= Boolean(occupied(((N-1)*N+i)*4));
    }
    if(left)get(t.tx-1,t.tz,true);if(right)get(t.tx+1,t.tz,true);
    if(top)get(t.tx,t.tz-1,true);if(bottom)get(t.tx,t.tz+1,true);
    if(occupied(0))get(t.tx-1,t.tz-1,true);
    if(occupied((N-1)*4))get(t.tx+1,t.tz-1,true);
    if(occupied((N-1)*N*4))get(t.tx-1,t.tz+1,true);
    if(occupied((N*N-1)*4))get(t.tx+1,t.tz+1,true);
  }
  const list=[...tiles.values()],minTX=Math.min(...list.map(t=>t.tx)),minTZ=Math.min(...list.map(t=>t.tz));
  const mapW=Math.max(...list.map(t=>t.tx))-minTX+1,mapH=Math.max(...list.map(t=>t.tz))-minTZ+1;
  const cols=64,atlasW=cols*P,atlasH=mapH+Math.ceil(list.length/cols)*P*2;
  const data=new Uint8Array(atlasW*atlasH*4);
  function source(gx,gz,which){
    const tx=Math.floor(gx/N),tz=Math.floor(gz/N),src=get(tx,tz);
    return src?{arr:src[which],index:((gz-tz*N)*N+gx-tx*N)*4}:null;
  }
  function copyTexel(dest,gx,gz,which){
    const src=source(gx,gz,which);if(!src)return;
    const i=src.index,a=src.arr;
    data[dest]=a[i];data[dest+1]=a[i+1];data[dest+2]=a[i+2];data[dest+3]=a[i+3];
  }
  for(let i=0;i<list.length;i++){
    const t=list[i],header=((t.tz-minTZ)*atlasW+t.tx-minTX)*4,addr=i+1;
    data[header]=addr&255;data[header+1]=(addr>>8)&255;
    t.atlasX=(i%cols)*P;t.atlasY=mapH+Math.floor(i/cols)*P*2;
    const planeStride=P*atlasW*4;
    // Bulk-copy the interior; only the one-texel guard samples neighbours.
    for(let z=0;z<N;z++){
      const dest=((t.atlasY+z+1)*atlasW+t.atlasX+1)*4,start=z*N*4,end=start+N*4;
      data.set(t.field.subarray(start,end),dest);
      data.set(t.print.subarray(start,end),dest+planeStride);
    }
    const guard=(x,z)=>{
      const gx=t.tx*N+x-1,gz=t.tz*N+z-1,dest=((t.atlasY+z)*atlasW+t.atlasX+x)*4;
      copyTexel(dest,gx,gz,'field');copyTexel(dest+planeStride,gx,gz,'print');
    };
    for(let i=0;i<P;i++){guard(i,0);guard(i,P-1);}
    for(let i=1;i<P-1;i++){guard(0,i);guard(P-1,i);}
  }
  const minX=minTX*TILE,minZ=minTZ*TILE,tilesCount=list.length;
  const stats={passes:traffic.passes.length,junctions:traffic.junctions.length,turns:traffic.passes.filter(p=>p.turn).length,
    strokes,tiles:tilesCount,bytes:data.byteLength};
  tiles.clear();list.length=0;
  return surfaceFromAtlas(data,{minX,minZ,mapW,mapH,atlasW,atlasH,stats,signature:roadNetworkSignature(clearance)});
}

function surfaceFromAtlas(data,meta){
  const {minX,minZ,mapW,mapH,atlasW,atlasH,stats,signature}=meta,cols=atlasW/P;
  const lookup=new THREE.DataTexture(data,atlasW,atlasH,THREE.RGBAFormat,THREE.UnsignedByteType);
  lookup.colorSpace=THREE.NoColorSpace;lookup.minFilter=lookup.magFilter=THREE.LinearFilter;
  lookup.wrapS=lookup.wrapT=THREE.ClampToEdgeWrapping;lookup.generateMipmaps=false;lookup.needsUpdate=true;
  // CPU sampling reads the same guarded texels; avoid retaining another
  // multi-megabyte copy on phones once the field has been assembled.
  function address(x,z){
    const ix=Math.floor((x-minX)/TILE),iz=Math.floor((z-minZ)/TILE);
    if(ix<0||iz<0||ix>=mapW||iz>=mapH)return -1;
    const k=(iz*atlasW+ix)*4,a=data[k]+256*data[k+1]-1;
    return a;
  }
  function fieldAt(x,z,out=null){
    const idx=address(x,z);
    if(idx<0){if(out)out.fill(0);return 0;}
    const X=wrap((x-minX)/TILE)*N+.5,Z=wrap((z-minZ)/TILE)*N+.5;
    const ix=Math.floor(X),iz=Math.floor(Z),u=X-ix,v=Z-iz;
    const base=(((mapH+Math.floor(idx/cols)*P*2+iz)*atlasW)+(idx%cols)*P+ix)*4;
    const row=atlasW*4;
    const w00=(1-u)*(1-v),w10=u*(1-v),w01=(1-u)*v,w11=u*v;
    const depth=(data[base]*w00+data[base+4]*w10+data[base+row]*w01+data[base+row+4]*w11)*(DEPTH/255);
    const ridge=(data[base+1]*w00+data[base+5]*w10+data[base+row+1]*w01+data[base+row+5]*w11)*(RIDGE/255);
    // A later deep wheel impression flattens any old raised edge it
    // crosses. The remaining narrow crests and lumps stand in relief.
    // Retain the original overlap/flattening response after reducing depth.
    const originalDepth=depth/(surface.shallowReliefApplied?ROAD_RUT_SCALE:1);
    const relief=ridge*(1-.90*smooth(.045,.175,originalDepth)) - depth;
    if(out){
      out[0]=depth;out[1]=ridge;
      out[2]=(data[base+2]*w00+data[base+6]*w10+data[base+row+2]*w01+data[base+row+6]*w11)/255;
      out[3]=(data[base+3]*w00+data[base+7]*w10+data[base+row+3]*w01+data[base+row+7]*w11)/255;
    }
    return relief;
  }
  const surface={lookup,minX,minZ,mapW,mapH,atlasW,atlasH,fieldAt,stats,signature};
  return surface;
}

// A static, losslessly compressed road field is a built asset, just like
// the market atlas. Decoding it does not depend on Canvas colour conversion,
// alpha premultiplication or the user's graphics preset.
// Row prediction is lossless, like PNG's filters, but the road metadata
// is never passed through an image decoder (which can premultiply alpha).
// The compressed payload is split into small HTTP-cacheable parts.
function paeth(a,b,c){
  const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
  return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
}
function predictor(kind,left,up,corner){
  return kind===1?left:kind===2?up:kind===3?(left+up)>>1:kind===4?paeth(left,up,corner):0;
}
export function encodeRoadField(surface){
  const {minX,minZ,mapW,mapH,atlasW,atlasH,stats,signature}=surface;
  const data=surface.lookup.image.data,stride=atlasW*4;
  const payload=new Uint8Array(HEADER_WORDS*4+data.byteLength+atlasH);
  const head=new DataView(payload.buffer,0,HEADER_WORDS*4);
  const unsigned=[MAGIC,ROAD_FIELD_VERSION,signature,atlasW,atlasH,mapW,mapH,
    stats.passes,stats.junctions,stats.turns,stats.strokes,stats.tiles,data.byteLength];
  unsigned.forEach((v,i)=>head.setUint32(i*4,v,true));
  head.setInt32(13*4,minX,true);head.setInt32(14*4,minZ,true);head.setUint32(15*4,1,true);
  for(let y=0;y<atlasH;y++){
    const row=y*stride,output=HEADER_WORDS*4+y*(stride+1);
    // Measure each row's per-channel differences. Smooth fields and
    // along-track phase deltas gzip much better than the raw bytes.
    const scores=[0,0,0,0,0];
    for(let x=0;x<stride;x+=4)for(let c=0;c<4;c++){
      const i=row+x+c,val=data[i],left=x?data[i-4]:0,up=y?data[i-stride]:0,corner=x&&y?data[i-stride-4]:0;
      for(let kind=0;kind<5;kind++){
        const d=(val-predictor(kind,left,up,corner))&255;scores[kind]+=Math.min(d,256-d);
      }
    }
    let kind=0;for(let i=1;i<5;i++)if(scores[i]<scores[kind])kind=i;
    payload[output]=kind;
    for(let x=0;x<stride;x++){
      const i=row+x,left=x>=4?data[i-4]:0,up=y?data[i-stride]:0,corner=x>=4&&y?data[i-stride-4]:0;
      payload[output+1+x]=(data[i]-predictor(kind,left,up,corner))&255;
    }
  }
  return payload;
}
export function decodeRoadField(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  if(bytes.byteLength<HEADER_WORDS*4)throw Error('Missing road field header');
  const h=new DataView(bytes.buffer,bytes.byteOffset,HEADER_WORDS*4),u=i=>h.getUint32(i*4,true);
  if(u(0)!==MAGIC||u(1)!==ROAD_FIELD_VERSION)throw Error('Road field version mismatch');
  const atlasW=u(3),atlasH=u(4),mapW=u(5),mapH=u(6),length=u(12),filtered=u(15)===1;
  if(atlasW%P!==0||atlasW>4096||atlasH>4096||mapW>atlasW||mapH>=atlasH||
    length!==atlasW*atlasH*4||bytes.byteLength!==length+HEADER_WORDS*4+(filtered?atlasH:0))throw Error('Invalid road field dimensions');
  let data=bytes.subarray(HEADER_WORDS*4);
  if(filtered){
    const stride=atlasW*4;data=new Uint8Array(length);
    for(let y=0;y<atlasH;y++){
      const input=HEADER_WORDS*4+y*(stride+1),row=y*stride,kind=bytes[input];
      if(kind>4)throw Error('Unknown road field predictor');
      if(!kind){data.set(bytes.subarray(input+1,input+1+stride),row);continue;}
      for(let x=0;x<stride;x++){
        const i=row+x,left=x>=4?data[i-4]:0,up=y?data[i-stride]:0,corner=x>=4&&y?data[i-stride-4]:0;
        data[i]=(bytes[input+1+x]+predictor(kind,left,up,corner))&255;
      }
    }
  }
  return surfaceFromAtlas(data,{
    minX:h.getInt32(52,true),minZ:h.getInt32(56,true),mapW,mapH,atlasW,atlasH,signature:u(2),
    stats:{passes:u(7),junctions:u(8),turns:u(9),strokes:u(10),tiles:u(11),bytes:length}
  });
}
export async function preloadRoadHistory(){
  // User's current route layout can still run if browser/network support
  // or the versioned asset is missing. No dependence on online services.
  if(typeof fetch!=='function'||typeof DecompressionStream==='undefined')return null;
  const controller=typeof AbortController==='function'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),12000):null;
  const root=new URL('../assets/graphics/materials/',import.meta.url),tag='road-history-field-r'+ROAD_FIELD_VERSION;
  try{
    const response=await fetch(new URL(tag+'.json',root),{signal:controller?.signal});
    if(!response.ok)return null;
    const manifest=await response.json();
    if(manifest.version!==ROAD_FIELD_VERSION||!Array.isArray(manifest.parts)||manifest.parts.length>24||
      manifest.parts.length<1||manifest.compressedBytes<1||manifest.compressedBytes>12000000||
      !manifest.parts.every((p,i)=>p===tag+'-'+i+'.bin'))throw Error('Invalid road field manifest');
    const parts=await Promise.all(manifest.parts.map(async part=>{
      const r=await fetch(new URL(part,root),{signal:controller?.signal});
      if(!r.ok)throw Error('Road field part unavailable');
      return new Uint8Array(await r.arrayBuffer());
    }));
    const length=parts.reduce((sum,p)=>sum+p.byteLength,0);
    if(length!==manifest.compressedBytes)throw Error('Road field payload size mismatch');
    // Blob concatenates the ordered binary chunks directly; avoid keeping
    // another multi-megabyte copy on memory-constrained phones.
    const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return decodeRoadField(bytes);
  }catch(error){console.warn('Колеи формируются локально:',error);return null;}
  finally{if(timer!==null)clearTimeout(timer);}
}

// One profile for the game geometry: asphalt/earth isn't lowered. The
// compacted road retains a thin blanket of snow (and rough residual crests).
// Independent weather and geometry/noise perturb it before the tyres pass.
function groundVariation(x,z,scale,seed){
  const u=x/scale,v=z/scale,i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j;
  const a=fx*fx*(3-2*fx),b=fz*fz*(3-2*fz);
  return lerp(lerp(trafficHash(i,j,seed),trafficHash(i+1,j,seed),a),
    lerp(trafficHash(i,j+1,seed),trafficHash(i+1,j+1,seed),a),b)*2-1;
}
export function roadHistoryProfile(surface,x,z,projection,out=null){
  if(!surface||!Number.isFinite(projection.gap)||projection.gap>.16||projection.plazaGap<=.4){
    if(out)out.fill(0);return 0;
  }
  const edge=(1-smooth(-.52,.12,projection.gap))*smooth(.4,2.1,projection.plazaGap);
  const old=surface.fieldAt(x,z,out);
  // The compacted bed is already graded. Only add local variation and ruts.
  const crust=.029*groundVariation(x,z,3.8,812)+.018*groundVariation(x,z,1.33,912)+
    .012*groundVariation(x,z,.49,7128);
  return edge*(crust*.40+old);
}

// The age-resolved baked field already contains broad ruts and the
// last individual footprint. Deepen the coarse, surviving agricultural
// cleats across that actual floor; an older overlapping wheel hollow
// must not erase the new tractor tread. Apply to both real runtime
// sources: the lossless bake and a locally generated fallback. Do it
// before the shared CPU heightfield/geometry and GPU texture are used.
// The bake remains a raw field, so the reproducible builder never
// double-applies this detail. Identical guard texels remain identical.
function applyHeavyLugRelief(surface){
  if(surface.heavyLugsApplied)return;
  surface.heavyLugsApplied=true;
  const {lookup,atlasW,mapH,stats}=surface,data=lookup.image.data;
  const cols=atlasW/P,plane=P*atlasW*4;
  for(let tile=0;tile<stats.tiles;tile++){
    const bx=(tile%cols)*P,by=mapH+Math.floor(tile/cols)*P*2;
    for(let j=0;j<P;j++)for(let i=0;i<P;i++){
      const k=((by+j)*atlasW+bx+i)*4,m=k+plane;
      const code=data[m+3],type=code>>5,amt=code&31;
      if((type!==3&&type!==2)||!amt)continue;
      const cross=data[m]/255-.5,phase=data[m+1]/255,ax=Math.abs(cross);
      let lug=0,edge=0;
      if(type===3){
        // Wide opposing agricultural V-lugs: alternating half-treads
        // spread across the .96m agricultural tyre, with rounded lips.
        const slot=wrap(phase*4+ax*1.04+(cross<0?.12:0));
        lug=(1-smooth(.13,.41,Math.abs(slot-.50)))*
          smooth(.018,.105,ax)*(1-smooth(.41,.51,ax));
        edge=(1-smooth(.06,.22,Math.abs(slot-.12)))*
          smooth(.06,.14,ax)*(1-smooth(.42,.52,ax));
      }else{
        // A broad dual-wheel truck print keeps its original central rib.
        const slot=wrap(phase*5+ax*.30);
        lug=(1-smooth(.12,.38,Math.abs(slot-.45)))*
          smooth(.018,.065,ax)*(1-smooth(.43,.53,ax));
      }
      const intact=smooth(.14,.55,amt/31);
      const pressed=(type===3?.052:.025)*lug*intact;
      const pushed=.017*edge*intact;
      data[k]=byte(data[k]/255+pressed/DEPTH);
      data[k+1]=byte(data[k+1]/255+pushed/RIDGE);
      data[k+3]=byte(Math.max(data[k+3]/255,(lug*.42+edge*.72)*intact));
    }
  }
  lookup.needsUpdate=true;
}

export function createRoadHistory(clearance,{loadScans=true,prepared=null}={}){
  const matches=prepared?.signature===roadNetworkSignature(clearance);
  if(prepared&&!matches)prepared.lookup.dispose();
  const surface=matches?prepared:makeRoadSurface(clearance);
  applyHeavyLugRelief(surface);
  // Preserve the baked paths, prints and original road layout. Only the
  // vertical relief of old vehicle ruts and their raised rims is reduced.
  // Modify the shared atlas once so CPU height and GPU material agree.
  if(!surface.shallowReliefApplied){
    surface.shallowReliefApplied=true;
    const {lookup,atlasW,mapH,stats}=surface,data=lookup.image.data,cols=atlasW/P;
    for(let tile=0;tile<stats.tiles;tile++){
      const bx=(tile%cols)*P,by=mapH+Math.floor(tile/cols)*P*2;
      for(let j=0;j<P;j++)for(let i=0;i<P;i++){
        const k=((by+j)*atlasW+bx+i)*4;
        data[k]=Math.round(data[k]*ROAD_RUT_SCALE);
        data[k+1]=Math.round(data[k+1]*ROAD_RIM_SCALE);
      }
    }
    lookup.needsUpdate=true;
  }
  const placeholder=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
  placeholder.needsUpdate=true;
  const uniforms={
    roadHistoryCoords:{value:surface.lookup},
    roadHistoryBounds:{value:new THREE.Vector4(surface.minX,surface.minZ,surface.mapW,surface.mapH)},
    roadHistoryLayout:{value:new THREE.Vector4(surface.atlasW,surface.atlasH,TILE,surface.mapH)},
    roadHistoryScan:{value:placeholder},roadHistoryReady:{value:0},
  };
  if(loadScans&&typeof document!=='undefined'&&typeof document.createElementNS==='function'){
    new THREE.TextureLoader().load(new URL('../assets/graphics/materials/road-history-scans.webp?v=terrain3',import.meta.url).href,tex=>{
      tex.colorSpace=THREE.NoColorSpace;tex.wrapS=THREE.ClampToEdgeWrapping;tex.wrapT=THREE.RepeatWrapping;
      tex.anisotropy=4;tex.needsUpdate=true;uniforms.roadHistoryScan.value=tex;uniforms.roadHistoryReady.value=1;placeholder.dispose();
    },undefined,error=>console.warn('Не загрузились сканы колеи:',error));
  }
  return {uniforms,surface};
}

// World-space tracks, no repeated road image: the four channels describe
// relief/compaction, while the independent second plane carries the most
// recent individual tyre/ski position, heading, tread phase and vehicle type.
export const roadHistoryGLSL=`
uniform sampler2D roadHistoryCoords,roadHistoryScan;
uniform vec4 roadHistoryBounds,roadHistoryLayout;
uniform float roadHistoryReady;
float rHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float rNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(rHash(i),rHash(i+vec2(1,0)),f.x),mix(rHash(i+vec2(0,1)),rHash(i+1.),f.x),f.y);
}
float rBand(float x,float w){return 1.-smoothstep(w*.48,w,abs(x));}
vec4 oldRoadWear(vec2 world,vec2 dx,vec2 dy,float pack,out vec2 roadRelief){
  roadRelief=vec2(0.);
  const float N=30.,P=32.;
  vec2 tile=(world-roadHistoryBounds.xy)/roadHistoryLayout.z;
  ivec2 at=ivec2(floor(tile));
  if(pack<.25||any(lessThan(at,ivec2(0)))||any(greaterThanEqual(at,ivec2(roadHistoryBounds.zw))))return vec4(0.);
  vec2 dataAddress=texelFetch(roadHistoryCoords,at,0).rg;
  int index=int(floor(dataAddress.r*255.+.5))+256*int(floor(dataAddress.g*255.+.5))-1;
  if(index<0)return vec4(0.);
  int columns=int(roadHistoryLayout.x/P);
  ivec2 base=ivec2((index%columns)*int(P),int(roadHistoryLayout.w)+(index/columns)*int(P)*2);
  vec2 local=fract(tile)*N;
  vec4 field=texture2D(roadHistoryCoords,(vec2(base)+1.+local)/roadHistoryLayout.xy);
  float limit=smoothstep(.35,.91,pack);
  roadRelief=field.rg*limit;
  float footprint=max(length(dx),length(dy));
  float sharp=1.-smoothstep(.085,.42,footprint);
  float compact=field.b*limit,grit=field.a*limit;
  float crystals=rNoise(world*5.7+vec2(7.1,1.8));
  float drift=rNoise(world*.68+vec2(-4.3,1.7));
  float ice=compact*smoothstep(.16,.68,field.r/${ROAD_RUT_SCALE.toFixed(3)})*smoothstep(.24,.83,rNoise(world*.88+vec2(39.,8.)))*(.92-.65*grit);
  float tread=0.;
  if(sharp>.001){
    // Discrete per-imprint coordinates reconstruct sub-texel positions in
    // the real heading of that wheel. Adjacent crossing paths may overprint,
    // but no nearest-road seam erases the entire junction.
    vec4 mark=texelFetch(roadHistoryCoords,base+ivec2(floor(local))+ivec2(1,int(P)+1),0);
    float code=floor(mark.a*255.+.5),kind=floor(code/32.);
    float fresh=mod(code,32.)/31.;
    if(kind>0.&&fresh>0.){
      float theta=mark.b*6.28318530718;
      vec2 t=vec2(cos(theta),sin(theta)),n=vec2(t.y,-t.x);
      float width=kind<1.5?.54:kind<2.5?.90:kind<3.5?.96:kind<4.5?.53:.22;
      float period=kind<1.5?1.53:kind<2.5?1.84:kind<3.5?1.92:kind<4.5?1.31:1.;
      vec2 sub=(fract(local)-.5)*roadHistoryLayout.z/N;
      float cross=mark.r+dot(sub,n)/width,along=mark.g+dot(sub,t)/period;
      float inside=1.-smoothstep(.37,.54,abs(cross-.5));
      float residual=.5;
      // Preserve scans as small local HEIGHT impressions, never grey
      // albedo. The tractor's wide diagonal lugs use a separate design,
      // and the belt of a snowmobile has distinct rectangular ribs.
      vec2 uv=vec2(clamp(cross,.001,.999),-along);
      vec2 gx=vec2(dot(dx,n)/width,-dot(dx,t)/period),gy=vec2(dot(dy,n)/width,-dot(dy,t)/period);
      vec3 scan=vec3(.5);
      if(roadHistoryReady>.5)scan=textureGrad(roadHistoryScan,uv,gx,gy).rgb;
      if(kind<1.5){
        residual=smoothstep(.22,.84,scan.r);
      }else if(kind<2.5){
        float separate=smoothstep(.015,.048,abs(cross-.5));
        residual=smoothstep(.15,.83,scan.g)*(.58+.42*separate);
      }else if(kind<3.5){
        float cx=cross-.5,ax=abs(cx);
        float ribs=fract(along*4.0+ax*1.04+step(cx,0.)*.12);
        float lug=(1.-smoothstep(.13,.40,abs(ribs-.50)))*smoothstep(.018,.105,ax)*(1.-smoothstep(.41,.51,ax));
        // Fine normal detail aligned with the actual wide chevron grooves.
        float chip=clamp(scan.g*.65+crystals*.35,0.,1.);
        residual=lug*mix(.81,1.13,chip)+.12*scan.g;
      }else if(kind<4.5){
        float bars=rBand(fract(along*12.0+cross*.12)-.5,.20);
        float blocks=smoothstep(.09,.16,abs(fract(cross*5.)-.5));
        residual=bars*(.45+.55*blocks);
      }else residual=.25+.18*scan.b;
      // Soft, irregular snow-filled gaps rather than periodic fading.
      float worn=smoothstep(.12,.63,drift*.68+crystals*.32);
      tread=residual*inside*fresh*worn*sharp*limit*(kind>2.5&&kind<3.5?1.42:kind>3.5&&kind<4.5?1.14:1.0);
    }
  }
  // field.r is actual rut depth, field.g the accumulated raised edges.
  // They may add very modest self-occlusion under diffuse overcast skies.
  return vec4(tread,compact,grit,ice);
}
`;
