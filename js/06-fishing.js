import {struggle} from './107-weather-effects.js';
import {localShares,liveBait,vigor,rareMark,identify,makeGaff} from './105-lake.js';
import { createHoleFish, pikeActivity, pikeTakeFactor } from './96-hole-fish.js?v=swim1';
import { createJigPatterns } from './87-jig-patterns.js';
import { passingSchool, fishTemperament, approachRate, describeCatch } from './84-lake-life.js';
import { nodWarning } from './85-rig-load.js';
import { MAX_ACTIVE_TIPUPS, TIPUP_RESPONSE_SECONDS, HOTSPOT_RATE, TIPUP_BITE_CHANCE, ownedTipUpLimit, tipUpPlacement, tipUpTransition, hotspotGrades, speciesHotspot, zoneAffinity, weightedHotspotGrades, feedWindow, feedMultiplier, fedShares } from './40-economy-rules.js?v=lakeLife1';
import { createDrop, fightMotion, fightPressure, failureText } from './38-line.js?v=lakeLife1';
import { nodSetup, extension, nodLoadAngle, advanceNod } from './37-nod.js?v=nodphysics1';
import { standardRules, contextualCatchShares, fishingWeather, forecastShares, catchGrade, createLocalStocks } from './35-fishing-rules.js?v=lakeLife1';
import { createIceSpray } from './29-ice-spray.js?v=paper1';
import * as THREE from 'three';
import { createInteractionOutline } from './62-interaction-outline.js';
import { createTipUpModel } from './21-tackle-models.js?v=tackle2';
import { createGameAudio } from './16-audio.js?v=lakeLife1';
import { FISH_STOCK, CATCH_LABELS, ITEMS, STARTER, TACKLE, SUPPLIES, rigLoads, rigHookStrength, fishForce, tackleReactionBonus, tackleTiming } from './20-tackle.js?v=swim1';
import { createDrillMinigame } from './07-drilling.js?v=lake28a';
import { drillWater, makeBore, makeHoleTemplate, makeHoleDrift, setHoleSnow, SNOW_BLOCK } from './05-ice.js?v=ice28c';

const BITE_INTERVAL=[22,40];
function getBiteInterval(){return BITE_INTERVAL[0]+Math.random()*(BITE_INTERVAL[1]-BITE_INTERVAL[0]);}
function getRealBiteChance(rod){return Math.min(.95,Math.max(.78,.83+((rod?.sensitivity??5)-5)*.024));}
function zoneTiming(weights,hotspot,deepTrophy){return 1/(1+(HOTSPOT_RATE-1)*zoneAffinity(weights,hotspot,deepTrophy));}
const BITE_SECONDS = 3.2;
const LAND_SECONDS = 1.25;
const DANGER_TENSION = 0.84;
const SLACK_TENSION = 0.24;
const SURFACE_DEPTH = 0.075;
const HOLE_SPACING = 3.0;
const REACH = 2.15;
const DRILL_REACH = 0.8;
const CLEAR_SECONDS = 1.5; // Fully buried hole, proportional to snow coverage.

const ICE_FLOP_SECONDS = 60;
const TOSS_SECONDS = 0.38;
const BAIT = [
  { id: 'bloodworm', name: 'Мотыль', stock: 14, delay: 0.91 },
  { id: 'worm', name: 'Червь', stock: 9, delay: 0.99 },
  { id: 'minnow', name: 'Живец', stock: 6, delay: 1.08 },
  ...TACKLE.filter(item=>item.hook&&!['bloodworm','worm','minnow'].includes(item.id)).map(item=>({id:item.id,name:item.name,stock:SUPPLIES[item.id],delay:1})),
  { id: 'jig', name: 'Мормышка', stock: Infinity, delay: 1.16 },
];

const FISH = [
  {
    id: 'perch', name: FISH_STOCK.perch.name, color: '#b6a465',
    body: 0x9aa36a, back: 0x414b34, belly: 0xc9c6a8, fin: 0xb96c42, size: 0.91,
    depth: 2.25, liftRate: 0.49, strength: 1.04, surgePeriod: 2.8,
  },
  {
    id: 'bream', name: FISH_STOCK.bream.name, color: '#beccd4',
    body: 0xa4b2b4, back: 0x56636a, belly: 0xd2d8d4, fin: 0x777979, size: 1.01,
    depth: 2.38, liftRate: 0.51, strength: 0.88, surgePeriod: 2.4,
  },
  {
    id: 'pike', name: FISH_STOCK.pike.name, color: '#a6c689',
    body: 0x83905c, back: 0x384933, belly: 0xbfc5a6, fin: 0x98814f, size: 1.14,
    depth: 2.85, liftRate: 0.49, strength: 1.20, surgePeriod: 3.2,
  },
  {
    id: 'burbot', name: FISH_STOCK.burbot.name, color: '#c3aa88',
    body: 0x8e7d59, back: 0x4d4e39, belly: 0xc3b9a0, fin: 0x817257, size: 1.08,
    depth: 2.66, liftRate: 0.47, strength: 1.12, surgePeriod: 2.65,
  },
];

function horizontalMesh(geometry, material, y) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function finShape(points, material) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
}

const FORMS = {
  perch: {
    half: 0.152, eye: [0.69, 0.52, 0.011], gill: 0.43,
    profile: [[-1,0.002,0.009,0.008,0.007],[-0.72,0.005,0.024,0.016,0.016],
      [-0.43,0.002,0.043,0.033,0.030],[-0.03,0.005,0.055,0.041,0.038],
      [0.32,0.002,0.054,0.043,0.038],[0.57,0.001,0.040,0.034,0.033],
      [0.77,-0.004,0.027,0.022,0.022],[1,-0.006,0.009,0.006,0.007]],
    fins: [[[-0.044,0.046],[0.054,0.047],[0.039,0.080],[0.024,0.085],[0.013,0.095],
      [-0.004,0.091],[-0.026,0.080],[-0.062,0.037]],[[-0.117,0.019],[-0.045,0.037],[-0.060,0.067],[-0.086,0.054]],
      [[0.014,-0.032],[-0.020,-0.065],[-0.057,-0.055],[-0.078,-0.021]]],
  },
  bream: {
    half: 0.153, eye: [0.68, 0.50, 0.010], gill: 0.42,
    profile: [[-1,0.002,0.010,0.008,0.006],[-0.70,0.002,0.029,0.030,0.015],
      [-0.40,-0.004,0.052,0.058,0.023],[-0.03,-0.003,0.070,0.066,0.032],
      [0.30,-0.002,0.063,0.058,0.032],[0.55,-0.004,0.043,0.045,0.028],
      [0.79,-0.010,0.027,0.027,0.016],[1,-0.021,0.007,0.005,0.006]],
    fins: [[[-0.065,0.040],[0.020,0.061],[0.026,0.112],[-0.006,0.100],[-0.032,0.068]],
      [[0.002,-0.054],[-0.022,-0.085],[-0.060,-0.078],[-0.106,-0.049],[-0.126,-0.015]]],
  },
  pike: {
    half: 0.209, eye: [0.55, 0.52, 0.010], gill: 0.35,
    profile: [[-1,0.004,0.009,0.008,0.010],[-0.74,0.004,0.024,0.017,0.022],
      [-0.36,0.003,0.036,0.027,0.034],[0.12,0.001,0.041,0.034,0.039],
      [0.41,0.002,0.037,0.030,0.034],[0.63,-0.007,0.030,0.024,0.029],
      [0.80,-0.015,0.017,0.016,0.023],[1,-0.013,0.008,0.008,0.014]],
    fins: [[[-0.178,0.017],[-0.097,0.033],[-0.101,0.064],[-0.123,0.073],[-0.155,0.050]],
      [[-0.094,-0.023],[-0.117,-0.063],[-0.151,-0.054],[-0.181,-0.015]]],
  },
  burbot: {
    half: 0.199, eye: [0.67, 0.62, 0.008], gill: 0.42,
    profile: [[-1,0.001,0.008,0.008,0.009],[-0.74,0.001,0.018,0.017,0.014],
      [-0.43,-0.001,0.025,0.023,0.021],[-0.08,0.002,0.034,0.027,0.032],
      [0.26,0.002,0.041,0.032,0.039],[0.54,0.000,0.036,0.029,0.037],
      [0.77,-0.005,0.026,0.022,0.028],[1,-0.010,0.008,0.007,0.015]],
    fins: [[[-0.051,0.027],[0.012,0.033],[0.010,0.058],[-0.009,0.061],[-0.034,0.044]],
      [[-0.190,0.007],[-0.053,0.030],[-0.064,0.049],[-0.104,0.045],[-0.147,0.033],[-0.180,0.020]],
      [[-0.027,-0.024],[-0.041,-0.053],[-0.091,-0.043],[-0.140,-0.030],[-0.186,-0.011]]],
  },
};
// Scale the cross-sections and attached fins together.
for (const [id,base,sx,sy,sz,body,back,fin] of [
  ['roach','bream',0.89,0.71,0.76,0xb6b8aa,0x485e55,0xd75a35],
  ['zander','perch',1.26,0.79,1,0xadb08b,0x444c36,0x838579],
  ['ruff','perch',0.72,0.76,0.76,0xa8996e,0x524733,0x998258],
  ['silver-bream','bream',0.88,0.96,0.8,0xc1c5cb,0x566775,0xb16c56],
  ['ide','bream',1.12,0.83,1.25,0xc8b585,0x4c5542,0xb74831],
  ['berch','perch',1.07,0.78,0.85,0xc3b994,0x626044,0x8c7953],
  ['dace','bream',0.93,0.53,0.78,0xcaced0,0x445661,0xa19072],
  ['rudd','bream',0.91,0.8,0.86,0xd4ac57,0x676035,0xe13820],
  ['bleak','bream',0.79,0.38,0.55,0xd1dde0,0x365568,0x99a3ae],
  ['crucian','bream',0.98,1.08,1.32,0xc39449,0x514129,0x946035],
  ['chub','bream',1.19,0.74,1.48,0xb0afa1,0x35433b,0xbf4e2e],
  ['whitefish','bream',1.18,0.66,1.02,0xc0cfd2,0x40525e,0x626e77],
]) {
  const shape = FORMS[base];
  FORMS[id] = {
    half:shape.half*sx, gill:shape.gill,
    eye:[shape.eye[0],shape.eye[1],shape.eye[2]*Math.sqrt(sy)],
    profile:shape.profile.map(([x,y,top,bottom,width])=>[x,y*sy,top*sy,bottom*sy,width*sz]),
    fins:shape.fins.map(points=>points.map(([x,y])=>[x*sx,y*sy])),
  };
  const stock=FISH_STOCK[id];
  const power=Math.min(1,stock.limits[2]/4);
  FISH.push({id,name:stock.name,body,back,fin,belly:0xe9e6d6,color:'#'+body.toString(16),size:1,
    depth:1.55+1.4*power,liftRate:.57-.09*power,strength:.74+.38*power,surgePeriod:2.2+power});
}
const fishTemplates = new Map();
const gltfFishTemplates = new Map();
const TARGET_LENGTH = { perch: 0.31, bream: 0.34, pike: 0.48, burbot: 0.43, crucian: 0.385,
  roach: .272, zander: .383, ruff: .219, 'silver-bream': .269, ide: .343, berch: .325,
  dace: .285, rudd: .278, bleak: .242, chub: .364, whitefish: .361 };
// New models were prepared with a canonical X length, Y up. Their original
// head direction is explicit, rather than guessed from their longest axis.
const PREPARED_FISH = Object.fromEntries(Object.keys(TARGET_LENGTH).map(id => [id, id === "crucian" ? 1 : -1]));
function prepareSwimGeometry(mesh,headSign) {
  const geo=mesh.geometry,position=geo.attributes.position;
  if(!position || geo.morphAttributes.position?.length)return;
  const normal=geo.attributes.normal;
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[];
  if(normal)geo.morphAttributes.normal=[];
  // Bend the centreline into an arc. Turn the cross-sections and their normals
  // by its local tangent so the wet highlights follow the moving tail.
  for(const sign of [-1,1]){
    const delta=new Float32Array(position.count*3);
    const normals=normal && new Float32Array(position.count*3);
    const radius=sign*.46/1.2;
    for(let i=0;i<position.count;i++){
      const span=-headSign*position.getX(i)-.04;
      if(span<=0)continue;
      const angle=span/radius, c=Math.cos(angle), s=Math.sin(angle);
      const z=position.getZ(i);
      delta[i*3]=-headSign*(radius*s-span)+z*s;
      delta[i*3+2]=headSign*radius*(1-c)+z*(c-1);
      if(normal){
        const nx=normal.getX(i),nz=normal.getZ(i);
        normals[i*3]=nx*(c-1)+nz*s;
        normals[i*3+2]=-nx*s+nz*(c-1);
      }
    }
    geo.morphAttributes.position.push(new THREE.BufferAttribute(delta,3));
    if(normal)geo.morphAttributes.normal.push(new THREE.BufferAttribute(normals,3));
  }
  mesh.updateMorphTargets();
  mesh.userData.preparedSwim=true;
}
function attachSwimTail(model) {
  const meshes=[];
  model.traverse(o=>{if(o.isMesh&&o.userData.preparedSwim&&o.morphTargetInfluences?.length===2)meshes.push(o);});
  if(!meshes.length)return;
  const tail=new THREE.Object3D();tail.name='tail';tail.swimMeshes=meshes;
  model.add(tail);
}
export function animateTail(tail,angle) {
  if(!tail)return;
  if(!tail.swimMeshes){tail.rotation.y=angle;return;}
  const weight=THREE.MathUtils.clamp(angle/.75,-1,1);
  for(const mesh of tail.swimMeshes){
    mesh.morphTargetInfluences[0]=Math.max(0,-weight);
    mesh.morphTargetInfluences[1]=Math.max(0,weight);
  }
}


function normalizeGltfFish(root, speciesId) {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const axes = [
    { axis: 'x', len: size.x },
    { axis: 'y', len: size.y },
    { axis: 'z', len: size.z },
  ].sort((a, b) => b.len - a.len);

  const aligned = new THREE.Group();
  aligned.add(root);
  const prepared=PREPARED_FISH[speciesId];
  if(prepared) aligned.rotation.y=prepared<0?Math.PI:0;
  else if (axes[0].axis === 'z') aligned.rotation.y = Math.PI / 2;
  else if (axes[0].axis === 'y') aligned.rotation.z = -Math.PI / 2;

  const alignedBox = new THREE.Box3().setFromObject(aligned, true);
  const factor = (TARGET_LENGTH[speciesId] || 0.35) / Math.max(0.001, alignedBox.max.x - alignedBox.min.x);
  aligned.scale.setScalar(factor);
  aligned.position.copy(alignedBox.getCenter(new THREE.Vector3())).multiplyScalar(-factor);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if(prepared)prepareSwimGeometry(obj,prepared);
    }
  });

  // Exact fore/aft extents of the oriented asset, including older models.
  wrapper.userData.bodyLength=(alignedBox.max.x-alignedBox.min.x)*factor;
  wrapper.add(aligned);
  return wrapper;
}

