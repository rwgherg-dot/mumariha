import * as THREE from 'three';
import { createSnowImprints } from './61-snow-imprints.js?v=stream7';

// Boots retain their small existing decals. Vehicle and hull marks now live
// on the terrain itself (shared by roads and the deformable snow surface).
function footTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=256;
  const c=canvas.getContext('2d');
  c.clearRect(0,0,128,256);c.save();
  c.beginPath();c.moveTo(64,8);c.bezierCurveTo(89,8,105,24,105,70);
  c.bezierCurveTo(104,102,91,125,89,145);c.lineTo(91,204);
  c.quadraticCurveTo(88,245,65,247);c.quadraticCurveTo(36,245,34,209);
  c.lineTo(39,146);c.bezierCurveTo(39,121,22,97,23,67);
  c.bezierCurveTo(24,28,40,9,64,8);c.closePath();
  c.fillStyle='rgba(106,128,145,.37)';c.fill();
  c.strokeStyle='rgba(222,239,250,.50)';c.lineWidth=7;c.stroke();c.clip();
  for(let y=23;y<240;y+=22){
    const width=y<125?72:52;
    c.strokeStyle='rgba(61,79,99,.31)';c.lineWidth=8;
    c.beginPath();c.moveTo(64-width/2,y);c.lineTo(64,y+8);c.lineTo(64+width/2,y);c.stroke();
    c.strokeStyle='rgba(238,247,253,.28)';c.lineWidth=3;
    c.beginPath();c.moveTo(64-width/2,y+5);c.lineTo(64,y+13);c.lineTo(64+width/2,y+5);c.stroke();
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
    shader.uniforms.trailClock=clock;shader.uniforms.trailLife={value:life};
    shader.vertexShader='attribute float trailBirth; attribute float trailOpacity; varying float trailBorn; varying float trailAlpha;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntrailBorn=trailBirth;trailAlpha=trailOpacity;');
    shader.fragmentShader='uniform float trailClock; uniform float trailLife; varying float trailBorn; varying float trailAlpha;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.a*=trailAlpha*(1.-smoothstep(trailLife*.32,trailLife,max(0.,trailClock-trailBorn)));
    `);
  };
  mat.customProgramCacheKey=()=>'snow-boots-fade-v3';
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Следы ботинок';mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true;mesh.renderOrder=3;scene.add(mesh);
  let next=0,oldest=0,count=0,dirty=false,rangeDirty=false;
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
      const n=(start+i)*3;position[n+1]=world.trackHeight(position[n],position[n+2]);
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
    if(world.isIce(x,z))return;
    const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=fz,rz=-fx;
    const cx=x+rx*side,cz=z+rz*side;if(world.isIce(cx,cz))return;
    const packed=world.snowPackingAt?.(cx,cz)??Number(world.isCleared(cx,cz));
    const strength=1-.31*packed,start=next*V;
    remember(next,cx,cz);
    for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
      const r=(i/(COLS-1)-.5)*.15,f=(j/(ROWS-1)-.5)*.30;
      const px=cx+rx*r+fx*f,pz=cz+rz*r+fz*f,n=start+j*COLS+i;
      position[n*3]=px;position[n*3+2]=pz;birth[n]=clock.value;opacity[n]=world.isIce(px,pz)?0:strength;
    }
    project(next);
    for(const name of ['trailBirth','trailOpacity'])geo.attributes[name].addUpdateRange(start,V);
    dates[next]=clock.value;
    if(count===capacity)oldest=(oldest+1)%capacity;else count++;
    next=(next+1)%capacity;dirty=rangeDirty=true;
  }
  return {stamp,changed,
    flush(){
      while(count&&Math.fround(clock.value)-dates[oldest]>=life+.01){forget(oldest);oldest=(oldest+1)%capacity;count--;rangeDirty=true;}
      for(const slot of reproject)project(slot);reproject.clear();
      if(dirty){for(const name of ['position','trailBirth','trailOpacity'])geo.attributes[name].needsUpdate=true;dirty=false;}
      if(rangeDirty)updateRange();
    },
    reset(){buckets.clear();slotKeys.fill(undefined);reproject.clear();next=oldest=count=0;rangeDirty=true;updateRange();dirty=false;},
    get count(){return count;},
  };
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
    const start=()=>samples.set(key,{x,z,kind,carry:0,side:1,distance:0,yaw:pose.yaw,steer:pose.steer,
      mark:(kind!=='foot'&&(world.canImprint?.(x,z)??!world.isIce(x,z)))?{x,z,yaw:pose.yaw}:null});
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
    let progress=step-previous.carry;
    while(progress<=dist){
      const t=progress/dist,px=previous.x+dx*t,pz=previous.z+dz*t;
      if(kind==='foot'){foot.stamp(px,pz,heading+previous.side*.065,previous.side*.105);previous.side*=-1;}
      else if(world.canImprint?.(px,pz)??!world.isIce(px,pz)){
        const yaw=a+dyaw*t;
        const steer0=Number(previous.steer)||0,steer1=Number(pose.steer)||0,steer=steer0+(steer1-steer0)*t;
        const loaded=Boolean(pose.loaded);
        foot.changed(world.deformSnow?.(px,pz,yaw,steer,kind,loaded,previous.mark));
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
