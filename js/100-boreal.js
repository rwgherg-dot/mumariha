import {branchlets} from './108-branchlets.js';
import * as THREE from 'three';

// These bands overlap. Use complementary sample coverage so the incoming
// crown and its predecessor never double the brightness or leave a hole.
const bands={
  near:'vec2(0.,1.-smoothstep(24.,36.,rangeToTree))',
  mid:'vec2(1.-smoothstep(24.,36.,rangeToTree),1.-smoothstep(86.,115.,rangeToTree))',
  far:'vec2(1.-smoothstep(86.,115.,rangeToTree),1.)'
};

function shadeTree(material,level,eye,wind,depth=false){
  const distant=level==='far';
  material.vertexColors=true;
  material.side=THREE.DoubleSide;
  material.alphaTest=distant?.31:level==='mid'?.15:.16;
  material.customProgramCacheKey=()=> 'boreal-v1-'+level+(depth?'-depth':'');
  material.onBeforeCompile=shader=>{
    shader.uniforms.groveEye=eye;
    shader.uniforms.groveWind=wind;
    const varying='varying vec2 canopyBand; varying vec3 woodMeta, standColor, limbDirection;\n';
    shader.vertexShader=varying+'uniform vec2 groveEye; uniform vec4 groveWind;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 foot=instanceMatrix[3].xz;
        float rangeToTree=length(foot-groveEye);
        canopyBand=${bands[level]};
        woodMeta=color.rgb;
        standColor=instanceColor;
        vec3 radial=vec3(position.x,.04+.09*position.y,position.z);
        limbDirection=mat3(modelViewMatrix)*mat3(instanceMatrix)*radial;
        // A shared bend runs from the roots into the crown. Shoots also
        // move a little independently, especially at the ends of the sprays.
        float crownHeight=max(position.y,0.);
        // A fixed growth habit per tree, identical at every distance.
        vec2 habit=fract(foot*vec2(.1567,.0781))-.5;
        transformed.xz*=1.+.26*habit.x*(crownHeight-.36);
        transformed.y+=.14*dot(habit,position.xz);
        transformed.xz+=.033*habit.yx*crownHeight*crownHeight;
        float phase=groveWind.z+dot(foot,vec2(.124,.087));
        float bend=crownHeight*crownHeight*(.024+.012*sin(phase)+.006*sin(1.71*phase)+.002*crownHeight*sin(3.2*phase));
        ${distant?'':`
          float snowPad=step(.25,woodMeta.g)-step(.62,woodMeta.g);
          transformed.y-=snowPad*(woodMeta.b-.5)*(1.-standColor.g)/24.;
          bend+=.0019*(1.-snowPad)*woodMeta.b*sin(3.1*phase+dot(position,vec3(19.,23.,13.)));`}
        vec2 flow=vec2(dot(normalize(instanceMatrix[0].xz),groveWind.xy),
                       dot(normalize(instanceMatrix[2].xz),groveWind.xy));
        transformed.xz+=flow*bend*groveWind.w;
        ${distant?'if(instanceMatrix[2].x<0.)vMapUv.x+=.5;':''}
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
    // The packed channels are AO, surface type and flex/snow depth. Instance
    // colours describe tone, snow load and species, never a tint multiplier.
    shader.fragmentShader=shader.fragmentShader
       .replace('#include <map_fragment>',level==='near'?'vec4 sampledDiffuseColor=texture2D(map,vMapUv,-.55);diffuseColor*=sampledDiffuseColor;':'#include <map_fragment>')
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        // Recover fine branches averaged into transparent mip texels.
        vec3 albedo=min(vec3(1.),diffuseColor.rgb/max(.32,diffuseColor.a));
        float snowLoad=standColor.g;
        float foliage=step(.8,woodMeta.g);
        float needleTip=step(.62,woodMeta.g)-foliage;
        float cap=step(.25,woodMeta.g)-foliage-needleTip;
        float crystal=max(cap,foliage*smoothstep(.15,.43,albedo.b));
        vec3 roundCrown=normalize(limbDirection);
        normal=normalize(mix(normal,roundCrown,foliage*${distant?'1.':'.34'}));
        float sunward=clamp(inverseTransformDirection(normal,viewMatrix).y,0.,1.);
        ${level==='near'?`
          // A shallow relief from the bark itself, in view-space metres.
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          vec3 tx=cross(dy,normal), ty=cross(normal,dx);
          float jac=dot(dx,tx);
          float relief=.006*sqrt(max(albedo.g,0.));
          vec3 slope=dFdx(relief)*tx+dFdy(relief)*ty;
          float wood=1.-step(.25,woodMeta.g);
          normal=normalize(normal-wood*slope*sign(jac)/max(abs(jac),.00001));`:''}
        // Keep the undersides of boughs dark and the upper snow cool,
        // with more exposed needles on the windy ridges.
        vec3 snowy=mix(vec3(.30,.40,.52),vec3(.93,.97,1.),clamp(albedo.b+.14*sunward,0.,1.));
        vec3 bed=mix(vec3(.038,.076,.061),albedo,step(.24,standColor.b));
        float mantle=clamp((snowLoad-.32)*1.34+.78*cap+.18*sunward,0.,1.);
        albedo=mix(albedo,mix(bed,snowy,mantle),crystal);
        float frost=foliage*(1.-crystal)*snowLoad*sunward;
        albedo=mix(albedo,vec3(.71,.81,.9),frost*(.06+.19*step(.30,standColor.b)));
        vec3 needleColor=mix(vec3(.026,.066,.049),vec3(.11,.18,.113),sunward);
        needleColor=mix(needleColor,vec3(.63,.75,.84),smoothstep(.59,.98,snowLoad*sunward));
        diffuseColor.rgb=mix(albedo,needleColor,needleTip)*standColor.r*woodMeta.r;
      `);
  };
  return material;
}

export function createBorealForest(scene,loader,cells,poseAt){
  const eye={value:new THREE.Vector2()};
  const wind={value:new THREE.Vector4(1,0,0,0)};
  const color=new THREE.Color();
  const batches=new Map();
  let assets=null,loading=false,settings={},enabled=false,dirty=true;
  let scanX=Infinity,scanZ=Infinity;
  function load(){
    if(assets||loading)return;
    loading=true;
    loader.load(new URL('../assets/models/boreal-winter.glb?v=1',import.meta.url).href,gltf=>{
      const models=new Map();
      gltf.scene.traverse(o=>{if(o.isMesh)models.set(o.name,o);});
      const data={near:[],mid:[],far:[]};
      for(const level of ['near','mid','far']){
        const distant=level==='far';
        let material,shadow;
        for(let i=0;i<(distant?3:6);i++){
          const name='boreal'+(distant?i:Math.floor(i/2)+'_'+(i%2))+'_'+level;
          const source=models.get(name);
          if(!source?.material.map){
            loading=false;
            console.warn('Winter tree asset incomplete:',name);
            return;
          }
          if(!material){
            material=shadeTree(source.material.clone(),level,eye,wind);
            material.envMapIntensity=.19;
            if(!distant)shadow=shadeTree(new THREE.MeshDepthMaterial({
              depthPacking:THREE.RGBADepthPacking,map:material.map
            }),level,eye,wind,true);
          }
          data[level].push({geometry:level==="near"?branchlets(source.geometry,Math.floor(i/2)):source.geometry,material,shadow});
        }
      }
      assets=data;
      loading=false;
      configure(settings);
    },undefined,err=>{
      loading=false;
      console.warn('Detailed woodland unavailable, retaining standard trees.',err);
    });
  }

  function setCell(cell){
    const {mesh,trees}=cell;
    if(!mesh)return;
    const asset=enabled?assets.far[Math.round(trees[0].foliage*2)]:cell.asset;
    if(asset.geometry!==mesh.geometry){
      mesh.geometry=asset.geometry;
      mesh.material=asset.material;
      if(!mesh.userData.borealBounds){
        // Keep both sets of silhouettes inside the bounds after switching.
        const min=mesh.boundingBox.min,max=mesh.boundingBox.max;
        for(const p of trees){
          const r=p.width*p.height*.54+p.height*.05;
          min.x=Math.min(min.x,p.x-r);min.z=Math.min(min.z,p.z-r);
          min.y=Math.min(min.y,p.y-p.height*.05);
          max.x=Math.max(max.x,p.x+r);max.z=Math.max(max.z,p.z+r);
          max.y=Math.max(max.y,p.y+p.height*1.2);
        }
        mesh.boundingBox.getBoundingSphere(mesh.boundingSphere);
        mesh.userData.borealBounds=true;
      }
    }
    mesh.castShadow=!enabled&&Boolean(settings.shadows);
    if(enabled&&cell.minX<scanX+122&&cell.maxX>scanX-122&&
        cell.minZ<scanZ+122&&cell.maxZ>scanZ-122)dirty=true;
  }
  function configure(options){
    settings=options;
    const requested=settings.nearTrees===2;
    enabled=requested&&!!assets;
    if(requested&&!assets)load();
    if(enabled){
      for(const level of ['near','far']){
        const map=assets[level][0].material.map;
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
    const key=(level==='near'?0:64)+id*8+sector;
    let batch=batches.get(key);
    if(!batch){
      batch={asset:assets[level][id],level,trees:[],mesh:null,count:0,firstChange:Infinity};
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
    mesh.boundingSphere.radius+=.7;
  }
  function position(camera){
    if(!enabled)return;
    const {x,z}=camera.position;
    eye.value.set(x,z);
    if(!dirty&&(x-scanX)**2+(z-scanZ)**2<25)return;
    dirty=false;
    scanX=x;scanZ=z;
    for(const batch of batches.values()){
      batch.count=0;
      batch.firstChange=Infinity;
    }
    for(const cell of cells){
      if(!cell.mesh?.count||cell.minX>x+122||cell.maxX<x-122||cell.minZ>z+122||cell.maxZ<z-122)continue;
      for(let i=0;i<cell.mesh.count;i++){
        const p=cell.trees[i];
        const dx=p.x-x,dz=p.z-z,d2=dx*dx+dz*dz;
        // Margins exceed the scan stride, including at the inner mid ring.
        if(d2>122*122)continue;
        const id=Math.round(p.foliage*2)*2+(p.angle<Math.PI?0:1);
        const quadrant=(dx<0?1:0)+(dz<0?2:0);
        if(d2<42*42)queue(p,'near',id,quadrant);
        if(d2>18*18)queue(p,'mid',id,quadrant+(Math.abs(dx)<Math.abs(dz)?4:0));
      }
    }
    for(const batch of batches.values())upload(batch);
  }
  function updateWind(dt,weather){
    if(!enabled)return;
    const direction=weather.direction;
    const strength=Math.min(1,(weather.gustWind??weather.wind)/22);
    const t=wind.value.z+Math.min(dt,.1)*(.88+1.6*strength);
    wind.value.set(Math.cos(direction),Math.sin(direction),t,strength);
  }
  return {configure,setCell,position,updateWind};
}
