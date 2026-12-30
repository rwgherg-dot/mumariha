// A continuous height/material field, refined only where snow is scraped into
// banks. Every query uses the same triangle interpolation as the rendered mesh.
// DIV divides the deformation grid (24), so exchanging a patch cannot pop.
export const SNOW_SUBDIVISIONS = 24;
export const SNOW_FIELDS = {height:0,depth:1,bank:2,packed:3,r:4,g:5,b:6,nx:7,ny:8,nz:9};
const STRIDE=10, DIV=SNOW_SUBDIVISIONS;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// A pile of scraped snow is not a continuous smooth ridge. Rounded,
// overlapping lobes, at irregular locations and sizes, are part of the
// height field itself. The smallest granules are supplied by the PBR scan.
function clumpHash(x,z,seed){
  let h=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^seed;
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function clumpLayer(x,z,spacing,seed,minRadius,maxRadius,amplitude){
  const px=x/spacing,pz=z/spacing,ix=Math.floor(px),iz=Math.floor(pz);
  let high=0;
  for(let j=iz-1;j<=iz+1;j++)for(let i=ix-1;i<=ix+1;i++){
    const dx=px-i-.16-.68*clumpHash(i,j,215823^seed);
    const dz=pz-j-.16-.68*clumpHash(i,j,84711^seed);
    const rx=minRadius+(maxRadius-minRadius)*clumpHash(i,j,8743^seed);
    const rz=minRadius+(maxRadius-minRadius)*clumpHash(i,j,17483^seed);
    const d2=(dx/rx)**2+(dz/rz)**2;
    if(d2>=1)continue;
    const cap=(1-d2)**1.5;
    high=Math.max(high,cap*amplitude*(.55+.45*clumpHash(i,j,512181^seed)));
  }
  return high;
}
export function ploughClumps(x,z){
  // The sub-metre piles have smaller irregular fragments between them,
  // rather than one identical rounded ridge repeated along the road.
  const large=clumpLayer(x,z,1.04,0,.49,.79,.205);
  const chunks=clumpLayer(x+.13,z-.21,.72,812117,.40,.73,.182);
  const chips=clumpLayer(x-.31,z+.19,.46,73129,.40,.67,.055);
  return Math.min(.30,Math.max(large,chunks)+Math.min(large,chunks)*.62+chips*.36);
}
export function snowShoulderHeight(soft,packed,bank,coastFade,clumps,broad,detail){
  // The ploughed pile is additional snow above the undisturbed field,
  // not a texture band whose height disappears into the powder.
  const height=bank*Math.min(.50,Math.max(.16,.94-soft),Math.max(.16,.57-soft)+.047*broad+.028*detail+clumps*1.12);
  return {bankHeight:height,snow:coastFade*(soft*(1-packed)+.022*packed+height)};
}
export function triangle(a,b,c,d,u,v){
  return u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u);
}
// A cheaper rendering-only index set for distant refined cells. Retain
// EVERY original edge vertex so adjacent near/far tiles never crack.
// Each nested 4x4 or 6x6 block fans out from its true centre
// while retaining the original vertices along the cell boundary. The shared physics heightfield stays unchanged.
export function appendDistantSnowIndices(out,ids,d){
  const side=d+1,step=d===6?6:4,at=(u,v)=>ids[v*side+u];
  for(let v=0;v<d;v+=step)for(let u=0;u<d;u+=step){
    const r=[],center=at(u+step/2,v+step/2);
    for(let i=0;i<step;i+=u===0?1:step)r.push(at(u,v+i));
    for(let i=0;i<step;i+=v+step===d?1:step)r.push(at(u+i,v+step));
    for(let i=0;i<step;i+=u+step===d?1:step)r.push(at(u+step,v+step-i));
    for(let i=0;i<step;i+=v===0?1:step)r.push(at(u+step-i,v));
    for(let i=0;i<r.length;i++)out.push(center,r[i],r[(i+1)%r.length]);
  }
}
export function axisInterval(axis,x){
  let a=0,b=axis.length-1;
  while(b-a>1){const m=(a+b)>>1;if(axis[m]<=x)a=m;else b=m;}
  return a;
}
export function createSnowGrid(gx,gz,field,shouldRefine){
  const nx=gx.length,nz=gz.length;
  const coarse=new Float32Array(nx*nz*STRIDE),coast=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i,f=field(gx[i],gz[j]);
    for(let c=0;c<7;c++)coarse[k*STRIDE+c]=f[c];coast[k]=f[7];
  }
  function putNormal(array,k,dx,dz){
    const norm=Math.hypot(dx,1,dz);
    const n=k*STRIDE+7;array[n]=-dx/norm;array[n+1]=1/norm;array[n+2]=-dz/norm;
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const l=Math.max(0,i-1),r=Math.min(nx-1,i+1),t=Math.max(0,j-1),b=Math.min(nz-1,j+1);
    putNormal(coarse,j*nx+i,(coarse[(j*nx+r)*STRIDE]-coarse[(j*nx+l)*STRIDE])/(gx[r]-gx[l]),
      (coarse[(b*nx+i)*STRIDE]-coarse[(t*nx+i)*STRIDE])/(gz[b]-gz[t]));
  }
  const fine=new Map(),levels=new Map();
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const k=j*nx+i;
    if(Math.max(coast[k],coast[k+1],coast[k+nx],coast[k+nx+1])<=-6)continue;
    const level=shouldRefine((gx[i]+gx[i+1])/2,(gz[j]+gz[j+1])/2,Math.hypot(gx[i+1]-gx[i],gz[j+1]-gz[j])/2);
    if(level)levels.set(k,[6,8,12].includes(level)?level:4);
  }
  function coarseSample(k,u,v,c){
    return triangle(coarse[k*STRIDE+c],coarse[(k+1)*STRIDE+c],coarse[(k+nx)*STRIDE+c],coarse[(k+nx+1)*STRIDE+c],u,v);
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  function sampleCell(k,u,v,c=0){
    const a=fine.get(k);
    if(!a)return coarseSample(k,u,v,c);
    const d=a.div,s=a.side,X=clamp(u*d,0,d),Z=clamp(v*d,0,d);
    const i=Math.min(d-1,Math.floor(X)),j=Math.min(d-1,Math.floor(Z)),n=j*s+i;
    return triangle(a[n*STRIDE+c],a[(n+1)*STRIDE+c],a[(n+s)*STRIDE+c],a[(n+s+1)*STRIDE+c],X-i,Z-j);
  }
  // Returns the coarser triangle edge that governs this shared vertex.
  // Both positions and normal/material fields match, even at T-junctions.
  function edgeSource(k,i,j,u,v,d){
    if((u===0||u===d)&&(v===0||v===d))return [k,u/d,v/d,true];
    let other=-1,ou=u/d,ov=v/d;
    if(u===0){if(i>0){other=k-1;ou=1;}}
    else if(u===d){if(i<nx-2){other=k+1;ou=0;}}
    else if(v===0){if(j>0){other=k-nx;ov=1;}}
    else if(v===d){if(j<nz-2){other=k+nx;ov=0;}}
    else return null;
    const neighbor=levels.get(other)||0;
    if(neighbor>=d)return null;
    return neighbor?[other,ou,ov,false]:[k,u/d,v/d,true];
  }
  // Build lower-resolution cells first, so a finer cell sharing an edge can inherit the
  // exact piecewise-linear boundary of its lower-resolution neighbor.
  const sorted=[...levels].sort((a,b)=>a[1]-b[1]);
  // Adjacent cells share height/material samples. Cache just the edge
  // points, rather than evaluating shore and road distance twice.
  const shared=new Map(),finePitch=(nx-1)*DIV+1;
  for(const [k,d] of sorted){
    const i=k%nx,j=Math.floor(k/nx),s=d+1,a=new Float32Array(s*s*STRIDE);a.div=d;a.side=s;
    for(let v=0;v<=d;v++)for(let u=0;u<=d;u++){
      const n=v*s+u,x=lerp(gx[i],gx[i+1],u/d),z=lerp(gz[j],gz[j+1],v/d);
      const source=edgeSource(k,i,j,u,v,d);
      if(source){
        for(let c=0;c<7;c++)a[n*STRIDE+c]=source[3]?coarseSample(source[0],source[1],source[2],c):sampleCell(source[0],source[1],source[2],c);
      }else{
        const border=u===0||v===0||u===d||v===d;
        const key=(j*DIV+v*DIV/d)*finePitch+i*DIV+u*DIV/d;
        let f=border?shared.get(key):null;
        if(!f){f=field(x,z);if(border)shared.set(key,f);}
        for(let c=0;c<7;c++)a[n*STRIDE+c]=f[c];
      }
    }
    fine.set(k,a);
  }
  // At shared equal-resolution vertices use both sides to estimate the
  // slope. At a mixed-resolution boundary, the coarser normals are
  // interpolated just like its positions, so no change in shading occurs.
  for(const [k,d] of sorted){
    const a=fine.get(k),i=k%nx,j=Math.floor(k/nx),s=d+1,dx=(gx[i+1]-gx[i])/d,dz=(gz[j+1]-gz[j])/d;
    for(let v=0;v<=d;v++)for(let u=0;u<=d;u++){
      const n=v*s+u,source=edgeSource(k,i,j,u,v,d);
      if(source){
        // Colour must inherit the same occlusion at mixed 4/8 and coarse
        // boundaries as the positions and masks; otherwise visible seams.
        for(let c=4;c<7;c++)a[n*STRIDE+c]=source[3]?coarseSample(source[0],source[1],source[2],c):sampleCell(source[0],source[1],source[2],c);
        for(let c=7;c<STRIDE;c++)a[n*STRIDE+c]=source[3]?coarseSample(source[0],source[1],source[2],c):sampleCell(source[0],source[1],source[2],c);
        continue;
      }
      const ld=levels.get(k-1)||d,rd=levels.get(k+1)||d,td=levels.get(k-nx)||d,bd=levels.get(k+nx)||d;
      const left=u?a[(n-1)*STRIDE]:sampleCell(k-1,1-1/ld,v/d,0);
      const right=u<d?a[(n+1)*STRIDE]:sampleCell(k+1,1/rd,v/d,0);
      const top=v?a[(n-s)*STRIDE]:sampleCell(k-nx,u/d,1-1/td,0);
      const bottom=v<d?a[(n+s)*STRIDE]:sampleCell(k+nx,u/d,1/bd,0);
      const width=(u===0?(gx[i]-gx[i-1])/ld:dx)+(u===d?(gx[i+2]-gx[i+1])/rd:dx);
      const depth=(v===0?(gz[j]-gz[j-1])/td:dz)+(v===d?(gz[j+2]-gz[j+1])/bd:dz);
      putNormal(a,n,(right-left)/width,(bottom-top)/depth);
      // Natural shallow occlusion between rounded snow clumps, measured
      // from the actual height field, not painted as a continuous line.
      const base=n*STRIDE,h=a[base],b=a[base+SNOW_FIELDS.bank];
      const bowl=left+right+top+bottom-4*h;
      const cavity=clamp(bowl*1.32,0,.175)*b;
      // The soft overcast occlusion from real rut sidewalls is subtle
      // and is evaluated from geometry, never a repeated dark tyre stamp.
      const pack=a[base+SNOW_FIELDS.packed];
      const rutCavity=clamp(bowl*.78,0,.12)*pack;
      // Sky visibility on a sloped snow face is lower than on its crest.
      // A restrained geometry-derived tint keeps the sidewall legible
      // in flat cloudy light without drawing texture stripes.
      const skyShade=clamp(1-a[base+SNOW_FIELDS.ny],0,.55)*(.28*b+.23*pack);
      a[base+4]*=1-.99*cavity-.80*rutCavity-skyShade;
      a[base+5]*=1-.79*cavity-.63*rutCavity-skyShade*.78;
      a[base+6]*=1-.55*cavity-.43*rutCavity-skyShade*.46;
    }
  }
  // Suspension queries height, depth and packing at the same ski/track
  // position. Locate its triangle once while keeping per-channel precision.
  let lastX=NaN,lastZ=NaN,data,start,row,u,v;
  function sample(x,z,c=0){
    x=clamp(x,gx[0],gx[nx-1]);z=clamp(z,gz[0],gz[nz-1]);
    if(x!==lastX||z!==lastZ){
      lastX=x;lastZ=z;
      const i=axisInterval(gx,x),j=axisInterval(gz,z),k=j*nx+i;
      u=(x-gx[i])/(gx[i+1]-gx[i]);v=(z-gz[j])/(gz[j+1]-gz[j]);
      const patch=fine.get(k);
      if(patch){
        const d=patch.div;
        u*=d;v*=d;
        const col=Math.min(d-1,Math.floor(u)),line=Math.min(d-1,Math.floor(v));
        data=patch;row=patch.side*STRIDE;start=line*row+col*STRIDE;
        u-=col;v-=line;
      }else{
        data=coarse;row=nx*STRIDE;start=k*STRIDE;
      }
    }
    const a=start+c,b=a+row;
    return triangle(data[a],data[a+STRIDE],data[b],data[b+STRIDE],u,v);
  }
  const column=c=>Float32Array.from({length:nx*nz},(_,k)=>coarse[k*STRIDE+c]);
  return {coast,fine,coarse,sample,sampleCell,column,stride:STRIDE,div:DIV};
}