import('../assets/vendor/three-addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
  const loader = new GLTFLoader();
  // Bound simultaneous image decoding and mesh preparation on mobile.
  const pending = [...FISH];
  async function loadNext() {
    while (pending.length) {
      const { id } = pending.shift();
      try {
        const url = new URL(`../assets/models/${id}.glb?v=lakeScales29`, import.meta.url);
        const { scene } = await loader.loadAsync(url.href);
        gltfFishTemplates.set(id, normalizeGltfFish(scene, id));
      } catch {
        // Keep the procedural fallback for this species.
      }
    }
  }
  return Promise.all([loadNext(), loadNext()]);
}).catch(() => {});
let scales;

function fishScales() {
  if (scales) return scales;
  const size = 120;
  const values = new Uint8Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / 5 + Math.floor(y / 5) * 0.5) % 1;
      const v = (y / 5) % 1;
      const arc = 0.22 + 0.69 * Math.sqrt(1 - (v * 2 - 1) ** 2);
      values[y * size + x] = 195 - 44 * Math.exp(-(((u - arc) * 7) ** 2));
    }
  }
  scales = new THREE.DataTexture(values, size, size, THREE.RedFormat);
  scales.magFilter = THREE.LinearFilter;
  scales.minFilter = THREE.LinearMipmapLinearFilter;
  scales.generateMipmaps = true;
  scales.needsUpdate = true;
  return scales;
}

function bodyPoint(form, x, angle, offset = 0) {
  const index = form.profile.findIndex((row, i) => i > 0 && row[0] >= x);
  const start = form.profile[index - 1];
  const end = form.profile[index];
  const t = (x - start[0]) / (end[0] - start[0]);
  const pick = (column) => THREE.MathUtils.lerp(start[column], end[column], t);
  const y = Math.sin(angle);
  return new THREE.Vector3(x * form.half, pick(1) + y * (pick(y >= 0 ? 2 : 3) + offset),
    Math.cos(angle) * (pick(4) + offset));
}

function makeFishBody(species, form) {
  const positions = [], colors = [], uv = [], indices = [];
  const main = new THREE.Color(species.body);
  const dorsal = new THREE.Color(species.back);
  const belly = new THREE.Color(species.belly);
  const color = new THREE.Color();
  const rings = 34;
  const sides = 20;
  for (let i = 0; i <= rings; i += 1) {
    const u = i / rings;
    const x = u * 2 - 1;
    for (let j = 0; j <= sides; j += 1) {
      const v = j / sides;
      const theta = (v * 2 - 0.5) * Math.PI;
      const y = Math.sin(theta);
      const point = bodyPoint(form, x, theta);
      positions.push(point.x, point.y, point.z);
      uv.push(u, v);
      color.copy(main).lerp(y >= 0 ? dorsal : belly, Math.abs(y) ** 1.35 * 0.92);
      const mottle = Math.max(0, Math.sin(u * 56 + Math.sin(v * 32)) * Math.cos(v * 37 + u));
      if (species.id === 'perch' && x < 0.52 && y > -0.46) {
        color.multiplyScalar(1 - (0.5 + 0.5 * Math.sin(u * 39 + y * 1.8)) ** 3 * 0.46 * (0.6 + y * 0.4));
      } else if (species.id === 'pike' && x < 0.62 && Math.abs(y) < 0.95) {
        color.lerp(belly, mottle ** 2.2 * 0.63);
      } else if (species.id === 'burbot') {
        color.lerp(dorsal, mottle * (0.50 + y * 0.20));
      }
      if ((species.id === 'zander' || species.id === 'berch') && y>-.32 && x<.6)
        color.lerp(dorsal,Math.pow(.5+.5*Math.cos(u*(species.id==='berch'?49:62)+y),3)*.65);
      if (species.id==='ruff') color.lerp(dorsal,mottle*.95);
      if (species.id==='bleak' || species.id==='dace') color.lerp(belly,Math.max(0,1-Math.abs(y)*6)*.52);
      colors.push(color.r, color.g, color.b);
      if (i < rings && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  for (const end of [0, rings]) {
    const base = end * (sides + 1);
    const center = positions.length / 3;
    positions.push((end ? 1 : -1) * form.half, form.profile[end ? form.profile.length - 1 : 0][1], 0);
    colors.push(main.r, main.g, main.b);
    uv.push(end ? 1 : 0, 0.5);
    for (let j = 0; j < sides; j += 1) {
      if (end) indices.push(center, base + j + 1, base + j);
      else indices.push(center, base + j, base + j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.43, metalness: 0.16, bumpMap: fishScales(), bumpScale: 0.0011,
  }));
}

function rayedFin(points, material) {
  const group = new THREE.Group();
  group.add(finShape(points, material));
  const [start] = points;
  const rays = [];
  for (const [x, y] of points.slice(1, -1)) {
    for (const sign of [-1, 1]) rays.push(start[0], start[1], sign * 0.0005, x, y, sign * 0.0005);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rays, 3));
  group.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: material.color.clone().multiplyScalar(0.58), transparent: true, opacity: 0.61,
  })));
  return group;
}

function makeFish(species) {
  const fish = new THREE.Group();
  const form = FORMS[species.id];
  fish.add(makeFishBody(species, form));
  const fins = new THREE.MeshStandardMaterial({ color: species.fin, roughness: 0.56, side: THREE.DoubleSide });
  const tailPoints = species.id === 'burbot'
    ? [[0.009,0],[-0.021,0.012],[-0.052,0.026],[-0.074,0.024],[-0.086,0.010],
      [-0.088,-0.010],[-0.075,-0.023],[-0.048,-0.028],[-0.014,-0.012]]
    : [[0.012,0],[-0.038,0.021],[-0.091,0.049],[-0.079,0.018],[-0.058,0],
      [-0.082,-0.026],[-0.090,-0.046],[-0.032,-0.019]];
  const tail = rayedFin(tailPoints, fins);
  if (!TARGET_LENGTH[species.id]) tail.scale.setScalar(Math.min(1,form.profile[3][2]/.055));
  tail.name = 'tail';
  tail.position.x = -form.half;
  fish.add(tail);
  const spines = species.id === 'perch'
    ? new THREE.MeshStandardMaterial({ color: 0x767759, roughness: 0.69, side: THREE.DoubleSide }) : fins;
  for (const points of form.fins) fish.add(rayedFin(points, points[0][1] > 0 ? spines : fins));
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const iris = new THREE.MeshStandardMaterial({ color: ['roach','rudd'].includes(species.id) ? 0xed691e : 0xc4a973, roughness: 0.38 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x151b18, roughness: 0.16 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xf0f3ec });
  const seam = new THREE.MeshStandardMaterial({ color: dorsalTone(species), roughness: 0.59 });
  for (const sign of [-1, 1]) {
    const mirror = (angle) => sign > 0 ? angle : Math.PI - angle;
    const fin = rayedFin([[0.008,0],[-0.021,-0.014],[-0.052,-0.017],[-0.040,0.003]], fins);
    fin.position.copy(bodyPoint(form, 0.27, mirror(-0.38), 0.0016));
    fin.rotation.set(sign * 0.44, sign * 0.43, 0);
    fish.add(fin);
    const [eyeX, angle, radius] = form.eye;
    const eye = new THREE.Mesh(sphere, iris);
    eye.position.copy(bodyPoint(form, eyeX, mirror(angle), 0.0008));
    eye.scale.set(radius, radius, radius * 0.40);
    fish.add(eye);
    const dot = new THREE.Mesh(sphere, pupil);
    dot.position.copy(eye.position).add(new THREE.Vector3(0.0016, 0, sign * radius * 0.30));
    dot.scale.set(radius * 0.60, radius * 0.67, radius * 0.26);
    fish.add(dot);
    const highlight = new THREE.Mesh(sphere, glint);
    highlight.position.copy(dot.position).add(new THREE.Vector3(0.0019, 0.0028, sign * radius * 0.25));
    highlight.scale.setScalar(radius * 0.14);
    fish.add(highlight);
    const detail = (points, width) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, a]) => bodyPoint(form, x, mirror(a), width * 0.64)));
      fish.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 9, width, 5, false), seam));
    };
    const gill = form.gill;
    detail([[gill + 0.03,0.99],[gill - 0.07,0.37],[gill - 0.085,-0.18],[gill - 0.035,-0.72],[gill + 0.10,-1.06]], 0.0011);
    detail([[species.id === 'pike' ? 0.60 : 0.82,-0.37],[0.91,-0.19],[1,-0.19]], 0.0014);
  }
  if (species.id === 'burbot') {
    const feeler = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.183,-0.019,0), new THREE.Vector3(0.176,-0.037,0.002), new THREE.Vector3(0.157,-0.051,0.005),
    ]);
    fish.add(new THREE.Mesh(new THREE.TubeGeometry(feeler, 8, 0.0018, 6, false), fins));
  }
  return fish;
}

function dorsalTone(species) {
  return new THREE.Color(species.body).lerp(new THREE.Color(species.back), 0.53);
}

function instantiateFish(specimen, shared) {
  const species = FISH.find(({ id }) => id === (typeof specimen === 'string' ? specimen : specimen?.id)) ?? FISH[0];
  const gltfModel = gltfFishTemplates.get(species.id);
  if (gltfModel) {
    const model = gltfModel.clone(true);
    if(PREPARED_FISH[species.id]){attachSwimTail(model);model.userData.preparedFish=true;}
    model.scale.setScalar(species.size * (specimen?.scale ?? 1));
    return identify(model,specimen);
  }
  if (shared && !fishTemplates.has(species.id)) fishTemplates.set(species.id, makeFish(species));
  const model = shared ? fishTemplates.get(species.id).clone() : makeFish(species);
  model.scale.setScalar(species.size * (specimen?.scale ?? 1));
  return identify(model,specimen);
}

export function createFishModel(specimen) {
  return instantiateFish(specimen, false);
}

export function remoteFishModelKey(specimen) {
  return specimen ? `${specimen.id}/${specimen.scale}/${gltfFishTemplates.has(specimen.id)}` : '';
}

export function createRemoteFishModel(specimen) {
  return instantiateFish(specimen, true);
}

function rollFish(weights,rules,hotspot,deepTrophy,temperament=fishTemperament(),patrol=null) {
  // A visible pike uses the pike share of this encounter. Its interest was
  // sampled once on arrival, so changing rods cannot reroll the same fish.
  const reserved=patrol ? weights.pike??0 : 0;
  if(patrol && patrol.interest<reserved)return patrol.fish;
  let roll = Math.random()*(1-reserved);
  const species = FISH.find(({ id }) => !(patrol && id==='pike') && (roll -= (weights[id]??0)) < 0)
    ?? FISH.find(({ id }) => !(patrol && id==='pike') && weights[id] > 0) ?? FISH[0];
  const stock = FISH_STOCK[species.id];
  const grade = catchGrade(hotspotGrades(rules.grades, speciesHotspot(species.id,hotspot,deepTrophy)));
  const min = Math.round(stock.limits[grade]*1000);
  const max = Math.round(stock.limits[grade+1]*1000) - (grade===3 ? 0 : 1);
  const massKg = (min + Math.floor((max-min+1)*Math.random()**1.45))/1000;
  const lengthCm = Math.round(stock.cm * Math.cbrt(massKg/stock.limits[2]));
  const nominal = TARGET_LENGTH[species.id] || 2*FORMS[species.id].half+.085;
  const scale = THREE.MathUtils.clamp(lengthCm/(100*nominal*species.size),.23,2.7);
  return {...species,temperament,grade,rarity:CATCH_LABELS[grade],massKg,lengthCm,scale,mark:rareMark()};
}

function makeTipUp(gear = false) {
  const item = typeof gear === 'boolean' ? ITEMS[gear ? 'round-tipup' : 'base-tipup'] : gear;
  return createTipUpModel(item);
}

