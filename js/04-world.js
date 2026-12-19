import * as THREE from 'three';
import { createExtreme, atmosphere, skyLight as winterSky, surfaceLight, iceDepth, iceLight } from './46-extreme.js?v=polar2';
import { loadWinterMaterial, loadWinterEnvironment, prepareWinterMaps } from './43-winter-materials.js?v=snowroads1';

import { waterOutline } from './18-shoreline.js';
import { createVillage, createTerrainClearance } from './19-village.js?v=arrival1';

const TAU = Math.PI * 2;
const START_TIME = 9 * 60;
// One real second advances the shared clock by one game minute.
const DAWN = 6 * 60, NIGHTFALL = 22 * 60;
function fishingTime(seconds) {
  return (START_TIME + seconds) % 1440;
}
const FOG = 0xbbcdd7;
const mapMargin = 145;
const xs = waterOutline.map(([x]) => x);
const zs = waterOutline.map(([, z]) => z);
const area = {
  west: Math.min(...xs) - mapMargin,
  east: Math.max(...xs) + mapMargin,
  north: Math.min(...zs) - mapMargin,
  south: Math.max(...zs) + mapMargin,
};

const banks = waterOutline.map(([x, z], i) => {
  const [nextX, nextZ] = waterOutline[(i + 1) % waterOutline.length];
  const dx = nextX - x;
  const dz = nextZ - z;
  return { x, z, dx, dz, inverseLength: 1 / (dx * dx + dz * dz) };
});

function shoreDistance(x, z) {
  let water = false;
  let closest = Infinity;
  for (const bank of banks) {
    const xOffset = x - bank.x;
    const zOffset = z - bank.z;
    const t = THREE.MathUtils.clamp((xOffset * bank.dx + zOffset * bank.dz) * bank.inverseLength, 0, 1);
    const across = xOffset - t * bank.dx;
    const along = zOffset - t * bank.dz;
    closest = Math.min(closest, across * across + along * along);
    if ((bank.z > z) !== (bank.z + bank.dz > z) && xOffset < bank.dx * zOffset / bank.dz) {
      water = !water;
    }
  }
  return (water ? -1 : 1) * Math.sqrt(closest);
}

