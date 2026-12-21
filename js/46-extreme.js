import { polarUniforms, polarSnow } from './55-cinematic-winter.js?v=arctic1';
import * as THREE from 'three';
import { treeDrawCount, refreshInstanceBounds } from './53-render-optimise.js?v=perf1';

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
  #ifdef EXTREME_WINTER
    uniform sampler2D winterField;
    uniform vec3 winterSun;
    uniform vec2 winterWind;
    uniform float winterDay;
    uniform float winterClear;
    uniform float winterWarm;
    vec2 cloudUV(vec2 origin, vec3 ray) {
      return (origin + 145. * ray.xz / max(.06,ray.y)) / 1060. + winterWind;
    }
    float cloudLayer(vec2 uv) {
      return texture2D(winterField,uv).r*.74
        + texture2D(winterField,mat2(2.4,1.3,-1.3,2.4)*uv+winterWind*.31).r*.26;
    }
  #endif
`;

export const skyLight = `
  vec2 cuv = cloudUV(cameraPosition.xz,ray);
  float large = cloudLayer(cuv);
  float filaments = texture2D(winterField,cuv*vec2(4.,12.)-winterWind*.74).r;
  // Three heights along the view ray give the underside of the cloud bank
  // parallax. Use the same cloud field as the projected shadows on the lake.
  vec2 climb = .013*ray.xz/max(.17,elevation);
  float lower = cloudLayer(cuv-climb);
  float upper = cloudLayer(cuv+climb);
  float mass = .54*large+.23*(lower+upper)+.17*(filaments-.5);
  float coverage = smoothstep(.44,.62,mass)*smoothstep(.025,.16,elevation);
  float glow = clamp(dot(ray,winterSun),0.,1.);
  float lowSun = winterWarm * pow(glow,3.);
  vec3 sunlight = mix(vec3(1.,.91,.73),vec3(1.,.42,.15),winterWarm);
  vec3 blue = mix(vec3(.59,.76,.98),vec3(.034,.12,.32),pow(elevation,.39));
  blue = mix(blue,vec3(.98,.39,.17),lowSun*exp(-elevation*4.));
  sky = mix(sky,blue,winterDay);
  // Compare optical depths towards the light for silver cloud edges.
  float shade = cloudLayer(cuv+winterSun.xz*.021);
  float edge = clamp((mass-shade)*4.+.48+(upper-lower)*1.6,0.,1.);
  float extinction = smoothstep(.5,.71,lower)*smoothstep(.48,.65,shade);
  vec3 cloudColor = mix(vec3(.26,.36,.50),vec3(1.12,1.15,1.17),edge);
  cloudColor *= 1.06-.49*smoothstep(.55,.79,mass);
  cloudColor = mix(cloudColor,vec3(.19,.27,.39),extinction*.77);
  cloudColor += sunlight*(.34+2.6*pow(glow,32.))*edge;
  cloudColor = mix(cloudColor,cloudColor*vec3(1.38,.68,.48),winterWarm*(.28+.67*edge));
  sky = mix(sky,mix(bank*(.45+edge*.65),cloudColor,winterDay),coverage);
  float transmission = 1.-.94*smoothstep(.46,.69,mass);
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
      float sun = winterDay * winterClear;
      float shade = smoothstep(.45,.65,cloudLayer(cloudUV(world,winterSun)));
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
  #ifdef EXTREME_WINTER
    vec3 lakeView = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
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
  #ifdef EXTREME_WINTER
    vec3 reflected = reflect(-lakeView,normalize(mix(vec3(0.,1.,0.),
      inverseTransformDirection(normal,viewMatrix),.36)));
    float skyCloud = cloudLayer(cloudUV(lakeWorld,reflected));
    vec3 skyTint = mix(vec3(.11,.29,.52),vec3(.81,.86,.95),smoothstep(.43,.64,skyCloud));
    float path = pow(clamp(dot(reflected,winterSun),0.,1.),260.);
    float direct = smoothstep(.12,.61,outgoingLight.g);
    outgoingLight += winterReflect * glaze * winterClear * winterDay *
      (skyTint*(.05+.43*grazing) + vec3(1.,.79,.54)*path*direct*1.35);
    outgoingLight = winterFinish(outgoingLight,lakeWorld,lakeView,powder);
  #endif
