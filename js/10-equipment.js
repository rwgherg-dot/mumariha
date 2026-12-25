import { drillStyle } from './48-skins.js?v=gift1';
import * as THREE from 'three';
import { createInteractionOutline } from './62-interaction-outline.js';
import { GLTFLoader } from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';

export const EQUIPMENT = Object.freeze([
  { id: 'drill', label: 'Ледобур' },
  { id: 'chair', label: 'Складной стул' },
  { id: 'rod', label: 'Удочки' },
  { id: 'box', label: 'Ящик с приманками' },
]);

const CONTACT_DISTANCE = 2.95;
const HAND_ROPE = 1.95;
const VEHICLE_ROPE = 3.25;
const TOW_EYE = 1.11;
const SLED_HALF_WIDTH = .65;
const SLED_HALF_DEPTH = 1.18;
const UP = new THREE.Vector3(0, 1, 0);
const PAINT = new THREE.MeshStandardMaterial({ color: 0xa45536, roughness: 0.55 });
const STEEL = new THREE.MeshStandardMaterial({ color: 0x728899, roughness: 0.41, metalness: 0.43 });
const IRON = new THREE.MeshStandardMaterial({ color: 0x293740, roughness: 0.54, metalness: 0.18 });
const CORD = new THREE.MeshStandardMaterial({ color: 0xb28b56, roughness: 0.93 });
const PLASTIC = new THREE.MeshStandardMaterial({ color: 0x213138, roughness: 0.40 });
const RIM = new THREE.MeshStandardMaterial({ color: 0x354950, roughness: 0.35 });
const LINER = new THREE.MeshStandardMaterial({ color: 0x2b3e45, roughness: 0.56 });
const SEAT = new THREE.MeshStandardMaterial({ color: 0x424c4e, roughness: 0.85 });

function block(parent, width, height, depth, material, x, y, z, bevel = 0.012) {
  const shape = new THREE.Shape();
  const w = width / 2 - bevel;
  const d = depth / 2 - bevel;
  shape.moveTo(-w, -d);
  shape.lineTo(w, -d);
  shape.lineTo(w, d);
  shape.lineTo(-w, d);
  shape.closePath();
  const core = height - 2 * bevel;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: core, steps: 1, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  geometry.translate(0, 0, -core / 2);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function bar(parent, start, end, radius, material, tip = radius) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(tip, radius, direction.length(), 8), material);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  parent.add(mesh);
  return mesh;
}

function tube(parent, points, radius, material, segments = 18) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segments, radius, 5, false), material);
  parent.add(mesh);
  return mesh;
}

