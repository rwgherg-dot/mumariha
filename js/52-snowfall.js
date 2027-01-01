import * as THREE from 'three';
import { createSpindrift } from './101-spindrift.js?v=groundWind1';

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

// All airborne snow uses the same daylight and nearby headlight beams.
const snowLighting = `
  uniform float light;
  uniform vec4 flakeSun;
  uniform float flakeWarm;
  uniform vec4 lampPosition[3];
  uniform vec4 lampDirection[3];
  uniform vec3 lampPower[3];
  vec3 lightSnow(vec3 world,float dist){
    vec3 flakeLight = vec3(.85,.92,1.)*(.038+1.23*light);
    // Unlit flakes should not glow at night; actual spotlights still light
    // individual particles inside the beam.
    flakeLight = mix(flakeLight,vec3(.014,.015,.017),(1.-light)*(1.-light));
    // Ice crystals facing the low sun catch its colour, while particles
    // silhouetted against the open sky still receive cool fill.
    float back=max(0.,dot((world-cameraPosition)/max(.01,dist),flakeSun.xyz));
    vec3 direct=mix(vec3(1.,.98,.91),vec3(1.,.47,.16),flakeWarm);
    flakeLight*=1.-.39*flakeWarm*flakeSun.w;
    flakeLight+=direct*flakeSun.w*(.096+.78*back*back*back*back);
    // Only the nearest real spotlights contribute: flakes light up in the
    // headlamp/vehicle beam, not everywhere in front of the camera.
    if(dist<44.) {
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
    return flakeLight;
  }
`;

