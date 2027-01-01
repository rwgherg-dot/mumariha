import * as THREE from 'three';
import {createBorealForest} from './100-boreal.js?v=forestBudget1';
import {leaderAngle} from './112-forest-views.js?v=forestBudget1';
import {cameraRadius} from './76-terrain-stream.js?v=mobilePerf2';
import { GLTFLoader } from '../assets/vendor/three-addons/loaders/GLTFLoader.js';

// The shore is the forest boundary. Low frequencies choose whole stands,
// while small changes in exposure shape the edges and gaps within a grove.
const snowFir={models:['spruceFar'],low:9,high:17,width:1.04,snow:.92,foliage:0};
const ridgeFir={models:['spruceFar'],low:12,high:21,width:.86,snow:.49,foliage:0};
const silverGrove={models:['winter0','winter4','winter6'],low:7,high:14,width:1.02,snow:.96,foliage:.5};
const shelteredGrove={models:['winter7','winter8'],low:6,high:12,width:1.09,snow:.41,foliage:1};

function standAt(x,z,shore,elevation,noise){
  // Warp the margins, so changes of species follow coves and low ground.
  const u=x+62*(noise(x*.012+14,z*.012)-.5);
  const v=z+55*(noise(x*.015,z*.015-9)-.5);
  const shelter=noise(u/175+2.7,v/145-3.1);
  const ridge=.67*noise(u/235-6.1,v/192+.8)+.33*THREE.MathUtils.smoothstep(elevation,4,22);
  const edge=THREE.MathUtils.smoothstep(shore,16,96);
  if(shelter>.72 && shore>22 && ridge<.58)return shelteredGrove;
  if(ridge<.28 || (shelter<.58 && ridge<.68-.4*edge))return silverGrove;
  if(ridge>.69 && shore>46)return ridgeFir;
  return snowFir;
}

