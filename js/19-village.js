import { addFestival } from './32-festival.js?v=graphics1';
import { marketLights } from './30-lighting.js?v=camp2';
import * as THREE from 'three';
import { createMarketVan, createTrader } from './22-market-scene.js?v=hill1';

// Centers, dimensions and road bends were traced from the wide satellite
// reference. The origin is the same point on the bay used by 18-shoreline.js.
const worldPoint = (u, v) => [(u - 590.64) * (3 / 1.38), (v - 223.2) * (3 / 1.40)];

// Photo X, photo Y, roof width, roof length, angle in degrees, building use.
const buildings = [
  // Houses and yards at the north end of the village.
  [251, 257, 5, 7, 12], [264, 252, 5, 5, -18, 'shed'],
  [271, 269, 6, 10, 10], [271, 258, 4, 5, 14, 'shed'],
  [287, 251, 6, 7, 10], [293, 269, 5, 7, 17],
  [304, 254, 4, 5, 10, 'shed'], [315, 260, 6, 6, 13],
  [322, 272, 6, 7, 21], [332, 252, 7, 7, 17], [340, 258, 7, 6, 17],
  [338, 278, 7, 8, 17], [350, 263, 4, 5, 5, 'shed'],
  [355, 279, 6, 9, -10], [368, 260, 6, 5, 12, 'shed'],
  [372, 272, 5, 5, 13], [395, 264, 5, 5, 8, 'shed'],
  // The central street and its side lanes.
  [250, 309, 5, 7, 20], [245, 322, 7, 7, 13], [241, 340, 5, 6, 15],
  [265, 305, 5, 9, 12], [267, 329, 7, 6, 15], [261, 337, 5, 5, 15, 'shed'],
  [292, 297, 6, 7, 12], [298, 309, 7, 7, 19],
  [311, 303, 6, 5, 11], [326, 299, 7, 7, 13], [333, 318, 6, 5, 15, 'shed'],
  [315, 326, 6, 6, 19], [306, 332, 5, 5, 17], [325, 329, 7, 5, 12, 'shed'],
  [347, 291, 5, 6, 10], [356, 313, 7, 9, 12],
  [373, 294, 7, 15, 10, 'hall'], [408, 278, 8, 24, 7, 'hall'],
  [413, 323, 6, 21, 7, 'hall'], [434, 270, 6, 6, 10, 'shed'],
  [236, 358, 6, 9, 17], [252, 366, 6, 6, 15],
  [287, 350, 12, 8, 16, 'boiler'], [308, 369, 5, 6, 17, 'shed'],
  // Long roofs by the southern road, and the houses below them.
  [214, 404, 5, 8, 20], [222, 390, 5, 6, 15, 'shed'],
  [232, 382, 6, 9, 20], [238, 407, 5, 6, 20], [246, 400, 6, 6, 18],
  [255, 403, 5, 9, 20, 'shed'], [253, 390, 5, 12, 20, 'hall'],
  [266, 385, 6, 13, 20, 'hall'], [279, 381, 6, 13, 20, 'hall'],
  [294, 376, 6, 12, 20, 'hall'], [268, 400, 5, 5, 17, 'shed'],
  [280, 395, 5, 5, 15, 'shed'], [294, 409, 6, 7, 16],
  [211, 418, 5, 5, 19, 'shed'], [198, 426, 5, 8, 16],
  [187, 414, 6, 7, 13], [173, 424, 7, 8, 18],
  // Sheds on the headland and along the approach to the shore.
  [487, 189, 8, 13, 2, 'hall'], [501, 204, 5, 6, -9, 'cabin'],
  [514, 188, 6, 7, -15, 'cabin'], [527, 191, 5, 5, 8, 'cabin'],
  [552, 199, 5, 5, 18, 'cabin'],
  [472, 355, 5, 14, 12, 'hall'], [475, 384, 5, 10, 12, 'shed'],
];

