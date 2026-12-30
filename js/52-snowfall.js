import * as THREE from 'three';

// Three independent world-space volumes with progressively wider coverage.
// Draw ranges shrink during light snow; all positions/animation stay on GPU.
const layers = [
  { radius: 7.5, height: 7, lower: 2.7, max: 3200, sizes: [.015,.057], counts: [0,750,1700,3200], near: 0, far: 7.5 },
  { radius: 24, height: 15, lower: 4, max: 43000, sizes: [.016,.055], counts: [7900,16000,29000,43000], near: 3, far: 24 },
  { radius: 72, height: 46, lower: 14, max: 59600, sizes: [.022,.066], counts: [0,11500,30000,59600], near: 17, far: 72 },
];
export const SNOW_QUALITY = ['Низкий','Средний','Высокий','Экстрим'];

// Continuous drift over a periodic lattice, with exact wrap lengths for each
// particle. Uniform changes never regenerate buffers or attach flakes to the view.
function randomSource(seed) {
  return () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
}
export function snowDrawCount(layer, quality, snowfall, amount=100) {
  const level = Math.max(0,Math.min(3,Math.round(quality)||0));
  const density = Math.max(0,Math.min(1,snowfall)) ** .94;
  return Math.ceil(layers[layer].counts[level]*density*Math.max(0,Math.min(100,amount))/100);
}

