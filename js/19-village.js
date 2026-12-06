import * as THREE from 'three';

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
  [541, 216, 5, 8, 18, 'cabin'], [552, 199, 5, 5, 18, 'cabin'],
  [472, 355, 5, 14, 12, 'hall'], [475, 384, 5, 10, 12, 'shed'],
];

// Width in metres, followed by points on the photo.
const routes = [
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
    width,
    curve: new THREE.CatmullRomCurve3(points.map(([u, v]) => {
      const [x, z] = worldPoint(u, v);
      return new THREE.Vector3(x, 0, z);
    })),
  }));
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

function addShoreParking(scene, height, collisions) {
  const parking = new THREE.Group();
  parking.name = 'Береговая стоянка';
  scene.add(parking);
  const paint = [0x777e80, 0x637174, 0x874e41, 0x42596d, 0xc6cbc7, 0x505f56];
  const surface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const wheel = new THREE.CylinderGeometry(1, 1, 1, 20).rotateZ(Math.PI / 2).toNonIndexed();
  const carLocations = [[520, 226], [523, 226], [526, 226], [529, 226], [532, 226], [535, 226],
    [521, 232], [524, 232], [527, 232], [530, 232], [533, 232], [536, 232]];
  const boatLocations = [[548, 228], [551, 228], [554, 228], [548, 233], [551, 233], [554, 233],
    [548, 238], [551, 238], [554, 238], [550, 243], [553, 243]];

  // Bake the coloured parts into one mesh per parked object.
  function model() {
    const positions = [], colors = [], normals = [];
    const tint = new THREE.Color();
    const normal = new THREE.Vector3();
    const vertex = (x, y, z) => {
      positions.push(x, y, z);
      colors.push(tint.r, tint.g, tint.b);
      normals.push(normal.x, normal.y, normal.z);
    };
    function triangle(a, b, c, color, colorB = color, colorC = color) {
      const ab = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
      const ac = new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(a));
      normal.crossVectors(ab, ac).normalize();
      tint.setHex(color);
      vertex(...a);
      tint.setHex(colorB); vertex(...b);
      tint.setHex(colorC); vertex(...c);
    }
    function part(shape, color, x, y, z, w, h, d, yaw = 0) {
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      tint.setHex(color);
      const pos = shape.attributes.position, n = shape.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        normal.set(n.getX(i) / w, n.getY(i) / h, n.getZ(i) / d).normalize();
        const nx = normal.x, nz = normal.z;
        normal.set(nx*cos+nz*sin,normal.y,nz*cos-nx*sin);
        const dx = pos.getX(i)*w, dz = pos.getZ(i)*d;
        vertex(x + dx*cos + dz*sin, y + pos.getY(i)*h, z - dx*sin + dz*cos);
      }
    }
    // Rings run from stern to bow (or rear to bonnet), counterclockwise in XY.
    function shell(rings, sides) {
      const last = rings.length - 1;
      for (let j = 0; j < last; j++) {
        const back = rings[j], front = rings[j + 1];
        for (let k = 0; k < back.length; k++) {
          const next = (k + 1) % back.length;
          triangle(back[k], back[next], front[next], sides[k]);
          triangle(back[k], front[next], front[k], sides[k]);
        }
      }
      for (let k = 1; k < rings[0].length - 1; k++) {
        triangle(rings[0][0], rings[0][k + 1], rings[0][k], sides[1]);
        triangle(rings[last][0], rings[last][k], rings[last][k + 1], sides[1]);
      }
    }
    function place(u, v, degrees, halfWidth, halfDepth) {
      const geometry = new THREE.BufferGeometry();
      for (const [key, values] of [['position', positions], ['normal', normals], ['color', colors]]) {
        geometry.setAttribute(key, new THREE.Float32BufferAttribute(values, 3));
      }
      const mesh = new THREE.Mesh(geometry, surface);
      const [x, z] = worldPoint(u, v);
      mesh.position.set(x, height(x, z), z);
      mesh.rotation.y = THREE.MathUtils.degToRad(degrees);
      mesh.castShadow = mesh.receiveShadow = true;
      parking.add(mesh);
      collisions.add(x, z, halfWidth, halfDepth, mesh.rotation.y);
    }
    return { shell, part, place, triangle };
  }

  for (const [i, [u, v]] of carLocations.entries()) {
    const car = model(), body = paint[i % paint.length];
    const wagon = i % 3 !== 1;
    const rubber = 0x292d2e, rim = 0x899294, glass = 0x445b65;
    const sections = [[-2.09,.72,.86],[-1.94,.83,.92],[-1.66,.876,.98],[-1.1,.892,1.01],
      [.84,.892,1.02],[1.55,.864,.96],[1.91,.82,.90],[2.08,.73,.85]];
    function bodyAt(z) {
      const j = sections.findIndex((row,i) => i > 0 && z <= row[0]);
      const [z0,w0,h0] = sections[j-1], [z1,w1,h1] = sections[j];
      const t = (z-z0)/(z1-z0);
      return [w0+(w1-w0)*t,h0+(h1-h0)*t];
    }
    const axles = [-1.34,1.30];
    const stations = sections.map(row => row[0]);
    for (const axle of axles) {
      for (let j=0; j<=14; j++) stations.push(axle+.392*Math.cos(j*Math.PI/14));
    }
    const lower = stations.sort((a,b)=>a-b).map(z => {
      const [w,h] = bodyAt(z);
      const gap = Math.min(...axles.map(axle=>Math.abs(z-axle)));
      const arch = gap < .393 ? Math.sqrt(Math.max(0,.392**2-gap**2)) : 0;
      const sill = .31 + arch;
      return [[-w+.085,sill,z],[w-.085,sill,z],[w-.012,sill+.036,z],
        [w,sill+.076,z],[w,h-.088,z],[w-.026,h-.045,z],[w-.082,h,z],
        [-w+.082,h,z],[-w+.026,h-.045,z],[-w,h-.088,z],[-w,sill+.076,z],[-w+.012,sill+.036,z]];
    });
    car.shell(lower,[rubber,0x424748,body,body,body,body,body,body,body,body,body,0x424748]);
    const top = wagon ? 1.66 : 1.49;
    const tail = wagon ? -1.79 : -1.49;
    const cabin = [[tail,.73,1.015],[wagon ? -1.55 : -.95,.68,top-.04],
      [-.52,.69,top],[.31,.67,top-.025],[1.00,.76,1.025]];
    const rings = cabin.map(([z,w,h]) =>
      [[-.80,.99,z],[.80,.99,z],[w,h,z],[-w,h,z]]);
    // Keep the pillars body-coloured, with recessed-looking separate panes.
    car.shell(rings, [body,body,body,body]);
    for (let j = 0; j < rings.length-1; j++) {
      const r = rings[j], t = rings[j+1];
      function panel(k, l, color, offset) {
        const corner = (along, up) => r[k].map((a,n) =>
          (1-up)*((1-along)*a + along*t[k][n]) + up*((1-along)*r[l][n] + along*t[l][n]) + offset[n]);
        const a = corner(.055,.095), b = corner(.055,.92);
        const c = corner(.945,.92), d = corner(.945,.095);
        if (color === glass) {
          const shade = p => {
            const t = THREE.MathUtils.clamp((p[1]-1)/(top-1),0,1);
            return new THREE.Color(0x374349).lerp(new THREE.Color(0x92a6af), t*t).getHex();
          };
          car.triangle(a,b,c,shade(a),shade(b),shade(c));
          car.triangle(a,c,d,shade(a),shade(c),shade(d));
        } else {
          car.triangle(a,b,c,color);
          car.triangle(a,c,d,color);
        }
      }
      if (j === 0 || j === rings.length-2) {
        panel(2,3,glass,[0,.009,0]);
        panel(1,2,glass,[.009,0,0]);
        panel(3,0,glass,[-.009,0,0]);
      } else {
        panel(1,2,glass,[.009,0,0]);
        panel(3,0,glass,[-.009,0,0]);
        panel(2,3,0xc5d1d5,[0,.008,0]);
      }
    }
    // Wiper blades follow the rake of the windscreen at its lower edge.
    for (const left of [-.57,-.012]) {
      const wiperPoint = (x,z) => [x,1.025+(.999-z)*(top-.025-1.025)/.69+.017,z];
      const a=wiperPoint(left,.945), b=wiperPoint(left+.46,.886);
      const c=wiperPoint(left+.46,.872), d=wiperPoint(left,.931);
      car.triangle(a,b,c,rubber); car.triangle(a,c,d,rubber);
    }
    for (const side of [-1,1]) {
      for (const z of axles) {
        car.part(wheel,rubber,side*.804,.335,z,.202,.335,.335);
        car.part(wheel,0x373b3c,side*.905,.335,z,.018,.274,.274);
        car.part(wheel,rim,side*.917,.335,z,.023,.212,.212);
        car.part(wheel,0x606668,side*.934,.335,z,.018,.093,.093);
        for (let hole=0; hole<8; hole++) {
          const angle=hole*Math.PI/4;
          car.part(wheel,0x41494b,side*.931,.335+Math.cos(angle)*.152,
            z+Math.sin(angle)*.152,.004,.026,.040);
        }
      }
      for (const z of [-.78,-.06]) {
        car.part(box,0x4c5150,side*.894,.88,z,.017,.038,.145);
      }
      for (const z of [-.53,.73]) {
        car.part(box,0x575a59,side*.892,.665,z,.008,.51,.012);
      }
      car.part(box,0x51585a,side*.889,.465,-.04,.016,.042,1.70);
      car.part(box,0x353c3e,side*.834,1.068,.61,.076,.046,.085);
      car.part(box,body,side*.90,1.11,.61,.12,.103,.171);
      car.part(box,0x858e91,side*.90,1.113,.522,.094,.068,.007);
      car.part(box,0x484e50,side*.515,.747,2.081,.387,.147,.029);
      car.part(box,0xd8d7c7,side*.494,.755,2.10,.28,.097,.012);
      car.part(box,0xb28c62,side*.665,.75,2.101,.045,.099,.013);
      car.part(box,0x813e39,side*.531,.748,-2.096,.292,.15,.024);
      car.part(box,0xb9765a,side*.548,.77,-2.112,.235,.04,.009);
    }
    car.part(box,0x545a5b,0,.49,2.083,1.43,.112,.053);
    car.part(box,0x555b5c,0,.49,-2.093,1.43,.115,.056);
    car.part(box,0x303739,0,.742,2.086,.63,.144,.022);
    for (const y of [.697,.737,.777]) car.part(box,0x777e7e,0,y,2.101,.595,.012,.015);
    for (const z of [-2.127,2.118]) car.part(box,0xc9ccc3,0,.554,z,.441,.112,.017);
    car.place(u,v,(i < 6 ? 10 : -12) + (i*7%9)-4,.97,2.16);
  }

  // An inverted dinghy has a broad transom, curved chines and a raised keel.
  const hullPaint = [0x788a89,0x83949b,0x787e70,0x586c7b,0xa39d89];
  for (const [i, [u,v]] of boatLocations.entries()) {
    const boat = model(), wall = hullPaint[i % hullPaint.length];
    const length = 1 - (i%4)*.025;
    const upright = i%3 !== 1;
    const stations = [[-1.8,.59],[-1.5,.72],[-.8,.80],[.05,.81],
      [.72,.71],[1.25,.51],[1.59,.28],[1.8,.035]];
    const sections = stations.map(([z,w]) => {
      const lift = .07*z*z + .06*Math.max(z,0);
      const chine = .41 + lift*.42;
      const rail = .79 + lift;
      const keel = .27 + lift*.62;
      const section = [[0,keel],[w*.75,chine],[w,rail-.06],[w,rail],
        [w-.027,rail+.008],[Math.max(.001,w-.05),rail-.055],
        [w*.70,chine+.065],[0,keel+.072],[-w*.70,chine+.065],
        [-Math.max(.001,w-.05),rail-.055],[-w+.027,rail+.008],[-w,rail],
        [-w,rail-.06],[-w*.75,chine]];
      return section.map(([x,y])=>[x,upright ? y : 1.22-y,z*length]);
    });
    const skin = [wall,wall,0x646f71,0xa3acab,0xb6bfc0,0x899698,0xa1a9a7,
      0xa1a9a7,0x899698,0xb6bfc0,0xa3acab,0x646f71,wall,wall];
    // The transom is closed separately. A triangle fan cannot cap a hollow section.
    function strip(a,b,c,d,tone) {
      if (upright) { boat.triangle(a,b,c,tone); boat.triangle(a,c,d,tone); }
      else { boat.triangle(c,b,a,tone); boat.triangle(d,c,a,tone); }
    }
    for (let j=1;j<sections.length;j++) {
      const a=sections[j-1], b=sections[j];
      for (let k=0;k<a.length;k++) {
        const next=(k+1)%a.length;
        strip(a[k],a[next],b[next],b[k],upright || (k!==0 && k!==13) ? skin[k] : snow);
      }

    }
    for (const j of [0,sections.length-1]) {
      const face=sections[j];
      const mid=[0,face[3][1],face[0][2]];
      // The two sides of the stern board are visible from outside and inside.
      for (const side of [[0,1,3],[0,3,mid],[0,mid,11],[0,11,13]]) {
        const [a,b,c]=side.map(v=>typeof v==='number'?face[v]:v);
        boat.triangle(a,b,c,wall); boat.triangle(c,b,a,wall);
      }
    }
    if (upright) {
      for (const z of [-1.07,-.13,.76]) {
        const width = z>.5 ? 1.10 : z<-.5 ? 1.19 : 1.34;
        for (const dz of [-.072,.072]) {
          boat.part(box,0x92795c,0,.69,z*length+dz,width,.058,.134);
        }
        for(const side of [-1,1]) boat.part(box,0x738082,side*width*.40,.567,z*length,.046,.21,.19);
      }
      // Oars lie across the thwarts. The blades taper into long ash shafts.
      for (const sign of [-1,1]) {
        const yaw = sign*.145;
        const shaftX = sign*.20;
        boat.part(box,0xaf8d64,shaftX,.754,-.19,.035,.036,1.84,yaw);
        const blade = (offset,z) => [shaftX+offset*Math.cos(yaw)+(z+.19)*Math.sin(yaw),
          .771,-offset*Math.sin(yaw)+(z+.19)*Math.cos(yaw)-.19];
        const corners = [blade(-.017,.72),blade(.017,.72),blade(.083,.90),blade(.079,1.28),
          blade(0,1.34),blade(-.079,1.28),blade(-.083,.90)];
        for(let j=1;j<corners.length-1;j++) boat.triangle(corners[0],corners[j+1],corners[j],0xa78963);
      }
      for (const x of [-.27,-.135,0,.135,.27]) boat.part(box,0x877963,x,.455,-.22,.12,.032,2.46*length);
    }
    for (const z of [-1.06,.94]) boat.part(box,0x776653,0,upright?.16:.195,z,1.65,upright?.30:.37,.17);
    boat.place(u,v,-12 + (i%3)*5 + (i%2)*3,.92,1.84);
  }
}

export function createVillage(scene, surfaceHeight, terrainHeight) {
  const collisions = createCollisionGrid();
  const verge = addRoads(scene, terrainHeight, roadCurves());
  addBuildings(scene, surfaceHeight, collisions);
  addShoreParking(scene, surfaceHeight, collisions);

  return {
    blocks: collisions.blocks,
    blocksRope: collisions.crosses,
    clearsTree(x, z, radius) {
      if (collisions.blocks(x, z, radius + 1.2)) return true;
      if (x < -958 || x > -65 || z < -160 || z > 545) return false;
      return verge.some(point => {
        const gap = point.width + radius + .9;
        return (point.x - x) ** 2 + (point.z - z) ** 2 < gap * gap;
      });
    },
  };
}

