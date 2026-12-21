import * as T from 'three';

// Shared time, cloud cover and illumination come from the world clock.
// One broad pulse every four game days, fading out under dense clouds.
export function polarActivity(seconds, daylight, clear, mode) {
  if (!mode) return 0;
  const phase = T.MathUtils.euclideanModulo(seconds - 977, 4*1440);
  const distance = Math.min(phase, 4*1440-phase);
  const strength = mode===2 ? 1 : 1-T.MathUtils.smoothstep(distance,58,162);
  return strength * (1-daylight) * clear*clear;
}

export const polarUniforms = `
#ifdef SUPER_WINTER
  uniform float polarSeconds;
  uniform float polarAurora;
  uniform float polarClouds;
  uniform float polarIce;
  uniform float polarHaze;
  uniform float polarDrift;
  uniform float polarDawn;
#endif
`;

export const polarSky = `
#ifdef SUPER_WINTER
  {
    // Optical path through a cold atmosphere. Approximate Rayleigh and
    // Henyey-Greenstein scattering in linear scene colour before ACES.
    float mu=clamp(dot(ray,winterSun),-1.,1.);
    float air=1./max(.09,elevation+.055);
    vec3 tr=exp(-vec3(.039,.084,.162)*air);
    float mie=.062/pow(max(.04,1.64-1.6*mu),1.5);
    float rayleigh=.75*(1.+mu*mu);
    float sunset=winterWarm*(1.-smoothstep(.06,.68,elevation));
    vec3 rose=mix(vec3(1.34,.34,.155),vec3(1.12,.36,.405),polarDawn);
    vec3 top=mix(vec3(.026,.12,.32),vec3(.063,.078,.235),winterWarm);
    vec3 scattering=mix(vec3(.29,.54,.87),vec3(.5,.31,.52),winterWarm);
    vec3 atmosphereColor=top*tr+scattering*(1.-tr)*rayleigh;
    float facing=pow(max(0.,mu),2.);
    atmosphereColor=mix(atmosphereColor,rose*(.43+.75*facing),sunset*exp(-elevation*2.7));
    vec3 lightColor=mix(vec3(1.,.945,.84),vec3(1.,.44,.115),winterWarm);
    atmosphereColor+=lightColor*mie*(.46+.38*winterWarm);
    vec3 nightBase=mix(vec3(.012,.036,.083),vec3(.001,.0035,.017),smoothstep(.01,.56,elevation));
    vec3 clearColor=mix(nightBase,atmosphereColor,winterDay);
    float alpha=0.;
    vec3 vapor=vec3(0.);
    if(polarClouds>.5 && elevation>.005) {
      // Front-to-back integration over five slices of a moving cloud layer.
      vec2 uv=cloudUV(cameraPosition.xz,ray);
      vec2 stepUV=ray.xz*.011/max(.105,elevation);
      float n=texture2D(winterField,uv*vec2(4.,16.)-winterWind*.87).r;
      float thin=smoothstep(.43,.64,n)*smoothstep(.04,.31,elevation);
      clearColor=mix(clearColor,mix(vec3(.025,.038,.074),mix(vec3(.88,.96,1.),rose,winterWarm),winterDay),thin*.19);
      for(int i=0;i<5;i++){
        float f=float(i)*.25;
        vec2 uvw=uv+stepUV*(f-.5)*3.;
        float density=cloudLayer(uvw)+.105*(n-.5)+.055*weather-.17*abs(f-.5);
        float a=smoothstep(.455,.67,density)*.52*smoothstep(.012,.12,elevation);
        float toward=cloudLayer(uvw+.027*winterSun.xz);
        float scatter=clamp(.53+(density-toward)*3.1+f*.42,0.,1.);
        vec3 shadow=mix(vec3(.155,.24,.41),vec3(.13,.085,.20),winterWarm);
        vec3 silver=mix(vec3(1.07,1.15,1.26),mix(rose,vec3(1.55,.88,.48),facing),winterWarm);
        vec3 hue=mix(shadow,silver,scatter*scatter);
        hue+=lightColor*(.09+mie*.76)*scatter;
        hue=mix(vec3(.011,.022,.059)*(.56+scatter),hue,winterDay);
        vapor+=(1.-alpha)*a*hue;
        alpha+=(1.-alpha)*a;
      }
    }
    coverage=alpha;
    float r=length(ray-winterSun);
    float disk=1.-smoothstep(.006,.009+fwidth(r)*.65,r);
    float sunThrough=pow(1.-alpha,1.72)*glowStrength;
    sky=clearColor*(1.-alpha)+vapor;
    sky+=sunThrough*lightColor*(18.*disk+3.1*exp(-r*39.)+.36*exp(-r*6.));
    sky+=sunThrough*vec3(1.,.71,.56)*.055*exp(-abs(r-.384)*97.);
    sky+=vec3(.15,.16,.22)*polarHaze*exp(-elevation*12.)*winterDay*(1.-winterWarm);
  }
#endif
`;

