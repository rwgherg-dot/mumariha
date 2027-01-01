import * as T from 'three';

// Landmarks of the normalized lake meshes, measured from the tip of the nose.
// Snout height, operculum, jaw length. The older GLBs have their own UVs.
const anatomy={
  roach:[-.017,.211,.05], rudd:[.010,.20,.05], ide:[-.005,.222,.05],
  chub:[-.008,.228,.078], dace:[-.016,.192,.05], bleak:[.016,.179,.05],
  'silver-bream':[-.042,.199,.05], whitefish:[-.027,.2,.05],
  zander:[-.017,.277,.165], berch:[-.011,.249,.137], ruff:[-.031,.287,.05],
  burbot:[-.014,.215,.12], pike:[-.022,.28,.18], perch:[-.019,.26,.106],
  bream:[-.055,.22,.07], crucian:[-.027,.22,.068],
};

// Older meshes use individual UV layouts. Select the lower outside lobes
// in local body lengths instead. Longitudinal limits, flank and belly.
const legacyFins={
  perch:[.235,.413,.073,.165], pike:[.261,.405,.062,.088],
  bream:[.135,.338,.064,.113], crucian:[.187,.505,.071,.156],
};
const vertexMotion=`
  // The procedural fallback is in metres; the imported bodies are in
  // normalized body lengths. Keep the nose and the gill landmarks local.
  float along=.5-position.x*anatomy.w/feeding.z;
  float jaw=1.-smoothstep(0.,anatomy.z,along);
  float lower=1.-smoothstep(-.007,.003,position.y/feeding.z-anatomy.x+.09*along);
  float gape=mix(.033,.064,smoothstep(.12,.18,anatomy.z));
  transformed.y+=jaw*action.x*(.005-gape*lower)*feeding.z;
  transformed.x+=jaw*action.x*anatomy.w*feeding.x*feeding.z;
  float cover=1.-smoothstep(.008,.066,abs(along-anatomy.y+.018));
  transformed.z*=1.+.13*cover*action.y;
  transformed.y-=cover*lower*.005*action.y*feeding.z;

  #ifndef SIMPLE_BODY
  // A wave travels backwards into the caudal morph, with a sustained
  // curve through the trunk while steering. The lips stay on the hook.
  float trunk=smoothstep(.15,.64,along)*(1.-smoothstep(.65,1.,along));
  float lag=(along-.57)*5.3;
  float flex=bodyWave.x*cos(lag)-bodyWave.y*sin(lag);
  // The two halves of the S flex in opposite directions. The tail
  // morph already supplies the second half: only displace the trunk.
  transformed.z+=trunk*(flex-.042*bodyWave.z-.053*feeding.y)*anatomy.w;

  float fan=0.;
  #ifdef LAKE_FINS
    // Atlas patches 4 and 5, from the pinned root to the free edge.
    if(uv.y>.795 && uv.x<.5){
      fan=smoothstep(.799,.99,uv.y)*(uv.x<.25?1. : .53);
    }
  #else
    float span=smoothstep(finBase.x,finBase.x+.05,along)*(1.-smoothstep(finBase.y-.04,finBase.y,along));
    float low=smoothstep(finBase.w,finBase.w+.058,-position.y);
    float outer=smoothstep(finBase.z,finBase.z+.022,abs(position.z));
    fan=span*max(outer,low*.66)*smoothstep(.015,.05,abs(position.z))*smoothstep(.0,.055,-position.y);
  #endif
  float side=sign(position.z)*anatomy.w;
  float stroke=fan*(action.z+side*action.w);
  transformed.z+=sign(position.z)*.044*stroke;
  transformed.y+=.019*stroke+fan*.011*bodyWave.w;
  transformed.x+=fan*(.021*(action.z+side*action.w)+.018*feeding.w)*anatomy.w;
  #endif
`;

