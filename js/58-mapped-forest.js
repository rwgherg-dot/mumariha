import * as THREE from 'three';
import {createBorealForest} from './100-boreal.js?v=treeRange1';
import {leaderAngle,encodeCrown,MAX_ZOOM_GAIN,TREE_DETAIL_MAX} from './112-forest-views.js?v=treeRange1';
import {lodgeOrigin} from './63-lodge-layout.js?v=cafeWalk1';
import {mobile} from './66-mobile.js';
import {cameraRadius} from './76-terrain-stream.js?v=mobilePerf2';
import { GLTFLoader } from '../assets/vendor/three-addons/loaders/GLTFLoader.js';

// The shore is the forest boundary. Low frequencies choose whole stands,
// while small changes in exposure shape the edges and gaps within a grove.
const snowFir={model:'spruceFar',low:11,high:18,width:1.26,snow:1,foliage:0};
const ridgeFir={model:'spruceFar',low:14,high:22,width:1.12,snow:.82,foliage:0};
const silverGrove={model:'winter0',low:9,high:16,width:1.28,snow:1,foliage:.5};
const inlandGrove={model:'winter0',low:11,high:17,width:1.17,snow:.96,foliage:.5};

function standAt(x,z,shore,elevation,noise){
  // Silver birch belts follow the water and wrap around the whole lodge.
  // Only broad inland slopes change species. Vary their margins in metres
  // so a noisy shoreline never scatters single firs among the birches.
  const edge=34+32*noise(x/86+8,z/94);
  if(shore<edge||(x-lodgeOrigin.x)**2+(z-lodgeOrigin.z)**2<115**2)return silverGrove;
  const u=x+56*(noise(x*.012+14,z*.012)-.5);
  const v=z+48*(noise(x*.015,z*.015-9)-.5);
  const upland=THREE.MathUtils.smoothstep(elevation,6,25);
  const ridge=.64*noise(u/194-6.1,v/178+.8)+.36*upland;
  const inland=THREE.MathUtils.smoothstep(shore,edge,edge+58);
  if(ridge+.22*inland<.65)return inlandGrove;
  return ridge>.72&&inland>.7?ridgeFir:snowFir;
}

// Use the same nested population for the meshes, cast shadows and contact
// map. The last part of the slider fills the gaps with a second storey.
function countAt(density){
  if(this.lodgeLandscape)return this.trees.length;
  const p=density/100;
  return Math.round(this.trees.length*(.42*p+.58*THREE.MathUtils.smoothstep(p,.6,1)));
}

// One dominant crown per 16 m square forms the persistent skyline. A second
// layer spaced at 8 m and a low storey fill in as the camera approaches.
// Ordering once lets the GPU draw any prefix of a cell without a re-upload.
function rankGrove(trees,lodge,random){
  if(lodge)return;
  const coarse=new Set(),fine=new Set();
  const skyline=[],canopy=[],understory=[];
  trees.sort((a,b)=>b.height-a.height);
  for(const p of trees){
    const i=Math.floor(p.x/8),j=Math.floor(p.z/8);
    const a=(i>>1)*65536+(j>>1),b=i*65536+j;
    if(!coarse.has(a))skyline.push(p);
    else if(!fine.has(b))canopy.push(p);
    else understory.push(p);
    coarse.add(a);fine.add(b);
  }
  // Mix heights across the cell inside each layer to avoid a straight
  // treeline on a slope when density is below 100%.
  let index=0;
  function layer(list,outer,inner){
    for(let i=0;i<list.length;i++){
      const j=i+Math.floor(random()*(list.length-i));
      [list[i],list[j]]=[list[j],list[i]];
      const tree=list[i];
      if(outer)tree.end=outer-(outer-inner)*i/list.length;
      trees[index++]=tree;
    }
  }
  layer(skyline);
  layer(canopy,580,245);
  layer(understory,245,120);
}

