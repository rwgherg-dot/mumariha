import { mobile } from './66-mobile.js';
import { createMappedForest } from './58-mapped-forest.js?v=travel29';
import { createCinematicWinter, polarSky, polarNight, polarMirror, polarDepth, polarLight } from './55-cinematic-winter.js?v=mobilePerf2';
import * as THREE from 'three';
import { createSnowDeformation } from './56-snow-deformation.js?v=travel29';
import { snowSink, supportPressure, compressionVariation } from './60-snowmobile-contact.js?v=book1';
import { createSnowImprints } from './61-snow-imprints.js?v=book1';
import { createSnowfall } from './52-snowfall.js?v=mobilePerf2';
import { partitionInstances } from './53-render-optimise.js?v=perf1';
import { lakeClimate } from './84-lake-life.js';
import { sampleWeather, snowOptics, weatherLabel, normalizeWeatherOverride } from './51-weather.js?v=snowstorm1';
import { createExtreme, atmosphere, skyLight as winterSky, surfaceLight, iceDepth, iceLight } from './46-extreme.js?v=ice28c';
import { loadWinterMaterial, loadWinterEnvironment, loadNightEnvironment, prepareWinterMaps } from './43-winter-materials.js?v=terrain1';

import { waterOutline } from './18-shoreline.js';
import { createTerrainStream } from './76-terrain-stream.js?v=travel29';
import { createSnowGrid, SNOW_FIELDS as F, ploughClumps, snowShoulderHeight,appendDistantSnowIndices } from './78-snow-terrain.js?v=ruts1';
import { createVillage, createTerrainClearance } from './19-village.js?v=mobilePerf2';
import { createRoadHistory,roadHistoryProfile,roadHistoryGLSL } from './79-road-history.js?v=book1';
import { lodgeOrigin,lodgePoint,lodgePlan,lodgeParkingPoint,lodgeParkingPose,lodgeParkingCount,lodgeSledCount,lodgeSledPose,lodgeOuterDistance,lodgeEdgeBankWeight,lodgeCafeContains } from './63-lodge-layout.js?v=cafeWalk1';

import { gameTime as fishingTime, START_TIME } from './64-world-clock.js';

const TAU = Math.PI * 2;
const DAWN = 6 * 60, NIGHTFALL = 22 * 60;
// Visual solar time is independent of fishing schedules.
const SUNRISE = 480, SUNSET = 915;
const smooth = THREE.MathUtils.smoothstep;
const winterDaylight = t => smooth(t,430,515)*(1-smooth(t,880,960));
const winterCover = snow => smooth(snow,.012,.245);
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

// A contact query only needs edges that can be the closest in its cell.
// The distance to any edge changes by at most the cell's half-diagonal.
// Keep all possible ties, and only reuse the centre's sign if a shoreline
// cannot cross this cell. The returned distance is still exact.
const shoreStep=32,shoreColumns=Math.ceil((area.east-area.west)/shoreStep);
const shoreRows=Math.ceil((area.south-area.north)/shoreStep);
const shoreCells=new Array(shoreColumns*shoreRows);
function bankDistance2(bank,x,z){
  const dx=x-bank.x,dz=z-bank.z;
  const t=THREE.MathUtils.clamp((dx*bank.dx+dz*bank.dz)*bank.inverseLength,0,1);
  const ax=dx-t*bank.dx,az=dz-t*bank.dz;
  return ax*ax+az*az;
}
function insideWater(x,z,edges){
  let water = false;
  for (const bank of edges) {
    if ((bank.z > z) !== (bank.z + bank.dz > z) && x-bank.x < bank.dx * (z-bank.z) / bank.dz) {
      water = !water;
    }
  }
  return water;
}
function shoreCell(i,j){
  const x=area.west+(i+.5)*shoreStep,z=area.north+(j+.5)*shoreStep;
  const r=shoreStep*Math.SQRT1_2;
  let closest=Infinity;
  for(const bank of banks)closest=Math.min(closest,bankDistance2(bank,x,z));
  const limit=(Math.sqrt(closest)+2*r+.00001)**2;
  const edges=banks.filter(bank=>bankDistance2(bank,x,z)<=limit);
  const ray=closest>r*r?null:banks.filter(bank=>
    Math.min(bank.z,bank.z+bank.dz)<=z+shoreStep/2 &&
    Math.max(bank.z,bank.z+bank.dz)>=z-shoreStep/2 &&
    Math.max(bank.x,bank.x+bank.dx)>=x-shoreStep/2);
  return {edges,ray,water:insideWater(x,z,banks)};
}
function shoreDistance(x,z){
  const i=Math.floor((x-area.west)/shoreStep),j=Math.floor((z-area.north)/shoreStep);
  const cell=i>=0&&j>=0&&i<shoreColumns&&j<shoreRows
    ? (shoreCells[j*shoreColumns+i]??=shoreCell(i,j)):null;
  const edges=cell?cell.edges:banks;
  const water=cell&&!cell.ray?cell.water:insideWater(x,z,cell?cell.ray:banks);
  let closest=Infinity;
  for(const bank of edges)closest=Math.min(closest,bankDistance2(bank,x,z));
  return (water ? -1 : 1) * Math.sqrt(closest);
}

// The landscape itself is not a snowdrift. Keep the broad natural hills,
// while a separate thin snow layer is responsible for metre-scale relief.
function landHeight(x,z,distance) {
  if(distance<=0)return 0;
  const east=THREE.MathUtils.smoothstep(x,-75,125);
  const banks=2+12*east+5*noise(x*.016,z*.017);
  const hills=(6+24*east)*noise(x*.005-4,z*.006+6);
  const openCountry=THREE.MathUtils.smoothstep(Math.hypot(x+101.3913,z-3.8571),70,165);
  return (THREE.MathUtils.smoothstep(distance,0,84)*banks+
    THREE.MathUtils.smoothstep(distance,30,220)*hills)*(.58+.42*openCountry);
}