`;

// Bake one snow-laden bough, then compose it into a whole spruce for the
// outer forest. Geometry and textures are shared across all instances.
function spruceGeometry(random) {
  const bough = document.createElement('canvas');
  bough.width=512;
  bough.height=256;
  const c=bough.getContext('2d');
  c.lineCap='round';
  function stroke(x,y,dx,dy,width,tint) {
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(x+dx,y+dy);
    c.lineWidth=width;
    c.strokeStyle=tint;
    c.stroke();
  }
  const needles=['#203434','#243f3d','#36534c','#436155','#4a665a'];
  const snow=['#728994','#96adbd','#c7d7e4','#eef5fa','#ffffff'];
  for(let layer=0;layer<3;layer++) {
    for(let i=0;i<42;i++) {
      const t=i/42,x=t*437,y=63+64*t+42*Math.sin(t*2.7)-layer*13;
      const length=(1.03-t*.68)*(.55+.45*random());
      const dx=74*length,dy=(70+random()*54-layer*25)*length;
      stroke(x,y,dx,dy,13,needles[layer]);
      for(let j=0;j<28;j++) {
        const f=j/28;
        stroke(x+dx*f,y+dy*f,(random()-.18)*48,random()*38,1+random()*4,needles[Math.floor(random()*5)]);
      }
      if(random()<.18) continue;
      for(let j=0;j<5;j++) {
        const h=y+dy*.32-j*6;
        stroke(x,h,dx*.82,dy*.53,12+random()*12,snow[j]);
      }
      for(let j=0;j<15;j++) {
        const f=random();
        stroke(x+dx*f,y+dy*.63*f+random()*13-7,random()*9,random()*6,2+random()*6,snow[2+Math.floor(random()*3)]);
      }
    }
  }
  const tree=document.createElement('canvas');
  tree.width=512;
  tree.height=1024;
  const ctx=tree.getContext('2d');
  ctx.fillStyle='#322e27';
  ctx.fillRect(251,75,10,825);
  for(let tier=0;tier<24;tier++) {
    const f=tier/24;
    for(let j=0;j<5;j++) {
      const w=(253*(1-f)**.82+14)*(.54+.46*random());
      ctx.save();
      ctx.translate(256,802-792*f+random()*33);
      ctx.scale(j%2?-1:1,1);
      ctx.rotate(-.07+random()*.24-f*.34);
      ctx.drawImage(bough,-w*.05,-w*.08,w,w*.51);
      ctx.restore();
    }
  }

  function build(far) {
    const pos=[],norm=[],uv=[],idx=[];
    const tiers=far?1:17;
    for(let t=0;t<tiers;t++) {
      const h=t/tiers,n=far?6:9-Math.floor(h*4);
      for(let i=0;i<n;i++) {
        const a=i*Math.PI*2/n+t*2.39;
        const x=Math.cos(a),z=Math.sin(a);
        const w=far ? .32 : (.25*(1-h)**.8+.012)*(.69+random()*.45);
        const y=far?1:.24+h*.795+random()*.024;
        const drop=far?0:w*(.18-.53*h+random()*.2);
        const span=far?1:w*.63;
        const start=pos.length/3;
        pos.push(0,y-span,0, x*w,y-span-drop,z*w, x*w,y-drop,z*w, 0,y,0);
        const u=far ? .5 : 0,v=far&&i%2?0:1;
        uv.push(u,0,v,0,v,1,u,1);
        for(const slope of [.27,.38,.84,.68]) norm.push(x,slope,z);
        idx.push(start,start+1,start+2,start,start+2,start+3,
                 start+2,start+1,start,start+3,start+2,start);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(idx);
    const map=new THREE.CanvasTexture(far?tree:bough);
    map.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.MeshStandardMaterial({map,alphaTest:.34,roughness:.92});
    material.color.setRGB(1.46,1.38,1.28);
    return {geometry,material};
  }
  return {near:build(false),far:build(true)};
}

// Static, diffuse contact shadows under the trees, including those outside
// the directional light's 70 m shadow camera. Repaint only on density changes.
function paintShade(forest,density,texture) {
  const size=2048;
  const pixels=texture?.image.data ?? new Uint8Array(size*size);
  pixels.fill(0);
  for(const mesh of forest) {
    if(mesh.userData.crown!=='needles') continue;
    const m=mesh.instanceMatrix.array;
    const count=treeDrawCount(mesh,density);
    for(let i=0;i<count*16;i+=16) {
      const x=m[i+12]+1024, y=m[i+14]+1152;
      const r=1.6+.38*Math.hypot(m[i],m[i+1],m[i+2]);
      for(let j=Math.floor(y-r);j<=y+r;j++) {
        for(let k=Math.floor(x-r);k<=x+r;k++) {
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
    forestShade:{value:null}, winterField:{value:null}, winterFractures:{value:null}, winterReflect:{value:1},
    winterSun:{value:new THREE.Vector3()}, winterWind:{value:new THREE.Vector2()},
    winterDay:{value:1}, winterWarm:{value:0}, winterClear:{value:1},
  };
  Object.assign(sky.material.uniforms,uniforms);
  let crowns;
  const original = new Map();
  const cold = new THREE.Color(0xb9d7ff);
  const gold = new THREE.Color(0xffa05a);
  const skyBlue = new THREE.Color(0x608dc2);
  const haze = new THREE.Color(0xffcbab);
  const moon = new THREE.Vector3(-46,26,-36).normalize();
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const postLight = { sun:new THREE.Vector3(-.63,.39,-.62).normalize(), day:1, clear:1, warm:0 };
  let active=false, density=-1;

  function apply(options,materials) {
    uniforms.winterReflect.value=Number(Boolean(options.reflections));
    if(options.extreme && options.trees!==density) {
      density=options.trees;
      uniforms.forestShade.value=paintShade(forest,density,uniforms.forestShade.value);
    }
    if(active===Boolean(options.extreme)) return;
    active=Boolean(options.extreme);
    if(active && !uniforms.winterField.value) {
      uniforms.winterField.value=winterNoise(random);
      uniforms.winterFractures.value=fractureMap(random);
      crowns=spruceGeometry(random);
    }
    for(const mat of [sky.material,...materials]) {
      if(active) mat.defines.EXTREME_WINTER=1;
      else delete mat.defines.EXTREME_WINTER;
      mat.needsUpdate=true;
    }
    for(const mesh of forest) {
      const key=mesh.userData.crown;
      if(!key) continue;
      if(key==='needles') continue;
      if(!original.has(mesh)) original.set(mesh,{geometry:mesh.geometry,material:mesh.material});
      const shape=active?crowns[key]:original.get(mesh);
      mesh.geometry=shape.geometry;
      mesh.material=shape.material;
      refreshInstanceBounds(mesh);
      mesh.receiveShadow=mesh.castShadow=active && key==='near';
    }
    // Draw the expensive sky only where opaque geometry left depth unfilled.
    sky.renderOrder=active?1:-10;
  }

  function update(time,elapsed,light,storm,camera,dawn,nightfall) {
    postLight.day=light;
    postLight.clear=1-storm;
    if(!active) {
      postLight.sun.set(-.63,.39,-.62).normalize();
      postLight.warm=0;
      return;
    }
    const phase=THREE.MathUtils.clamp((time-dawn)/(nightfall-dawn),0,1)*Math.PI;
    const height=Math.sin(phase);
    const sun=uniforms.winterSun.value;
    sun.set(Math.cos(phase),.055+.51*height,.34+.66*height).normalize();
    const warm=1-THREE.MathUtils.smoothstep(height,.02,.71);
    const clear=1-storm;
    postLight.sun.copy(sun);
    postLight.warm=warm;
    uniforms.winterWarm.value=warm;
    uniforms.winterDay.value=light;
    uniforms.winterClear.value=clear;
    // The projected layers repeat together only at a common multiple.
    const windTime=elapsed%500000;
    uniforms.winterWind.value.set(windTime*.0018,windTime*.0004);
    const power=light*clear;
    scene.fog.color.lerp(haze,warm*.46*power);
    sky.material.uniforms.horizon.value.lerp(haze,warm*.67*power);
    sky.material.uniforms.zenith.value.lerp(skyBlue,.6*power);
    daylight.color.lerp(gold,warm*.83*power);
    daylight.intensity+=power*(1.31+warm*.43);
    daylight.shadow.intensity+=power*.22;
    ambient.color.lerp(cold,.83*power);
    ambient.intensity*=1-.28*power;
    scene.environmentIntensity*=1+.32*power;
    // Snap the shadow centre in the light's own plane, independent of camera yaw.
    dir.copy(moon).lerp(sun,light).normalize();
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
  return {uniforms,apply,update,postLight};
}

