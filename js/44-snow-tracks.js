import * as THREE from 'three';

// Reusable decal batches; remote traces use the rendered roster poses.
// The vehicle scan is a local asset and the terrain underneath is compacted.
function footTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=256;
  const c=canvas.getContext('2d');
  c.clearRect(0,0,128,256);
  {
    c.save();
    c.beginPath();c.moveTo(64,8);c.bezierCurveTo(89,8,105,24,105,70);
    c.bezierCurveTo(104,102,91,125,89,145);c.lineTo(91,204);
    c.quadraticCurveTo(88,245,65,247);c.quadraticCurveTo(36,245,34,209);
    c.lineTo(39,146);c.bezierCurveTo(39,121,22,97,23,67);
    c.bezierCurveTo(24,28,40,9,64,8);c.closePath();
    c.fillStyle='rgba(106,128,145,.37)';c.fill();
    c.strokeStyle='rgba(222,239,250,.50)';c.lineWidth=7;c.stroke();
    c.clip();
    for(let y=23;y<240;y+=22){
      const width=y<125?72:52;
      c.strokeStyle='rgba(61,79,99,.31)';c.lineWidth=8;
      c.beginPath();c.moveTo(64-width/2,y);c.lineTo(64,y+8);c.lineTo(64+width/2,y);c.stroke();
      c.strokeStyle='rgba(238,247,253,.28)';c.lineWidth=3;
      c.beginPath();c.moveTo(64-width/2,y+5);c.lineTo(64,y+13);c.lineTo(64+width/2,y+5);c.stroke();
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;return map;
}

function batch(scene,world,kind,capacity,clock) {
  const vehicle=kind==='sled';
  // Extra cross-track vertices at the ski and tread edges keep the original
  // scan conforming to a real rut instead of bridging across the depression.
  const cross=vehicle?[-.775,-.60,-.51,-.45,-.36,-.30,-.235,-.12,0,.12,.235,.30,.36,.45,.51,.60,.775]:[-.075,0,.075];
  const COLS=cross.length,ROWS=3,VERTICES=COLS*ROWS,TRIS=(COLS-1)*(ROWS-1)*2;
  const position=new Float32Array(capacity*VERTICES*3);
  const uv=new Float32Array(capacity*VERTICES*2);
  const birth=new Float32Array(capacity*VERTICES);
  const opacity=new Float32Array(capacity*VERTICES),along=new Float32Array(capacity*VERTICES);
  const index=new (vehicle?Uint32Array:Uint16Array)(capacity*TRIS*3);
  for(let i=0;i<capacity;i++){
    const v=i*VERTICES;let k=i*TRIS*3;
    for(let j=0;j<ROWS;j++)for(let x=0;x<COLS;x++){
      const n=v+j*COLS+x;uv[n*2]=cross[x]/(vehicle?1.55:.15)+.5;uv[n*2+1]=along[n]=j/(ROWS-1);
      if(j<ROWS-1&&x<COLS-1){index.set([n,n+COLS,n+1,n+1,n+COLS,n+COLS+1],k);k+=6;}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('trailAlong',new THREE.BufferAttribute(along,1));
  geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(capacity*VERTICES*3).map((_,i)=>i%3===1?1:0),3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('trailBirth',new THREE.BufferAttribute(birth,1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('trailOpacity',new THREE.BufferAttribute(opacity,1).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(index,1));geometry.setDrawRange(0,0);
  // The downloaded colour and bump scans are the only vehicle texture.
  // Never silently substitute the old hand-painted bars if loading fails.
  let scanReady=!vehicle;
  const material=new THREE.MeshStandardMaterial({map:vehicle?null:footTexture(),bumpScale:vehicle?.026:0,roughness:1,metalness:0,transparent:true,
    depthWrite:false,alphaTest:.008,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const life=kind==='foot'?500:620;
  material.onBeforeCompile=shader=>{
    shader.uniforms.trailClock=clock;
    shader.uniforms.trailLife={value:life};
    shader.vertexShader='attribute float trailBirth; attribute float trailOpacity; attribute float trailAlong; varying float trailBorn; varying float trailAlpha; varying float trailV;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntrailBorn=trailBirth;trailAlpha=trailOpacity;trailV=trailAlong;');
    shader.fragmentShader='uniform float trailClock; uniform float trailLife; varying float trailBorn; varying float trailAlpha; varying float trailV;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.a*=trailAlpha*(1.-smoothstep(trailLife*.32,trailLife,max(0.,trailClock-trailBorn)));
      ${vehicle?'diffuseColor.a*=smoothstep(0.,.10,trailV)*(1.-smoothstep(.90,1.,trailV));':''}
    `);
  };
  material.customProgramCacheKey=()=>vehicle?'snowmobile-scan-v2':'snow-tracks-fade-v2';
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=kind==='foot'?'Следы ботинок':'Следы гусениц и лыж';
  mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true;mesh.renderOrder=3;scene.add(mesh);
  let next=0,oldest=0,count=0,dirty=false,rangeDirty=false;
  if(vehicle&&typeof document.createElementNS==='function'){
    const loader=new THREE.TextureLoader();

    const failed=error=>console.warn('Не загрузился оригинальный скан следа снегохода:',error);
    const load=(file,onLoad)=>loader.load(new URL('../assets/graphics/snowmobile/'+file+'?v=scanrestore1',import.meta.url).href,onLoad,undefined,failed);
    load('track-color.webp',scan=>{
      scan.colorSpace=THREE.SRGBColorSpace;scan.wrapT=THREE.RepeatWrapping;scan.anisotropy=4;
      material.map=scan;scanReady=true;material.needsUpdate=true;rangeDirty=true;
    });
    load('track-bump.webp',bump=>{
      bump.wrapT=THREE.RepeatWrapping;bump.anisotropy=4;
      material.bumpMap=bump;material.needsUpdate=true;
    });
  }
  const dates=new Float32Array(capacity);
  const materials=[material,material];
  const stride=TRIS*3;
  function updateRange(){
    mesh.visible=count>0&&scanReady;
    geometry.clearGroups();
    // Preserve the original physical index order, even after the ring wraps.
    // Only fully transparent, expired stamps are omitted.
    if(count && oldest+count>capacity){
      mesh.material=materials;
      geometry.setDrawRange(0,capacity*stride);
      geometry.addGroup(0,(oldest+count-capacity)*stride,0);
      geometry.addGroup(oldest*stride,(capacity-oldest)*stride,1);
    }else{
      mesh.material=material;
      geometry.setDrawRange(oldest*stride,count*stride);
    }
    rangeDirty=false;
  }
  const buckets=new Map(),slotKeys=new Array(capacity),centers=new Float32Array(capacity*2),reproject=new Set(),BUCKET=4;
  const key=(x,z)=>Math.floor(x/BUCKET)+':'+Math.floor(z/BUCKET);
  function forget(slot){
    const k=slotKeys[slot],b=buckets.get(k);
    if(b){b.delete(slot);if(!b.size)buckets.delete(k);}
    slotKeys[slot]=undefined;reproject.delete(slot);
  }
  function remember(slot,x,z){
    forget(slot);
    const k=key(x,z);let b=buckets.get(k);if(!b)buckets.set(k,b=new Set());
    b.add(slot);slotKeys[slot]=k;centers[slot*2]=x;centers[slot*2+1]=z;
  }
  function changed(bounds){
    if(!bounds?.length)return;
    const margin=vehicle?.9:.2;
    for(const {minX,maxX,minZ,maxZ} of bounds)
      for(let j=Math.floor((minZ-margin)/BUCKET);j<=Math.floor((maxZ+margin)/BUCKET);j++)
        for(let i=Math.floor((minX-margin)/BUCKET);i<=Math.floor((maxX+margin)/BUCKET);i++){
          const b=buckets.get(i+':'+j);
          if(b)for(const slot of b){
            const x=centers[slot*2],z=centers[slot*2+1];
            if(x>=minX-margin&&x<=maxX+margin&&z>=minZ-margin&&z<=maxZ+margin)reproject.add(slot);
          }
        }
  }
  function project(slot){
    const start=slot*VERTICES;
    for(let i=0;i<VERTICES;i++){
      const n=(start+i)*3;position[n+1]=world.trackHeight(position[n],position[n+2]);
    }
    if(vehicle){
      const normals=geometry.getAttribute('normal');
      for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
        const l=(start+j*COLS+Math.max(0,i-1))*3,r=(start+j*COLS+Math.min(COLS-1,i+1))*3;
        const t=(start+Math.max(0,j-1)*COLS+i)*3,b=(start+Math.min(ROWS-1,j+1)*COLS+i)*3;
        const ax=position[b]-position[t],ay=position[b+1]-position[t+1],az=position[b+2]-position[t+2];
        const bx=position[r]-position[l],by=position[r+1]-position[l+1],bz=position[r+2]-position[l+2];
        const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,k=1/Math.max(.00001,Math.hypot(nx,ny,nz));
        normals.setXYZ(start+j*COLS+i,nx*k,ny*k,nz*k);
      }
    }
    for(const name of vehicle?['position','normal']:['position']){
      const attr=geometry.getAttribute(name);attr.addUpdateRange(start*3,VERTICES*3);
    }
    dirty=true;
  }
  function stamp(x,z,yaw,side=0,distance=0) {
    if(world.isIce(x,z))return false;
    const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx;
    const length=vehicle?.69:.30;
    const cx=x+rx*side,cz=z+rz*side;
    if(world.isIce(cx,cz))return false;
    const strength=world.isCleared(cx,cz) ? (vehicle?.55:.69) : (vehicle?.86:1);
    const start=next*VERTICES;
    remember(next,cx,cz);
    for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
      const r=cross[i],f=(j/(ROWS-1)-.5)*length;
      const px=cx+rx*r+fx*f,pz=cz+rz*r+fz*f,n=start+j*COLS+i;
      position[n*3]=px;position[n*3+2]=pz;
      if(vehicle)uv[n*2+1]=(distance+f)/6.2;
      birth[n]=clock.value;opacity[n]=world.isIce(px,pz)?0:strength;
    }
    project(next);reproject.delete(next);
    for(const [name,size] of [['trailBirth',1],['trailOpacity',1],...(vehicle?[['uv',2]]:[])]){
      const attr=geometry.getAttribute(name);attr.addUpdateRange(start*size,VERTICES*size);
    }
    dates[next]=clock.value;
    if(count===capacity) oldest=(oldest+1)%capacity;
    else count++;
    next=(next+1)%capacity;dirty=rangeDirty=true;
    return true;
  }
  return {
    stamp,changed,
    flush(){
      // Shader clock and birth attributes are float32. Leave a small rounding
      // margin after the exact zero-alpha threshold rather than fading early.
      while(count && Math.fround(clock.value)-dates[oldest]>=life+.01){
        forget(oldest);oldest=(oldest+1)%capacity;count--;rangeDirty=true;
      }
      for(const slot of reproject)project(slot);
      reproject.clear();
      if(dirty){
        for(const name of ['position','trailBirth','trailOpacity',...(vehicle?['uv','normal']:[])])geometry.getAttribute(name).needsUpdate=true;
        dirty=false;
      }
      if(rangeDirty)updateRange();
    },
    reset(){buckets.clear();slotKeys.fill(undefined);reproject.clear();next=oldest=count=0;rangeDirty=true;updateRange();dirty=false;},
    get count(){return count;},
  };
}

export function createSnowTracks(scene,world) {
  const clock={value:0},foot=batch(scene,world,'foot',3500,clock),sled=batch(scene,world,'sled',2400,clock);
  const samples=new Map();
  const changed=bounds=>{foot.changed(bounds);sled.changed(bounds);};
  function follow(key,pose,kind,active,seen) {
    if(!active||!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.z)){samples.delete(key);return;}
    seen.add(key);
    const x=pose.x,z=pose.z,previous=samples.get(key);
    if(!previous){samples.set(key,{x,z,carry:0,side:1,distance:0,yaw:pose.yaw,steer:pose.steer});return;}
    const dx=x-previous.x,dz=z-previous.z,dist=Math.hypot(dx,dz);
    // Never connect a teleport, resync, or respawn with an artificial trail.
    if(dist>7){samples.set(key,{x,z,carry:0,side:1,distance:0,yaw:pose.yaw,steer:pose.steer});return;}
    if(dist<.0005){previous.yaw=pose.yaw;previous.steer=pose.steer;return;}
    const step=kind==='foot' ? .51 : .58;
    const heading=Math.atan2(dx,dz);
    let progress=step-previous.carry;
    while(progress<=dist){
      const t=progress/dist,px=previous.x+dx*t,pz=previous.z+dz*t;
      if(kind==='foot'){
        const side=previous.side*.105;
        foot.stamp(px,pz,heading+previous.side*.065,side);previous.side*=-1;
      }else {
        const a=Number.isFinite(previous.yaw)?previous.yaw:heading,b=Number.isFinite(pose.yaw)?pose.yaw:a;
        const yaw=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
        const steer0=Number(previous.steer)||0,steer1=Number(pose.steer)||0;
        changed(world.deformSnow?.(px,pz,yaw,steer0+(steer1-steer0)*t));
        // Use the travel direction for the scan strip (continuous on a curve),
        // but the actual interpolated body and ski angles for compaction.
        const scanYaw=Math.cos(heading-yaw)<0?heading+Math.PI:heading;
        sled.stamp(px,pz,scanYaw,0,previous.distance+progress);
      }
      progress+=step;
    }
    previous.distance+=dist;previous.carry=(previous.carry+dist)%step;previous.x=x;previous.z=z;previous.yaw=pose.yaw;previous.steer=pose.steer;
  }
  return {
    update(dt,weather,local,roster=[]){
      if(!(dt>0))return;
      // Accumulation clock: light snowfall gradually erases traces, strong
      // snowstorms fill them much faster. Fixed ring capacity limits memory.
      clock.value+=dt*(.72+3.1*(weather?.snowfall||0)**2+5.3*(weather?.storm||0));
      changed(world.updateSnowDeformation?.(clock.value));
      const seen=new Set();
      follow('local-foot',local?.position,'foot',Boolean(local?.walking),seen);
      follow('local-bike',local?.vehicle,'sled',Boolean(local?.driving),seen);
      for(const p of roster){
        const vehicle=p.phase==='vehicle'&&p.vehicle;
        follow('bike:'+p.id,p.vehicle,'sled',Boolean(vehicle),seen);
        const walking=!vehicle&&!p.riding&&!p.helicopter?.occupied&&!p.dance&&['idle','walk','holding'].includes(p.phase);
        follow('foot:'+p.id,p,'foot',walking,seen);
      }
      for(const key of samples.keys())if(!seen.has(key))samples.delete(key);
      foot.flush();sled.flush();
    },
    reset(){samples.clear();foot.reset();sled.reset();clock.value=0;world.resetSnowDeformation?.();},
    get counts(){return {foot:foot.count,vehicle:sled.count};},
  };
}

