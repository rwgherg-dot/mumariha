import { fitArms } from './54-fisherman.js';
import { sledStyle } from './48-skins.js?v=gift1';
import * as THREE from 'three';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();

const MOUNT_RANGE = 3.5;
const VEHICLE_HALF_WIDTH = 0.94;
const VEHICLE_HALF_DEPTH = 1.74;
const MAX_SPEED_KMH = 75;
const MAX_SPEED_MPS = MAX_SPEED_KMH / 3.6; // ~20.833 м/с
const MAX_REVERSE_MPS = -4.1;

const C = {
  METAL: 0xaab0b8,
  DARK: 0x23262c,
  DARK2: 0x2f333a,
  BLACK: 0x0e0f11,
  WHEEL: 0x2b2e35,
  SEAT: 0x17181c,
  GRIP: 0x0b0b0c,
  RIDGE: 0x555a62,
};

function paint(geo, hex) {
  let g = geo;
  if (g.index) {
    g = geo.toNonIndexed();
    geo.dispose();
  }
  g.deleteAttribute('uv');
  const col = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

class Builder {
  constructor() {
    this.parts = [];
  }

  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    _e.set(rot[0], rot[1], rot[2]);
    _q.setFromEuler(_e);
    _m.compose(new THREE.Vector3(...pos), _q, new THREE.Vector3(...scl));
    geo.applyMatrix4(_m);
    this.parts.push(paint(geo, color));
    return this;
  }

  box(w, h, d, color, pos, rot, scl) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot, scl);
  }

  cyl(rt, rb, h, seg, color, pos, rot, scl) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1), color, pos, rot, scl);
  }

  geo(g, color) {
    this.parts.push(paint(g, color));
    return this;
  }

  between(a, b, r, color, seg = 6) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    const mid = A.add(B).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.parts.push(paint(g, color));
    return this;
  }

  shock(a, b, bodyColor, springColor) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const mid = A.clone().lerp(B, 0.45);
    this.between(a, mid.toArray(), 0.024, bodyColor, 8);
    this.between(mid.toArray(), b, 0.011, C.METAL, 6);
    const q = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, B.clone().sub(A).normalize());
    for (let i = 0; i < 6; i++) {
      const p = A.clone().lerp(B, 0.12 + i * 0.15);
      const g = new THREE.TorusGeometry(0.036, 0.008, 3, 8);
      g.applyQuaternion(q);
      g.translate(p.x, p.y, p.z);
      this.parts.push(paint(g, springColor));
    }
    return this;
  }

  build() {
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach(p => p.dispose());
    this.parts.length = 0;
    return g;
  }
}

function sideExtrude(points, width, { bevel = 0.012, taper = null } = {}) {
  const s = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2);
  if (taper) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * taper(p.getZ(i), p.getY(i)));
    p.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}

function roundedBeam(w, h, d, r) {
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 });
  g.translate(0, 0, -d / 2);
  return g;
}

function buildTrackPath() {
  const circles = [
    { z: -1.0, y: 0.30, r: 0.30 },
    { z: 0.30, y: 0.15, r: 0.15 },
    { z: 0.48, y: 0.46, r: 0.13 },
  ];
  const STEPS = 480;
  const raw = [];
  for (let k = 0; k < STEPS; k++) {
    const th = (k / STEPS) * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    let best = circles[0];
    let bv = -Infinity;
    for (const o of circles) {
      const v = o.z * c + o.y * s + o.r;
      if (v > bv) {
        bv = v;
        best = o;
      }
    }
    raw.push({ z: best.z + best.r * c, y: best.y + best.r * s, nz: c, ny: s });
  }
  const n = raw.length;
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const a = raw[i - 1];
    const b = raw[i % n];
    cum.push(cum[i - 1] + Math.hypot(b.z - a.z, b.y - a.y));
  }
  const length = cum[n];
  const N = 192;
  const data = new Float32Array(N * 4);
  let j = 0;
  for (let k = 0; k < N; k++) {
    const t = (k / N) * length;
    while (j < n - 1 && cum[j + 1] < t) j++;
    const a = raw[j];
    const b = raw[(j + 1) % n];
    const f = (t - cum[j]) / (cum[j + 1] - cum[j] || 1e-6);
    const nz = a.nz + (b.nz - a.nz) * f;
    const ny = a.ny + (b.ny - a.ny) * f;
    const l = Math.hypot(nz, ny) || 1;
    data.set([a.z + (b.z - a.z) * f, a.y + (b.y - a.y) * f, nz / l, ny / l], k * 4);
  }
  function sample(s, out) {
    const u = ((((s / length) % 1) + 1) % 1) * N;
    const i0 = Math.floor(u) % N;
    const i1 = (i0 + 1) % N;
    const f = u - Math.floor(u);
    const a = i0 * 4;
    const b = i1 * 4;
    out.z = data[a] + (data[b] - data[a]) * f;
    out.y = data[a + 1] + (data[b + 1] - data[a + 1]) * f;
    const nz = data[a + 2] + (data[b + 2] - data[a + 2]) * f;
    const ny = data[a + 3] + (data[b + 3] - data[a + 3]) * f;
    const l = Math.hypot(nz, ny) || 1;
    out.nz = nz / l;
    out.ny = ny / l;
    return out;
  }
  return { length, N, sample };
}