export function createFishing(scene, { waterFX, setBore, canDrill, depthAt, inHotspot = () => false, inDeepZone = () => false, inDeepTrophy = () => false, audio = createGameAudio(), onEvent = () => {}, loadout, heldFishAnchor }) {
  const sound = audio;
  const gaff=makeGaff(scene);
  const drillGame = createDrillMinigame({ audio: sound });
  const holes = [];
  const prints=struggle(scene),spill=drillWater(scene);
  const chisel=new THREE.Group();
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.016,.013,.91,9),new THREE.MeshStandardMaterial({color:0x814b24}));
  shaft.position.y=.56;
  const bit=new THREE.Mesh(new THREE.BoxGeometry(.046,.18,.012),new THREE.MeshStandardMaterial({color:0x586371,metalness:.5}));
  bit.position.y=.08;chisel.add(shaft,bit);chisel.visible=false;scene.add(chisel);
  let diameter=180;
  function cycleDiameter(){
    if(phase!=='idle')return announce('notice','Выбери диаметр до бурения');
    diameter=diameter===130?180:diameter===180?250:130;
    announce('notice','Ледобур · '+diameter+' мм');
  }
  function resizeHole(hole){
    const ratio=hole.diameter/256;
    hole.model.scale.set(ratio,1,ratio);
  }
  const tipUps = new Set();
  const catches = [];
  const iceFish = [];
  const baitStock = BAIT.map(({ stock }) => stock);
  const rawAmount = (index) => !loadout || BAIT[index].id === 'jig' ? baitStock[index] : loadout.state.market.supplies[BAIT[index].id];
  const reservedMinnows = () => [...tipUps].filter(hole => !hole.tipUp.ready).length;
  const amount = (index) => Math.max(0, rawAmount(index) - (BAIT[index].id === 'minnow' ? reservedMinnows() : 0));
  function tipUpStock() {
    const placed={};
    for(const hole of tipUps) {
      const id=hole.tipUp.gear.id;
      placed[id]=(placed[id]||0)+1;
    }
    const minnow=BAIT.findIndex(b=>b.id==='minnow');
    return {placed,reserved:reservedMinnows(),free:amount(minnow)};
  }
  const feedStock = () => loadout ? loadout.state.market.supplies.feed : feedRemaining;
  function useBait(index) {
    if (BAIT[index].id === 'jig') return true;
    if (loadout) return loadout.consumeSupply(BAIT[index].id);
    if(baitStock[index]<=0)return false;
    baitStock[index]--;return true;
  }
  const holeTemplate = makeHoleTemplate();
  waterFX?.bind(holeTemplate);
  const tipUpTemplates = new Map();
  const linePoints = 9;
  const lineVertices = new Float32Array(linePoints * 3);
  const lineShape = new THREE.BufferGeometry();
  lineShape.setAttribute('position', new THREE.BufferAttribute(lineVertices, 3).setUsage(THREE.DynamicDrawUsage));
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x37535f, transparent: true, opacity: 0.82 });
  const line = new THREE.Line(lineShape, lineMaterial);
  line.visible = false;
  line.frustumCulled = false;
  scene.add(line);

  const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0xbfdde3, transparent: true, opacity: 0.5, depthWrite: false });
  const ripple = horizontalMesh(new THREE.RingGeometry(0.95, 1, 28), rippleMaterial, 0);
  ripple.visible = false;
  scene.add(ripple);

  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x5e9caa, transparent: true, opacity: 0, depthWrite: false });
  const fishShadow = finShape([
    [0.140, 0], [0.102, 0.029], [0.035, 0.043], [-0.052, 0.034], [-0.111, 0.015],
    [-0.170, 0.036], [-0.155, 0], [-0.170, -0.036], [-0.111, -0.015], [-0.052, -0.034],
    [0.035, -0.043], [0.102, -0.029],
  ], shadowMaterial);
  fishShadow.rotation.x = -Math.PI / 2;
  fishShadow.visible = false;
  scene.add(fishShadow);

  const dropletsMaterial = new THREE.MeshStandardMaterial({
    color:0xaad7e4, roughness:.12, transparent:true, opacity:.8, depthWrite:false,
  });
  const droplets = new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),dropletsMaterial,32);
  droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const bead=new THREE.Object3D(), up=new THREE.Vector3(0,1,0), velocity=new THREE.Vector3();
  droplets.frustumCulled = false;
  droplets.visible = false;
  scene.add(droplets);

  const shavings = createIceSpray(scene);
  const bore = makeBore(holeTemplate);
  const cutting = bore.root;
  scene.add(cutting);

  let phase = 'idle';
  let elapsed = 0;
  let sessionTime = 0;
  let baitIndex = 0;
  let feedRemaining = 4;
  let usedBait = BAIT[0];
 let rig = null, biteWindow = BITE_SECONDS;
  let nextBiteInterval = 60;
  let rules = standardRules;
  const stocks=createLocalStocks();
  const fry=['perch','roach','ruff','bleak','rudd','dace','silver-bream'];
  const neighborhood=createHoleFish(()=>{
    const species=fry.filter(id=>rules.weights[id]>0);
    if(!species.length)return null;
    const id=species[Math.floor(Math.random()*species.length)];
    return rollFish({[id]:1},{grades:[1000,0,0,0]},false,false);
  },()=>rollFish({pike:1},rules,inHotspot(activeHole.position),inDeepTrophy(activeHole.position)));
  let climate=fishingWeather(null);
  let flurry = 0;
  let clearStartSnow = 0;
  let resumeAfterClearing = 'idle';
  let darkness = false;
  let nearHole = null, nearbyFlag = null;
  let activeHole = null;
  let nearIceFish = null, aimedIceFish=null, fishAimDistance=Infinity;
  const fishRay=new THREE.Raycaster(),fishOutlines=new WeakMap();
  let lastCatch = null;
  let totalMassKg = 0;
  let heldCatch = null;
  let fight = null;
  let dragPercent=60;
  function adjustDrag(direction){
    if(phase!=='reeling'||!fight?.rig||fight.tipUp||fight.landingFrom)return false;
    dragPercent=THREE.MathUtils.clamp(dragPercent+Math.sign(direction)*5,5,100);
    return true;
  }
  let reelHeld = false;

 const technique=createJigPatterns();
 let jigHeld = false;
  let jigLift = 0;
  let spring = null, springModel = null;
  let drop = null, hooked = null, gust = 0;
  let approaching=null, approachStart=0, lastSwallow=null, strike=null;
  let jigNod = 0, nodVelocity = 0, tapUntil = 0, biteStyle = 0;
  let liftVelocity=0, liftAcceleration=0, nodTension=0;
 let biteAccum = 0;
  let lastMoveTime = -999;
  let liftStarted=-1, pauseStarted=-999, rhythm=0, visitor=null;

  const drillDirection = new THREE.Vector3();
  const castPoint = new THREE.Vector3();
  const handPoint = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  const localUp = new THREE.Vector3();
  const iceRotation = new THREE.Euler(0, 0, 0, 'YXZ');
  const iceQuaternion = new THREE.Quaternion();

  function announce(type, message, fish) {
    onEvent({ type, message, fish });
  }

  function resetJigging() {
    approaching=null;strike=null;
    technique.reset();
    jigHeld = false;
    jigLift = 0;
    jigNod = nodVelocity = tapUntil = 0;
    liftVelocity=liftAcceleration=nodTension=0;
    liftStarted=-1;
    pauseStarted=-999;
    rhythm=0;
    visitor=null;
    biteAccum = 0;
  }

  function cycleTechnique(){
    if(phase!=='waiting'&&phase!=='bite')return;
    const name=technique.cycle();
    jigHeld=false;liftStarted=-1;rhythm=0;pauseStarted=-999;
    announce('notice',name+(technique.manual?' · удерживай для подъёма, отпусти для сброса':' · одно нажатие или удерживай для повтора'));
  }

  function setJigging(held) {
    if(!technique.manual){
      if(phase==='waiting'||phase==='bite')technique.press(Boolean(held));
      return;
    }
    const next = Boolean(held);
    if (phase !== 'waiting' && phase !== 'bite') {
      jigHeld = false;
      return;
    }
    if (next === jigHeld) return;
    if(next) {
      liftStarted=sessionTime;
    } else if(phase==='waiting' && drop?.ready && liftStarted>=0) {
      const stroke=sessionTime-liftStarted;
      const pause=liftStarted-pauseStarted;
      const spoon=['spoon','balance'].includes(rig?.lure?.shape) && usedBait.id==='jig';
      const minPause=spoon?1.4:.6, maxPause=spoon?5:3.2;
      if(stroke>=.08 && stroke<1.6) {
        rhythm=pause>=minPause && pause<=maxPause ? Math.min(3,rhythm+1) : pause>maxPause?1:0;
        pauseStarted=sessionTime;
      } else rhythm=0;
    }
    lastMoveTime = sessionTime;
    jigHeld = next;
  }

  function updateJigging(dt) {
    if (phase !== 'waiting' && phase !== 'bite') {
      jigHeld = false;
      jigLift = THREE.MathUtils.damp(jigLift, 0, 14, dt);
      liftVelocity=liftAcceleration=0;
      if(phase==='reeling' && fight) {
        const gear=fight.rig ?? rig;
        const indicator=gear?.nod ?? ITEMS[STARTER.nod];
        if(springModel!==indicator || spring?.length!==extension(indicator) || !spring) {
          springModel=indicator;
          spring=nodSetup(indicator,gear?.lure ?? ITEMS[STARTER.lure],usedBait.id,gear?.sinker);
        }
        // Fight tension is a normalized gameplay load, not a force in newtons.
        const target=nodLoadAngle(spring,1+Math.max(0,fight.tension)*3.2);
        ({angle:jigNod,velocity:nodVelocity}=advanceNod(jigNod,nodVelocity,target,spring,dt));
      } else {
        jigNod=THREE.MathUtils.damp(jigNod,0,20,dt);
        nodVelocity=nodTension=0;
      }
      return;
    }

    const indicator = loadout?.getRig().nod ?? ITEMS[STARTER.nod];
    if (rig) rig.nod = indicator;
    if (indicator !== springModel || spring?.length !== extension(indicator)) {
      springModel = indicator;
      spring = nodSetup(indicator, rig?.lure ?? ITEMS[STARTER.lure], usedBait.id,rig?.sinker);
    }
    const oldLift = jigLift;
    if(technique.manual){
      jigLift=THREE.MathUtils.damp(jigLift,jigHeld ? .67 : 0,jigHeld?6:9,dt);
    }else{
      const paused=technique.pause;
      const goal=technique.step(dt,drop.ready);
      jigLift=THREE.MathUtils.damp(jigLift,goal,22,dt);
      if(!paused&&technique.pause){
        pauseStarted=sessionTime;
        rhythm=Math.min(3,rhythm+1);
      }
    }
    if (Math.abs(jigLift - oldLift) > .18 * dt) lastMoveTime = sessionTime;
    drop.step(dt, jigLift);
    if(dt>0) {
      const speed=(jigLift-oldLift)/dt;
      // The wrist accelerates the suspended lure, then unloads it as it drops.
      liftAcceleration=THREE.MathUtils.damp(liftAcceleration,(speed-liftVelocity)/dt,18,dt);
      liftVelocity=speed;
    }
    const suspended=drop.load;
    let load=suspended*(1+THREE.MathUtils.clamp(liftAcceleration*.035,-.85,.85));
    if (phase === 'bite' && hooked) {
      const t=elapsed;
      const rise=THREE.MathUtils.smoothstep(t,0,biteStyle===0?.28:.12);
      if(biteStyle===0) {
        // A fish lifting the lure removes its weight; the nod springs upward.
        load*=1-.96*rise;
      } else {
        const strength=THREE.MathUtils.clamp(Math.sqrt(hooked.massKg)*1.7,.45,2.4);
        const pulse=biteStyle===2 ? .30+.70*Math.pow(Math.sin(t*13),2) : .90+.10*Math.sin(t*8);
        load+=rise*strength*pulse;
      }
    } else if (sessionTime < tapUntil) {
      const progress=THREE.MathUtils.clamp(1-(tapUntil-sessionTime)/.12,0,1);
      load+=.50*Math.sin(Math.PI*progress);
    }
    nodTension=Math.max(0,load);
    const target=nodLoadAngle(spring,nodTension);
    ({angle:jigNod,velocity:nodVelocity}=advanceNod(jigNod,nodVelocity,target,spring,dt));
  }

  function schoolTiming(school, weights) {
    return school && weights[school.id]>0 ? 1-.44*school.density : 1;
  }

  function takeForecast(shares,conditions) {
    // Estimate actual takes with mean activity, without exposing whether
    // the individual visible through the camera has decided to attack.
    const factor=pikeTakeFactor(pikeActivity(null,conditions));
    const conversion=1-(shares.pike||0)*(1-factor);
    const weights={...shares};
    for(const id of Object.keys(weights))weights[id]*=(id==='pike'?factor:1)/conversion;
    return {weights,conversion};
  }

  function flagPool(location,hasWater,conditions,minnow) {
    const hotspot=hasWater&&inHotspot(location),deepTrophy=hasWater&&inDeepTrophy(location);
    const bottom=hasWater?Math.max(.7,depthAt?.(location.x,location.z)??2.5):null;
    const water=hasWater?{bottom,depth:bottom-.35}:null;
    const school=passingSchool(location,water,conditions);
    const remaining=hasWater?stocks.at(location,sessionTime):null;
    const raw=contextualCatchShares(ITEMS.minnow,conditions.dark,rules,water,hotspot,
      hasWater&&inDeepZone(location),school,deepTrophy,conditions,remaining);
    return {weights:localShares(forecastShares(raw),location,minnow),hotspot,deepTrophy,school,remaining,
      fallback:!Object.values(raw).some(n=>n>0)};
  }

  function getActivityMult() {
    const idle=sessionTime-lastMoveTime;
    const pause=sessionTime-pauseStarted;
    const jig=usedBait.id==='jig';
    const wide=jig && ['spoon','balance'].includes(rig?.lure?.shape);
    if(!technique.manual && technique.running){
      if(!technique.pause)return 1;
      return 1/(1+Math.min(3,rhythm)*(jig ? .38 : .20));
    }
    // Let the lure settle. Rapid tapping or holding the key cannot stack the bonus.
    if(!jigHeld && pause>.16 && pause<(wide?5:3.2) && rhythm>0)
      return 1/(1+rhythm*(jig ? .45 : .23));
    if(idle>5 && jig) return 1.28;
    return 1;
  }
  function changePhase(next) {
    if (next==='idle' || next==='seated') drop=hooked=null;
    if(phase==='reeling'&&next!=='reeling')sound.dragRunning?.(0);
    if(next!=='reeling')gaff.visible=false;
    phase = next;
    elapsed = 0;
    if (next !== 'waiting' && next !== 'bite') {
      jigHeld = false;
    }
  }

  function findNearby(position) {
    let nearest = null;
    let distance = REACH ** 2;
    for (const hole of holes) {
      const candidateDistance = hole.position.distanceToSquared(position);
      if (candidateDistance < distance) {
        nearest = hole;
        distance = candidateDistance;
      }
    }
    return nearest;
  }

  function findNearbyIceFish(position) {
    let nearest = null;
    let bestDist = REACH ** 2;
    for (const item of iceFish) {
      const dx = item.model.position.x - position.x;
      const dz = item.model.position.z - position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        nearest = item;
      }
    }
    return nearest;
  }

  function selectedBaitIndex() {
    const saved = loadout?.state.market.bait;
    const index = BAIT.findIndex(({ id }) => id === saved);
    return index < 0 ? baitIndex : index;
  }

  function selectBait(index) {
    baitIndex = index;
    loadout?.setBait?.(BAIT[index].id);
  }

  function baitInfo() {
    const index = selectedBaitIndex();
    const { id, name } = BAIT[index];
    const stock = amount(index);
    const lure = id === 'jig' ? loadout?.getRig().lure : null;
    const live=usedBait.kind&&drop&&id==='minnow'?usedBait.name+' · активность '+Math.round(vigor(usedBait,sessionTime)*100)+'%':null;
    return { id, name: live || lure?.name || name, remaining: Number.isFinite(stock) ? stock : null };
  }

  function setBait(id) {
    const index = BAIT.findIndex((bait) => bait.id === id);
    if (index < 0) return false;
    selectBait(index);
    announce('bait', BAIT[index].name);
    return true;
  }

  function cycleBait() {
    return setBait(BAIT[(selectedBaitIndex() + 1) % BAIT.length].id);
  }

  let windForce=0,windAngle=0,frostLevel=0;
  function setWeather(weather) {
    windForce=THREE.MathUtils.smoothstep(weather?.gustWind??weather?.wind??0,2,20);
    windAngle=weather?.direction??0;
    frostLevel=THREE.MathUtils.smoothstep(-(weather?.temperature??-12),5,24);
    const state=fishingWeather(weather);
    climate=state;darkness=state.dark;gust=state.storm;flurry=state.flurry;
  }

  function getForecast(position,weather,method='rod',preview='') {
    if(method==='tipup'){
      const hole=findNearby(position),location=hole?.position??position;
      const hasWater=Boolean(hole||canDrill(location.x,location.z));
      const conditions=fishingWeather(weather),lure=ITEMS.minnow;
      const pool=flagPool(location,hasWater,conditions);
      const {hotspot,deepTrophy}=pool;
      const {weights,conversion}=takeForecast(pool.weights,conditions);
      return {...pool,weights,grades:weightedHotspotGrades(rules.grades,weights,hotspot,deepTrophy),tipUp:true,
        rod:(loadout?.getRig().tipup??ITEMS[STARTER.tipup]).name,bait:lure.name,
        empty:amount(BAIT.findIndex(b=>b.id==='minnow'))<=0,hasWater,hotspot,deepTrophy,
        weatherFactor:conditions.factor,realChance:TIPUP_BITE_CHANCE*conversion/conditions.factor,interval:[rules.tip,rules.tip]};
    }
    const previewItem=ITEMS[preview];
    const hypothetical=Boolean(previewItem&&(previewItem.slot==='lure'||previewItem.hook&&previewItem.slot==='supply'));
    const inWater=Boolean(drop && activeHole && ['waiting','bite'].includes(phase));
    const current=!hypothetical && inWater;
    const selected=hypothetical?BAIT.findIndex(b=>b.id===(previewItem.slot==='lure'?'jig':previewItem.id)):selectedBaitIndex();
    const empty=!hypothetical&&!current && amount(selected)<=0;
    const bait=current?usedBait:BAIT[empty?BAIT.length-1:selected];
    const equipped=loadout?.getRig()??Object.fromEntries(Object.entries(STARTER).map(([slot,id])=>[slot,ITEMS[id]]));
    const baseRig=inWater && rig ? rig : equipped;
    const gear=current?rig:hypothetical&&previewItem.slot==='lure'?{...baseRig,lure:previewItem}:baseRig;
    const lure=bait.id==='jig'?gear?.lure??ITEMS[STARTER.lure]:ITEMS[bait.id];
    const rod=gear?.rod??ITEMS[STARTER.rod];
    const hole=inWater || phase==='seated'?activeHole:findNearby(position);
    const location=hole?.position??position;
    const hasWater=Boolean(hole || canDrill(location.x,location.z));
    const bottom=hasWater?(hole?bottomAt(hole):Math.max(.7,depthAt?.(location.x,location.z)??2.5)):null;
    const height=bottom===null?null:inWater?drop.ready?drop.bottom-drop.depth:drop.clearance:
      THREE.MathUtils.clamp(hole?.clearance??.10,0,bottom-.4);
    const water=bottom===null?null:{bottom,depth:bottom-height};
    const hotspot=hasWater&&inHotspot(location),deepZone=hasWater&&inDeepZone(location),deepTrophy=hasWater&&inDeepTrophy(location);
    const conditions=fishingWeather(weather);
    const school=neighborhood.get(hole)?.scatter>.35?null:passingSchool(location,water,conditions);
    const blocked=nodWarning(gear,bait.id);
    const remaining=hasWater?stocks.at(location,sessionTime):null;
    const raw=contextualCatchShares(lure,conditions.dark,rules,water,hotspot,deepZone,school,deepTrophy,conditions,remaining);
    const fallback=!Object.values(raw).some(n=>n>0);
    const now=performance.now();
    const baseWeights=localShares(forecastShares(raw),location,inWater?usedBait:null),shares=fedShares(hole,now,baseWeights);
    const {weights,conversion}=takeForecast(shares,conditions);
    const feedStatus=hole?.fedUntil>now ? {
      pending:now<hole.fedFrom,
      seconds:Math.ceil(((now<hole.fedFrom?hole.fedFrom:hole.fedUntil)-now)/1000),
    } : null;
    const grades=weightedHotspotGrades(rules.grades,weights,hotspot,deepTrophy);
    const colorMatch=bait.id==='jig' && lure.condition===(conditions.dark?'dark':conditions.flurry>.4?'cloud':'clear');
    const feeding=feedMultiplier(hole,now,baseWeights);
    const timing=conditions.factor*tackleTiming(gear,bait.id)*zoneTiming(shares,hotspot,deepTrophy)*feeding*schoolTiming(school,raw)*(colorMatch?1/1.12:1);
    const interval=BITE_INTERVAL.map(n=>Math.max(1,n*timing)/(rules.speed/100));
    return {weights:blocked?{}:weights,blocked,grades, fallback, bait:lure.name, rod:rod.name, empty, current, hypothetical, hasWater, bottom,height, lureCategory: bait.id!=='jig'?'Наживка':lure.category==='balance'?'Балансир':lure.category==='spoon'?'Блесна':'Мормышка',
      hotspot,deepZone,deepTrophy,remaining,feeding:feeding<1,feedStatus,school, colorMatch, dark:conditions.dark,
      weatherFactor:conditions.factor, realChance:blocked?0:conversion*(rules.real?rules.real/100:getRealBiteChance(rod)), interval};
  }

  function setFishingRules(next) {
    const updated = next || standardRules;
    if (rules.tip !== updated.tip) {
      // Retain progress. A raised flag always keeps the original two-minute window.
      for (const hole of tipUps) {
        const flag = hole.tipUp;
        if (flag && !flag.ready) flag.mark = sessionTime + Math.max(0, flag.mark - sessionTime) * updated.tip / rules.tip;
      }
    }
    rules = updated;
  }

  function feed(position) {
    const hole = ['seated', 'waiting', 'bite'].includes(phase) ? activeHole : findNearby(position);
    if (!hole) {
      announce('notice', 'Подойди к лунке, чтобы прикормить рыбу');
      return false;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Сначала расчисти лунку');
      return false;
    }
    if (feedStock() <= 0) {
      announce('notice', 'Прикормка закончилась');
      return false;
    }
    if (hole.fedUntil > performance.now()) {
      announce('notice', 'В этой лунке уже есть прикормка');
      return false;
    }
    if (loadout) loadout.consumeSupply('feed');
    else feedRemaining -= 1;
    Object.assign(hole,feedWindow(performance.now()));
    hole.sprinkled=sessionTime;
    // Groundbait affects rod fishing only.
    sound.play('cast', 0.45);
    announce('feed', 'Прикормка для мирной рыбы · начало через 1 мин · действует 7 мин');
    return true;
  }

  function placeHole(hole) {
    const model = holeTemplate.clone();
    model.position.copy(hole.position);
    scene.add(model);
    hole.model = model;
    hole.diameter??=180;resizeHole(hole);
    hole.quality ??= 0.66;
    hole.fedUntil = 0;
    hole.tipUp = null;
    hole.drift = makeHoleDrift(hole.position.x, hole.position.z);
    hole.model.add(hole.drift.mesh);
    setHoleSnow(hole,hole.snow??0,windAngle);
    holes.push(hole);
    return hole;
  }

  function removeHoleAt(index) {
    const [hole] = holes.splice(index, 1);
    removeTipUp(hole);
    scene.remove(hole.model);
    hole.drift.mesh.material.dispose();
    if (nearHole === hole) nearHole = null;
    if (activeHole === hole) {
      gaff.visible=false;
    if (fight) scene.remove(fight.model);
    heldCatch?.model.removeFromParent();
      fight = null;
      heldCatch = null;
      activeHole = null;
      reelHeld = false;
      changePhase('idle');
    }
  }

  function finishHole() {
    activeHole.quality = drillGame.state.quality;
    nearHole = placeHole(activeHole);
    spill.add(nearHole);
    activeHole = null;
    changePhase('idle');
    onEvent({ type: 'hole', hole: { x: nearHole.position.x, z: nearHole.position.z } });
    announce('drill-complete', 'Лунка готова');
  }

  function clearSnow(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole || hole.snow < SNOW_BLOCK) return false;
    resumeAfterClearing = phase;
    clearStartSnow = hole.snow;
    activeHole = hole;
    changePhase('clearing');
    sound.play('ice', 0.78);
    announce('clear-start', 'Убираем снег с лунки');
    return true;
  }

  function clearingProgress() {
    return Math.min(1, elapsed / (CLEAR_SECONDS * clearStartSnow));
  }

  function finishClearing() {
    if (resumeAfterClearing === 'idle') activeHole = null;
    changePhase(resumeAfterClearing);
  }

  function receiveSnow(hole, snow) {
    // A periodic snapshot may predate the scoop already visible on this client.
    if (phase === 'clearing' && hole === activeHole) {
      if (snow > 0) return;
      finishClearing();
    }
    setHoleSnow(hole,snow,windAngle);
  }

  let networkSnow = false;
  function updateSnow(dt) {
    // A crosswind transports much more powder than vertical snowfall.
    // In a dry frost the thin wet rim can grow, but cannot bury the hole.
    const powder=Math.max(0,flurry-.065)**1.56*(.014+.037*windForce);
    const freezing=.00165*frostLevel;
    const drift=networkSnow?0:(powder+freezing)*dt;
    if (drift > 0) {
      const lineInWater = phase === 'waiting' || phase === 'bite' || phase === 'reeling';
      for (const hole of holes) {
        if (hole === activeHole && phase === 'clearing') continue;
        const fishing = hole === activeHole && lineInWater;
        const gear=hole.tipUp?.gear;
        const covered=!!gear||!!hole.remoteTipUp;
        const shelter=covered?(gear?.design==='insulated'?.045:gear?.round?.11:.32):fishing?.12:1;
        const ceiling=powder<=0?.33:covered||fishing||hole.instrument?SNOW_BLOCK-.06:1;
        if(hole.snow<ceiling){
          const snow=Math.min(ceiling,hole.snow+drift*hole.drift.exposure*shelter);
          setHoleSnow(hole,snow,windAngle,dt*(freezing*2.35+powder*.51)*shelter);
        }
      }
    }
    if (phase !== 'clearing') return;
    const progress = clearingProgress();
    const scoop=.59*THREE.MathUtils.smoothstep(progress,.04,.45)+.41*THREE.MathUtils.smoothstep(progress,.52,1);
    setHoleSnow(activeHole,clearStartSnow*(1-scoop));
    if (progress < 1) return;
    onEvent({ type: 'hole-cleared', hole: { x: activeHole.position.x, z: activeHole.position.z } });
    finishClearing();
    announce('clear-complete', 'Лунка очищена');
  }

  function cancelDrill() {
    if (phase !== 'drilling') return false;
    activeHole = null;
    drillGame.reset();
    changePhase('idle');
    announce('drill-cancel', 'Бурение отменено');
    return true;
  }

  function siteAt(x,z){
    if(!canDrill(x,z))return 'shore';
    for(const hole of holes){
      const dx=hole.position.x-x,dz=hole.position.z-z;
      if(dx*dx+dz*dz<HOLE_SPACING**2)return 'crowded';
    }
    return 'ice';
  }

  // Preview and drilling share the exact same tip position and spacing.
  function drillSite(position,forward){
    return siteAt(position.x+forward.x*DRILL_REACH,position.z+forward.z*DRILL_REACH);
  }
  function drill(position, direction) {
    if (cancelDrill() || clearSnow(position)) return;
    if (phase !== 'idle') return;
    drillDirection.set(direction?.x ?? 0, 0, direction?.z ?? -1);
    if (drillDirection.lengthSq() < 0.01) drillDirection.set(0, 0, -1);
    drillDirection.normalize();
    const point = position.clone().addScaledVector(drillDirection, DRILL_REACH);
    point.y = 0;
    const site=siteAt(point.x,point.z);
    if (site==='shore') {
      announce('notice', 'Отойди подальше от берега');
      return;
    }
    if (site==='crowded') {
      announce('notice', 'Между лунками должно быть не меньше 3 м');
      return;
    }
    activeHole = { position: point,diameter };
    drillGame.reset(diameter);
    changePhase('drilling');
    announce('drill-start', 'Бурим · '+diameter+' мм');
  }

  function toggleSeat(position) {
    if (['drilling', 'reeling', 'clearing'].includes(phase)) return;
    if (phase === 'holding') {
      if (activeHole) {
        activeHole = null;
        announce('stood', 'Теперь отнеси рыбу в корыто');
      } else {
        announce('notice', 'Отнеси рыбу в корыто');
      }
      return;
    }
    if (phase !== 'idle') {
      abandon();
      activeHole = null;
      changePhase('idle');
      announce('stood', 'Ты встал');
      return;
    }
    activeHole = findNearby(position);
    if (!activeHole) {
      announce('notice', 'Подойди к лунке');
      return;
    }
    changePhase('seated');
    announce('seated', 'Ты сел у лунки');
  }

  function bottomAt(hole) {
    const depth = depthAt?.(hole.position.x, hole.position.z);
    return Number.isFinite(depth) ? Math.max(.7,depth) : 2.5;
  }

  function adjustDepth(direction=0) {
    if (!drop || (phase!=='waiting' && phase!=='bite')) return;
    const heights = [0,.10,.30,.6,1,1.5,2,3,4,5,6,7,8,9,10,11].filter(h=>h<=drop.bottom-.4);
    const i = Math.max(0, heights.indexOf(drop.clearance));
    const next = direction ? THREE.MathUtils.clamp(i+direction,0,heights.length-1) : (i+1)%heights.length;
    if(next!==i){technique.reset();rhythm=0;pauseStarted=-999;}
    activeHole.clearance = drop.clearance = heights[next];
    const label = drop.clearance ? Math.round(drop.clearance*100)+' см над дном' : 'на дне';
    announce('depth', 'Глубина '+drop.bottom.toFixed(1).replace('.',',')+' м · Приманка '+label);
  }

  function cast(position) {
    if (phase === 'waiting' || phase === 'bite') {
      if(approaching?.id==='pike'){
        neighborhood.resumePatrol(activeHole,approaching);
        approaching=null;
      }
      abandon();
      resetJigging();
      changePhase('seated');
      announce('retrieve', 'Снасть поднята');
      return;
    }
    if (phase !== 'idle' && phase !== 'seated') return;
    const hole = phase === 'seated' ? activeHole : findNearby(position);
    if (!hole) {
      announce('notice', 'Сначала пробури лунку');
      return;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Лунку занесло снегом');
      return;
    }
    if (hole.tipUp || hole.remoteTipUp) {
      announce('notice', 'Эта лунка занята жерлицей');
      return;
    }
    let index = selectedBaitIndex();
    if (amount(index) <= 0) {
      const reserved=BAIT[index].id==='minnow' && reservedMinnows()>0;
      index = BAIT.length - 1;
      selectBait(index);
      announce('bait', reserved ? 'Весь живец на жерлицах, выбрана искусственная приманка' : 'Наживка закончилась, выбрана искусственная приманка');
    }
    const selectedRig=loadout?.getRig();
    const warning=nodWarning(selectedRig,BAIT[index].id);
    if(warning){announce('notice',warning);return;}
    usedBait = liveBait(BAIT[index],sessionTime);
    if(!useBait(index)){announce('notice','Наживка закончилась. Выбери другую.');return;}
    if(usedBait.kind)announce('notice',usedBait.name);
    activeHole = hole;
    rig = selectedRig ? {...selectedRig} : null;
    technique.select(usedBait.id==='jig'?rig?.lure?.category:'bait');
    springModel = rig?.nod ?? ITEMS[STARTER.nod];
    spring = nodSetup(springModel,rig?.lure ?? ITEMS[STARTER.lure],usedBait.id,rig?.sinker);
    drop = createDrop(bottomAt(hole),rig,usedBait.id,spring.mass,hole.clearance ?? .10);
    hooked = null;
 nextBiteInterval = getBiteInterval() * tackleTiming(rig,usedBait.id);
    lastMoveTime = sessionTime;
    resetJigging();

    changePhase('waiting');
    sound.play('cast');

  }

  function removeTipUp(hole) {
    if (!hole.tipUp) return;
    scene.remove(hole.tipUp.model);
    tipUps.delete(hole);
    if(nearbyFlag===hole) nearbyFlag=null;
    hole.tipUp = null;
  }

  // Only the tip-up action gives priority to a raised flag. Casting and
  // feeding still address the closest hole, and sitting locks the target.
  function findRaisedFlag(position) {
    let best=null, distance=REACH**2;
    for(const hole of tipUps) {
      if(!hole.tipUp.ready) continue;
      const d=hole.position.distanceToSquared(position);
      if(d<distance){best=hole;distance=d;}
    }
    return best;
  }

  function tipUpTarget(position) {
    return phase==='seated' ? activeHole : findRaisedFlag(position) ?? findNearby(position);
  }

  function hookTipUp(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = tipUpTarget(position);
    if (!hole?.tipUp?.ready) return false;
    const { bait, gear, fish, runOut } = hole.tipUp;
    removeTipUp(hole);
    activeHole = hole;
    beginFight(fish, bait, null, gear);
    fight.extraLine=runOut;
    announce('notice','Выбирай леску руками · одно нажатие за перехват');
    return true;
  }

  function toggleTipUp(position) {
    if (phase !== 'idle' && phase !== 'seated') return false;
    const hole = tipUpTarget(position);
    if (!hole) {
      announce('notice', 'Для жерлицы нужна лунка');
      return false;
    }
    if(hole.instrument){
      announce('notice','Сначала убери прибор из лунки');
      return false;
    }
    if (hole.remoteTipUp) {
      announce('notice', 'В этой лунке стоит жерлица другого рыбака');
      return false;
    }
    if (hole.tipUp?.ready) return hookTipUp(position);
    if (hole.tipUp) {
      removeTipUp(hole);
      announce('tipup-remove', 'Жерлица снята');
      return true;
    }
    if (hole.snow >= SNOW_BLOCK) {
      announce('notice', 'Сначала расчисти лунку');
      return false;
    }
    const tipUp = loadout?.getRig().tipup ?? ITEMS[STARTER.tipup];
    const limit = loadout?.state.market.tipupCounts?.[tipUp.id] ?? 1;
    const placed = [...tipUps].filter(hole => hole.tipUp.gear.id === tipUp.id).length;
    if (tipUpPlacement(tipUps.size, placed, limit) === 'model') {
      announce('notice', 'Все жерлицы этой модели уже стоят (' + limit + ' шт.). Сними одну или купи ещё.');
      return false;
    }
    if (tipUpPlacement(tipUps.size, placed, limit) === 'total') {
      announce('notice', 'Можно поставить максимум ' + MAX_ACTIVE_TIPUPS + ' жерлицы всего. Сними одну.');
      return false;
    }
    const minnow = BAIT.findIndex(({ id }) => id === 'minnow');
    if (amount(minnow) <= 0) {
      announce('notice', reservedMinnows() ? 'Весь живец уже на жерлицах' : 'Для жерлицы закончился живец');
      return false;
    }
    // Reserve one minnow while waiting; only consume it when a flag rises.
    const bait = liveBait(BAIT[minnow],sessionTime);
    if (!tipUpTemplates.has(tipUp.id)) tipUpTemplates.set(tipUp.id, makeTipUp(tipUp));
    const model = tipUpTemplates.get(tipUp.id).clone(true);
    model.position.copy(hole.position);
    model.rotation.y = Math.atan2(position.x - hole.position.x, position.z - hole.position.z);
    scene.add(model);
    hole.tipUp = {
      reel:model.getObjectByName('tip-spool'),runOut:0,runSpeed:0,raisedAt:0,
      model, arm: model.getObjectByName('arm'), flag: model.getObjectByName('flag'),
      bait, gear: tipUp, ready: false, mark: sessionTime + rules.tip,
    };
    tipUps.add(hole);
    const wait = rules.tip % 60 === 0 ? rules.tip/60+' мин' : rules.tip+' с';
    announce('tipup-set', 'Жерлица · '+bait.name+' · проверка через '+wait);
    return true;
  }

  function updateTipUps(dt, position) {
    for (const hole of tipUps) {
      const tipUp = hole.tipUp;
      const transition = tipUpTransition(tipUp, sessionTime, Math.random, TIPUP_BITE_CHANCE/climate.factor);
      if (transition === 'retry') {
        tipUp.mark = sessionTime + rules.tip;
      } else if (transition === 'bite') {
        const pool=flagPool(hole.position,true,climate,tipUp.bait);
        if(Math.random()>.73+.27*vigor(tipUp.bait,sessionTime)){tipUp.mark=sessionTime+rules.tip;continue;}
        const candidate=rollFish(pool.weights,rules,pool.hotspot,pool.deepTrophy);
        if(candidate.id==='pike'&&Math.random()>=pikeTakeFactor(pikeActivity(candidate.temperament,climate))){
          // A fly-by cannot consume live bait or raise the flag.
          tipUp.mark=sessionTime+rules.tip;
          continue;
        }
        const minnow = BAIT.findIndex(({ id }) => id === 'minnow');
        const consumed = loadout ? loadout.consumeSupply('minnow') : rawAmount(minnow) > 0;
        if (!consumed) {
          removeTipUp(hole);
          announce('notice', 'Живец закончился, жерлица снята');
          continue;
        }
        if (!loadout) baitStock[minnow]--;
        tipUp.ready = true;
        tipUp.raisedAt=sessionTime;
        tipUp.fish=candidate;
        tipUp.mark = sessionTime + TIPUP_RESPONSE_SECONDS;
        onEvent({type:'tipup-stock'});
        if (hole.position.distanceToSquared(position) < (tipUp.gear.noticeRange || 25) ** 2) {
          announce('tipup-bite', 'На жерлице поднялся флажок');
        }
      } else if (transition === 'expired') {
        removeTipUp(hole);
        onEvent({type:'tipup-stock'});
        if (hole.position.distanceToSquared(position) < 196) announce('tipup-miss', 'Рыба сорвалась с жерлицы');
        continue;
      }
      const age=sessionTime-tipUp.raisedAt;
      if(tipUp.ready){
        // First run, then a pause to turn the bait and shorter bursts.
        const first=1-THREE.MathUtils.smoothstep(age,.65,1.65);
        const surge=Math.max(0,Math.sin((age-3.1)*1.21))**5;
        const pace=.48+.41*Math.min(1,tipUp.fish.massKg/2.5);
        const speed=pace*(first+.63*surge*Math.min(1,age*.26))*Math.exp(-age*.076);
        tipUp.runSpeed=THREE.MathUtils.damp(tipUp.runSpeed,speed,speed>tipUp.runSpeed?19:5,dt);
        tipUp.runOut=Math.min(3.2,tipUp.runOut+dt*tipUp.runSpeed);
        tipUp.reel.rotation.z=-tipUp.runOut/tipUp.reel.userData.radius;
        tipUp.arm.rotation.z=-.08+1.39*Math.exp(-age*6.8)*Math.cos(age*18);
      }
      const flutter=Math.sin(sessionTime*6.2+hole.position.x)+.33*Math.sin(sessionTime*11.7);
      tipUp.flag.rotation.y=flutter*(tipUp.ready?.14+.26*windForce:.075);

    }
  }

  function drillTurn(amount) {
    if (phase !== 'drilling' || !drillGame.tap(amount)) return false;
    return true;
  }

  function hook() {
    if (phase === 'waiting') {
      if(approaching||neighborhood.missProbe(activeHole)){
        abandon();
      }
      return;
    }
    if (phase !== 'bite') return;
    const timing=elapsed/biteWindow;
    if(timing<(biteStyle===0 ? .085 : .04)||timing>.94){
      missedTake(timing>.94);return;
    }
    neighborhood.release(activeHole,hooked);
    const clean=timing>=(biteStyle===0 ? .19 : .09) && timing<=.68;
    const savedAngle=jigNod, savedVelocity=nodVelocity;
    resetJigging();
    jigNod=savedAngle; nodVelocity=savedVelocity;
    beginFight(hooked, usedBait, rig, null, clean);
  }

  function beginFight(species, bait, tackle, tipUp, clean = false) {
 const lure = bait.id === 'jig' ? tackle?.lure ?? ITEMS[STARTER.lure] : ITEMS[bait.id];
    // Heavy fish pull harder, but the angler can always play them out.
    const overload = Math.max(0,species.massKg/(tackle?.rod?.comfort || 3)-1);
    species.strength *= .90 + .07*species.grade + Math.min(.18,overload*.05);
    species.recordDetails = {
      method: tipUp ? 'Жерлица' : 'Зимняя удочка',
      tackle: tipUp?.name ?? tackle?.rod.name ?? ITEMS[STARTER.rod].name,
      bait: bait.kind?bait.name:lure.name,
    };
    const lakeDepth = bottomAt(activeHole);
    const depth = THREE.MathUtils.clamp(tipUp ? lakeDepth-.35 : species.hookDepth ?? drop?.depth ?? species.depth,.3,lakeDepth-.04);
    species.hookDepth = depth;
    hooked = drop = null;
    const model = instantiateFish(species, true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    model.position.copy(activeHole.position);
    model.position.y = -depth;
    scene.add(model);
    const cushion = Math.min(.985 - DANGER_TENSION, (tackle?.line.limit || 0) + (tipUp?.fightCushion || 0)
      + (species.id === 'pike' && tackle?.leader.protection > 0 ? tackle.leader.protection : 0));
    fight = {
      fromRod:!tipUp, handPull:0, extraLine:0, stroke:0, strokes:0, queued:false, lakeDepth,
      slip:0, payout:0, energy:1,
      // Set the clutch below the working limit, retaining some shock load on a run.
      clutch:tackle?THREE.MathUtils.clamp(.82*tackle.reel.maxDrag/fishForce(species,1),.46,.76+cushion):Infinity,
      steering:0, edge:0, side:0, control:0,
      motion: fightMotion(species,tackle?.line,lakeDepth,tackle?.reel?.speed||1,clean),
      rig:tackle, tipUp, hookStrength:tackle?rigHookStrength(tackle,bait.id):Infinity, loads: {rod:0,reel:0,line:0,hook:0},
      cushion, slackBonus: clean ? .55 : tipUp?.slackBonus || 0, species, model, bounds, tail: model.getObjectByName('tail'), startDepth: depth, depth,
      tension: 0.43, overload: 0, slack: 0, swimAngle: Math.random() * Math.PI * 2,
      landingFrom: null, landingTime: 0,
    };
    reelHeld=false;
    changePhase('reeling');
    announce('hook', 'Рыба на крючке!');
  }

  function setReeling(held) {
    if(fight?.lip){
      if(held&&fight.lip.turn===1&&!fight.lip.tight)fight.lip.gaff=true;
      return;
    }
    if(fight?.tipUp){
      if(!held||fight.landingFrom)return;
      // A press starts one pull. A late press may queue the other hand,
      // but holding the control never continuously winds a tip-up.
      if(fight.stroke<=0)fight.stroke=.54;
      else if(fight.stroke<=.18)fight.queued=true;
      return;
    }
    reelHeld = held;
  }

  function releaseFish(message) {
    scene.remove(fight.model);
    fight = null;
    changePhase('seated');
    sound.play('miss');
    announce('miss', message);
  }

  function holdCatch(item) {
    heldCatch = item;
    item.model.removeFromParent();
    item.model.position.set(0, 0, 0);
    item.model.rotation.set(0, 0, 0, 'XYZ');
    // Rest bounds include the fins but exclude any temporary tail bend.
    item.model.userData.catchSize = item.bounds.getSize(new THREE.Vector3());
    heldFishAnchor?.add(item.model);
    changePhase('holding');
    announce('held', `В руках ${item.species.name.toLowerCase()}`, item.species);
  }

  function finishCatch() {
    const { model, tail, species, bounds } = fight;
    species.place={x:activeHole.position.x,z:activeHole.position.z};
    stocks.land(species.id,activeHole.position,sessionTime);
    species.observation=describeCatch(species,fight);
    fight = null;
    species.fightSeconds = Math.round(elapsed);
    holdCatch({ model, tail, species, bounds });
    announce('landed', '', species);
  }

  function clearFishAim(){
    if(aimedIceFish)fishOutlines.get(aimedIceFish.model)?.(false);
    aimedIceFish=null;fishAimDistance=Infinity;
  }
  function aimIceFish(camera,position,enabled=true){
    let target=null;fishAimDistance=Infinity;
    if(enabled&&iceFish.length&&['idle','seated'].includes(phase)){
      const candidates=iceFish.filter(item=>Math.hypot(item.model.position.x-position.x,item.model.position.z-position.z)<2.35);
      fishRay.setFromCamera({x:0,y:0},camera);fishRay.far=3.25;
      const models=candidates.map(item=>item.model);
      for(const hit of fishRay.intersectObjects(models,true)){
        let obj=hit.object,visible=true;
        while(obj&&!models.includes(obj)){visible=visible&&obj.visible;obj=obj.parent;}
        if(!obj||!visible||!obj.visible)continue;
        target=candidates.find(item=>item.model===obj);fishAimDistance=hit.distance;break;
      }
    }
    if(aimedIceFish!==target){
      if(aimedIceFish)fishOutlines.get(aimedIceFish.model)?.(false);
      aimedIceFish=target;
      if(target){if(!fishOutlines.has(target.model))fishOutlines.set(target.model,createInteractionOutline(target.model));fishOutlines.get(target.model)(true);}
    }
    return target?.species??null;
  }
  function pickUpFish(position,nearest=false) {
    if(!['idle','seated'].includes(phase))return false;
    const target=nearest?findNearbyIceFish(position):aimedIceFish;
    if(!target)return false;
    if(Math.hypot(target.model.position.x-position.x,target.model.position.z-position.z)>2.35)return false;
    const index=iceFish.indexOf(target);
    if(index<0)return false;
    iceFish.splice(index,1);clearFishAim();
    target.model.removeFromParent();
    if(nearIceFish===target)nearIceFish=null;
    holdCatch(target);
    return true;
  }

  function dropCatch(position, forward, surfaceHeight) {
    if (phase !== 'holding' || !heldCatch) return false;
    const wasSeated=Boolean(activeHole);
    const item = heldCatch;
    // Throw beside the chair even when the player is looking at the monitor.
    const dx=wasSeated?activeHole.position.x-position.x:0;
    const dz=wasSeated?activeHole.position.z-position.z:0;
    const distance=Math.hypot(dx,dz);
    const dirX=distance>.01?dx/distance:forward?.x??0;
    const dirZ=distance>.01?dz/distance:forward?.z??-1;
    const reach=THREE.MathUtils.clamp(.84+item.species.lengthCm*.004,1.02,1.48);
    let dropX,dropZ,best=-Infinity;
    const options=wasSeated?[]:[[0,1.05]];
    for(const offset of [0,.38,-.37,.73]){
      for(const sign of [1,-1]){
        options.push([reach*sign,.38+offset],[(reach+.42)*sign,.38+offset]);
      }
    }
    for(const [side,ahead] of options){
      const x=position.x+dirX*ahead+dirZ*side,z=position.z+dirZ*ahead-dirX*side;
      const clearance=.42+item.species.lengthCm*.004;
      if(holes.some(h=>Math.hypot(h.position.x-x,h.position.z-z)<clearance))continue;
      let gap=Infinity;
      for(const other of iceFish)gap=Math.min(gap,Math.hypot(other.baseX-x,other.baseZ-z));
      if(gap>best){dropX=x;dropZ=z;best=gap;}
      if(gap>.43)break;
    }
    if(dropX===undefined){announce('notice','Рядом лунки. Встань и выбери свободное место');return false;}
    const groundY = surfaceHeight ? surfaceHeight(dropX, dropZ) : position.y;
    const tossStart = heldFishAnchor
      ? item.model.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3(position.x, position.y + .85, position.z);
    const tossRotation = item.model.getWorldQuaternion(new THREE.Quaternion());
    Object.assign(item, {
      baseX: dropX, baseZ: dropZ, flopTime: -TOSS_SECONDS,
      tossStart, tossRotation, yaw: Math.atan2(-dirZ, dirX) + 0.35,
      rollSide: Math.random() < 0.5 ? 1 : -1,
    });
    scene.add(item.model);
    item.model.position.copy(tossStart);
    item.model.position.y = Math.max(groundY, tossStart.y);
    item.tossStart.y = item.model.position.y;
    item.model.quaternion.copy(tossRotation);
    item.networkId ??= crypto.randomUUID();
    iceFish.push(item);

    heldCatch = null;
    changePhase(wasSeated?'seated':'idle');
    announce('drop', `${item.species.name} на льду · подними и отнеси в корыто`);
    return true;
  }

  // The fish is credited exactly once, when it reaches the actual sled.
  function depositCatch(storeInSled) {
    if (phase !== 'holding' || !heldCatch || activeHole || typeof storeInSled!=='function') return false;
    const target=heldCatch;
    storeInSled(target);
    heldCatch=null;
    lastCatch=target.species;
    catches.push(lastCatch);
    totalMassKg=Math.round((totalMassKg+lastCatch.massKg)*1000)/1000;
    changePhase('idle');
    sound.play('catch');
    announce('catch', `В корыте: ${lastCatch.name.toLowerCase()}`, lastCatch);
    return true;
  }

  function iceHeight(bounds, rotation) {
    // The support point of the mesh bounds in the direction of the ground.
    localUp.set(0, 1, 0).applyQuaternion(handRotation.copy(rotation).invert());
    return -(localUp.x * (localUp.x > 0 ? bounds.min.x : bounds.max.x)
      + localUp.y * (localUp.y > 0 ? bounds.min.y : bounds.max.y)
      + localUp.z * (localUp.z > 0 ? bounds.min.z : bounds.max.z)) + .004;
  }

  function updateIceFish(dt, surfaceHeight) {
    prints.tick(dt,flurry);spill.tick(dt,frostLevel,flurry);
    for (const item of iceFish) {
      const previous = item.flopTime;
      item.flopTime += dt;
      const age = Math.max(0, item.flopTime);
      const cycle = Math.min(ICE_FLOP_SECONDS / 1.3, age / 1.3);
      const jump = Math.floor(cycle);
      const step = THREE.MathUtils.clamp((cycle - jump) / .52, 0, 1);
      const hop = Math.sin(Math.PI * step) ** 2;
      const eased = THREE.MathUtils.smoothstep(step, 0, 1);
      const energy = Math.max(0, 1 - age / ICE_FLOP_SECONDS) ** 2;
      const rollSide = jump === 1 ? -item.rollSide : item.rollSide;
      const roll = jump < 2 ? rollSide * Math.PI * (.5 - eased)
        : rollSide * (Math.PI / 2 + .72 * hop * energy);
      const yaw = item.yaw + .32 * Math.min(2, cycle) + Math.sin(cycle * 2.7) * .14 * hop * energy;
      iceRotation.set(roll, yaw, Math.sin(step * Math.PI * 2) * hop * energy * .37);
      iceQuaternion.setFromEuler(iceRotation);
      const shift = .28 * (1 - Math.exp(-jump / 3)) + .28 * (Math.exp(-jump / 3) - Math.exp(-(jump + 1) / 3)) * eased;
      const x = item.baseX + Math.cos(item.yaw) * shift;
      const z = item.baseZ - Math.sin(item.yaw) * shift;
      const ground = surfaceHeight?.(x, z) ?? 0;
      const y = ground + iceHeight(item.bounds, iceQuaternion) + .135 * hop * energy;
      if (item.flopTime < 0) {
        const progress = 1 + item.flopTime / TOSS_SECONDS;
        item.model.position.lerpVectors(item.tossStart, handPoint.set(x, y, z), progress);
        item.model.position.y += 4.905*TOSS_SECONDS*TOSS_SECONDS*progress*(1-progress);
        item.model.quaternion.slerpQuaternions(item.tossRotation, iceQuaternion, progress);
      } else {
        item.model.position.set(x, y, z);
        item.model.quaternion.copy(iceQuaternion);
        const strike=(jump+.52)*1.3;
        if(previous<0||previous<strike&&age>=strike&&energy>.04)
          prints.contact(item.species,x,ground,z,yaw,previous<0?1:Math.sqrt(energy));
        if (previous < 0) sound.play('splash', .35);
      }
      animateTail(item.tail,Math.sin(step * Math.PI * 4)*hop*energy*.8);
    }
  }

  function guideFishToHand(dt, position) {
    fight.landingTime += dt;
    if(gaff.visible)gaff.position.y+=dt*.84;
    const { model, tail, landingFrom, landingRotation, landingTime } = fight;
    const t = Math.min(1, landingTime / LAND_SECONDS);
    const lift = THREE.MathUtils.smoothstep(t, 0, .68);
    const swing = THREE.MathUtils.smoothstep(t, fight.lip?.53:.30, 1);
    if (heldFishAnchor) {
      heldFishAnchor.getWorldPosition(handPoint);
      heldFishAnchor.getWorldQuaternion(handRotation);
    } else {
      handPoint.copy(position);
      handPoint.y += .84;
      handRotation.identity();
    }
    model.position.lerpVectors(landingFrom, handPoint, swing);
    model.position.y = THREE.MathUtils.lerp(landingFrom.y, handPoint.y, lift) + .10 * Math.sin(Math.PI * t);
    model.quaternion.slerpQuaternions(landingRotation, handRotation, swing);
    animateTail(tail,Math.sin(t*Math.PI*14)*(1-t)*.7);
    if (t === 1) finishCatch();
  }

  function updateFight(dt, position, steer, view) {
    if (fight.landingFrom) {
      guideFishToHand(dt, position);
      return;
    }

    if(fight.lip){
      const lip=fight.lip;
      if(lip.turn<1&&!lip.tight){
        lip.turn=THREE.MathUtils.clamp(lip.turn+dt*(-steer*lip.side*1.6-.035),0,1);
      }
      const lift=lip.turn===1&&(!lip.heavy||lip.gaff);
      const model=fight.model;
      fight.side=lip.side*(1-lip.turn);
      fight.tension=.47+.12*Math.sin(elapsed*6);
      fight.slip=0;fight.steering=steer;
      fight.depth=lift?Math.max(.05,fight.depth-dt*.42):.22;
      model.position.copy(activeHole.position);
      const half=fight.species.lengthCm*.005;
      model.position.y=-fight.depth-half*Math.sin(lip.turn*1.48);
      model.position.x+=fight.side*.18*(view?.[0]??1);
      model.position.z+=fight.side*.18*(view?.[2]??0);
      model.rotation.z=lip.turn*1.48;
      animateTail(fight.tail,.24*Math.sin(elapsed*13));
      gaff.visible=lip.heavy&&lip.turn===1;
      if(gaff.visible){
        gaff.position.copy(activeHole.position);gaff.position.x+=.09;
        gaff.position.y=(lip.gaff?-.09:.045)+(.22-fight.depth);
        gaff.rotation.z=-.22;
      }
      if(fight.depth<=SURFACE_DEPTH){
        fight.landingFrom=model.position.clone();fight.landingRotation=model.quaternion.clone();
        sound.play('splash');
      }
      return;
    }
    const { species, model, tail } = fight;
    let draw=1;
    if(fight.tipUp){
      const before=1-fight.stroke/.54;
      fight.stroke=Math.max(0,fight.stroke-dt);
      const after=1-fight.stroke/.54;
      const stroke=t=>THREE.MathUtils.smoothstep(t,.04,.86);
      draw=.54*(stroke(after)-stroke(before))/Math.max(dt,.00001);
      reelHeld=draw>.01;
      if(before<1){
        fight.handPull=fight.strokes+after;
        if(!fight.stroke){
          fight.strokes++;
          if(fight.queued){fight.queued=false;fight.stroke=.54;}
        }
      }
    }
    const {pull,target:targetTension,turn,depth,energy}=fight.motion(dt,fight.depth,reelHeld);
    fight.pull=pull;
    fight.turn=turn;
    // Resolve the underwater run onto the camera's right axis. The side
    // the player sees is the side that counts, even when looking backwards.
    fight.swimAngle += dt*turn;
    const rx=view?.[0] ?? 1, rz=view?.[2] ?? 0;
    const side=(Math.sin(fight.swimAngle)*rx+Math.cos(fight.swimAngle)*rz)/Math.max(.001,Math.hypot(rx,rz));
    fight.side=side;
    fight.steering=THREE.MathUtils.damp(fight.steering,steer,10,dt);
    const counter=-side*fight.steering;
    fight.control=THREE.MathUtils.damp(fight.control,Math.max(0,counter),6,dt);
    const pressure=THREE.MathUtils.clamp(pull,.15,1);
    fight.edge=THREE.MathUtils.damp(fight.edge,
      (.095+.092*pressure)*(1-.68*fight.control),8,dt);
    const relief=fight.control*(.04+.14*pressure);
    const tension=reelHeld ? targetTension-relief+.06*Math.max(0,-counter)*pressure : targetTension;
    fight.energy=energy;
    // 60% preserves the former working load. A tighter clutch transfers
    // the surge to the weakest component instead of paying out line.
    const threshold=fight.tipUp?Infinity:fight.clutch*(dragPercent/60);
    const excessPull=Math.max(0,tension-threshold);
    const demand=Math.min(1.15,excessPull*1.9)*Math.min(1,pull*1.7);
    fight.slip=THREE.MathUtils.damp(fight.slip,demand,demand>fight.slip?14:7,dt);
    const relieved=tension-.72*excessPull;
    fight.tension=THREE.MathUtils.damp(fight.tension,Math.min(1.06,relieved),9,dt);

    fight.loads = rigLoads(fight.rig,fight.species,fight.tension,fight.tipUp);
    const hookLoad = fight.rig ? fishForce(fight.species,fight.tension)/fight.hookStrength : 0;
    fight.loads.hook=hookLoad;
    const {excess,part,high}=fightPressure(fight.tension,fight.loads,DANGER_TENSION+fight.cushion,Boolean(fight.tipUp));
    fight.warning=high?part:null;
    const overloadRate = excess > 0 ? 0.35 + excess * 6.0 : (reelHeld ? -0.035 : -1.02);
    const slackRate = fight.tension < SLACK_TENSION
      ? 0.54 + (SLACK_TENSION - fight.tension) * 3.5
      : (reelHeld ? -1.2 : -0.10);
    fight.overload = Math.max(0, fight.overload + overloadRate * dt);
    fight.slack = Math.max(0, fight.slack + slackRate * dt);
    if (fight.overload >= 0.90) {
      releaseFish(failureText[part]);
      return;
    }
    if (fight.slack >= 1.82 + fight.slackBonus) {
      releaseFish('Леска ослабла, рыба ушла');
      return;
    }

    const gain=Math.max(0,fight.depth-depth);
    const leverage=fight.depth<1.1 ? .95 : .53;
    let retrieved=depth-gain*leverage*fight.control;
    if(fight.tipUp&&gain>0){
      const take=Math.min(.48*draw*dt/.54,gain*1.94*draw*(1+.28*fight.control));
      const extra=Math.min(fight.extraLine,take);
      fight.extraLine-=extra;
      retrieved=fight.depth-(take-extra);
    }
    const nextDepth=Math.min(fight.lakeDepth-.04,retrieved+dt*fight.slip);
    const paid=Math.max(0,nextDepth-retrieved);
    fight.payout+=paid;
    fight.paidSpeed=dt>0?paid/dt:0;
    if(fight.rig&&!fight.tipUp)sound.dragRunning?.(fight.paidSpeed);
    fight.depth=nextDepth;
    const radius = Math.min(fight.depth * 0.61, 1.65) * (0.59 + pull * 0.62);
    model.position.copy(activeHole.position);
    const reach=radius*(1-.5*fight.control);
    model.position.x += Math.sin(fight.swimAngle) * reach;
    model.position.z += Math.cos(fight.swimAngle) * reach;
    model.position.y = -fight.depth;
    const incline = reelHeld ? THREE.MathUtils.lerp(0.10, 1.0, 1 - Math.min(1, fight.depth * 1.55)) : -0.16;
    model.rotation.set(0.15 * Math.sin(fight.swimAngle), fight.swimAngle, incline);
  animateTail(tail,Math.sin(elapsed*(6.6+pull*4.3))*(.22+pull*.54));

    // Broad fish have to face the bore before their head can clear the lip.
    const girth=species.id==='pike'?1.39:species.id==='bream'?2.45:1.88;
    const required=Math.ceil(species.lengthCm*girth);
    if(!fight.lip&&fight.depth<=.24&&fight.extraLine<.01&&(species.lengthCm>=55||required>activeHole.diameter*.82)){
      fight.lip={required,tight:required>activeHole.diameter,side:side<0?-1:1,turn:0,heavy:species.massKg>=4||species.lengthCm>=85};
      fight.depth=.22;
      sound.dragRunning?.(0);
      return;
    }
    if (fight.depth <= SURFACE_DEPTH && !fight.lip) {
      fight.depth = 0;
      sound.dragRunning?.(0);
      fight.landingFrom = model.position.clone();
      fight.landingRotation = model.quaternion.clone();
      sound.play('splash');
    }
  }

  function updateShavings(drill, dt, breakthrough) {
    const clearing = phase === 'clearing';
    cutting.visible = phase === 'drilling' && Boolean(activeHole);
    if (cutting.visible) {
      const depth = THREE.MathUtils.clamp(drill.progress || 0, 0, 1);
      cutting.position.copy(activeHole.position);
      cutting.scale.set(diameter/256,1,diameter/256);
      bore.advance(depth);
    }
    setBore?.(cutting.visible ? cutting.position : null, bore.radius*diameter/256);
    const chopping=phase==='reeling'&&fight?.lip?.readyAt>elapsed;
    chisel.visible=!!chopping;
    if(chopping){
      const t=1-(fight.lip.readyAt-elapsed)/.35;
      chisel.position.copy(activeHole.position);
      chisel.position.x+=fight.lip.side*(activeHole.diameter*.0005-.01);
      chisel.position.y=.012+.22*t*t;
      chisel.rotation.z=-fight.lip.side*(.31+t*.17);
      shavings.update(dt,chisel.position,1-t,false);
      return;
    }
    const target = breakthrough ? nearHole : (clearing || phase === 'drilling') ? activeHole : null;
    const kick = breakthrough ? 1 : !target ? 0 : clearing
      ? Math.sin(2*Math.PI*clearingProgress())**2 : drill.cuttingRate;
    shavings.update(dt, target?.position, kick, breakthrough);
  }

  function followLine(rodTip) {
    const lowered = phase === 'waiting' || phase === 'bite';
    line.visible = lowered || phase === 'reeling';
    const nearSurface = fight && fight.depth < 0.46 && fight.landingTime < 0.52;
    const jigRipple = lowered && jigLift > 0.18;
    ripple.visible = (phase === 'waiting' && elapsed < 0.42) || jigRipple || Boolean(nearSurface);
    if (!line.visible) {
      waterFX?.clear();
      return;
    }

    castPoint.copy(activeHole.position);
    if (lowered) {
      const tremor = 0.002 + jigLift * 0.004;
      castPoint.x += Math.sin(sessionTime * 2) * tremor;
      castPoint.z += Math.cos(sessionTime * 1.8) * tremor;
      castPoint.y += 0.006;
    } else if (fight.landingFrom) {
      castPoint.set(fight.model.userData.preparedFish?TARGET_LENGTH[fight.species.id]*.485:FORMS[fight.species.id].half*.96,-.011,0);
      fight.model.localToWorld(castPoint);
    } else {
      castPoint.x += Math.sin(fight.swimAngle) * fight.edge;
      castPoint.y = 0.014;
      castPoint.z += Math.cos(fight.swimAngle) * fight.edge;
    }
    const tug=phase==='bite' ? .42*Math.exp(-elapsed*3) : 0;
    waterFX?.disturb(castPoint,nearSurface ? .87 : fight ? .53 : .08+jigLift*.33+tug);
    if (fight && !fight.landingFrom && fight.edge>.135) ripple.visible=true;
    if (ripple.visible) {
      const wake=fight && !fight.landingFrom;
      const pulse = wake ? (elapsed*2.7)%1 : nearSurface ? (fight.landingFrom ? Math.min(1, fight.landingTime / 0.52) : (elapsed * 2) % 1)
        : jigRipple ? (sessionTime * 1.8) % 1
        : Math.min(1, elapsed / 0.42);
      ripple.position.copy(activeHole.position);
      if(wake) ripple.position.lerp(castPoint,.38*(1-pulse));
      ripple.position.y=.019;
      ripple.scale.setScalar(.014 + pulse * .101);
      rippleMaterial.opacity = (1 - pulse) * (wake ? .68 : nearSurface ? 0.57 : jigRipple ? 0.24 : 0.35);
    }
    const slack = THREE.MathUtils.clamp(1-nodTension,0,1);
    const sag = lowered ? (.005 + .036*Math.max(slack,drop?.slack ?? 0)) : THREE.MathUtils.lerp(0.17, 0.004, Math.min(1, fight.tension * 1.43));
    const bow = sag*(.15+gust*1.35)*Math.sin(sessionTime*2.7+.3*Math.sin(sessionTime*5));
    lineMaterial.opacity = lowered ? 0.82 : 0.67 + Math.min(1, fight.tension) * 0.26;
    for (let i = 0; i < linePoints; i += 1) {
      const t = i / (linePoints - 1);
      lineVertices[i * 3] = THREE.MathUtils.lerp(rodTip.x, castPoint.x, t) + Math.sin(Math.PI*t)*bow;
      lineVertices[i * 3 + 1] = THREE.MathUtils.lerp(rodTip.y, castPoint.y, t) - Math.sin(Math.PI * t) * sag;
      lineVertices[i * 3 + 2] = THREE.MathUtils.lerp(rodTip.z, castPoint.z, t);
    }
    lineShape.attributes.position.needsUpdate = true;
  }

  function showWaterEffects() {
    fishShadow.visible = Boolean(fight && !fight.landingFrom && fight.depth < 0.82);
    if (fishShadow.visible) {
      fishShadow.position.copy(activeHole.position);
      fishShadow.position.x += Math.sin(fight.swimAngle) * 0.058;
      fishShadow.position.y = 0.019;
      fishShadow.position.z += Math.cos(fight.swimAngle) * 0.058;
      fishShadow.rotation.z = fight.swimAngle;
      fishShadow.scale.setScalar(fight.species.size * (0.94 - fight.depth * 0.30));
      shadowMaterial.opacity = (1 - fight.depth / 0.82) * 0.72;
    }

    droplets.visible = Boolean(fight?.landingFrom && fight.landingTime < .56);
    if (!droplets.visible) return;
    droplets.position.copy(activeHole.position);
    const time = fight.landingTime;
    // Stagger the splash as the fish breaks through. Remove drops on impact.
    let live=0;
    for(let i=0;i<droplets.instanceMatrix.count;i++){
      const age=time-(i%4)*.021;
      const lift=.8+(i%7)*.26;
      const height=age*(lift-4.905*age);
      if(age<0 || height<0)continue;
      const angle=i*2.399963, dx=Math.cos(angle), dz=Math.sin(angle);
      const speed=.19+(i%6)*.112, distance=.035+speed*age;
      const radius=.0022+(i%5)*.00093;
      bead.position.set(dx*distance,.016+height,dz*distance);
      velocity.set(dx*speed,lift-9.81*age,dz*speed);
      bead.scale.set(radius,radius*(1+.35*velocity.length()),radius);
      bead.quaternion.setFromUnitVectors(up,velocity.normalize());
      bead.updateMatrix();
      droplets.setMatrixAt(live++,bead.matrix);
    }
    droplets.count=live;
    droplets.instanceMatrix.needsUpdate = true;
  }

  function updateVisitors(dt){
    const waiting=phase==='waiting'&&drop?.ready;
    const occupied=approaching??hooked??fight?.species;
    if(!waiting){
      const h=phase==='drilling'?null:activeHole??nearHole;
      neighborhood.update(h,dt,h?bottomAt(h):0,null,occupied,false);
      return;
    }
    const school=neighborhood.get(activeHole)?.scatter>.35?null:passingSchool(activeHole.position,drop,climate);
    const moving=Math.abs(drop.movement)>.025||Math.abs(liftVelocity)>.05;
    const currentLure=usedBait.id==='jig'?rig?.lure??ITEMS[STARTER.lure]:ITEMS[usedBait.id];
    const hot=inHotspot(activeHole.position),deep=inDeepZone(activeHole.position),deepTrophy=inDeepTrophy(activeHole.position);
    const raw=contextualCatchShares(currentLure,darkness,rules,drop,hot,deep,school,deepTrophy,climate,
      stocks.at(activeHole.position,sessionTime));
    const weights=localShares(forecastShares(raw),activeHole.position,usedBait);
    const lake=neighborhood.update(activeHole,dt,drop.bottom,{
      weights:raw,depth:drop.depth,natural:usedBait.id!=='jig',tap:registerTap,climate,
    },occupied,rules.weights.pike>0);
    if(approaching&&(!weights[approaching.id]||Math.abs(approaching.approachHeight-drop.clearance)>.5)){
      abandon();
      return;
    }
    const hunter=lake.pike;
    if(hunter?.chasing&&!approaching)return;
    visitor??=fishTemperament();
    const shares=fedShares(activeHole,performance.now(),weights);
    const match=usedBait.id==='jig'&&rig?.lure?.condition===(darkness?'dark':flurry>.4?'cloud':'clear');
    const activity=getActivityMult()*schoolTiming(school,raw);
    const feed=feedMultiplier(activeHole,performance.now(),weights);
    const interval=nextBiteInterval*climate.factor*feed*activity*zoneTiming(shares,hot,deepTrophy)*(match?1/1.12:1);
    const wait=Math.max(1,interval/(.67+.33*vigor(usedBait,sessionTime)));
    biteAccum+=dt*approachRate(visitor,moving,usedBait.id)*(rules.speed/100)/wait;

    // Finish a brief inspection before another fish takes over the bait.
    if(!approaching&&biteAccum>=.57&&lake.probe&&biteAccum<.7)return;
    if(!approaching&&biteAccum>=.57){
      const rolled=rollFish(shares,rules,hot,deepTrophy,visitor,hunter);
      if(rolled===hunter?.fish && (hunter.leaving||Math.abs(drop.depth+hunter.y)>1.45)){
        abandon();
        return;
      }
      const resident=neighborhood.claim(lake,rolled,drop,climate);
      if(rolled.id==='pike'&&!resident.willing){
        // Keep this fish in ambush without creating an approach or a fake
        // tap. Its decision survives changing rods, lure or monitor.
        abandon();
        nextBiteInterval=getBiteInterval()*tackleTiming(rig,usedBait.id);
        return;
      }
      approaching=resident?.fish??rolled;
      approaching.approachHeight=drop.clearance;
      if(resident){
        // Keep the origin as part of the encounter, even if the device is off.
        approaching.arrival={x:resident.x,y:resident.y,z:resident.z,yaw:resident.yaw};
        resident.claimed=true;
        if(lake.probe?.member===resident&&lake.probe.tapped)approaching.temperament.taps++;
      }
      lake.probe=null;
      visitor=approaching.temperament;
      approachStart=sessionTime;
      visitor.inspections=[.61+.17*Math.random(),.81+.14*Math.random()];
      tapUntil=0;
    }
    if(!approaching)return;
    const ambush=approaching.id==='pike';
    if(!ambush&&!strike&&visitor.stage<2&&biteAccum>=visitor.inspections[visitor.stage]){
      visitor.stage++;
      if(Math.random()<.08+.39*visitor.caution+.34*visitor.curiosity-.15*visitor.aggression){
        visitor.taps++;
        registerTap();
      }
    }
    if(biteAccum<1)return;
    // Finish the actual rush before starting the reaction window. This
    // clock runs with or without a monitor, including on a slow phone.
    if(!strike){
      if(ambush&&(!lake.pike?.poised||Math.abs(drop.depth+lake.pike.y)>.46))return;
      if(sessionTime<tapUntil+.17)return;
      const rod=rig?.rod??ITEMS[STARTER.rod];
      const chance=rules.real?rules.real/100:getRealBiteChance(rod);
      strike={start:sessionTime,seconds:ambush?.155+.065*Math.random():.14+.11*Math.random(),
        takes:Math.random()<chance};
      return;
    }
    if(sessionTime-strike.start<strike.seconds)return;
    if(!strike.takes){
      if(approaching?.id==='pike'&&usedBait.id==='minnow'){
        // Already debited at cast. A failed grab still tears the bait away.
        lastSwallow={hole:activeHole,fish:approaching,at:sessionTime};
        abandon();resetJigging();changePhase('seated');
        announce('notice','Живец сорван');
        return;
      }
      abandon();
      nextBiteInterval=getBiteInterval()*tackleTiming(rig,usedBait.id);
      registerTap();
      return;
    }
    biteWindow=(BITE_SECONDS+tackleReactionBonus(rig,usedBait.id))*rules.reaction/100;
    visitor.moving=moving;
    visitor.paused=!moving&&sessionTime-pauseStarted<4;
    biteWindow*=1+.18*(visitor.hunger-visitor.caution);
    strike=null;
    hooked=approaching;
    approaching=null;visitor=null;
    hooked.hookDepth=drop.depth;
    hooked.rigHeight=drop.clearance;
    changePhase('bite');
    const rise=['bream','silver-bream','roach','crucian'].includes(hooked.id) ? .78 : .12;
    if(drop.load>.4&&Math.random()<rise)biteStyle=0;
    else biteStyle=hooked.massKg>.55||Math.random()<.12+.5*hooked.temperament.aggression?1:2;
  }

  function registerTap(){tapUntil=sessionTime+.12;}

  function abandon(){
    neighborhood.release(activeHole,approaching??hooked);
    approaching=null;hooked=null;visitor=null;strike=null;biteAccum=0;tapUntil=0;
  }

  function missedTake(swallowed=false){
    if(swallowed)lastSwallow={hole:activeHole,fish:hooked,at:sessionTime};
    abandon();
    if(usedBait.id==='jig'){
      biteAccum=.21;
      changePhase('waiting');
    }else{
      resetJigging();
      changePhase('seated');
    }
  }


  function update(dt, position, rodTip, surfaceHeight, steer=0, view=null, interactive=true) {
    if(interactive) elapsed += dt;
    sessionTime += dt;
    nearHole = findNearby(position);
    nearIceFish = findNearbyIceFish(position);
    updateSnow(dt);
    updateTipUps(dt, position);
    nearbyFlag=findRaisedFlag(position);
    updateIceFish(dt, surfaceHeight);
    if(!interactive){showWaterEffects();followLine(rodTip);return;}
    updateJigging(dt);
    drillGame.update(phase === 'drilling' ? dt : 0);
    const drillState = drillGame.state;
    const breakthrough = phase === 'drilling' && drillState.done;
    if (breakthrough) finishHole();
    updateVisitors(dt);
    if(phase==='bite'&&elapsed>=biteWindow)missedTake(true);
    if(lastSwallow&&sessionTime-lastSwallow.at>1)lastSwallow=null;
    if (phase === 'reeling') updateFight(dt, position, steer, view);
    if (heldCatch) {
      const twitch = Math.sin(elapsed * 12) * Math.exp(-elapsed / 2.3);
      heldCatch.model.rotation.x = .18 * twitch;
      animateTail(heldCatch.tail,.46*twitch);
    }
    updateShavings(drillState, dt, breakthrough);
    showWaterEffects();
    followLine(rodTip);
  }

  function reset() {
    for (let i = holes.length - 1; i >= 0; i -= 1) removeHoleAt(i);
    for (const item of iceFish) scene.remove(item.model);
    iceFish.length = 0;
    prints.clear();spill.clear();chisel.visible=false;
    gaff.visible=false;
    if (fight) scene.remove(fight.model);
    heldCatch?.model.removeFromParent();
    drillGame.reset();
    catches.length = 0;
    stocks.reset();
    for (let i = 0; i < BAIT.length; i += 1) baitStock[i] = BAIT[i].stock;
    sessionTime = 0;
    activeHole = null;
    nearHole = null;
    nearIceFish = null;clearFishAim();
    fight = null;
    heldCatch = null;
    lastCatch = null;
    reelHeld = false;
   resetJigging();
    baitIndex = 0;
    usedBait = BAIT[0];
     nextBiteInterval = 70;
    lastMoveTime = -999;
    feedRemaining = 4;
    totalMassKg = 0;
    changePhase('idle');
    cutting.visible = false;
    setBore?.(null);
    shavings.reset();
    for (const effect of [line, ripple, fishShadow, droplets]) effect.visible = false;
  }

  function snapshot(history) {
      const drillState = drillGame.state;
      const actionHole = ['seated', 'waiting', 'bite'].includes(phase) ? activeHole : nearHole;
      const tipHole=phase==='idle' && nearbyFlag ? nearbyFlag : actionHole;
      const tipUp = tipHole?.tipUp;
      const feedRemaining = feedStock();
      const snow = (activeHole?.snow ?? nearHole?.snow) ?? 0;

      return {
        phase,
        progress: phase === 'drilling' ? drillState.progress : phase === 'clearing' ? clearingProgress() : 0,
        diameter:activeHole?.diameter??actionHole?.diameter??diameter,drillForce: drillState.force,
        drillAngle: drillState.angle,
        drillSpeed: drillState.speed,
        drillQuality: drillState.quality,
        snow,
        snowBlocked: snow >= SNOW_BLOCK,

        rodSide: fight && !fight.landingFrom ? fight.steering : 0,
        fishSide: fight && !fight.landingFrom ? fight.side : 0,
        tension: fight ? Math.min(1, fight.tension) : 0,
        dragSpeed:fight?.paidSpeed??0,
        dragPercent,
        gearLoads: fight?.rig && !fight.landingFrom ? fight.loads : null,
        strainPart: fight?.warning ?? null,
        tipUpLoad: fight?.tipUp ? fight.loads.line : null,
        handPull: fight?.tipUp ? fight.handPull : null,
        tensionLimits: { low: SLACK_TENSION, high: DANGER_TENSION + (fight?.cushion ?? 0) },
        reelProgress: fight ? Math.max(0, 1 - fight.depth / fight.startDepth) : 0,
        lip:fight?.lip&&!fight.landingFrom?fight.lip:null,
        fishDepth: fight?fight.depth+fight.extraLine:0,
        landing: Boolean(fight?.landingFrom),
       reelHeld,
        seated: phase==='clearing' ? resumeAfterClearing==='seated' : Boolean(activeHole),
        isSeated: Boolean(activeHole),

        jigLift,
        jigNod,
        spoolSpeed: fight?.slip ?? drop?.spool ?? 0,
        technique:technique.name, manualJig:technique.manual,
        jigRunning:technique.running,jigPause:technique.pause,jigSeconds:technique.remaining,
        lineReady: Boolean(drop?.ready),
        lineStage: drop?.stage,
        lineDepth: drop?.depth ?? 0,
        lineBottom: drop?.bottom ?? 0,
        nearHole,
        activeHole,
        nearIceFish: nearIceFish ? nearIceFish.species : null,
        iceFishCount: iceFish.length,
        nearTipUp: tipUp ? { position: tipHole.position, ready: tipUp.ready, remaining: Math.max(0, tipUp.mark - sessionTime) } : null,
        tipUpCount: tipUps.size,
        tipUpLimit: ownedTipUpLimit(loadout?.state.market.tipupCounts || { base: 1 }),
        bait: baitInfo(),
        feedRemaining,
        canFeed: Boolean(actionHole && actionHole.snow < SNOW_BLOCK
          && actionHole.fedUntil <= performance.now() && feedRemaining > 0),
        castRig: phase==='reeling' ? fight.rig : ['waiting','bite'].includes(phase) ? rig : null,
        heldFish: heldCatch?.species ?? null,
        catchCount: catches.length,
        catches: history ? catches.slice() : undefined,
        totalMassKg,
        lastCatch,
      };
  }

  return {
    tipUpStock,
    get state(){return snapshot(true);},
    get frameState(){return snapshot(false);},
    get cameraBurst(){
      return !!strike||(phase==='bite'&&elapsed<.32)||sessionTime<tapUntil||
        (lastSwallow&&sessionTime-lastSwallow.at<.5);
    },
    underwaterReading(hole){
      const here=activeHole===hole;
      const fishing=here && (phase==='waiting'||phase==='bite');
      const hookedFight=here && phase==='reeling' && fight && !fight.landingFrom ? fight:null;
      const bottom=bottomAt(hole);
      return {
        bottom,school:passingSchool(hole.position,{bottom},climate,20),
        openings:holes,neighborhood:neighborhood.get(hole),
        feedAge:hole.fedUntil>performance.now()?sessionTime-hole.sprinkled:-1,
        vigor:vigor(usedBait,sessionTime),
        time:climate.seconds,sessionTime,
        lineDepth:fishing?drop?.depth:hookedFight?.depth,
        clearance:fishing?drop.clearance:hole.clearance??.10,
        lift:fishing?jigLift:0,
        motion:fishing?drop.movement:0,
        slack:fishing?drop.slack:0,
        approachAge:Math.max(0,sessionTime-approachStart),
        rush:fishing&&strike?THREE.MathUtils.clamp((sessionTime-strike.start)/strike.seconds,0,1):0,
        baitGone:usedBait.id==='minnow'&&(hookedFight?.species??hooked)?.id==='pike'&&
          (!!hookedFight||phase==='bite'&&elapsed>.09),
        bait:fishing||hookedFight?(usedBait.id==='jig'?rig?.lure??ITEMS[STARTER.lure]:usedBait.kind?usedBait:ITEMS[usedBait.id]):null,
        fish:hookedFight?.species??(fishing?hooked??approaching:null),
        progress:phase==='bite'||hookedFight?1:biteAccum,
        // A short tap can fall between two rendered frames on phones.
        tapAge:fishing && tapUntil>0 ? sessionTime-tapUntil+.12 : Infinity,
        taking:here&&phase==='bite',style:biteStyle,phaseTime:elapsed,
        swallow:here&&phase==='bite'?THREE.MathUtils.smoothstep(elapsed/biteWindow,.89,1):0,
        swallowed:lastSwallow?.hole===hole?lastSwallow?.fish:null,
        landed:here&&(phase==='holding'||Boolean(fight?.landingFrom)),
        run:hookedFight?.model.position,
        pull:hookedFight?.pull??0,turn:hookedFight?.turn??0,
        tension:hookedFight?.tension??0,energy:hookedFight?.energy??1,
        slip:hookedFight?.slip??0,reeling:!!hookedFight&&reelHeld,
      };
    },
    sonarReading(hole,angle){
      const bottom=bottomAt(hole);
      const school=passingSchool(hole.position,{bottom},climate,angle);
      const here=activeHole===hole;
      const lure=here && drop && (phase==='waiting'||phase==='bite') ? drop.depth : null;
      const onLine=here && phase==='reeling' && !fight.landingFrom ? fight : null;
      const bite=here && phase==='bite' ? hooked : null;
      const approach=lure!=null && phase==='waiting' && visitor && biteAccum>.7
        ? Math.min(bottom,lure+.55*Math.max(0,1-biteAccum)/.3) : null;
      return {bottom,school:neighborhood.get(hole)?.scatter>.35?null:school,lure,approach,time:climate.seconds,
        nearby:neighborhood.signals(hole,bottom,angle),
        fishDepth:onLine?.depth??(bite?lure:null),mass:onLine?.species.massKg??bite?.massKg};
    },
    turnHead(){
      const lip=fight?.lip;
      if(lip?.tight){
        if(elapsed<(lip.readyAt||0))return;
        lip.readyAt=elapsed+.35;
        activeHole.diameter=Math.min(lip.required+8,activeHole.diameter+22);
        resizeHole(activeHole);sound.play('ice',.65);
        lip.tight=activeHole.diameter<lip.required;
        return;
      }
      if(lip&&lip.turn<1)lip.turn=Math.min(1,lip.turn+.38);
      else if(lip)lip.gaff=true;
    },
    cycleDiameter,drill, drillSite,
    drillTurn,
    cancelDrill,
    clearSnow,
    toggleSeat,
    adjustDepth,
    cast,
    hook,
    dropCatch,
    pickUpFish, aimIceFish, clearFishAim,
    get aimedIceFish(){return aimedIceFish?.species??null;},
    get fishAimDistance(){return fishAimDistance;},
    depositCatch,
    adjustDrag,setReeling,
    setJigging,cycleTechnique,
    setBait,
    cycleBait,
    feed,
    setWeather,
    setFishingRules,
    getForecast,
    toggleTipUp,
    hookTipUp,
    setRemoteTipUps(roster) {
      for (const hole of holes) hole.remoteTipUp = null;
      for (const player of roster) {
        for (const data of player.action?.tipUps ?? []) {
          const hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05);
          if (!hole || hole.tipUp) continue;
          hole.remoteTipUp = data;
          if (!networkSnow && Number.isFinite(data.snow)) receiveSnow(hole, data.snow);
        }
      }
    },
    setNetworkSnow(value) { networkSnow = value; },
    applyNetworkSnow(values) {
      networkSnow = true;
      for (const data of values) {
        let hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05);
        if (!hole) { this.addRemoteHole(data); hole = holes.find(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < .05); }
        if (hole && Number.isFinite(data.snow)) receiveSnow(hole, data.snow);
      }
    },
    networkAction() {
      const fish = heldCatch?.species;
      return {
        target: activeHole && { x: activeHole.position.x, y: activeHole.position.y, z: activeHole.position.z },
        snowfall: flurry, seated: phase==='clearing' ? resumeAfterClearing==='seated' : Boolean(activeHole), progress: phase === 'clearing' ? clearingProgress() : 0,
        handPull: fight?.tipUp ? fight.handPull : null,
        jigLift, jigNod, tension: fight ? Math.min(1, fight.tension) : 0, reelHeld,
        fish: fish && { id: fish.id, scale: fish.scale },
        iceFish: iceFish.slice(-240).map(item => ({ key: item.networkId, id: item.species.id, scale: Number(item.species.scale.toFixed(4)), x: Number(item.model.position.x.toFixed(3)), y: Number(item.model.position.y.toFixed(3)), z: Number(item.model.position.z.toFixed(3)), q: item.model.quaternion.toArray().map(n => Number(n.toFixed(5))) })),
        tipUps: [...tipUps].map(hole => {
          const t = hole.tipUp;
          return { x: t.model.position.x, y: t.model.position.y, z: t.model.position.z,
            yaw: t.model.rotation.y, gearId: t.gear.id, round: t.gear.round, ready: t.ready, spin:t.reel.rotation.z, snow: hole.snow };
        }),
      };
    },
    getHoles() {
      return holes.map(h => ({ x: h.position.x, z: h.position.z, snow: h.snow }));
    },
    addRemoteHole(data) {
      if (holes.some(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < HOLE_SPACING)) return false;
      if (!canDrill(data.x, data.z)) return false;
      const snow = Number.isFinite(data.snow) ? data.snow : 0;
      placeHole({ position: new THREE.Vector3(data.x, 0, data.z), snow });
      return true;
    },
    removeRemoteHole({x,z}){
      const i=holes.findIndex(h=>Math.hypot(h.position.x-x,h.position.z-z)<.05);
      if(i<0||holes[i]===activeHole||holes[i].tipUp)return false;
      removeHoleAt(i);return true;
    },
    clearRemoteSnow({ x, z }) {
      const hole = holes.find(h => Math.hypot(h.position.x - x, h.position.z - z) < 0.05);
      if (!hole) return false;
      receiveSnow(hole, 0);
      return true;
    },
    rejectRemoteHole(data) {
      if(!data)return;
      const i = holes.findIndex(h => Math.hypot(h.position.x - data.x, h.position.z - data.z) < 0.05);
      if (i >= 0) removeHoleAt(i);
    },
    getNearbyHole: findNearby,
    update,
    reset,
    setMuted: sound.setMuted,
    unlockAudio: sound.unlock,
  };
}

