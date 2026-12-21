import * as THREE from 'three';

// Independent sky-only volume pass. The entire hemisphere is cached in two
// small textures, so camera rotation, reflections and postprocessing never
// run the expensive ray march per screen pixel.
const levels = [
  null,
  { width:320, height:80, steps:18, interval:250 },
  { width:512, height:128, steps:26, interval:200 },
  { width:768,height:192, steps:38, interval:160 },
  { width:1024,height:256, steps:52, interval:135 },
];

function makeNoise() {
  const size=64, data=new Uint8Array(size**3);
  const sum=new Float32Array(data.length);
  let seed=38137;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(const [grid,weight] of [[4,.53],[8,.29],[16,.12],[32,.06]]) {
    const field=Float32Array.from({length:grid**3},random);
    const mask=grid-1, lattice=(x,y,z)=>field[((z&mask)*grid+(y&mask))*grid+(x&mask)];
    const idx=[], frac=[];
    for(let i=0;i<size;i++){
      const p=i*grid/size, f=p-Math.floor(p);
      idx[i]=Math.floor(p); frac[i]=f*f*(3-2*f);
    }
    const lerp=(a,b,t)=>a+(b-a)*t;
    let i=0;
    for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const a=idx[x], b=idx[y], c=idx[z], u=frac[x], v=frac[y], w=frac[z];
      const slice=k=>lerp(lerp(lattice(a,b,k),lattice(a+1,b,k),u),
        lerp(lattice(a,b+1,k),lattice(a+1,b+1,k),u),v);
      sum[i++]+=weight*lerp(slice(c),slice(c+1),w);
    }
  }
  for(let i=0;i<data.length;i++) data[i]=Math.round(255*THREE.MathUtils.clamp((sum[i]-.16)/.68,0,1));
  const tex=new THREE.Data3DTexture(data,size,size,size);
  tex.format=THREE.RedFormat;
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.wrapS=tex.wrapT=tex.wrapR=THREE.RepeatWrapping;
  tex.unpackAlignment=1;
  tex.needsUpdate=true;
  return tex;
}

const vertex = `
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

const fragment = `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform sampler3D field;
uniform vec3 origin, sunDir;
uniform vec2 flow;
uniform float overcast, daylight, warm, steps;
const float PI=3.14159265359;

float density(vec3 p,float base,float thickness){
  float h=(p.y-base)/thickness;
  if(h<=0.||h>=1.)return 0.;
  vec3 q=p-vec3(flow.x,0.,flow.y);
  // Large weather cells govern where clouds form; fine 3D noise erodes
  // their edges and produces rounded towers instead of flat silhouettes.
  float cell=texture(field,vec3(q.xz/9800.,.37)).r;
  float shape=texture(field,q/2300.).r;
  float detail=texture(field,q/650.+vec3(.31,.53,.17)).r;
  float crown=mix(.40,.93,smoothstep(.22,.80,cell));
  float profile=smoothstep(0.,.19,h)*(1.-smoothstep(crown-.20,crown,h));
  float threshold=mix(.66,.34,overcast)-.36*(cell-.5);
  float body=shape*.82+detail*.18;
  return max(0.,body-threshold-(1.-profile)*.52)*profile*3.1;
}

