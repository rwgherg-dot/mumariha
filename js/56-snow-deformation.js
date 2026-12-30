import * as THREE from 'three';
import { mobile } from './66-mobile.js';
import { makeContactPressure, contactBounds, snowSink, compressionVariation } from './60-snowmobile-contact.js?v=book1';

// Only replace coarse ground cells that have actually been driven over.
// The rest of the terrain keeps its original geometry and draw calls.
// Finer vertices are needed to distinguish narrow skis from the central track.
// Keep the full contact resolution. Phones retain a shorter trail of fine
// patches, below the 16-bit vertex limit, instead of a 200k-vertex batch.
const DIV=24, SIDE=DIV+1, V=SIDE*SIDE, I=DIV*DIV*6, CAP=mobile?80:320;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
function interval(axis,x){
  let a=0,b=axis.length-1;
  while(b-a>1){const m=(a+b)>>1;if(axis[m]<=x)a=m;else b=m;}
  return a;
}
function tri(a,b,c,d,u,v){return u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u);}
export function createSnowDeformation(scene,material,gx,gz,heights,depths,bankWeights,normals,colors,canCompress,options={}){
  const nx=gx.length,nz=gz.length;
  const tileIds=new Int32Array(nx*nz).fill(-1),offsets=new Int32Array(nx*nz);
  const indexCounts=new Int32Array(nx*nz);
  const {grid,fields,rutAt}=options;
  const tiles=[],active=new Map(),slots=[],free=[];
  const geom=new THREE.BufferGeometry();
  const attr=(name,size)=>{const a=new THREE.BufferAttribute(new Float32Array(CAP*V*size),size).setUsage(THREE.DynamicDrawUsage);geom.setAttribute(name,a);return a;};
  const pos=attr('position',3),normal=attr('normal',3),uv=attr('uv',2),color=attr('color',3),bank=attr('snowBank',1),packed=attr('snowPacked',1);
  const tread=mobile?attr('snowContact',4):null;
  const indices=mobile?new Uint16Array(CAP*I):new Uint32Array(CAP*I),pattern=new Uint16Array(I),drawCells=[];
  for(let slot=0;slot<CAP;slot++)free.push(CAP-1-slot);
  let at=0;
  for(let j=0;j<DIV;j++)for(let i=0;i<DIV;i++){
    const a=j*SIDE+i,b=a+1,c=a+SIDE,d=c+1;
    pattern.set([a,c,b,b,c,d],at);at+=6;
  }
  geom.setIndex(new THREE.BufferAttribute(indices,1).setUsage(THREE.DynamicDrawUsage));geom.setDrawRange(0,0);
  // Keep the draw list dense independently of persistent vertex slots.
  // Recovery/reclaim of an old low slot no longer renders thousands of
  // degenerate triangles until the final high slot has recovered.
  // The driver can be looking away from the track for minutes. Three
  // clears update ranges only after submission, so keep the queue bounded
  // and coalesce repeated writes to an unseen vertex slot.
  function markRange(attribute,start,count){
    const ranges=attribute.updateRanges;
    if(ranges.length){
      const last=ranges[ranges.length-1];
      if(start>=last.start && start+count<=last.start+last.count)return;
      if(ranges.length>=CAP*2){
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0,attribute.array.length);
        return;
      }
    }
    attribute.addUpdateRange(start,count);
  }
  function writeDraw(cell,drawIndex){
    cell.drawIndex=drawIndex;
    const base=cell.slot*V,start=drawIndex*I;
    for(let i=0;i<I;i++)indices[start+i]=base+pattern[i];
    markRange(geom.index,start,I);geom.index.needsUpdate=true;
  }
  const mesh=new THREE.Mesh(geom,material);
  mesh.userData.travelWarmup=true;
  mesh.name='Уплотнённый снег — деформируемые участки';mesh.receiveShadow=true;mesh.visible=false;
  scene.add(mesh);
  let clock=0,recoveryStep=0,dirty=false;
  const bounds=new THREE.Box3(),sphere=new THREE.Sphere();
  geom.boundingBox=bounds;geom.boundingSphere=sphere;
  const recycled=[];
  const changedTiles=new Set(),vec=new THREE.Vector3();
  const boundsFor=cell=>({minX:gx[cell.i],maxX:gx[cell.i+1],minZ:gz[cell.j],maxZ:gz[cell.j+1]});
  const sample=(array,k,u,v,stride=1,channel=0)=>grid?grid.sampleCell(k,u,v,
    array===heights?fields.height:array===depths?fields.depth:array===bankWeights?fields.bank:
    array===colors&&colors!==null?fields.r+channel:fields.nx+channel):tri(array[k*stride+channel],array[(k+1)*stride+channel],array[(k+nx)*stride+channel],array[(k+nx+1)*stride+channel],u,v);
  const effective=(cell,n)=>cell.depth[n]*(1-smooth(620*.32,620,clock-cell.born[n]));
  // All ten fields use the same terrain triangle. Resolve its three corner
  // addresses and weights once per vertex instead of a map lookup and a
  // triangle search for each of depth, colour, normal, packing, etc.
  const rest=grid?new Float64Array(grid.stride):null;
  function sampleRest(k,fine,u,v){
    const data=fine||grid.coarse,stride=grid.stride;
    const row=fine?fine.side:nx;
    let a=k;
    if(fine){
      const x=u*fine.div,y=v*fine.div;
      const col=Math.min(fine.div-1,Math.floor(x)),j=Math.min(fine.div-1,Math.floor(y));
      a=j*row+col;u=x-col;v=y-j;
    }
    const b=(a+1)*stride,c=(a+row)*stride;
    if(u+v>1){a+=row+1;const t=u;u=1-v;v=1-t;}
    a*=stride;
    const w=1-u-v;
    for(let i=0;i<stride;i++)rest[i]=data[a+i]*w+data[b+i]*u+data[c+i]*v;
  }
  function registerTile(geometry,col,row,endX,endZ,coast,ranges){
    const id=tiles.length,columns=endX-col+1;
    tiles.push({geometry,col,row,columns,original:ranges?geometry.index.array.slice(0,geometry.userData.snowLOD?.fullCount??geometry.index.array.length):null});
    if(ranges){
      for(const {k,offset,count} of ranges){tileIds[k]=id;offsets[k]=offset;indexCounts[k]=count;}
      return;
    }
    let offset=0;
    for(let j=row;j<endZ;j++)for(let i=col;i<endX;i++){
      const k=j*nx+i;
      if(Math.max(coast[k],coast[k+1],coast[k+nx],coast[k+nx+1])<=-6)continue;
      tileIds[k]=id;offsets[k]=offset;indexCounts[k]=6;offset+=6;
    }
  }
  function hideCell(k,hide){
    const t=tiles[tileIds[k]],a=(Math.floor(k/nx)-t.row)*t.columns+k%nx-t.col;
    const b=a+1,c=a+t.columns,d=c+1,offset=offsets[k],index=t.geometry.index;
    const count=indexCounts[k];
    const lod=t.geometry.userData.snowLOD;
    if(lod){
      lod.active=Math.max(0,lod.active+(hide?1:-1));
      // The dense replacement patches can only coexist with the original
      // uncollapsed cell indices. Switch back immediately, even for
      // snowfall/remote vehicle contacts outside the player's camera.
      if(hide&&lod.far){lod.far=false;t.geometry.setDrawRange(0,lod.fullCount);}
    }
    if(t.original){
      if(hide)index.array.fill(t.original[offset],offset,offset+count);
      else index.array.set(t.original.subarray(offset,offset+count),offset);
    }else index.array.set(hide?[a,a,a,a,a,a]:[a,c,b,b,c,d],offset);
    markRange(index,offset,count);changedTiles.add(index);
  }
  function makeCell(k){
    if(!free.length || tileIds[k]<0)return null;
    const slot=free.pop(),i=k%nx,j=Math.floor(k/nx);
    const cell=recycled.pop()??{
      depth:new Float32Array(V),born:new Float32Array(V),base:new Float32Array(V),
      loose:new Float32Array(V),rendered:new Float32Array(V),compressible:new Uint8Array(V),
      restNormals:new Float32Array(3*V),box:new THREE.Box3()
    };
    Object.assign(cell,{k,slot,i,j,lastTouched:clock,created:clock});
    cell.depth.fill(0);cell.compressible.fill(0);cell.born.fill(0);
    cell.box.min.set(gx[i],Infinity,gz[j]);
    cell.box.max.set(gx[i+1],-Infinity,gz[j+1]);
    writeDraw(cell,drawCells.length);drawCells.push(cell);slots[slot]=cell;active.set(k,cell);hideCell(k,true);
    const start=slot*V,fine=grid?.fine.get(k);
    if(tread)tread.array.fill(0,start*4,(start+V)*4);
    for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++){
      const u=x/DIV,v=y/DIV,n=y*SIDE+x,m=start+n;
      const px=THREE.MathUtils.lerp(gx[i],gx[i+1],u),pz=THREE.MathUtils.lerp(gz[j],gz[j+1],v);
      // Terrain normals are immutable. Only the pressure slopes change.
      if(grid){
        sampleRest(k,fine,u,v);
        cell.base[n]=rest[fields.height];cell.loose[n]=rest[fields.depth];
        for(let c=0;c<3;c++)cell.restNormals[3*n+c]=rest[fields.nx+c];
        bank.setX(m,rest[fields.bank]);packed.setX(m,rest[fields.packed]);
        color.setXYZ(m,rest[fields.r],rest[fields.g],rest[fields.b]);
      }else{
        cell.base[n]=sample(heights,k,u,v);cell.loose[n]=sample(depths,k,u,v);
        for(let c=0;c<3;c++)cell.restNormals[3*n+c]=sample(normals,k,u,v,3,c);
        bank.setX(m,sample(bankWeights,k,u,v));packed.setX(m,0);
        color.setXYZ(m,sample(colors,k,u,v,3,0),sample(colors,k,u,v,3,1),sample(colors,k,u,v,3,2));
      }
      pos.setXYZ(m,px,cell.base[n],pz);uv.setXY(m,px/27,pz/27);
    }
    for(const a of [uv,bank,packed,color]){markRange(a,start*a.itemSize,V*a.itemSize);a.needsUpdate=true;}
    return cell;
  }
  function updateCell(cell){
    const start=cell.slot*V;
    let low=Infinity,high=-Infinity;
    for(let n=0;n<V;n++){
      cell.rendered[n]=effective(cell,n);
      const y=Math.fround(cell.base[n]-cell.rendered[n]);
      pos.setY(start+n,y);
      low=Math.min(low,y);high=Math.max(high,y);
    }
    cell.box.min.y=low;cell.box.max.y=high;
    // Base terrain normals stay continuous; only the indentation adds slope.
    const dx=(gx[cell.i+1]-gx[cell.i])/DIV,dz=(gz[cell.j+1]-gz[cell.j])/DIV;
    for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
      const n=j*SIDE+i,l=Math.max(0,i-1),r=Math.min(DIV,i+1),t=Math.max(0,j-1),b=Math.min(DIV,j+1);
      const sx=(cell.rendered[j*SIDE+r]-cell.rendered[j*SIDE+l])/((r-l)*dx);
      const sz=(cell.rendered[b*SIDE+i]-cell.rendered[t*SIDE+i])/((b-t)*dz);
      vec.fromArray(cell.restNormals,3*n);
      vec.x+=sx;vec.z+=sz;vec.normalize();
      normal.setXYZ(start+n,vec.x,vec.y,vec.z);
    }
    for(const a of [pos,normal]){markRange(a,start*3,V*3);a.needsUpdate=true;}
    dirty=true;
  }
  function remove(cell){
    hideCell(cell.k,false);active.delete(cell.k);free.push(cell.slot);slots[cell.slot]=null;
    pos.array.fill(0,cell.slot*V*3,(cell.slot+1)*V*3);
    markRange(pos,cell.slot*V*3,V*3);pos.needsUpdate=true;
    recycled.push(cell);
    const last=drawCells.pop();
    if(last!==cell){drawCells[cell.drawIndex]=last;writeDraw(last,cell.drawIndex);}
    dirty=true;
  }
  function flush(){
    for(const index of changedTiles)index.needsUpdate=true;
    changedTiles.clear();
    if(dirty){
      mesh.visible=active.size>0;geom.setDrawRange(0,drawCells.length*I);
      // Cull the entire patch batch when the trail is behind the camera.
      mesh.userData.snowCells=active.size;
      // Bound the live cells, not the 200,000 vertices in the backing buffer.
      bounds.makeEmpty();
      for(const cell of drawCells)bounds.union(cell.box);
      if(drawCells.length)bounds.expandByScalar(.00025);
      geom.boundingBox=bounds;
      geom.boundingSphere=bounds.getBoundingSphere(sphere);
      dirty=false;
    }
  }
  function stamp(x,z,yaw,steer=0,kind="vehicle",loaded=false,previous=null){
    const pressureAt=makeContactPressure(x,z,yaw,steer,kind,loaded,previous);
    const {minX,maxX,minZ,maxZ}=contactBounds(x,z,yaw,kind,previous);
    const twin=kind==='utility',hull=kind==='sled';
    const fx=Math.sin(yaw),fz=Math.cos(yaw),travel=previous?.endDistance??0;
    const changed=[];
    if(maxX<gx[0]||minX>gx[nx-1]||maxZ<gz[0]||minZ>gz[nz-1])return changed;
    const il=interval(gx,minX),ir=interval(gx,maxX),jl=interval(gz,minZ),jr=interval(gz,maxZ);
    // Keep current contacts live even after the bounded fine-geometry pool is full.
    // Reclaim the oldest patch outside this footprint instead of permanently
    // refusing new stamps until it starts snowing.
    const protectedCell=cell=>cell.i>=il&&cell.i<=ir&&cell.j>=jl&&cell.j<=jr;
    function reclaim(){
      let oldest;
      for(const cell of active.values())if(!protectedCell(cell)&&(!oldest||cell.lastTouched<oldest.lastTouched))oldest=cell;
      if(oldest){
        // The restored coarse cell has zero indentation at its edge. Restore
        // matching shared vertices in its fine neighbours too, avoiding cracks.
        for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
          if((!dx&&!dz)||oldest.i+dx<0||oldest.i+dx>=nx-1||oldest.j+dz<0||oldest.j+dz>=nz-1)continue;
          const neighbor=active.get((oldest.j+dz)*nx+oldest.i+dx);
          if(!neighbor)continue;
          const minU=dx<0?DIV:0,maxU=dx>0?0:DIV,minV=dz<0?DIV:0,maxV=dz>0?0:DIV;
          let modified=false;
          for(let v=minV;v<=maxV;v++)for(let u=minU;u<=maxU;u++){
            const n=v*SIDE+u;if(neighbor.depth[n]>0){
              neighbor.depth[n]=0;
              if(tread)tread.setZ(neighbor.slot*V+n,0);
              modified=true;
            }
          }
          if(modified){
            if(tread){markRange(tread,neighbor.slot*V*4,V*4);tread.needsUpdate=true;}
            updateCell(neighbor);changed.push(boundsFor(neighbor));
          }
        }
        changed.push(boundsFor(oldest));remove(oldest);
      }
    }
    for(let j=jl;j<=jr;j++)for(let i=il;i<=ir;i++){
      const k=j*nx+i;
      if(tileIds[k]<0)continue;
      if(!grid?.fine.has(k)&&Math.max(depths[k],depths[k+1],depths[k+nx],depths[k+nx+1])<.015&&
        (!grid||Math.max(grid.coarse[k*grid.stride+fields.packed],grid.coarse[(k+1)*grid.stride+fields.packed],
          grid.coarse[(k+nx)*grid.stride+fields.packed],grid.coarse[(k+nx+1)*grid.stride+fields.packed])<.025))continue;
      let cell=active.get(k),modified=false;
      // Clip the sampling window to the swept footprint, including its
      // shared boundary vertices. A corner hit need not sample 625 points.
      const du=DIV/(gx[i+1]-gx[i]),dv=DIV/(gz[j+1]-gz[j]);
      const u0=Math.max(0,Math.floor((minX-gx[i])*du)),u1=Math.min(DIV,Math.ceil((maxX-gx[i])*du));
      const v0=Math.max(0,Math.floor((minZ-gz[j])*dv)),v1=Math.min(DIV,Math.ceil((maxZ-gz[j])*dv));
      for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){
        const px=THREE.MathUtils.lerp(gx[i],gx[i+1],u/DIV),pz=THREE.MathUtils.lerp(gz[j],gz[j+1],v/DIV);
        const pressure=pressureAt(px,pz);
        if(pressure<.002)continue;
        const n=v*SIDE+u;
        const pack=cell?packed.getX(cell.slot*V+n):grid?grid.sampleCell(k,u/DIV,v/DIV,fields.packed):0;
        const loose=cell?cell.loose[n]:sample(depths,k,u/DIV,v/DIV);
        const base=cell?cell.base[n]:sample(heights,k,u/DIV,v/DIV);
        // Keep a little packed-road compression, but never push the
        // shoreline below its actual driving surface.
        const amount=Math.min(Math.max(0,base+.035),snowSink(loose,pressure,pack,pack>.01&&rutAt?rutAt(px,pz):0)*compressionVariation(px,pz));
        if(amount<.0005)continue;
        if(!cell){
          if(!canCompress(px,pz))continue;
          if(!free.length)reclaim();cell=makeCell(k);
          if(!cell)continue;
          cell.compressible[n]=2;
        }
        // Clearance and shoreline do not change; remember the result for
        // subsequent passes instead of repeating a polygon/road search.
        if(!cell.compressible[n])cell.compressible[n]=canCompress(px,pz)?2:1;
        if(cell.compressible[n]!==2)continue;
        const prior=effective(cell,n);
        if(tread && amount>=prior-.0001){
          // Positive weight = scanned track, negative = smooth ski/hull.
          // Write this once per contact, not once per pixel per frame.
          const side=(px-x)*fz-(pz-z)*fx,along=(px-x)*fx+(pz-z)*fz;
          const lateral=twin?(Math.abs(side)-.222)*1.237:side;
          const belt=!hull&&along<.49&&Math.abs(lateral)<.33;
          const weight=belt?Math.min(1,pressure/.93):-Math.min(1,pressure/(hull?.45:.57));
          tread.setXYZW(cell.slot*V+n,.54+lateral*.52,travel+along,weight,clock);
        }else if(tread)tread.setW(cell.slot*V+n,clock);
        cell.depth[n]=Math.max(prior,amount);
        cell.born[n]=clock;modified=true;
      }
      if(modified){
        if(tread){markRange(tread,cell.slot*V*4,V*4);tread.needsUpdate=true;}
        cell.lastTouched=clock;updateCell(cell);changed.push(boundsFor(cell));
      }
    }
    flush();
    return changed;
  }
  function offsetAt(x,z){
    if(x<gx[0]||x>gx[nx-1]||z<gz[0]||z>gz[nz-1])return 0;
    const i=interval(gx,x),j=interval(gz,z),cell=active.get(j*nx+i);
    if(!cell)return 0;
    const u=clamp((x-gx[i])/(gx[i+1]-gx[i])*DIV,0,DIV),v=clamp((z-gz[j])/(gz[j+1]-gz[j])*DIV,0,DIV);
    const a=Math.min(DIV-1,Math.floor(u)),b=Math.min(DIV-1,Math.floor(v)),n=b*SIDE+a,start=cell.slot*V;
    // Sample exactly the rendered fine triangles (not a different analytic surface).
    const d=q=>cell.base[q]-pos.getY(start+q);
    return tri(d(n),d(n+1),d(n+SIDE),d(n+SIDE+1),u-a,v-b);
  }
  function tick(value){
    clock=value;
    // Spread the two-second recovery sweep across simulation ticks. After
    // a clock jump, visit each slot at most once, even in a long session.
    const stop=Math.floor(clock*CAP/2);
    if(stop<=recoveryStep)return [];
    recoveryStep=Math.max(recoveryStep,stop-CAP);
    const changed=[];
    while(recoveryStep<stop){
      const cell=slots[recoveryStep++%CAP];
      if(!cell||clock-cell.created<620*.32)continue;
      let alive=false,fading=false;
      for(let n=0;n<V;n++)if(cell.depth[n]>0){
        const age=clock-cell.born[n];
        if(age<620)alive=true;
        if(age>=620*.32)fading=true;
      }
      if(!alive){changed.push(boundsFor(cell));remove(cell);}
      else if(fading){updateCell(cell);changed.push(boundsFor(cell));}
    }
    flush();
    return changed;
  }
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  function cull(view,secondary){
    // Replacement cells share a single draw and an index buffer with
    // their tread layer. Trim its ends, keeping stable slots and physics.
    if(!mobile||!drawCells.length)return;
    let first=0,end=drawCells.length;
    if(!(secondary?.mirror??(secondary&&!secondary.shadowRadius))){
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      while(first<end&&!frustum.intersectsBox(drawCells[first].box))first++;
      while(end>first&&!frustum.intersectsBox(drawCells[end-1].box))end--;
    }
    mesh.visible=first<end;
    geom.setDrawRange(first*I,(end-first)*I);
  }
  function reset(){
    for(const cell of active.values())remove(cell);
    clock=recoveryStep=0;flush();
  }
  return {registerTile,stamp,offsetAt,tick,cull,reset};
}