// Each visible animal needs independent uniforms. Recycle material instances
// when a school leaves, keeping textures, geometry and shader programs shared.
export function createFishDetail(scales){
  const pool=new WeakMap();
  function acquire(source,id,extension,body=0,lip=0){
    let available=pool.get(source);
    if(!available){available=[];pool.set(source,available);}
    if(available.length)return available.pop();
    const material=source.clone();
    const atlas=!body&&!legacyFins[id];
    const action=new T.Vector4(),bodyWave=new T.Vector4(),feeding=new T.Vector4(extension,0,body||1,0);
    const shape=new T.Vector4(...anatomy[id],id==='crucian'?1:-1);
    const finBase=new T.Vector4(...(legacyFins[id]??[0,0,0,0]));
    if(body){
      material.defines={...material.defines,SIMPLE_BODY:1};
      shape.w=1;shape.x=lip/body;
    }
    if(atlas)material.defines={...material.defines,LAKE_FINS:1};
    material.customProgramCacheKey=()=>body?'lake-fins-simple-v3':atlas?'lake-fins-v3':'lake-fins-legacy-v3';
    material.onBeforeCompile=shader=>{
      shader.uniforms.action={value:action};
      shader.uniforms.anatomy={value:shape};
      shader.uniforms.finBase={value:finBase};
      shader.uniforms.bodyWave={value:bodyWave};
      shader.uniforms.feeding={value:feeding};
      shader.vertexShader='uniform vec4 action, anatomy, finBase, bodyWave, feeding;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexMotion);
      if(scales){
        Object.assign(shader.uniforms,scales);
        const beam='uniform vec4 boreStrength; varying float sunPatch;\n';
        shader.vertexShader=beam+'uniform vec2 boreAxis;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec3 fishPoint=(modelMatrix*vec4(transformed,1.)).xyz;
          float waterDepth=max(0.,-fishPoint.y);
          vec2 offsetFromLight=fishPoint.xz-waterDepth*boreAxis;
          float lightRadius=boreStrength.x+waterDepth*mix(.19,.084,boreStrength.z);
          float fraction=length(offsetFromLight)/max(.01,lightRadius);
          sunPatch=boreStrength.y*(1.-smoothstep(.12,1.,fraction))/(1.+.076*waterDepth*waterDepth);
        `);
        shader.fragmentShader=beam+shader.fragmentShader.replace('#include <opaque_fragment>',`
          // Match the footprint on the bottom. Scales on the upper flank
          // briefly catch skylight while the belly stays in cool shadow.
          vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
          float flank=smoothstep(-.19,.79,nWorld.y);
          float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          vec3 shaftTint=mix(vec3(.69,.94,1.),vec3(1.,.72,.38),boreStrength.w);
          outgoingLight+=shaftTint*sunPatch*flank*(.22+.78*boreStrength.z)
            *(.54*diffuseColor.rgb+vec3(.16*rim*rim));
          #include <opaque_fragment>
        `);
      }
    };
    return {material,action,bodyWave,feeding,available};
  }
  return function bind(model,id){
    const scale=model.scale.x,base=model.children[0];
    const [y,,jaw]=anatomy[id];
    const extension=jaw<.08?.015:.004;
    let nose,lip;
    const fins=[],layers=[],covers=[];
    if(model.userData.preparedFish){
      nose=(model.userData.bodyLength*.5)*scale;
      lip=(base.position.y+y*base.scale.y)*scale;
      for(const mesh of model.getObjectByName('tail')?.swimMeshes??[]){
        if(!mesh.material?.isMeshStandardMaterial)continue;
        const layer=acquire(mesh.material,id,extension);
        layers.push(layer);
        mesh.material=layer.material;
      }
    }else{
      const pos=base.geometry.attributes.position;
      nose=pos.getX(pos.count-1)*scale;lip=pos.getY(pos.count-1)*scale;
      const layer=acquire(base.material,id,extension,2*nose/scale,lip/scale);
      layers.push(layer);base.material=layer.material;
      for(const child of model.children){
        if(child.isGroup&&child.rotation.y)fins.push([child,child.rotation.y,child.rotation.x]);
        if(child.geometry?.parameters?.radius===.0011)covers.push(child);
      }
    }
    const flex=id==='burbot' ? .066 : id==='pike' ? .035 : .023;
    const lipDrop=.5*(.033+.031*T.MathUtils.smoothstep(jaw,.12,.18))-.005;
    let aperture=0;
    function breathe(t,mouth,effort,turn,exhaustion,phase,brake=0,kick=0){
      const bend=flex*(.028+.972*effort)*(1-.72*Math.abs(kick));
      // Buccal expansion leads the opercular stroke. Breaths deepen
      // through exertion but are barely visible on a resting predator.
      const breath=.5+.5*Math.sin(t);
      aperture=Math.max(mouth,(.074+.15*exhaustion+.068*effort)*breath*breath);
      const outflow=.5+.5*Math.sin(t-1.42);
      const gill=outflow*(.46+.33*effort+.43*exhaustion)+mouth*.52;
      // Scull with the paired fins while hovering, tuck them in on a sprint.
      // The outside fin brakes harder when the fish turns.
      const stillPike=id==='pike'?1-T.MathUtils.smoothstep(effort,.05,.38):0;
      const sweep=t*(id==='pike'?.87:1.72)+.21*Math.sin(phase);
      // Fin corrections arrive in pairs during a long stationary watch.
      const trim=.24+.76*Math.max(0,Math.sin(.64*t)+.18)**2;
      const spread=(1-.89*effort)*(1+stillPike*(trim-1));
      const fan=Math.min(1,(.47+.37*Math.cos(sweep))*spread+.65*brake);
      const steer=.33*turn+.14*Math.sin(sweep*.53)*spread;
      const waveX=bend*Math.sin(phase+1.6),waveY=bend*Math.cos(phase+1.6),lift=Math.sin(sweep)*spread;
      for(const {bodyWave,action,feeding} of layers){
        bodyWave.set(waveX,waveY,turn,lift);
        action.set(aperture,gill,fan,steer);
        feeding.y=kick;feeding.w=brake;
      }
      for(const cover of covers)cover.scale.z=1+.09*gill;
      for(const [fin,yaw,roll] of fins){
        fin.rotation.y=yaw*(.48+1.21*fan)+.36*steer;
        fin.rotation.x=roll*(.82+.53*lift);
      }
    }
    function release(){
      for(const layer of layers)layer.available.push(layer);
      layers.length=0;
    }
    function mouthPoint(point){
      return point.set(nose*(1+2*extension*aperture),lip-2*nose*lipDrop*aperture,0);
    }
    return {nose,lip,mouthPoint,breathe,release};
  };
}