const vertexShader = `
  #include <fog_pars_vertex>
  attribute vec4 variation;
  uniform vec3 cameraOrigin;
  uniform vec2 windTravel;
  uniform vec2 wind;
  uniform float fallTime;
  uniform float weatherTime;
  uniform float pixelScale;
  uniform float radius;
  uniform float height;
  uniform float lower;
  uniform vec2 sizes;
  uniform vec2 rangeFade;
  uniform float quality;
  uniform float light;
  uniform float countFade;
  uniform vec4 cafeShelterXZ;
  uniform vec2 cafeShelterY;
  uniform vec4 lampPosition[3];
  uniform vec4 lampDirection[3];
  uniform vec3 lampPower[3];
  varying vec2 streakAxis;
  varying float stretch;
  varying float strength;
  varying float softness;
  varying float grain;
  varying vec3 flakeLight;

  void main() {
    float phase = variation.z * 6.2831853;
    float speed = length(wind);
    float turbulent = smoothstep(1.0,18.0,speed);
    float flutterClock = weatherTime * (1.1 + variation.y*1.8) + phase;
    // Flutter + coherent swirls: no synchronised straight paths or camera-locked rain.
    vec2 wobble = vec2(sin(flutterClock),cos(flutterClock*.83+phase));
    vec2 travel = windTravel + wobble*(.13+.38*turbulent)
        + vec2(sin(weatherTime*.34+phase*2.),cos(weatherTime*.41+phase))*.57*turbulent;
    vec2 ground = cameraOrigin.xz + mod(position.xz * (2.*radius) + travel - cameraOrigin.xz + radius, 2.*radius) - radius;
    float bottom = cameraOrigin.y-lower;
    float fallSpeed = .47+1.05*variation.y;
    float altitude = bottom + mod(position.y*height-bottom-fallTime*fallSpeed + .12*sin(flutterClock)*turbulent,height);
    vec3 world = vec3(ground.x,altitude,ground.y);
    // Do not generate snow inside the physical cafe. Outdoor flakes are
    // still visible through its glass and open doorway.
    if(altitude>=cafeShelterY.x&&altitude<=cafeShelterY.y&&
       all(greaterThan(world.xz,cafeShelterXZ.xy))&&all(lessThan(world.xz,cafeShelterXZ.zw))){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    vec4 mvPosition = modelViewMatrix * vec4(world,1.);
    float depth = -mvPosition.z;
    // A conservative sprite margin also preserves points touching the viewport.
    vec4 clipPosition = projectionMatrix * mvPosition;
    vec2 margin = (36./max(pixelScale,1.)) * vec2(abs(projectionMatrix[0][0]/projectionMatrix[1][1]),1.) * max(clipPosition.w,0.);
    if(depth<=.1 || abs(clipPosition.x)>clipPosition.w+margin.x || abs(clipPosition.y)>clipPosition.w+margin.y ||
       clipPosition.z < -clipPosition.w || clipPosition.z > clipPosition.w){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    vec3 relative = world-cameraOrigin;
    float dist = length(relative);
    float edge = max(abs(relative.x),abs(relative.z));
    float border = 1.-smoothstep(radius*.76,radius,edge);
    float vertical = smoothstep(0.,min(1.8,height*.18),altitude-bottom)
      *(1.-smoothstep(height*.83,height,altitude-bottom));
    float inner = rangeFade.x<.1 ? 1. : smoothstep(rangeFade.x*.65,rangeFade.x,edge);
    float nearFade = smoothstep(.20,.75,dist);
    if(border*vertical*inner*nearFade<=0.){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    float bank = sin(world.x*.19+world.z*.15-weatherTime*.49+sin(world.y*.27));
    float stream = sin(world.x*.44-world.z*.28+weatherTime*.83+world.y*.31);
    float field = mix(.91+.09*bank,.76+.24*bank+.12*stream,turbulent);
    // Instantaneous projected motion sets the direction of the flake's streak.
    vec2 turbulence = vec2(cos(flutterClock),-sin(flutterClock*.83+phase))*(.21+1.1*turbulent);
    vec3 velocity = vec3(wind.x+turbulence.x,-fallSpeed*(1.+.13*turbulent),wind.y+turbulence.y);
    vec3 v = (viewMatrix*vec4(velocity,0.)).xyz;
    vec2 screenVelocity = v.xy + mvPosition.xy*v.z/max(depth,.25);
    streakAxis = normalize(screenVelocity+vec2(.0001,-.0001));
    float detailScale = mix(1.,1.43,quality/3.);
    // Clusters of calm flakes read as soft, irregular aggregates. Wind
    // separates those clusters into smaller, faster travelling crystals.
    float diameter = mix(sizes.x,sizes.y,variation.x*variation.x)*detailScale*mix(1.,.79,turbulent);
    // A very small exposure for drifting flakes, longer streaks in a blizzard.
    float motion = length(screenVelocity)*mix(.004,.016,turbulent)*( .58+.64*variation.z );
    float lengthWorld = diameter+motion;
    stretch = clamp(lengthWorld/diameter,1.,7.);
    float focal = pixelScale*projectionMatrix[1][1];
    float physicalSize = focal*lengthWorld/max(depth,.35);
    float minPixels = mix(1.05,1.65,quality/3.);
    float pointSize = clamp(physicalSize,minPixels,36.);
    softness = mix(.10,.53,1.-smoothstep(.45,3.,dist));
    grain = variation.z;
    strength = border*vertical*inner*nearFade*field*(.44+.56*variation.y);
    strength *= smoothstep(.15,.55,depth) * min(1.,pow(physicalSize/minPixels,mix(1.35,.93,quality/3.)));
    strength *= 1.-smoothstep(countFade*.90,countFade,variation.w);
    strength *= mix(1.,.83,turbulent*variation.z);
    strength = min(1.,strength*mix(1.,1.18,quality/3.));
    if(strength<.006){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    flakeLight = vec3(.85,.92,1.)*(.038+1.23*light);
    // Unlit flakes should not glow at night; actual spotlights still light
    // individual particles inside the beam.
    flakeLight = mix(flakeLight,vec3(.014,.015,.017),(1.-light)*(1.-light));
    // Only the nearest real spotlights contribute: flakes light up in the
    // headlamp/vehicle beam, not everywhere in front of the camera.
    if(depth>0. && dist<44.) {
      for(int i=0;i<3;i++){
        float reach = lampPosition[i].w;
        if(reach<=0.) continue;
        vec3 delta = world-lampPosition[i].xyz;
        float d = length(delta);
        if(reach>0. && d<reach){
          float cone = dot(delta/max(d,.01),lampDirection[i].xyz);
          float beam = smoothstep(lampDirection[i].w,min(1.,lampDirection[i].w+.12),cone);
          float atten = (1.-smoothstep(reach*.70,reach,d))/(1.+d*d*.40);
          flakeLight += lampPower[i]*beam*atten;
        }
      }
    }
    gl_PointSize = pointSize;
    gl_Position = clipPosition;
    #include <fog_vertex>
  }
`;
const fragmentShader = `
  #include <fog_pars_fragment>
  varying vec2 streakAxis;
  varying float stretch;
  varying float strength;
  varying float softness;
  varying float grain;
  varying vec3 flakeLight;
  void main(){
    vec2 p = vec2(gl_PointCoord.x,1.-gl_PointCoord.y)-.5;
    vec2 q = vec2(dot(p,streakAxis),dot(p,vec2(-streakAxis.y,streakAxis.x)));
    q.y *= stretch;
    float r=length(q);
    if(r>.436 && (abs(q.x)>=.48 || abs(q.y)>=.20)) discard;
    // Soft irregular ice crystal silhouette, with a tapered streak rather
    // than a rectangular rain line. Very near flakes are optically defocused.
    float contour = .40+.035*sin(atan(q.y,q.x+.00001)*5.+grain*14.);
    float body = 1.-smoothstep(contour*(.72-softness*.65),contour,r);
    float tail = (1.-smoothstep(.12,.48,abs(q.x)))*(1.-smoothstep(.025,.20,abs(q.y)));
    float alpha = strength*mix(body,max(body,tail*.48),smoothstep(1.2,4.0,stretch));
    if(alpha<.012) discard;
    gl_FragColor=vec4(flakeLight,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createSnowfall(scene,shelter=null) {
  const common = {
    cameraOrigin: {value:new THREE.Vector3()}, windTravel:{value:new THREE.Vector2()},
    wind:{value:new THREE.Vector2()}, fallTime:{value:0}, weatherTime:{value:0},
    pixelScale:{value:540}, quality:{value:0}, light:{value:1},
    cafeShelterXZ:{value:shelter?new THREE.Vector4(shelter.minX,shelter.minZ,shelter.maxX,shelter.maxZ):new THREE.Vector4()},
    cafeShelterY:{value:shelter?new THREE.Vector2(shelter.minY,shelter.maxY):new THREE.Vector2(1,0)},
    lampPosition:{value:Array.from({length:3},()=>new THREE.Vector4())},
    lampDirection:{value:Array.from({length:3},()=>new THREE.Vector4())},
    lampPower:{value:Array.from({length:3},()=>new THREE.Vector3())},
  };
  const volumes = layers.map((layer,i)=>{
    const random=randomSource(10263+1949*i);
    const position=new Float32Array(layer.max*3), variation=new Float32Array(layer.max*4);
    for(let n=0;n<layer.max;n++){
      position.set([random(),random(),random()],n*3);
      variation.set([random(),random(),random(),n/layer.max],n*4);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
    geometry.setAttribute('variation',new THREE.BufferAttribute(variation,4));
    geometry.setDrawRange(0,0);
    const uniforms={
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...common,
      radius:{value:layer.radius}, height:{value:layer.height}, lower:{value:layer.lower},
      sizes:{value:new THREE.Vector2(...layer.sizes)}, rangeFade:{value:new THREE.Vector2(layer.near,layer.far)},
      countFade:{value:0},
    };
    const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,depthTest:true,fog:true,toneMapped:true});
    const mesh=new THREE.Points(geometry,material);
    mesh.name='snow-volume-'+i;
    mesh.frustumCulled=false;
    // Composite distant flakes first, then middle and close. Opaque depth still occludes them.
    mesh.renderOrder=20-i;
    mesh.visible=false;
    scene.add(mesh);
    return { mesh, geometry, uniforms, layer };
  });
  let quality=0, amount=100, visualSnow=0, visualWind=0, initialized=false;
  let farFlakes=true,litSnow=true;
  let flakeBudget=1,visualBudget=1;
  let scanAt=-Infinity, candidates=[];
  // Pick up a warming headlight without waiting for the next periodic scan.
  scene.addEventListener('headlight-on',()=>{scanAt=-Infinity;});
  const position=new THREE.Vector3(), target=new THREE.Vector3();
  function sampleLights(time,camera){
    // Scan sparingly; positions/aim of selected lamps refresh every frame.
    if(time<scanAt || time-scanAt>.65){
      scanAt=time;
      const lights=[];
      scene.traverseVisible(node=>{
        if(!node.isSpotLight || !node.intensity || !node.distance) return;
        node.getWorldPosition(position);
        const d=position.distanceToSquared(camera.position);
        if(d<48*48)lights.push({node,d});
      });
      lights.sort((a,b)=>a.d-b.d);
      candidates=lights.slice(0,3).map(entry=>entry.node);
    }
    for(let i=0;i<3;i++){
      const lamp=candidates[i];
      if(!lamp?.visible || lamp.intensity<=0){common.lampPosition.value[i].w=0;continue;}
      lamp.getWorldPosition(position);lamp.target.getWorldPosition(target);
      common.lampPosition.value[i].set(position.x,position.y,position.z,Math.min(42,lamp.distance));
      target.sub(position).normalize();
      common.lampDirection.value[i].set(target.x,target.y,target.z,Math.cos(lamp.angle));
      // The usual flake clamp saturates far below even the Buran's idle power.
      const flux=lamp.userData.buranFlux;
      const power=flux===undefined?Math.min(1.7,lamp.intensity*.095):1.7*flux;
      common.lampPower.value[i].set(lamp.color.r*power,lamp.color.g*power,lamp.color.b*power);
    }
  }
  return {
    reset(){
      common.windTravel.value.set(0,0);common.fallTime.value=0;
      common.weatherTime.value=0;initialized=false;scanAt=-Infinity;candidates=[];
    },
    setSnowAmount(percent,level=0,options={}){
      farFlakes=options.distantFlakes!==0;
      flakeBudget=options.flakeBudget??1;
      litSnow=options.litSnow!==0;
      if(!litSnow){
        candidates=[];scanAt=-Infinity;
        for(const lamp of common.lampPosition.value)lamp.w=0;
      }
      amount=THREE.MathUtils.clamp(Number.isFinite(percent)?percent:100,0,100);
      quality=THREE.MathUtils.clamp(Math.round(level)||0,0,3);
      common.quality.value=quality;
      const mid=volumes[1].uniforms;
      mid.radius.value=quality===0?22:layers[1].radius;
      mid.height.value=quality===0?10:layers[1].height;
      mid.lower.value=quality===0?1.9:layers[1].lower;
      mid.sizes.value.set(...(quality===0?[.018,.073]:layers[1].sizes));
      mid.rangeFade.value.x=quality===0?0:layers[1].near;
    },
    setViewportHeight(height){common.pixelScale.value=Math.max(1,height)*.5;},
    updateSnow(dt,camera,weather,time,light){
      const blend=initialized ? 1-Math.exp(-Math.max(0,dt)*2.5) : 1;
      visualBudget=THREE.MathUtils.lerp(visualBudget,flakeBudget,Math.min(1,blend*2));
      initialized=true;
      visualSnow=THREE.MathUtils.lerp(visualSnow,weather.snowfall,blend);
      visualWind=THREE.MathUtils.lerp(visualWind,weather.gustWind,blend);
      common.wind.value.set(Math.cos(weather.direction)*visualWind,Math.sin(weather.direction)*visualWind);
      common.windTravel.value.addScaledVector(common.wind.value,dt);
      // All layers use the same wind travel. 7920 is a common multiple of
      // all diameters, including the low quality 44 m volume; wrap safely.
      common.windTravel.value.x=THREE.MathUtils.euclideanModulo(common.windTravel.value.x,7920);
      common.windTravel.value.y=THREE.MathUtils.euclideanModulo(common.windTravel.value.y,7920);
      // Each particle falls at its own rate, so don't periodically reset this
      // counter. It is precise for days of continuous gameplay.
      common.fallTime.value+=dt*(1+.16*Math.min(1,visualWind/18));
      common.weatherTime.value+=dt;
      common.cameraOrigin.value.copy(camera.position);
      common.light.value=light;
      for(let i=0;i<volumes.length;i++){
        const {mesh,geometry,uniforms,layer}=volumes[i];
        // Preserve the near flakes and their lighting around a fishing rod.
        // Fade only the outer volumes on a turn, without moving any points.
        const fraction=i===0?1:i===1?.4+.6*visualBudget:farFlakes?visualBudget:0;
        const count=snowDrawCount(i,quality,visualSnow,amount*fraction);
        // Fade the last few percent of the draw range to avoid popping when
        // density changes. Use a fractional cutoff in the shader.
        uniforms.countFade.value=count/layer.max;
        geometry.setDrawRange(0,count);
        mesh.visible=count>0;
      }
      if(litSnow && visualSnow>.006 && amount>0)sampleLights(common.weatherTime.value,camera);
    }
  };
}