function buildBeltGeometry(track, width, thick) {
  const M = 96;
  const hw = width / 2;
  const P = [];
  const tmp = {};
  for (let i = 0; i < M; i++) {
    track.sample((i / M) * track.length, tmp);
    P.push({ ...tmp });
  }
  const pos = [];
  const nor = [];
  const idx = [];
  const layer = (fn) => {
    const base = pos.length / 3;
    for (let i = 0; i <= M; i++) {
      const [a, b, n] = fn(P[i % M]);
      pos.push(...a, ...b);
      nor.push(...n, ...n);
    }
    for (let i = 0; i < M; i++) {
      const k = base + i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  };
  const out = (p, x) => [x, p.y, p.z];
  const inn = (p, x) => [x, p.y - p.ny * thick, p.z - p.nz * thick];
  layer(p => [out(p, -hw), out(p, hw), [0, p.ny, p.nz]]);
  layer(p => [inn(p, hw), inn(p, -hw), [0, -p.ny, -p.nz]]);
  layer(p => [inn(p, -hw), out(p, -hw), [-1, 0, 0]]);
  layer(p => [out(p, hw), inn(p, hw), [1, 0, 0]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function wheelGeometry({ r, w, x, teeth = 0, tire = C.WHEEL }) {
  const b = new Builder();
  const side = Math.PI / 2;
  b.cyl(0.016, 0.016, x * 2 + w * 0.2, 6, C.METAL, [0, 0, 0], [0, 0, side]);
  for (const s of [-1, 1]) {
    b.cyl(r, r, w, 14, tire, [s * x, 0, 0], [0, 0, side]);
    b.cyl(r * 0.58, r * 0.58, w + 0.012, 10, C.METAL, [s * x, 0, 0], [0, 0, side]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      b.cyl(0.011, 0.011, 0.012, 5, C.DARK,
        [s * (x + w / 2 + 0.007), Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34], [0, 0, side]);
    }
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      b.box(w * 0.9, 0.05, 0.04, C.METAL, [s * x, Math.cos(a) * (r + 0.005), Math.sin(a) * (r + 0.005)], [a, 0, 0]);
    }
  }
  return b.build();
}

const WHEELS = [
  { z: -1.00, y: 0.30, r: 0.255, x: 0.13, w: 0.10, teeth: 10, tire: 0x3a3e46 },
  { z: 0.30, y: 0.15, r: 0.115, x: 0.13, w: 0.08 },
  { z: 0.48, y: 0.46, r: 0.095, x: 0.13, w: 0.07 },
  { z: -0.65, y: 0.10, r: 0.070, x: 0.06, w: 0.05 },
  { z: -0.25, y: 0.10, r: 0.070, x: 0.06, w: 0.05 },
  { z: -0.45, y: 0.515, r: 0.050, x: 0.06, w: 0.05 },
];

const HT = [[-0.12, 0.95], [0.10, 1.02], [0.45, 0.98], [0.90, 0.84], [1.20, 0.70], [1.30, 0.60]];
const HOOD = [[-0.12, 0.62], ...HT, [1.25, 0.52], [0.9, 0.50], [0.2, 0.55]];
const FAIRING = [[0.0, 0.50], [0.0, 0.84], [0.5, 0.80], [0.95, 0.67], [1.15, 0.58], [1.12, 0.50]];
const SEAT = [[-1.15, 0.84], [-1.15, 0.93], [-1.05, 0.99], [-0.55, 0.97], [-0.25, 0.93], [-0.12, 0.90], [-0.10, 0.84]];
const SKI = [
  [-0.40, 0.02], [0.45, 0.02], [0.70, 0.04], [0.88, 0.14], [0.95, 0.26], [0.90, 0.27],
  [0.80, 0.17], [0.62, 0.09], [0.45, 0.075], [-0.35, 0.075], [-0.42, 0.05],
];

function hoodTop(z) {
  if (z <= HT[0][0]) return HT[0][1];
  for (let i = 1; i < HT.length; i++) {
    if (z <= HT[i][0]) {
      const [z0, y0] = HT[i - 1];
      const [z1, y1] = HT[i];
      return y0 + ((z - z0) / (z1 - z0)) * (y1 - y0);
    }
  }
  return HT[HT.length - 1][1];
}

const slopeAt = z => Math.atan2(-(hoodTop(z + 0.01) - hoodTop(z - 0.01)), 0.02);
const taper = z => 1 - 0.45 * THREE.MathUtils.clamp((z - 0.45) / 0.85, 0, 1);

// Snow stays in world space after it leaves the track. One draw call per moving sled.
function createTrackSpray(scene, root) {
  const capacity = 96;
  const xyz = new Float32Array(capacity * 3);
  const velocity = new Float32Array(xyz.length);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const material = new THREE.PointsMaterial({
    color: 0xc6d8e2, size: .058, transparent: true, opacity: .58, depthWrite: false,
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.visible = false;
  flakes.frustumCulled = false;
  scene?.add(flakes);
  let count = 0, pending = 0;
  const previous = new THREE.Vector3();
  function clear() {
    count = pending = 0;
    flakes.visible = false;
    previous.copy(root.position);
  }
  function update(dt, speed) {
    const p = root.position;
    if (previous.distanceToSquared(p) > 36) clear();
    for (let i = count - 1; i >= 0; --i) {
      const k = i * 3;
      velocity[k+1] -= 9.81 * dt;
      for (let j = k; j < k + 3; j++) xyz[j] += velocity[j] * dt;
      if (xyz[k+1] < p.y) {
        const last = --count * 3;
        xyz.copyWithin(k, last, last + 3);
        velocity.copyWithin(k, last, last + 3);
      }
    }
    const power = THREE.MathUtils.clamp((speed - 1) / 19, 0, 1);
    const sx = Math.sin(root.rotation.y), sz = Math.cos(root.rotation.y);
    pending += Math.min(dt, .08) * (power > 0 ? 34 + power * 120 : 0);
    const n = Math.min(capacity - count, Math.floor(pending));
    pending %= 1;
    for (let i = 0; i < n; i++) {
      const k = count++ * 3, t = Math.random();
      const side = (Math.random() - .5) * .38;
      const spread = side * (4 + power * 7);
      const kick = 1 + Math.random() * 4 * power;
      xyz[k] = THREE.MathUtils.lerp(previous.x, p.x, t) - sx * 1.18 + sz * side;
      xyz[k+1] = p.y + .14;
      xyz[k+2] = THREE.MathUtils.lerp(previous.z, p.z, t) - sz * 1.18 - sx * side;
      velocity[k] = sz * spread - sx * kick;
      velocity[k+1] = .45 + Math.random() * (1 + power * 1.55);
      velocity[k+2] = -sx * spread - sz * kick;
    }
    previous.copy(p);
    flakes.visible = count > 0;
    geometry.setDrawRange(0, count);
    if (count) positions.needsUpdate = true;
  }
  return { update, clear, dispose() {
    flakes.removeFromParent();
    geometry.dispose();
    material.dispose();
  } };
}

export function createSnowmobileModel(scene, options = {}) {
  const {
    primary = 0xe8501c,
    secondary = 0x1b1e24,
    accent = 0xffc21a,
    illuminate = false,
  } = options;

  const root = new THREE.Group();
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  root.add(chassis);
  if (scene) scene.add(root);

  const matBody = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  const matBelt = new THREE.MeshStandardMaterial({ color: 0x101113, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.1 });
  const matLug = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.6, metalness: 0.1 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x9fd0ff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.2,
    metalness: 0.1,
  });
  const matLamp = new THREE.MeshStandardMaterial({
    color: 0xfff0d7, emissive: 0xffe6b5, emissiveIntensity: 2,
    roughness: .22, metalness: .15,
  });
  const matTail = new THREE.MeshBasicMaterial({ color: 0x7a1008 });

  const B = new Builder();
  const L = new Builder();
  const T = new Builder();

  const tunnel = roundedBeam(0.56, 0.16, 1.55, 0.05);
  tunnel.translate(0, 0.76, -0.45);
  B.geo(tunnel, C.DARK);

  for (const s of [-1, 1]) {
    B.box(0.30, 0.035, 1.05, C.DARK2, [s * 0.43, 0.40, -0.30]);
    B.box(0.02, 0.05, 1.05, C.DARK, [s * 0.575, 0.41, -0.30]);
    for (let k = 0; k < 7; k++) B.box(0.26, 0.008, 0.02, C.RIDGE, [s * 0.43, 0.42, -0.75 + k * 0.15]);
    for (const z of [-0.70, -0.30, 0.10]) B.between([s * 0.28, 0.70, z], [s * 0.42, 0.41, z], 0.012, C.DARK);
  }

  B.box(0.50, 0.16, 0.015, C.BLACK, [0, 0.62, -1.27]);
  for (const s of [-1, 1]) B.between([s * 0.22, 0.88, -1.0], [s * 0.24, 0.93, -1.30], 0.015, C.METAL, 6);
  B.between([-0.24, 0.93, -1.30], [0.24, 0.93, -1.30], 0.015, C.METAL, 6);
  B.box(0.20, 0.06, 0.03, C.BLACK, [0, 0.80, -1.24]);
  T.box(0.16, 0.035, 0.01, 0xffffff, [0, 0.80, -1.257]);

  B.geo(sideExtrude(SEAT, 0.36, { bevel: 0.02 }), C.SEAT);
  B.box(0.30, 0.025, 0.02, primary, [0, 0.97, -1.12]);

  B.geo(sideExtrude(HOOD, 0.46, { bevel: 0.02, taper: z => taper(z) }), primary);
  B.geo(sideExtrude(FAIRING, 0.66, { bevel: 0.015, taper: z => taper(z) }), secondary);
  const stripe = [...HT.map(([z, y]) => [z, y + 0.018]), ...HT.slice().reverse().map(([z, y]) => [z, y + 0.030])];
  B.geo(sideExtrude(stripe, 0.07, { bevel: 0.004, taper: z => taper(z) }), accent);

  for (let k = 0; k < 4; k++) {
    const z = 0.52 + k * 0.1;
    const t = taper(z);
    const y = hoodTop(z) + 0.024;
    for (const s of [-1, 1]) B.box(0.09 * t, 0.006, 0.035, C.BLACK, [s * 0.09 * t, y, z], [slopeAt(z), 0, 0]);
  }

  B.box(0.22, 0.05, 0.10, C.BLACK, [0, hoodTop(0.27) + 0.045, 0.27]);
  B.box(0.15, 0.012, 0.07, 0x1d4a63, [0, hoodTop(0.27) + 0.075, 0.27], [-0.35, 0, 0]);

  B.box(0.40, 0.22, 1.0, C.DARK, [0, 0.42, 0.65]);
  for (const s of [-1, 1]) B.between([s * 0.17, 0.45, 1.0], [s * 0.17, 0.42, 1.27], 0.016, C.METAL, 6);
  B.between([-0.17, 0.42, 1.27], [0.17, 0.42, 1.27], 0.016, C.METAL, 6);

  const lampRot = [Math.PI / 2 - 0.55, 0, 0];
  const yl = hoodTop(1.22) + 0.01;
  const zl = 1.22;
  // Long warm centre and broad near-field wash; only the local vehicle adds lights.
  const headlights = [];
  if (illuminate) {
    for (const [intensity, distance, angle, reach, height] of [
      [1050, 95, .23, 38, .12],
      [140, 32, .62, 9, .02],
    ]) {
      const beam = new THREE.SpotLight(0xffedce, intensity, distance, angle, .72, 2);
      beam.position.set(0, yl + .012, zl + .055);
      beam.target.position.set(0, height, zl + reach);
      beam.castShadow = headlights.length === 0 && options.shadows !== false;
      if (beam.castShadow) {
        beam.shadow.mapSize.set(1024, 1024);
        beam.shadow.camera.near = .15;
        beam.shadow.camera.far = distance;
        beam.shadow.bias = -.00015;
        beam.shadow.normalBias = .025;
      }
      chassis.add(beam, beam.target);
      headlights.push(beam);
    }
  }
  for (const s of [-1, 1]) {
    B.cyl(0.055, 0.055, 0.035, 12, C.BLACK, [s * 0.085, yl, zl], lampRot);
    L.cyl(0.042, 0.042, 0.012, 12, 0xffffff, [s * 0.085, yl + 0.52 * 0.02, zl + 0.85 * 0.02], lampRot);
  }

  B.box(0.50, 0.025, 0.03, C.BLACK, [0, 1.0, 0.36]);

  B.cyl(0.055, 0.055, 0.50, 10, C.METAL, [-0.36, 0.73, -0.45], [Math.PI / 2, 0, 0]);
  B.cyl(0.06, 0.06, 0.18, 10, C.DARK2, [-0.36, 0.73, -0.55], [Math.PI / 2, 0, 0]);
  B.cyl(0.04, 0.04, 0.08, 8, C.BLACK, [-0.36, 0.73, -0.72], [Math.PI / 2, 0, 0]);
  B.between([-0.34, 0.75, -0.20], [-0.30, 0.80, 0.02], 0.025, C.METAL, 6);

  for (const s of [-1, 1]) {
    const sp = [s * 0.45, 0, 0.95];
    B.between([s * 0.18, 0.60, 0.72], [sp[0], 0.44, sp[2]], 0.014, C.METAL);
    B.between([s * 0.18, 0.60, 1.04], [sp[0], 0.44, sp[2]], 0.014, C.METAL);
    B.between([s * 0.16, 0.30, 0.64], [sp[0], 0.14, sp[2]], 0.016, C.METAL);
    B.between([s * 0.16, 0.30, 1.06], [sp[0], 0.14, sp[2]], 0.016, C.METAL);
    B.shock([s * 0.20, 0.82, 0.86], [s * 0.36, 0.20, 0.98], accent, 0xd0d4da);

    B.between([s * 0.15, 0.05, -0.88], [s * 0.15, 0.05, 0.20], 0.022, C.METAL, 6);
    B.between([s * 0.24, 0.09, -0.85], [s * 0.24, 0.66, -0.60], 0.017, C.METAL);
    B.between([s * 0.24, 0.09, 0.16], [s * 0.24, 0.66, 0.05], 0.017, C.METAL);
    B.between([s * 0.15, 0.05, -0.85], [s * 0.24, 0.09, -0.85], 0.014, C.METAL);
    B.between([s * 0.15, 0.05, 0.16], [s * 0.24, 0.09, 0.16], 0.014, C.METAL);
    B.shock([s * 0.24, 0.10, -0.40], [s * 0.24, 0.64, -0.95], accent, 0xd0d4da);
  }

  // Vent slats, side reflectors and the rear snow flap share the body mesh.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      B.box(.014, .135, .028, C.BLACK, [side * .336, .675, .09 + i * .062], [-.36, 0, 0]);
    }
    B.box(.012, .032, .21, accent, [side * .335, .565, .25]);
    B.box(.015, .034, .16, primary, [side * .585, .415, -.67]);
    T.box(.085, .022, .012, 0xffffff, [side * .158, .664, -1.282]);
  }
  B.box(.46, .38, .022, C.GRIP, [0, .364, -1.315], [.22, 0, 0]);
  B.box(.44, .025, .025, C.RIDGE, [0, .205, -1.351], [.22, 0, 0]);
  const bodyMesh = new THREE.Mesh(B.build(), matBody);
  bodyMesh.castShadow = true;
  chassis.add(bodyMesh);

  const lampMesh = new THREE.Mesh(L.build(), matLamp);
  const tailMesh = new THREE.Mesh(T.build(), matTail);
  chassis.add(lampMesh, tailMesh);

  const wsGeo = new THREE.PlaneGeometry(0.5, 0.40, 8, 1);
  {
    const wp = wsGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i);
      const y = wp.getY(i);
      wp.setZ(i, -0.9 * x * x);
      wp.setX(i, x * (1 - 0.18 * (y + 0.2) / 0.4));
    }
    wsGeo.rotateX(-0.35);
    wsGeo.translate(0, 1.19, 0.29);
    wsGeo.computeVertexNormals();
  }
  chassis.add(new THREE.Mesh(wsGeo, matGlass));

  const BELT_W = 0.42;
  const BELT_T = 0.03;
  const track = buildTrackPath();
  const beltMesh = new THREE.Mesh(buildBeltGeometry(track, BELT_W, BELT_T), matBelt);
  beltMesh.castShadow = true;
  chassis.add(beltMesh);

  const lugCount = Math.round(track.length / 0.075);
  const lugs = new THREE.InstancedMesh(new THREE.BoxGeometry(BELT_W * 0.98, 0.035, 0.03), matLug, lugCount);
  lugs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lugs.frustumCulled = false;
  chassis.add(lugs);

  const dummy = new THREE.Object3D();
  const tmp = {};
  let trackOffset = 0;

  function updateLugs() {
    const spacing = track.length / lugCount;
    for (let i = 0; i < lugCount; i++) {
      track.sample(i * spacing - trackOffset, tmp);
      dummy.position.set(0, tmp.y + tmp.ny * 0.0175, tmp.z + tmp.nz * 0.0175);
      dummy.rotation.set(Math.atan2(tmp.nz, tmp.ny), 0, 0);
      dummy.updateMatrix();
      lugs.setMatrixAt(i, dummy.matrix);
    }
    lugs.instanceMatrix.needsUpdate = true;
  }
  updateLugs();

  const wheels = WHEELS.map(cfg => {
    const mesh = new THREE.Mesh(wheelGeometry(cfg), matBody);
    mesh.position.set(0, cfg.y, cfg.z);
    chassis.add(mesh);
    return { mesh, r: cfg.r };
  });

  const K = new Builder();
  K.geo(sideExtrude(SKI, 0.12, { bevel: 0.012 }), secondary);
  K.box(0.025, 0.035, 0.95, C.METAL, [0, 0.0175, 0.17]);
  K.box(0.10, 0.08, 0.20, C.DARK, [0, 0.10, 0]);
  K.between([0, 0.10, 0], [0, 0.46, 0], 0.02, C.METAL, 8);
  K.between([0, 0.30, 0], [0, 0.30, -0.16], 0.012, C.METAL, 5);
  // Reinforced grab loop follows the curved ski tip.
  K.between([0, .07, .35], [0, .27, .61], .018, primary, 8);
  K.between([0, .27, .61], [0, .305, .84], .018, primary, 8);
  K.between([0, .305, .84], [0, .24, .925], .018, primary, 8);
  const skiGeo = K.build();

  const skiL = new THREE.Group();
  skiL.name = 'skiLeft';
  skiL.position.set(0.45, 0, 0.95);
  const skiR = new THREE.Group();
  skiR.name = 'skiRight';
  skiR.position.set(-0.45, 0, 0.95);
  const skiMeshL = new THREE.Mesh(skiGeo, matBody);
  const skiMeshR = new THREE.Mesh(skiGeo, matBody);
  skiMeshL.castShadow = true;
  skiMeshR.castShadow = true;
  skiL.add(skiMeshL);
  skiR.add(skiMeshR);
  chassis.add(skiL, skiR);

  const S = new Builder();
  S.between([0, -0.12, 0], [0, 0.15, 0], 0.022, C.METAL, 8);
  S.between([-0.28, 0.16, 0], [0.28, 0.16, 0], 0.016, C.METAL, 8);
  S.box(0.18, 0.07, 0.06, secondary, [0, 0.19, 0.01]);
  S.box(0.10, 0.012, 0.062, primary, [0, 0.227, 0.01]);
  for (const s of [-1, 1]) {
    S.between([s * 0.28, 0.16, 0], [s * 0.34, 0.19, -0.10], 0.016, C.METAL, 8);
    S.between([s * 0.30, 0.17, -0.03], [s * 0.35, 0.195, -0.12], 0.024, C.GRIP, 8);
    S.box(0.012, 0.10, 0.12, secondary, [s * 0.38, 0.23, -0.05], [0, -s * 0.2, 0]);
    S.between([s * 0.28, 0.19, 0.02], [s * 0.20, 0.20, -0.07], 0.007, C.METAL, 4);
  }
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 1.04, 0.14);
  steerPivot.rotation.x = -0.32;
  const bars = new THREE.Group();
  bars.name = 'steering';
  bars.add(new THREE.Mesh(S.build(), matBody));
  steerPivot.add(bars);
  chassis.add(steerPivot);

  const riderArms = new THREE.Group();
  riderArms.name = 'Snowmobile driver arms';
  riderArms.visible = false;
  chassis.add(riderArms);

  const coat = new THREE.MeshStandardMaterial({ color: 0x263e48, roughness: 0.94, metalness: 0.04 });
  const cuffMaterial = new THREE.MeshStandardMaterial({ color: 0x1a292e, roughness: 0.98, metalness: 0.04 });
  const gloveMaterial = new THREE.MeshStandardMaterial({ color: 0x20272a, roughness: 0.92, metalness: 0.04 });
  const sleeveGeometry = new THREE.CylinderGeometry(1, 1, 1, 10);
  const gloveGeometry = new THREE.SphereGeometry(1, 12, 8);

  function addPart(parent, geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  const arms = [-1, 1].map(side => {
    const upper = addPart(riderArms, sleeveGeometry, coat);
    const forearm = addPart(riderArms, sleeveGeometry, coat);
    const cuff = addPart(riderArms, sleeveGeometry, cuffMaterial);
    const elbow = addPart(riderArms, gloveGeometry, coat);
    elbow.scale.set(0.091, 0.088, 0.091);
    const mitten = new THREE.Group();
    riderArms.add(mitten);
    const palm = addPart(mitten, gloveGeometry, gloveMaterial);
    palm.scale.set(0.064, 0.061, 0.082);
    const fingers = addPart(mitten, gloveGeometry, matBelt, 0, -0.040, 0.021);
    fingers.scale.set(0.056, 0.031, 0.057);
    const thumb = addPart(mitten, gloveGeometry, gloveMaterial, -side * 0.046, -0.027, 0.049);
    thumb.scale.set(0.030, 0.041, 0.047);
    return {
      side,
      upper,
      forearm,
      cuff,
      elbow,
      mitten,
      shoulder: new THREE.Vector3(side * 0.29, 1.50, -0.58),
      bend: new THREE.Vector3(),
      wrist: new THREE.Vector3(),
      direction: new THREE.Vector3(),
    };
  });

  function fitSleeve(part, from, to, radius, direction) {
    direction.copy(to).sub(from);
    part.position.copy(from).addScaledVector(direction, 0.5);
    part.scale.set(radius, direction.length(), radius);
    part.quaternion.setFromUnitVectors(UP, direction.normalize());
  }

  const proArms=fitArms(riderArms);
  const originals=riderArms.children.slice();
  let specialSuit=false;
  const dress=sledStyle(chassis,bodyMesh,skiGeo,bars,coat,primary,secondary,accent);
  function updateRiderArms() {
    for (const arm of arms) {
      const { side, shoulder, bend, wrist, direction } = arm;
      wrist.set(side * .325, .1825, -.075);
      bars.localToWorld(wrist);
      chassis.worldToLocal(wrist);
      bend.set(side * 0.42 + (wrist.x - side * 0.315) * 0.25, 1.29, -0.28);
      fitSleeve(arm.upper, shoulder, bend, 0.089, direction);
      fitSleeve(arm.forearm, bend, wrist, 0.073, direction);
      arm.elbow.position.copy(bend);
      arm.cuff.position.copy(wrist).addScaledVector(direction, -0.041);
      arm.cuff.quaternion.copy(arm.forearm.quaternion);
      arm.cuff.scale.set(0.068, 0.075, 0.068);
      arm.mitten.position.copy(wrist);
      arm.mitten.quaternion.copy(bars.quaternion);
    }
    if (riderArms.visible) proArms(arms.map(a=>({
      s:a.side,start:a.shoulder,point:a.wrist,grip:1,
      axis:new THREE.Vector3(-a.side*.05,-.025,.09).applyQuaternion(bars.quaternion).applyQuaternion(steerPivot.quaternion)
    })),originals,!specialSuit);
  }
  updateRiderArms();

  const hitch = new THREE.Vector3(0, 0.333, -1.50);
  // This reference sits beneath the pelvis; the avatar hip is 0.54 m above it.
  const driver = new THREE.Vector3(0, 0.50, -0.60);
  let animTime = 0;
  const spray = createTrackSpray(scene, root);
  let suspensionHeight = 0;

  return {
    root,
    setSkins(skins) {
      dress(skins);
      specialSuit=Boolean(skins?.[2]);
      for(const o of originals) o.visible=true;
      updateRiderArms();
    },
    clearSpray: spray.clear,
    setRiderVisible(visible) {
      riderArms.visible = visible;
    },
    getHitch(out) {
      return root.localToWorld(out.copy(hitch));
    },
    getDriverEyePosition(out) {
      return chassis.localToWorld(out.copy(driver).addScaledVector(UP, 1.25));
    },
    getRiderQuaternion(out) { return chassis.getWorldQuaternion(out); },
    getRiderGrip(side, out) {
      return bars.localToWorld(out.set(side * .325, .1825, -.075));
    },
    getDriverPosition(out) {
      return chassis.localToWorld(out.copy(driver));
    },
    setSteer(value) {
      bars.rotation.y = -value * 0.45;
      updateRiderArms();
      skiL.rotation.y = -value * 0.42 * (value > 0 ? 0.88 : 1.12);
      skiR.rotation.y = -value * 0.42 * (value > 0 ? 1.12 : 0.88);
    },
    setSuspension(lean, pitch, lift = Math.max(0, -pitch)) {
      chassis.rotation.z = lean;
      chassis.rotation.x = pitch;
      suspensionHeight = .8 * Math.sin(lift);
      chassis.position.z = -.8 + .8 * Math.cos(lift);
      // Only compensate suspension travel. During a wheelie the skis lift with the nose.
      for (const ski of [skiL, skiR]) {
        ski.position.y = THREE.MathUtils.clamp(.95 * (pitch + lift) - ski.position.x * lean, -.13, .13);
        ski.rotation.x = -(pitch + lift);
        ski.rotation.z = -lean;
      }
    },
    setBraking(braking) {
      matTail.color.setHex(braking ? 0xff2a1a : 0x7a1008);
    },
    setHeadlight(on) {
      matLamp.color.setHex(on ? 0xfff0d7 : 0x525a60);
      matLamp.emissiveIntensity = on ? 2 : 0;
      for (const beam of headlights) beam.visible = Boolean(on);
    },
    stepMotion(dt = 0.016, speed = 0) {
      if (dt <= 0) return;
      spray.update(dt, speed);
      animTime += dt;
      trackOffset = (trackOffset + speed * dt) % track.length;
      for (const w of wheels) w.mesh.rotation.x += (speed * dt) / w.r;
      updateLugs();
      const vib = 0.0012 + Math.min(Math.abs(speed) / MAX_SPEED_MPS, 1) * 0.0018;
      chassis.position.y = suspensionHeight + (Math.sin(animTime * 55) + 0.6 * Math.sin(animTime * 31)) * vib;
    },
    dispose() {
      proArms.dispose();
      spray.dispose();
      root.removeFromParent();
      for (const beam of headlights) beam.dispose();
      const geometries = new Set();
      const materials = new Set();
      root.traverse(part => {
        if (part.geometry) geometries.add(part.geometry);
        if (part.material) materials.add(part.material);
      });
      lugs.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

export function snowmobileTurn(steer, speed, lift = 0) {
  return steer * speed * Math.cos(lift) / (2.7 + .075 * speed * speed);
}

// Follow the supporting ground plane instead of driving level through snow hills.
// Used by both local and remote models; the relay protocol does not change.
export function alignSnowmobileToGround(root, world, x, z, yaw, dt=0) {
  const h=world.vehicleSurfaceHeight??world.surfaceHeight,fx=Math.sin(yaw),fz=Math.cos(yaw);
  const front=h(x+fx*1.25,z+fz*1.25),rear=h(x-fx*1.25,z-fz*1.25);
  const right=h(x+fz*.62,z-fx*.62),left=h(x-fz*.62,z+fx*.62);
  // A soft suspension averages the long skis and track, rather than snapping
  // the complete model onto the highest point of a loose pile every frame.
  const targetY=h(x,z)*.35+(front+rear)*.20+(right+left)*.125;
  const targetPitch=THREE.MathUtils.clamp(-Math.atan2(front-rear,2.50),-.42,.42);
  const targetRoll=THREE.MathUtils.clamp(Math.atan2(right-left,1.24),-.32,.32);
  const blend=dt>0&&root.userData.snowSuspensionReady;
  const y=blend?THREE.MathUtils.damp(root.position.y,targetY,12,dt):targetY;
  const pitch=blend?THREE.MathUtils.damp(root.rotation.x,targetPitch,7,dt):targetPitch;
  const roll=blend?THREE.MathUtils.damp(root.rotation.z,targetRoll,7,dt):targetRoll;
  root.position.set(x,y,z);
  root.rotation.set(pitch,yaw,roll,'YXZ');
  root.userData.snowSuspensionReady=true;
}

export function createSnowmobile(scene, world, spawn) {
  const model = createSnowmobileModel(scene, { illuminate: true });
  model.root.name = 'Snowmobile rental';
  const parked = world.getParkingSpot(0);
  const forward = new THREE.Vector3(0, 0, 1);
  const velocity = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const position = model.root.position;
  let riding = false;
  let yaw = 0;
  let speed = 0;
  let steering = 0;
  let lean = 0;
  let pitch = 0;
  let headlight = true;
  let admin = false, wheelieHeld = false, wheelieAngle = 0;
  
  function updatePose(dt=0) {
    alignSnowmobileToGround(model.root,world,position.x,position.z,yaw,dt);
    model.getHitch(hitch);
    model.setSteer(steering);
    model.setSuspension(lean, pitch, wheelieAngle);
  }

  function reset() {
    riding = false;
    model.setRiderVisible(false);
    headlight = true;
    model.setHeadlight(headlight);
    model.setBraking(false);
    yaw = world.parkingYaw;
    speed = steering = lean = pitch = wheelieAngle = 0;
    wheelieHeld = false;
    position.copy(parked);
    model.clearSpray();
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    velocity.set(0, 0, 0);
    updatePose();
    model.stepMotion(0.016, 0);
  }

  function inRange(player) {
    return Math.hypot(player.x - position.x, player.z - position.z) <= MOUNT_RANGE &&
      world.canWalkPath(player.x, player.z, position.x, position.z);
  }

  function toggle(player) {
    if (riding) {
      if (velocity.lengthSq() > 2) return 'moving';
      for (const [side, along] of [[1.40, -0.47], [-1.40, -0.47], [0, -2.16], [0, 2.16]]) {
        const x = position.x + forward.z * side + forward.x * along;
        const z = position.z - forward.x * side + forward.z * along;
        if (!world.canWalkPath(position.x, position.z, x, z)) continue;
        player.set(x, world.surfaceHeight(x, z), z);
        riding = false;
        model.setRiderVisible(false);
        model.setBraking(false);
        return 'dismounted';
      }
      return 'blocked';
    }
    if (!inRange(player)) return 'far';
    riding = true;
    model.setRiderVisible(true);
    return 'mounted';
  }

  function update(dt, { throttle = 0, steer = 0, brake = false } = {}) {
    if (dt <= 0) return;
    throttle = riding ? THREE.MathUtils.clamp(throttle, -1, 1) : 0;
    steer = riding ? THREE.MathUtils.clamp(steer, -1, 1) : 0;
    brake ||= !riding;
    steering = THREE.MathUtils.damp(steering, steer, 8, dt);

    const oldSpeed = speed;
    const snowFactor=world.travelFactor?.(position.x,position.z,true)??1;
    const maximumSpeed = (admin ? 200 / 3.6 : MAX_SPEED_MPS)*snowFactor;
    const speedRatio = Math.min(1, Math.abs(speed) / MAX_SPEED_MPS);
    const braking = brake || throttle * speed < -0.7;
    model.setBraking(riding && braking);

    const resistance = braking ? 4.6 : throttle ? 0.36 : 0.57;
    const acceleration = braking ? 0 : (throttle >= 0 ? (admin ? 24 : 11.5) : 4.5) * throttle * snowFactor;
    speed = THREE.MathUtils.clamp(
      speed * Math.exp(-resistance * dt) + acceleration * dt,
      MAX_REVERSE_MPS*snowFactor,
      maximumSpeed,
    );
    if (Math.abs(speed) < 0.025 && !throttle) speed = 0;

    // Limit lateral acceleration at speed and reduce steering as the skis lift.
    const turn = snowmobileTurn(steering, speed, wheelieAngle);
    const headingChange = -turn * dt;
    const nextYaw = yaw + headingChange;
    forward.set(Math.sin(nextYaw), 0, Math.cos(nextYaw));

    const along = velocity.dot(forward);
    velocity.addScaledVector(forward, -along).multiplyScalar(Math.exp(-(braking ? 4.2 : 5.2 - 1.4 * speedRatio) * dt));
    velocity.addScaledVector(forward, speed);
    velocity.clampLength(0, maximumSpeed);
    if (velocity.lengthSq() < 0.0006) velocity.set(0, 0, 0);

    const x = position.x + velocity.x * dt;
    const z = position.z + velocity.z * dt;
    const travel = world.advanceFootprint(
      position.x, position.z, x, z,
      VEHICLE_HALF_WIDTH, VEHICLE_HALF_DEPTH, yaw, headingChange,
    );
    position.x = THREE.MathUtils.lerp(position.x, x, travel);
    position.z = THREE.MathUtils.lerp(position.z, z, travel);
    yaw += headingChange * travel;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (travel < 1) {
      speed = 0;
      velocity.set(0, 0, 0);
    }

    lean = THREE.MathUtils.damp(lean, THREE.MathUtils.clamp(turn * speed * 0.012, -0.14, 0.14), 7, dt);
    pitch = THREE.MathUtils.damp(pitch + wheelieAngle, THREE.MathUtils.clamp(((oldSpeed - speed) / dt) * 0.004, -0.055, 0.055), 7, dt);
    wheelieAngle = THREE.MathUtils.damp(wheelieAngle,
      admin && riding && wheelieHeld && speed > 2 && !braking ? 70 * Math.PI / 180 : 0, 3.2, dt);
    pitch = Math.max(-70*Math.PI/180, pitch - wheelieAngle);
    updatePose(dt);
    model.stepMotion(dt, speed);
  }

  reset();
  return {
    position,
    forward,
    hitch,
    inRange,
    toggle,
    update,
    reset,
    setAdmin(value) { admin = value === true; if (!admin) {wheelieHeld = false; speed = Math.min(speed, MAX_SPEED_MPS);} },
    setWheelie(value) { wheelieHeld = admin && value === true; },
    toggleHeadlight() {
      headlight = !headlight;
      model.setHeadlight(headlight);
      return headlight;
    },
    setHeadlight: model.setHeadlight,
    get headlight() { return headlight; },
    get riding() { return riding; },
    parkAt(spot) {
      position.copy(spot);
      yaw = world.parkingYaw;
      forward.set(Math.sin(yaw), 0, Math.cos(yaw));
      updatePose();
    },
    get yaw() { return yaw; },
    get speed() { return speed; },
    getDriverPosition: model.getDriverPosition,
    getDriverEyePosition: model.getDriverEyePosition,
    setSkins:model.setSkins,
    getSnapshot() { return { x: position.x, y: position.y, z: position.z, yaw, steer: steering, speed, headlight, pitch: -wheelieAngle }; },
  };
}