// Width in metres, followed by points on the photo.
const routes = [
  // Cleared exit from the trading square through the former cabin to the ice.
  [4.9, [[538,222],[541,216],[548,214.5],[552,215],[556,216],[562,219],[566,221],[570,222]]],
  [4.8, [[511, 200], [511, 210], [513, 218], [517, 222], [518, 226]]],
  [6.2, [[157, 474], [213, 455], [260, 436], [300, 423], [333, 410], [368, 401], [396, 393], [416, 405], [455, 444], [478, 477]]],
  [5.3, [[464, 451], [478, 428], [490, 391], [486, 366], [483, 340], [484, 307], [474, 281], [468, 250], [464, 225], [470, 212], [488, 200], [511, 200], [532, 200], [552, 213]]],
  [4.5, [[309, 419], [305, 399], [301, 379], [297, 360], [294, 339], [290, 318], [286, 297], [282, 278], [277, 253]]],
  [3.8, [[290, 318], [307, 318], [323, 314], [341, 309], [358, 302], [365, 294], [365, 280], [360, 270], [349, 271], [339, 269], [327, 281], [321, 283], [302, 282], [282, 278], [258, 280]]],
  [4.1, [[290, 318], [270, 318], [254, 327], [229, 335], [226, 355], [238, 374], [266, 366], [287, 362], [297, 360]]],
  [4.2, [[396, 393], [378, 387], [372, 373], [377, 354], [383, 333], [382, 313], [383, 291], [381, 275], [379, 253]]],
  [3.7, [[297, 360], [322, 353], [350, 347], [380, 345]]],
  [3.6, [[198, 460], [199, 441], [217, 426], [237, 417], [259, 411], [279, 404], [305, 399]]],
];

const fenceSpans = [
  [[254, 290], [266, 288]], [[269, 287], [274, 286]],
  [[308, 294], [324, 291]], [[328, 290], [337, 289]],
  [[234, 348], [241, 346]], [[245, 345], [250, 344]],
  [[317, 338], [335, 334]], [[342, 339], [358, 335]],
  [[215, 408], [225, 404]], [[221, 398], [232, 394]],
];

const palette = [
  [0x6e5c4d, 0x455b64, 0xd9d4bc], [0x675d55, 0x6b514b, 0xdfe5dc],
  [0x586d69, 0x495353, 0xcadacd], [0x78848b, 0x5c4949, 0xe7dfc7],
  [0x806650, 0x4e5c67, 0xdedac8], [0x676b50, 0x535a60, 0xe3e7e1],
];
const snow = 0xe5eff6;
const cellSize = 32;

function createCollisionGrid() {
  const cells = new Map();
  const solids = [];
  const cell = (x) => Math.floor(x / cellSize);
  const key = (x, z) => x + ',' + z;

  function add(x, z, halfWidth, halfDepth, yaw) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const rx = Math.abs(c) * halfWidth + Math.abs(s) * halfDepth;
    const rz = Math.abs(s) * halfWidth + Math.abs(c) * halfDepth;
    const solid = { x, z, halfWidth, halfDepth, c, s, rx, rz };
    solids.push(solid);
    for (let iz = cell(z - rz); iz <= cell(z + rz); iz++) {
      for (let ix = cell(x - rx); ix <= cell(x + rx); ix++) {
        const address = key(ix, iz);
        if (!cells.has(address)) cells.set(address, []);
        cells.get(address).push(solid);
      }
    }
  }

  function blocks(x, z, halfWidth, halfDepth = 0, yaw = 0) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const circle = halfDepth === 0;
    const reachX = circle ? halfWidth : Math.abs(c) * halfWidth + Math.abs(s) * halfDepth;
    const reachZ = circle ? halfWidth : Math.abs(s) * halfWidth + Math.abs(c) * halfDepth;
    for (let iz = cell(z - reachZ); iz <= cell(z + reachZ); iz++) {
      for (let ix = cell(x - reachX); ix <= cell(x + reachX); ix++) {
        const candidates = cells.get(key(ix, iz));
        if (!candidates) continue;
        for (const solid of candidates) {
          const dx = x - solid.x;
          const dz = z - solid.z;
          const localX = Math.abs(solid.c * dx - solid.s * dz);
          const localZ = Math.abs(solid.s * dx + solid.c * dz);
          const w = solid.halfWidth;
          const d = solid.halfDepth;
          if (circle) {
            const gapX = Math.max(0, localX - w);
            const gapZ = Math.max(0, localZ - d);
            if (gapX * gapX + gapZ * gapZ < halfWidth * halfWidth) return true;
            continue;
          }
          // Test the axes of both boxes so angled approaches can clear corners.
          const parallel = Math.abs(c * solid.c + s * solid.s);
          const across = Math.abs(s * solid.c - c * solid.s);
          if (localX >= w + halfWidth * parallel + halfDepth * across ||
              localZ >= d + halfWidth * across + halfDepth * parallel ||
              Math.abs(c * dx - s * dz) >= halfWidth + w * parallel + d * across ||
              Math.abs(s * dx + c * dz) >= halfDepth + w * across + d * parallel) continue;
          return true;
        }
      }
    }
    return false;
  }

  function crosses(x, z, endX, endZ) {
    const pad = .07;
    for (const solid of solids) {
      if (Math.max(x, endX) < solid.x - solid.rx - pad || Math.min(x, endX) > solid.x + solid.rx + pad ||
          Math.max(z, endZ) < solid.z - solid.rz - pad || Math.min(z, endZ) > solid.z + solid.rz + pad) continue;
      const dx = x - solid.x;
      const dz = z - solid.z;
      const across = endX - x;
      const along = endZ - z;
      const axes = [
        [solid.c * dx - solid.s * dz, solid.c * across - solid.s * along, solid.halfWidth + pad],
        [solid.s * dx + solid.c * dz, solid.s * across + solid.c * along, solid.halfDepth + pad],
      ];
      let near = 0;
      let far = 1;
      for (const [start, delta, extent] of axes) {
        if (Math.abs(delta) < 1e-6) {
          if (Math.abs(start) > extent) { near = Infinity; break; }
        } else {
          const entry = (-extent - start) / delta;
          const exit = (extent - start) / delta;
          near = Math.max(near, Math.min(entry, exit));
          far = Math.min(far, Math.max(entry, exit));
        }
      }
      if (near <= far) return true;
    }
    return false;
  }

  return { add, blocks, crosses };
}

