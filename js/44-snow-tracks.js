import * as THREE from 'three';
import { createSnowImprints } from './61-snow-imprints.js?v=book1';

// Boots retain their small existing decals. Vehicle and hull marks now live
// on the terrain itself (shared by roads and the deformable snow surface).
function footTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=256;
  const c=canvas.getContext('2d');
  c.clearRect(0,0,128,256);c.save();
  // Compressed snow and softly lit crumbly rim, not a solid grey boot
  // silhouette. The footprint remains dynamic and is projected onto
  // precisely the same ground as the player's feet.
  c.beginPath();c.moveTo(64,10);c.bezierCurveTo(89,9,104,27,104,68);
  c.bezierCurveTo(105,100,92,126,89,145);c.lineTo(91,204);
  c.quadraticCurveTo(88,244,65,247);c.quadraticCurveTo(36,245,34,209);
  c.lineTo(39,146);c.bezierCurveTo(38,121,22,97,23,67);
  c.bezierCurveTo(24,28,40,9,64,10);c.closePath();
  const floor=c.createLinearGradient?.(0,0,128,0);
  if(floor?.addColorStop){
    floor.addColorStop(0,'rgba(118,146,171,.24)');
    floor.addColorStop(.21,'rgba(152,176,195,.18)');
    floor.addColorStop(.58,'rgba(206,225,239,.12)');
    floor.addColorStop(1,'rgba(112,146,173,.26)');
  }
  c.fillStyle=floor?.addColorStop?floor:'rgba(145,173,196,.19)';c.fill();
  c.strokeStyle='rgba(236,246,254,.35)';c.lineWidth=5;c.stroke();c.clip();
  // Tread has separate broken lugs, with tiny snow-filled gaps.
  let seed=8147;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
  for(let y=24;y<240;y+=22){
    const width=y<125?72:52;
    for(const side of [-1,1]){
      const x=64+side*(width*.24),shift=(rnd()-.5)*3;
      c.beginPath();c.moveTo(x-side*width*.17,y+shift);
      c.lineTo(x+side*width*.19,y+7+shift);
      c.strokeStyle='rgba(98,135,166,.20)';c.lineWidth=7;c.lineCap='round';c.stroke();
      c.beginPath();c.moveTo(x-side*width*.17,y+3+shift);
      c.lineTo(x+side*width*.18,y+10+shift);
      c.strokeStyle='rgba(242,249,255,.25)';c.lineWidth=2;c.stroke();
    }
  }
  for(let i=0;i<140;i++){
    const x=22+rnd()*84,y=14+rnd()*226;
    c.fillStyle=rnd()>.45?'rgba(234,246,253,.16)':'rgba(119,156,182,.10)';
    c.fillRect(x,y,1+rnd()*3,1+rnd()*3);
  }
  c.restore();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;return map;
}
function boots(scene,world,clock){
  const capacity=3500,COLS=3,ROWS=3,V=9,stride=24,life=500;
  const position=new Float32Array(capacity*V*3),uv=new Float32Array(capacity*V*2);
  const birth=new Float32Array(capacity*V),opacity=new Float32Array(capacity*V);
  const index=new Uint16Array(capacity*stride);
  for(let i=0;i<capacity;i++){
    const v=i*V;let k=i*stride;
    for(let j=0;j<ROWS;j++)for(let x=0;x<COLS;x++){
      const n=v+j*COLS+x;uv[n*2]=x/(COLS-1);uv[n*2+1]=j/(ROWS-1);
      if(j<ROWS-1&&x<COLS-1){index.set([n,n+COLS,n+1,n+1,n+COLS,n+COLS+1],k);k+=6;}
    }
  }
  const geo=new THREE.BufferGeometry();
  const attr=(name,array,size,dynamic=true)=>geo.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(dynamic?THREE.DynamicDrawUsage:THREE.StaticDrawUsage));
  attr('position',position,3);attr('uv',uv,2,false);attr('trailBirth',birth,1);attr('trailOpacity',opacity,1);
  attr('normal',Float32Array.from({length:capacity*V*3},(_,i)=>i%3===1?1:0),3,false);
  geo.setIndex(new THREE.BufferAttribute(index,1));geo.setDrawRange(0,0);
  const mat=new THREE.MeshStandardMaterial({map:footTexture(),roughness:1,metalness:0,transparent:true,
    depthWrite:false,alphaTest:.008,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.bootFrost=world.icePowder.frost;shader.uniforms.bootCover=world.icePowder.cover;
    shader.uniforms.trailClock=clock;shader.uniforms.trailLife={value:life};
    shader.vertexShader='attribute float trailBirth; attribute float trailOpacity; varying float trailBorn; varying float trailAlpha; varying vec2 bootWorld;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbootWorld=position.xz;trailBorn=trailBirth;trailAlpha=trailOpacity;');
    shader.fragmentShader='uniform sampler2D bootFrost; uniform float bootCover; uniform float trailClock; uniform float trailLife; varying float trailBorn; varying float trailAlpha; varying vec2 bootWorld;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float imprint=abs(trailAlpha);
      if(trailAlpha<0.){
        vec2 coord=bootWorld/45.;
        vec2 d=mat2(.79,-.61,.61,.79)*coord*.54+vec2(.34,.63);
        float mask=.57*texture2D(bootFrost,coord).g+.31*texture2D(bootFrost,d*vec2(1.2,2.8)).g
          +.12*texture2D(bootFrost,d*vec2(.46,5.9)+vec2(.23,.12)).g+bootCover*.28;
        imprint*=smoothstep(.2,.72,smoothstep(.35,.76,mask));
      }
      diffuseColor.a*=imprint*(1.-smoothstep(trailLife*.32,trailLife,max(0.,trailClock-trailBorn)));
    `);
  };
  mat.customProgramCacheKey=()=>'snow-boots-relief-v4';
  const mesh=new THREE.Mesh(geo,mat);
  mesh.userData.travelWarmup=true;
  mesh.name='Следы ботинок';mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true;mesh.renderOrder=3;scene.add(mesh);
  let limit=capacity,next=0,oldest=0,count=0,dirty=false,newPrint=false,rangeDirty=false;
  const dates=new Float32Array(capacity),materials=[mat,mat];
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
    const margin=.2;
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
    const start=slot*V;
    for(let i=0;i<V;i++){
      const n=(start+i)*3;position[n+1]=world.isIce(position[n],position[n+2])?.006:world.trackHeight(position[n],position[n+2]);
    }
    geo.attributes.position.addUpdateRange(start*3,V*3);dirty=true;
  }
  function updateRange(){
    mesh.visible=count>0;geo.clearGroups();
    if(count&&oldest+count>capacity){
      mesh.material=materials;geo.setDrawRange(0,capacity*stride);
      geo.addGroup(0,(oldest+count-capacity)*stride,0);
      geo.addGroup(oldest*stride,(capacity-oldest)*stride,1);
    }else{
      mesh.material=mat;geo.setDrawRange(oldest*stride,count*stride);
    }
    rangeDirty=false;
  }
  function stamp(x,z,yaw,side=0){
    if(!limit)return;
    if(!world.isIce(x,z)&&world.canImprint?.(x,z)===false)return;
    const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx;
    const cx=x+rx*side,cz=z+rz*side;if(!world.isIce(cx,cz)&&world.canImprint?.(cx,cz)===false)return;
    const packed=world.snowPackingAt?.(cx,cz)??Number(world.isCleared(cx,cz));
    const variation=.85+.15*Math.abs(Math.sin(cx*17.53+cz*31.29));
    const strength=(1-.48*packed)*variation,start=next*V;
    remember(next,cx,cz);
    for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
      const r=(i/(COLS-1)-.5)*.15,f=(j/(ROWS-1)-.5)*.30;
      const px=cx+rx*r+fx*f,pz=cz+rz*r+fz*f,n=start+j*COLS+i;
      position[n*3]=px;position[n*3+2]=pz;birth[n]=clock.value;opacity[n]=world.isIce(px,pz)?-strength:world.canImprint?.(px,pz)===false?0:strength;
    }
    project(next);
    for(const name of ['trailBirth','trailOpacity'])geo.attributes[name].addUpdateRange(start,V);
    dates[next]=clock.value;
    if(count===limit){if(limit<capacity)forget(oldest);oldest=(oldest+1)%capacity;}else count++;
    next=(next+1)%capacity;dirty=newPrint=rangeDirty=true;
  }
  return {stamp,changed,
    setLimit(value){
      limit=value??capacity;
      while(count>limit){forget(oldest);oldest=(oldest+1)%capacity;count--;}
      updateRange();
    },
    flush(){
      while(count&&Math.fround(clock.value)-dates[oldest]>=life+.01){forget(oldest);oldest=(oldest+1)%capacity;count--;rangeDirty=true;}
      for(const slot of reproject)project(slot);reproject.clear();
      // Reprojection under a passing sled changes only vertex positions.
      // Setting needsUpdate with no ranges re-uploads the entire buffer.
      if(dirty){geo.attributes.position.needsUpdate=true;dirty=false;}
      if(newPrint){
        geo.attributes.trailBirth.needsUpdate=geo.attributes.trailOpacity.needsUpdate=true;
        newPrint=false;
      }
      if(rangeDirty)updateRange();
    },
    reset(){buckets.clear();slotKeys.fill(undefined);reproject.clear();next=oldest=count=0;rangeDirty=true;updateRange();dirty=newPrint=false;},
    get count(){return count;},
  };
}

// Run only in the startup scissor pass. The first step and the first
// track must not allocate the full dynamic buffers or link new programs.
// Also stage resident terrain behind the camera, never unloaded tiles.
export function warmTravelSurfaces(scene,draw,includeTerrain=true){
  const saved=[];
  try{
    for(const mesh of scene.children){
      const {geometry:g,userData}=mesh;
      if(!g?.attributes.position)continue;
      if(userData.travelWarmup){
        if(mesh.visible||g.drawRange.count!==0)continue;
        saved.push([mesh,false,mesh.frustumCulled,0,0]);
        mesh.visible=true;mesh.frustumCulled=false;
        // The tread overlay uses the same geometry and depth as its parent.
        for(const layer of mesh.children){
          if(layer.geometry!==g)continue;
          saved.push([layer,layer.visible,layer.frustumCulled]);
          layer.visible=true;layer.frustumCulled=false;
        }
      }else if(includeTerrain&&userData.snowTerrain){
        // Include resident terrain behind the initial view. A first pan
        // should not be the moment its vertex and index buffers reach GL.
        saved.push([mesh,mesh.visible,mesh.frustumCulled,g.drawRange.start,g.drawRange.count]);
        mesh.visible=true;mesh.frustumCulled=false;
      }else continue;
      // Three uploads the index buffer only for a nonempty draw range.
      g.setDrawRange(0,3);
    }
    draw();
  }finally{
    for(const [mesh,visible,cull,start,count] of saved){
      mesh.visible=visible;
      mesh.frustumCulled=cull;
      if(count!==undefined)mesh.geometry.setDrawRange(start,count);
    }
  }
}

export function createSnowTracks(scene,world){
  const clock={value:0},foot=boots(scene,world,clock);
  // Production worlds expose the material-bound field. A standalone field
  // is useful for physics/headless tests without a fully constructed world.
  const imprints=world.imprints??createSnowImprints({west:-1000,east:1500,north:-1500,south:1500},{loadScans:false});
  const samples=new Map();
  function follow(key,pose,kind,active,seen){
    if(!active||!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.z)){samples.delete(key);return;}
    if(kind==='vehicle'&&pose.edition==='trail')kind='utility';
    seen.add(key);
    const x=pose.x,z=pose.z,previous=samples.get(key);
    const start=()=>{
      const mark=(kind!=='foot'&&(world.canImprint?.(x,z)??!world.isIce(x,z)))?{x,z,yaw:pose.yaw,steer:pose.steer}:null;
      samples.set(key,{x,z,kind,carry:0,side:1,distance:0,yaw:pose.yaw,steer:pose.steer,
        mark,physicalMark:mark,physicalTravel:0,firstContact:true});
    };
    if(!previous||previous.kind!==kind){start();return;}
    const dx=x-previous.x,dz=z-previous.z,dist=Math.hypot(dx,dz);
    // Respawns and network resyncs never draw a long phantom mark through the square.
    if(dist>7){start();return;}
    if(dist<.0005){previous.yaw=pose.yaw;previous.steer=pose.steer;return;}
    const step=kind==='foot'?.51:kind==='sled'?.58:.46;
    const heading=Math.atan2(dx,dz);
    const a=Number.isFinite(previous.yaw)?previous.yaw:heading,b=Number.isFinite(pose.yaw)?pose.yaw:a;
    const dyaw=Math.atan2(Math.sin(b-a),Math.cos(b-a));
    // Keep the 7.8cm tread phase continuous through curves and when reversing.
    const direction=Math.cos(heading-(a+dyaw*.5))<0?-1:1;
    // Physical compression follows the current load, not the last image
    // stamp. Keep a separate small-distance cadence; on a fast update
    // sweep the real footprint between samples without leaving gaps.
    if(kind!=='foot'){
      previous.physicalTravel+=dist;
      const allowed=world.canImprint?.(x,z)??!world.isIce(x,z);
      if(!allowed){
        previous.physicalMark=null;previous.firstContact=true;
        previous.physicalTravel=0;
      }else if(previous.physicalTravel>=(previous.firstContact?.045:.30)){
        let from=previous.physicalMark;
        const origin=from&&Number.isFinite(from.yaw)?from:{x:previous.x,z:previous.z,yaw:a,steer:previous.steer};
        const deltaYaw=Math.atan2(Math.sin(b-origin.yaw),Math.cos(b-origin.yaw));
        const path=Math.hypot(x-origin.x,z-origin.z);
        const count=Math.max(1,Math.ceil(path/.62),Math.ceil(Math.abs(deltaYaw)/.24));
        for(let i=1;i<=count;i++){
          const t=i/count,px=origin.x+(x-origin.x)*t,pz=origin.z+(z-origin.z)*t;
          const yaw=origin.yaw+deltaYaw*t,steer=(Number(origin.steer)||0)+((Number(pose.steer)||0)-(Number(origin.steer)||0))*t;
          if(world.canImprint?.(px,pz)??!world.isIce(px,pz)){
            // Mobile treads use the same path coordinate as the pressure
            // samples, instead of a second series of GPU contact records.
            if(from&&imprints.contactOnly)from.endDistance=previous.distance+direction*(dist-path*(1-t));
            foot.changed(world.deformSnow?.(px,pz,yaw,steer,kind,Boolean(pose.loaded),from));
            from={x:px,z:pz,yaw,steer};
          }else from=null;
        }
        previous.physicalMark=from;previous.firstContact=false;previous.physicalTravel=0;
      }
    }
    let progress=step-previous.carry;
    while(progress<=dist&&(kind==='foot'||!imprints.contactOnly)){
      const t=progress/dist,px=previous.x+dx*t,pz=previous.z+dz*t;
      if(kind==='foot'){foot.stamp(px,pz,heading+previous.side*.065,previous.side*.105);previous.side*=-1;}
      else if(world.canImprint?.(px,pz)??!world.isIce(px,pz)){
        const yaw=a+dyaw*t;
        const steer0=Number(previous.steer)||0,steer1=Number(pose.steer)||0,steer=steer0+(steer1-steer0)*t;
        const loaded=Boolean(pose.loaded);
        imprints.stamp(px,pz,yaw,steer,previous.distance+direction*progress,kind,loaded,previous.mark);
        previous.mark={x:px,z:pz,yaw};
      }else previous.mark=null;
      progress+=step;
    }
    previous.distance+=direction*dist;previous.carry=(previous.carry+dist)%step;
    previous.x=x;previous.z=z;previous.yaw=pose.yaw;previous.steer=pose.steer;
  }
  const sledActive=s=>Boolean(s&&(s.speed>.045||s.tow==='vehicle'||s.tow==='hand'));
  return {
    setFootLimit:foot.setLimit,
    update(dt,weather,local,roster=[]){
      if(!(dt>0))return;
      clock.value+=dt*(.72+3.1*(weather?.snowfall||0)**2+5.3*(weather?.storm||0));
      imprints.advance(clock.value);foot.changed(world.updateSnowDeformation?.(clock.value));
      const seen=new Set(),occupied=new Set(roster.filter(p=>p.riding).map(p=>p.riding));
      follow('local-foot',local?.position,'foot',Boolean(local?.walking),seen);
      follow('local-bike',local?.vehicle,'vehicle',Boolean(local?.driving),seen);
      follow('local-sled',local?.sled,'sled',sledActive(local?.sled),seen);
      for(const p of roster){
        const vehicle=p.phase==='vehicle'&&p.vehicle;
        follow('bike:'+p.id,p.vehicle,'vehicle',Boolean(vehicle),seen);
        const walking=!vehicle&&!p.riding&&!p.helicopter?.occupied&&!p.dance&&['idle','walk','holding'].includes(p.phase);
        follow('foot:'+p.id,p,'foot',walking,seen);
        const sled=p.sled?{...p.sled,loaded:occupied.has(p.id)}:null;
        follow('sled:'+p.id,sled,'sled',sledActive(sled),seen);
      }
      for(const key of samples.keys())if(!seen.has(key))samples.delete(key);
      foot.flush();imprints.flush();
    },
    reset(){samples.clear();foot.reset();imprints.reset();clock.value=0;world.resetSnowDeformation?.();},
    get counts(){return {foot:foot.count,vehicle:imprints.count};},
  };
}