function landHeight(x, z, distance, clearance=1) {
  if (distance <= 0) return 0;
  const east = THREE.MathUtils.smoothstep(x, -75, 125);
  const bankSlope = THREE.MathUtils.smoothstep(distance, 0, 84);
  const hillSlope = THREE.MathUtils.smoothstep(distance, 30, 220);
  const banks = 2 + 12 * east + 5 * noise(x * 0.016, z * 0.017);
  const hills = (6 + 24 * east) * noise(x * 0.005 - 4, z * 0.006 + 6);
  // Real, broad snowdrifts in the terrain mesh. Keep their height consistent with player/road placement.
  const drift = THREE.MathUtils.smoothstep(distance, 8, 35) * (.46 * noise(x * .071 + 2, z * .089) + .22 * noise(x * .039, z * .052 - 4));
  // Three spatial scales of snow: low rolling hills, wind-shaped drifts,
  // then smaller crests. Warp the sampling coordinates to avoid repeating ridges.
  const u=x*.84+z*.54, v=-x*.54+z*.84;
  const warp=noise(u*.025+14,v*.029-8);
  const rolling=noise(u*.036+7,v*.043-3);
  const dunes=noise(u*.105+warp*2.7,v*.076-warp*1.6);
  const ripple=noise(u*.21+warp*2.5,v*.137+3);
  const spawnDistance=Math.hypot(x+101.3913,z-3.8571);
  const openCountry=THREE.MathUtils.smoothstep(spawnDistance,70,165);
  const relief=.08+(.27+.68*openCountry)*THREE.MathUtils.smoothstep(rolling,.25,.83)
    +(.16+.48*openCountry)*THREE.MathUtils.smoothstep(dunes,.28,.84)+(.09+.12*openCountry)*ripple;
  const coast=THREE.MathUtils.smoothstep(distance,2,15);
  const baseGain=.58+.42*openCountry;
  return (bankSlope * banks + hillSlope * hills + drift)*baseGain + coast*clearance*relief;
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function hash(x, z) {
  const value = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function noise(x, z) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const u = x - x0;
  const v = z - z0;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const low = THREE.MathUtils.lerp(hash(x0, z0), hash(x0 + 1, z0), a);
  const high = THREE.MathUtils.lerp(hash(x0, z0 + 1), hash(x0 + 1, z0 + 1), a);
  return THREE.MathUtils.lerp(low, high, b);
}

function makeIceTexture() {
  const canvas = document.createElement('canvas');
  const size = 1024;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = randomSequence(83);
  const image = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const sheet = noise(u * 10 + 13, v * 13 - 3);
      const streak = noise(u * 24 + v * 10, v * 73);
      const powder = noise(u * 35 - v * 12, v * 24 + 16);
      const frost = THREE.MathUtils.smoothstep(sheet * 0.60 + powder * 0.40, 0.33, 0.74);
      const mix = frost * 0.92;
      const microFrost = noise(u * 115 + 8, v * 98 - 4);
      const grain = (rng() - 0.5) * 9 + (streak - 0.5) * 12 + (microFrost - 0.5) * 13;
      const index = (y * size + x) * 4;
      image.data[index] = 112 + 128 * mix + grain;
      image.data[index + 1] = 157 + 85 * mix + grain;
      image.data[index + 2] = 173 + 76 * mix + grain;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  function crack(x, y, angle, steps, gain) {
    const points = [[x, y]];
    for (let j = 0; j < steps; j++) {
      angle += (rng() - 0.5) * 0.78;
      const length = 7 + rng() * 15;
      x += Math.cos(angle) * length;
      y += Math.sin(angle) * length * 0.76;
      points.push([x, y]);
      if (gain > 0.5 && j > 1 && j < steps - 2 && rng() < 0.14) {
        crack(x, y, angle + (rng() < 0.5 ? -1 : 1) * (0.45 + rng() * 0.7), 3 + Math.floor(rng() * 6), gain * 0.45);
      }
    }

    const start = points[0];
    const end = points[points.length - 1];
    const gradient = ctx.createLinearGradient(start[0], start[1], end[0], end[1]);
    gradient.addColorStop(0, 'rgba(31, 83, 112, 0)');
    gradient.addColorStop(0.24, `rgba(31, 83, 112, ${0.34 * gain})`);
    gradient.addColorStop(0.66, `rgba(239, 252, 255, ${0.55 * gain})`);
    gradient.addColorStop(1, 'rgba(239, 252, 255, 0)');
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 0.55 + gain * 0.82;
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    for (const [pointX, pointY] of points) ctx.lineTo(pointX, pointY);
    ctx.stroke();
  }

  ctx.lineJoin = 'round';
  for (let i = 0; i < 42; i++) {
    const x = 40 + rng() * (size - 80);
    const y = 40 + rng() * (size - 80);
    crack(x, y, rng() * TAU, 5 + Math.floor(rng() * 16), 0.38 + rng() * 0.62);
  }

  // Air bubbles and tiny windblown snow crystals give the ice a finer scale.
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const radius = 0.4 + rng() * 1.8;
    ctx.fillStyle = 'rgba(231, 247, 255, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.6, radius * 0.65, -0.35, 0, TAU);
    ctx.fill();
    if (radius > 1.4) {
      ctx.strokeStyle = 'rgba(62, 115, 140, 0.14)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }
  }
  ctx.lineWidth = 0.65;
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const length = 5 + rng() * 22;
    ctx.strokeStyle = 'rgba(247, 253, 255, 0.13)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - length * 0.18);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  return texture;
}

// These source scans include baked-in dark hollows (and, in packed snow,
// exposed ground). Under a second set of game lights they look like concrete.
// Preserve their fine variation, but remap their linear albedo to clean snow.
const snowAlbedoGLSL = `
  vec3 cleanSnowAlbedo(vec3 source) {
    float luminance = dot(source, vec3(.2126,.7152,.0722));
    return mix(vec3(.75,.78,.82), vec3(.97,.98,.99),
      smoothstep(.055,.48,luminance));
  }
`;
// World-space, multi-frequency material blend. Distinct non-commensurate
// scales and warped coordinates break repeating motifs without giant textures.
function makeMatteSnow(material,layers,winter,packed=false) {
  material.metalness=0;material.roughness=.98;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,winter);
    shader.uniforms.snowAltColor=packed?layers.freshColor:layers.packedColor;
    shader.uniforms.snowAltNormal=packed?layers.freshNormal:layers.packedNormal;
    shader.uniforms.snowBankColor=layers.bankColor;
    shader.uniforms.snowBankNormal=layers.bankNormal;
    shader.vertexShader='attribute float snowBank; varying vec2 snowWorld; varying float snowEdge;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      snowWorld=position.xz;
      snowEdge=snowBank;
    `);
    shader.fragmentShader=`
      ${surfaceLight}
      uniform sampler2D forestShade;
      varying vec2 snowWorld;
      varying float snowEdge;
      uniform sampler2D snowAltColor;
      uniform sampler2D snowAltNormal;
      uniform sampler2D snowBankColor;
      uniform sampler2D snowBankNormal;
      float snowHash(vec2 p) {
        return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
      }
      float snowNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(snowHash(i),snowHash(i+vec2(1.,0.)),f.x),
          mix(snowHash(i+vec2(0.,1.)),snowHash(i+vec2(1.,1.)),f.x),f.y);
      }
      vec3 snowClean(vec3 c) {
        float lum=dot(c,vec3(.2126,.7152,.0722));
        // Clean white snow with subtle blue ambient shading from actual lighting.
        return mix(vec3(lum)*vec3(.98,1.,1.025),c,.13);
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 sw=snowWorld;
        vec2 warp=vec2(snowNoise(sw*.112+vec2(8.,4.)),snowNoise(sw*.117+vec2(-9.,13.)))-.5;
        vec2 snowUV0=sw*.64+warp*.74;
        vec2 snowUV1=mat2(.80,.60,-.60,.80)*sw*.417+vec2(8.6,3.8)-warp*.83;
        vec2 snowUV2=mat2(.94,-.342,.342,.94)*sw*.87+vec2(6.7,-9.6)+warp*.51;
        float snowBlend=smoothstep(.19,.81,snowNoise(sw*.082)+.17*(snowNoise(sw*.47)-.5));
        float bankBlend=smoothstep(.06,.68,snowEdge)*(.71+.23*snowNoise(sw*.82));
        #ifdef USE_MAP
          vec3 snowA=snowClean(texture2D(map,snowUV0).rgb);
          vec3 snowB=snowClean(texture2D(snowAltColor,snowUV1).rgb);
          vec3 snowC=snowClean(texture2D(snowBankColor,snowUV2).rgb);
          vec3 snowMixColor=mix(mix(snowA,snowB,snowBlend),snowC,bankBlend);
          float snowBroad=.97+.06*snowNoise(sw*.046+vec2(12.,-8.));
          diffuseColor.rgb*=snowMixColor*snowBroad;
        #endif
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor=.94+.06*clamp(roughnessFactor,0.,1.);
      `)
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 n0=texture2D(normalMap,snowUV0).xyz*2.-1.;
          vec3 n1=texture2D(snowAltNormal,snowUV1).xyz*2.-1.;
          vec3 n2=texture2D(snowBankNormal,snowUV2).xyz*2.-1.;
          n1.xy=mat2(.80,-.60,.60,.80)*n1.xy;
          n2.xy=mat2(.94,.342,-.342,.94)*n2.xy;
          vec3 blendedN=mix(mix(n0,n1,snowBlend),n2,bankBlend);
          blendedN.xy*=normalScale*(1.+bankBlend*1.35);
          normal=normalize(tbn*normalize(blendedN));
        #else
          #include <normal_fragment_maps>
        #endif
      `)
      .replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        material.specularColor*=.25;
        material.specularF90*=.25;
      `)
      .replace('#include <opaque_fragment>', `
        #ifdef EXTREME_WINTER
          vec3 viewer=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          outgoingLight=winterFinish(outgoingLight,snowWorld,viewer,1.);
          float canopy=texture2D(forestShade,(snowWorld+vec2(1024.,1152.))/2048.).r;
          outgoingLight*=mix(vec3(1.),vec3(.39,.48,.61),canopy);
        #endif
        #include <opaque_fragment>
      `);
  };
  material.customProgramCacheKey=()=>packed?'snow-multiscale-packed-v1':'snow-multiscale-ground-v1';
  return material;
}

function addLake(scene, texture, snowTexture, winter) {
  const shape = new THREE.Shape(waterOutline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i=0;i<points.count;i++) uv.setXY(i,points.getX(i)/45,points.getZ(i)/45);

  const accumulation = { value: 0, bore: new THREE.Vector3(0,0,0) };
  const skyLight = new THREE.Vector2(1,1);
  accumulation.skyLight=skyLight;
  const layers={frost:{value:texture},snow:{value:snowTexture},pbr:{value:0}};
  const ice=new THREE.MeshStandardMaterial({map:texture,roughness:.67,bumpMap:texture,bumpScale:.017,normalScale:new THREE.Vector2(.42,.42)});
  // World UVs still use 45 m per unit: drilling coordinates do not change.
  // PBR textures are sampled every 3.5 m, macro cracks/frost at the original 45 m scale.
  ice.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,winter);
    shader.uniforms.accumulation=accumulation;
    shader.uniforms.bore={value:accumulation.bore};
    shader.uniforms.iceSky={value:skyLight};
    shader.uniforms.macroFrost=layers.frost;
    shader.uniforms.snowAlbedo=layers.snow;
    shader.uniforms.pbrReady=layers.pbr;
    shader.fragmentShader=surfaceLight+snowAlbedoGLSL+'uniform sampler2D winterFractures; uniform float winterReflect; uniform vec3 bore; uniform float accumulation; uniform vec2 iceSky; uniform sampler2D macroFrost; uniform sampler2D snowAlbedo; uniform float pbrReady;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 lakeWorld = vMapUv * 45.0;
        vec2 offsetFromBore = lakeWorld - bore.xy;
        if(dot(offsetFromBore,offsetFromBore)<bore.z) discard;
        vec2 driftUv=mat2(.79,-.61,.61,.79)*vMapUv*.54+vec2(.34,.63);
        vec3 macro=texture2D(macroFrost,vMapUv).rgb;
        float drift=texture2D(macroFrost,driftUv*vec2(1.2,2.8)).g;
        float sweep=texture2D(macroFrost,driftUv*vec2(.46,5.9)+vec2(.23,.12)).g;
        float powder=smoothstep(.35,.76,macro.g*.57+drift*.31+sweep*.12+accumulation*.28);
        vec3 pbrIce=texture2D(map,lakeWorld/3.5).rgb;
        vec3 pbrSnow=texture2D(snowAlbedo,lakeWorld/1.65).rgb;
        float neutral=dot(pbrIce,vec3(.2126,.7152,.0722));
        vec3 coldIce=mix(pbrIce,vec3(neutral)*vec3(.77,.96,1.16),.68);
        vec3 blueIce=mix(macro*vec3(.86,.95,1.04),coldIce*vec3(.87,.98,1.04),pbrReady*.88);
        // Keep the large existing frost/crack pattern under the detailed material.
        blueIce*=mix(vec3(.82,.88,.92),vec3(1.13),macro.g);
        float glaze=(1.0-powder)*smoothstep(.26,.65,sweep);
        ${iceDepth}
        vec3 crust=mix(blueIce,cleanSnowAlbedo(pbrSnow),powder);
        diffuseColor.rgb*=mix(crust,blueIce*vec3(.82,.92,1.04),glaze*.35);
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(clamp(roughnessFactor,.15,.68),.99,powder);
        #ifdef EXTREME_WINTER
          roughnessFactor=mix(roughnessFactor,.16+.15*pockets,glaze);
        #endif
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,powder*.88));
      `)
      .replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        material.specularColor *= mix(1.,.25,powder);
        material.specularF90 *= mix(1.,.25,powder);
      `)
      .replace('#include <opaque_fragment>', `
        vec3 iceView=normalize(vViewPosition);
        vec3 iceUp=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
        vec3 moonRay=normalize(mat3(viewMatrix)*vec3(-46.,26.,-36.));
        float lunar=max(0.,dot(reflect(-iceView,iceUp),moonRay));
        float grazing=pow(1.0-clamp(dot(iceView,iceUp),0.,1.),4.);
        outgoingLight+=vec3(.41,.64,1.)*iceSky.x*iceSky.y*
          (pow(lunar,48.)*(.012+.075*glaze)*(.3+sweep)+grazing*.008);
        ${iceLight}
        #include <opaque_fragment>
      `);
  };
  const lake=new THREE.Mesh(geometry,ice);
  lake.receiveShadow=true;
  scene.add(lake);
  return {accumulation,ice,layers};
}

function makeSnowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const rng = randomSequence(927);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const drift = noise(u * 17 + v * 5, v * 52) * 0.6 + noise(u * 41 - v * 8, v * 90) * 0.4;
      const grain = (rng() - 0.5) * 9;
      const shade = 220 + drift * 28 + grain;
      const i = (y * size + x) * 4;
      image.data[i] = shade;
      image.data[i + 1] = shade + 2;
      image.data[i + 2] = shade + 5;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  return texture;
}

// A shared height grid with finer cells around the spawn/shore. Split into
// cullable tiles; vertices and normals agree at tile edges. Every moving object
// samples the very same rendered triangles, not a separate analytic approximation.
function terrainAxis(min,max,nearMin,nearMax) {
  const limits=[min,Math.max(min,nearMin),Math.min(max,nearMax),max];
  const axis=[min];
  for(let section=0;section<3;section++){
    const a=limits[section],b=limits[section+1];
    if(b<=a)continue;
    const count=Math.ceil((b-a)/(section===1?1.8:3.8));
    for(let i=1;i<=count;i++)axis.push(a+(b-a)*i/count);
  }
  return axis;
}
function addTerrain(scene, texture, clearance, snowLayers, winter) {
  const gx=terrainAxis(area.west,area.east,-225,15);
  const gz=terrainAxis(area.north,area.south,-125,145);
  const nx=gx.length,nz=gz.length;
  const heights=new Float32Array(nx*nz);
  const coast=new Float32Array(nx*nz);
  const bankWeights=new Float32Array(nx*nz);
  const normals=new Float32Array(nx*nz*3);
  const packedSnow = new THREE.Color(0xe9eff5),freshSnow = new THREE.Color(0xffffff),tint=new THREE.Color();
  const material=makeMatteSnow(new THREE.MeshStandardMaterial({
    vertexColors:true,map:texture,roughness:.98,bumpMap:texture,bumpScale:.004,
  }),snowLayers,winter);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=gx[i],z=gz[j],index=j*nx+i,distance=shoreDistance(x,z);
    coast[index]=distance;
    // Keep the entire ice plane at y=0, including the shoreline transition.
    const bank=distance>1?clearance.bankWeight(x,z)*THREE.MathUtils.smoothstep(distance,1,7):0;
    bankWeights[index]=bank;
    const bankHeight=bank*(.43+.42*noise(x*.24+3,z*.29-7));
    heights[index]=distance<0 ? Math.max(-2,distance*.12-.04)
      : landHeight(x,z,distance,clearance(x,z))+bankHeight-.04;
  }
  const n=new THREE.Vector3();
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const l=Math.max(0,i-1),r=Math.min(nx-1,i+1),t=Math.max(0,j-1),b=Math.min(nz-1,j+1);
    const dx=(heights[j*nx+r]-heights[j*nx+l])/(gx[r]-gx[l]);
    const dz=(heights[b*nx+i]-heights[t*nx+i])/(gz[b]-gz[t]);
    n.set(-dx,1,-dz).normalize().toArray(normals,(j*nx+i)*3);
  }
  const tileSize=32;
  let tileNumber=0;
  for(let row=0;row<nz-1;row+=tileSize)for(let col=0;col<nx-1;col+=tileSize){
    const endX=Math.min(nx-1,col+tileSize),endZ=Math.min(nz-1,row+tileSize);
    // Entirely submerged triangles are invisible and need not be rendered.
    let nearLand=false;
    for(let j=row;j<=endZ&&!nearLand;j++)for(let i=col;i<=endX;i++)
      if(coast[j*nx+i]>-6){nearLand=true;break;}
    if(!nearLand)continue;
    const columns=endX-col+1,rows=endZ-row+1,count=columns*rows;
    const positions=new Float32Array(count*3),uvs=new Float32Array(count*2),colors=new Float32Array(count*3),ns=new Float32Array(count*3);
    const snowBanks=new Float32Array(count);
    const indices=[];
    for(let j=row;j<=endZ;j++)for(let i=col;i<=endX;i++){
      const a=(j-row)*columns+i-col,k=j*nx+i,x=gx[i],z=gz[j];
      positions.set([x,heights[k],z],a*3);
      snowBanks[a]=bankWeights[k];
      ns.set(normals.subarray(k*3,k*3+3),a*3);
      uvs.set([x/27,z/27],a*2);
      tint.copy(packedSnow).lerp(freshSnow,.42+.40*noise(x*.10,z*.11)+.16*noise(x*.027,z*.031));
      tint.toArray(colors,a*3);
      if(i<endX&&j<endZ&&Math.max(coast[k],coast[k+1],coast[k+nx],coast[k+nx+1])>-6){
        const b=a+1,c=a+columns,d=c+1;
        indices.push(a,c,b,b,c,d);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(ns,3));
    geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geometry.setAttribute('snowBank',new THREE.BufferAttribute(snowBanks,1));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const snow=new THREE.Mesh(geometry,material);
    snow.name=tileNumber++?'Снежный покров — сектор':'Снежный покров';
    snow.userData.snowTerrain=true;
    snow.receiveShadow=true;
    snow.castShadow=true;
    scene.add(snow);
  }
  function interval(axis,x) {
    let a=0,b=axis.length-1;
    while(b-a>1){const mid=(a+b)>>1;if(axis[mid]<=x)a=mid;else b=mid;}
    return a;
  }
  const heightAt=(x,z)=>{
    x=THREE.MathUtils.clamp(x,gx[0],gx[nx-1]);z=THREE.MathUtils.clamp(z,gz[0],gz[nz-1]);
    const col=interval(gx,x),row=interval(gz,z);
    const u=(x-gx[col])/(gx[col+1]-gx[col]),v=(z-gz[row])/(gz[row+1]-gz[row]);
    const k=row*nx+col,a=heights[k],b=heights[k+1],c=heights[k+nx],d=heights[k+nx+1];
    return u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u);
  };
  const surfaceHeight=(x,z)=>shoreDistance(x,z)<=0?0:Math.max(0,heightAt(x,z)+.04);
  return {terrainHeight:heightAt,surfaceHeight,ground:material};
}

function makePineGeometry(snow, distant) {
  const nearTiers = [[0.11, 0.45, 0.235], [0.30, 0.39, 0.190], [0.47, 0.34, 0.144], [0.63, 0.29, 0.103], [0.77, 0.24, 0.065]];
  const farTiers = [[0.12, 0.52, 0.224], [0.39, 0.45, 0.161], [0.66, 0.35, 0.093]];
  const snowRows = distant
    ? [[0.22, 0.95], [0.56, 0.63], [1.03, 0.029]]
    : [[0.22, 0.94], [0.33, 0.83], [0.56, 0.63], [0.83, 0.30], [1.03, 0.029]];
  const greenRows = distant
    ? [[0.00, 0.54], [0.09, 1.00], [0.53, 0.57], [1.00, 0.012]]
    : [[0.00, 0.54], [0.09, 1.00], [0.22, 0.87], [0.53, 0.59], [0.83, 0.25], [1.00, 0.012]];
  const tiers = distant ? farTiers : nearTiers;
  const rows = snow ? snowRows : greenRows;
  const segments = distant ? 7 : 12;
  const position = [];
  const index = [];

  for (let tier = 0; tier < tiers.length; tier++) {
    const [base, height, maximum] = tiers[tier];
    for (let row = 0; row < rows.length; row++) {
      const [rise, scale] = rows[row];
      for (let column = 0; column < segments; column++) {
        const angle = column / segments * TAU + tier * 0.27;
        const wave = Math.cos(angle * 3 + tier * 1.9) * 0.06 + Math.sin(angle * 5 - tier) * (snow ? 0.055 : 0.105);
        const r = maximum * scale * (1 + wave);
        const scallop = row < 3 ? (snow ? 0.07 : 0.09) * Math.sin(angle * 3 + tier * 2.4) : 0;
        position.push(Math.cos(angle) * r + tier * 0.002, base + height * (rise + scallop), Math.sin(angle) * r);
        if (row === rows.length - 1) continue;
        const offset = tier * rows.length * segments + row * segments;
        const current = offset + column;
        const next = offset + ((column + 1) % segments);
        index.push(current, current + segments, next, next, current + segments, next + segments);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function addPineGroup(scene, trees, distant, castShadow) {
  if (trees.length === 0) return;
  const pineMaterial = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  const snowMaterial = new THREE.MeshStandardMaterial({ roughness: 0.89 });
  const pines = new THREE.InstancedMesh(makePineGeometry(false, distant), pineMaterial, trees.length);
  const tops = new THREE.InstancedMesh(makePineGeometry(true, distant), snowMaterial, trees.length);
  const trunkGeometry = new THREE.CylinderGeometry(0.023, 0.038, 0.39, 6);
  trunkGeometry.translate(0, 0.17, 0);
  const trunks = new THREE.InstancedMesh(trunkGeometry, new THREE.MeshStandardMaterial({ color: 0x544941, roughness: 1 }), trees.length);
  const pose = new THREE.Object3D();

  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i];
    pose.position.set(tree.x, tree.y, tree.z);
    pose.rotation.set(tree.lean, tree.turn, tree.lean * 0.23);
    pose.scale.set(tree.height * tree.width, tree.height, tree.height * tree.width);
    pose.updateMatrix();
    pines.setMatrixAt(i, pose.matrix);
    tops.setMatrixAt(i, pose.matrix);
    trunks.setMatrixAt(i, pose.matrix);
    pines.setColorAt(i, tree.color);
    tops.setColorAt(i, tree.snow);
  }
  pines.userData.crown = 'needles';
  tops.userData.crown = distant ? 'far' : 'near';
  pines.castShadow = castShadow;
  trunks.castShadow = castShadow;
  // Bounds cover all trees, including those restored by a higher preset.
  for (const mesh of [pines, tops, trunks]) {
    mesh.computeBoundingSphere();
    mesh.userData.treeCount = trees.length;
  }
  scene.add(pines, tops, trunks);
}

function addForest(scene, village, surfaceHeight) {
  const rng = randomSequence(28);
  const trees = [[], []];
  const dark = new THREE.Color(0x253b39);
  const evergreen = new THREE.Color(0x63725d);
  const snow = new THREE.Color(0x97adb2);
  const fresh = new THREE.Color(0xd9e4e9);

  for (let attempt = 0; attempt < 14000; attempt++) {
    const x = THREE.MathUtils.lerp(area.west, area.east, rng());
    const z = THREE.MathUtils.lerp(area.north, area.south, rng());
    const distance = shoreDistance(x, z);
    if (distance < 7 || distance > 140) continue;
    const woods = noise(x * 0.023 + 9, z * 0.015) + (x > 0 ? 0.15 : -0.12);
    if (woods < 0.34 + 0.37 * rng()) continue;
    const group = distance < 42 && rng() < 0.32 ? 0 : 1;
    if (trees[group].length >= (group ? 1350 : 400)) continue;
    trees[group].push({
      x,
      y: surfaceHeight(x, z) - 0.14,
      z,
      height: 3 + 11 * rng() ** 1.6,
      width: 0.65 + rng() * 0.5,
      turn: rng() * TAU,
      lean: (rng() - 0.5) * 0.12,
      color: dark.clone().lerp(evergreen, rng()),
      snow: snow.clone().lerp(fresh, 0.21 + rng() * 0.69),
    });
  }

  const outsideVillage = tree => !village.clearsTree(tree.x, tree.z, tree.height * tree.width * .24);
  const patches = new Map();
  for (const tree of trees[0].filter(outsideVillage)) {
    const key = `${Math.floor(tree.x / 170)},${Math.floor(tree.z / 170)}`;
    if (!patches.has(key)) patches.set(key, []);
    patches.get(key).push(tree);
  }
  for (const patch of patches.values()) addPineGroup(scene, patch, false, true);
  const distantTrees = trees[1].filter(outsideVillage);
  if (distantTrees.length) addPineGroup(scene, distantTrees, true, false);
}

function addShoreDetails(scene, village, surfaceHeight) {
  const rng = randomSequence(139);
  let roots = [];
  for (let i = 0; i < 9000 && roots.length < 840; i++) {
    const x = THREE.MathUtils.lerp(area.west, area.east, rng());
    const z = THREE.MathUtils.lerp(area.north, area.south, rng());
    const distance = shoreDistance(x, z);
    if (distance < 0.5 || distance > 23 || noise(x * 0.11, z * 0.11) < 0.46) continue;
    roots.push([x, surfaceHeight(x, z), z]);
  }
  roots = roots.filter(([x, , z]) => !village.clearsTree(x, z, .8));
  const reeds = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.008, 0.019, 1, 3, 1),
    new THREE.MeshStandardMaterial({ color: 0x8a775d, roughness: 1 }),
    roots.length * 3
  );
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0x9fabae, roughness: 0.94 }),
    Math.floor(roots.length / 9)
  );
  const drifts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2),
    new THREE.MeshStandardMaterial({ color: 0xe3edf4, roughness: 0.93 }), Math.floor(roots.length / 4));
  drifts.receiveShadow = true;
  const form = new THREE.Object3D();
  for (const [i, root] of roots.entries()) {
    const [x, y, z] = root;
    for (let stalk = 0; stalk < 3; stalk++) {
      const height = 0.21 + rng() * 0.95;
      form.position.set(x + rng() * 0.3, y + height / 2, z + rng() * 0.3);
      form.rotation.set(rng() * 0.31, rng() * TAU, rng() * 0.38 - 0.19);
      form.scale.set(1, height, 1);
      form.updateMatrix();
      reeds.setMatrixAt(i * 3 + stalk, form.matrix);
    }
    if ((i + 1) % 4 === 0) {
      form.position.set(x, y - 0.035, z);
      form.rotation.set(0, -0.37 + rng() * 0.55, 0);
      form.scale.set(0.36 + rng() * 1.4, 0.08 + rng() * 0.23, 0.44 + rng() * 1.9);
      form.updateMatrix();
      drifts.setMatrixAt(Math.floor(i / 4), form.matrix);
    }
    if ((i + 1) % 9 !== 0) continue;
    form.position.set(x, y, z);
    form.rotation.set(rng() * 0.3, rng() * TAU, rng() * 0.4);
    form.scale.set(0.3 + rng() * 1.05, 0.22 + rng() * 0.4, 0.38 + rng() * 0.96);
    form.updateMatrix();
    rocks.setMatrixAt(Math.floor(i / 9), form.matrix);
  }
  scene.add(reeds, rocks, drifts);
}

function addSkyReflections(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const sky = context.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#7496bc');
  sky.addColorStop(.29, '#a8c2d6');
  sky.addColorStop(.49, '#e0e9ee');
  sky.addColorStop(.53, '#a0b6c5');
  sky.addColorStop(1, '#647987');
  context.fillStyle = sky;
  context.fillRect(0, 0, 256, 128);
  const glow = context.createRadialGradient(55, 47, 0, 55, 47, 29);
  glow.addColorStop(0, '#fff5df');
  glow.addColorStop(1, 'rgba(243, 212, 179, 0)');
  context.fillStyle = glow;
  context.fillRect(20, 10, 82, 75);
  const reflection = new THREE.CanvasTexture(canvas);
  reflection.colorSpace = THREE.SRGBColorSpace;
  reflection.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = reflection;
  scene.environmentIntensity = .27;
}

function addSky(scene) {
  const color = (hex) => new THREE.Color(hex);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      horizon: { value: color(0xd4e1e8) },
      zenith: { value: color(0x8cabc0) },
      bank: { value: color(0xc6d7e1) },
      glowStrength: { value: 1 },
      night: { value: 0 },
      weather: { value: 0 },
      drift: { value: 0 },
    }]),
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      ${atmosphere}
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 bank;
      uniform vec3 fogColor;
      uniform float glowStrength;
      uniform float night;
      uniform float weather;
      uniform float drift;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec3 ray = normalize(direction);
        float elevation = max(ray.y, 0.0);
        float gradient = smoothstep(0.02, 0.75, elevation);
        vec3 sky = mix(horizon, zenith, gradient);
        #ifdef EXTREME_WINTER
          ${winterSky}
        #else
        vec2 cloudPlane = ray.xz / (0.23 + elevation) * 2.65 + vec2(drift, drift * .22);
        float broad = noise(cloudPlane * .74) * .67 + noise(cloudPlane * 1.37 + 2.2) * .33;
        float cloud = noise(cloudPlane) * .47 + noise(cloudPlane * 2.14) * .26
                    + noise(cloudPlane * 4.37) * .16 + noise(cloudPlane * 8.15) * .11;
        float coverage = smoothstep(.34, .70, cloud * .74 + broad * .26) * smoothstep(.01, .18, elevation);
        sky = mix(sky, bank * mix(.54, 1.23, broad), coverage * (1.0 - weather * .83));
        float glow = max(0.0, dot(ray, normalize(vec3(-0.63, 0.39, -0.62))));
        float litCloud = mix(.48, 1.0, 1.0 - coverage);
        sky += vec3(.30, .203, .124) * pow(glow, 11.0) * glowStrength * litCloud * smoothstep(.0, .08, elevation);
        sky += vec3(1.14, .96, .74) * pow(glow, 384.0) * glowStrength * .37 * litCloud;
        #endif
        // Skip the stars and aurora in full daylight.
        if (night > 0.) {
        // Fixed celestial directions avoid stars swimming as the camera moves.
        vec3 moonDirection = normalize(vec3(-46.0, 26.0, -36.0));
        float moonDistance = length(ray - moonDirection);
        float clearSky = (1.0 - coverage) * (1.0 - weather);
        float moonDisc = 1.0 - smoothstep(.0080, .0093, moonDistance);
        float halo = exp(-moonDistance * 31.0) * .042 + exp(-moonDistance * 7.0) * .006;
        halo += .006 * exp(-abs(moonDistance-.098)*140.0);
        moonDisc *= .62 + .38 * noise(ray.xz * 420.);
        // Thin moving curtains low in the northern sky, obscured by clouds.
        float north = smoothstep(.05,.75,ray.z);
        vec2 curtain = vec2(ray.x * 5.0 + drift * .28, drift * .42);
        float fold = noise(curtain) * .18 + noise(curtain * 2.7) * .035;
        float h = elevation - .085 - fold;
        float veil = smoothstep(-.018,.019,h) * exp(-max(h,0.) * 10.);
        float shafts = noise(vec2(ray.x * 102. - h * 6. + drift,drift*.75));
        sky += mix(vec3(.012,.098,.069),vec3(.039,.026,.097),smoothstep(.0,.17,h))
          * veil * (.28 + shafts * .72) * north * clearSky * night;
        sky += vec3(.64, .75, .94) * (moonDisc * 1.8 + halo) * night * clearSky;
        // A spherical grid uses longitude/latitude rather than a stretched horizon plane.
        vec2 starUv = vec2(atan(ray.z, ray.x) / 6.2831853 + .5, asin(clamp(ray.y, -1.0, 1.0)) / 3.1415927 + .5);
        vec2 starGrid = starUv * vec2(760.0, 380.0);
        vec2 cell = floor(starGrid);
        vec2 offset = vec2(hash(cell + 17.0), hash(cell + 43.0));
        float star = 1.0 - smoothstep(.035, .16, length(fract(starGrid) - (.2 + offset * .6)));
        float rare = step(.995, hash(cell));
        sky += vec3(.48, .57, .72) * star * rare * night * clearSky
          * smoothstep(.04, .25, elevation);
        }
        sky = mix(sky, horizon, weather * (.92 - elevation * .09));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float horizonHaze = 1.0 - smoothstep(.018, .21, elevation);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(horizonHaze * .75, smoothstep(.60, .985, weather)));
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), material);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}

function addLighting(scene) {
  const ambient = new THREE.HemisphereLight(0xe5efff, 0x91acbc, 1.75);
  const daylight = new THREE.DirectionalLight(0xffe8cb, 1.95);
  daylight.position.set(-34, 39, -22);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(2048, 2048);
  daylight.shadow.camera.left = -35;
  daylight.shadow.camera.right = 35;
  daylight.shadow.camera.top = 35;
  daylight.shadow.camera.bottom = -35;
  daylight.shadow.camera.near = 0.5;
  daylight.shadow.camera.far = 119;
  daylight.shadow.normalBias = 0.034;
  daylight.shadow.bias = -0.00027;
  daylight.shadow.radius = 4;
  daylight.shadow.intensity = 0.53;
  scene.add(ambient, daylight, daylight.target);
  return { ambient, daylight };
}

function addSnowfall(scene) {
  const rng = randomSequence(10263);
  const count = 7900;
  const offsets = new Float32Array(count * 3);
  const variation = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    offsets.set([rng() * 44, rng() * 10, rng() * 44], i * 3);
    variation.set([rng(), rng(), rng()], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(offsets, 3));
  geometry.setAttribute('variation', new THREE.BufferAttribute(variation, 3));
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    cameraOrigin: { value: new THREE.Vector3() },
    windTravel: { value: new THREE.Vector2() },
    wind: { value: new THREE.Vector2() },
    weather: { value: 0 },
    density: { value: 0.2 },
    illumination: { value: 1 },
    fallTime: { value: 0 },
    elapsed: { value: 0 },
    pixelScale: { value: 540 },
  }]);
  const flakes = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, toneMapped: false, uniforms,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 variation;
      uniform vec3 cameraOrigin;
      uniform vec2 windTravel;
      uniform vec2 wind;
      uniform float weather;
      uniform float density;
      uniform float fallTime;
      uniform float elapsed;
      uniform float pixelScale;
      varying vec2 streakAxis;
      varying float strength;
      varying float shape;
      void main() {
        float phase = variation.z * 37.51;
        float flutter = sin(elapsed * (1.9 + variation.y) + phase);
        vec2 travel = windTravel * (.51 + .82 * variation.x) + vec2(flutter, sin(phase + elapsed)) * (.12 + .36 * weather);
        vec2 ground = cameraOrigin.xz + mod(position.xz + travel - cameraOrigin.xz + 22.0, 44.0) - 22.0;
        float lower = cameraOrigin.y - 1.9;
        float height = lower + mod(position.y - lower - fallTime * (.52 + 1.33 * variation.y), 10.0);
        vec4 mvPosition = modelViewMatrix * vec4(ground.x, height, ground.y, 1.0);
        vec3 viewWind = (viewMatrix * vec4(wind.x, -1.8, wind.y, 0.0)).xyz;
        streakAxis = normalize(viewWind.xy + vec2(.0001, -.0001));
        shape = weather * smoothstep(.29, .84, variation.y);
        float depth = -mvPosition.z;
        float border = 1.0 - smoothstep(16.0, 22.0, max(abs(ground.x - cameraOrigin.x), abs(ground.y - cameraOrigin.z)));
        strength = smoothstep(0.2, 0.78, depth) * border * (.48 + .51 * variation.y);
        strength *= 1.0 - smoothstep(density, density + .13, variation.z);
        float flakeSize = (.018 + variation.x * variation.x * .073) * (1.0 + shape * 2.3);
        gl_PointSize = clamp(pixelScale * flakeSize / max(depth, .45), 1.2, 38.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float illumination;
      varying vec2 streakAxis;
      varying float strength;
      varying float shape;
      void main() {
        vec2 point = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) - .5;
        vec2 rotated = vec2(dot(point, streakAxis), dot(point, vec2(-streakAxis.y, streakAxis.x)));
        rotated.y *= 1.0 + shape * 2.8;
        float flake = 1.0 - smoothstep(.054, .48, length(rotated));
        float alpha = strength * flake;
        if (alpha < .012) discard;
        gl_FragColor = vec4(vec3(.79, .87, 1.0) * illumination, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  }));
  flakes.frustumCulled = false;
  scene.add(flakes);
  const updateSnow = (dt, camera, storm, snowfall, time, light) => {
    uniforms.illumination.value = .12 + .88 * light;
    const gust = 1 + (storm * (.74 + .18 * Math.sin(time * .65) + .07 * Math.sin(time * 1.78))) * 18;
    uniforms.wind.value.set(gust, gust * (.29 + .075 * Math.sin(time * .14)));
    uniforms.windTravel.value.addScaledVector(uniforms.wind.value, dt);
    uniforms.fallTime.value += dt * (.65 + storm * 1.46);
    uniforms.elapsed.value = time;
    uniforms.density.value = snowfall ** 1.45;
    uniforms.weather.value = storm;
    uniforms.cameraOrigin.value.copy(camera.position);
  };
  return {
    updateSnow,
    setSnowAmount(percent) {
      flakes.visible = percent > 0;
      geometry.setDrawRange(0, Math.round(count * percent / 100));
    },
    setViewportHeight(height) { uniforms.pixelScale.value = height * .72; },
  };
}

export function createWorld(scene) {
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.FogExp2(FOG, 0.0015);
  const sky = addSky(scene);
  const winter = {};
  const { ambient, daylight } = addLighting(scene);

  addSkyReflections(scene);
  const frostTexture = makeIceTexture();
  const snowTexture = makeSnowTexture();
  let environment = scene.environment;
  const clearance=createTerrainClearance();
  const snowLayers={freshColor:{value:snowTexture},packedColor:{value:snowTexture},bankColor:{value:snowTexture},
    freshNormal:{value:null},packedNormal:{value:null},bankNormal:{value:null}};
  const { terrainHeight, surfaceHeight, ground } = addTerrain(scene, snowTexture, clearance, snowLayers, winter);
  const { accumulation: snowCover, ice, layers } = addLake(scene, frostTexture, snowTexture, winter);
  const village = createVillage(scene, surfaceHeight, terrainHeight);
  const packedSurfaces=['Дороги Мумарихи','Расчищенная парковка'].map(name=>scene.getObjectByName(name)).filter(Boolean);
  for(const mesh of packedSurfaces){
    const points=mesh.geometry.attributes.position,uv=new Float32Array(points.count*2);
    for(let i=0;i<points.count;i++){uv[i*2]=points.getX(i)/2.5;uv[i*2+1]=points.getZ(i)/2.5;}
    mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    mesh.geometry.setAttribute('snowBank',new THREE.BufferAttribute(new Float32Array(points.count),1));
    // Keep the tracks visible but do not multiply the snow scan by asphalt-dark tints.
    const colors=mesh.geometry.attributes.color;
    for(let i=0;colors&&i<colors.count;i++){
      colors.setXYZ(i,
        THREE.MathUtils.lerp(colors.getX(i),1,.25),
        THREE.MathUtils.lerp(colors.getY(i),1,.25),
        THREE.MathUtils.lerp(colors.getZ(i),1,.25));
    }
    if(colors)colors.needsUpdate=true;
    makeMatteSnow(mesh.material,snowLayers,winter,true);
  }
  const materialState = new Map([
    [ice,{fallback:frostTexture,maps:null,scale:.42}],
    [ground,{fallback:snowTexture,maps:null,scale:.25}],
    ...packedSurfaces.map(mesh=>[mesh.material,{fallback:null,maps:null,scale:.11}])
  ]);
  let materialDetail=true, materialFiltering=8, reflectionsEnabled=true;
  function refreshMaterialSettings(){
    for(const ref of Object.values(snowLayers)){
      const tex=ref.value;if(tex&&tex.anisotropy!==materialFiltering){tex.anisotropy=materialFiltering;tex.needsUpdate=true;}
    }
    for(const [mat,state] of materialState){
      const maps=state.maps;
      const normal=materialDetail&&maps?maps.normalMap:null;
      const bump=materialDetail&&!maps?state.fallback:null;
      if(mat.normalMap!==normal||mat.bumpMap!==bump){
        mat.normalMap=normal;mat.bumpMap=bump;mat.needsUpdate=true;
      }
      for(const tex of [mat.map,mat.normalMap,mat.roughnessMap,mat.bumpMap]){
        if(tex&&tex.anisotropy!==materialFiltering){tex.anisotropy=materialFiltering;tex.needsUpdate=true;}
      }
    }
  }
  function applyPbr(mat,maps){
    const state=materialState.get(mat);
    state.maps=maps;
    mat.map=maps.map;
    mat.roughnessMap=maps.roughnessMap;
    mat.roughness=1;
    mat.normalScale.set(state.scale,state.scale);
    mat.needsUpdate=true;
    refreshMaterialSettings();
  }
  // The scene remains playable with its old materials if any asset cannot load.
  // The three sets arrive independently; failed downloads never prevent game startup.
  Promise.allSettled(['fresh','packed','bank'].map(loadWinterMaterial)).then(results=>{
    const maps=results.map(result=>result.status==='fulfilled'?result.value:null);
    const fresh=maps[0]||maps[1]||maps[2],packed=maps[1]||fresh,bank=maps[2]||fresh;
    if(!fresh){console.warn('New snow material unavailable, using procedural snow');return;}
    const names=['fresh','packed','bank'];
    [fresh,packed,bank].forEach((m,i)=>{
      snowLayers[names[i]+'Color'].value=m.map;
      snowLayers[names[i]+'Normal'].value=m.normalMap;
    });
    applyPbr(ground,prepareWinterMaps(fresh,27/1.65));
    layers.snow.value=fresh.map;
    for(const mesh of packedSurfaces)applyPbr(mesh.material,prepareWinterMaps(packed,2));
    refreshMaterialSettings();
  });
  loadWinterMaterial('ice').then(maps=>{
    prepareWinterMaps(maps,1,45/3.5);
    applyPbr(ice,maps);
    layers.pbr.value=1;
  }).catch(error=>console.warn('Ice material unavailable',error));
  // Don't fetch and decode the 22 MB environment on presets without reflections.
  let hdrRequested = false;
  function enableEnvironment() {
    if (hdrRequested) return;
    hdrRequested = true;
    loadWinterEnvironment().then(texture => {
      const fallback = environment;
      environment = texture;
      if (reflectionsEnabled) scene.environment = environment;
      fallback.dispose();
    }).catch(error => {
      hdrRequested = false;
      console.warn('Winter HDR unavailable; using procedural sky reflections', error);
    });
  }

  // The packed exit leads from the square (538,222) to (541,216).
  const spawnX = (537.45 - 590.64) * (3 / 1.38);
  const spawnZ = (224.20 - 223.2) * (3 / 1.40);
  const parkingYaw = Math.atan2(3 / 1.38, -6 / 1.40);

  addForest(scene, village, surfaceHeight);
  addShoreDetails(scene, village, surfaceHeight);
  const { updateSnow, setSnowAmount, setViewportHeight } = addSnowfall(scene);
  const forest = scene.children.filter(mesh => mesh.userData.treeCount);
  const extreme = createExtreme(scene,sky,daylight,ambient,forest,randomSequence(2958));
  Object.assign(winter,extreme.uniforms);
  let minFog = 0;

  // Only called on load or when changing a setting. Camera turns never rebuild geometry.
  function applyGraphics(options) {
    const { shadows, distance, trees, snow, reflections, detail, filtering } = options;
    extreme.apply(options,materialState.keys());
    daylight.castShadow = shadows > 0;
    const shadow = daylight.shadow;
    if (shadow.map && (!shadows || shadow.mapSize.x !== shadows)) {
      shadow.map.dispose();
      shadow.map = null;
    }
    if (shadows) shadow.mapSize.set(shadows, shadows);
    sky.scale.setScalar(distance / 2000);
    minFog = distance < 2000 ? 2.1 / distance : 0;
    reflectionsEnabled=Boolean(reflections);
    if (reflectionsEnabled) enableEnvironment();
    scene.environment = reflectionsEnabled ? environment : null;
    setSnowAmount(snow);
    for (const mesh of forest) {
      mesh.count = Math.round(mesh.userData.treeCount * trees / 100);
      mesh.visible = mesh.count > 0 && !(options.extreme && mesh.userData.crown === 'needles');
    }
    materialDetail=Boolean(detail);
    materialFiltering=filtering;
    refreshMaterialSettings();
  }
  let weatherRandom = randomSequence(84508);
  let networkClock = null;
  let clockShift = 0;
  const morning = new THREE.Color(0xcbd9eb);
  const day = new THREE.Color(0xe0ebf5);
  const zenith = new THREE.Color(0x688eb1);
  const highSky = new THREE.Color(0x96b9d3);
  const snowSky = new THREE.Color(0xbeccd8);
  const stormFog = new THREE.Color(0xdce6f0);
  const clearFog = new THREE.Color(FOG);
  const warmDay = new THREE.Color(0xffeedb);
  const stormDay = new THREE.Color(0xcbdbeb);
  const twilight = new THREE.Color(0xc0a3a6);
  const sunsetLight = new THREE.Color(0xffbb81);
  const nightSky = new THREE.Color(0x050b18);
  const nightHaze = new THREE.Color(0x172638);
  const nightStorm = new THREE.Color(0x101c2a);
  const nightLight = new THREE.Color(0x9bb6df);
  const dayAmbient = new THREE.Color(0xe5efff);
  const dayGround = new THREE.Color(0x91acbc);
  let elapsed = 0;
  let storm = 0;
  let snowfall = 0.17;
  let snowOverride = null;
  let visibility = 1100;
  let stormAt;
  let stormUntil;
  let time = START_TIME;
  let light = 1;

  function planStorm(wait, base = elapsed) {
    stormAt = base + wait;
    stormUntil = stormAt + 30 + weatherRandom() * 17;
  }

  function reset() {
    weatherRandom = randomSequence(84508);
    elapsed = 0;
    storm = 0;
    snowfall = 0.17;
    visibility = 1100;
    snowCover.value = 0;
    time = START_TIME;
    light = 1;
    planStorm(600);
  }
  reset();

  function updateWeather(dt, camera) {
    const nextElapsed = networkClock
      ? networkClock.elapsed + (performance.now() - networkClock.receivedAt) / 1000
      : elapsed + dt;
    // A server restart starts a new shared world. Small packet jitter never rewinds it.
    if (networkClock && nextElapsed < elapsed - 10) reset();
    elapsed = Math.max(elapsed, nextElapsed);
    while (elapsed > stormUntil + 12) {
      planStorm(600, stormAt);
    }
    const entry = THREE.MathUtils.smoothstep(elapsed, stormAt, stormAt + 10);
    const exit = THREE.MathUtils.smoothstep(elapsed, stormUntil - 6, stormUntil + 12);
    storm = entry * (1 - exit);
    const flurry = THREE.MathUtils.smoothstep(0.55 * Math.sin(elapsed * 0.107 - 1.23) +
      0.45 * Math.sin(elapsed * 0.037 - 0.29), 0.25, 0.84);
    snowfall = Math.min(1, .17 + flurry * .64 + storm * .86);
    if(snowOverride!==null){snowfall=snowOverride;storm=THREE.MathUtils.smoothstep(snowfall,.65,1);}
    const laying = THREE.MathUtils.smoothstep(snowfall, .28, 1);
    const change = dt * (laying * .031 - (1 - laying) * .0028);
    snowCover.value = THREE.MathUtils.clamp(snowCover.value + change, 0, 1);
    time = fishingTime(elapsed + clockShift);
    const sunrise = THREE.MathUtils.smoothstep(time, DAWN - 30, DAWN + 30);
    const sunset = THREE.MathUtils.smoothstep(time, NIGHTFALL - 30, NIGHTFALL + 30);
    light = sunrise * (1 - sunset);
    const darkness = 1 - light;
    snowCover.skyLight.set(darkness * darkness, 1 - storm);
    const dusk = 4 * (sunrise * (1 - sunrise) + sunset * (1 - sunset)) * (1 - storm);
    const uniforms = sky.material.uniforms;
    scene.fog.color.copy(clearFog).lerp(nightHaze, darkness).lerp(stormFog, storm * light).lerp(nightStorm, storm * darkness);
    uniforms.horizon.value.copy(morning).lerp(day, light).lerp(nightHaze, darkness).lerp(twilight, dusk * 0.44).lerp(scene.fog.color, storm);
    uniforms.zenith.value.copy(zenith).lerp(highSky, light).lerp(snowSky, storm).lerp(nightSky, darkness);
    uniforms.bank.value.copy(day).lerp(nightHaze, darkness).lerp(nightStorm, darkness * storm);
    uniforms.glowStrength.value = light * (1 - .94 * storm);
    uniforms.night.value = darkness * darkness;
    uniforms.weather.value = storm;
    uniforms.drift.value = elapsed * .009;
    scene.fog.density = .00155 + darkness * .0013 + snowfall ** 2 * .006 + storm ** 2.3 * .114;
    visibility = Math.round(1.59 / scene.fog.density);
    scene.fog.density = Math.max(minFog, scene.fog.density);
    daylight.color.copy(warmDay).lerp(stormDay, storm).lerp(nightLight, darkness);
    daylight.color.lerp(sunsetLight, dusk * .58);
    daylight.intensity = (0.19 + 1.82 * light) * (1 - .77 * storm);
    daylight.shadow.intensity = (0.42 + 0.18 * light) * (1 - .78 * storm);
    ambient.intensity = (.19 + 1.8 * light) * (1 - .25 * storm);
    ambient.color.setHex(0x779aca).lerp(dayAmbient, light);
    ambient.groundColor.setHex(0x25364e).lerp(dayGround, light);
    // The daylight HDR never becomes a bright daytime sky at night; weather/clock still control power.
    scene.environmentIntensity = (.002 + .23 * light) * (1 - .62 * storm);
    const x = Math.round(camera.position.x * 2) / 2;
    const z = Math.round(camera.position.z * 2) / 2;
    daylight.target.position.set(x, 0, z);
    daylight.position.set(x - 46, 26 + light * 19, z - 36);
    extreme.update(time,elapsed,light,storm,camera,DAWN,NIGHTFALL);
    updateSnow(dt, camera, storm, snowfall, elapsed, light);
  }

 function canFit(x, z, halfWidth, halfDepth = 0, yaw = 0) {
    return x > area.west + 18 && x < area.east - 18 && z > area.north + 18 && z < area.south - 18 &&
      !village.blocks(x, z, halfWidth, halfDepth, yaw);
  }

  function advanceFootprint(x, z, nextX, nextZ, halfWidth, halfDepth = 0, yaw = 0, turn = 0) {
    const dx = nextX - x;
    const dz = nextZ - z;
    const sweep = Math.hypot(dx, dz) + Math.hypot(halfWidth, halfDepth) * Math.abs(turn);
    const steps = Math.max(1, Math.ceil(sweep / .22));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!canFit(x + dx * t, z + dz * t, halfWidth, halfDepth, yaw + turn * t)) return (i - 1) / steps;
    }
    return 1;
  }

 function canStretchRope(x, z, endX, endZ) {
    return !village.blocksRope(x, z, endX, endZ);
  }

  return {
    applyGraphics, setViewportHeight, postLight:extreme.postLight,
    reset,
    get snowOverride(){return snowOverride;},
    setSnowOverride(value){snowOverride=Number.isFinite(value)?THREE.MathUtils.clamp(value,0,1):null;},
    setNetworkClock(value, shift = 0) {
      clockShift = Number.isFinite(shift) ? shift : 0;
      if (Number.isFinite(value) && value >= 0) networkClock = { elapsed: value, receivedAt: performance.now() };
    },
    get state() {
      const night = time >= NIGHTFALL || time < DAWN;
      const kind = storm > 0.55 ? 'storm' : night ? 'night' : 'clear';
      return {
        storm,
        snowfall,
        visibility,
        light,
        night,
        kind,
        label: kind === 'storm' ? `Метель, видимость ${visibility} м` : snowfall > .56 ? 'Сильный снегопад' : storm > .13 ? 'Снег усиливается' : night ? 'Ночной снег' : 'Лёгкий снег',
        time: Math.floor(time),
      };
    },
    canWalk(x, z) { return canFit(x, z, .34); },
    canWalkPath(x, z, nextX, nextZ) { return advanceFootprint(x, z, nextX, nextZ, .34) === 1; },
    canFit,
    advanceFootprint,
    canStretchRope,
    setBore(position, radius) {
      if (position) snowCover.bore.set(position.x,position.z,radius*radius);
      else snowCover.bore.z = 0;
    },
    canDrill(x, z) {
      return shoreDistance(x, z) < -0.65;
    },
    surfaceHeight,
    isIce(x,z){return shoreDistance(x,z)<=0;},
    isCleared(x,z){return clearance.isCleared(x,z);},
    travelFactor(x,z,vehicle=false){return shoreDistance(x,z)<=0||clearance.isCleared(x,z) ? 1 : (vehicle ? .7 : .4);},
    trackHeight(x,z){return terrainHeight(x,z)+(clearance.isCleared(x,z) ? .10 : .018);},
    depthAt(x, z) {
      const offshore = Math.max(0, -shoreDistance(x, z));
      return 1.65 + Math.min(9.5, offshore * 0.047) + 1.1 * noise(x * 0.018, z * 0.013);
    },
    parkingYaw,
    getSpawnPoint() {
      return new THREE.Vector3(spawnX, surfaceHeight(spawnX, spawnZ), spawnZ);
    },
    getParkingSpot(index = 0) {
      // Keep all three online bays within the 3.5 m mounting range.
      const offset = [0, -2.15, 2.15][((index % 3) + 3) % 3];
      const x = spawnX + 2.48 * Math.sin(parkingYaw) + offset * Math.cos(parkingYaw);
      const z = spawnZ + 2.48 * Math.cos(parkingYaw) - offset * Math.sin(parkingYaw);
      return new THREE.Vector3(x, surfaceHeight(x, z), z);
    },
    update(dt, camera) {
      sky.position.copy(camera.position);
      updateWeather(dt, camera);
    },
  };
}
