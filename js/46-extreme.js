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
  #endif
  uniform float winterDay;
`;

export const surfaceLight = atmosphere + `
  uniform float solarBank;
  // Forward scattering at grazing incidence catches the ridges of the
  // snowpack. Use the existing surface normals and direct shadow response.
  vec3 snowRim(vec3 viewDir,vec3 normalWorld,float sunlit,float relief){
    float facing=max(0.,dot(-viewDir,winterSun));
    float glow=facing*facing;
    glow*=glow;
    float facet=smoothstep(-.012,.23,dot(normalWorld,winterSun));
    float lit=smoothstep(.001,.12,sunlit);
    float gain=glow*winterWarm*winterClear*(.22+.78*lit)
      *(.073+.39*facet)*relief*(1.-.61*solarBank);
    return vec3(1.,.345,.115)*gain;
  }
  // The key already includes cloud transmission at the player. Apply only
  // the difference across the terrain, never dim ambient snow or lamp light.
  float cloudLight(float coverage) {
    return mix(1., (1.-.63*coverage)/(1.-.63*solarBank),winterClear);
  }
  #ifdef EXTREME_WINTER
    vec3 winterFinish(vec3 lit,vec2 world,vec3 viewDir,float snow) {
      float sun = winterClear * (1.-.63*solarBank);
      float shade = .54*skyOvercast+.36*solarBank;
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
    float core = pow(clamp(dot(iceRay,winterSun),0.,1.),810.);
    float broken = smoothstep(.08,.84,drift*.48+sweep*.52);
    float ridge = .48+.52*broken;
    float across = dot(iceRay.xz,normalize(winterSun.xz)) / max(.001,length(iceRay.xz));
    float streak=pow(clamp(across,0.,1.),120.+ridge*120.)
      *exp(-abs(iceRay.y-winterSun.y)*(9.-4.*winterWarm));
    vec3 sunTint = mix(vec3(1.,.94,.83),vec3(1.,.42,.12),winterWarm);
    float exposed = mix(.10*(1.-powder),1.,clamp(glaze,0.,1.));
    float litFacet=smoothstep(.002,.092,reflectedLight.directDiffuse.r+reflectedLight.directSpecular.r);
    outgoingLight+=sunTint*iceSun*exposed*ridge*(.28+.72*litFacet)
      *(1.85*core+(.24+.87*winterWarm)*streak);
  }
  if(winterWarm*winterClear*powder>.005){
    outgoingLight+=snowRim(lakeView,inverseTransformDirection(normal,viewMatrix),
      reflectedLight.directDiffuse.r,powder*(.40+.60*drift));
  }
  #ifdef EXTREME_WINTER
    outgoingLight = winterFinish(outgoingLight,lakeWorld,lakeView,powder);
  #endif