const vertexShader = `
  #include <fog_pars_vertex>
  attribute vec4 variation;
  uniform vec3 cameraOrigin;
  uniform vec2 windTravel;
  uniform vec2 wind;
  uniform float turbulent;
  uniform float clusters;
  uniform float dust;
  uniform float fallRate;
  uniform float fallTime;
  uniform float weatherTime;
  uniform float pixelScale;
  uniform float radius;
  uniform float height;
  uniform float lower;
  uniform vec2 sizes;
  uniform vec2 rangeFade;
  uniform float quality;
  uniform float countFade;
  uniform vec4 cafeShelterXZ;
  uniform vec2 cafeShelterY;
  ${snowLighting}
  varying vec2 streakAxis;
  varying float stretch;
  varying float strength;
  varying float softness;
  varying float grain;
  varying vec3 flakeLight;

  void main() {
    float phase = variation.z * 6.2831853;
    float flutterRate = 1.1 + variation.y*1.8;
    float flutterClock = weatherTime * flutterRate + phase;
    // Flutter + coherent swirls: no synchronised straight paths or camera-locked rain.
    vec2 flutter = vec2(flutterClock,flutterClock*.83+phase);
    vec2 wobble = vec2(sin(flutter.x),cos(flutter.y));
    vec2 travel = windTravel + wobble*(.13+.38*turbulent)
        + vec2(sin(weatherTime*.34+phase*2.),cos(weatherTime*.41+phase))*.57*turbulent;
    vec2 ground = cameraOrigin.xz + mod(position.xz * (2.*radius) + travel - cameraOrigin.xz + radius, 2.*radius) - radius;
    float bottom = cameraOrigin.y-lower;
    float fallSpeed = .47+1.05*variation.y;
    float lift = (.12+.29*dust)*turbulent;
    float altitude = bottom + mod(position.y*height-bottom-fallTime*fallSpeed + lift*wobble.x,height);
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
    // Broad gusts pass through the particles. Whole cycles over half the
    // 7920 m travel period keep the density continuous across wind wraps.
    vec2 swept = (world.xz - .5*windTravel)*(6.2831853/3960.);
    float bank = sin(dot(swept,vec2(120.,95.))+sin(world.y*.27));
    float stream = sin(dot(swept,vec2(277.,-177.))+world.y*(.31+1.6*dust)+bank);
    float field = mix(.91+.09*bank,.80+.29*bank+.22*stream,turbulent);
    // Instantaneous projected motion sets the direction of the flake's streak.
    vec2 flutterVelocity = vec2(cos(flutter.x),-.83*sin(flutter.y))*flutterRate;
    vec2 turbulence = flutterVelocity*(.13+.38*turbulent);
    float verticalSpeed = -fallSpeed*fallRate + lift*flutterVelocity.x;
    vec3 velocity = vec3(wind.x+turbulence.x,verticalSpeed,wind.y+turbulence.y);
    vec3 v = (viewMatrix*vec4(velocity,0.)).xyz;
    vec2 screenVelocity = v.xy + mvPosition.xy*v.z/max(depth,.25);
    streakAxis = normalize(screenVelocity+vec2(.0001,-.0001));
    float detailScale = mix(1.,1.43,quality/3.);
    // Clusters of calm flakes read as soft, irregular aggregates. Wind
    // separates those clusters into smaller, faster travelling crystals.
    float aggregate = mix(sizes.x,sizes.y,variation.x*variation.x)*detailScale;
    float diameter = mix(.002+.004*variation.x,aggregate,clusters);
    // Project the grain and its exposure separately. A long streak must
    // never inflate the width, even right in front of the camera.
    float pixelsPerMetre = pixelScale*projectionMatrix[1][1]/max(depth,.35);
    float projected = diameter*pixelsPerMetre;
    float minPixels = mix(mix(1.05,1.65,quality/3.),1.65,dust);
    float grainLimit = clamp(pixelScale*.007,2.4,4.5);
    float width = clamp(projected,minPixels,mix(grainLimit,36.,clusters));
    float exposure = mix(.004*(.58+.64*variation.z),.001+.005*variation.z*variation.z,dust);
    float trail = length(screenVelocity)*exposure*pixelsPerMetre;
    float pointSize = min(width+trail,mix(36.,8.+13.*variation.z,dust));
    stretch = max(1.,pointSize/width);
    softness = mix(.10,.53,1.-smoothstep(.45,3.,dist));
    grain = variation.z;
    strength = border*vertical*inner*nearFade*field*(.44+.56*variation.y);
    // Fade distant, subpixel grains rather than letting them blink on and off.
    float coverage = min(1.,(projected+min(trail,.55*dust))/minPixels);
    strength *= smoothstep(.15,.55,depth) * pow(coverage,mix(1.35-.42*quality/3.,.65,dust));
    strength *= 1.-smoothstep(countFade*.90,countFade,variation.w);
    strength *= mix(1.,.74,turbulent*variation.z);
    strength = min(1.,strength*mix(1.,1.18,quality/3.));
    if(strength<.006){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    flakeLight=lightSnow(world,dist);
    gl_PointSize = pointSize;
    gl_Position = clipPosition;
    #include <fog_vertex>
  }
`;
const fragmentShader = `
  #include <fog_pars_fragment>
  uniform float dust;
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
    if(r>.5) discard;
    // Fine drifting crystals have a soft footprint, with no jagged lobes
    // flickering as they cross pixels. Only larger flakes need the contour.
    float profile = 1.-smoothstep(.06,.50,r);
    if(dust<1.){
      float contour = .40+.035*sin(atan(q.y,q.x+.00001)*5.+grain*14.);
      float body = 1.-smoothstep(contour*(.72-softness*.65),contour,r);
      float tail = (1.-smoothstep(.12,.48,abs(q.x)))*(1.-smoothstep(.025,.20,abs(q.y)));
      float flake = mix(body,max(body,tail*.48),smoothstep(1.2,4.0,stretch));
      profile = mix(flake,profile,dust);
    }
    float alpha = strength*profile;
    if(alpha<.012) discard;
    gl_FragColor=vec4(flakeLight,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createSnowfall(scene,shelter=null,lake=null) {
  const common = {
    cameraOrigin: {value:new THREE.Vector3()}, windTravel:{value:new THREE.Vector2()},
    wind:{value:new THREE.Vector2()}, fallTime:{value:0}, weatherTime:{value:0},
    turbulent:{value:0}, clusters:{value:1}, dust:{value:0}, fallRate:{value:1},
    flakeSun:{value:new THREE.Vector4(0,1,0,0)},flakeWarm:{value:0},
    pixelScale:{value:540}, quality:{value:0}, light:{value:1},
    cafeShelterXZ:{value:shelter?new THREE.Vector4(shelter.minX,shelter.minZ,shelter.maxX,shelter.maxZ):new THREE.Vector4()},
    cafeShelterY:{value:shelter?new THREE.Vector2(shelter.minY,shelter.maxY):new THREE.Vector2(1,0)},
    lampPosition:{value:Array.from({length:3},()=>new THREE.Vector4())},
    lampDirection:{value:Array.from({length:3},()=>new THREE.Vector4())},
    lampPower:{value:Array.from({length:3},()=>new THREE.Vector3())},
  };
  const spindrift=lake?createSpindrift(scene,common,snowLighting,randomSource(291437),lake):null;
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
  let quality=0, amount=100, visualSnow=0, visualWind=0, steadyWind=0, initialized=false;
  let farFlakes=true,litSnow=true;
  let flakeBudget=1,visualBudget=1;
  let scanAt=-Infinity, candidates=[];
  // The lodge already owns its fixtures when snowfall is built. Vehicle
  // beams and portable lamps join the scene later. Track those changes once
  // instead of walking every visible tree, vehicle and building per scan.
  const spots=new Set();
  function register(node){
    if(node.isSpotLight){spots.add(node);scanAt=-Infinity;}
  }
  function unregister(node){
    if(spots.delete(node))scanAt=-Infinity;
  }
  function visibleLamp(node){
    for(let parent=node;parent;parent=parent.parent){
      if(!parent.visible)return false;
      if(parent===scene)return true;
    }
    return false;
  }
  scene.traverse(register);
  scene.addEventListener('childadded',({child})=>child.traverse(register));
  scene.addEventListener('childremoved',({child})=>child.traverse(unregister));
  // Pick up a warming headlight without waiting for the next periodic scan.
  scene.addEventListener('headlight-on',()=>{scanAt=-Infinity;});
  const position=new THREE.Vector3(), target=new THREE.Vector3();
  function sampleLights(time,camera){
    // Scan sparingly; positions/aim of selected lamps refresh every frame.
    if(time<scanAt || time-scanAt>.65){
      scanAt=time;
      const lights=[];
      for(const node of spots){
        if(!node.intensity || !node.distance || !visibleLamp(node))continue;
        node.getWorldPosition(position);
        const d=position.distanceToSquared(camera.position);
        if(d<48*48)lights.push({node,d});
      }
      lights.sort((a,b)=>a.d-b.d);
      candidates=lights.slice(0,3).map(entry=>entry.node);
    }
    for(let i=0;i<3;i++){
      const lamp=candidates[i];
      if(!lamp || lamp.intensity<=0 || !visibleLamp(lamp)){common.lampPosition.value[i].w=0;continue;}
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
      spindrift?.reset();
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
    updateSnow(dt,camera,weather,time,light,sky){
      const blend=initialized ? 1-Math.exp(-Math.max(0,dt)*2.5) : 1;
      visualBudget=THREE.MathUtils.lerp(visualBudget,flakeBudget,Math.min(1,blend*2));
      initialized=true;
      visualSnow=THREE.MathUtils.lerp(visualSnow,weather.snowfall,blend);
      visualWind=THREE.MathUtils.lerp(visualWind,weather.gustWind,blend);
      // Sustained wind breaks up loose flakes. Brief gusts mainly change
      // their motion so a lull doesn't suddenly bring back giant flakes.
      steadyWind=THREE.MathUtils.lerp(steadyWind,weather.wind,blend);
      const flow=THREE.MathUtils.lerp(steadyWind,visualWind,.2);
      common.turbulent.value=THREE.MathUtils.smoothstep(visualWind,1,18);
      common.clusters.value=Math.exp(-flow*(.068+.005*flow));
      common.dust.value=THREE.MathUtils.smoothstep(flow,6,17);
      common.fallRate.value=1-.48*common.dust.value;
      common.wind.value.set(Math.cos(weather.direction)*visualWind,Math.sin(weather.direction)*visualWind);
      common.windTravel.value.addScaledVector(common.wind.value,dt);
      // All layers use the same wind travel. 7920 is a common multiple of
      // all diameters, including the low quality 44 m volume; wrap safely.
      common.windTravel.value.x=THREE.MathUtils.euclideanModulo(common.windTravel.value.x,7920);
      common.windTravel.value.y=THREE.MathUtils.euclideanModulo(common.windTravel.value.y,7920);
      // Each particle falls at its own rate, so don't periodically reset this
      // counter. It is precise for days of continuous gameplay.
      common.fallTime.value+=dt*common.fallRate.value;
      common.weatherTime.value+=dt;
      common.cameraOrigin.value.copy(camera.position);
      common.light.value=light;
      if(sky){
        common.flakeSun.value.set(sky.sun.x,sky.sun.y,sky.sun.z,sky.clear);
        common.flakeWarm.value=sky.warm;
      }
      spindrift?.update(flow,visualWind,visualSnow,amount,visualBudget);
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
