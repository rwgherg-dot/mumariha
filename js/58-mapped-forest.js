import * as THREE from 'three';
import {cameraRadius} from './76-terrain-stream.js?v=mobilePerf2';
import { GLTFLoader } from '../assets/vendor/three-addons/loaders/GLTFLoader.js';

// 128 × 128 mask traced from the player's marked-up gameplay map.
// Grid holes in the paint were closed offline. Shore and road checks below
// take precedence, so a rough brush stroke can never put a tree on the ice.
const marks=atob('/////////AAAAf/////+AP////////////////////D/////////////////////////////////////////f////////////////////3////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////wAB//+///+D//AAAB//4AAAAP//v///AAAAAAAAAAAAAAB//7///gAAAAAAAAAAAAAAf/+///wAAAAAAAAAAAAAAH//v//4AAAAAAAAAAAAAAA//7//+AAAAAAAAAAAAAAAH/+///AAAAAAAAAAAAAAAA//v//wAAAAAAAAAAAAAAAH/7//8AAAAAAAAAAAAAAAB/+//+AAAAAAAAAAAAAAAAf/v//AAAAAAAAAAAAAAAAH////gAAAAAAAAAAAAAAAB////4AAAAAAAAAAAAAAAAf///8AAAAAAAAAAAAAAAB////+AAAAAAAAAAAAAAAB/////gAAAAAAAAAAAAAAAf////4AAAAAAAAAAAAAAAH////8AAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAB/////wAAAAAAAAAAAAAAAf////8AAAAAAAAAAAAAAAP//+//AAAAAAAAAAAAAAAD///v/wAAAAAAAAAAAAAAB/////8AAAAAAAAAAAAAAAf//+//AAAAAAAAAAAAAAAP///v/4AAAAAAAAAAAAAAH/////+AAAAAAAAAAAAAAB//////gAAAAAAAAAAAAAAf/////8AAAAAAAAAAAAAAH//////AAAAAAAAAAAAAAD//////4AAAAAAAAAAAAAB//////+AAAAAAAAAAAAAA///////wAAAAAAAAAAAAAf//////8AAAAAAAAAAAAAP///////AAAAAAAAAAAAAH////9//wAAAAAAAAAAAAD/////f/+AAAAAAAAAAAAB/////3//gAAAAAAAAAAAA/////8//4AAAAAAAAAAAAP/////P/+AAAAAAAAAAAAH/////z//gAAAAAAAAAAAB/////8//4AAAAAAAAAAAAf/////P//AAAAAAAAAAAAH/////x//wAAAAAAAAAAAB/////8f/+AAAAAAAAAAAAP/////H//gAAAAAAAAAAAD/////x//8AAAAAAAAAAAAf////8f//gAAAAAAAAAAAD/////H//4AAAAAAAAAAAA/////x//+AAAAAAAAAAAAP////8f//gAAAAAAAAAAAB/////H//4AAAAAAAAAAAAf////x///gAAAAAAAAAAAD////8f///AAAAAAAAAAAA/////H///+AAAAAAAAAAAH////x////4AAAAAAAAAABAA//8f////gAAAAAAAAAAYAP//H////+AAAAAAAAAAH////x/////wAAAAAAAAAB////8/////+AAAAAAAAAAf////P/////gAAAAAAAAAH////z/////+AAAAAAAAAB////8//////wAAAAAAAAAf////f//////AAAAAAAAAH////3//////+AAAAAAAAB////////////8AAAAAAAAf////////////gAAAAAAAD////////////8AAAAAAAA//////////////8AAAAAAP/////////////hgAAAAAD////////////+AIAAAAAAP////////////gGAAAAAAD////////////4BgwAAAAAf/////8AAAAAAAwOAAAAAD//////AAAAAAAMHgAAAAAB/////x////4ADBsAAAAAAH//3/8YACAHwBgx/+AAAAB//9//GAAAAPhwMP/gAAAAf//f/xgAAAAf4DD/4AAAAP//3/8YAAAAAAAw/+AAAAH//9//EAAAAAAAGP/wAAAB///f/zAAAAAAABn/8AAAA///3/8wAAAAAAAP//AAAAf//9//4AAAAAAAD//wAAAP///f/+AAAAAAAA//8AAAH///n//gAAAAAAAP//AAAD///5//wAAAAAAAD//wAAA///+f/8AAAAAAAA//8AAAf///n//AAAAAAAAP//AAAH///5//wAAAAAAAD//4AAD///+f/4AAAAAAAA//+AAA////n/+AAAAAAAAP//gAAP///5//gAAAAAAAD//8AAH///+f/wAAAAAAAA///AAD////n/8AAAAAAAAP//4AA////5/+AAAAAAAAB//+AAP///+f/AAAAAAAAAf//gAH////n/wAAAAAAAAH//8AB////7/4AAAAAAAAB///AAf///+/8AAAAAAAAAf//wAP////v/AAAAAAAAAH//+AD//////gAAAAAAAAB///gB//////wAAAAAAAAAf//4B//////4AAAAAAAAAH///g//////8AAAAAD+AAB//////////+AAAAAD/wAA//////////8AAAAAB/+AAP/////////8AAAAAB//wAG//////////AAAAAA///ADP/////////wAAAA////4Az/////////8AAAD/////AM/////////+AAAB/////4DP/////////gAAA//////Bz/////////4AAAf/////8P//////8AD8AAAH//////gf///4AAAAAAAAB////n/4B/+AAAAAAAA=');
const west=-958,east=458,north=-1045,south=529;
function marked(x,z){
  const u=Math.round((x-west)/(east-west)*127),v=Math.round((z-north)/(south-north)*127);
  if(u<0||u>127||v<0||v>127)return false;
  const i=v*128+u;
  return Boolean(marks.charCodeAt(i>>3)&(128>>(i&7)));
}

