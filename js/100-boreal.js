import * as THREE from 'three';
import {PROFILES,viewVaryings,frameProjection,orientCrown,viewSampling,sampleCrown,shadeCrown}
  from './112-forest-views.js?v=woodland2';

// These bands overlap. Use complementary sample coverage so the incoming
// crown and its predecessor never double the brightness or leave a hole.
const nearStart=24,nearEnd=38,midStart=94,midEnd=132;
const fade=(start,end)=>'1.-smoothstep('+start+'.,'+end+'.,rangeToTree)';
const nearWeight=fade(nearStart,nearEnd),midWeight=fade(midStart,midEnd);
const bands={
  near:'vec2(0.,'+nearWeight+')',
  mid:'vec2('+nearWeight+','+midWeight+')',
  far:'vec2('+midWeight+',1.)'
};

const barkRelief=`
  // Millimetre scale bark relief from the ridges of the bark atlas.
  // Leave the actual twig and snow contours in charge at grazing angles.
  vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
  vec3 tx=cross(dy,normal),ty=cross(normal,dx);
  float jac=dot(dx,tx);
  float relief=.008*sqrt(max(diffuseColor.g,0.))*(1.-step(.25,woodMeta.g));
  vec3 slope=dFdx(relief)*tx+dFdy(relief)*ty;
  normal=normalize(normal-slope*sign(jac)/max(abs(jac),.00001));
`;

const solidSurface=`
  // Opaque wood, needles, curled leaves and settled snow have their
  // own cross sections. Only the horizon still has cutout coverage.
  vec3 albedo=diffuseColor.rgb;
  float snowLoad=standColor.g;
  float wood=1.-step(.25,woodMeta.g);
  float cap=step(.25,woodMeta.g)-step(.62,woodMeta.g);
  float needles=step(.62,woodMeta.g)-step(.8,woodMeta.g);
  float leaf=step(.8,woodMeta.g)-step(.97,woodMeta.g);
  float upLight=clamp(dot(normal,viewMatrix[1].xyz),0.,1.);
  float birch=step(.24,standColor.b)-step(.76,standColor.b);
  float face=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  // Bent foliage picks up light on its thin edges. Keep this in
  // albedo so even a backlit grove still darkens with the night.
  albedo*=1.+(1.-face)*(needles*.24+leaf*.33);
  vec3 fleck=mix(vec3(.40,.52,.62),vec3(.83,.9,.98),upLight);
  float frost=wood*mix(.055,.34,birch)*smoothstep(.41,.95,snowLoad)*upLight*upLight;
  frost+=needles*pow(upLight,3.)*snowLoad*(.09+.39*woodMeta.b);
  frost+=leaf*.072*upLight*snowLoad;
  albedo=mix(albedo,fleck,frost);
  vec3 crust=mix(vec3(.44,.55,.69),vec3(.98,.99,1.),clamp(albedo.b*.62+.6*upLight,0.,1.));
  float settled=clamp(.65+.38*snowLoad+.1*upLight,0.,1.);
  albedo=mix(albedo,crust*settled,cap);
  diffuseColor.rgb=albedo*standColor.r*woodMeta.r;
  roughnessFactor=.964-.17*cap-.10*needles-.045*leaf;
`;

// Small amounts of diffuse transmission along needle tips and curled
// leaves. Use real scene light and baked sky access, including at dusk.
const transmittedLight=`
  #if NUM_DIR_LIGHTS > 0
    float fineTip=needles*(.34+.66*woodMeta.b)+leaf*.81;
    float backLight=clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.);
    float through=clamp(dot(-normal,directionalLights[0].direction),0.,1.);
    float rim=(.08+.28*backLight*backLight)*through*fineTip*woodMeta.r;
    reflectedLight.indirectDiffuse+=directionalLights[0].color*diffuseColor.rgb*rim;
  #endif
`;