function roadCurves() {
  return routes.map(([width, points]) => ({
    width:width*2,
    curve: new THREE.CatmullRomCurve3(points.map(([u, v]) => {
      const [x, z] = worldPoint(u, v);
      return new THREE.Vector3(x, 0, z);
    })),
  }));
}

// A spatially indexed mask for the snow relief. It keeps existing roads,
 // foundations, market/helipad and the starter equipment area free of deep drifts.
export function createTerrainClearance() {
  const size=24, buildingsGrid=new Map(),roadsGrid=new Map();
  const key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
  function register(grid,minX,minZ,maxX,maxZ,fn) {
    for(let i=Math.floor(minX/size);i<=Math.floor(maxX/size);i++){
      for(let j=Math.floor(minZ/size);j<=Math.floor(maxZ/size);j++){
        const k=i+','+j;
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(fn);
      }
    }
  }
  function rectangle(x,z,w,d,yaw,pad=2,fade=8) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const reachX=Math.abs(c)*w+Math.abs(s)*d+pad+fade;
    const reachZ=Math.abs(s)*w+Math.abs(c)*d+pad+fade;
    register(buildingsGrid,x-reachX,z-reachZ,x+reachX,z+reachZ,(px,pz)=>{
      const dx=px-x,dz=pz-z;
      const ex=Math.max(0,Math.abs(c*dx-s*dz)-w),ez=Math.max(0,Math.abs(s*dx+c*dz)-d);
      return THREE.MathUtils.smoothstep(Math.hypot(ex,ez),pad,pad+fade);
    });
  }
  for(const [u,v,w,d,angle,type] of buildings){
    const [x,z]=worldPoint(u,v),scale=type==='cabin'?1.03:2.04;
    rectangle(x,z,w*scale/2,d*scale/2,THREE.MathUtils.degToRad(angle),2,7);
  }
  for(const {width,curve} of roadCurves()){
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/2));
    const radius=width/2,reach=radius+12;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const inv=1/Math.max(.0001,dx*dx+dz*dz);
      register(roadsGrid,Math.min(a.x,b.x)-reach,Math.min(a.z,b.z)-reach,
        Math.max(a.x,b.x)+reach,Math.max(a.z,b.z)+reach,(x,z)=>{
        const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)*inv,0,1);
        return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)-radius;
      });
    }
  }
  const [minX,minZ]=worldPoint(517,222),[maxX,maxZ]=worldPoint(539,236);
  const parkingGap=(x,z)=>Math.max(minX-x,x-maxX,minZ-z,z-maxZ);
  rectangle((minX+maxX)/2,(minZ+maxZ)/2,(maxX-minX)/2,(maxZ-minZ)/2,0,3.2,7);
  const [sx,sz]=worldPoint(544,225);
  rectangle(sx+1,sz-2,5.3,4.2,0,1.9,6);
  function roadGap(x,z) {
    let gap=Infinity;
    for(const distance of roadsGrid.get(key(x,z))||[])gap=Math.min(gap,distance(x,z));
    return gap;
  }
  function protectedArea(x,z) {
    let amount=1;
    for(const weight of buildingsGrid.get(key(x,z))||[]){amount=Math.min(amount,weight(x,z));if(amount===0)break;}
    return amount;
  }
  const clearance=(x,z)=>Math.min(protectedArea(x,z),THREE.MathUtils.smoothstep(roadGap(x,z),1.0,7.5));
  clearance.isCleared=(x,z)=>roadGap(x,z)<=0||parkingGap(x,z)<=0;
  clearance.roadGap=roadGap;
  clearance.bankWeight=(x,z)=>{
    const g=roadGap(x,z);
    if(g<=.3||g>=4.8||parkingGap(x,z)<2)return 0;
    return protectedArea(x,z)*THREE.MathUtils.smoothstep(g,.3,1.5)*(1-THREE.MathUtils.smoothstep(g,2.1,4.8));
  };
  return clearance;
}

