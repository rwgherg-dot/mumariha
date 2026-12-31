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
  float along=.5-position.x*anatomy.w;
  float jaw=1.-smoothstep(0.,anatomy.z,along);
  float lower=1.-smoothstep(-.007,.003,position.y-anatomy.x+.09*along);
  float gape=mix(.033,.064,smoothstep(.12,.18,anatomy.z));
  transformed.y+=jaw*action.x*(.005-gape*lower);
  transformed.x+=jaw*action.x*anatomy.w*.006;
  float cover=1.-smoothstep(.008,.066,abs(along-anatomy.y+.018));
  transformed.z*=1.+.115*cover*action.y;

  // A wave travels backwards into the caudal morph, with a sustained
  // curve through the trunk while steering. The lips stay on the hook.
  float trunk=smoothstep(.15,.64,along)*(1.-smoothstep(.65,1.,along));
  float lag=(along-.57)*5.3;
  float flex=bodyWave.x*cos(lag)-bodyWave.y*sin(lag);
  transformed.z+=trunk*(flex-.042*bodyWave.z)*anatomy.w;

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
  transformed.x+=.021*stroke*anatomy.w;
`;

// Each visible animal needs independent uniforms. Recycle material instances
// when a school leaves, keeping textures, geometry and shader programs shared.
export function createFishDetail(){
  const pool=new WeakMap();
  function acquire(source,id){
    let available=pool.get(source);
    if(!available){available=[];pool.set(source,available);}
    if(available.length)return available.pop();
    const material=source.clone();
    const atlas=!legacyFins[id];
    const action=new T.Vector4(),bodyWave=new T.Vector4();
    const shape=new T.Vector4(...anatomy[id],id==='crucian'?1:-1);
    const finBase=new T.Vector4(...(legacyFins[id]??[0,0,0,0]));
    if(atlas)material.defines={...material.defines,LAKE_FINS:1};
    material.customProgramCacheKey=()=>atlas?'lake-fins-v2':'lake-fins-legacy-v2';
    material.onBeforeCompile=shader=>{
      shader.uniforms.action={value:action};
      shader.uniforms.anatomy={value:shape};
      shader.uniforms.finBase={value:finBase};
      shader.uniforms.bodyWave={value:bodyWave};
      shader.vertexShader='uniform vec4 action, anatomy, finBase, bodyWave;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexMotion);
    };
    return {material,action,bodyWave,available};
  }
  return function bind(model,id){
    const scale=model.scale.x,base=model.children[0];
    const [y]=anatomy[id];
    let nose,lip;
    const fins=[],layers=[];
    if(model.userData.preparedFish){
      nose=(model.userData.bodyLength*.5)*scale;
      lip=(base.position.y+y*base.scale.y)*scale;
      for(const mesh of model.getObjectByName('tail')?.swimMeshes??[]){
        if(!mesh.material?.isMeshStandardMaterial)continue;
        const layer=acquire(mesh.material,id);
        layers.push(layer);
        mesh.material=layer.material;
      }
    }else{
      const pos=base.geometry.attributes.position;
      nose=pos.getX(pos.count-1)*scale;lip=pos.getY(pos.count-1)*scale;
      for(const child of model.children){
        if(child.isGroup&&child.rotation.y)fins.push([child,child.rotation.y,child.rotation.x]);
      }
    }
    const flex=id==='burbot' ? .068 : id==='pike' ? .038 : .026;
    function breathe(t,mouth,effort,turn,exhaustion,phase){
      const bend=flex*(.045+.955*effort);
      const breath=.5+.5*Math.sin(t);
      // Scull with the paired fins while hovering, tuck them in on a sprint.
      // The outside fin brakes harder when the fish turns.
      const stillPike=id==='pike'?1-T.MathUtils.smoothstep(effort,.05,.38):0;
      const sweep=t*(id==='pike'?.87:1.72)+.21*Math.sin(phase);
      // Fin corrections arrive in pairs during a long stationary watch.
      const trim=.24+.76*Math.max(0,Math.sin(.64*t)+.18)**2;
      const spread=(1-.82*effort)*(1+stillPike*(trim-1));
      const fan=(.54+.43*Math.cos(sweep))*spread;
      const steer=.37*turn+.13*Math.sin(sweep*.53)*spread;
      for(const {bodyWave,action} of layers){
        bodyWave.set(bend*Math.sin(phase+1.6),bend*Math.cos(phase+1.6),turn,Math.sin(sweep)*spread);
        action.set(Math.max(mouth,(.11+.18*exhaustion)*breath),
          (.52+.48*Math.sin(t-1.08))*(.56+.44*exhaustion)+mouth*.52,fan,steer);
      }
      for(const [fin,yaw,roll] of fins){
        fin.rotation.y=yaw*(.48+1.21*fan)+.36*steer;
        fin.rotation.x=roll*(.82+.53*spread*Math.sin(sweep));
      }
    }
    function release(){
      for(const layer of layers)layer.available.push(layer);
      layers.length=0;
    }
    return {nose,lip,breathe,release};
  };
}
