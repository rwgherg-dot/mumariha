import * as THREE from 'three';
import {PROFILES,viewVaryings,frameProjection,orientCrown,sampleCrown}
  from './112-forest-views.js?v=forestBudget1';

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

const motion=`
  float crownHeight=max(transformed.y,0.);
  vec2 habit=fract(foot*vec2(.1567,.0781))-.5;
  transformed.xz*=1.+.32*habit.x*(crownHeight-.36);
  transformed.y+=.13*dot(habit,transformed.xz);
  transformed.xz+=.04*habit.yx*crownHeight*crownHeight;
  float phase=groveWind.z-dot(foot,vec2(.082,-.047))+habit.x*1.6;
  float birch=step(.24,instanceColor.b)-step(.76,instanceColor.b);
  float spring=(1.+.33*birch-.21*step(.76,instanceColor.b))*(1.12-.24*instanceColor.g);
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
  material.customProgramCacheKey=()=> 'boreal-budget-1-'+level+(depth?'-depth':'');
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const varying='varying vec2 canopyBand;\n'+(distant?viewVaryings:'varying vec3 woodMeta, standColor;\n');
    const growth=distant?frameProjection:'attribute vec4 _bend;\n';
    shader.vertexShader=varying+growth+
      'uniform vec3 groveEye; uniform vec4 groveWind,groveRanges; uniform float groveMist;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 foot=instanceMatrix[3].xz;
        float treeHeight=length(instanceMatrix[1].xyz);
        vec3 centre=instanceMatrix[3].xyz+vec3(0.,treeHeight*.5,0.);
        float rangeToTree=length(centre-groveEye)/clamp(treeHeight/12.,.76,1.3);
        float nearWeight=1.-smoothstep(groveRanges.x,groveRanges.y,rangeToTree);
        float midWeight=1.-smoothstep(groveRanges.z,groveRanges.w,rangeToTree);
        canopyBand=${depth?'vec2(0.,midWeight)':bands[level]};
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
  const uniforms={
    groveEye:eye,groveWind:wind,groveRanges:{value:new THREE.Vector4(8,12,25,32)},
    groveMist:{value:0},groveSky:{value:new THREE.Color(.55,.55,.55)},
    groveSun:{value:new THREE.Color(0)},groveSunDir:{value:new THREE.Vector3(0,1,0)}
  };
  const color=new THREE.Color();
  const batches=new Map();
  const species=['boreal-winter.glb','boreal-birch.glb','boreal-oak.glb'];
  const assets=[];
  let loading=false,settings={},enabled=false,dirty=true,barkAtlas=null;
  const scan=new THREE.Vector3(Infinity,Infinity,Infinity);
  let scanLens=0,windReady=false;

  async function loadSpecies(kind){
    const url=new URL('../assets/models/'+species[kind]+'?v=forestBudget1',import.meta.url);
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
        if(!source?.material.map||(!distant&&!source.geometry.attributes._bend))
          throw new Error('Missing crown data for '+name);
        if(!material){
          // All three GLBs carry the same bark pixels. Share a single GPU
          // texture even if the packs finish loading in a different order.
          const map=distant?source.material.map:(barkAtlas??=source.material.map);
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
    mesh.receiveShadow=!detailed;
    if(detailed)invalidate(cell);
  }
  function configure(options){
    settings=options;
    enabled=settings.nearTrees===2;
    if(!enabled||!settings.adaptive)setPressure(0);
    if(enabled){
      load();
      const filtering=Math.min(mobile?2:4,settings.filtering||1);
      if(barkAtlas&&barkAtlas.anisotropy!==filtering){
        barkAtlas.anisotropy=filtering;
        barkAtlas.needsUpdate=true;
      }
    }
    for(const cell of cells)if(cell.mesh)setCell(cell);
    for(const batch of batches.values()){
      batch.mesh.castShadow=batch.level==='mid'&&Boolean(settings.shadows);
      if(!enabled)batch.mesh.visible=false;
    }
    dirty=true;
  }

  // The solid population is bounded, so one draw per species/form and
  // level is enough. Never allocate new sectors on a camera turn.
  function queue(p,level,id){
    const key=(level==='near'?0:3*PROFILES)+id;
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
  // A bounded set of solids, selected by apparent size. The limits are
  // world-space annuli common to both shaders and the CPU. Rotation never
  // changes membership and a zoom cannot promote the whole opposite bank.
  const scanStep=1.4,guard=2; // > scanStep / minimum height scale (.76)
  const nearBudget=mobile?4:8,midBudget=mobile?24:60;
  const nearRadius=mobile?12:18,midRadius=mobile?32:52,maxZoomGain=1.2;
  const candidates=[],distances=[];
  let pressure=0;
  function setPressure(value){
    const next=settings.adaptive?THREE.MathUtils.clamp(value,0,5):0;
    if(next!==pressure){pressure=next;dirty=true;}
  }
  function boundary(maximum,limit){
    // Strict inequality at the next unselected tree handles equal distances.
    const edge=distances.length>limit?Math.sqrt(distances[limit])-guard-.001:maximum;
    return Math.max(.05,Math.min(maximum,edge));
  }
  function position(camera){
    if(!enabled)return;
    eye.value.copy(camera.position);
    uniforms.groveMist.value=scene.fog?.density||0;
    const lens=THREE.MathUtils.clamp(.9+.0488*(camera.projectionMatrix?.elements[5]||2.05),1,maxZoomGain);
    if(!dirty&&scan.distanceToSquared(camera.position)<scanStep**2&&Math.abs(scanLens-lens)<.026)return;
    scan.copy(camera.position);
    scanLens=lens;
    dirty=false;
    const load=1-pressure*.11;
    const nearRange=nearRadius*lens*load,midRange=midRadius*lens*load;
    const {x,y,z}=scan;
    const reach=midRange+guard;
    candidates.length=distances.length=0;
    for(const cell of cells){
      if(!cell.mesh?.count)continue;
      const kind=Math.round(cell.trees[0].foliage*2);
      if(!assets[kind])continue;
      const limit=Math.min(1.3,Math.max(.76,cell.tallest/12))*reach;
      if(cell.minX>x+limit||cell.maxX<x-limit||cell.minZ>z+limit||cell.maxZ<z-limit)continue;
      for(let i=0;i<cell.mesh.count;i++){
        const p=cell.trees[i];
        const dx=p.x-x,dz=p.z-z,dy=p.y+p.height*.5-y;
        const scale=Math.min(1.3,Math.max(.76,p.height/12));
        const metric=(dx*dx+dy*dy+dz*dz)/(scale*scale);
        if(metric>=reach*reach)continue;
        p.metric=metric;
        candidates.push(p);
        distances.push(metric);
      }
    }
    // Sort only numbers, so the order of the instance buffers stays stable.
    distances.sort((a,b)=>a-b);
    const midEnd=boundary(midRange,Math.floor(midBudget*load));
    const nearEnd=Math.min(.64*midEnd,boundary(nearRange,Math.floor(nearBudget*load)));
    const nearStart=nearEnd*.7;
    uniforms.groveRanges.value.set(nearStart,nearEnd,midEnd*.76,midEnd);
    for(const batch of batches.values()){
      batch.count=0;
      batch.firstChange=Infinity;
    }
    const near2=(nearEnd+guard)**2,mid2=(midEnd+guard)**2;
    // In a shadow pass the medium mesh also stands in for its near twin.
    const inner2=settings.shadows?0:Math.max(0,nearStart-guard)**2;
    for(const p of candidates){
      const id=Math.round(p.foliage*2)*PROFILES+p.form;
      if(p.metric<near2)queue(p,'near',id);
      if(p.metric<mid2&&p.metric>=inner2)queue(p,'mid',id);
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
    if(!enabled)return;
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
    const r=1.3*(midRadius*maxZoomGain+guard)+scanStep;
    if(enabled&&cell.minX<scan.x+r&&cell.maxX>scan.x-r&&cell.minZ<scan.z+r&&cell.maxZ>scan.z-r)
      dirty=true;
  }
  return {configure,setCell,position,updateWind,invalidate,setPressure};
}