function powderDepth(x,z) {
  const u=x*.84+z*.54,v=-x*.54+z*.84;
  const warp=noise(u*.023+14,v*.029-8);
  const rolling=noise(u*.073+7,v*.052-3);
  // Wind packs rounded, elongated 4–10 m drifts into broad hollows.
  // Their elevation is only a few decimetres; the land grade is separate.
  const drift=noise(u*.115+warp*2.3,v*.23-warp*1.8);
  const ripple=noise(u*.27+warp,v*.37-warp);
  return .39+.085*THREE.MathUtils.smoothstep(rolling,.25,.83)+
    .095*THREE.MathUtils.smoothstep(drift,.30,.87)+.022*ripple;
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
function makeMatteSnow(material,layers,winter) {
  material.metalness=0;material.roughness=.98;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,winter,layers);
    shader.vertexShader='attribute float snowBank; attribute float snowPacked; varying vec2 snowWorld; varying vec2 snowMasks;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      snowWorld=position.xz;
      snowMasks=vec2(snowPacked,snowBank);
    `);
    shader.fragmentShader=`
      ${surfaceLight}
      ${roadHistoryGLSL}
      uniform sampler2D forestShade;
      varying vec2 snowWorld;
      varying vec2 snowMasks;
      uniform sampler2D freshColor,packedColor,bankColor;
      uniform sampler2D freshNormal,packedNormal,bankNormal;
      uniform sampler2D freshRough,packedRough,bankRough;
      float snowHash(vec2 p) {
        // Spatial hash without trigonometry; avoids mobile sin precision
        // bands and is cheaper for all the stochastic material layers.
        vec3 h=fract(vec3(p.xyx)*.1031);
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float snowNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(snowHash(i),snowHash(i+vec2(1.,0.)),f.x),
          mix(snowHash(i+vec2(0.,1.)),snowHash(i+vec2(1.,1.)),f.x),f.y);
      }
      // Three independent, spatially hashed texture origins. A triangular
      // lattice eliminates seams: the weight of the changing corner goes
      // to zero at each boundary. No repeated identical 1m stamp pattern.
      void snowTriangle(vec2 p,out vec2 a,out vec2 b,out vec2 c,out vec3 w){
        vec2 skew=vec2(p.x-p.y*.57735027,p.y*1.15470054);
        vec2 cell=floor(skew),f=fract(skew);
        if(f.x+f.y<=1.){
          a=cell;b=cell+vec2(1.,0.);c=cell+vec2(0.,1.);
          w=vec3(1.-f.x-f.y,f.x,f.y);
        }else{
          a=cell+vec2(1.,1.);b=cell+vec2(1.,0.);c=cell+vec2(0.,1.);
          w=vec3(f.x+f.y-1.,1.-f.y,1.-f.x);
        }
        w=w*w;w/=dot(w,vec3(1.));
      }
      vec2 snowOrigin(vec2 p){return vec2(snowHash(p+vec2(17.,8.)),snowHash(p+vec2(-7.,41.)));}
      struct SnowPatches {vec2 a;vec2 b;vec2 c;vec2 fa;vec2 fb;vec2 fc;vec3 w;};
      SnowPatches snowPatches(vec2 p){
        vec2 a,b,c;vec3 w;snowTriangle(p,a,b,c,w);
        vec2 oa=snowOrigin(a),ob=snowOrigin(b),oc=snowOrigin(c);
        // Independent random mirror orientations destroy even the
        // repeated directional features inside a scanned texture.
        return SnowPatches(oa,ob,oc,
          step(vec2(.5),fract(oa*vec2(7.13,11.73)))*2.-1.,
          step(vec2(.5),fract(ob*vec2(7.13,11.73)))*2.-1.,
          step(vec2(.5),fract(oc*vec2(7.13,11.73)))*2.-1.,w);
      }
      vec4 snowTex(sampler2D tex,vec2 uv,vec2 dx,vec2 dy,SnowPatches p,float detail){
        if(detail<.005)return textureGrad(tex,uv,dx,dy);
        vec4 value=textureGrad(tex,uv*p.fa+p.a,dx*p.fa,dy*p.fa)*p.w.x+
          textureGrad(tex,uv*p.fb+p.b,dx*p.fb,dy*p.fb)*p.w.y+
          textureGrad(tex,uv*p.fc+p.c,dx*p.fc,dy*p.fc)*p.w.z;
        if(detail>.995)return value;
        return mix(textureGrad(tex,uv,dx,dy),value,detail);
      }
      vec3 snowNormal(sampler2D tex,vec2 uv,vec2 dx,vec2 dy,SnowPatches p){
        vec3 a=textureGrad(tex,uv*p.fa+p.a,dx*p.fa,dy*p.fa).xyz*2.-1.;
        vec3 b=textureGrad(tex,uv*p.fb+p.b,dx*p.fb,dy*p.fb).xyz*2.-1.;
        vec3 c=textureGrad(tex,uv*p.fc+p.c,dx*p.fc,dy*p.fc).xyz*2.-1.;
        // The normal's tangent directions must follow the mirrored UVs;
        // otherwise the same clump would switch lighting across patches.
        a.xy*=p.fa;b.xy*=p.fb;c.xy*=p.fc;
        return normalize(a*p.w.x+b*p.w.y+c*p.w.z);
      }
      float snowLum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
      vec3 snowyColor(vec3 source,float lo,float hi,float lowLum,float highLum){
        float l=snowLum(source);
        return vec3(mix(lo,hi,smoothstep(lowLum,highLum,l)));
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 sw=snowWorld;
        float footprint=max(length(dFdx(sw)),length(dFdy(sw)));
        // The small scanned facets become sub-pixel in the distance.
        // Keep the full randomised material underfoot but stop sampling
        // three textures per far fragment where the mipmaps are already flat.
        float textureDetail=1.-smoothstep(.20,.49,footprint);
        float normalDetail=1.-smoothstep(.095,.29,footprint);
        SnowPatches patches=SnowPatches(vec2(0.),vec2(0.),vec2(0.),vec2(1.),vec2(1.),vec2(1.),vec3(1.,0.,0.));
        float coarse=snowNoise(sw*.073+vec2(12.,-8.));
        float fine=snowNoise(sw*.66+vec2(8.,11.));
        if(textureDetail>.005||normalDetail>.005)patches=snowPatches(sw*.58);
        vec2 warp=vec2(snowNoise(sw*.117+vec2(8.,4.)),snowNoise(sw*.129+vec2(-9.,13.)))-.5;
        vec2 uvSnow=sw*.72+warp*.65;
        vec2 uvPacked=mat2(.94,.342,-.342,.94)*sw*.77+warp*.49;
        vec2 uvBank=sw*.59+warp*.38;
        vec2 dxSnow=dFdx(uvSnow),dySnow=dFdy(uvSnow);
        vec2 dxPacked=dFdx(uvPacked),dyPacked=dFdy(uvPacked);
        vec2 dxBank=dFdx(uvBank),dyBank=dFdy(uvBank);
        float grit=mix(snowNoise(mat2(.83,.56,-.56,.83)*sw*3.7+warp*1.13),.5,smoothstep(.04,.20,footprint));
        float micro=.5;
        #ifdef USE_NORMALMAP_TANGENTSPACE
          micro=mix(snowNoise(sw*9.1+warp*2.7),.5,smoothstep(.015,.09,footprint));
        #endif
        // Material selection follows physical packing, not a second mesh.
        // Narrow irregular feathering gives windblown edges, never a hard line.
        float pack=smoothstep(.07,.93,clamp(snowMasks.x+(fine-.5)*.16,0.,1.));
        float bank=smoothstep(.04,.82,snowMasks.y)*(1.-pack)*.90;
        vec2 roadRelief;
        vec4 oldWear=oldRoadWear(sw,dFdx(sw),dFdy(sw),pack,roadRelief);
        // Actual squeezed powder along tyre edges is more granular than
        // the compacted trough. Reuse the bank PBR surface in those pieces.
        float churnedSnow=clamp(bank+oldWear.z*.66*pack,0.,1.);
        #ifdef USE_MAP
          vec3 looseColor=vec3(.95),roadColor=vec3(.89),edgeColor=vec3(.92);
          if(pack<.998)looseColor=snowyColor(snowTex(freshColor,uvSnow,dxSnow,dySnow,patches,textureDetail).rgb,.64,1.,.36,.91);
          if(pack>.002)roadColor=snowyColor(snowTex(packedColor,uvPacked,dxPacked,dyPacked,patches,textureDetail).rgb,.76,.953,.065,.32)*
            vec3(.992,1.,1.010);
          // Loose granular snow accumulates on the physically raised
          // edges. It uses near-white snow instead of grey tire ink.
          float powderOnRoad=clamp(oldWear.z*.61+(1.-oldWear.y)*.15*pack,0.,.75);
          roadColor=mix(roadColor,vec3(.96,.975,.989),powderOnRoad);
          // The scanned clumped snow contains soil; remap it to clean
          // snow while preserving its irregular optical micro-relief.
          if(churnedSnow>.002)edgeColor=snowyColor(snowTex(bankColor,uvBank,dxBank,dyBank,patches,textureDetail).rgb,.83,1.,.025,.58);
          vec3 albedo=mix(mix(looseColor,roadColor,pack),edgeColor,churnedSnow);
          // Fine crystalline variation plus broader snow wind texture.
          // Road history is independent of the stochastic ground albedo.
          // Real tread scans don't replace the snow or paint repeated strips.
          float broad=mix(mix(.88,1.04,coarse)*mix(.92,1.045,fine),mix(.965,1.035,coarse),pack*.6);
          float groundGrain=1.+(grit-.5)*mix(.075,.105,pack)+(micro-.5)*.045;
          // Even sharply preserved tread is a height/normal feature.
          // Compression changes scattering only a little; no grey decal.
          vec3 wornScatter=mix(vec3(1.),vec3(.972,.984,1.005),oldWear.y*.63);
          // Simulate ambient occlusion inside real, deep trenches when
          // sun shadows are hidden by clouds (or turned off on mobile).
          // This gradient is tied to actual geometric depression depth,
          // not the scanned drawing. The micro-tread receives only a hint
          // of local blue crevice shade, never a solid grey strip.
          float rutAO=smoothstep(.055,.74,roadRelief.x)*(.83-.44*roadRelief.y);
          vec3 cavityLight=mix(vec3(1.),vec3(.84,.89,.965),rutAO);
          vec3 microAO=mix(vec3(1.),vec3(.89,.936,.985),clamp(oldWear.x,0.,1.));
          vec3 glazed=mix(vec3(1.),vec3(.958,.986,1.035),oldWear.w*.65);
          diffuseColor.rgb*=albedo*broad*groundGrain*wornScatter*cavityLight*microAO*glazed;
        #endif
      `)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor=mix(.98,.88,pack)-.095*oldWear.y-.31*oldWear.w+.09*oldWear.z;
        #ifdef USE_ROUGHNESSMAP
          // Use one additional filtered roughness sample per present surface.
          float r0=.9,r1=.9,r2=.9;
          if(textureDetail>.005){
            if(pack<.998)r0=mix(.9,textureGrad(freshRough,uvSnow,dxSnow,dySnow).g,textureDetail);
            if(pack>.002)r1=mix(.9,textureGrad(packedRough,uvPacked,dxPacked,dyPacked).g,textureDetail);
            if(churnedSnow>.002)r2=mix(.9,textureGrad(bankRough,uvBank,dxBank,dyBank).g,textureDetail);
          }
          roughnessFactor=clamp(roughnessFactor+(mix(mix(r0,r1,pack),r2,churnedSnow)-.5)*.12,mix(.68,.36,pack),.995);
        #endif
      `)
      .replace('#include <normal_fragment_maps>', `
        #ifdef USE_NORMALMAP_TANGENTSPACE
          vec3 n0=vec3(0.,0.,1.),n1=n0,n2=n0;
          if(normalDetail>.005){
            if(pack<.998)n0=snowNormal(freshNormal,uvSnow,dxSnow,dySnow,patches);
            if(pack>.002)n1=snowNormal(packedNormal,uvPacked,dxPacked,dyPacked,patches);
            if(churnedSnow>.002)n2=snowNormal(bankNormal,uvBank,dxBank,dyBank,patches);
          }
          // Polished floors suppress granular normal scattering; loose
          // scraped snow has a stronger PBR profile at the edges.
          n1.xy=mat2(.94,-.342,.342,.94)*n1.xy*mix(.83,.30,oldWear.w);
          n2.xy*=.94;
          vec3 blendedN=mix(mix(n0,n1,pack),n2,churnedSnow);
          blendedN.xy*=normalScale*normalDetail;
          normal=normalize(tbn*normalize(blendedN));
        #else
          #include <normal_fragment_maps>
        #endif
          // Both high and low presets get microrelief lighting. The actual
          // broad ruts and snow berms are already in the mesh; the fine
          // scanned lugs cast their own normal response, not grey stripes.
          float grainHeight=(rNoise(sw*13.8+vec2(4.,8.))-.5)*.0042*
            oldWear.z*(1.-smoothstep(.028,.12,footprint));
          float treadHeight=-.007*oldWear.x+grainHeight;
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 rX=cross(sy,normal),rY=cross(normal,sx);
          float det=dot(sx,rX);
          vec3 grad=sign(det)*(dFdx(treadHeight)*rX+dFdy(treadHeight)*rY);
          float gLen=length(grad);
          grad*=min(1.,abs(det)*.79/max(gLen,1e-8));
          if(abs(det)>1e-10)normal=normalize(abs(det)*normal-grad);
      `)
      .replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        material.specularColor*=mix(.25,.36,pack)+oldWear.y*.06+oldWear.w*.28;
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
  material.customProgramCacheKey=()=>'snow-traffic-relief-v14';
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
    shader.fragmentShader=polarMirror+surfaceLight+snowAlbedoGLSL+'uniform sampler2D winterFractures; uniform float winterReflect; uniform vec3 bore; uniform float accumulation; uniform vec2 iceSky; uniform sampler2D macroFrost; uniform sampler2D snowAlbedo; uniform float pbrReady;\n'+shader.fragmentShader;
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
        ${polarDepth}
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
        outgoingLight+=vec3(.70,.76,.86)*iceSky.x*iceSky.y*
          (pow(lunar,48.)*(.007+.041*glaze)*(.3+sweep)+grazing*.0012);
        #ifndef EXTREME_WINTER
          vec3 shineDir=mat3(viewMatrix)*winterSun;
          float glint=max(0.,dot(reflect(-iceView,normal),shineDir));
          outgoingLight+=mix(vec3(.82,.93,1.),vec3(1.,.39,.11),winterWarm)
            *pow(glint,84.)*winterClear*(1.-skyOvercast)*(.12+.74*glaze)*(1.-.84*powder);
        #endif
        ${iceLight}
        ${polarLight}
        #include <opaque_fragment>
      `);
  };
  const lake=new THREE.Mesh(geometry,ice);
  lake.receiveShadow=true;
  scene.add(lake);
  return {accumulation,ice,layers,lake};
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
      // Asymmetric wind-packed lips with a narrow bright edge.
      const crest = Math.sin(6.283185*(v*29+u*4+drift*1.8));
      const shade = 216 + drift*31 + grain + 13*crest**8 - 7*crest;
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
function addTerrain(scene, texture, clearance, snowLayers, winter, roadSurface) {
  const gx=terrainAxis(area.west,area.east,-225,15);
  const gz=terrainAxis(area.north,area.south,-125,145);
  const nx=gx.length,nz=gz.length;
  const packedSnow=new THREE.Color(0xf0f0ef),freshSnow=new THREE.Color(0xffffff),tint=new THREE.Color();
  // On phones the height field and vertex tints already contain the old
  // traffic relief. Use one stable diffuse program for road, banks and
  // replacement cells. Live ski / tread impressions remain a separate layer.
  const material=mobile ? new THREE.MeshLambertMaterial({
    vertexColors:true,map:texture
  }) : makeMatteSnow(new THREE.MeshStandardMaterial({
    vertexColors:true,map:texture,roughness:.98,bumpMap:texture,bumpScale:.004,
  }),snowLayers,winter);
  const exit=lodgePoint(...lodgePlan.lane[lodgePlan.lane.length-1]);
  const natural=(x,z)=>landHeight(x,z,shoreDistance(x,z));
  clearance.setRoadGrade(natural);
  const centerH=natural(lodgeOrigin.x,lodgeOrigin.z),exitH=natural(...exit);
  const slope=THREE.MathUtils.clamp((exitH-centerH)/(exit[0]-lodgeOrigin.x),-.025,.025);
  const gradeBase=exitH-(exit[0]-lodgeOrigin.x)*slope;
  const grid=createSnowGrid(gx,gz,(x,z)=>{
    const distance=shoreDistance(x,z);
    if(distance<=0)return [Math.max(-2,distance*.12-.04),0,0,0,1,1,1,distance];
    const projection=clearance.roadProjection(x,z);
    const {packed,bank,protect,fence,crumbs}=clearance.snowProfile(x,z,projection);
    const coastFade=THREE.MathUtils.smoothstep(distance,0,2.6);
    // Measured vertical snow depth: ~34–56 cm in open fields and
    // additional drifts beside fences. A compact road is only ~2 cm.
    // Keep the soft layer substantial even near village foundations.
    const soft=powderDepth(x,z)*(.72+.28*protect)+fence*(.19+.23*noise(x*.42,z*.35));
    // Rounded scrape clumps grow only on the shoulder. Both the bank
    // and its base remain continuous with the underlying powder.
    const clumps=bank>.015?ploughClumps(x,z):0;
    const {bankHeight,snow}=snowShoulderHeight(soft,packed,bank,coastFade,clumps,
      noise(x*.37+3,z*.29-7),noise(x*.83,z*.77));
    const grade=Math.abs(x-lodgeOrigin.x)<34&&Math.abs(z-lodgeOrigin.z)<25
      ? 1-THREE.MathUtils.smoothstep(lodgeOuterDistance(x,z),0,8):0;
    let base=THREE.MathUtils.lerp(landHeight(x,z,distance),gradeBase+(x-lodgeOrigin.x)*slope,grade);
    // The road is graded across its whole width and beside its snowbanks.
    // Otherwise an underlying downhill slope could put the untouched snow
    // below the paved/worn lane, even with the correct physical snow depth.
    if(Number.isFinite(projection.grade)&&projection.gap<10.5&&projection.plazaGap>0){
      const fall=THREE.MathUtils.clamp(-.004*Math.abs(projection.across),-.035,0);
      const influence=(1-grade)*coastFade*projection.junction*
        (1-THREE.MathUtils.smoothstep(projection.gap,4.7,10.5));
      base=THREE.MathUtils.lerp(base,projection.grade+.035+fall,influence);
    }
    // Troughs and the squeezed-out snow above them are real terrain.
    // They survive low graphics, and the same surface is sampled for
    // feet, vehicles, buildings and dynamic snow deformation.
    const history=packed>.3&&bank<.6?roadHistoryProfile(roadSurface,x,z,projection):0;
    const fallenChunks=crumbs>.02?crumbs*coastFade*Math.max(0,ploughClumps(x+.19,z-.48)-.095)*.42:0;
    const rawHeight=base+snow-.04+history*coastFade*packed*(1-bank)+fallenChunks;
    // Near the ice the real ruts fade with the shore. Keep the driven
    // land surface at or just above the ice contact plane so vehicles
    // cannot visually float over a depression clipped by surfaceHeight.
    const height=packed>.35&&projection.gap<.15?Math.max(-.035,rawHeight):rawHeight;
    const depth=Math.min(Math.max(0,height+.02),coastFade*(soft*(1-packed)*.84+bankHeight*.76));
    tint.copy(freshSnow).lerp(packedSnow,packed*.42).multiplyScalar(.965+.035*noise(x*.047,z*.053));
    // A little crevice occlusion remains in diffuse overcast lighting,
    // not just on presets that afford full real-time terrain shadows.
    // The effect follows the same geometric lobes, and is absent on roads.
    const cavity=bank*coastFade*(1-THREE.MathUtils.smoothstep(clumps,.012,.12));
    tint.r*=1-.107*cavity;tint.g*=1-.083*cavity;tint.b*=1-.047*cavity;
    return [height,depth,bank*coastFade,packed,tint.r,tint.g,tint.b,distance];
  },clearance.needsFine);
  const {coast,fine,coarse,stride,div}=grid;
  // Deformed patches sample the exact same fine triangles, masks and normals
  // as the undisplaced tiles. No masking ribbon can hide the deformation.
  const heights=grid.column(F.height),looseDepth=grid.column(F.depth),bankWeights=grid.column(F.bank);
  // The actual old traffic field remains available after building the grid.
  // Sample the signed relief so crossing a ridge compresses its loose crest.
  const rutAt=(x,z)=>Math.max(0,-roadSurface.fieldAt(x,z));
  const deformation=createSnowDeformation(scene,material,gx,gz,heights,looseDepth,bankWeights,null,null,
    (x,z)=>shoreDistance(x,z)>0&&!lodgeCafeContains(x,z,.13),{grid,fields:F,rutAt});
  const tileSize=32,tiles=[];
  let tileNumber=0;
  for(let row=0;row<nz-1;row+=tileSize)for(let col=0;col<nx-1;col+=tileSize){
    const endX=Math.min(nx-1,col+tileSize),endZ=Math.min(nz-1,row+tileSize);
    let nearLand=false;
    for(let j=row;j<=endZ&&!nearLand;j++)for(let i=col;i<=endX;i++)
      if(coast[j*nx+i]>-6){nearLand=true;break;}
    if(!nearLand)continue;
    const columns=endX-col+1,rows=endZ-row+1,baseCount=columns*rows;
    const geometry=new THREE.BufferGeometry(),indices=[],distantIndices=[],ranges=[],refined=[];
    // Shared tile-local vertices let adjacent refined cells reuse the same
    // positions, normals and masks instead of storing a 5x5 block per cell.
    // The coarse grid corners are reused as well.
    const subColumns=(endX-col)*div+1,shared=new Map();
    let bottom=Infinity,top=-Infinity,count=baseCount;
    for(let j=row;j<=endZ;j++)for(let i=col;i<=endX;i++){
      const k=j*nx+i;
      bottom=Math.min(bottom,heights[k]);top=Math.max(top,heights[k]);
      if(i>=endX||j>=endZ||Math.max(coast[k],coast[k+1],coast[k+nx],coast[k+nx+1])<=-6)continue;
      const offset=indices.length,a=fine.get(k);
      if(a){
        const d=a.div,side=a.side,step=div/d,ids=new Uint32Array(side*side);
        for(let v=0;v<side;v++)for(let u=0;u<side;u++){
          const n=v*side+u,h=a[n*stride],X=(i-col)*div+u*step,Z=(j-row)*div+v*step;
          bottom=Math.min(bottom,h);top=Math.max(top,h);
          if(X%div===0&&Z%div===0)ids[n]=(Z/div)*columns+X/div;
          else{
            const key=Z*subColumns+X;
            let index=shared.get(key);
            // Up to 13 × 13 vertices in a refined cell. The output index
            // is sequential, so only the cell and local sample are needed.
            if(index===undefined){index=count++;shared.set(key,index);refined.push(k*256+n);}
            ids[n]=index;
          }
        }
        for(let v=0;v<d;v++)for(let u=0;u<d;u++){
          const n=v*side+u;
          indices.push(ids[n],ids[n+side],ids[n+1],ids[n+1],ids[n+side],ids[n+side+1]);
        }
        appendDistantSnowIndices(distantIndices,ids,d);
      }else{
        const a=(j-row)*columns+i-col,b=a+1,c=a+columns,d=c+1;
        indices.push(a,c,b,b,c,d);
        distantIndices.push(a,c,b,b,c,d);
      }
      ranges.push({k,offset,count:indices.length-offset});
    }
    geometry.boundingBox=new THREE.Box3(new THREE.Vector3(gx[col],bottom,gz[row]),
      new THREE.Vector3(gx[endX],top,gz[endZ])).expandByScalar(.5);
    geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const samples=new Uint32Array(refined);
    // Keep positions and UVs at full precision. Normalized attributes reduce
    // GPU transfers from 52 to 31 bytes per vertex, with no change to the
    // authoritative float height/physics fields used by snow and vehicles.
    let writing=null;
    function fill(chunk=Infinity){
      const batch=writing??={
        positions:new Float32Array(count*3),uvs:new Float32Array(count*2),
        colors:new Uint8Array(count*3),ns:new Int16Array(count*3),
        snowBanks:new Uint8Array(count),snowPacked:new Uint8Array(count),offset:0
      };
      const {positions,uvs,colors,ns,snowBanks,snowPacked}=batch;
      function vertex(n,x,z,data,k){
        const a=k*stride;
        const p=n*3;positions[p]=x;positions[p+1]=data[a+F.height];positions[p+2]=z;
        uvs[n*2]=x/27;uvs[n*2+1]=z/27;
        for(let c=0;c<3;c++){
          colors[p+c]=Math.round(data[a+F.r+c]*255);
          ns[p+c]=Math.round(data[a+F.nx+c]*32767);
        }
        snowBanks[n]=Math.round(data[a+F.bank]*255);
        snowPacked[n]=Math.round(data[a+F.packed]*255);
      }
      if(!batch.offset){
        for(let j=row;j<=endZ;j++)for(let i=col;i<=endX;i++)
          vertex((j-row)*columns+i-col,gx[i],gz[j],coarse,j*nx+i);
      }
      const end=Math.min(samples.length,batch.offset+chunk);
      let prev=-1,i,j,a;
      for(let r=batch.offset;r<end;r++){
        const k=samples[r]>>>8,n=samples[r]&255;
        if(k!==prev){prev=k;i=k%nx;j=Math.floor(k/nx);a=fine.get(k);}
        const u=n%a.side,v=Math.floor(n/a.side);
        vertex(baseCount+r,THREE.MathUtils.lerp(gx[i],gx[i+1],u/a.div),THREE.MathUtils.lerp(gz[j],gz[j+1],v/a.div),a,n);
      }
      batch.offset=end;
      if(end<samples.length)return false;
      for(const [name,array,size] of [['position',positions,3],['normal',ns,3],['uv',uvs,2],['color',colors,3],['snowBank',snowBanks,1],['snowPacked',snowPacked,1]])
        geometry.setAttribute(name,new THREE.BufferAttribute(array,size,!(array instanceof Float32Array)));
      writing=null;
      return true;
    }
    // Both index ranges reference the same vertices and GPU buffer.
    // Deformation owns the original full-density range at all times.
    const hasLod=distantIndices.length<indices.length;
    const Index=count>=65535?Uint32Array:Uint16Array;
    const allIndices=new Index(indices.length+(hasLod?distantIndices.length:0));
    allIndices.set(indices);
    geometry.setIndex(new THREE.BufferAttribute(allIndices,1));
    if(hasLod){
      geometry.userData.snowLOD={fullCount:indices.length,farCount:distantIndices.length,active:0,far:false};
      allIndices.set(distantIndices,indices.length);geometry.setDrawRange(0,indices.length);
    }
    geometry.index.setUsage(THREE.DynamicDrawUsage);
    deformation.registerTile(geometry,col,row,endX,endZ,coast,ranges);
    const snow=new THREE.Mesh(geometry,material);
    snow.visible=false;tiles.push({mesh:snow,fill,discard:()=>{writing=null;}});
    snow.name=tileNumber++?'Снежный покров — сектор':'Снежный покров';
    snow.userData.snowTerrain=true;snow.receiveShadow=true;snow.castShadow=true;
    scene.add(snow);
  }
  const heightAt=(x,z)=>grid.sample(x,z,F.height)-deformation.offsetAt(x,z);
  const surfaceHeight=(x,z)=>shoreDistance(x,z)<=0?0:Math.max(0,heightAt(x,z)+.04);
  const vehicleSurfaceHeight=(x,z,contact="track",loaded=false)=>{
    if(shoreDistance(x,z)<=0)return 0;
    const soft=grid.sample(x,z,F.depth);
    const firmness=soft>0&&contact==="ski"?(noise(x*.76+19,z*.76-4)-.5)*.16:0;
    const pressure=contact==="sled"&&loaded?.45:supportPressure(contact)+firmness;
    const packed=grid.sample(x,z,F.packed);
    const sink=snowSink(soft,pressure,packed,packed>.01?rutAt(x,z):0)*compressionVariation(x,z);
    return Math.max(0,grid.sample(x,z,F.height)+.04-Math.max(sink,deformation.offsetAt(x,z)));
  };
  return {updateTerrain:createTerrainStream(tiles),terrainHeight:heightAt,surfaceHeight,vehicleSurfaceHeight,
    snowPacking:(x,z)=>grid.sample(x,z,F.packed),snowDepth:(x,z)=>grid.sample(x,z,F.depth),deformation,ground:material};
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
  for(const mesh of [reeds,rocks,drifts]) partitionInstances(scene,mesh,320);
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

// Tiled cloud density. Bake once so mobile skies need only two filtered reads.
function cloudDensityMap() {
  const size=256, bytes=new Uint8Array(size*size), rng=randomSequence(983);
  for(let n=4;n<=128;n*=2) {
    const grid=Float32Array.from({length:n*n},()=>rng());
    const sample=(x,y)=>grid[(y%n)*n+x%n];
    for(let i=0;i<bytes.length;i++) {
      const u=i%size*n/size,v=Math.floor(i/size)*n/size;
      const x=Math.floor(u),y=Math.floor(v),fx=smooth(u-x,0,1),fy=smooth(v-y,0,1);
      const a=sample(x,y)*(1-fx)+sample(x+1,y)*fx;
      const b=sample(x,y+1)*(1-fx)+sample(x+1,y+1)*fx;
      bytes[i]+=Math.round((a*(1-fy)+b*fy)*109*(4/n)**.8);
    }
  }
  const map=new THREE.DataTexture(bytes,size,size,THREE.RedFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

function addSky(scene) {
  const color = (hex) => new THREE.Color(hex);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      cloudField: {value:cloudDensityMap()},
      horizon: { value: color(0xd4e1e8) },
      zenith: { value: color(0x8cabc0) },
      skyOvercast: { value: 0 },
      overcastTint: { value: color(0xb9c4ce) },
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
        // Draw at the far plane even where the box-like frustum extends
        // past the sky sphere. Opaque land and trees reject sky fragments.
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      ${atmosphere}
      uniform sampler2D cloudField;
      uniform vec3 horizon;
      uniform vec3 zenith;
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
        float gradient = sqrt(clamp(elevation,0.,1.));
        vec3 sky = mix(horizon, zenith, gradient);
        #ifndef EXTREME_WINTER
          sky=mix(sky,vec3(.008,.137,.37),glowStrength*.75*
            smoothstep(.015,.23,elevation)*(1.-smoothstep(.23,.88,elevation))*(1.-winterWarm));
        #endif
        float solarDistance=length(ray-winterSun);
        float solarDisc=1.-smoothstep(.006,.009+.6*fwidth(solarDistance),solarDistance);
        #ifdef EXTREME_WINTER
          #ifdef SUPER_WINTER
            float coverage=0.;
            ${polarSky}
          #else
            ${winterSky}
          #endif
        #else
        float coverage = 0.;
        vec3 sunTint=mix(vec3(1.,.96,.85),vec3(1.,.48,.13),winterWarm);
        sky += sunTint*glowStrength*(solarDisc*9.+2.1*exp(-solarDistance*46.)+.23*exp(-solarDistance*6.));
        #endif
        // Skip the stars and aurora in full daylight.
        if (night > 0. && skyOvercast < .999) {
        // Fixed celestial directions avoid stars swimming as the camera moves.
        vec3 moonDirection = normalize(vec3(-46.0, 26.0, -36.0));
        float moonDistance = length(ray - moonDirection);
        float clearSky = (1.0 - coverage) * (1.0 - weather);
        float moonDisc = 1.0 - smoothstep(.0080, .0093, moonDistance);
        float halo = exp(-moonDistance * 38.0) * .016 + exp(-moonDistance * 11.0) * .002;
        halo += .002 * exp(-abs(moonDistance-.098)*140.0);
        moonDisc *= .62 + .38 * noise(ray.xz * 420.);
        // Thin moving curtains low in the northern sky, obscured by clouds.
        float north = smoothstep(.05,.75,ray.z);
        vec2 curtain = vec2(ray.x * 5.0 + drift * .28, drift * .42);
        float fold = noise(curtain) * .18 + noise(curtain * 2.7) * .035;
        float h = elevation - .085 - fold;
        float veil = smoothstep(-.018,.019,h) * exp(-max(h,0.) * 10.);
        float shafts = noise(vec2(ray.x * 102. - h * 6. + drift,drift*.75));
        ${polarNight}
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
        // A low gap under the cloud deck catches the first and last sunlight.
        vec2 plane=ray.xz/(elevation+.14);
        vec2 flow=vec2(drift*.066,drift*.019);
        float layer=texture2D(cloudField,plane*vec2(.17,.28)+flow).r;
        layer=.72*layer+.28*texture2D(cloudField,plane*.68+flow*1.8).r;
        float east=smoothstep(-.4,.4,winterSun.x);
        float facing=max(0.,dot(ray,winterSun));
        float ember=winterWarm*glowStrength;
        float gap=smoothstep(.03,.20,elevation+.1*(layer-.5));
        vec3 emberSky=mix(vec3(1.35,.14,.026),vec3(1.5,.69,.22),smoothstep(.0,.105,elevation));
        emberSky=mix(emberSky,vec3(.39,.17,.28),smoothstep(.10,.34,elevation));
        sky=mix(sky,emberSky,ember*(.18+.8*facing*facing)*(1.-smoothstep(.2,.52,elevation)));
        vec3 bank=mix(vec3(.43,.19,.28),vec3(.074,.10,.15),east)*(.48+layer);
        sky=mix(sky,bank,ember*gap*smoothstep(.23,.66,layer+.13*east));
        sky+=ember*vec3(1.,.56,.14)*exp(-solarDistance*17.)*1.25;
        vec3 ceiling=overcastTint*(1.09-.19*gradient+.28*(layer-.5));
        sky=mix(sky,ceiling,skyOvercast);
        sky+=glowStrength*(1.-weather)*vec3(1.,.89,.63)*
          (skyOvercast*.23*exp(-solarDistance*6.)+solarDisc*(.45+ember*3.));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float horizonHaze = 1.0 - smoothstep(.018, .21, elevation);
        #ifdef SUPER_WINTER
          horizonHaze = .38*(1.-smoothstep(.003,.084,elevation));
        #endif
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, horizonHaze * (.32 + .55 * weather));
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), material);
  sky.renderOrder = 1;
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

export function createWorld(scene,preparedRoadHistory=null) {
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
  const imprints=createSnowImprints(area);
  const roadHistory=createRoadHistory(clearance,{prepared:preparedRoadHistory,loadScans:!mobile});
  const snowLayers={...roadHistory.uniforms,freshColor:{value:snowTexture},packedColor:{value:snowTexture},bankColor:{value:snowTexture},
    freshNormal:{value:null},packedNormal:{value:null},bankNormal:{value:null},
    freshRough:{value:snowTexture},packedRough:{value:snowTexture},bankRough:{value:snowTexture}};
  const { updateTerrain:streamTerrain, terrainHeight, surfaceHeight:groundSurfaceHeight, vehicleSurfaceHeight, snowPacking, snowDepth, deformation, ground } = addTerrain(scene, snowTexture, clearance, snowLayers, winter,roadHistory.surface);
  const { accumulation: snowCover, ice, layers, lake } = addLake(scene, frostTexture, snowTexture, winter);
  const village = createVillage(scene, groundSurfaceHeight, terrainHeight,clearance,snowDepth);
  const surfaceHeight=(x,z)=>{const ground=groundSurfaceHeight(x,z);const deck=village.deckHeight(x,z);return deck===null?ground:lodgeCafeContains(x,z,.13)?deck:Math.max(ground,deck);};
  // Compile tread marks independently from the original PBR snow. Even if
  // a device cannot run the extra scan samplers, its downloaded snow and
  // all terrain geometry continue rendering normally.
  for(const mesh of [...scene.children]){
    if(mesh.userData.snowTerrain||mesh.name==='Уплотнённый снег — деформируемые участки')imprints.bindSurface(mesh,"terrain");
  }
  const materialState = new Map([
    [ice,{fallback:frostTexture,maps:null,scale:.42}],
    [ground,{fallback:snowTexture,maps:null,scale:.26}]
  ]);
  // Exclude the diffuse surface from PBR and cinema shader changes.
  if(mobile)materialState.delete(ground);
  let materialDetail=true, materialFiltering=8, reflectionsEnabled=true;
  function refreshMaterialSettings(){
    for(const ref of Object.values(snowLayers)){
      const tex=ref.value;if(tex?.isTexture&&!tex.isDataTexture&&tex.anisotropy!==materialFiltering){tex.anisotropy=materialFiltering;tex.needsUpdate=true;}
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
  let requestedDetail=null,materialVersion=0;
  function requestMaterials(detail){
    if(requestedDetail===detail)return;
    requestedDetail=detail;
    const version=++materialVersion;
    if(!mobile)Promise.allSettled(['fresh','scraped','plough'].map(kind=>loadWinterMaterial(kind,detail))).then(results=>{
      if(version!==materialVersion)return;
      const maps=results.map(result=>result.status==='fulfilled'?result.value:null);
      const fresh=maps[0]||maps[1]||maps[2],packed=maps[1]||fresh,bank=maps[2]||fresh;
      if(!fresh){console.warn('New snow material unavailable, using procedural snow');return;}
      const names=['fresh','packed','bank'];
      [fresh,packed,bank].forEach((m,i)=>{
        snowLayers[names[i]+'Color'].value=m.map;
        snowLayers[names[i]+'Normal'].value=m.normalMap;
        snowLayers[names[i]+'Rough'].value=m.roughnessMap;
      });
      applyPbr(ground,prepareWinterMaps(fresh,27/1.65));
      layers.snow.value=fresh.map;
      refreshMaterialSettings();
    });
    loadWinterMaterial('ice',detail).then(maps=>{
      if(version!==materialVersion)return;
      prepareWinterMaps(maps,1,45/3.5);
      applyPbr(ice,maps);
      layers.pbr.value=1;
    }).catch(error=>console.warn('Ice material unavailable',error));
  }
  // Don't fetch and decode the 22 MB environment on presets without reflections.
  let hdrRequested = false,nightRequested=false,nightEnvironment=null,usingNight=false;
  function enableNightEnvironment(){
    if(mobile||nightRequested)return;
    nightRequested=true;
    loadNightEnvironment().then(texture=>{nightEnvironment=texture;}).catch(error=>{
      console.warn('Night HDR unavailable; retaining winter reflections',error);
    });
  }
  function enableEnvironment() {
    if (mobile || hdrRequested) return;
    hdrRequested = true;
    loadWinterEnvironment().then(texture => {
      const fallback = environment;
      environment = texture;
      if (reflectionsEnabled&&!usingNight) scene.environment = environment;
      fallback.dispose();
    }).catch(error => {
      hdrRequested = false;
      console.warn('Winter HDR unavailable; using procedural sky reflections', error);
    });
  }

  // Same real bay coordinates used by the parking canopy and markings.
  const [spawnX,spawnZ]=lodgePoint(lodgePlan.spawn.x,lodgePlan.spawn.z);
  const parkingYaw=lodgePlan.parking.yaw;

  const woodland=createMappedForest(scene,village,surfaceHeight,shoreDistance,area);
  addShoreDetails(scene, village, surfaceHeight);
  const snowEffect = createSnowfall(scene,village.cafeShelter);
  const { updateSnow, setSnowAmount, setViewportHeight } = snowEffect;
  const forest = woodland.meshes;
  const extreme = createExtreme(scene,sky,daylight,ambient,forest,randomSequence(2958));
  const cinema=createCinematicWinter(scene,sky,lake,daylight,ambient,village.glazing);
  Object.assign(winter,extreme.uniforms,cinema.uniforms, {skyOvercast:sky.material.uniforms.skyOvercast,overcastTint:sky.material.uniforms.overcastTint});
  extreme.postLight.cinema=cinema.post;
  let minFog = 0;
  woodland.load(()=>extreme.refreshForest());

  // Only called on load or when changing a setting. Camera turns never rebuild geometry.
  function applyGraphics(options) {
    const { shadows, distance, trees, snow, reflections, detail, filtering } = options;
    woodland.apply(options);
    village.applyGraphics(options);
    extreme.apply(options,materialState.keys());
    cinema.apply(options,materialState.keys());
    daylight.castShadow = shadows > 0;
    const shadow = daylight.shadow;
    const shadowSize=mobile?Math.min(1024,shadows):shadows;
    if (shadow.map && (!shadows || shadow.mapSize.x !== shadowSize)) {
      shadow.map.dispose();
      shadow.map = null;
    }
    if (shadows) shadow.mapSize.set(shadowSize, shadowSize);
    sky.scale.setScalar(distance / 2000);
    minFog = distance < 2000 ? 2.1 / distance : 0;
    reflectionsEnabled=Boolean(reflections);
    if (reflectionsEnabled) enableEnvironment();
    scene.environment = reflectionsEnabled ? (usingNight&&nightEnvironment?nightEnvironment:environment) : null;
    setSnowAmount(snow, options.snowQuality,options);
    materialDetail=Boolean(detail);
    if(options.textures!==0)requestMaterials(materialDetail);
    else if(requestedDetail!=='fallback'){
      // Invalidate outstanding PBR requests before going back to local maps.
      requestedDetail='fallback';materialVersion++;
      for(const [mat,state] of materialState){
        state.maps=null;
        mat.map=state.fallback;mat.roughnessMap=null;
        mat.roughness=mat===ground ? .98 : .67;
        mat.needsUpdate=true;
      }
      for(const name of ['fresh','packed','bank']){
        snowLayers[name+'Color'].value=snowTexture;
        snowLayers[name+'Rough'].value=snowTexture;
        snowLayers[name+'Normal'].value=null;
      }
      layers.snow.value=snowTexture;layers.pbr.value=0;
    }
    materialFiltering=mobile?Math.min(2,filtering):filtering;
    refreshMaterialSettings();
  }
  let networkClock = null;
  let clockShift = 0;
  const day = new THREE.Color(0x9acdec);
  const zenith = new THREE.Color(0x44435f);
  const highSky = new THREE.Color(0x062151);
  const snowSky = new THREE.Color(0xf2f1f4);
  const stormFog = new THREE.Color(0xc0c3ca);
  const clearFog = new THREE.Color(FOG);
  const warmDay = new THREE.Color(0xffeedb);
  const stormDay = new THREE.Color(0xeff3ff);
  const twilight = new THREE.Color(0xefaa91);
  const sunsetLight = new THREE.Color(0xff903f);
  // Neutral, dark-adapted winter sky, not a blue daytime exposure.
  const nightSky = new THREE.Color(0x12161d);
  const nightHaze = new THREE.Color(0x1b2025);
  const nightStorm = new THREE.Color(0x171819);
  const nightLight = new THREE.Color(0xc5cbd6);
  const nightCloudLight = new THREE.Color(0xc3c1be);
  const nightAmbient = new THREE.Color(0xb0b6bf);
  const nightCloudAmbient = new THREE.Color(0xb3b2ae);
  const nightGround = new THREE.Color(0x777b80);
  const nightCloudGround = new THREE.Color(0x737371);
  const blueHour = new THREE.Color(0x7197cc);
  const dayAmbient = new THREE.Color(0xb8d6ff);
  const dayGround = new THREE.Color(0x91acbc);
  let elapsed = 0;
  let conditions = sampleWeather(0);
  let visual = {...conditions};
  let skyCover = winterCover(conditions.snowfall);
  let override = normalizeWeatherOverride(null);
  let visibility = 1100;
  let time = START_TIME;
  let light = 1;

  function reset() {
    elapsed = 0;
    conditions = sampleWeather(0,override);
    visual = {...conditions};
    skyCover = winterCover(conditions.snowfall);
    visibility = snowOptics(conditions.snowfall,conditions.wind).visibility;
    snowCover.value = 0;
    time = START_TIME;
    light = 1;
    snowEffect.reset();
  }
  reset();

  function updateWeather(dt, camera,visitors=[]) {
    const nextElapsed = networkClock
      ? networkClock.elapsed + (performance.now() - networkClock.receivedAt) / 1000
      : elapsed + dt;
    // A server restart starts a new shared world. Small packet jitter never rewinds it.
    if (networkClock && nextElapsed < elapsed - 10) reset();
    elapsed = Math.max(elapsed, nextElapsed);
    conditions = sampleWeather(elapsed,override);
    // Physical weather is shared, but when an admin changes it the picture
    // transitions smoothly rather than instantly flashing into a whiteout.
    const blend = 1-Math.exp(-dt*2.5);
    for(const key of ['snowfall','wind','storm','cloud']){
      visual[key] = THREE.MathUtils.lerp(visual[key],conditions[key],blend);
    }
    visual.direction=conditions.direction;
    visual.gustWind=conditions.gustWind;
    const { snowfall } = conditions;
    const targetCover = winterCover(snowfall);
    skyCover = THREE.MathUtils.lerp(skyCover,targetCover,blend);
    if (Math.abs(skyCover-targetCover) < .001) skyCover = targetCover;
    const skyOvercast = skyCover;
    const storm = Math.max(visual.cloud, skyOvercast * .48);
    const laying = THREE.MathUtils.smoothstep(snowfall, .28, 1);
    const change = dt * (laying * .031 - (1 - laying) * .0028);
    snowCover.value = THREE.MathUtils.clamp(snowCover.value + change, 0, 1);
    time = fishingTime(elapsed,clockShift);
    light = winterDaylight(time);
    const darkness = 1 - light;
    const deepNight = darkness * darkness;
    snowCover.skyLight.set(deepNight, (1 - storm) * (1 - skyOvercast));
    const dusk = (1-smooth(Math.min(Math.abs(time-SUNRISE),Math.abs(time-SUNSET)),4,43))
      * (1-skyOvercast) * smooth(light,.16,.52);
    const uniforms = sky.material.uniforms;
    scene.fog.color.copy(clearFog).lerp(twilight,dusk).lerp(stormFog,skyOvercast)
      .lerp(nightHaze,darkness).lerp(nightStorm,skyOvercast*deepNight);
    uniforms.horizon.value.copy(day).lerp(twilight,dusk).lerp(nightHaze,darkness);
    uniforms.zenith.value.copy(highSky).lerp(zenith,dusk).lerp(nightSky,darkness);
    uniforms.skyOvercast.value = skyOvercast;
    uniforms.overcastTint.value.copy(snowSky).lerp(stormFog,.55*visual.storm).lerp(nightStorm,darkness);
    uniforms.glowStrength.value = smooth(time,472,482)*(1-smooth(time,913,923))*(1-.94*storm);
    uniforms.night.value = 1-smooth(light,.01,.15);
    uniforms.weather.value = storm;
    uniforms.drift.value = elapsed * .009;
    const optics = snowOptics(visual.snowfall,visual.wind,darkness);
    // Background mist remains thin. The extra extinction is the contribution
    // of snow suspended in the air; graphics quality never clears the storm.
    scene.fog.density = Math.max(minFog,optics.density);
    visibility = snowOptics(snowfall,conditions.wind,darkness).visibility;
    const beam = uniforms.glowStrength.value*(1-.95*skyOvercast);
    daylight.color.copy(nightLight).lerp(nightCloudLight,skyOvercast)
      .lerp(warmDay,light).lerp(sunsetLight,dusk).lerp(stormDay,skyOvercast*light);
    daylight.intensity = (.075-.069*skyOvercast)*deepNight + 2.12*beam;
    daylight.shadow.intensity = .38*deepNight + .53*beam;
    ambient.intensity = (.145-.048*skyOvercast)*deepNight
      + light*(1.53 + 1.21*skyOvercast - .53*dusk - .51*storm);
    ambient.color.copy(nightAmbient).lerp(nightCloudAmbient,skyOvercast)
      .lerp(dayAmbient,light).lerp(blueHour,dusk).lerp(stormDay,skyOvercast*light);
    ambient.groundColor.copy(nightGround).lerp(nightCloudGround,skyOvercast).lerp(dayGround,light);
    // Real night reflections, not a brightly lit daytime HDR with a blue tint.
    // The procedural sky and the moon/ambient lighting remain unchanged.
    if(reflectionsEnabled&&deepNight>.88)enableNightEnvironment();
    if(usingNight&&deepNight<.91)usingNight=false;
    else if(!usingNight&&nightEnvironment&&deepNight>.97)usingNight=true;
    const activeEnvironment=reflectionsEnabled?(usingNight&&nightEnvironment?nightEnvironment:environment):null;
    if(scene.environment!==activeEnvironment)scene.environment=activeEnvironment;
    scene.environmentIntensity = usingNight
      ? THREE.MathUtils.lerp(.012,.006,skyOvercast)*(1-.55*storm)
      : THREE.MathUtils.lerp((.002 + .23 * light) * (1 - .62 * storm),
        THREE.MathUtils.lerp(.0007,.0002,skyOvercast),deepNight);
    extreme.update(time,elapsed,light,storm,camera,SUNRISE,SUNSET);
    extreme.postLight.clear *= 1 - skyOvercast;
    cinema.update(time,elapsed,light,{...visual,cloud:Math.max(visual.cloud,skyOvercast)},extreme.postLight);
    village.updateLighting(light,camera,dt,visitors);
    updateSnow(dt, camera, conditions, elapsed, light);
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
    updateTerrain(view,secondary,settings){
      streamTerrain(view,secondary,settings);
      woodland.cull(view,secondary,settings);
      deformation.cull(view,secondary);
    },
    applyGraphics, setViewportHeight, setSnowAmount, setForestDetail:woodland.setNearTrees,
    get mirrorAt(){return cinema.mirrorAt;},
    captureLake:cinema.capture, waterFX:cinema.waterFX, postLight:extreme.postLight,
    reset,
    weatherForecast(seconds){
      const offset=Math.max(0,Number(seconds)||0);
      const futureTime=fishingTime(elapsed+offset,clockShift);
      const futureLight=winterDaylight(futureTime);
      const future=sampleWeather(elapsed+offset,override);
      const night=futureTime>=NIGHTFALL||futureTime<DAWN;
      const visibility=snowOptics(future.snowfall,future.wind,1-futureLight).visibility;
      return {...future,...lakeClimate(elapsed+offset,future,sampleWeather(Math.max(0,elapsed+offset-45),override)),time:Math.floor(futureTime),night,visibility,label:weatherLabel({...future,night,visibility})};
    },
    get weatherOverride(){return {...override};},
    setLocalMinute(minute){
      if(networkClock)return;
      clockShift=minute===null?0:minute-fishingTime(elapsed,0);
      time=fishingTime(elapsed,clockShift);
    },
    // Legacy relay: the admin can still preview weather locally until deploy.
    setWeatherPreview(key,value){
      if(key==='snow'||key==='wind')override=normalizeWeatherOverride({...override,[key]:value});
    },
    clearNetworkWeather(){
      override=normalizeWeatherOverride(null);networkClock=null;clockShift=0;
    },
    setNetworkClock(value, shift = 0, weather) {
      clockShift = Number.isFinite(shift) ? shift : 0;
      if (weather && typeof weather==='object')override=normalizeWeatherOverride(weather);
      if (Number.isFinite(value) && value >= 0) networkClock = { elapsed: value, receivedAt: performance.now() };
    },
    get state() {
      const night = time >= NIGHTFALL || time < DAWN;
      const kind = conditions.storm > .55 ? 'storm' : night ? 'night' : 'clear';
      return {
        ...conditions, ...lakeClimate(elapsed,conditions,sampleWeather(Math.max(0,elapsed-45),override)), visibility, light, night, kind,
        label:weatherLabel({...conditions,visibility,night}),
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
    surfaceHeight,vehicleSurfaceHeight,imprints,cafeAccess:village.cafeAccess,
    isInCafe(x,z,y){return lodgeCafeContains(x,z)&&(!Number.isFinite(y)||(y>=village.cafeShelter.minY&&y<=village.cafeShelter.maxY));},
    canImprint(x,z){return !lodgeCafeContains(x,z,.13)&&shoreDistance(x,z)>-2;},
    deformSnow(x,z,yaw,steer,kind,loaded,previous){return !lodgeCafeContains(x,z,.13)&&shoreDistance(x,z)>-2?deformation.stamp(x,z,yaw,steer,kind,loaded,previous):[];},
    updateSnowDeformation(clock){return deformation.tick(clock);},
    resetSnowDeformation(){deformation.reset();},
    isIce(x,z){return shoreDistance(x,z)<=0;},
    isCleared(x,z){return clearance.isCleared(x,z);},
    snowPackingAt(x,z){return shoreDistance(x,z)<=0?1:snowPacking(x,z);},
    snowDepthAt(x,z){return lodgeCafeContains(x,z)||shoreDistance(x,z)<=0?0:Math.max(0,snowDepth(x,z)-deformation.offsetAt(x,z));},
    travelFactor(x,z,vehicle=false){
      if(lodgeCafeContains(x,z)||shoreDistance(x,z)<=0)return 1;
      const depth=Math.max(0,snowDepth(x,z)-deformation.offsetAt(x,z));
      const effort=THREE.MathUtils.smoothstep(depth,.04,vehicle?.66:.52);
      return THREE.MathUtils.lerp(1,vehicle?.59:.34,effort);
    },
    trackHeight(x,z){return terrainHeight(x,z)+.014;},
    depthAt(x, z) {
      const offshore = Math.max(0, -shoreDistance(x, z));
      return 1.65 + Math.min(9.5, offshore * 0.047) + 1.1 * noise(x * 0.018, z * 0.013);
    },
    prepareLighting:village.prepareLighting,
    parkingYaw,parkingCapacity:lodgeParkingCount,
    getParkingYaw(index=0){return lodgeParkingPose(index).yaw;},
    getSpawnPoint() {
      return new THREE.Vector3(spawnX, surfaceHeight(spawnX, spawnZ), spawnZ);
    },
    getParkingSpot(index = 0) {
      const [x,z]=lodgeParkingPoint(index);
      return new THREE.Vector3(x,surfaceHeight(x,z),z);
    },
    starterSledCapacity:lodgeSledCount,
    getStarterSledSpot(index=0){return lodgeSledPose(index);},
    update(dt, camera,visitors=[]) {
      sky.position.copy(camera.position);
      updateWeather(dt, camera,visitors);
      woodland.update(camera);
    },
  };
}