export const polarNight = `
#ifdef SUPER_WINTER
  if(polarAurora>.001 && ray.z>.0 && elevation>.02) {
    float longitude=atan(ray.x,ray.z);
    float t=polarSeconds*.036;
    vec3 ribbons=vec3(0.);
    for(int i=0;i<3;i++){
      float k=float(i);
      float u=longitude*(1.8+k*.24)+.36*k+t*.08;
      float arc=.16+.117*k+.072*sin(3.1*u+t*.51)+.038*sin(6.7*u-t*.81)+.013*sin(18.*u+t);
      float h=elevation-arc;
      float edge=smoothstep(-.028,.018,h)*exp(-max(0.,h)*(8.4+1.6*k));
      float warp=u-.24*h+.017*sin(17.*u+t*.5);
      float strands=texture2D(winterField,vec2(warp*2.4,t*.08+k*.5)).r;
      strands*=.84+.32*texture2D(winterField,vec2(warp*10.1,.051*t+h*.06)).g;
      float band=.52+.48*sin(u*3.2-.81*t+k);
      vec3 hue=mix(vec3(.017,.52,.275),vec3(.029,.31,.55),.5+.5*sin(u*1.78+t*.5));
      hue=mix(hue,vec3(.32,.058,.5),smoothstep(.045,.255,h));
      ribbons+=hue*edge*(.25+strands*strands*2.1)*(.21+band*.79)/(1.+k*.72);
    }
    sky+=ribbons*polarAurora*smoothstep(.06,.77,ray.z)*(1.-coverage);
  }
  float streakTime=mod(polarSeconds,113.);
  if(streakTime<1.6){
    vec2 a=vec2(ray.x-.35*(streakTime-.8),ray.y+.165*streakTime-.55);
    float meteor=exp(-abs(a.y+.47*a.x)*740.)*smoothstep(-.23,0.,a.x)*(1.-smoothstep(.0,.004,a.x));
    sky+=vec3(.46,.69,1.)*meteor*night*clearSky*sin(streakTime*1.9635)*max(0.,ray.z);
  }
#else
  sky += mix(vec3(.012,.098,.069),vec3(.039,.026,.097),smoothstep(.0,.17,h))
    * veil * (.28 + shafts * .72) * north * clearSky * night;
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
export const polarMirror = `
#ifdef SUPER_WINTER
  uniform sampler2D lakeMirror;
  uniform mat4 mirrorClip;
  uniform float mirrorReady;
