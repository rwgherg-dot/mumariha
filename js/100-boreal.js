import * as THREE from 'three';
import {PROFILES,MAX_ZOOM_GAIN,TREE_DETAIL_MAX,TREE_BLEND_START,limitCrown,viewVaryings,frameProjection,orientCrown,sampleCrown}
  from './112-forest-views.js?v=treeRange1';

// Complementary coverage across the two overlapping handoffs.
const bands={
  near:'vec2(0.,nearWeight)',
  mid:'vec2(nearWeight,midWeight)',
  far:'vec2(midWeight,1.)'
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
  // Opaque wood, needles and settled snow have their
  // own cross sections. Only the horizon still has cutout coverage.
  vec3 albedo=diffuseColor.rgb;
  float snowLoad=standColor.g;
  float wood=1.-step(.25,woodMeta.g);
  float cap=step(.25,woodMeta.g)-step(.62,woodMeta.g);
  float needles=step(.62,woodMeta.g)-step(.8,woodMeta.g);
  float upLight=clamp(dot(normal,viewMatrix[1].xyz),0.,1.);
  float birch=step(.24,standColor.b);
  float face=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  // Bent foliage picks up light on its thin edges. Keep this in
  // albedo so even a backlit grove still darkens with the night.
  albedo*=1.+(1.-face)*needles*.24;
  vec3 fleck=mix(vec3(.40,.52,.62),vec3(.83,.9,.98),upLight);
  float frost=wood*mix(.055,.44,birch)*smoothstep(.41,.95,snowLoad)*upLight*upLight;
  frost+=needles*pow(upLight,3.)*snowLoad*(.09+.39*woodMeta.b);
  albedo=mix(albedo,fleck,frost);
  vec3 crust=mix(vec3(.44,.55,.69),vec3(.98,.99,1.),clamp(albedo.b*.62+.6*upLight,0.,1.));
  float settled=clamp(.65+.38*snowLoad+.1*upLight,0.,1.);
  albedo=mix(albedo,crust*settled,cap);
  diffuseColor.rgb=albedo*standColor.r*woodMeta.r;
  roughnessFactor=.964-.17*cap-.10*needles;
`;

// Transmit some of the scene light through the tips of backlit needles.
const transmittedLight=`
  #if NUM_DIR_LIGHTS > 0
    float fineTip=needles*(.34+.66*woodMeta.b);
    float backLight=clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.);
    float through=clamp(dot(-normal,directionalLights[0].direction),0.,1.);
    float rim=(.08+.28*backLight*backLight)*through*fineTip*woodMeta.r;
    reflectedLight.indirectDiffuse+=directionalLights[0].color*diffuseColor.rgb*rim;
  #endif
`;

const motion=`
  float crownHeight=max(transformed.y,0.);
  vec2 habit=fract(foot*vec2(.1567,.0781))-.5;
  transformed.xz*=1.+.32*habit.x*(crownHeight-.36);
  transformed.y+=.13*dot(habit,transformed.xz);
  transformed.xz+=.04*habit.yx*crownHeight*crownHeight;
  float phase=groveWind.z-dot(foot,vec2(.082,-.047))+habit.x*1.6;
  float birch=step(.24,instanceColor.b);
  float spring=(1.+.33*birch)*(1.12-.24*instanceColor.g);
  float bend=crownHeight*crownHeight*spring*(.021+.011*sin(phase)+.005*sin(1.71*phase));
`;
const bendBoughs=`
  float cap=step(.25,woodMeta.g)-step(.62,woodMeta.g);
  transformed.y-=cap*.036*woodMeta.b*(1.-instanceColor.g);
  float lateral=sin(phase*1.6+6.283185*_bend.y)*_bend.x;
  bend+=spring*.006*lateral;
  transformed.y+=spring*groveWind.w*.004*lateral-_bend.x*.014*(instanceColor.g-.42);