function shadeTree(material,level,uniforms,depth=false){
  const distant=level==='far';
  const relief=material.metalnessMap;
  // The second horizon texture holds normals and depth, in linear space.
  if(distant)material.metalnessMap=material.roughnessMap=null;
  material.vertexColors=true;
  material.side=distant?THREE.DoubleSide:THREE.FrontSide;
  material.alphaTest=0;
  material.customProgramCacheKey=()=> 'boreal-views-v3-'+level+(depth?'-depth':'');
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const varying='varying vec2 canopyBand; varying vec3 woodMeta, standColor;\n'+(distant?viewVaryings:'');
    const growth=distant?frameProjection:'attribute vec4 _bend;\n';
    shader.vertexShader=varying+growth+
      'uniform vec3 groveEye; uniform vec4 groveWind; uniform float groveLens;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 foot=instanceMatrix[3].xz;
        float treeHeight=length(instanceMatrix[1].xyz);
        vec3 centre=instanceMatrix[3].xyz+vec3(0.,treeHeight*.5,0.);
        float rangeToTree=length(centre-groveEye)/(max(.62,treeHeight/12.)*groveLens);
        canopyBand=${bands[level]};
        woodMeta=color.rgb;
        standColor=instanceColor;
        standColor.b=floor(2.*standColor.b+.001)*.5;
        ${distant?orientCrown:''}
        // All levels use the same local growth habit and travelling gust.
        // A wind front passes through neighbouring stands in world space.
        float crownHeight=max(transformed.y,0.);
        vec2 habit=fract(foot*vec2(.1567,.0781))-.5;
        transformed.xz*=1.+.32*habit.x*(crownHeight-.36);
        transformed.y+=.13*dot(habit,transformed.xz);
        transformed.xz+=.04*habit.yx*crownHeight*crownHeight;
        // A fixed phase field avoids snapping distant trees when wind veers.
        float front=groveWind.z-dot(foot,vec2(.082,-.047));
        float phase=front+habit.x*1.6;
        float wave=.77+.23*sin(front*.63+.36*sin(front*1.28));
        float birch=step(.24,standColor.b)-step(.76,standColor.b);
        float spring=(1.+.33*birch-.21*step(.76,standColor.b))*(1.12-.24*standColor.g);
        float bend=crownHeight*crownHeight*spring*wave*(.028+.013*sin(phase)+.006*sin(1.71*phase));
        ${distant?'':`
          float cap=step(.25,woodMeta.g)-step(.62,woodMeta.g);
          transformed.y-=cap*.036*woodMeta.b*(1.-standColor.g);
          // The two radii are zero at the respective forks. Snow, wood
          // and needles follow the same bough first, then its lateral.
          float lateral=sin(phase*1.6+6.283185*_bend.y)*_bend.x;
          float flutter=sin(phase*3.48+6.283185*_bend.w+2.*lateral)*_bend.z;
          bend+=spring*wave*(.0075*lateral+.0036*flutter);
          transformed.y+=spring*wave*groveWind.w*(.0047*lateral+.0028*flutter);
          transformed.y-=_bend.x*.014*(standColor.g-.42);`}
        vec2 flow=vec2(dot(normalize(instanceMatrix[0].xz),groveWind.xy),
                       dot(normalize(instanceMatrix[2].xz),groveWind.xy));
        transformed.xz+=flow*bend*groveWind.w;
      `)
      .replace('#include <project_vertex>', `
        #include <project_vertex>
        if(canopyBand.x>=canopyBand.y)gl_Position=vec4(2.,2.,2.,1.);
      `);
    shader.fragmentShader=varying+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if(canopyBand.x>0. || canopyBand.y<1.){
          float sampleRank=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(sampleRank<canopyBand.x || sampleRank>=canopyBand.y)discard;
        }
      `);
    if(depth)return;
    if(distant){
      shader.uniforms.groveRelief={value:relief};
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>',
        '#include <map_pars_fragment>\n'+viewSampling);
    }
    if(!distant)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n'+transmittedLight);
    const barkMap=level==='near'?'diffuseColor*=texture2D(map,vMapUv,-.4);':'#include <map_fragment>';
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',distant?sampleCrown:barkMap)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        ${level==='near'?barkRelief:''}
        ${distant?shadeCrown:solidSurface}
      `);
  };
  return material;
}


// Keep both decoders local to the game. Some mobile web views disable
// WebAssembly even when the browser on the same device supports it.
async function treeDecoder(){
  try{
    const {MeshoptDecoder}=await import('../assets/vendor/meshopt_decoder.module.js');
    if(MeshoptDecoder.supported){
      await MeshoptDecoder.ready;
      return MeshoptDecoder;
    }
  }catch{
    // Use the portable JavaScript implementation below.
  }
  return (await import('../assets/vendor/meshopt_decoder_reference.js')).MeshoptDecoder;
}

export function createBorealForest(scene,loader,cells,poseAt){
  const eye={value:new THREE.Vector3()};
  const wind={value:new THREE.Vector4(1,0,0,0)};
  const lens={value:1};
  const uniforms={groveEye:eye,groveWind:wind,groveLens:lens};
  const color=new THREE.Color();
  const batches=new Map();
  const species=['boreal-winter.glb','boreal-birch.glb','boreal-oak.glb'];
  const assets=[];
  let loading=false,settings={},enabled=false,dirty=true;
  const scan=new THREE.Vector3(Infinity,Infinity,Infinity);
  let scanLens=0,windReady=false;

  async function loadSpecies(kind){
    const url=new URL('../assets/models/'+species[kind]+'?v=woodland2',import.meta.url);
    const gltf=await loader.loadAsync(url.href);
    const models=new Map();
    gltf.scene.traverse(o=>{if(o.isMesh)models.set(o.name,o);});
    const data={near:[],mid:[],far:null};
    for(const level of ['near','mid','far']){
      const distant=level==='far';
      let material,shadow;
      for(let i=0;i<(distant?1:PROFILES);i++){
        const name='boreal'+kind+(distant?'':'_'+i)+'_'+level;
        const source=models.get(name);
        if(!source?.material.map || (distant?!source.material.metalnessMap:!source.geometry.attributes._bend))
          throw new Error('Missing crown data for '+name);
        if(!material){
          material=shadeTree(source.material.clone(),level,uniforms);
          material.envMapIntensity=.19;
          if(!distant)shadow=shadeTree(new THREE.MeshDepthMaterial({
            depthPacking:THREE.RGBADepthPacking,map:material.map
          }),level,uniforms,true);
        }
        const item={geometry:source.geometry,material,shadow};
        if(distant)data.far=item;
        else data[level].push(item);
      }
    }
    assets[kind]=data;
  }

  // Load a grove one species at a time, beginning with those around the
  // lodge. A slow connection never hides the already resident woodland.
  async function load(){
    if(loading||species.every((_,i)=>assets[i]))return;
    loading=true;
    try{
      loader.setMeshoptDecoder(await treeDecoder());
      for(let kind=0;kind<species.length&&enabled;kind++){
        if(assets[kind])continue;
        try{
          await loadSpecies(kind);
          configure(settings);
        }catch(error){
          console.warn('Using standard woodland for '+species[kind],error);
        }
      }
    }catch(error){
      console.warn('Detailed woodland decoder unavailable.',error);
    }finally{
      loading=false;
    }
  }

  function setCell(cell){
    const {mesh,trees}=cell;
    if(!mesh)return;
    const detailed=enabled&&assets[Math.round(trees[0].foliage*2)];
    const asset=detailed?detailed.far:cell.asset;
    if(asset.geometry!==mesh.geometry){
      mesh.geometry=asset.geometry;
      mesh.material=asset.material;
      if(!mesh.userData.borealBounds){
        // Allow tilted and wind-bent crowns under both ground and air views.
        const min=mesh.boundingBox.min,max=mesh.boundingBox.max;
        for(const p of trees){
          const r=p.width*p.height*.79+p.height*.12;
          min.x=Math.min(min.x,p.x-r);min.z=Math.min(min.z,p.z-r);
          min.y=Math.min(min.y,p.y-p.height*.11);
          max.x=Math.max(max.x,p.x+r);max.z=Math.max(max.z,p.z+r);
          max.y=Math.max(max.y,p.y+p.height*1.31);
        }
        mesh.boundingBox.getBoundingSphere(mesh.boundingSphere);
        mesh.userData.borealBounds=true;
      }
    }
    mesh.castShadow=!detailed&&Boolean(settings.shadows);
    if(detailed)dirty=true;
  }
  function configure(options){
    settings=options;
    enabled=settings.nearTrees===2;
    if(enabled){
      load();
      for(const data of assets){
        if(!data)continue;
        const map=data.near[0].material.map;
        const filtering=Math.min(12,Math.max(4,settings.filtering||1));
        if(map.anisotropy!==filtering){
          map.anisotropy=filtering;
          map.needsUpdate=true;
        }
      }
    }
    for(const cell of cells)if(cell.mesh)setCell(cell);
    for(const batch of batches.values()){
      batch.mesh.castShadow=Boolean(settings.shadows);
      if(!enabled)batch.mesh.visible=false;
    }
    dirty=true;
  }


  // Keep the tree list flat within a sector. A change of viewing direction
  // only changes Three's frustum test, never the contents of a GPU buffer.
  function queue(p,level,id,sector){
    const key=(level==='near'?0:3*PROFILES*8)+id*8+sector;
    let batch=batches.get(key);
    if(!batch){
      const asset=assets[Math.floor(id/PROFILES)][level][id%PROFILES];
      batch={asset,level,trees:[],mesh:null,count:0,firstChange:Infinity};
      batches.set(key,batch);
    }
    // Static tree poses and colours are independent of the camera and wind.
    // Keep the unchanged prefix of the previous scan in the instance buffers.
    const i=batch.count++;
    if(batch.trees[i]!==p){
      batch.firstChange=Math.min(batch.firstChange,i);
      batch.trees[i]=p;
    }
  }
  function upload(batch){
    const {trees,asset}=batch;
    let {mesh,firstChange}=batch;
    trees.length=batch.count;
    if(!trees.length){
      if(mesh)mesh.visible=false;
      return;
    }
    if(!mesh||mesh.instanceMatrix.count<trees.length){
      if(mesh){
        scene.remove(mesh);
        mesh.dispose();
      }
      const capacity=THREE.MathUtils.ceilPowerOfTwo(Math.max(trees.length,batch.level==='near'?16:64));
      firstChange=0;
      mesh=batch.mesh=new THREE.InstancedMesh(asset.geometry,asset.material,capacity);
      mesh.name='Winter grove '+batch.level;
      mesh.matrixAutoUpdate=false;
      mesh.customDepthMaterial=asset.shadow;
      mesh.receiveShadow=true;
      mesh.castShadow=Boolean(settings.shadows);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    mesh.visible=true;
    if(firstChange===Infinity&&mesh.count===trees.length)return;
    mesh.count=trees.length;
    for(let i=firstChange;i<trees.length;i++){
      const p=trees[i];
      mesh.setMatrixAt(i,poseAt(p));
      mesh.setColorAt(i,color.setRGB(p.tone,p.snow,p.foliage));
    }
    // Removing only a suffix changes the draw count and bounds, not the data.
    if(firstChange<trees.length)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
    // Allow the top of a tall tree to sway outside its rest bounds.
    mesh.boundingSphere.radius+=2.35;
  }
  function position(camera){
    if(!enabled)return;
    const {x,y,z}=camera.position;
    eye.value.copy(camera.position);
    // Apparent size in a 52-degree reference view. Ignore pixel ratio and
    // FPS budgets: neither should change a visible tree's shape.
    lens.value=THREE.MathUtils.clamp((camera.projectionMatrix?.elements[5]||2.05)*.488,.84,3.8);
    if(!dirty&&scan.distanceToSquared(camera.position)<16&&Math.abs(scanLens-lens.value)<.035)return;
    dirty=false;
    scan.copy(camera.position);
    scanLens=lens.value;
    for(const batch of batches.values()){
      batch.count=0;
      batch.firstChange=Infinity;
    }
    for(const cell of cells){
      if(!cell.mesh?.count)continue;
      const kind=Math.round(cell.trees[0].foliage*2);
      if(!assets[kind])continue;
      // The guard covers the camera scan stride and the next lens step,
      // including while a smooth zoom changes between frames.
      const limit=Math.max(.62,cell.tallest/12)*(scanLens+.04)*midEnd+5;
      if(cell.minX>x+limit||cell.maxX<x-limit||cell.minZ>z+limit||cell.maxZ<z-limit)continue;
      for(let i=0;i<cell.mesh.count;i++){
        const p=cell.trees[i];
        const dx=p.x-x,dz=p.z-z,dy=p.y+p.height*.5-y;
        const distance=Math.hypot(dx,dy,dz);
        const scale=Math.max(.62,p.height/12);
        const high=scale*(scanLens+.04);
        if(distance>midEnd*high+5)continue;
        const id=kind*PROFILES+p.form;
        const sector=(dx<0?1:0)+(dz<0?2:0)+(Math.abs(dx)<Math.abs(dz)?4:0);
        if(distance<nearEnd*high+5)queue(p,'near',id,sector);
        if(distance>nearStart*scale*(scanLens-.04)-5)queue(p,'mid',id,sector);
      }
    }
    for(const batch of batches.values())upload(batch);
  }

  function updateWind(dt,weather){
    if(!enabled)return;
    const now=wind.value,step=Math.min(dt,.1);
    const speed=THREE.MathUtils.clamp((weather.gustWind??weather.wind)/22,0,1);
    const heading=windReady?Math.atan2(now.y,now.x):weather.direction;
    windReady=true;
    const delta=weather.direction-heading;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    const direction=heading+THREE.MathUtils.clamp(turn,-.25*step,.25*step);
    const strength=THREE.MathUtils.damp(now.w,speed,2.6,step);
    now.set(Math.cos(direction),Math.sin(direction),now.z+step*(.88+1.6*strength),strength);
  }
  return {configure,setCell,position,updateWind,invalidate(){dirty=true;}};
}