#endif
`;
export const polarLight = `
#ifdef SUPER_WINTER
  {
    float viewCos=clamp(lakeView.y,.0,1.);
    float fresnel=.022+.978*pow(1.-viewCos,5.);
    float clearPatch=clamp(glaze*1.29,0.,1.);
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    vec4 projected=mirrorClip*vec4(lakeWorld.x,0.,lakeWorld.y,1.);
    vec2 uv=projected.xy/max(.001,projected.w)*.5+.5;
    float edgeFade=smoothstep(.0,.048,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    float spread=.003+.011*roughnessFactor;
    vec2 bend=n.xz*vec2(.026,.048);
    vec3 reflectedColor=texture2D(lakeMirror,uv+bend).rgb*.5;
    reflectedColor+=.25*(texture2D(lakeMirror,uv+bend+vec2(.0,spread)).rgb+
                       texture2D(lakeMirror,uv+bend-vec2(.0,spread)).rgb);
    float reflectivity=clearPatch*(.13+.70*fresnel)*mirrorReady*edgeFade;
    outgoingLight=mix(outgoingLight,min(reflectedColor,vec3(3.5)),reflectivity);
    vec3 sunTint=mix(vec3(1.,.92,.74),vec3(1.,.38,.088),winterWarm);
    vec3 flatRay=reflect(-lakeView,vec3(0.,1.,0.));
    float pathWidth=dot(normalize(flatRay.xz+1e-6),normalize(winterSun.xz));
    float road=pow(clamp(pathWidth,0.,1.),130.)*exp(-abs(flatRay.y-winterSun.y)*6.5);
    outgoingLight+=sunTint*road*clearPatch*winterDay*winterClear*(.12+1.08*winterWarm)*polarIce;
    outgoingLight+=polarAurora*vec3(.009,.058,.054)*clearPatch*max(0.,flatRay.z)*(.25+.75*grazing);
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
  lit+=vec3(.001,.009,.011)*snow*polarAurora;
  if(polarDrift>.001) {
    vec2 air=world*vec2(.04,.32)-winterWind*vec2(28.,49.);
    float drift=smoothstep(.56,.85,texture2D(winterField,air).r);
    lit+=vec3(.22,.27,.34)*drift*polarDrift*(.11+.89*winterDay)*(1.-abs(viewDir.y));
  }
#endif
`;

// Reflect the camera in the horizontal lake, keeping the previous view-projection
// until the next capture so a slow reflection refresh never slides with the view.
export function createCinematicWinter(scene, sky, lake, daylight, ambient, glazing) {
  const mirror=new T.PerspectiveCamera();
  const at=new T.Vector3(), skyCenter=new T.Vector3(), size=new T.Vector2();
  const iceSky=new T.Color(0x9ac4ff), twilight=new T.Color(0xf3948b);
  const gold=new T.Color(0xff984d), violet=new T.Color(0x535da4);
  const uniforms={
    polarSeconds:{value:0},polarAurora:{value:0},polarIce:{value:0},
    polarClouds:{value:1},polarHaze:{value:1},polarDrift:{value:0},polarDawn:{value:0},
    mirrorReady:{value:0},mirrorClip:{value:new T.Matrix4()},lakeMirror:{value:null},
  };
  Object.assign(sky.material.uniforms,uniforms);
  const waterFX=createWaterSurface(uniforms);
  let target,enabled=false,options={},width=0,next=0;
  const post={enabled:false,bloom:1,sharp:0,shafts:1,haze:0,aurora:0};
  function apply(settings,materials) {
    options=settings;
    const active=!!(settings.cinematic && settings.extreme);
    if(active!==enabled) {
      enabled=active;
      waterFX.enable(enabled);
      if(!enabled) {
        glazing.emissiveIntensity=0;
        post.aurora=0;
      }
      for(const m of [sky.material,...materials]) {
        if(enabled) m.defines.SUPER_WINTER=1;
        else delete m.defines.SUPER_WINTER;
        m.needsUpdate=true;
      }
    }
    const w=enabled && settings.reflections ? settings.planar : 0;
    if(w!==width) {
      width=w;
      target?.dispose();target=null;next=0;
      uniforms.mirrorReady.value=0;
      uniforms.lakeMirror.value=null;
    }
    uniforms.polarClouds.value=settings.clouds;
    uniforms.polarIce.value=settings.ice/100;
    uniforms.polarHaze.value=settings.haze/100;
    Object.assign(post,{enabled,sharp:settings.sharp/100,bloom:settings.bloom/100,
      shafts:settings.shafts/100,haze:settings.haze/100});
  }
  function update(time,seconds,light,weather,sun) {
    if(!enabled)return;
    const clear=1-weather.cloud, warm=sun.warm*clear;
    const dawn=time<840;
    const strength=polarActivity(seconds,light,clear,options.aurora);
    uniforms.polarAurora.value=post.aurora=strength;
    uniforms.polarDawn.value=dawn?1:0;
    uniforms.polarSeconds.value=seconds;
    uniforms.polarDrift.value=T.MathUtils.smoothstep(weather.gustWind,5,21)*(.25+.75*weather.snowfall);
    ambient.groundColor.lerp(iceSky,.23*light).lerp(violet,warm*.55*light);
    const darkness=1-light;
    ambient.intensity+=.19*darkness;
    daylight.intensity+=.115*darkness*clear;
    glazing.emissiveIntensity=1.38*darkness+.32*warm;
    ambient.color.g+=.14*strength;
    ambient.color.b+=.045*strength;
    daylight.color.lerp(gold,warm*light*.49);
    scene.fog.color.lerp(dawn?iceSky:twilight,light*warm*.58);
    scene.fog.density*=1+.33*options.haze/100*warm*light;
    scene.environmentIntensity*=.95+.12*light;
  }
  function capture(renderer,camera,now) {
    if(!width)return;
    if(camera.position.y<.035) {
      uniforms.mirrorReady.value=0;
      next=0;
      return;
    }
    if(now<next)return;
    next=now+(width>=1024?32:width>=640?48:85);
    renderer.getDrawingBufferSize(size);
    const w=Math.min(width,size.x),h=Math.max(1,Math.round(w/camera.aspect));
    if(!w)return;
    if(!target) {
      target=new T.WebGLRenderTarget(w,h,{
        type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
      });
      target.texture.name='Lake reflection';
    }
    target.setSize(w,h);
    mirror.position.copy(camera.position);mirror.position.y*=-1;
    camera.getWorldDirection(at);at.y*=-1;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(at.add(mirror.position));
    // Overscan preserves reflections when the view changes between captures.
    mirror.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov*.5))*1.16));mirror.aspect=camera.aspect;mirror.near=camera.near;
    mirror.far=camera.far;mirror.zoom=camera.zoom;
    mirror.updateProjectionMatrix();mirror.updateMatrixWorld(true);
    uniforms.mirrorClip.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const prev=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
    const visible=camera.visible,lakeVisible=lake.visible;
    skyCenter.copy(sky.position);
    try {
      // The lake cannot sample its own render target. Exclude first-person
      // attachments as well, but keep remote players, headlights and trees.
      lake.visible=camera.visible=false;
      sky.position.copy(mirror.position);
      renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(scene,mirror);
      uniforms.lakeMirror.value=target.texture;
      uniforms.mirrorReady.value=1;
    } finally {
      renderer.setRenderTarget(prev);
      renderer.shadowMap.autoUpdate=shadows;
      camera.visible=visible;lake.visible=lakeVisible;
      sky.position.copy(skyCenter);
    }
  }
  scene.addEventListener('dispose',()=>target?.dispose());
  return {apply,update,uniforms,capture,post,waterFX};
}

// Hole clones share one material. The line's world-space impact restricts
// waves to the occupied hole without per-hole materials or simulation writes.
function createWaterSurface(uniforms) {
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
      Object.assign(shader.uniforms,{polarSeconds:uniforms.polarSeconds,impact});
      shader.vertexShader='varying vec4 pool;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        pool=vec4(position.xy,(modelMatrix*vec4(position,1.)).xz);
      `);
      shader.fragmentShader='varying vec4 pool; uniform vec3 impact; uniform float polarSeconds;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          #ifdef SUPER_WINTER
            vec2 delta=pool.zw-impact.xy;
            float radius=length(pool.xy);
            float d=length(delta);
            float wake=impact.z*(1.-smoothstep(.02,.38,d));
            float t=polarSeconds;
            vec2 chop=vec2(sin(dot(pool.xy,vec2(67.,41.))-t*2.1),
                           sin(dot(pool.xy,vec2(-29.,78.))+t*1.6));
            float crest=d*86.-t*6.4+.49*chop.x+.25*chop.y;
            float rings=(sin(crest)+.24*sin(2.2*crest))*wake*.085;
            vec2 slope=rings*delta/max(d,.001)+chop*.013;
            normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
          #endif
        `).replace('#include <opaque_fragment>',`
          #ifdef SUPER_WINTER
            float edge=smoothstep(.127,.252,radius+.009*chop.x);
            float glint=smoothstep(.028,.081,dot(slope,vec2(.81,.59)));
            float skyLight=clamp(outgoingLight.g*22.,.065,1.);
            outgoingLight*=mix(vec3(.69,.8,.86),vec3(.78,1.58,1.48),edge);
            outgoingLight+=vec3(.16,.27,.39)*skyLight*(glint+.16*edge+.08*chop.y+.08);
          #endif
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