`;
const bendTips=`
  float flutter=sin(phase*3.48+6.283185*_bend.w+2.*lateral)*_bend.z;
  bend+=spring*.0027*flutter;
  transformed.y+=spring*groveWind.w*.0021*flutter;
`;

function shadeTree(material,level,uniforms,depth=false){
  const distant=level==='far',near=level==='near';
  material.vertexColors=!distant;
  material.side=THREE.FrontSide;
  material.alphaTest=0;
  material.customProgramCacheKey=()=> 'tree-range-1-'+level+(depth?'-depth':'');
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const varying='varying vec2 canopyBand;\n'+(distant?viewVaryings:'varying vec3 woodMeta, standColor;\n');
    const growth=distant?frameProjection:'attribute vec4 _bend;\n';
    shader.vertexShader=varying+growth+
      'uniform vec3 groveEye; uniform vec4 groveWind,groveRanges; uniform float groveMist; uniform vec2 groveSight;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 foot=instanceMatrix[3].xz;
        float treeHeight=length(instanceMatrix[1].xyz);
        vec3 centre=instanceMatrix[3].xyz+vec3(0.,treeHeight*.5,0.);
        // In metres, measure to the closest point on the trunk. Automatic
        // mode also considers height, so tall trees stay detailed longer.
        vec3 offsetToTree=centre-groveEye;
        offsetToTree.y=max(0.,abs(offsetToTree.y)-treeHeight*.5*groveRanges.w);
        float sizeBias=mix(clamp(treeHeight/12.,.76,1.3),1.,groveRanges.w);
        float rangeToTree=length(offsetToTree)/sizeBias;
        float closeEnd=mix(groveRanges.x,groveRanges.y,step(.25,instanceColor.b));
        const float blendStart=${TREE_BLEND_START.toFixed(3)};
        float nearWeight=closeEnd>0.?1.-smoothstep(closeEnd*blendStart,closeEnd,rangeToTree):0.;
        float midWeight=1.-smoothstep(groveRanges.z*blendStart,groveRanges.z,rangeToTree);
        canopyBand=${depth?'vec2(0.,midWeight)':bands[level]};
        ${distant?limitCrown:''}
        // Reject fully covered levels before evaluating motion, wind or
        // view projections. Skip far crowns buried in exponential fog.
        if(canopyBand.x>=canopyBand.y${distant?' || (-(modelViewMatrix*vec4(centre,1.)).z-treeHeight)*groveMist>2.3':''}){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        ${distant?orientCrown:'woodMeta=color.rgb;standColor=instanceColor;'}
        ${motion}
        ${distant?'':bendBoughs}
        ${near?bendTips:''}
        vec2 flow=vec2(dot(normalize(instanceMatrix[0].xz),groveWind.xy),
                       dot(normalize(instanceMatrix[2].xz),groveWind.xy));
        transformed.xz+=flow*bend*groveWind.w;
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
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','');
    if(distant){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',sampleCrown);
    }else if(near){
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+transmittedLight)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+barkRelief+solidSurface);
    }else{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.rgb*=woodMeta.r*standColor.r;
        float snow=step(.25,woodMeta.g)-step(.62,woodMeta.g);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.95,1.)*(.79+.24*standColor.g),snow);
      `);
    }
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

