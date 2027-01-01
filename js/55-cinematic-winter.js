import * as T from 'three';

export const polarUniforms = `
#ifdef SUPER_WINTER
  uniform float polarSeconds;
  uniform float polarIce;
  uniform float polarHaze;
  uniform float polarDrift;
#endif
`;

export const polarNight = `
#ifdef SUPER_WINTER
  float streakTime=mod(polarSeconds,113.);
  if(streakTime<1.6){
    vec2 a=vec2(ray.x-.35*(streakTime-.8),ray.y+.165*streakTime-.55);
    float meteor=exp(-abs(a.y+.47*a.x)*740.)*smoothstep(-.23,0.,a.x)*(1.-smoothstep(.0,.004,a.x));
    sky+=vec3(.46,.69,1.)*meteor*night*clearSky*sin(streakTime*1.9635)*max(0.,ray.z);
  }
#endif
`;

export const polarDepth = `
#ifdef SUPER_WINTER
  if(polarIce>.0){
    // Separate crystal planes. Refraction offsets the deep layer more than the surface.
    vec2 uv=lakeWorld*.011;
    vec2 turbulence=vec2(texture2D(winterField,uv).r,texture2D(winterField,uv.yx+.34).r)-.5;
    float iceBody=smoothstep(.28,.69,pockets+.32*turbulence.x);
    vec2 detailUV=mat2(.84,-.54,.54,.84)*lakeWorld*.086+turbulence*.14;
    float wisps=texture2D(winterField,detailUV*vec2(.5,2.4)+under*.022).r;
    float vein=texture2D(winterFractures,detailUV+under*.027).r;
    vec3 deep=mix(vec3(.018,.074,.129),vec3(.098,.316,.39),iceBody);
    deep+=vec3(.11,.2,.26)*smoothstep(.44,.8,wisps);
    deep+=vec3(.32,.54,.62)*(seam+.5*below+vein*.6);
    blueIce=mix(blueIce,deep,.68*polarIce);
    float windswept=texture2D(winterField,uv*vec2(2.4,8.2)+turbulence*.17).r;
    powder=mix(powder,smoothstep(.26,1.09,powder+.64*(windswept-.43)+.13*(wisps-.5)),polarIce);
    glaze=mix(glaze,(1.-powder)*(.94-.43*iceBody),polarIce);
  }
#endif
`;
export const polarSnow = `
#ifdef SUPER_WINTER
  float ridge=texture2D(winterField,world*vec2(.054,.192)).r;
  float silver=pow(clamp(dot(-viewDir,winterSun),.0,1.),5.);
  vec3 scatter=mix(vec3(.06,.115,.18),vec3(.32,.119,.052),winterWarm);
  lit+=snow*sun*scatter*(silver+.075)*(.42+ridge);
  lit*=mix(vec3(1.),vec3(.80,.89,1.04),snow*shade*sun*.62);
  if(polarDrift>.001) {
    vec2 air=world*vec2(.04,.32)-winterWind*vec2(28.,49.);
    float drift=smoothstep(.56,.85,texture2D(winterField,air).r);
    lit+=vec3(.22,.27,.34)*drift*polarDrift*(.11+.89*winterDay)*mix(.25,1.,winterDay)*(1.-abs(viewDir.y));
  }
#endif
`;

export function createCinematicWinter(scene, sky, daylight, ambient) {
  const uniforms={
    polarSeconds:{value:0},polarIce:{value:0},
    polarHaze:{value:1},polarDrift:{value:0},
  };
  Object.assign(sky.material.uniforms,uniforms);
  const poolDay={value:1},boreSun={value:new T.Vector4(0,1,0,0)},boreTint={value:new T.Vector3()};
  const waterFX=createWaterSurface(uniforms,poolDay,boreSun,boreTint);
  let enabled=false,options={};
  const post={enabled:false,bloom:1,sharp:0,shafts:1,haze:0};
  function apply(settings,materials) {
    options=settings;
    const active=!!(settings.cinematic && settings.extreme);
    if(active!==enabled) {
      enabled=active;
      waterFX.enable(enabled);

      for(const m of [sky.material,...materials]) {
        if(enabled) m.defines.SUPER_WINTER=1;
        else delete m.defines.SUPER_WINTER;
        m.needsUpdate=true;
      }
    }
    uniforms.polarIce.value=settings.ice/100;
    uniforms.polarHaze.value=settings.haze/100;
    Object.assign(post,{enabled,sharp:settings.sharp/100,bloom:settings.bloom/100,
      shafts:settings.shafts/100,haze:settings.haze/100});
  }
  function update(time,seconds,light,weather,sun) {
    uniforms.polarSeconds.value=seconds;
    poolDay.value=light;
    boreSun.value.set(sun.sun.x,sun.sun.y,sun.sun.z,sun.clear);
    boreTint.value.set(1,.95-.47*sun.warm,.89-.67*sun.warm);
    if(!enabled)return;
    const warm=sun.warm*(1-weather.cloud);
    uniforms.polarDrift.value=T.MathUtils.smoothstep(weather.gustWind,5,21)*(.25+.75*weather.snowfall);
    scene.fog.density*=1+.33*options.haze/100*warm*light;
    scene.environmentIntensity*=.95+.12*light;
  }
  return {apply,update,uniforms,post,waterFX};
}