void main(){
  float a=(vUv.x-.5)*2.*PI;
  float e=vUv.y*PI*.5;
  vec3 ray=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));
  float base=mix(560.,220.,overcast);
  float thick=mix(490.,790.,overcast);
  float start=max(0.,(base-origin.y)/max(.001,ray.y));
  float end=min(7800.,(base+thick-origin.y)/max(.001,ray.y));
  if(end<=start){outColor=vec4(0.);return;}
  float ds=(end-start)/steps;
  float T=1.;
  vec3 rgb=vec3(0.);
  float facing=max(0.,dot(ray,sunDir));
  vec3 directColor=mix(vec3(.94,.97,1.),vec3(1.,.51,.27),warm);
  for(int i=0;i<52;i++){
    if(float(i)>=steps || T<.012)break;
    vec3 p=origin+ray*(start+(float(i)+.5)*ds);
    float d=density(p,base,thick);
    if(d>.003){
      // Optical depth along the light path: lit edges and shadowed interiors.
      float shadow=density(p+sunDir*72.,base,thick)
        +density(p+sunDir*190.,base,thick)*1.5
        +density(p+sunDir*350.,base,thick)*2.;
      float trans=exp(-shadow*.92);
      float rim=pow(facing,14.)*trans;
      float height=clamp((p.y-base)/thick,0.,1.);
      vec3 ambient=mix(vec3(.31,.40,.52),vec3(.13,.185,.25),overcast);
      vec3 dayColor=ambient*(.78+height*.48)+directColor*(.70*trans+.15*rim)*(1.-overcast*.60);
      vec3 nightColor=vec3(.013,.023,.043)*(1.+height*.5+trans*.75)+vec3(.020,.033,.055)*rim;
      vec3 hue=mix(nightColor,dayColor,daylight);
      float alpha=1.-exp(-d*ds*.016);
      rgb+=T*alpha*hue;
      T*=1.-alpha;
    }
  }
  float fade=smoothstep(.014,.073,ray.y);
  outColor=vec4(rgb,1.-T)*fade;
}
`;

export function createVolumetricClouds(sky) {
  const output={
    cloudMapA:{value:null},cloudMapB:{value:null},
    cloudBlend:{value:1},cloudOn:{value:0},
  };
  Object.assign(sky.material.uniforms,output);
  const u={field:{value:null},origin:{value:new THREE.Vector3()},sunDir:{value:new THREE.Vector3(-46,45,-36).normalize()},
    flow:{value:new THREE.Vector2()},overcast:{value:0},daylight:{value:1},warm:{value:0},steps:{value:28}};
  let quality=0, targets=[], scene, camera, mesh, current=0, renderedAt=-Infinity, ready=false;
  let cover=0, lastClock=null;
  function reset(){
    lastClock=null; renderedAt=-Infinity;ready=false;output.cloudOn.value=0;
  }
  function apply(value) {
    const next=levels[value]?value:0;
    if(next===quality)return;
    for(const t of targets)t.dispose();
    targets=[];output.cloudMapA.value=output.cloudMapB.value=null;
    output.cloudOn.value=0;ready=false;renderedAt=-Infinity;current=0;quality=next;
    if(!quality){
      u.field.value?.dispose();u.field.value=null;
      if(mesh){mesh.geometry.dispose();mesh.material.dispose();mesh=null;scene=null;camera=null;}
      return;
    }
    if(!u.field.value)u.field.value=makeNoise();
    if(!mesh){
      scene=new THREE.Scene();camera=new THREE.Camera();
      const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:u,vertexShader:vertex,fragmentShader:fragment,
        depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending});
      mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
      mesh.frustumCulled=false;scene.add(mesh);
    }
    const {width,height,steps}=levels[quality];
    u.steps.value=steps;
    for(let i=0;i<2;i++){
      const t=new THREE.WebGLRenderTarget(width,height,{depthBuffer:false,stencilBuffer:false,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping});
      targets.push(t);
    }
  }
  function update(dt,weather,ahead,light,dusk,clock,sun){
    if(lastClock===null||Math.abs(clock-lastClock)>5){
      u.flow.value.set(Math.cos(weather.direction)*clock*weather.wind,Math.sin(weather.direction)*clock*weather.wind);
    }else{
      const elapsed=Math.max(0,clock-lastClock);
      u.flow.value.x+=Math.cos(weather.direction)*weather.wind*elapsed;
      u.flow.value.y+=Math.sin(weather.direction)*weather.wind*elapsed;
    }
    lastClock=clock;
    // Build the front before snowfall using the same upcoming weather that
    // feeds the forecast. A clear windy spell does not become a snowstorm.
    const expected=Math.max(weather.snowfall,ahead.snowfall*.77);
    const wanted=THREE.MathUtils.clamp(.12+.84*expected+.10*weather.storm,0,1);
    cover=THREE.MathUtils.lerp(cover,wanted,1-Math.exp(-dt*.75));
    u.overcast.value=cover;
    u.daylight.value=light;u.warm.value=dusk;
    u.sunDir.value.set(-46,26,-36).normalize().lerp(sun,light).normalize();
  }
  function render(renderer,view,now){
    if(!quality)return;
    const interval=levels[quality].interval;
    output.cloudBlend.value=ready?Math.min(1,(now-renderedAt)/interval):1;
    if(now-renderedAt<interval)return;
    u.origin.value.copy(view.position);
    const next=ready?1-current:current;
    const oldTarget=renderer.getRenderTarget(), oldClear=renderer.autoClear;
    const oldViewport=renderer.getViewport(new THREE.Vector4()),oldScissor=renderer.getScissor(new THREE.Vector4());
    const oldScissorTest=renderer.getScissorTest();
    try{
      renderer.autoClear=true;
      renderer.setRenderTarget(targets[next]);
      renderer.render(scene,camera);
    }finally{
      renderer.setRenderTarget(oldTarget);
      renderer.setViewport(oldViewport);renderer.setScissor(oldScissor);renderer.setScissorTest(oldScissorTest);
      renderer.autoClear=oldClear;
    }
    output.cloudMapA.value=targets[ready?current:next].texture;
    output.cloudMapB.value=targets[next].texture;
    output.cloudBlend.value=ready?0:1;
    current=next;ready=true;renderedAt=now;output.cloudOn.value=1;
  }
  return {apply,update,render,reset,uniforms:output};
}