export function createBorealForest(scene,loader,cells,poseAt,mobile){
  const eye={value:new THREE.Vector3()};
  const wind={value:new THREE.Vector4(1,0,0,0)};
  // Close radii for spruce and birch, solid crown radius, manual distance mix.
  // Both solid passes and the skyline read exactly the same moving edges.
  const ranges=new THREE.Vector4(0,0,.05,0),target=ranges.clone();
  const uniforms={
    groveEye:eye,groveWind:wind,groveRanges:{value:ranges},
    groveSight:{value:new THREE.Vector2(500,1)},groveMist:{value:0},groveSky:{value:new THREE.Color(.55,.55,.55)},
    groveSun:{value:new THREE.Color(0)},groveSunDir:{value:new THREE.Vector3(0,1,0)}
  };
  const color=new THREE.Color();
  const batches=new Map();
  const species=['boreal-winter','boreal-birch'];
  const assets=species.map(()=>null);
  const bark={mid:null,near:null};
  let settings={},dirty=true,loadingDetails=false;
  const scan=new THREE.Vector3(Infinity,Infinity,Infinity);
  let scanLens=0,windReady=false;
  function filterBark(){
    const filtering=Math.min(mobile?2:4,settings.filtering||1);
    for(const map of Object.values(bark)){
      if(!map||map.anisotropy===filtering)continue;
      map.anisotropy=filtering;
      map.needsUpdate=true;
    }
  }
  async function loadSpecies(kind,detail){
    const file=species[kind]+(detail?'-detail':'')+'.glb?v=snowGrove1';
    const gltf=await loader.loadAsync(new URL('../assets/models/'+file,import.meta.url).href);
    const models=new Map();
    gltf.scene.traverse(o=>{if(o.isMesh)models.set(o.name,o);});
    const data={near:[],mid:[],far:null};
    for(const level of detail?['near']:['mid','far']){
      const distant=level==='far';
      let material,shadow;
      for(let i=0;i<(distant?1:PROFILES);i++){
        const name='boreal'+kind+(distant?'':'_'+i)+'_'+level;
        const source=models.get(name);
        if(!source?.material.map||(!distant&&!source.geometry.attributes._bend))
          throw new Error('Missing crown data for '+name);
        if(!material){
          // Each level shares its bark map across both species. The base
          // pack uses a reduced atlas and never requests high-detail bark.
          const map=distant?source.material.map:(bark[level]??=source.material.map);
          const base=distant?new THREE.MeshBasicMaterial({map})
            :level==='mid'?new THREE.MeshLambertMaterial({map}):source.material.clone();
          base.map=map;
          material=shadeTree(base,level,uniforms);
          if(level==='near')material.envMapIntensity=.19;
          if(level==='mid')shadow=shadeTree(new THREE.MeshDepthMaterial({
            depthPacking:THREE.RGBADepthPacking
          }),level,uniforms,true);
        }
        const item={geometry:source.geometry,material,shadow};
        if(distant)data.far=item;
        else data[level].push(item);
      }
    }
    return data;
  }
  async function loadBase(){
    try{
      loader.setMeshoptDecoder(await treeDecoder());
      await Promise.all(species.map(async(name,kind)=>{
        try{assets[kind]=await loadSpecies(kind,false);}
        catch(error){console.warn('Using fallback woodland for '+name,error);}
      }));
    }catch(error){
      console.warn('Woodland decoder unavailable.',error);
    }
    return assets.map(data=>data?.far);
  }
  async function loadDetails(){
    if(loadingDetails||settings.nearTrees!==2)return;
    loadingDetails=true;
    try{
      // Start with the birches at the lodge. Keep displaying the middle
      // meshes while the optional high-detail geometry is in transit.
      for(const kind of [1,0]){
        if(settings.nearTrees!==2)break;
        const data=assets[kind];
        if(!data||data.near.length)continue;
        try{
          data.near=(await loadSpecies(kind,true)).near;
          filterBark();
          dirty=true;
        }catch(error){
          console.warn('Using medium detail for '+species[kind],error);
        }
      }
    }finally{
      loadingDetails=false;
    }
  }
  function configure(options){
    settings=options;
    if(!settings.adaptive||settings.treeDetailDistance)setPressure(0);
    filterBark();
    loadDetails();
    for(const batch of batches.values()){
      batch.mesh.castShadow=batch.level==='mid'&&Boolean(settings.shadows);
    }
    dirty=true;
  }

  // The outer ring of a large manual radius can have hundreds of trees.
  // Group it into octants so Three can cull it without having to rescan or
  // upload instances when the player turns. The centre stays in one group.
  function queue(p,level,id,sector=0){
    const key=(sector*2+Number(level==='mid'))*species.length*PROFILES+id;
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
      mesh.castShadow=batch.level==='mid'&&Boolean(settings.shadows);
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
  const scanStep=1.4,guard=2; // > scanStep / minimum height scale (.76)
  const nearBudget=mobile?4:8,nearRadius=mobile?12:18;
  const midBudgets=mobile?[4,10,24]:[7,22,60];
  const midRadii=mobile?[14,23,32]:[18,32,52];
  const candidates=[],distances=[];
  let pressure=0,lastFrame=0;

  function setPressure(value){
    const next=settings.adaptive&&!settings.treeDetailDistance?THREE.MathUtils.clamp(value,0,5):0;
    if(next!==pressure){pressure=next;dirty=true;}
  }
  function boundary(maximum,limit){
    const edge=distances.length>limit?Math.sqrt(distances[limit])-guard-.001:maximum;
    return Math.max(.05,Math.min(maximum,edge));
  }
  function advanceRanges(){
    const now=performance.now();
    const dt=Math.min(.1,(now-lastFrame)*.001);
    lastFrame=now;
    if(ranges.equals(target))return;
    // Smooth pressure, zoom, model downloads and slider changes even while
    // stationary. Only a uniform changes between scans, independent of FPS.
    ranges.lerp(target,1-Math.exp(-4.5*dt));
    if(Math.abs(ranges.z-target.z)<.03&&Math.abs(ranges.x-target.x)<.03&&
       Math.abs(ranges.y-target.y)<.03&&Math.abs(ranges.w-target.w)<.001){
      ranges.copy(target);
      dirty=true; // release old instances only once the fade is complete
    }
  }
  function position(camera,radius){
    eye.value.copy(camera.position);
    uniforms.groveMist.value=scene.fog?.density||0;
    const lens=THREE.MathUtils.clamp(.9+.0488*(camera.projectionMatrix?.elements[5]||2.05),1,MAX_ZOOM_GAIN);
    uniforms.groveSight.value.set(radius,lens);
    if(!cells.length)return;
    advanceRanges();
    const fixed=Math.min(TREE_DETAIL_MAX,settings.treeDetailDistance||0);
    if(!dirty&&scan.distanceToSquared(camera.position)<scanStep**2&&
       (fixed||Math.abs(scanLens-lens)<.026))return;
    scan.copy(camera.position);
    scanLens=lens;
    dirty=false;
    const load=1-pressure*.11;
    const mode=settings.nearTrees===1&&pressure>=3?0:(settings.nearTrees||0);
    const midRange=fixed||midRadii[mode]*lens*load;
    const {x,y,z}=scan;
    // Keep both ends of a transition resident. When switching between
    // metres and apparent size, bound both the height and scale changes.
    const manualMix=fixed?1:0,switching=ranges.w!==manualMix;
    const reach=Math.max(midRange,ranges.z)+guard;
    candidates.length=distances.length=0;
    for(const cell of cells){
      if(!cell.mesh?.count||!cell.baked)continue;
      const limit=reach*(fixed&&!switching?1:Math.min(1.3,Math.max(1,cell.tallest/12)));
      if(cell.minX>x+limit||cell.maxX<x-limit||cell.minZ>z+limit||cell.maxZ<z-limit)continue;
      for(let i=0;i<cell.mesh.count;i++){
        const p=cell.trees[i];
        const dx=p.x-x,dz=p.z-z,ground2=dx*dx+dz*dz;
        if(ground2>=limit*limit)continue;
        const dy=Math.abs(p.y+p.height*.5-y);
        const scale=Math.min(1.3,Math.max(.76,p.height/12));
        const heightGap=Math.max(0,dy-p.height*.5);
        const direct2=ground2+heightGap*heightGap;
        const automatic2=(ground2+dy*dy)/(scale*scale);
        const metric=switching?direct2/Math.max(1,scale*scale):fixed?direct2:automatic2;
        if(metric>=reach*reach)continue;
        p.metric=metric;
        candidates.push(p);
        if(!fixed)distances.push(automatic2);
      }
    }
    // A selected distance is authoritative, even with auto-resolution on.
    // Nearest-tree budgets and magnification apply only to the Auto stop.
    let midEnd=midRange,nearEnd=midRange*.34;
    if(!fixed){
      distances.sort((a,b)=>a-b);
      const midLimit=Math.max(2,Math.floor(midBudgets[mode]*load));
      const nearLimit=Math.floor(nearBudget*load);
      midEnd=boundary(midRange,midLimit);
      nearEnd=Math.min(midEnd*TREE_BLEND_START,boundary(nearRadius*lens*load,nearLimit));
      // Spawning in a different grove can put hundreds of trees in the
      // previous radius. Limit transient overlap only on automatic settings.
      if(!switching){
        ranges.z=boundary(ranges.z,Math.ceil(midLimit*1.25));
        const ceiling=Math.min(ranges.z*TREE_BLEND_START,boundary(Infinity,Math.ceil(nearLimit*1.25)));
        ranges.x=Math.min(ranges.x,ceiling);
        ranges.y=Math.min(ranges.y,ceiling);
      }
    }
    if(mode!==2)nearEnd=0;
    target.set(assets[0]?.near.length?nearEnd:0,assets[1]?.near.length?nearEnd:0,midEnd,manualMix);
    for(const batch of batches.values()){
      batch.count=0;
      batch.firstChange=Infinity;
    }
    const mid2=(Math.max(ranges.z,target.z)+guard)**2;
    const splitOuter=fixed>=50||(switching&&ranges.z>=50);
    for(const p of candidates){
      if(p.metric>=mid2)continue;
      const kind=Math.round(p.foliage*2),id=kind*PROFILES+p.form;
      const current=kind?ranges.y:ranges.x,next=kind?target.y:target.x;
      const close=Math.max(current,next);
      if(close>0&&p.metric<(close+guard)**2)queue(p,'near',id);
      // The middle mesh also casts the near tree's shadow. Retain it
      // throughout both handoffs and while the distance metric changes.
      const inner=settings.shadows||switching?0:Math.max(0,Math.min(current,next)*TREE_BLEND_START-guard);
      if(p.metric<inner*inner)continue;
      let sector=0;
      if(splitOuter&&p.metric>30*30){
        const dx=p.x-x,dz=p.z-z;
        sector=1+(dx<0?1:0)+(dz<0?2:0)+(Math.abs(dx)>Math.abs(dz)?4:0);
      }
      queue(p,'mid',id,sector);
    }
    for(const batch of batches.values())upload(batch);
  }

  // Simple per-frame lighting for distant atlas views. Read the actual
  // hemisphere and daylight so storm, dusk and moon changes stay in sync.
  const skyLight=scene.children.find(o=>o.isHemisphereLight);
  const sunLight=scene.children.find(o=>o.isDirectionalLight);
  function updateLighting(){
    if(skyLight)uniforms.groveSky.value.copy(skyLight.groundColor).lerp(skyLight.color,.72)
      .multiplyScalar(skyLight.intensity/Math.PI);
    if(sunLight){
      uniforms.groveSun.value.copy(sunLight.color).multiplyScalar(sunLight.intensity/Math.PI);
      uniforms.groveSunDir.value.subVectors(sunLight.position,sunLight.target.position).normalize();
    }
  }

  function updateWind(dt,weather){
    updateLighting();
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
  function invalidate(cell){
    // Far cells stream independently. Only a change inside the largest
    // possible solid radius can alter the shortlist.
    const r=1.3*(Math.max(TREE_DETAIL_MAX,midRadii[2]*MAX_ZOOM_GAIN)+guard)+scanStep;
    if(cell.minX<scan.x+r&&cell.maxX>scan.x-r&&cell.minZ<scan.z+r&&cell.maxZ>scan.z-r)
      dirty=true;
  }
  return {configure,loadBase,position,updateWind,invalidate,setPressure};
}