export function createMappedForest(scene,village,height,shoreDistance,area){
  const meshes=[], spruceBatches=[], points=[];
  const loader=new GLTFLoader();
  const mobile=matchMedia('(pointer: coarse), (hover: none)').matches ||
    (navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=820);
  let seed=821934;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const turn=Math.PI*2;
  const pose=new THREE.Object3D();
  const color=new THREE.Color();
  const hidden=new THREE.Matrix4().makeScale(0,0,0);
  const variants=['winter0','winter1','winter2','winter3','winter4','winter5','winter6','winter7','winter8'];
  const batches=new Map();
  const nearby=[], active=new Map();
  let options={trees:100,detail:1,shadows:0}, loadingNear=false, nearFailed=false, lastScan=-Infinity;
  let scanX=Infinity,scanZ=Infinity;
  let lowLoaded=false, readyCallback=null;

  // One independently jittered position per cell. Dense woodland, slightly
  // larger clearings at the margins, and consistent positions on all clients.
  const spacing=12.2;
  for(let z=area.north+spacing*.5;z<area.south;z+=spacing)for(let x=area.west+spacing*.5;x<area.east;x+=spacing){
    const px=x+(random()-.5)*spacing*.82,pz=z+(random()-.5)*spacing*.82;
    if(!marked(px,pz)||shoreDistance(px,pz)<5.5)continue;
    const h=5+11*random()**.85;
    const w=.85+random()*.40;
    if(village.clearsTree(px,pz,h*w*.28+1.4))continue;
    // Keep an irregular treeline and small openings, not a plantation grid.
    if(random()<.10)continue;
    const deciduous=random()<.14;
    const v=deciduous?variants[Math.floor(random()*variants.length)]:'spruceFar';
    const scale=deciduous?h*(.76+random()*.22):h;
    const y=height(px,pz)-.055;
    const p={x:px,y,z:pz,height:scale,width:w,angle:random()*turn,lean:(random()-.5)*.045,v,tone:.84+random()*.22};
    points.push(p);
    const cell=px=>Math.floor(px/(deciduous?300:160));
    const key=v+'/'+cell(px)+'/'+cell(pz);
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(p);
  }

  // Base landscaping uses the same licensed tree assets and instance
  // machinery. These fixed trunks also have actual village colliders, so
  // they remain visible when the decorative woodland density is reduced.
  for(const [i,t] of (village.lodgeTrees||[]).entries()){
    const {x,z,height:scale,variant:v}=t;
    const p={x,y:height(x,z)-.06,z,height:scale,width:.88+(i%4)*.08,
      angle:i*2.399,lean:(i%3-1)*.025,v,tone:.88+(i%3)*.06};
    points.push(p);
    const key=v+'/lodge';
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(p);
  }
  function poseAt(p){
    pose.position.set(p.x,p.y,p.z);
    pose.rotation.set(p.lean,p.angle,0);
    pose.scale.set(p.height*p.width,p.height,p.height*p.width);
    pose.updateMatrix();
    return pose.matrix;
  }
  function prepareMaterial(m){
    m.transparent=false;
    m.alphaTest=.38;
    m.depthWrite=true;
    m.side=THREE.DoubleSide;
    m.roughness=1;
    m.metalness=0;
    m.envMapIntensity=.15;
    // Rime settles on upward-facing twigs. Keep dark bark visible.
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        float upward=inverseTransformDirection(normal,viewMatrix).y;
        float deposit=smoothstep(.04,.77,upward)*smoothstep(.016,.23,diffuseColor.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.91,.98),.69*deposit);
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
    if(options.nearTrees===0||!options.detail||options.trees<75)return 0;
    return mobile?(options.trees>=90?4:0):(options.trees>=90?16:8);
  }
  // Adaptive quality can shed the high-poly trees without rebuilding the
  // forest, reattaching all instances or reloading the shared atlas.
  function setNearTrees(value){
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
  let cursor=0;
  let view=null, lastX=Infinity, lastZ=Infinity, lastRadius=-1;
  function configure(mesh){
    mesh.count=mesh.userData.lodgeLandscape?mesh.userData.treeCount:Math.round(mesh.userData.treeCount*options.trees/100);
    mesh.visible=mesh.count>0;
    mesh.castShadow=Boolean(options.shadows);
    if(mesh.material.map)mesh.material.map.anisotropy=Math.min(4,options.filtering||1);
  }
  function attach(cell){
    const {asset,trees,type}=cell;
    const mesh=new THREE.InstancedMesh(asset.geometry,asset.material,trees.length);
    mesh.userData.treeCount=trees.length;
    mesh.userData.lodgeLandscape=cell.lodgeLandscape;
    mesh.userData.forestShade=true;
    mesh.name='Mapped woodland '+type;
    for(let i=0;i<trees.length;i++){
      const p=trees[i];
      mesh.setMatrixAt(i,poseAt(p));
      mesh.setColorAt(i,color.setRGB(p.tone,p.tone,p.tone));
      p.mesh=mesh;p.index=i;
    }
    mesh.computeBoundingBox();
    mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    mesh.matrixAutoUpdate=false;
    mesh.receiveShadow=true;
    configure(mesh);
    scene.add(mesh);meshes.push(mesh);
    cell.mesh=mesh;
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
    if(!lowLoaded||(!camera&&!options.extreme&&!options.cinematic))return;
    const {x,z}=camera?.position??{x:0,z:0};
    // Keep batches through temporary zooms. Neither static environment maps
    // nor the overscanned planar reflection need an infinite forest radius.
    const radius=options.woods||(camera?cameraRadius(camera,Math.min(1,camera.zoom))*(options.cinematic?1.16:1):Infinity);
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
        cells.push({type,asset,trees,minX,maxX,minZ,maxZ,mesh:null,lodgeLandscape:key.endsWith("/lodge")});
      }
      lowLoaded=true;
      apply(options);
      readyCallback?.();
    },undefined,err=>console.error('Could not load mapped winter forest:',err));
  }
  function update(camera){
    view=camera;stream(camera);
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
      tree.setColorAt(0,color.setRGB(p.tone,p.tone,p.tone));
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
  return {meshes,load,apply,update,restore,points,cull,setNearTrees};
}