// Hole clones share one material. The line's world-space impact restricts
// waves to the occupied hole without per-hole materials or simulation writes.
function createWaterSurface(uniforms,poolDay,boreSun,boreTint) {
  const impact={value:new T.Vector3()};
  const surfaces=[];
  let active=false;
  function enable(value) {
    active=value;
    for(const material of surfaces) {
      if(active) material.defines.SUPER_WINTER=1;
      else delete material.defines.SUPER_WINTER;
      material.needsUpdate=true;
    }
  }
  function bind(template) {
    const water=template.getObjectByName('holeWater').material;
    const edge=template.children[1].material;
    surfaces.push(water,edge);
    enable(active);
    edge.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        #ifdef SUPER_WINTER
          roughnessFactor=.21;
        #endif
      `);
    };
    water.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{polarSeconds:uniforms.polarSeconds,impact,poolDay,boreSun,boreTint});
      shader.vertexShader='varying vec4 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        pool=vec4(position.xy,(modelMatrix*vec4(position,1.)).xz);
      `);
      shader.fragmentShader='varying vec4 pool; uniform vec3 impact; uniform float polarSeconds, poolDay; uniform vec4 boreSun; uniform vec3 boreTint;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec2 delta=pool.zw-impact.xy;
          float d=length(delta);
          float wake=impact.z*(1.-smoothstep(.015,.24,d));
          float t=polarSeconds;
          vec2 p=pool.xy/.128;
          vec2 chop=vec2(sin(dot(p,vec2(4.,9.))-t*1.7),
                         sin(dot(p,vec2(-7.,13.))+t*1.2));
          float crest=d*141.-t*7.6+.55*chop.x+.25*chop.y;
          float rings=(sin(crest)+.24*sin(2.2*crest))*wake;
          vec2 slope=rings*delta/max(d,.001)+chop*.13;
          #ifdef SUPER_WINTER
            normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*.085);
          #endif
        `).replace('#include <opaque_fragment>',`
          // Refracted ice wall, broken skylight and a thin wet lip inside the bore.
          float radius=length(p);
          vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec2 wallUV=p+vec2(eye.x,-eye.z)*.25+.044*slope;
          float edge=smoothstep(.63,1.04,length(wallUV)+.017*chop.x);
          float flute=sin(83.*p.x+11.*chop.x)*sin(56.*p.y+chop.y);
          float wetRim=smoothstep(.855,.98,radius+.018*chop.y);
          float skyBand=p.y+.16*p.x+.17*slope.y+.06*chop.x;
          float sheen=smoothstep(-.18,.94,skyBand);
          float glint=smoothstep(.22,.76,dot(slope,vec2(.57,.82))+.12*chop.x);
          float fleck=sin(54.*skyBand+3.*chop.y+1.5*t);
          float daylight=.028+.972*poolDay;
          vec3 rippled=normalize(vec3(.084*slope.x,1.,.084*slope.y));
          vec3 reflected=reflect(-eye,rippled);
          float angle=clamp(dot(reflected,boreSun.xyz),0.,1.);
          float frost=pow(max(0.,dot(normalize(vec3(p.x,.3,-p.y)),boreSun.xyz)),4.);
          vec3 sunPatch=boreTint*boreSun.w*(1.9*pow(angle,360.)+.18*frost*wetRim);
          outgoingLight+=sunPatch;
          outgoingLight*=vec3(.68,.86,.88);
          outgoingLight+=daylight*(
             vec3(.048,.157,.193)*edge*(.87+.13*flute)
            +vec3(.13,.24,.27)*wetRim
            +vec3(.09,.142,.185)*sheen*(.67+.16*fleck+.17*chop.x)
            +vec3(.20,.33,.41)*glint*(.68+.32*fleck));
          #include <opaque_fragment>
        `);
    };
  }
  return {bind,enable,clear(){impact.value.z=0;},
    disturb(point,power){impact.value.set(point.x,point.z,power);}};
}

// A separate render camera keeps smoothing and height changes out of aiming,
// line physics and network poses. No extra scene or second game loop.
export function createFilmCamera() {
  const view = new T.PerspectiveCamera();
  const target = new T.Vector3();
  let previousMode=0, previousTime=0;
  return function filmCamera({camera, world, transport, helicopter}, mode, now) {
    if (!mode) {
      previousMode=0;
      return camera;
    }
    const low=mode===2 && !transport.mode() && !helicopter.active;
    target.copy(camera.position);
    if (low) target.y=world.surfaceHeight(target.x,target.z)+.24;
    const delta=now-previousTime;
    const cut=mode!==previousMode || delta>350 || target.distanceToSquared(view.position)>16;
    const blend=cut ? 1 : 1-Math.exp(-.008*delta);
    previousTime=now;
    previousMode=mode;
    view.position.lerp(target,blend);
    if (low) view.position.y=Math.max(view.position.y,world.surfaceHeight(view.position.x,view.position.z)+.16);
    view.quaternion.slerp(camera.quaternion,blend);
    view.aspect=camera.aspect;
    view.near=camera.near;
    view.far=camera.far;
    view.fov=camera.fov;
    view.zoom=camera.zoom;
    view.updateProjectionMatrix();
    return view;
  };
}