`;

// Static, diffuse contact shadows under the trees, including those outside
// the directional light's 70 m shadow camera. Repaint only on density changes.
function beginShade(forest,density,texture) {
  const size=2048;
  const pixels=texture?.image.data ?? new Uint8Array(size*size);
  pixels.fill(0);
  // The same nested canopy as the render batches, including trees
  // outside the streaming radius and those swapped to detailed models.
  function paint(cell) {
    const trees=cell.trees,count=cell.countAt(density);
    for(let i=0;i<count;i++) {
      const tree=trees[i], x=tree.x+1024, y=tree.z+1152;
      // A dense evergreen screens more skylight than the leafless
      // canopy. Keep the trunk contact centred on the physical tree.
      const evergreen=tree.foliage===0;
      const r=.82+tree.height*tree.width*(evergreen?.255:.29);
      const rx=r*(tree.form===1?.86:1),rz=r*(tree.form===3?.73:.91);
      const c=Math.cos(tree.angle),s=Math.sin(tree.angle);
      const screening=(evergreen?.72:.38)+.13*tree.snow;
      const reach=r*1.18;
      for(let j=Math.max(0,Math.floor(y-reach));j<=Math.min(size-1,y+reach);j++) {
        for(let k=Math.max(0,Math.floor(x-reach));k<=Math.min(size-1,x+reach);k++) {
          const dx=k+.5-x,dz=j+.5-y;
          const u=(dx*c-dz*s)/rx,v=(dx*s+dz*c)/rz;
          const d2=u*u+v*v;
          const trunk=.49*Math.max(0,1-(dx*dx+dz*dz)/2.1)**2;
          const canopy=screening*Math.max(0,1-d2+.14*u*(u*u-3*v*v))**2;
          const index=j*size+k;
          const cover=Math.min(.91,trunk+canopy);
          pixels[index]=Math.round(pixels[index]+(240-pixels[index])*cover);
        }
      }
    }
  }
  // A dense map contains millions of shadow samples. Keep the previous
  // GPU image visible and publish just once after the final cell is ready.
  let cursor=0;
  return function advance(){
    const deadline=performance.now()+.75;
    while(cursor<forest.length){
      paint(forest[cursor++]);
      if(performance.now()>=deadline)return null;
    }
    if(!texture)texture=new THREE.DataTexture(pixels,size,size,THREE.RedFormat);
    texture.magFilter=THREE.LinearFilter;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps=texture.needsUpdate=true;
    return texture;
  };
}

export function createExtreme(scene,sky,daylight,ambient,forest,random) {
  const uniforms = {
    forestShade:{value:null}, forestFade:{value:new THREE.Vector2()}, winterField:{value:null}, winterFractures:{value:null},
    winterSun:{value:new THREE.Vector3()}, winterWind:{value:new THREE.Vector2()},
    solarBank:{value:0}, winterDay:{value:1}, winterWarm:{value:0}, winterClear:{value:1},
  };
  Object.assign(sky.material.uniforms,uniforms);
  const moon = new THREE.Vector3(-46,26,-36).normalize();
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const postLight = { sun:new THREE.Vector3(-.63,.39,-.62).normalize(), day:1, clear:1, warm:0 };
  let active=false,shadeActive=false,density=-1,shadeJob=null;

  function apply(options,materials) {
    const shade=Boolean(options.extreme)||options.nearTrees===2;
    const end=options.woods?Math.min(options.distance,options.woods):10000;
    uniforms.forestFade.value.set((end-Math.min(65,end*.16))**2,end**2);
    if(shade&&(!shadeActive||options.trees!==density)){
      density=options.trees;
      if(forest.length)shadeJob=beginShade(forest,density,uniforms.forestShade.value);
    }else if(!shade)shadeJob=null;
    if(active===Boolean(options.extreme)&&shadeActive===shade)return;
    shadeActive=shade;
    active=Boolean(options.extreme);
    if(active && !uniforms.winterField.value) {
      uniforms.winterField.value=winterNoise(random);
      uniforms.winterFractures.value=fractureMap(random);
    }
    for(const mat of [sky.material,...materials]) {
      if(active) mat.defines.EXTREME_WINTER=1;
      else delete mat.defines.EXTREME_WINTER;
      if(shadeActive)mat.defines.GROVE_OCCLUSION=1;
      else delete mat.defines.GROVE_OCCLUSION;
      mat.needsUpdate=true;
    }
  }

  function refreshForest(){
    if(shadeActive)shadeJob=beginShade(forest,density,uniforms.forestShade.value);
  }
  function update(elapsed,light,camera,beam,bank,warm,overcast) {
    if(shadeJob){
      const texture=shadeJob();
      if(texture){
        uniforms.forestShade.value=texture;
        shadeJob=null;
      }
    }
    const sun=uniforms.winterSun.value;
    postLight.day=light;
    postLight.clear=beam*(1-.86*bank);
    postLight.overcast=overcast;
    postLight.sun.copy(sun);
    postLight.warm=warm;
    uniforms.winterWarm.value=warm;
    uniforms.winterDay.value=light;
    uniforms.winterClear.value=beam;
    uniforms.solarBank.value=bank;
    const windTime=elapsed%500000;
    uniforms.winterWind.value.set(windTime*.0018,windTime*.0004);
    // Rotate from moon to sun only during the diffuse part of twilight,
    // before direct sunlight appears. Never rotate a visible solar shadow.
    dir.copy(moon).lerp(sun,THREE.MathUtils.smoothstep(light,.26,.45)).normalize();
    right.set(dir.z,0,-dir.x).normalize();
    up.crossVectors(dir,right);
    const step=70/daylight.shadow.mapSize.x;
    const origin=daylight.target.position.copy(camera.position);
    origin.y=Math.max(0,camera.position.y-2);
    const u=origin.dot(right),v=origin.dot(up);
    origin.addScaledVector(right,Math.round(u/step)*step-u);
    origin.addScaledVector(up,Math.round(v/step)*step-v);
    daylight.position.copy(origin).addScaledVector(dir,66);
  }
  return {uniforms,apply,update,postLight,refreshForest};
}