export function createRemoteTipUps(scene) {
  const templates = new Map();
  const models = new Map();
  const effects = new Map();
  const groundFish = new Map();
  const targetPosition=new THREE.Vector3(),targetRotation=new THREE.Quaternion();
  return {
    update(roster, dt) {
      const visible = new Set();
      const activeEffects = new Set();
      const visibleFish = new Set();
      for (const player of roster) {
        const action = player.action;
        for (const data of action?.iceFish ?? []) {
          const key = player.id + '/' + data.key;
          visibleFish.add(key);
          let model = groundFish.get(key);
          if (!model) {
            model = createRemoteFishModel(data);
            model.position.set(data.x, data.y, data.z);
            model.quaternion.fromArray(data.q);
            scene.add(model); groundFish.set(key, model);
          }
          model.position.lerp(targetPosition.set(data.x,data.y,data.z),1-Math.exp(-18*dt));
          model.quaternion.slerp(targetRotation.fromArray(data.q),1-Math.exp(-18*dt));
        }
        if ((player.phase === 'clearing' || player.phase === 'drilling') && action?.target) {
          activeEffects.add(player.id);
          let effect = effects.get(player.id);
          if (!effect) {
            effect = createIceSpray(scene, true);
            effects.set(player.id, effect);
          }
          const kick = player.phase === 'clearing' ? Math.sin(Math.PI * action.progress) : player.cuttingRate ?? 0;
          effect.update(dt, action.target, kick);
        }
        for (const data of player.action?.tipUps ?? []) {
          const key = player.id + '/' + data.x + '/' + data.z + '/' + (data.gearId || data.round);
          visible.add(key);
          let model = models.get(key);
          if (!model) {
            const gear = ITEMS[data.gearId]?.slot === 'tipup' ? ITEMS[data.gearId] : ITEMS[data.round ? 'round-tipup' : 'base-tipup'];
            if (!templates.has(gear.id)) templates.set(gear.id, makeTipUp(gear));
            model = templates.get(gear.id).clone(true);
            models.set(key, model);
            scene.add(model);
          }
          model.position.set(data.x, data.y, data.z);
          model.rotation.y = data.yaw;
          const spool=model.getObjectByName('tip-spool');
          if(spool&&Number.isFinite(data.spin))spool.rotation.z=data.spin;
          const arm = model.getObjectByName('arm');
          arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, data.ready ? -.08 : 1.31, 8, dt);
          model.getObjectByName('flag').rotation.y = Math.sin(performance.now() * .0062 + data.x) * (data.ready ? .36 : .12);
        }
      }
      for (const [key, model] of groundFish) {
        if (!visibleFish.has(key)) { model.removeFromParent(); groundFish.delete(key); }
      }
      for (const [id, effect] of effects) {
        if (!activeEffects.has(id)) {
          effect.update(dt, null);
          if (effect.active) continue;
          effect.dispose();
          effects.delete(id);
        }
      }
      for (const [key, model] of models) {
        if (!visible.has(key)) { model.removeFromParent(); models.delete(key); }
      }
    },
  };
}


