import { polarUniforms, polarSnow } from './55-cinematic-winter.js?v=ice28c';
import * as THREE from 'three';

// One seamless, mipmapped cloud field for the sky, reflected light and the
// moving shade on the ground. The other channels hold independent crystal seeds.
function winterNoise(random) {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const clouds = new Float32Array(size * size);
  const smooth = t => t * t * (3 - 2 * t);
  let weight = .46;
  for (let cells = 4; cells <= size; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, random);
    for (let y = 0; y < size; y++) {
      const v = y * cells / size, j = Math.floor(v), fy = smooth(v - j);
      const a = j * cells, b = ((j + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const u = x * cells / size, i = Math.floor(u), fx = smooth(u - i), k = (i + 1) % cells;
        const lo = grid[a+i] + fx * (grid[a+k] - grid[a+i]);
        const hi = grid[b+i] + fx * (grid[b+k] - grid[b+i]);
        clouds[y*size+x] += weight * (lo + fy * (hi-lo));
      }
    }
    weight *= .56;
  }
  for (let i = 0; i < clouds.length; i++) {
    pixels[i*4] = Math.min(255, clouds[i]*255);
    pixels[i*4+1] = random()*256;
    pixels[i*4+2] = random()*256;
    pixels[i*4+3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = texture.needsUpdate = true;
  return texture;
}

// Fissures, trapped air and hairline fractures seen through two depths of ice.
function fractureMap(random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.fillStyle = 'black';
  c.fillRect(0,0,1024,1024);
  c.lineJoin = 'round';
  function split(x,y,angle,n,width) {
    c.beginPath();
    c.moveTo(x,y);
    let branch;
    for (let i=0; i<n; i++) {
      angle += (random()-.5)*.8;
      const step = 4+random()*15;
      x += Math.cos(angle)*step;
      y += Math.sin(angle)*step;
      c.lineTo(x,y);
      if (i===Math.floor(n*.45)) branch=[x,y,angle];
    }
    c.lineWidth=width;
    c.strokeStyle='rgba(255,255,255,.82)';
    c.stroke();
    if (width>.85) split(branch[0],branch[1],branch[2]+1,Math.ceil(n*.55),width*.53);
  }
  for (let i=0; i<26; i++) split(random()*1024,random()*1024,random()*6.28,7+random()*23,.5+random()*1.25);
  for (let i=0; i<210; i++) {
    const x=random()*1024, y=random()*1024;
    for (let j=0; j<10; j++) {
      const r=.28+random()**3*1.8;
      c.beginPath();
      c.arc(x+(random()-.5)*38,y+(random()-.5)*38,r,0,Math.PI*2);
      c.fillStyle='rgba(255,255,255,.43)';
      c.fill();
      c.lineWidth=.6;
      c.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  return texture;
}

export const atmosphere = polarUniforms + `
  uniform vec3 winterSun;
  uniform float winterWarm;
  uniform float winterClear;
  uniform float skyOvercast;
  uniform vec3 overcastTint;
  #ifdef EXTREME_WINTER
    uniform sampler2D winterField;

    uniform vec2 winterWind;
    uniform float winterDay;


  #endif
`;

export const skyLight = `
  float coverage = 0.;
  float glow = clamp(dot(ray,winterSun),0.,1.);
  float lowSun = winterWarm * pow(glow,3.);
  vec3 sunlight = mix(vec3(1.,.91,.73),vec3(1.,.42,.15),winterWarm);
  vec3 blue = mix(vec3(.39,.66,.92),vec3(.003,.018,.076),pow(elevation,.48));
  blue = mix(blue,vec3(.98,.39,.17),lowSun*exp(-elevation*4.));
  sky = mix(sky,blue,winterDay);
  float transmission = 1.;
  float filaments = .5;
  // A 22-degree ice halo with a warm inner rim and two parhelia at the
  // sun's elevation. Work in angular space so the halo follows FOV changes.
  float radius = length(ray-winterSun);
  float ring = smoothstep(.369,.38,radius)*(1.-smoothstep(.38,.424,radius));
  float dog = exp(-abs(elevation-winterSun.y)*43.)*exp(-abs(radius-.388)*38.);
  vec3 spectrum = mix(vec3(1.,.49,.21),vec3(.53,.79,1.),smoothstep(.374,.395,radius));
  sky += spectrum * glowStrength * transmission * smoothstep(.0,.11,elevation)
      * (.18*ring + .76*dog) * (.25+filaments);
  float disc = 1.-smoothstep(.006,.009+fwidth(glow)*20.,radius);
  sky += sunlight * glowStrength * transmission *
    (.39*pow(glow,7.) + 1.5*pow(glow,120.) + 3.2*pow(glow,1700.) + disc*14.);
`;

export const surfaceLight = atmosphere + `
  #ifdef EXTREME_WINTER
    vec3 winterFinish(vec3 lit,vec2 world,vec3 viewDir,float snow) {
      float sun = winterDay * winterClear * (1.-skyOvercast);
      float shade = (1.-winterClear)*.65;
      lit *= mix(vec3(1.),vec3(.69,.77,.87),shade*sun);
      // Subpixel crystals fade into the base scan through the texture mip chain.
      vec2 seed = texture2D(winterField,world*.52).gb;
      vec3 halfRay = normalize(viewDir+winterSun);
      float facet = 1.-smoothstep(.025,.12,length(seed-(.5+halfRay.xz*.41)));
      float fleck = smoothstep(.78,.97,texture2D(winterField,world*.37).g);
      float shine = facet*fleck*snow*sun*(1.-shade);
      ${polarSnow}
      return lit+vec3(2.9,2.8,2.6)*shine*clamp(lit.g*3.,0.,1.);
    }
  #endif
`;

export const iceDepth = `
  vec3 lakeView = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  #ifdef EXTREME_WINTER
    vec2 under = refract(-lakeView,vec3(0.,1.,0.),.76).xz;
    vec2 iceUv = lakeWorld/6.7;
    float seam = texture2D(winterFractures,iceUv+under*.009).r;
    float below = texture2D(winterFractures,iceUv*1.7+under*.041+vec2(.39,.18)).r;
    float pockets = texture2D(winterField,lakeWorld*.038).r;
    blueIce = mix(blueIce,blueIce*vec3(.28,.62,.78),smoothstep(.25,.78,pockets)*.86);
    blueIce += vec3(.12,.22,.29)*below + vec3(.48,.62,.74)*seam;
    float scud = texture2D(winterField,lakeWorld*vec2(.041,.15)).r;
    powder = smoothstep(.03,.94,powder + .28*(pockets-.5)+.72*(scud-.5));
    glaze = (1.-powder)*(.55+.45*pockets);
  #endif
`;

export const iceLight = `
  // A narrow glint follows the surface detail. A broader streak follows the
  // sun's azimuth, broken up by frost instead of sampling a second camera.
  if (iceSun > .001 && powder < .999) {
    vec3 facetNormal = inverseTransformDirection(normal,viewMatrix);
    vec3 iceRay = reflect(-lakeView,normalize(mix(vec3(0.,1.,0.),facetNormal,.36)));
    float core = pow(clamp(dot(iceRay,winterSun),0.,1.),260.);
    float across = dot(iceRay.xz,normalize(winterSun.xz)) / max(.001,length(iceRay.xz));
    float streak = pow(clamp(across,0.,1.),148.) * exp(-abs(iceRay.y-winterSun.y)*7.);
    vec3 sunTint = mix(vec3(1.,.94,.83),vec3(1.,.42,.12),winterWarm);
    float exposed = mix(.10*(1.-powder),1.,clamp(glaze,0.,1.));
    outgoingLight += sunTint*iceSun*exposed*(1.12*core+(.16+.76*winterWarm)*streak);
  }
  #ifdef EXTREME_WINTER
    outgoingLight = winterFinish(outgoingLight,lakeWorld,lakeView,powder);
  #endif
`;

// Static, diffuse contact shadows under the trees, including those outside
// the directional light's 70 m shadow camera. Repaint only on density changes.
function paintShade(forest,density,texture) {
  const size=2048;
  const pixels=texture?.image.data ?? new Uint8Array(size*size);
  pixels.fill(0);
  // Use the same shuffled prefix as the render batches, including trees
  // outside the streaming radius and those swapped to detailed models.
  for(const {trees,lodgeLandscape} of forest) {
    const count=lodgeLandscape?trees.length:Math.round(trees.length*density/100);
    for(let i=0;i<count;i++) {
      const tree=trees[i], x=tree.x+1024, y=tree.z+1152;
      const r=1.25+.32*tree.height*tree.width;
      for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(size-1,y+r);j++) {
        for(let k=Math.max(0,Math.floor(x-r));k<=Math.min(size-1,x+r);k++) {
          const d2=((j+.5-y)**2+(k+.5-x)**2)/(r*r);
          if(d2>=1) continue;
          const index=j*size+k;
          pixels[index]=Math.max(pixels[index],230*(1-d2)**3);
        }
      }
    }
  }
  if(!texture) texture=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=texture.needsUpdate=true;
  return texture;
}

export function createExtreme(scene,sky,daylight,ambient,forest,random) {
  const uniforms = {
    forestShade:{value:null}, winterField:{value:null}, winterFractures:{value:null},
    winterSun:{value:new THREE.Vector3()}, winterWind:{value:new THREE.Vector2()},
    winterDay:{value:1}, winterWarm:{value:0}, winterClear:{value:1},
  };
  Object.assign(sky.material.uniforms,uniforms);
  const moon = new THREE.Vector3(-46,26,-36).normalize();
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const postLight = { sun:new THREE.Vector3(-.63,.39,-.62).normalize(), day:1, clear:1, warm:0 };
  let active=false, density=-1;

  function apply(options,materials) {
    if(options.extreme && options.trees!==density) {
      density=options.trees;
      uniforms.forestShade.value=paintShade(forest,density,uniforms.forestShade.value);
    }
    if(active===Boolean(options.extreme)) return;
    active=Boolean(options.extreme);
    if(active && !uniforms.winterField.value) {
      uniforms.winterField.value=winterNoise(random);
      uniforms.winterFractures.value=fractureMap(random);
    }
    for(const mat of [sky.material,...materials]) {
      if(active) mat.defines.EXTREME_WINTER=1;
      else delete mat.defines.EXTREME_WINTER;
      mat.needsUpdate=true;
    }
  }

  function refreshForest(){
    if(active)uniforms.forestShade.value=paintShade(forest,density,uniforms.forestShade.value);
  }
  function update(time,elapsed,light,storm,camera,dawn,nightfall) {
    postLight.day=light;
    const upFactor=THREE.MathUtils.smoothstep(time,dawn-8,dawn+2)
      *(1-THREE.MathUtils.smoothstep(time,nightfall-2,nightfall+8));
    postLight.clear=(1-storm)*upFactor;
    const phase=THREE.MathUtils.clamp((time-dawn)/(nightfall-dawn),0,1)*Math.PI;
    const height=Math.sin(phase);
    const sun=uniforms.winterSun.value;
    sun.set(Math.cos(phase),.012+.43*height,.34+.66*height).normalize();
    const warm=(1-THREE.MathUtils.smoothstep(height,.025,.5))*THREE.MathUtils.smoothstep(light,.16,.50);
    const clear=postLight.clear;
    postLight.sun.copy(sun);
    postLight.warm=warm;
    uniforms.winterWarm.value=warm;
    uniforms.winterDay.value=light;
    uniforms.winterClear.value=clear;
    // The projected layers repeat together only at a common multiple.
    const windTime=elapsed%500000;
    uniforms.winterWind.value.set(windTime*.0018,windTime*.0004);
    const power=light*clear*(1-sky.material.uniforms.skyOvercast.value);
    daylight.intensity+=power*(1.34+warm*1.6);
    daylight.shadow.intensity+=power*.22;
    scene.environmentIntensity*=1+.32*power;
    // Snap the shadow centre in the light's own plane, independent of camera yaw.
    dir.copy(moon).lerp(sun,upFactor).normalize();
    right.set(dir.z,0,-dir.x).normalize();
    up.crossVectors(dir,right);
    const step=70/daylight.shadow.mapSize.x;
    const origin=daylight.target.position.copy(camera.position);
    origin.y=0;
    const u=origin.dot(right),v=origin.dot(up);
    origin.addScaledVector(right,Math.round(u/step)*step-u);
    origin.addScaledVector(up,Math.round(v/step)*step-v);
    daylight.position.copy(origin).addScaledVector(dir,66);
  }
  return {uniforms,apply,update,postLight,refreshForest};
}