function addRoads(scene, height, roads) {
  const positions = [];
  const colors = [];
  const indices = [];
  const verge = [];
  const bands = [-1, -.68, -.47, -.29, 0, .29, .47, .68, 1];
  const tones = [0xd8e2e8, 0xc6d1d9, 0xa9b5bf, 0xc4cfd8, 0xd2dce4, 0xc5d0d9, 0xabb7c1, 0xc6d1d9, 0xd8e2e8].map(hex => new THREE.Color(hex));
  roads.forEach(({ width, curve }, road) => {
    const count = Math.ceil(curve.getLength() / 2);
    const half = width / 2;
    for (let i = 0; i <= count; i++) {
      const point = curve.getPointAt(i / count);
      const tangent = curve.getTangentAt(i / count);
      const base = positions.length / 3;
      verge.push({ x: point.x, z: point.z, width: half });
      const brightness = .96 + .05 * Math.sin(point.x * .29 + point.z * .17);
      for (const [j, band] of bands.entries()) {
        const x = point.x + tangent.z * half * band;
        const z = point.z - tangent.x * half * band;
        positions.push(x, height(x, z) + .034 + road * .005, z);
        const color = tones[j];
        colors.push(color.r * brightness, color.g * brightness, color.b * brightness);
        if (i < count && j + 1 < bands.length) {
          const k = base + j;
          indices.push(k, k + bands.length, k + 1, k + 1, k + bands.length, k + bands.length + 1);
        }
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .97, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  mesh.name = 'Дороги Мумарихи';
  mesh.receiveShadow = true;
  scene.add(mesh);
  return verge;
}

function addParkingSurface(scene, height) {
  const positions = [], colors = [], indices = [];
  const columns = 44, rows = 28;
  const color = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const v = 222 + 14 * row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = 517 + 22 * col / columns;
      const [x, z] = worldPoint(u, v);
      const edge = Math.min(col, columns-col, row, rows-row);
      const packed = Math.min(1, edge / 3);
      const variation = Math.sin(x * .33 + z * .21) * .025;
      color.setHex(0xd4dfe5).lerp(new THREE.Color(0xaebbc2), packed * .60);
      positions.push(x, height(x, z) + .055, z);
      colors.push(color.r + variation, color.g + variation, color.b + variation);
      if (row < rows && col < columns) {
        const a = row * (columns + 1) + col;
        indices.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .98, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  mesh.name = 'Расчищенная парковка';
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addBuildings(scene, height, collisions) {
  const village = new THREE.Group();
  village.name = 'Деревня Мумариха';
  scene.add(village);
  const groups = new Map();
  const brick = new THREE.MeshStandardMaterial({ roughness: .86 });
  const glazing = new THREE.MeshStandardMaterial({ roughness: .38, metalness: .08 });
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  const gable = new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]);
  const gableGeometry = new THREE.ExtrudeGeometry(gable, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const part = new THREE.Object3D();
  const color = new THREE.Color();

  function plot(x, z, yaw) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const tile = Math.floor(x / 100) + ',' + Math.floor(z / 100);
    function piece(geometry, material, color, lx, y, lz, w, h, d, pitch = 0) {
      const key = tile + ':' + geometry.id + ':' + material.id;
      if (!groups.has(key)) groups.set(key, { geometry, material, pieces: [] });
      part.position.set(x + lx * c + lz * s, y, z - lx * s + lz * c);
      part.rotation.set(0, yaw, pitch, 'YXZ');
      part.scale.set(w, h, d);
      part.updateMatrix();
      groups.get(key).pieces.push({ matrix: part.matrix.clone(), color });
    }
    return {
      box(color, lx, y, lz, w, h, d, pitch) {
        piece(boxGeometry, brick, color, lx, y, lz, w, h, d, pitch);
      },
      glass(color, lx, y, lz, w, h, d) {
        piece(boxGeometry, glazing, color, lx, y, lz, w, h, d);
      },
      gable(color, y, w, h, d) {
        piece(gableGeometry, brick, color, 0, y, 0, w, h, d);
      },
      ground(lx, lz) { return height(x + lx * c + lz * s, z - lx * s + lz * c); },
      solid(lx, lz, w, d) { collisions.add(x + lx * c + lz * s, z - lx * s + lz * c, w / 2, d / 2, yaw); },
    };
  }

  for (const [i, [u, v, photoWidth, photoDepth, angle, type = 'house']] of buildings.entries()) {
    const [x, z] = worldPoint(u, v);
    const footprintScale = type === 'cabin' ? 1.03 : 2.04;
    const w = photoWidth * footprintScale;
    const d = photoDepth * footprintScale;
    const p = plot(x, z, THREE.MathUtils.degToRad(angle));
    const heights = [p.ground(0, 0)];
    for (const lx of [-w / 2, w / 2]) {
      for (const lz of [-d / 2, d / 2]) heights.push(p.ground(lx, lz));
    }
    const foundation = Math.min(...heights) - .26;
    const floor = Math.max(...heights) + .20;
    const h = type === 'house' ? 2.9 + (i % 3) * .32 : type === 'shed' || type === 'cabin' ? 2.6 : 4.4;
    const eaves = floor + h;
    const rise = Math.min(3.35, w * (type === 'house' ? .30 : .17));
    const [wood, paletteRoof, trim] = palette[i % palette.length];
    const roof = type === 'cabin' ? (i % 5 === 0 ? 0x80514a : 0x426f8a) : paletteRoof;
    const facade = type === 'boiler' ? 0x886a5c : type === 'hall' ? 0x7c8586 : wood;
    p.solid(0, 0, w + .13, d + .13);
    p.box(0x7a8389, 0, (foundation + floor) / 2, 0, w + .12, floor - foundation, d + .12);
    p.box(facade, 0, floor + h / 2, 0, w, h, d);
    p.gable(facade, eaves, w, rise, d);
    p.box(trim, 0, floor + .19, 0, w + .08, .12, d + .08);
    p.box(type === 'house' ? trim : facade, 0, eaves - .15, 0, w + .09, .19, d + .09);
    const run = w / 2 + .38;
    const roofFall = rise * run / (w / 2);
    const roofAngle = Math.atan2(roofFall, run);
    const slope = Math.hypot(run, roofFall);
    for (const side of [-1, 1]) {
      if (type === 'cabin') {
        for (let seam = .38; seam < d + .3; seam += .52) {
          p.box(roof, side*run/2, eaves+rise-roofFall/2+.113, seam-(d+.6)/2, slope, .027, .033, -side*roofAngle);
        }
      }
      p.box(roof, side * run / 2, eaves + rise - roofFall / 2, 0, slope, .22, d + .70, -side * roofAngle);
      p.box(snow, side * run / 2, eaves + rise - roofFall / 2 + .18, 0, slope * (type === 'cabin' ? (side === 1 ? .81 : .57) : .98), .15, d + .62, -side * roofAngle);
    }
    if (type === 'cabin') {
      const boards = [0x84715e, 0x897660, 0x806e5b, 0x907b65];
      for (let row = 0; row < 13; row++) {
        p.box(boards[(i+row*3)%4], 0, floor+(row+.5)*.2, 0, w+.045, .184, d+.045);
      }
      for (const side of [-1,1]) for (const end of [-1,1]) {
        p.box(trim, side*(w/2-.045), floor+h/2, end*(d/2-.045), .17, h, .17);
      }
    }
    const doorWidth = type === 'house' || type === 'cabin' ? 1.1 : type === 'shed' ? 1.8 : 3.1;
    const doorHeight = type === 'house' || type === 'cabin' ? 2.08 : type === 'shed' ? 2.12 : 2.86;
    p.box(trim, 0, floor + doorHeight / 2, d / 2 + .035, doorWidth + .17, doorHeight + .15, .10);
    p.box(roof, 0, floor + doorHeight / 2, d / 2 + .097, doorWidth, doorHeight, .045);
    if (type !== 'shed') {
      const windowWidth = type === 'cabin' ? .94 : type === 'house' ? 1.15 : 1.65;
      const pane = i % 5 === 0 ? 0xa28666 : 0x435965;
      for (const side of [-1, 1]) {
        const lx = side * w * .28;
        for (const end of [-1, 1]) {
          const zFrame = end * (d / 2 + .045);
          p.box(trim, lx, floor + 1.68, zFrame, windowWidth + .19, 1.26, .10);
          p.glass(pane, lx, floor + 1.68, zFrame + end * .057, windowWidth, 1.04, .04);
          p.box(trim, lx, floor + 1.68, zFrame + end * .088, .065, 1.08, .04);
          p.box(trim, lx, floor + 1.16, zFrame + end * .07, windowWidth + .22, .09, .16);
        }
        const windowCount = type === 'cabin' ? 2 : 3;
        for (let row = 1; row <= windowCount; row++) {
          const lz = d * (row / (windowCount + 1) - .50);
          p.box(trim, side * (w / 2 + .045), floor + 1.68, lz, .10, 1.26, windowWidth + .15);
          p.glass(pane, side * (w / 2 + .102), floor + 1.68, lz, .045, 1.04, windowWidth);
        }
      }
    }
    if (type === 'boiler' || type === 'house') {
      const chimneyHeight = type === 'boiler' ? 8.2 : 1.45;
      const chimneyWidth = type === 'boiler' ? 1.35 : .52;
      const lz = -d * .23;
      p.box(0x76554d, -.28, eaves + rise + chimneyHeight / 2 - .24, lz, chimneyWidth, chimneyHeight, chimneyWidth);
      p.box(0xb1b6b7, -.28, eaves + rise + chimneyHeight - .24, lz, chimneyWidth + .18, .13, chimneyWidth + .18);
    }
  }

  for (const [a, b] of fenceSpans) {
    const [ax, az] = worldPoint(...a);
    const [bx, bz] = worldPoint(...b);
    const length = Math.hypot(bx - ax, bz - az);
    const p = plot((ax + bx) / 2, (az + bz) / 2, Math.atan2(bx - ax, bz - az));
    const count = Math.ceil(length / .64);
    const plankWidth = length / count + .04;
    p.solid(0, 0, .24, length + plankWidth);
    for (let i = 0; i <= count; i++) {
      const z = length * (i / count - .5);
      const y = p.ground(0, z);
      const post = i % 4 === 0 || i === count;
      p.box(i % 2 ? 0x6e6458 : 0x736d62, 0, y + .52, z, post ? .24 : .15, 1.17, plankWidth);
      p.box(snow, 0, y + 1.12, z, .21, .06, plankWidth);
    }
  }

  for (const { geometry, material, pieces } of groups.values()) {
    const batch = new THREE.InstancedMesh(geometry, material, pieces.length);
    for (const [i, piece] of pieces.entries()) {
      batch.setMatrixAt(i, piece.matrix);
      batch.setColorAt(i, color.setHex(piece.color));
    }
    batch.castShadow = true;
    batch.receiveShadow = true;
    village.add(batch);
  }
}

// Sample the rendered parking triangles once at spawn, including the packed snow layer.
function parkVan(van, surface, x, z, yaw, ground) {
  const wheels = van.children.filter(child => child.name === 'wheel');
  const ray = new THREE.Raycaster();
  const along = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const across = new THREE.Vector3(along.z, 0, -along.x);
  const contacts = wheels.map(({position:p}) => {
    ray.ray.origin.set(x, ground + 8, z).addScaledVector(across,p.x).addScaledVector(along,p.z);
    ray.ray.direction.set(0,-1,0);
    return ray.intersectObject(surface,false)[0]?.point.y ?? ground;
  });
  const [rearL, frontL, rearR, frontR] = contacts;
  const rear = wheels[0].position.z, front = wheels[1].position.z;
  const grade = (frontL + frontR - rearL - rearR) / (2 * (front - rear));
  const bank = (rearR + frontR - rearL - frontL) / (4 * wheels[2].position.x);
  const up = new THREE.Vector3(0,1,0).addScaledVector(across,-bank).addScaledVector(along,-grade).normalize();
  along.y = grade;
  along.normalize();
  across.crossVectors(up,along).normalize();
  van.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,up,along));
  van.position.set(x,(rearL + rearR) / 2 - rear * grade,z);

  // Let each wheel settle against the local surface along the vehicle's up axis.
  van.updateMatrixWorld(true);
  ray.ray.direction.copy(up).negate();
  ray.far = 1.2;
  for (const wheel of wheels) {
    ray.ray.origin.copy(wheel.position).applyMatrix4(van.matrixWorld).addScaledVector(up,.6);
    const hit = ray.intersectObject(surface,false)[0];
    if (hit) wheel.position.y = .6 - hit.distance;
  }
}

function addShoreParking(scene, height, collisions, surface) {
  const parking = new THREE.Group();
  parking.name = 'Береговая стоянка';
  scene.add(parking);

  const stands = [
    { mapX: 523, supplies: false, depth: 2.90, traderName: 'fish-trader' },
    { mapX: 532, supplies: true, depth: 2.23, traderName: 'tackle-trader' },
  ];
  const yaw = .10;
  const side = 2.05;
  const along = .75;
  const sideX = side * Math.cos(yaw) + along * Math.sin(yaw);
  const sideZ = -side * Math.sin(yaw) + along * Math.cos(yaw);

  for (const { mapX, supplies, depth, traderName } of stands) {
    const [x, z] = worldPoint(mapX, 226);
    const van = createMarketVan(supplies);
    parkVan(van, surface, x, z, yaw, height(x,z));
    marketLights(van,supplies);
    parking.add(van);
    collisions.add(x, z, 1.26, depth, yaw);

    const tx = x + sideX;
    const tz = z + sideZ;
    const trader = createTrader(supplies);
    trader.position.set(tx, height(tx, tz), tz);
    trader.rotation.y = yaw;
    trader.name = traderName;
    parking.add(trader);
    collisions.add(tx, tz, .29, .23, yaw);
  }
}

export function createVillage(scene, surfaceHeight, terrainHeight) {
  const collisions = createCollisionGrid();
  const verge = addRoads(scene, terrainHeight, roadCurves());
  const surface = addParkingSurface(scene, terrainHeight);
  addBuildings(scene, surfaceHeight, collisions);
  addShoreParking(scene, surfaceHeight, collisions, surface);
  addFestival(scene, worldPoint, terrainHeight, collisions);

  return {
    blocks: collisions.blocks,
    blocksRope: collisions.crosses,
    clearsTree(x, z, radius) {
      if (collisions.blocks(x, z, radius + 1.2)) return true;
      const [minX, minZ] = worldPoint(517, 222);
      const [maxX, maxZ] = worldPoint(539, 236);
      if (x + radius > minX && x - radius < maxX && z + radius > minZ && z - radius < maxZ) return true;
      if (x < -958 || x > -65 || z < -160 || z > 545) return false;
      return verge.some(point => {
        const gap = point.width + radius + .9;
        return (point.x - x) ** 2 + (point.z - z) ** 2 < gap * gap;
      });
    },
  };
}