export function createMappedForest(scene,baseCamp,height,shoreDistance,area,noise){
  const resident=[];
  const loader=new GLTFLoader();
  let seed=821934;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const turn=Math.PI*2;
  const pose=new THREE.Matrix4(),rotation=new THREE.Euler(),scale=new THREE.Vector3();
  const color=new THREE.Color();
  const batches=new Map();
  let options={trees:100,detail:1,shadows:0};
  let ready=false,usingFallback=false;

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
  const separation=(h,w)=>Math.min(2.65,.45+h*w*.084);
  function plant(x,z,h,w,stand,permanent=false,ground=height(x,z),shore=45){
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
      lean:(random()-.5)*(juvenile?.112:.065),end:Infinity,tone:.92+random()*.14,
      snow:Math.min(1,stand.snow*(.90+.16*random()+.09*site)*(form===3?.89:1)),
      foliage:stand.foliage};
    const size=128;
    const key=stand.model+'/'+(permanent?'lodge':Math.floor(x/size)+'/'+Math.floor(z/size));
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(p);
    const id=bucket(x,z);
    if(!occupied.has(id))occupied.set(id,[]);
    occupied.get(id).push({x,z,radius:separation(h,w)});
  }
  // Existing collidable trees take precedence over natural regrowth.
  for(const [i,t] of baseCamp.lodgeTrees.entries()){
    plant(t.x,t.z,t.height,1.11+(i%4)*.067,silverGrove,true);
  }
  const spacing=6.35;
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
    if(random()<.024+.48*edge*THREE.MathUtils.smoothstep(patch,.64,.94))continue;
    const ground=height(px,pz);
    const stand=standAt(px,pz,shore,ground,noise);
    const h=THREE.MathUtils.lerp(stand.low,stand.high,.34*patch+.66*random())*(.74+.26*edge);
    const w=stand.width*(.9+.22*random());
    if(!room(px,pz,separation(h,w))||baseCamp.clearsTree(px,pz,h*w*.28+1.4))continue;
    plant(px,pz,h,w,stand,false,ground,shore);
    const seedlings=noise(px*.048-27,pz*.048+11);
    if(random()>.14+.45*(1-edge)+.38*THREE.MathUtils.smoothstep(seedlings,.44,.81))continue;
    const direction=random()*turn;
    const count=seedlings>.68?3:seedlings>.52?2:1;
    for(let i=0;i<count;i++){
      const theta=direction+i*1.53+random()*.53,reach=2.9+random()*2.9;
      const sx=px+Math.cos(theta)*reach,sz=pz+Math.sin(theta)*reach;
      if(sx<area.west||sx>area.east||sz<area.north||sz>area.south)continue;
      const distance=shoreDistance(sx,sz);
      const size=Math.min(h*.62,2.25+random()*3.45);
      if(distance<3.4||!room(sx,sz,separation(size,w*1.08))||baseCamp.clearsTree(sx,sz,size*.3+1.4))continue;
      plant(sx,sz,size,w*1.08,stand,false,height(sx,sz),distance);
    }
  }
  occupied.clear();

  function poseAt(p){
    const width=p.height*p.width;
    return pose.makeRotationFromEuler(rotation.set(p.lean,p.angle,0))
      .scale(scale.set(width,p.height,width)).setPosition(p.x,p.y,p.z);
  }

  // The small fallback is used only if the local compressed tree packs
  // cannot be decoded. Use the frosted tree and the spruce alone.
  const breeze={value:new THREE.Vector4()};
  function prepareMaterial(m){
    m.transparent=false;
    m.alphaTest=.38;
    m.depthWrite=true;
    m.side=THREE.DoubleSide;
    m.roughness=1;
    m.metalness=0;
    m.envMapIntensity=.15;
    // Brightness, snow load and species are carried in instanceColor.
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
          float rime=1.-needles;
          float bright=dot(texel,vec3(.22,.71,.07));
          // Keep the warm bark visible through the snow. The atlas already
          // contains small patches of white and dark needles inside each bough.
          float bark=smoothstep(.004,.064,texel.r-texel.b);
          float green=smoothstep(.004,.068,texel.g-texel.r);
          float tips=smoothstep(.025,.39,bright);
          float canopy=crown*(1.-bark*(1.-green)*(.86-.72*rime));
          float upward=clamp(inverseTransformDirection(normal,viewMatrix).y,0.,1.);
          float snow=clamp(treeCover.y*canopy*(.12+1.12*tips+.27*upward+.34*rime),0.,1.);
          vec3 foliage=mix(texel,texel*vec3(.44,.67,.67),needles*green);
          foliage=mix(foliage,vec3(.22,.24,.26)+bright*vec3(.72,.74,.76),rime*.77);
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
      if(!o.isMesh||!['spruceFar','winter0'].includes(o.name))return;
      out.set(o.name,{geometry:o.geometry,material:prepareMaterial(o.material)});
    });
    return out;
  }
  // Keep static poses resident over turns and zooms. A distance change
  // changes only the instance count. No matrix upload or per-tree sorting.
  const cells=[],queued=[];
  const boreal=createBorealForest(scene,loader,cells,poseAt,mobile);
  let cursor=0;
  let view=null,lastX=Infinity,lastZ=Infinity,lastRadius=-1;

  function drawCount(cell){
    const {trees,distance}=cell;
    let lo=0,hi=cell.countAt(options.trees);
    // Keep enough for the next 12 m per-axis streaming step and the
    // strongest zoom. Individual trees fade inside that conservative ring.
    const range=(distance-18)/MAX_ZOOM_GAIN;
    if(!hi||trees[hi-1].end>=range)return hi;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(trees[mid].end>=range)lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  function configure(cell){
    const {mesh,baked}=cell;
    mesh.count=drawCount(cell);
    mesh.visible=mesh.count>0;
    mesh.castShadow=!baked&&Boolean(options.shadows)&&cell.distance<100;
    mesh.receiveShadow=!baked;
    if(!baked&&mesh.material.map)mesh.material.map.anisotropy=Math.min(4,options.filtering||1);
  }
  function attach(cell){
    const {asset,trees,type}=cell;
    const mesh=new THREE.InstancedMesh(asset.geometry,asset.material,trees.length);
    mesh.name='Mapped woodland '+type;
    for(let i=0;i<trees.length;i++){
      const p=trees[i];
      mesh.setMatrixAt(i,poseAt(p));
      mesh.setColorAt(i,color.setRGB(p.tone,p.snow,encodeCrown(p)));
    }
    mesh.boundingBox=cell.bounds;
    mesh.boundingSphere=cell.sphere;
    mesh.matrixAutoUpdate=false;
    // Opaque geometry, especially the solid foreground trees, fills the
    // depth buffer before the many cutout pixels of the distant canopy.
    mesh.renderOrder=1;
    cell.mesh=mesh;
    configure(cell);
    scene.add(mesh);
    resident.push(cell);
    boreal.invalidate(cell);
  }
  function detach(cell){
    resident.splice(resident.indexOf(cell),1);
    scene.remove(cell.mesh);
    cell.mesh.dispose();
    cell.mesh=null;
    boreal.invalidate(cell);
  }
  function loadQueued(){
    if(cursor>=queued.length)return;
    const deadline=performance.now()+(options.targetFPS>=90?.65:1.5);
    const end=Math.min(queued.length,cursor+(options.stream||queued.length));
    while(cursor<end){
      attach(queued[cursor++]);
      if(performance.now()>=deadline)break;
    }
  }
  function radiusFor(camera){
    return options.woods?Math.min(options.woods,camera.far):cameraRadius(camera,Math.min(1,camera.zoom));
  }
  function stream(camera,force=false){
    if(!ready||!camera)return;
    const {x,z}=camera.position,radius=radiusFor(camera);
    if(!force&&Math.abs(x-lastX)<12&&Math.abs(z-lastZ)<12&&radius===lastRadius)return loadQueued();
    lastX=x;lastZ=z;lastRadius=radius;
    queued.length=cursor=0;
    const immediate=Math.max(90,Math.min(options.treeDetailDistance||0,TREE_DETAIL_MAX)+3);
    for(const cell of cells){
      const dx=Math.max(0,cell.minX-x,x-cell.maxX),dz=Math.max(0,cell.minZ-z,z-cell.maxZ);
      cell.distance=Math.sqrt(dx*dx+dz*dz);
      const wanted=(cell.lodgeLandscape||options.trees>0)&&cell.distance<=radius+(cell.mesh?76:32);
      if(wanted){
        if(cell.mesh)configure(cell);
        else if(cell.distance<immediate)attach(cell);
        else queued.push(cell);
      }else if(cell.mesh)detach(cell);
    }
    if(queued.length){
      queued.sort((a,b)=>a.distance-b.distance);
      loadQueued();
    }
  }
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  function cull(camera,secondary,settings){
    if(settings){
      options.targetFPS=settings.targetFPS;
      options.stream=settings.stream;
    }
    const radius=radiusFor(camera);
    boreal.position(camera,radius);
    const shadow2=(secondary?.shadowRadius||0)**2;
    const mirror=secondary?.mirror??(secondary&&!shadow2);
    const matrix=camera.matrixWorldInverse;
    if(!mirror)frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,matrix));
    const {x,z}=camera.position,m=matrix.elements;
    // FogExp2 uses view-space depth, not radial distance. Test the nearest
    // side of each sphere so wide views keep their visible corners.
    const fogEnd=2.3/(scene.fog?.density||0);
    for(const cell of resident){
      const {mesh,sphere}=cell;
      if(!mesh.count)continue;
      const box=mesh.boundingBox;
      const dx=Math.max(0,box.min.x-x,x-box.max.x),dz=Math.max(0,box.min.z-z,z-box.max.z);
      const distance2=dx*dx+dz*dz;
      const c=sphere.center,front=-(m[2]*c.x+m[6]*c.y+m[10]*c.z+m[14])-sphere.radius;
      mesh.visible=distance2<=radius*radius&&(mirror||(mesh.castShadow&&shadow2>0&&distance2<=shadow2)
        ||(front<fogEnd&&frustum.intersectsBox(box)));
    }
  }
  function apply(next){
    options={...next};
    boreal.configure(options);
    stream(view,true);
  }
  async function load(onReady){
    const views=await boreal.loadBase();
    let fallback;
    usingFallback=views.some(v=>!v);
    if(usingFallback){
      try{
        const url=new URL('../assets/models/forest-low.glb?v=forest1',import.meta.url);
        fallback=getModels(await loader.loadAsync(url.href));
      }catch(error){
        console.warn('Winter woodland fallback unavailable.',error);
      }
    }
    // Model downloads may finish while the player is already moving.
    // Yield between groups instead of sorting the entire map in one frame.
    let deadline=performance.now()+2;
    for(const [key,trees] of batches){
      if(performance.now()>deadline){
        await new Promise(resolve=>setTimeout(resolve,0));
        deadline=performance.now()+2;
      }
      const type=key.split('/')[0],kind=Math.round(trees[0].foliage*2);
      const asset=views[kind]||fallback?.get(type);
      if(!asset)continue;
      const lodgeLandscape=key.endsWith('/lodge');
      rankGrove(trees,lodgeLandscape,random);
      const bounds=new THREE.Box3();
      let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,tallest=0;
      for(const p of trees){
        minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
        minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
        tallest=Math.max(tallest,p.height);
        // Include aerial views, wind and the wider horizon silhouette.
        const r=p.height*(.84*p.width+.12);
        bounds.expandByPoint(scale.set(p.x-r,p.y-.19*p.height,p.z-r));
        bounds.expandByPoint(scale.set(p.x+r,p.y+1.35*p.height,p.z+r));
      }
      cells.push({type,asset,baked:Boolean(views[kind]),trees,tallest,minX,maxX,minZ,maxZ,bounds,
        sphere:bounds.getBoundingSphere(new THREE.Sphere()),mesh:null,lodgeLandscape,countAt,distance:Infinity});
    }
    batches.clear();
    ready=true;
    apply(options);
    onReady?.();
  }
  function update(camera,dt,weather){
    view=camera;
    stream(camera);
    boreal.updateWind(dt,weather);
    if(usingFallback)breeze.value.set(Math.cos(weather.direction),Math.sin(weather.direction),breeze.value.z+dt*1.6,Math.min(1,(weather.gustWind??weather.wind)/22));
  }
  function setNearTrees(value,pressure=0){
    boreal.setPressure(!value&&options.nearTrees===1?Math.max(3,pressure):pressure);
  }
  return {cells,load,apply,update,cull,setNearTrees};
}