export function createMappedForest(scene,baseCamp,height,shoreDistance,area,noise){
  const meshes=[], spruceBatches=[];
  const loader=new GLTFLoader();
  const mobile=matchMedia('(pointer: coarse), (hover: none)').matches ||
    (navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=820);
  let seed=821934;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const turn=Math.PI*2;
  const pose=new THREE.Matrix4(),rotation=new THREE.Euler(),scale=new THREE.Vector3();
  const color=new THREE.Color();
  const hidden=new THREE.Matrix4().makeScale(0,0,0);
  const batches=new Map();
  const nearby=[], active=new Map();
  let options={trees:100,detail:1,shadows:0}, loadingNear=false, nearFailed=false, lastScan=-Infinity;
  let scanX=Infinity,scanZ=Infinity;
  let lowLoaded=false, readyCallback=null;

  // A tree's form is part of the site, independent of the order in which
  // cells load or how many neighbours the density setting happens to show.
  const occupied=new Map();
  const bucket=(x,z)=>Math.floor(x/6)*65536+Math.floor(z/6);
  function room(x,z,radius){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=occupied.get(bucket(x+i*6,z+j*6));
      if(!group)continue;
      for(const p of group){
        if((p.x-x)**2+(p.z-z)**2<(radius+p.radius)**2)return false;
      }
    }
    return true;
  }
  function plant(x,z,h,w,stand,model,permanent=false,ground=height(x,z),shore=45){
    const roll=random(),age=h/stand.high;
    const site=noise(x*.032+151,z*.032-62);
    const exposed=stand===ridgeFir||shore<30;
    const juvenile=age<.39||(age<.55&&roll<.49);
    const form=juvenile?2:roll<(exposed?.53:.15)?3:roll<.61+.28*(site-.5)?1:0;
    let angle=random()*turn;
    if(form===3){
      // Orient the shorter side into the prevailing wind. Local shelter
      // varies slowly across a slope, not with each frame's weather.
      const tilt=leaderAngle(Math.round(stand.foliage*2),form);
      angle=tilt+.45+.98*(site-.5)+.29*Math.sin(angle);
    }
    const p={x,y:ground-.06,z,height:h,width:w,angle,form,
      lean:(random()-.5)*(juvenile?.112:.065),v:model,tone:.84+random()*.2,
      snow:Math.min(1,stand.snow*(.85+.22*random()+.10*site)*(form===3?.79:1)),
      foliage:stand.foliage};
    const size=model==='spruceFar'?160:220;
    const key=model+'/'+(permanent?'lodge':Math.floor(x/size)+'/'+Math.floor(z/size));
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(p);
    const id=bucket(x,z);
    if(!occupied.has(id))occupied.set(id,[]);
    occupied.get(id).push({x,z,radius:Math.min(2.85,.58+h*w*.116)});
  }
  // Existing collidable trees take precedence over natural regrowth.
  for(const [i,t] of baseCamp.lodgeTrees.entries()){
    const stand=t.grove?silverGrove:snowFir;
    plant(t.x,t.z,t.height,.91+(i%4)*.07,stand,stand.models[i%stand.models.length],true);
  }
  const spacing=9.6;
  for(let z=area.north+spacing*.5;z<area.south;z+=spacing)for(let x=area.west+spacing*.5;x<area.east;x+=spacing){
    // Warp the seed lattice before thinning it, with a second layer of
    // young trees in gaps. A family shares the surrounding grove's species.
    const px=x+(random()-.5)*spacing*1.14+5*(noise(x*.037,z*.037+51)-.5);
    const pz=z+(random()-.5)*spacing*1.14+5*(noise(x*.037-23,z*.037)-.5);
    if(px<area.west||px>area.east||pz<area.north||pz>area.south)continue;
    const shore=shoreDistance(px,pz);
    if(shore<4.2)continue;
    const patch=noise(px*.024+7,pz*.024-5);
    const edge=THREE.MathUtils.smoothstep(shore,4,36);
    if(random()<.055+.55*edge*THREE.MathUtils.smoothstep(patch,.59,.925))continue;
    const ground=height(px,pz);
    const stand=standAt(px,pz,shore,ground,noise);
    const h=THREE.MathUtils.lerp(stand.low,stand.high,.34*patch+.66*random())*(.63+.37*edge);
    const w=stand.width*(.85+.30*random());
    if(!room(px,pz,Math.min(2.85,.58+h*w*.116))||baseCamp.clearsTree(px,pz,h*w*.28+1.4))continue;
    const model=stand.models[Math.floor(random()*stand.models.length)];
    plant(px,pz,h,w,stand,model,false,ground,shore);
    const seedlings=noise(px*.048-27,pz*.048+11);
    if(random()>.13+.29*(1-edge)+.38*THREE.MathUtils.smoothstep(seedlings,.44,.81))continue;
    const direction=random()*turn;
    const count=seedlings>.68?3:seedlings>.52?2:1;
    for(let i=0;i<count;i++){
      const theta=direction+i*1.53+random()*.53,reach=3.5+random()*3.2;
      const sx=px+Math.cos(theta)*reach,sz=pz+Math.sin(theta)*reach;
      if(sx<area.west||sx>area.east||sz<area.north||sz>area.south)continue;
      const distance=shoreDistance(sx,sz);
      const size=Math.min(h*.62,2.25+random()*3.45);
      if(distance<3.4||!room(sx,sz,.59+size*.14)||baseCamp.clearsTree(sx,sz,size*.3+1.4))continue;
      plant(sx,sz,size,w*1.08,stand,model,false,height(sx,sz),distance);
    }
  }
  occupied.clear();

  function poseAt(p){
    const width=p.height*p.width;
    return pose.makeRotationFromEuler(rotation.set(p.lean,p.angle,0))
      .scale(scale.set(width,p.height,width)).setPosition(p.x,p.y,p.z);
  }

  // Transform the local box by projecting its half-extents onto each world
  // axis. Read the rounded instance matrix that the GPU will actually use.
  const center=new THREE.Vector3(),half=new THREE.Vector3();
  function woodlandBounds(mesh){
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    geometry.boundingBox.getCenter(center);
    geometry.boundingBox.getSize(half).multiplyScalar(.5);
    const box=new THREE.Box3(),m=mesh.instanceMatrix.array;
    const {min,max}=box;
    for(let i=0;i<m.length;i+=16){
      const x=m[i]*center.x+m[i+4]*center.y+m[i+8]*center.z+m[i+12];
      const y=m[i+1]*center.x+m[i+5]*center.y+m[i+9]*center.z+m[i+13];
      const z=m[i+2]*center.x+m[i+6]*center.y+m[i+10]*center.z+m[i+14];
      const dx=Math.abs(m[i])*half.x+Math.abs(m[i+4])*half.y+Math.abs(m[i+8])*half.z;
      const dy=Math.abs(m[i+1])*half.x+Math.abs(m[i+5])*half.y+Math.abs(m[i+9])*half.z;
      const dz=Math.abs(m[i+2])*half.x+Math.abs(m[i+6])*half.y+Math.abs(m[i+10])*half.z;
      min.x=Math.min(min.x,x-dx);max.x=Math.max(max.x,x+dx);
      min.y=Math.min(min.y,y-dy);max.y=Math.max(max.y,y+dy);
      min.z=Math.min(min.z,z-dz);max.z=Math.max(max.z,z+dz);
    }
    return box.expandByScalar(1e-7);
  }
  const breeze={value:new THREE.Vector4()};
  function prepareMaterial(m){
    m.transparent=false;
    m.alphaTest=.38;
    m.depthWrite=true;
    m.side=THREE.DoubleSide;
    m.roughness=1;
    m.metalness=0;
    m.envMapIntensity=.15;
    // Both LODs carry brightness, snow load and foliage type in instanceColor.
    // Radial lighting rounds out the distant crossed cards. Their normals
    // alone are vertical and would never collect any snow on the crowns.
    m.onBeforeCompile=shader=>{
      shader.uniforms.breeze=breeze;
      const varyings='uniform vec4 breeze; varying vec4 treeCover; varying vec3 crownDirection;\n';
      shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        float swayPhase=breeze.z+dot(instanceMatrix[3].xz,vec2(.124,.087));
        vec2 localFlow=vec2(dot(normalize(instanceMatrix[0].xz),breeze.xy),dot(normalize(instanceMatrix[2].xz),breeze.xy));
        transformed.xz+=localFlow*max(position.y,0.)*smoothstep(.15,1.,position.y)*breeze.w*(.024+.012*sin(swayPhase)+.006*sin(1.71*swayPhase));
        #endif
      `).replace('#include <color_vertex>', `
        #include <color_vertex>
        treeCover=vec4(1.,.8,0.,position.y);
        #ifdef USE_INSTANCING_COLOR
          treeCover.xyz=instanceColor;
        #endif
        vec3 branch=vec3(position.x,.055+.055*position.y,position.z);
        #ifdef USE_INSTANCING
          branch=mat3(instanceMatrix)*branch;
        #endif
        crownDirection=mat3(modelViewMatrix)*branch;
      `);
      shader.fragmentShader=varyings+shader.fragmentShader
        .replace('#include <color_fragment>','')
        .replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          vec3 texel=diffuseColor.rgb;
          float crown=smoothstep(.11,.47,treeCover.w);
          float needles=1.-step(.25,treeCover.z);
          float leaves=step(.75,treeCover.z);
          float rime=1.-needles-leaves;
          float bright=dot(texel,vec3(.22,.71,.07));
          // Keep the warm bark visible through the snow. The atlas already
          // contains small patches of white and dark needles inside each bough.
          float bark=smoothstep(.004,.064,texel.r-texel.b);
          float green=smoothstep(.004,.068,texel.g-texel.r);
          float tips=smoothstep(.025,.39,bright);
          float canopy=crown*(1.-bark*(1.-green)*(.86-.54*rime));
          float upward=clamp(inverseTransformDirection(normal,viewMatrix).y,0.,1.);
          float snow=clamp(treeCover.y*canopy*(.12+1.12*tips+.27*upward+.34*rime),0.,1.);
          vec3 foliage=mix(texel,texel*vec3(.44,.67,.67),needles*green);
          // Dry leaves persist only in the sheltered stands. The brighter
          // tips still have white frost, even above this warmer underlayer.
          vec3 copper=mix(vec3(.082,.039,.018),vec3(.48,.25,.095),tips);
          foliage=mix(foliage,copper,leaves*canopy*(1.-smoothstep(.32,.68,bright)));
          vec3 fresh=mix(vec3(.53,.63,.74),vec3(.98,.985,1.),tips);
          diffuseColor.rgb=mix(foliage,fresh,snow)*treeCover.x;
          normal=normalize(mix(normal,normalize(crownDirection),.42*canopy));
        `);
    };
    if(m.map)m.map.anisotropy=Math.min(4,options.filtering||1);
    m.needsUpdate=true;
    return m;
  }
  function getModels(gltf){
    const out=new Map();
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;
      out.set(o.name,{geometry:o.geometry,material:prepareMaterial(o.material)});
    });
    return out;
  }
  function release(p){
    active.get(p).visible=false;
    active.delete(p);
    p.mesh.setMatrixAt(p.index,poseAt(p));
    p.mesh.instanceMatrix.addUpdateRange(p.index*16,16);
    p.mesh.instanceMatrix.needsUpdate=true;
  }
  function restore(){
    for(const p of active.keys())release(p);
  }
  function limit(){
    if(options.nearTrees!==1)return 0;
    return mobile?(options.trees>=90?4:2):(options.trees>=90?16:8);
  }
  // Adaptive quality can shed the high-poly trees without rebuilding the
  // forest, reattaching all instances or reloading the shared atlas.
  function setNearTrees(value,pressure=0){
    if(options.nearTrees===2){
      boreal.setPressure(pressure);
      return;
    }
    const enabled=value?1:0;
    if(options.nearTrees===enabled)return;
    options.nearTrees=enabled;
    if(!enabled)restore();
    else loadNear();
    lastScan=-Infinity;
  }
  function loadNear(){
    if(!limit()||loadingNear||nearby.length||nearFailed)return;
    loadingNear=true;
    loader.load(new URL('../assets/models/forest-near.glb?v=forest1',import.meta.url).href,gltf=>{
      const a=getModels(gltf).get('spruceNear');
      loadingNear=false;
      if(!a){nearFailed=true;return;}
      // One detailed spruce has 21,503 triangles. Independent bounds let
      // Three cull trees behind each camera, including shadow and mirror views.
      // All slots still share the same geometry, texture and shader.
      for(let i=0;i<(mobile?4:16);i++){
        const tree=new THREE.InstancedMesh(a.geometry,a.material,1);
        tree.name='Detailed spruce LOD';
        tree.castShadow=Boolean(options.shadows);
        tree.receiveShadow=true;
        tree.visible=false;
        tree.matrixAutoUpdate=false;
        nearby.push(tree);
        scene.add(tree);
      }
      lastScan=-Infinity;
    },undefined,err=>{loadingNear=false;nearFailed=true;console.warn('Detailed spruce unavailable; using lightweight LOD.',err);});
  }
  // Keep deterministic placement data; allocate instancing buffers only
  // for cells within range. A wider exit radius avoids churn on boundaries.
  const cells=[],queued=[];
  const boreal=createBorealForest(scene,loader,cells,poseAt,mobile);
  let cursor=0;
  let view=null, lastX=Infinity, lastZ=Infinity, lastRadius=-1;
  function configure(mesh){
    mesh.count=mesh.userData.lodgeLandscape?mesh.userData.treeCount:Math.round(mesh.userData.treeCount*options.trees/100);
    mesh.visible=mesh.count>0;
    mesh.castShadow=Boolean(options.shadows);
    if(mesh.material.map&&!mesh.material.isMeshBasicMaterial)mesh.material.map.anisotropy=Math.min(4,options.filtering||1);
  }
  function attach(cell){
    const {asset,trees,type}=cell;
    const mesh=new THREE.InstancedMesh(asset.geometry,asset.material,trees.length);
    mesh.userData.treeCount=trees.length;
    mesh.userData.lodgeLandscape=cell.lodgeLandscape;
    mesh.name='Mapped woodland '+type;
    for(let i=0;i<trees.length;i++){
      const p=trees[i];
      mesh.setMatrixAt(i,poseAt(p));
      // The high bits identify the species. The low bits choose the
      // matching set of baked views, even in a partly visible cell.
      mesh.setColorAt(i,color.setRGB(p.tone,p.snow,p.foliage+p.form/16));
      p.mesh=mesh;p.index=i;
    }
    // The full stand is static. Boreal mode may enlarge its own copy.
    cell.bounds??=woodlandBounds(mesh);
    mesh.boundingBox=cell.bounds.clone();
    mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    mesh.matrixAutoUpdate=false;
    mesh.receiveShadow=true;
    configure(mesh);
    scene.add(mesh);meshes.push(mesh);
    cell.mesh=mesh;
    boreal.setCell(cell);
    if(type==='spruceFar')spruceBatches.push(cell);
  }
  function detach(cell){
    const mesh=cell.mesh;
    for(const p of cell.trees){
      if(active.has(p))release(p);
      p.mesh=null;
    }
    meshes.splice(meshes.indexOf(mesh),1);
    if(cell.type==='spruceFar')spruceBatches.splice(spruceBatches.indexOf(cell),1);
    scene.remove(mesh);
    mesh.dispose(); // geometry and materials belong to the shared forest atlas
    cell.mesh=null;
    boreal.invalidate(cell);
  }
  function loadQueued(){
    if(cursor>=queued.length)return;
    const deadline=performance.now()+(options.targetFPS>=90 ? .65 : 1.5);
    const end=Math.min(queued.length,cursor+(options.stream||queued.length));
    while(cursor<end){
      attach(queued[cursor++]);
      if(performance.now()>=deadline)break;
    }
  }
  function stream(camera,force=false){
    if(!lowLoaded||!camera)return;
    const {x,z}=camera.position;
    // Keep batches resident through temporary camera zooms.
    const radius=options.woods||cameraRadius(camera,Math.min(1,camera.zoom));
    if(!force&&Math.abs(x-lastX)<12&&Math.abs(z-lastZ)<12&&radius===lastRadius)return loadQueued();
    lastX=x;lastZ=z;lastRadius=radius;
    // Continue this queue across frames instead of rescanning the whole map
    // on every deferred batch. Moving to a new region invalidates pending work.
    queued.length=cursor=0;
    for(const cell of cells){
      const dx=Math.max(0,cell.minX-x,x-cell.maxX),dz=Math.max(0,cell.minZ-z,z-cell.maxZ);
      const range=radius+(options.woods?(cell.mesh?20:5):(cell.mesh?120:56));
      const d2=dx*dx+dz*dz;
      const wanted=(cell.lodgeLandscape||options.trees>0)&&d2<=range*range;
      if(wanted&&!cell.mesh){
        if(!options.stream||d2<90*90)attach(cell);
        else {cell.priority=d2;queued.push(cell);}
      }
      if(!wanted&&cell.mesh)detach(cell);
    }
    if(queued.length){
      queued.sort((a,b)=>a.priority-b.priority);
      loadQueued();
    }
  }
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  function cull(camera,secondary,settings){
    // Reuse resident batches as the budget changes. Only future uploads
    // follow the new cadence, so steering never reloads a tree model.
    if(settings){
      options.targetFPS=settings.targetFPS;
      options.stream=settings.stream;
    }
    // The built-in sphere test admits whole 300 m batches at the sides of
    // the screen. A tight box is particularly useful when looking down.
    boreal.position(camera);
    const shadow2=(secondary?.shadowRadius||0)**2;
    const mirror=secondary?.mirror??(secondary&&!shadow2);
    if(!mirror){
      // The terrain stream already refreshed the camera world transform.
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const {x,z}=camera.position;
    for(const mesh of meshes){
      if(!mesh.count)continue;
      const box=mesh.boundingBox;
      const dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
      mesh.visible=mirror||(shadow2>0&&dx*dx+dz*dz<=shadow2)||frustum.intersectsBox(box);
    }
  }
  function apply(next){
    restore();
    options={...next};
    stream(view,true);
    for(const mesh of meshes)configure(mesh);
    boreal.configure(options);
    for(const tree of nearby)tree.castShadow=Boolean(options.shadows);
    loadNear();
    lastScan=-Infinity;
  }
  function load(onReady){
    readyCallback=onReady;
    loader.load(new URL('../assets/models/forest-low.glb?v=forest1',import.meta.url).href,gltf=>{
      const models=getModels(gltf);
      if(!models.has('spruceFar')){console.warn('Forest asset lacks spruceFar');return;}
      for(const [key,trees] of batches){
        const type=key.split('/')[0],asset=models.get(type)||models.get('spruceFar');
        for(let i=trees.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[trees[i],trees[j]]=[trees[j],trees[i]];}
        let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
        for(const p of trees){
          minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
          minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
        }
        const tallest=trees.reduce((h,p)=>Math.max(h,p.height),0);
        cells.push({type,asset,trees,tallest,minX,maxX,minZ,maxZ,mesh:null,lodgeLandscape:key.endsWith("/lodge")});
      }
      lowLoaded=true;
      apply(options);
      readyCallback?.();
    },undefined,err=>console.error('Could not load mapped winter forest:',err));
  }
  function update(camera,dt,weather){
    view=camera;stream(camera);
    boreal.updateWind(dt,weather);
    breeze.value.set(Math.cos(weather.direction),Math.sin(weather.direction),breeze.value.z+dt*1.6,Math.min(1,(weather.gustWind??weather.wind)/22));
    if(!lowLoaded||!nearby.length||!limit())return;
    const now=performance.now();
    if(now-lastScan<280)return;
    if(lastScan!==-Infinity&&Math.abs(scanX-camera.position.x)<.45&&Math.abs(scanZ-camera.position.z)<.45)return;
    lastScan=now;scanX=camera.position.x;scanZ=camera.position.z;
    const maxDist=mobile?26:44,max2=maxDist*maxDist;
    const candidates=[];
    for(const {mesh,trees} of spruceBatches){
      // An in-place camera turn must not reassign the expensive LOD slots.
      if(!mesh.count)continue;
      const s=mesh.boundingSphere,dx=s.center.x-camera.position.x,dz=s.center.z-camera.position.z;
      if(dx*dx+dz*dz>(s.radius+maxDist)**2)continue;
      for(let i=0;i<mesh.count;i++){
        const p=trees[i],dx=p.x-camera.position.x,dz=p.z-camera.position.z,dist=dx*dx+dz*dz;
        if(dist<max2)candidates.push({p,dist:active.has(p)?dist*.9:dist});
      }
    }
    candidates.sort((a,b)=>a.dist-b.dist);
    const next=candidates.slice(0,limit()).map(c=>c.p);
    // Distance order changes much more often than membership. Keep each
    // selected tree in place, uploading only the incoming/outgoing instances.
    for(const p of active.keys())if(!next.includes(p))release(p);
    for(const p of next){
      if(active.has(p))continue;
      const tree=nearby.find(slot=>!slot.visible);
      tree.setMatrixAt(0,poseAt(p));
      tree.setColorAt(0,color.setRGB(p.tone,p.snow,p.foliage));
      tree.computeBoundingSphere();
      tree.instanceMatrix.needsUpdate=true;
      tree.instanceColor.needsUpdate=true;
      tree.visible=true;
      active.set(p,tree);
      p.mesh.setMatrixAt(p.index,hidden);
      p.mesh.instanceMatrix.addUpdateRange(p.index*16,16);
      p.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {cells,load,apply,update,cull,setNearTrees};
}
