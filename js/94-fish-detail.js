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

// Only the close-up visitor gets these extra vertex motions. Use one material
// per source in this view and leave all shared geometry and textures untouched.
const vertexMotion=`
  float along=.5-position.x*anatomy.w;
  float jaw=1.-smoothstep(0.,anatomy.z,along);
  float lower=1.-smoothstep(-.007,.003,position.y-anatomy.x+.09*along);
  transformed.y+=jaw*action.x*(.004-.033*lower);
  transformed.x+=jaw*action.x*anatomy.w*.006;
  float cover=1.-smoothstep(.008,.066,abs(along-anatomy.y+.018));
  transformed.z*=1.+.1*cover*action.y;
  // The travelling bend in the trunk leads the tail. End it smoothly
  // before the caudal fan where the existing morph targets take over.
  float trunk=smoothstep(.22,.62,along)*(1.-smoothstep(.62,1.,along));
  float lag=(along-.57)*4.6;
  transformed.z+=trunk*(bodyWave.x*cos(lag)-bodyWave.y*sin(lag))*anatomy.w;
  // Paired fins are slots 4 and 5 of the atlas in build-lake-fish.mjs.
  #ifdef LAKE_FINS
    if(uv.y>.795 && uv.x<.5){
      float fan=smoothstep(.799,.99,uv.y)*(uv.x<.25?1. : .44);
      float side=sign(position.z);
      float stroke=fan*(action.z+side*action.w);
      transformed.z+=side*.034*stroke;
      transformed.y+=.018*stroke;
      transformed.x+=.016*stroke*anatomy.w;
    }
  #endif
`;

export function createFishDetail(){
  const materials=new WeakMap(),action=new T.Vector4(),shape=new T.Vector4();
  const bodyWave=new T.Vector2();
  function forVisitor(source,atlas){
    if(materials.has(source))return materials.get(source);
    const mat=source.clone();
    if(atlas)mat.defines={...mat.defines,LAKE_FINS:1};
    mat.customProgramCacheKey=()=>atlas?'lake-fins-v1':'lake-gills-v1';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.action={value:action};
      shader.uniforms.anatomy={value:shape};
      shader.uniforms.bodyWave={value:bodyWave};
      shader.vertexShader='uniform vec4 action, anatomy; uniform vec2 bodyWave;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertexMotion);
    };
    materials.set(source,mat);
    return mat;
  }
  function bind(model,id){
    const scale=model.scale.x,base=model.children[0];
    const [y,head,jaw]=anatomy[id];
    let nose,lip;
    const fins=[];
    if(model.userData.preparedFish){
      const sign=id==='crucian'?1:-1;
      shape.set(y,head,jaw,sign);
      nose=(base.position.x+.5*base.scale.x)*scale;
      lip=(base.position.y+y*base.scale.y)*scale;
      for(const mesh of model.getObjectByName('tail')?.swimMeshes??[]){
        const mat=mesh.material;
        if(mat?.isMeshStandardMaterial){
          mesh.material=forVisitor(mat,!!mesh.geometry.attributes.uv&&mat.name==='Wet scales');
        }
      }
    }else{
      // Fallback models have a separate tail and two hinged pectoral fins.
      const pos=base.geometry.attributes.position;
      nose=pos.getX(pos.count-1)*scale;lip=pos.getY(pos.count-1)*scale;
      for(const child of model.children){
        if(child.isGroup&&child.rotation.y)fins.push([child,child.rotation.y]);
      }
    }
    const flex=id==='burbot' ? .057:id==='pike' ? .026 : .014;
    function breathe(t,mouth,effort,turn,exhaustion,phase){
      const bend=flex*(.19+.81*effort);
      bodyWave.set(bend*Math.sin(phase+1.6),bend*Math.cos(phase+1.6));
      const breath=.5+.5*Math.sin(t);
      const fan=(.54+.43*Math.cos(t*1.52))*(1-.73*effort);
      action.set(Math.max(mouth,(.11+.18*exhaustion)*breath),
        (.52+.48*Math.sin(t-1.08))*(.56+.44*exhaustion)+mouth*.52,
        fan,.29*turn);
      for(const [fin,rest] of fins)fin.rotation.y=rest*(.69+fan)+.14*turn;
    }
    return {nose,lip,breathe};
  }
  return bind;
}