function makeHull() {
  const profiles = [
    [0.42, 0.79, 0.015, 0.12], [0.49, 0.87, 0.083, 0.17], [0.56, 1.02, 0.395, 0.20],
    [0.567, 1.028, 0.43, 0.20], [0.535, 1.001, 0.446, 0.19], [0.512, 0.974, 0.417, 0.18],
    [0.438, 0.82, 0.109, 0.15], [0.397, 0.77, 0.08, 0.12],
  ];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const samplesPerCorner = 6;
  const ringSize = corners.length * samplesPerCorner;
  const vertices = [];
  const indices = [];
  const geometry = new THREE.BufferGeometry();
  for (const [width, length, y, radius] of profiles) {
    for (let i = 0; i < corners.length; i++) {
      const [side, end] = corners[i];
      for (let k = 0; k < samplesPerCorner; k++) {
        const angle = (i + k / (samplesPerCorner - 1)) * Math.PI / 2;
        const x = side * (width - radius) + Math.cos(angle) * radius;
        const z = end * (length - radius) + Math.sin(angle) * radius;
        vertices.push(x, y + 0.095 * Math.pow(Math.max(0, z / length), 4), z);
      }
    }
  }
  for (let j = 0; j < profiles.length - 1; j++) {
    const start = indices.length;
    for (let i = 0; i < ringSize; i++) {
      const a = j * ringSize + i;
      const b = j * ringSize + (i + 1) % ringSize;
      indices.push(a, a + ringSize, b, b, a + ringSize, b + ringSize);
    }
    geometry.addGroup(start, indices.length - start, j >= 5 ? 2 : j >= 2 ? 1 : 0);
  }
  const baseCenter = vertices.length / 3;
  vertices.push(0, profiles[0][2], 0);
  const deckCenter = vertices.length / 3;
  vertices.push(0, profiles.at(-1)[2], 0);
  const deck = (profiles.length - 1) * ringSize;
  const start = indices.length;
  for (let i = 0; i < ringSize; i++) {
    const next = (i + 1) % ringSize;
    indices.push(baseCenter, i, next, deckCenter, deck + next, deck + i);
  }
  geometry.addGroup(start, indices.length - start, 0);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, [PLASTIC, RIM, LINER]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeDrill(parent) {
  const drill = new THREE.Group();
  drill.position.set(0.21, 0.27, 0.17);
  drill.rotation.y = 0.12;
  parent.add(drill);
  bar(drill, [0, 0, -0.45], [0, 0, 0.43], 0.022, PAINT, 0.017);
  const points = [];
  const index = [];
  const turns = 60;
  for (let i = 0; i <= turns; i++) {
    const t = i / turns;
    const angle = t * 7.2 * Math.PI;
    const outer = 0.121 * (0.54 + 0.46 * Math.sin(Math.PI * t) ** 0.25);
    for (const r of [0.019, outer]) points.push(Math.cos(angle) * r, Math.sin(angle) * r, -0.065 + t * 0.45);
    if (i < turns) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const flight = PAINT.clone();
  flight.side = THREE.DoubleSide;
  drill.add(new THREE.Mesh(geo, flight));
  drill.userData.paint=drillStyle(drill,flight,true);
  bar(drill, [0, 0, 0.38], [0, 0, 0.47], 0.111, STEEL, 0.018);
  tube(drill, [[0, 0, -0.38], [0, 0.025, -0.47], [-0.117, 0.06, -0.53], [-0.12, 0.062, -0.65]], 0.015, PAINT, 14);
  bar(drill, [-0.12, 0.062, -0.56], [-0.12, 0.062, -0.66], 0.023, IRON);
  return drill;
}

function makeChair(parent) {
  const chair = new THREE.Group();
  chair.position.set(-0.115, 0.223, -0.35);
  chair.rotation.y = 0.19;
  const canvas = new THREE.MeshStandardMaterial({ color: 0x788054, roughness: 1 });
  const border = new THREE.MeshStandardMaterial({ color: 0x3a4940, roughness: 0.91 });
  block(chair, 0.40, 0.041, 0.33, canvas, 0, 0.048, 0, 0.009);
  for (const sign of [-1, 1]) {
    const x = sign * 0.17;
    bar(chair, [x - 0.021, 0, -0.195], [x, 0.042, 0.19], 0.018, STEEL);
    bar(chair, [x + 0.021, 0.008, 0.19], [x, 0.034, -0.185], 0.016, IRON);
    bar(chair, [x, 0.071, -0.129], [x, 0.071, 0.129], 0.005, border);
  }
  bar(chair, [-0.18, 0.012, 0.18], [0.18, 0.012, 0.18], 0.015, STEEL);
  bar(chair, [-0.18, 0.012, -0.18], [0.18, 0.012, -0.18], 0.015, STEEL);
  parent.add(chair);
  return chair;
}

function makeRod(parent) {
  // A fully closed, padded winter-rod case rather than rods clipping through a box.
  const rods=new THREE.Group();parent.add(rods);
  const textile=new THREE.MeshStandardMaterial({color:0x344c50,roughness:.94});
  const edging=new THREE.MeshStandardMaterial({color:0x222d31,roughness:.84});
  const webbing=new THREE.MeshStandardMaterial({color:0x545e5d,roughness:.98});
  const zip=new THREE.MeshStandardMaterial({color:0x89969a,roughness:.52,metalness:.38});
  block(rods,.186,.102,.755,edging,0,0,0,.026);
  block(rods,.174,.064,.735,textile,0,.039,0,.023);
  block(rods,.174,.044,.735,textile,0,-.038,0,.020);
  const outline=[[-.071,.009,-.34],[.071,.009,-.34],[.087,.009,-.30],[.087,.009,.30],[.071,.009,.34],[-.071,.009,.34],[-.087,.009,.30],[-.087,.009,-.30],[-.071,.009,-.34]];
  tube(rods,outline,.004,zip,38);
  block(rods,.024,.014,.047,zip,.083,.012,.20,.004);
  block(rods,.016,.009,.031,edging,.087,.028,.22,.003);
  for(const z of [-.21,.21]){
    block(rods,.181,.009,.035,webbing,0,.073,z,.003);
    for(const side of [-1,1])block(rods,.008,.075,.035,webbing,side*.088,.015,z,.003);
  }
  tube(rods,[[-.055,.071,-.105],[-.064,.108,-.065],[-.064,.111,.065],[-.055,.071,.105]],.009,webbing,15);
  return rods;
}

// The supplied CC0 GLB has a separate lid with its origin on the hinge.
const BOX_CLOSED = THREE.MathUtils.degToRad(105);
let boxAsset;
function loadBox() {
  if (!boxAsset) boxAsset = new GLTFLoader().loadAsync(new URL('../assets/models/tackle-box.glb', import.meta.url).href);
  return boxAsset;
}
function makeBox(parent) {
  const box=new THREE.Group(), fallback=new THREE.Group(), outlines=[];
  box.position.set(.13,.14,-.43);
  parent.add(box);box.add(fallback);
  const green=new THREE.MeshStandardMaterial({color:0x485a49,roughness:.72});
  block(fallback,.408,.13,.245,green,0,.065,.045);
  const placeholderLid=new THREE.Group();placeholderLid.position.set(0,.13,-.077);
  // Identical hinge convention to the supplied model.
  const panel=new THREE.Group();panel.rotation.x=-BOX_CLOSED;
  block(panel,.408,.035,.245,green,0,.018,.122);placeholderLid.add(panel);fallback.add(placeholderLid);
  outlines.push(createInteractionOutline(fallback));
  let lid=placeholderLid, openAmount=0, target=0, highlighted=false;
  lid.rotation.x=BOX_CLOSED;
  if (typeof document!=='undefined') loadBox().then(gltf=>{
    const mesh=gltf.scene.clone(true); mesh.traverse(o=>{o.userData.boxShared=true;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    const hinge=mesh.getObjectByName('tackle-box_lid');
    if(!hinge)return;
    for(const show of outlines)show(false);
    outlines.length=0; fallback.visible=false; box.add(mesh);lid=hinge;
    lid.rotation.x=BOX_CLOSED*(1-openAmount);outlines.push(createInteractionOutline(mesh));
    for(const show of outlines)show(highlighted);
  }).catch(err=>console.warn('Tackle box asset unavailable',err));
  box.userData.setOpen=value=>{target=value?1:0;};
  box.userData.tick=dt=>{
    openAmount=THREE.MathUtils.damp(openAmount,target,13,Math.max(0,dt));
    if(Math.abs(openAmount-target)<.015)openAmount=target;
    lid.rotation.x=BOX_CLOSED*(1-openAmount);
    return openAmount===1;
  };
  box.userData.highlight=value=>{
    if(highlighted===value)return;highlighted=value;for(const show of outlines)show(value);
  };
  return box;
}

function makeOpenChair(parent) {
  const chair=new THREE.Group();parent.add(chair);
  const canvas=new THREE.MeshStandardMaterial({color:0x788054,roughness:1});
  block(chair,.45,.055,.35,canvas,0,.474,0,.012);
  for(const side of [-1,1]){
    bar(chair,[side*.19,.035,-.155],[side*.17,.46,.135],.016,STEEL);
    bar(chair,[side*.19,.035,.155],[side*.17,.46,-.135],.016,STEEL);
  }
  chair.visible=false;return chair;
}

function createRig(scene) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.add(makeHull());
  for (const x of [-0.30, 0.30]) {
    tube(root, [[x, 0.035, -0.71], [x, 0.021, -0.53], [x, 0.019, 0.38], [x, 0.045, 0.63], [x, 0.089, 0.77]], 0.024, PLASTIC, 14);
    block(root, 0.074, 0.044, 1.37, LINER, x, 0.103, -0.035, 0.01);
  }
  for (const side of [-1, 1]) {
    for (const z of [-0.54, -0.22, 0.15, 0.50]) {
      const brace = block(root, 0.033, 0.22, 0.068, RIM, side * 0.524, 0.272, z, 0.013);
      brace.rotation.z = side * -0.22;
    }
    tube(root, [[side * 0.548, 0.435, -0.60], [side * 0.581, 0.465, -0.54],
      [side * 0.581, 0.465, -0.39], [side * 0.548, 0.435, -0.34]], 0.023, RIM, 10);
  }
  block(root, 0.76, 0.12, 0.29, PLASTIC, 0, 0.151, -0.62, 0.026);
  block(root, 0.72, 0.052, 0.27, SEAT, 0, 0.218, -0.62, 0.022);
  for (const x of [-0.25, 0.25]) {
    bar(root, [x, 0.231, -0.75], [x, 0.231, -0.49], 0.008, RIM);
  }
  const coilPath = [];
  for (let j = 0; j < 51; j++) {
    const a = j / 50 * Math.PI * 6.2;
    coilPath.push([Math.cos(a) * (0.07 + j * 0.0006), 0.192 + j * 0.00025, 0.71 + Math.sin(a) * 0.091]);
  }
  const coil = tube(root, coilPath, 0.009, CORD, 44);
  tube(root, [[-0.28, 0.36, 0.92], [-0.16, 0.36, 1.04], [0, 0.35, TOW_EYE],
    [0.16, 0.36, 1.04], [0.28, 0.36, 0.92]], 0.016, CORD);
  const items = { drill: makeDrill(root), chair: makeChair(root), rod: makeRod(root), box: makeBox(root) };
  items.chair.position.set(0, .145, .19);
  items.rod.position.set(-.32, .19, .20);
  items.drill.position.set(.335, .225, .195);
  items.box.position.set(0,.15,-.285);
  for(const item of Object.values(items))item.rotation.set(0,0,0);
  scene.add(root);
  return { root, items, coil };
}

function createRope(scene) {
  const rings = 15;
  const sides = 5;
  const points = new Float32Array(rings * sides * 3);
  const indices = [];
  for (let i = 0; i < rings - 1; i++) {
    for (let side = 0; side < sides; side++) {
      const a = i * sides + side;
      const b = i * sides + (side + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, CORD);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    mesh,
    draw(a, b, height, ropeLength) {
      const horizontal = Math.hypot(a.x - b.x, a.z - b.z);
      const dx = horizontal > 0.01 ? (b.x - a.x) / horizontal : 0;
      const dz = horizontal > 0.01 ? (b.z - a.z) / horizontal : 1;
      const slack = Math.max(0, ropeLength - a.distanceTo(b));
      const sag = 0.015 + Math.min(0.45, slack * 0.6);
      const bow = Math.min(0.87, slack * 0.52);
      for (let i = 0; i < rings; i++) {
        const t = i / (rings - 1);
        const curve = Math.sin(t * Math.PI);
        const x = THREE.MathUtils.lerp(a.x, b.x, t) + dz * curve * bow;
        const z = THREE.MathUtils.lerp(a.z, b.z, t) - dx * curve * bow;
        const y = Math.max(height(x, z) + 0.018, THREE.MathUtils.lerp(a.y, b.y, t) - curve * sag);
        for (let side = 0; side < sides; side++) {
          const angle = side / sides * Math.PI * 2;
          const index = (i * sides + side) * 3;
          const across = Math.cos(angle) * 0.012;
          points[index] = x + dz * across;
          points[index + 1] = y + Math.sin(angle) * 0.012;
          points[index + 2] = z - dx * across;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

export function createEquipment(scene, world, spawn = [0, 0]) {
  const { root, items, coil } = createRig(scene);
  const rope = createRope(scene);
  const velocity = new THREE.Vector2();
  const ropeFront = new THREE.Vector3();
  const ropeBack = new THREE.Vector3();
  const lastAnchor = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const anchorSpeed = new THREE.Vector3();
  const locations = Object.fromEntries(EQUIPMENT.map(({id})=>[id,'sled']));
  const stored = Object.fromEntries(EQUIPMENT.map(({id})=>[id,{position:items[id].position.clone(),rotation:items[id].rotation.clone()}]));
  const openChair=makeOpenChair(scene), ray=new THREE.Raycaster(), point=new THREE.Vector3();
  const catchModels=new THREE.Group();root.add(catchModels);
  let aimed=null, aimDistance=Infinity, boxOpen=false, fishCount=0;
  const highlights=new Map();
  const setHighlight=(item,value)=>{if(!item)return;if(item===items.box){item.userData.highlight(value);return;}if(value&&!highlights.has(item))highlights.set(item,createInteractionOutline(item));highlights.get(item)?.(value);};
  let highlighted=null;
  function clearAim(){setHighlight(highlighted,false);highlighted=null;aimed=null;aimDistance=Infinity;}
  // A single location is the source of truth for each item, not a single hand slot.
  const heldIds=()=>EQUIPMENT.filter(({id})=>locations[id]==='hand').map(({id})=>id);
  const carries=id=>locations[id]==='hand';
  const hasHeld=()=>EQUIPMENT.some(({id})=>carries(id));
  const canUse=(id=null)=>tow!=='hand'&&EQUIPMENT.every(item=>carries(item.id)===(item.id===id));
  const height = world.surfaceHeight;
  let tow = 'none';
  let anchorReady = false;
  let sx = 0;
  let sz = 0;
  let yaw = 0;
  let angularSpeed = 0;
  let lean = 0;

  function ground(passenger=false) {
    const support=world.vehicleSurfaceHeight?(x,z)=>world.vehicleSurfaceHeight(x,z,"sled",passenger):height;
    const frontX = Math.sin(yaw) * 0.84;
    const frontZ = Math.cos(yaw) * 0.84;
    const sideX = Math.cos(yaw) * 0.43;
    const sideZ = -Math.sin(yaw) * 0.43;
    const front = support(sx + frontX, sz + frontZ);
    const rear = support(sx - frontX, sz - frontZ);
    const right = support(sx + sideX, sz + sideZ);
    const left = support(sx - sideX, sz - sideZ);
    root.position.set(sx, Math.max(support(sx, sz), (front + rear) / 2, (right + left) / 2) + 0.009 + Math.abs(lean) * 0.20, sz);
    root.rotation.set(-Math.atan2(front - rear, 1.68), yaw, Math.atan2(right - left, 0.86) + lean);
    root.updateMatrixWorld();
  }

  function syncItems() {
    coil.visible = tow === 'none';
    rope.mesh.visible = false;
  }

  function setTow(next) {
    tow = next;
    anchorReady = false;
    syncItems();
  }

  function reset(origin = spawn) {
    const x = Array.isArray(origin) ? origin[0] : origin.x;
    const z = Array.isArray(origin) ? origin[1] : origin.z;
    // Beside the player, behind the line of parked snowmobiles.
    yaw = world.parkingYaw;
    sx = x + 1.65 * Math.cos(yaw) - .75 * Math.sin(yaw);
    sz = z - 1.65 * Math.sin(yaw) - .75 * Math.cos(yaw);
    setTow('none');
    velocity.set(0, 0);
    angularSpeed = lean = 0;
    for (const { id } of EQUIPMENT) storeItem(id);
    clearAim();closeBox();openChair.visible=false;
    catchModels.clear();fishCount=0;
    ground();
    syncItems();
  }

  function canAccess(position) {
    return Math.hypot(position.x - sx, position.z - sz) <= CONTACT_DISTANCE &&
      world.canWalkPath(position.x, position.z, sx, sz);
  }

  function toggle(position) {
    if(tow==='none' && hasHeld())return {ok:false,attached:false,reason:'hands'};
    if (tow === 'vehicle') return { ok: false, attached: true, reason: 'vehicle' };
    if (tow === 'none' && !canAccess(position)) return { ok: false, attached: false, reason: 'distance' };
    setTow(tow === 'hand' ? 'none' : 'hand');
    return { ok: true, attached: tow === 'hand' };
  }

  function toggleVehicle(hitch) {
    if (tow === 'vehicle') {
      setTow('none');
      return { ok: true, attached: false };
    }
    if (!hitch || !canAccess(hitch)) return { ok: false, attached: tow !== 'none', reason: 'distance' };
    setTow('vehicle');
    return { ok: true, attached: true };
  }

  function storeItem(id) {
    root.add(items[id]); items[id].position.copy(stored[id].position);items[id].rotation.copy(stored[id].rotation);
    locations[id]='sled';items[id].visible=true;
    if(id==='chair')openChair.visible=false;
    if(id==='box')closeBox();
  }

  function pickup(id) {
    if(!Object.hasOwn(locations,id)||carries(id))return {ok:false,reason:'item'};
    if(tow==='hand')return {ok:false,reason:'hands'};
    if(id==='box')closeBox();
    clearAim();locations[id]='hand';
    if(id==='chair')openChair.visible=false;
    scene.add(items[id]);items[id].visible=false;
    return {ok:true,item:id,equipped:true};
  }

  function interact(id,position) {
    if(!canAccess(position))return {ok:false,reason:'distance'};
    if(carries(id)){storeItem(id);return {ok:true,item:id,equipped:false};}
    if(locations[id]!=='sled')return {ok:false,reason:'ground'};
    return pickup(id);
  }

  function takeAll(position) {
    if(!canAccess(position))return {ok:false,reason:'distance'};
    if(tow==='hand')return {ok:false,reason:'hands'};
    const taken=EQUIPMENT.filter(({id})=>locations[id]==='sled').map(({id})=>id);
    for(const id of taken)pickup(id);
    return {ok:true,taken};
  }
  function returnAll(position) {
    if(!canAccess(position))return false;
    for(const id of heldIds())storeItem(id);
    return true;
  }
  function place(id,position,forward,hole=null) {
    if(!carries(id))return false;
    const item=items[id];
    let base=position,fx=forward.x,fz=forward.z;
    let nearHole=hole&&Math.hypot(hole.x-position.x,hole.z-position.z)<2.25;
    if(nearHole&&(id==='box'||id==='rod')){
      if(locations.chair==='ground'&&Math.hypot(openChair.position.x-hole.x,openChair.position.z-hole.z)<2.15)base=openChair.position;
      const dx=hole.x-base.x,dz=hole.z-base.z,n=Math.hypot(dx,dz);
      if(n>.15){fx=dx/n;fz=dz/n;}
    }
    const offsets={chair:[0,0],drill:[-.82,1.03],rod:[-.95,-.15],box:[.80,.55]};
    const [side,distance]=nearHole&&id==='rod'?[-.77,.35]:nearHole&&id==='box'?[.77,.37]:offsets[id];
    let x=position.x,z=position.z;
    const candidates=[[side,distance],[side*1.35,distance+.15],[side,distance-.45],[-side,distance+.35],[side*1.5,distance-.75],[0,0]];
    const spaced=(px,pz)=>EQUIPMENT.every(({id:other})=>other===id||locations[other]!=='ground'||Math.hypot(items[other].position.x-px,items[other].position.z-pz)>.60);
    for(const [across,ahead] of candidates){
      const px=base.x+fx*ahead+fz*across,pz=base.z+fz*ahead-fx*across;
      if(nearHole&&id!=='chair'&&Math.hypot(px-hole.x,pz-hole.z)<.43)continue;
      if(world.canWalkPath(position.x,position.z,px,pz)&&spaced(px,pz)){x=px;z=pz;break;}
    }
    scene.add(item);item.position.set(x,height(x,z)+(id==='rod'?.06:id==='drill'?.095:.012),z);
    item.rotation.set(0,Math.atan2(fx,fz),0);
    item.visible=id!=='chair';locations[id]='ground';
    if(id==='chair'){
      openChair.position.set(x,height(x,z),z);openChair.rotation.y=item.rotation.y;openChair.visible=true;
    }
    if(id==='box')closeBox();
    return id;
  }
  function placeAll(position,forward,hole=null) {
    return heldIds().map(id=>place(id,position,forward,hole)).filter(Boolean);
  }

  function closeBox() { boxOpen=false;items.box.userData.setOpen(false); }
  function openBox() {
    if(locations.box==='hand'||aimed!=='box'||(!canUse()&&!canUse('rod')))return false;
    boxOpen=true;items.box.userData.setOpen(true);return true;
  }
  function boxNearby(position) {
    if(locations.box==='hand')return false;
    items.box.getWorldPosition(point);
    return Math.hypot(point.x-position.x,point.z-position.z)<2.95;
  }
  function aim(camera,position,phase) {
    const available=['idle','seated'].includes(phase);
    aimed=null;aimDistance=Infinity;let next=null;
    if(available){
      ray.setFromCamera({x:0,y:0},camera);ray.far=3.35;
      const nearSled=phase==='idle'&&canAccess(position);
      const candidates=EQUIPMENT.filter(({id})=>(locations[id]==='ground'&&(phase==='idle'||id==='box'||id==='rod'))||(nearSled&&locations[id]==='sled'))
        .map(({id})=>id==='chair'&&locations[id]==='ground'?openChair:items[id]);
      const hits=ray.intersectObjects(candidates,true);
      for(const hit of hits){
        let o=hit.object,visible=true;while(o&&!candidates.includes(o)){visible=visible&&o.visible;o=o.parent;}
        if(!visible||!o||!o.visible)continue;
        o.getWorldPosition(point);
        if(Math.hypot(point.x-position.x,point.z-position.z)>3)continue;
        next=o;aimed=o===openChair?'chair':EQUIPMENT.find(({id})=>items[id]===o)?.id;aimDistance=hit.distance;break;
      }
    }
    if(next!==highlighted){setHighlight(highlighted,false);highlighted=next;setHighlight(next,true);}
    return aimed;
  }
  function updateVisuals(dt,camera,phase,seated=false) {
    const held=heldIds(),multiple=held.length>1;
    for(const id of held){
      const item=items[id];
      if(item.parent!==camera)camera.add(item);
      const active=phase==='drilling'||phase==='holding'||(id==='rod'&&phase!=='idle');
      item.visible=!active;
      // Bundle the long tools to the right, with the chair and box to the left.
      // Keep the middle of the view usable, including narrow phone screens.
      const offsets=multiple?{box:[-.26,-.43,-.78],chair:[-.35,-.28,-.85],drill:[.28,-.38,-.79],rod:[.40,-.46,-.91]}:
        {box:[.24,-.39,-.71],chair:[.25,-.35,-.72],drill:[.22,-.38,-.69],rod:[.22,-.35,-.68]};
      const [x,y,z]=offsets[id],width=THREE.MathUtils.clamp(camera.aspect??1,.5,1.0);
      item.position.set(x*width,y,z);
      item.rotation.set(id==='drill'?.30:id==='chair'&&multiple?.95:0,id==='drill'?-.78:id==='rod'?-1.15:0,id==='chair'?.16:0);
    }
    openChair.visible=locations.chair==='ground'&&(!seated||phase==='drilling');
    const open=items.box.userData.tick(dt);
    return boxOpen&&open;
  }
  function nearChair(position) {
    return locations.chair==='ground'&&Math.hypot(position.x-openChair.position.x,position.z-openChair.position.z)<1.25;
  }
  function storeFish(item) {
    // Keep an actual caught specimen in the sled, with bounded render cost.
    const model=item.model; model.removeFromParent();catchModels.add(model);
    const size=item.bounds.getSize(new THREE.Vector3());
    const renderScale=Math.min(1,.86/Math.max(.01,size.x,size.z),.33/Math.max(.01,size.y));
    model.scale.multiplyScalar(renderScale);
    model.rotation.set(0,Math.PI/2+(fishCount%3-1)*.18,0);
    const row=fishCount%3, layer=Math.min(3,Math.floor(fishCount/3));
    model.position.set((row-1)*.24,.23+layer*.045,-.02+(fishCount%2)*.13);
    // Lay the fish on its flank, not standing on its belly.
    model.rotateX(Math.PI/2);
    model.userData.saleId=item.saleId??null;
    fishCount++;
    while(catchModels.children.length>12)catchModels.remove(catchModels.children[0]);
  }

  function tagFish(saleId) {
    const model=catchModels.children.at(-1);
    if(model)model.userData.saleId=saleId;
  }
  function syncFish(unsold,createModel) {
    const latest=unsold.slice(-12),ids=new Set(latest.map(f=>f.saleId));
    for(const model of [...catchModels.children])if(!ids.has(model.userData.saleId))catchModels.remove(model);
    for(const fish of latest){
      if(catchModels.children.some(model=>model.userData.saleId===fish.saleId))continue;
      const model=createModel(fish);
      const bounds=new THREE.Box3().setFromObject(model,true);
      // Restore saved fish at the registered length (discard only presentation overflow).
      const size=bounds.getSize(new THREE.Vector3()),scale=(fish.lengthCm||35)/100/Math.max(.001,size.x,size.z);
      model.scale.multiplyScalar(scale);model.updateMatrixWorld(true);
      storeFish({model,bounds:new THREE.Box3().setFromObject(model,true),saleId:fish.saleId});
    }
    // Arrange remaining fish again after each sale. Keep a low, visible stack.
    for(let i=0;i<catchModels.children.length;i++){
      const model=catchModels.children[i];
      model.position.set((i%3-1)*.24,.23+Math.floor(i/3)*.045,-.02+(i%2)*.13);
    }
    fishCount=unsold.length;
  }

  function step(dt, ropeLength, passenger) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const forwardSpeed = velocity.x * sin + velocity.y * cos;
    const lateralSpeed = velocity.x * cos - velocity.y * sin;
    const along = forwardSpeed * Math.exp(-0.58 * dt);
    const sideways = lateralSpeed * Math.exp(-1.75 * dt);
    velocity.set(sin * along + cos * sideways, cos * along - sin * sideways);
    const speed = velocity.length();
    if (speed > 0) velocity.multiplyScalar(Math.max(0, speed - dt * 0.92) / speed);
    angularSpeed *= Math.exp(-2.25 * dt);

    if (ropeLength > 0) {
      const offsetX = sin * TOW_EYE;
      const offsetZ = cos * TOW_EYE;
      const dx = anchor.x - sx - offsetX;
      const dz = anchor.z - sz - offsetZ;
      const d = Math.hypot(dx, dz);
      if (d > ropeLength - 0.035) {
        const nx = dx / d;
        const nz = dz / d;
        const lever = offsetZ * nx - offsetX * nz;
        const radialSpeed = (anchorSpeed.x - velocity.x) * nx + (anchorSpeed.z - velocity.y) * nz - lever * angularSpeed;
        const inverseInertia = passenger ? 0.76 : 1.2;
        const load = passenger ? 0.83 : 1;
        const force = Math.min(135, Math.max(0, (d - ropeLength) * 116 + radialSpeed * 13));
        const impulse = force * dt * load / (1 + lever * lever * inverseInertia);
        velocity.x += nx * impulse;
        velocity.y += nz * impulse;
        angularSpeed += lever * impulse * inverseInertia;
      }
    }

    // Sweep each axis separately so the hull can slide alongside a fence.
    const dx = velocity.x * dt;
    const dz = velocity.y * dt;
    const xTravel = world.advanceFootprint(sx, sz, sx + dx, sz, SLED_HALF_WIDTH, SLED_HALF_DEPTH, yaw);
    sx += dx * xTravel;
    if (xTravel < 1) velocity.x = 0;
    const zTravel = world.advanceFootprint(sx, sz, sx, sz + dz, SLED_HALF_WIDTH, SLED_HALF_DEPTH, yaw);
    sz += dz * zTravel;
    if (zTravel < 1) velocity.y = 0;
    const turn = angularSpeed * dt;
    const turnTravel = world.advanceFootprint(sx, sz, sx, sz, SLED_HALF_WIDTH, SLED_HALF_DEPTH, yaw, turn);
    yaw += turn * turnTravel;
    if (turnTravel < 1) angularSpeed = 0;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const tilt = THREE.MathUtils.clamp(angularSpeed * along * 0.033 - sideways * 0.026, -0.19, 0.19);
    lean = THREE.MathUtils.damp(lean, tilt, 6, dt);
  }

  function keepClear(position, radius, dt) {
    const dx = sx - position.x;
    const dz = sz - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.015 || distance >= radius) return;
    const nx = dx / distance;
    const nz = dz / distance;
    const inward = Math.min(0, velocity.x * nx + velocity.y * nz);
    velocity.x -= inward * nx;
    velocity.y -= inward * nz;
    const correction = (radius - distance) * (1 - Math.exp(-15 * dt));
    const x = sx + nx * correction;
    const z = sz + nz * correction;
    const travel = world.advanceFootprint(sx, sz, x, z, SLED_HALF_WIDTH, SLED_HALF_DEPTH, yaw);
    sx += (x - sx) * travel;
    sz += (z - sz) * travel;
  }

  reset();
  return {
    setDrill:items.drill.userData.paint,
    reset,
    canAccess,
    toggle,
    toggleVehicle,
    detachVehicle() { if (tow === 'vehicle') setTow('none'); },
    interact, pickup, place, takeAll, returnAll, placeAll, carries, canUse, aim, clearAim, updateVisuals, nearChair, openBox, closeBox, boxNearby, storeFish, tagFish, syncFish,
    chairPosition:()=>openChair.position,
    get held(){return heldIds();},
    get hasHeld(){return hasHeld();},
    get aimed(){return aimed;},
    get aimDistance(){return aimDistance;},
    get boxOpen(){return boxOpen;},
    get state() {
      return { ...sledPose(root), speed: velocity.length(), tow, attached: tow !== 'none', inventory: {...Object.fromEntries(EQUIPMENT.map(({id})=>[id,locations[id]!=='sled'])),bucket:locations.box!=='sled'}, locations:{...locations}, held:heldIds(), fishCount };
    },
    getSeatPosition(out = new THREE.Vector3()) { return seatPosition(root, out); },
    update(dt, position, forward, hitch = null, passenger = false) {
      const time = THREE.MathUtils.clamp(dt, 0, 0.075);
      let ropeLength = 0;
      if (tow === 'hand') {
        ropeBack.set(position.x + forward.z * 0.17, position.y + 0.77, position.z - forward.x * 0.17);
        ropeLength = HAND_ROPE;
      } else if (tow === 'vehicle' && hitch) {
        ropeBack.copy(hitch);
        ropeLength = VEHICLE_ROPE;
      }
      let snagged = false;
      if (ropeLength && !world.canStretchRope(sx + Math.sin(yaw) * TOW_EYE, sz + Math.cos(yaw) * TOW_EYE, ropeBack.x, ropeBack.z)) {
        setTow('none');
        ropeLength = 0;
        snagged = true;
      }
      if (!ropeLength && velocity.lengthSq() < 0.0001 && Math.abs(angularSpeed) < 0.001 && Math.abs(lean) < 0.001) {
        if (rope.mesh.visible) rope.mesh.visible = false;
        return snagged;
      }
      if (!anchorReady) lastAnchor.copy(ropeBack);
      anchorSpeed.subVectors(ropeBack, lastAnchor).divideScalar(Math.max(0.001, time)).clampLength(0, 32);
      const steps = Math.max(1, Math.ceil(time * 120));
      for (let i = 1; i <= steps; i++) {
        anchor.copy(lastAnchor).lerp(ropeBack, i / steps);
        step(time / steps, ropeLength, passenger);
      }
      if (ropeLength) keepClear(position, tow === 'vehicle' ? 2.0 : 1.12, time);
      lastAnchor.copy(ropeBack);
      anchorReady = ropeLength > 0;
      ground(passenger);
      if (ropeLength) {
        towEye(root, ropeFront);
        if (world.canStretchRope(ropeFront.x, ropeFront.z, ropeBack.x, ropeBack.z)) {
          rope.draw(ropeFront, ropeBack, height, ropeLength);
          rope.mesh.visible = true;
        } else {
          setTow('none');
          snagged = true;
        }
      } else rope.mesh.visible = false;
      return snagged;
    },
  };
}

function sledPose(root) {
  return { x: root.position.x, y: root.position.y, z: root.position.z, yaw: root.rotation.y, pitch: root.rotation.x, roll: root.rotation.z };
}

function seatPosition(root, out) {
  return out.set(0, 0.245, -0.62).applyMatrix4(root.matrixWorld);
}

function towEye(root, out) {
  return out.set(0, 0.35, TOW_EYE).applyMatrix4(root.matrixWorld);
}

export function createRemoteSled(scene, world) {
  const { root, items, coil } = createRig(scene);
  const rope = createRope(scene);
  const ropeFront = new THREE.Vector3();
  root.visible = rope.mesh.visible = false;
  return {
    setDrill:items.drill.userData.paint,
    get state() { return root.visible ? sledPose(root) : null; },
    getSeatPosition(out = new THREE.Vector3()) { return seatPosition(root, out); },
    update(dt, pose, hitch = null, interpolated = false) {
      if (!pose) {
        root.visible = rope.mesh.visible = false;
        return;
      }
      const t = interpolated || !root.visible || Math.hypot(pose.x - root.position.x, pose.z - root.position.z) > 16
        ? 1 : 1 - Math.exp(-11 * dt);
      const yaw = pose.yaw - root.rotation.y;
      root.position.set(
        THREE.MathUtils.lerp(root.position.x, pose.x, t),
        THREE.MathUtils.lerp(root.position.y, pose.y ?? world.surfaceHeight(pose.x, pose.z), t),
        THREE.MathUtils.lerp(root.position.z, pose.z, t),
      );
      root.rotation.set(
        THREE.MathUtils.lerp(root.rotation.x, pose.pitch ?? 0, t),
        root.rotation.y + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * t,
        THREE.MathUtils.lerp(root.rotation.z, pose.roll ?? 0, t),
      );
      root.visible = true;
      root.updateMatrixWorld();
      const mode = pose.tow ?? 'none';
      coil.visible = mode === 'none';
      for (const { id } of EQUIPMENT) items[id].visible = pose.inventory ? !(id==='box'?(pose.inventory.box??pose.inventory.bucket):pose.inventory[id]) : false;
      towEye(root, ropeFront);
      rope.mesh.visible = mode !== 'none' && !!hitch && world.canStretchRope(ropeFront.x, ropeFront.z, hitch.x, hitch.z);
      if (rope.mesh.visible) rope.draw(ropeFront, hitch, world.surfaceHeight, mode === 'vehicle' ? VEHICLE_ROPE : HAND_ROPE);
    },
    dispose() {
      scene.remove(root, rope.mesh);
      rope.mesh.geometry.dispose();
      const shared = new Set([PAINT, STEEL, IRON, CORD, PLASTIC, RIM, LINER, SEAT]);
      root.traverse(object => {
        if(object.userData.boxShared)return;
        object.geometry?.dispose();
        for (const surface of Array.isArray(object.material) ? object.material : [object.material]) {
          if (surface && !shared.has(surface)) surface.dispose();
        }
      });
    },
  };
}
