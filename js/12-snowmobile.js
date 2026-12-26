import { updateParkedModel } from './66-mobile.js';
import { fitArms } from './54-fisherman.js?v=mobile1';
import { sledStyle } from './48-skins.js?v=career1';
import { SKI_X, SKI_Z, TRACK_WIDTH, skiYaw, sampleSnowmobileSupport } from './60-snowmobile-contact.js?v=fix2';
import { MAX_SPEED, createDriveState, stepDrive, steeringGrip, steeringRate, approachSteering } from './59-snowmobile-dynamics.js?v=guide1';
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
const MAX_SPEED_MPS = MAX_SPEED;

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
    bevelSegments: 2,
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
    b.cyl(r, r, w, 24, tire, [s * x, 0, 0], [0, 0, side]);
    b.cyl(r * 0.58, r * 0.58, w + 0.012, 16, C.DARK2, [s * x, 0, 0], [0, 0, side]);
    b.cyl(r*.37,r*.37,w+.020,14,C.METAL,[s*x,0,0],[0,0,side]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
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

// Rounded, continuous longitudinal shell instead of a prism with beveled corners.
// Hermite interpolation preserves the silhouette while removing faceted transitions.
function loft(sections, exponent = .65, radial = 24, subdivisions = 4) {
  const pos = [], indices = [];
  const curve = (i, k, t) => {
    const a=sections[i][k], b=sections[i+1][k];
    const m0=(b-sections[Math.max(0,i-1)][k])*.5;
    const m1=(sections[Math.min(sections.length-1,i+2)][k]-a)*.5;
    return (2*t*t*t-3*t*t+1)*a+(t*t*t-2*t*t+t)*m0+(-2*t*t*t+3*t*t)*b+(t*t*t-t*t)*m1;
  };
  const n=(sections.length-1)*subdivisions;
  for(let j=0;j<=n;j++){
    const i=Math.min(sections.length-2,Math.floor(j/subdivisions)), t=j/subdivisions-i;
    const z=THREE.MathUtils.lerp(sections[i][0],sections[i+1][0],t);
    const w=Math.max(.006,curve(i,1,t)), bot=curve(i,2,t), top=curve(i,3,t);
    for(let k=0;k<radial;k++){
      const a=k/radial*Math.PI*2, x=Math.sin(a), y=Math.cos(a);
      pos.push(w*Math.sign(x)*Math.pow(Math.abs(x),exponent),
        (bot+top)*.5+(top-bot)*.5*Math.sign(y)*Math.pow(Math.abs(y),exponent),z);
    }
  }
  for(let j=0;j<n;j++)for(let k=0;k<radial;k++){
    const a=j*radial+k,b=j*radial+(k+1)%radial,c=a+radial,d=b+radial;
    indices.push(a,c,b,b,c,d);
  }
  for(const end of [0,n]){
    const s=sections[end===0?0:sections.length-1], center=pos.length/3;
    pos.push(0,(s[2]+s[3])*.5,s[0]);
    for(let k=0;k<radial;k++){
      const a=end*radial+k,b=end*radial+(k+1)%radial;
      if(end===0) indices.push(center,a,b); else indices.push(center,b,a);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function tubePath(points, radius, color, builder, segments=14) {
  const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  builder.geo(new THREE.TubeGeometry(path,segments,radius,6,false),color);
}
function glowTexture(){
  const n=32,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=Math.hypot((x+.5-n/2)/(n/2),(y+.5-n/2)/(n/2));
    const i=(y*n+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*Math.pow(Math.max(0,1-r),2));
  }
  const map=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  map.needsUpdate=true;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;
  return map;
}

// Snow stays in world space after it leaves the track. One draw call per moving sled.
function createTrackSpray(scene, root) {
  const capacity = 112;
  const age=new Float32Array(capacity);
  const sprite=glowTexture();
  const xyz = new Float32Array(capacity * 3);
  const velocity = new Float32Array(xyz.length);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const material = new THREE.PointsMaterial({
    color: 0xe7f0fa, map:sprite,size: .092, transparent: true, opacity: .72, depthWrite: false,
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
  function update(dt, speed, {ice=false,factor=1,braking=false,ground}={}) {
    const p = root.position;
    if (previous.distanceToSquared(p) > 36) clear();
    for (let i = count - 1; i >= 0; --i) {
      const k = i * 3;
      velocity[k+1] -= 9.81 * dt;
      for (let j = k; j < k + 3; j++) xyz[j] += velocity[j] * dt;
      age[i]-=dt;
      if (age[i]<=0 || xyz[k+1] < (ground?.(xyz[k],xyz[k+2])??(p.y-.45))) {
        const last = --count * 3;
        xyz.copyWithin(k, last, last + 3);
        velocity.copyWithin(k, last, last + 3);
        age[i]=age[count];
      }
    }
    const power = THREE.MathUtils.clamp((Math.abs(speed) - .8) / 16, 0, 1);
    const sign=speed<0?-1:1, density=ice?.14:factor<.9?1:.40;
    const sx = Math.sin(root.rotation.y), sz = Math.cos(root.rotation.y);
    pending += Math.min(dt, .08) * (power > 0 ? (20 + power * 115)*(braking?1.35:1)*density : 0);
    const n = Math.min(capacity - count, Math.floor(pending));
    pending %= 1;
    for (let i = 0; i < n; i++) {
      const k = count * 3,t=Math.random();age[count++]=.45+Math.random()*.48;
      const side = (Math.random() - .5) * .38;
      const spread = side * (4 + power * 7);
      const kick = 1 + Math.random() * 4 * power;
      xyz[k] = THREE.MathUtils.lerp(previous.x, p.x, t) - sx * (sign>0?1.18:.25) + sz * side;
      xyz[k+1] = p.y + .14;
      xyz[k+2] = THREE.MathUtils.lerp(previous.z, p.z, t) - sz * (sign>0?1.18:.25) - sx * side;
      velocity[k] = sz * spread - sx * kick*sign;
      velocity[k+1] = .45 + Math.random() * (1 + power * 1.55);
      velocity[k+2] = -sx * spread - sz * kick*sign;
    }
    previous.copy(p);
    flakes.visible = count > 0;
    geometry.setDrawRange(0, count);
    if (count) positions.needsUpdate = true;
  }
  return { update, clear, dispose() {
    flakes.removeFromParent();
    geometry.dispose();
    material.dispose();sprite.dispose();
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
  const matBelt = new THREE.MeshStandardMaterial({ color: 0x15181c, side: THREE.DoubleSide, roughness: .93, metalness: 0 });
  const matLug = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.92, metalness:0 });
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
  // Distinct finishes: painted polymer, brushed mechanical parts, rubber and lenses.
  const matPaint = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.37, metalness:.16});
  const matSeat = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.96, metalness:0});
  const matTail = new THREE.MeshStandardMaterial({color:0x9c110b, emissive:0xff210b, emissiveIntensity:.32, roughness:.22, metalness:.1});
  const matReflect = new THREE.MeshStandardMaterial({color:0xa62a0d, roughness:.34});
  const B=new Builder(), P=new Builder(), Q=new Builder(), L=new Builder(), T=new Builder(), R=new Builder();
  // Tunnel and tapered running boards.
  B.geo(loft([[-1.40,.23,.55,.81],[-1.22,.28,.59,.85],[-.65,.29,.60,.86],
    [-.15,.28,.56,.88],[.22,.24,.39,.78],[.52,.20,.31,.61]],.32,20),C.DARK);
  for(const s of [-1,1]){
    const board=roundedBeam(.30,.048,1.05,.021);
    board.translate(s*.414,.40,-.33);B.geo(board,C.DARK2);
    tubePath([[s*.52,.417,-.86],[s*.57,.422,-.74],[s*.57,.422,.06],[s*.51,.43,.20]],.017,C.METAL,B);
    for(let k=0;k<10;k++){
      const z=-.78+k*.10;
      for(let j=0;j<3;j++) B.box(.073,.010,.025,C.RIDGE,[s*(.32+j*.072),.433,z],[0,s*.13,0]);
    }
    for(const z of [-.7,-.26,.08]) B.between([s*.26,.70,z],[s*.43,.405,z],.019,C.DARK2,8);
    B.box(.016,.040,.17,primary,[s*.562,.425,-.59]);
  }
  // Sleek upper cowl, dark lower belly pan and sculpted side fairings.
  P.geo(loft([[-.30,.15,.65,.87],[-.12,.25,.60,.99],[.12,.295,.58,1.055],
    [.39,.304,.55,1.04],[.72,.277,.51,.94],[1.04,.245,.47,.80],
    [1.24,.19,.47,.70],[1.36,.135,.52,.62]],.70,32,5),primary);
  B.geo(loft([[-.18,.19,.40,.77],[.05,.30,.34,.81],[.35,.344,.32,.78],[.73,.315,.33,.68],
    [1.07,.26,.38,.60],[1.30,.17,.42,.55]],.57,24),secondary);
  tubePath([[0,1.052,.20],[0,1.032,.41],[0,.952,.68],[0,.834,.94]],.007,0x35383b,B,14);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const z=.30+i*.084,y=1.006-i*.016,x=s*(.11+i*.003);
      B.box(.070,.010,.023,C.BLACK,[x,y,z],[-.18,0,s*.14]);
    }
  }
  // Tapered colored panels with a subtle seam and swept ventilation on both sides.
  for(const s of [-1,1]){
    const seam = [[s*.269,.80,-.04],[s*.305,.788,.16],[s*.313,.735,.44],
      [s*.278,.668,.77],[s*.213,.583,1.18]];
    tubePath(seam,.009,C.BLACK,B);
    tubePath([[s*.272,.83,-.045],[s*.306,.812,.16],[s*.310,.766,.42],
      [s*.276,.701,.70],[s*.246,.639,.91]],.012,accent,P);
    for(let k=0;k<5;k++){
      const z=.14+k*.085;
      const x=s*(.332-.022*(k/4));
      B.box(.017,.117-k*.009,.046,C.BLACK,[x,.648-k*.013,z],[-.35,0,0]);
      B.box(.019,.086-k*.005,.008,C.RIDGE,[x+s*.004,.646-k*.013,z-.019],[-.35,0,0]);
    }
    // Side bumper and small non-emitting reflector.
    tubePath([[s*.19,.45,1.39],[s*.28,.43,1.25],[s*.31,.42,1.04]],.025,C.DARK,B,10);
    B.box(.015,.028,.14,0xd18d35,[s*.289,.515,.93],[0,s*.24,0]);
    // Engine vent casing and exhaust tucked into rear side.
    B.cyl(.048,.048,.29,14,C.DARK2,[s*.265,.675,-.63],[Math.PI/2,0,0]);
  }
  // Rounded rider seat and separate stitched trim; preserve the original rider reference.
  Q.geo(loft([[-1.18,.15,.83,.94],[-1.08,.205,.824,1.00],[-.72,.205,.825,.988],
    [-.39,.18,.82,.96],[-.15,.145,.83,.93],[-.06,.105,.85,.90]],.48,24,4),C.SEAT);
  for(const s of [-1,1]){
    tubePath([[s*.144,.91,-1.16],[s*.199,.936,-1.03],[s*.204,.928,-.73],
      [s*.178,.91,-.39],[s*.131,.901,-.14]],.006,0x535961,Q);
    for(let k=0;k<7;k++){
      const z=-1.05+k*.126;
      Q.between([s*.142,.985-(k/6)*.035,z],[s*.025,.992-(k/6)*.034,z-.013],.0025,0x35383d,5);
    }
  }
  // Rear carry rack, bumper, and flexible snow flap.
  for(const s of [-1,1]){
    tubePath([[s*.20,.865,-1.10],[s*.23,.895,-1.20],[s*.23,.905,-1.39],[s*.17,.905,-1.44]],.018,C.METAL,B);
    tubePath([[s*.24,.65,-1.19],[s*.25,.65,-1.43],[s*.17,.65,-1.48]],.022,C.DARK,B);
  }
  B.between([-.17,.905,-1.44],[.17,.905,-1.44],.018,C.METAL,10);
  B.between([-.17,.65,-1.48],[.17,.65,-1.48],.022,C.DARK,10);
  for(let i=0;i<3;i++)B.between([-.20,.90,-1.22-i*.075],[.20,.90,-1.22-i*.075],.010,C.METAL,8);
  const flap=roundedBeam(.456,.33,.024,.026);flap.rotateX(.21);flap.translate(0,.363,-1.355);Q.geo(flap,C.GRIP);
  for(const s of [-1,1])B.cyl(.012,.012,.014,8,C.METAL,[s*.16,.51,-1.38],[Math.PI/2,0,0]);
  // Rear LED housing sits behind the body, above the flap and beneath the rack.
  B.geo(roundedBeam(.408,.105,.065,.037).translate(0,.763,-1.416),C.BLACK);
  T.geo(roundedBeam(.356,.067,.020,.023).translate(0,.766,-1.455),0xffffff);
  for(const s of [-1,1])R.geo(roundedBeam(.066,.030,.012,.009).translate(s*.152,.588,-1.438),0xffffff);
  // Nose bumper and integrated twin horizontal LED modules.
  tubePath([[-.20,.449,1.31],[-.17,.451,1.43],[0,.454,1.47],[.17,.451,1.43],[.20,.449,1.31]],.024,C.DARK,B,18);
  const yl=.626,zl=1.328;
  for(const s of [-1,1]){
    const housing=roundedBeam(.211,.108,.068,.035);
    housing.rotateY(s*.24);housing.rotateX(-.07);housing.translate(s*.110,yl,zl);B.geo(housing,C.BLACK);
    const lens=roundedBeam(.177,.065,.018,.024);
    lens.rotateY(s*.24);lens.rotateX(-.07);lens.translate(s*.110,yl+.004,zl+.039);L.geo(lens,0xffffff);
    const brow=roundedBeam(.176,.013,.018,.005);
    brow.rotateY(s*.24);brow.translate(s*.111,yl+.052,zl+.024);P.geo(brow,primary);
  }
  // Instrument pod and windscreen support.
  B.geo(roundedBeam(.255,.108,.18,.035).rotateX(-.37).translate(0,1.075,.216),C.BLACK);
  B.geo(roundedBeam(.207,.093,.017,.016).rotateX(.58).translate(0,1.106,.112),0x111f28);
  const headlights=[];
  if(illuminate){
    const configs=options.shadows===false?[[660,66,.31,28,.12]]:[[880,95,.24,39,.12],[115,30,.59,9,.03]];
    for(const [intensity,distance,angle,reach,height] of configs){
      const beam=new THREE.SpotLight(0xffedce,intensity,distance,angle,.74,2);
      beam.position.set(0,yl+.035,zl+.10);beam.target.position.set(0,height,zl+reach);
      beam.castShadow=headlights.length===0&&options.shadows!==false;
      if(beam.castShadow){
        beam.shadow.mapSize.set(1024,1024);beam.shadow.camera.near=.15;beam.shadow.camera.far=distance;
        beam.shadow.bias=-.00015;beam.shadow.normalBias=.025;
      }
      chassis.add(beam,beam.target);headlights.push(beam);
    }
  }
  const bodyMesh=new THREE.Mesh(B.build(),matBody);
  const paintMesh=new THREE.Mesh(P.build(),matPaint);
  const seatMesh=new THREE.Mesh(Q.build(),matSeat);
  for(const m of [bodyMesh,paintMesh,seatMesh]){m.castShadow=true;m.receiveShadow=true;chassis.add(m);}
  const lampMesh=new THREE.Mesh(L.build(),matLamp), tailMesh=new THREE.Mesh(T.build(),matTail);
  chassis.add(lampMesh,tailMesh,new THREE.Mesh(R.build(),matReflect));
  const tailGlowMap=glowTexture();
  const tailGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:tailGlowMap,color:0xff2b0e,opacity:.08,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  tailGlow.position.set(0,.765,-1.474);tailGlow.scale.set(.51,.21,1);chassis.add(tailGlow);
  // A real, distance-bounded red bounce on the snow, not just a painted red rectangle.
  const brakeLight=illuminate?new THREE.PointLight(0xff2108,.14,2.7,2):null;
  if(brakeLight){brakeLight.position.set(0,.70,-1.58);chassis.add(brakeLight);}
  let brakeOn=false, headlightOn=true, lightBudget=true, lampLevel=.32;
  // Curved smoked windshield with rounded silhouette and lower frame.
  const wsGeo=new THREE.PlaneGeometry(.53,.40,20,12);
  const wp=wsGeo.attributes.position;
  for(let i=0;i<wp.count;i++){
    const x=wp.getX(i), y=wp.getY(i), v=(y+.2)/.4;
    const w=1-.19*v;
    wp.setXYZ(i,x*w,y-.06*v*Math.pow(Math.abs(x)/.265,2),-.84*x*x-.055*v*v);
  }
  wsGeo.rotateX(-.43);wsGeo.translate(0,1.222,.285);wsGeo.computeVertexNormals();
  matGlass.color.setHex(0x9bb7c8);matGlass.opacity=.43;
  chassis.add(new THREE.Mesh(wsGeo,matGlass));
  const rim=new Builder();
  tubePath([[-.26,1.042,.307],[-.22,1.05,.348],[0,1.04,.37],[.22,1.05,.348],[.26,1.042,.307]],.012,C.DARK,rim);
  chassis.add(new THREE.Mesh(rim.build(),matBody));

  const trackFrame=new THREE.Group();root.add(trackFrame);
  const BELT_W = TRACK_WIDTH;
  const BELT_T = 0.03;
  const track = buildTrackPath();
  const beltMesh = new THREE.Mesh(buildBeltGeometry(track, BELT_W, BELT_T), matBelt);
  beltMesh.castShadow = true;
  trackFrame.add(beltMesh);

  const lugCount = Math.round(track.length / 0.078);
  const lugBuilder=new Builder();
  for(const s of [-1,1]){
    lugBuilder.box(.183,.037,.036,0x24272b,[s*.113,0,.005],[0,s*.22,0]);
    lugBuilder.box(.045,.024,.048,0x202327,[s*.205,-.004,0]);
  }
  lugBuilder.box(.065,.033,.036,0x303337,[0,0,-.011]);
  const lugs = new THREE.InstancedMesh(lugBuilder.build(), matLug, lugCount);
  lugs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lugs.frustumCulled = false;
  trackFrame.add(lugs);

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
    trackFrame.add(mesh);
    return { mesh, r: cfg.r };
  });

  const rails=new Builder();
  for(const side of [-1,1]){
    const x=side*.205;
    tubePath([[x,.23,-1.13],[x,.075,-.87],[x,.075,.16],[x,.14,.36]],.025,C.METAL,rails,16);
    rails.between([x,.11,-.83],[x,.49,-.55],.024,C.DARK2,10);
    rails.between([x,.11,.08],[x,.47,.30],.024,C.DARK2,10);
    rails.shock([x,.12,-.34],[x,.58,-.91],C.DARK2,accent);
    for(const z of [-.85,-.45,.04])rails.cyl(.021,.021,.022,10,C.METAL,[x,.14,z],[0,0,Math.PI/2]);
  }
  const railsMesh=new THREE.Mesh(rails.build(),matBody);trackFrame.add(railsMesh);
  const K = new Builder();
  K.geo(loft([[-.43,.052,.035,.077],[-.35,.087,.015,.086],
    [.09,.09,.015,.083],[.45,.088,.022,.088],[.68,.083,.061,.132],
    [.84,.07,.155,.235],[.95,.028,.245,.29]],.42,20,4),secondary);
  K.geo(loft([[-.35,.044,.014,.032],[.32,.046,.014,.032],[.60,.036,.035,.055],
    [.81,.025,.13,.16]],.46,12,3),C.BLACK);
  K.box(.028,.028,.92,C.METAL,[0,.024,.10]);
  K.geo(roundedBeam(.125,.095,.20,.034).translate(0,.116,0),C.DARK2);
  K.between([0,.12,0],[0,.46,0],.031,C.METAL,12);
  K.between([0,.31,0],[0,.31,-.14],.016,C.METAL,8);
  tubePath([[-.024,.083,.38],[-.028,.24,.58],[0,.31,.78],[.028,.283,.89],[.024,.245,.92]],.022,primary,K,18);
  const skiGeo = K.build();

  const skiL = new THREE.Group();
  skiL.name = 'skiLeft';
  skiL.position.set(SKI_X, 0, SKI_Z);
  const skiR = new THREE.Group();
  skiR.name = 'skiRight';
  skiR.position.set(-SKI_X, 0, SKI_Z);
  const skiMeshL = new THREE.Mesh(skiGeo, matBody);
  const skiMeshR = new THREE.Mesh(skiGeo, matBody);
  skiMeshL.castShadow = true;
  skiMeshR.castShadow = true;
  skiL.add(skiMeshL);
  skiR.add(skiMeshR);
  chassis.add(skiL, skiR);

  // Visible A-arms and coil-over shocks follow the ski spindles.
  const linkMaterial=new THREE.MeshStandardMaterial({color:0x9ca7b0,roughness:.43,metalness:.48});
  const rodGeometry=new THREE.CylinderGeometry(1,1,1,10);
  const coil=new Builder();
  coil.cyl(.034,.034,.42,12,0x444b53,[0,-.17,0]);
  coil.cyl(.014,.014,.61,10,C.METAL,[0,.15,0]);
  coil.cyl(.055,.055,.025,14,C.DARK,[0,-.31,0]);
  coil.cyl(.055,.055,.025,14,C.DARK,[0,.29,0]);
  const helix=[];
  for(let i=0;i<=75;i++){
    const t=i/75,a=t*2*Math.PI*7;
    helix.push([.045*Math.cos(a),-.295+.575*t,.045*Math.sin(a)]);
  }
  tubePath(helix,.009,accent,coil,76);
  const shockGeo=coil.build();
  const links=[];
  for(const ski of [skiL,skiR]){
    const s=Math.sign(ski.position.x);
    const specs=[
      [[s*.16,.58,.71],[0,.43,0],.021],
      [[s*.16,.58,1.08],[0,.43,0],.021],
      [[s*.16,.30,.67],[0,.145,0],.023],
      [[s*.16,.30,1.10],[0,.145,0],.023],
      [[s*.11,.48,.60],[0,.31,-.13],.012],
      [[s*.20,.79,.87],[0,.22,.02],0],
    ];
    for(const [a,b,r] of specs){
      const mesh=new THREE.Mesh(r?rodGeometry:shockGeo,r?linkMaterial:matBody);
      chassis.add(mesh);mesh.castShadow=true;
      links.push({ski,a:new THREE.Vector3(...a),b:new THREE.Vector3(...b),r,mesh});
    }
  }
  const linkEnd=new THREE.Vector3(), linkDir=new THREE.Vector3();
  function updateLinks(){
    for(const {ski,a,b,r,mesh} of links){
      linkEnd.copy(b).applyEuler(ski.rotation).add(ski.position);
      linkDir.copy(linkEnd).sub(a);
      mesh.position.copy(a).addScaledVector(linkDir,.5);
      const len=linkDir.length();
      mesh.scale.set(r||1,len,r||1);
      mesh.quaternion.setFromUnitVectors(UP,linkDir.normalize());
    }
  }
  updateLinks();

  const S = new Builder();
  S.between([0, -0.12, 0], [0, 0.15, 0], 0.022, C.METAL, 8);
  S.between([-0.28, 0.16, 0], [0.28, 0.16, 0], 0.016, C.METAL, 8);
  S.box(0.18, 0.07, 0.06, secondary, [0, 0.19, 0.01]);
  S.box(0.10, 0.012, 0.062, primary, [0, 0.227, 0.01]);
  for (const s of [-1, 1]) {
    S.between([s * 0.28, 0.16, 0], [s * 0.34, 0.19, -0.10], 0.016, C.METAL, 8);
    S.between([s * 0.30, 0.17, -0.03], [s * 0.35, 0.195, -0.12], 0.024, C.GRIP, 8);
    const guard=roundedBeam(.106,.099,.022,.025);
    guard.rotateY(s*.17);guard.translate(s*.335,.22,.023);S.geo(guard,secondary);
    for(let i=0;i<5;i++){
      const c=[s*(.302+i*.010),.175+i*.004,-.043-i*.017];
      S.cyl(.026,.026,.008,10,C.DARK2,c,[Math.PI/2+.24,0,s*.53]);
    }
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
  // Articulated brake lever, independent from throttle.
  const leverBuilder=new Builder();
  tubePath([[0,0,0],[.045,.007,-.009],[.092,.005,-.026],[.115,.003,-.036]],.007,C.METAL,leverBuilder,12);
  const brakeLever=new THREE.Mesh(leverBuilder.build(),matBody);
  brakeLever.position.set(-.31,.185,.021);bars.add(brakeLever);
  let speedCanvas=null,speedTexture=null,speedContext=null,lastDisplay=-1;
  if(options.shadows!==false&&typeof document!=='undefined'){
    speedCanvas=document.createElement('canvas');speedCanvas.width=192;speedCanvas.height=96;
    speedContext=speedCanvas.getContext('2d');
    speedTexture=new THREE.CanvasTexture(speedCanvas);speedTexture.colorSpace=THREE.SRGBColorSpace;
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(.176,.086),
      new THREE.MeshBasicMaterial({map:speedTexture,side:THREE.DoubleSide}));
    screen.rotation.x=.58;screen.rotation.y=Math.PI;screen.position.set(0,1.106,.102);
    chassis.add(screen);
  }
  function displaySpeed(speed){
    if(!speedContext)return;
    const kmh=Math.round(Math.abs(speed)*3.6),key=kmh+(speed<-.06?1000:0);
    if(lastDisplay===key)return;lastDisplay=key;
    speedContext.fillStyle='#13262d';speedContext.fillRect(0,0,192,96);
    speedContext.fillStyle='#8cddf4';speedContext.font='bold 54px monospace';speedContext.textAlign='center';
    speedContext.fillText(String(kmh).padStart(2,'0'),96,59);
    speedContext.font='17px monospace';speedContext.fillText(speed<-.06?'R  km/h':'km/h',96,83);
    speedTexture.needsUpdate=true;
  }
  displaySpeed(0);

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
  const dress=sledStyle(chassis,bodyMesh,skiGeo,bars,coat,primary,secondary,accent,[paintMesh,shockGeo,railsMesh]);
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
  let animTime = 0, armRefreshTime=0;
  const spray = createTrackSpray(scene, root);
  let suspensionHeight = 0, lastSteer=Infinity, lastSkin='', poseLean=0,posePitch=0,poseLift=0;
  function updateLamp(dt){
    const target=brakeOn?4.8:headlightOn?.32:.075;
    lampLevel=brakeOn?target:THREE.MathUtils.damp(lampLevel,target,18,dt);
    matTail.emissiveIntensity=lampLevel;matTail.color.setHex(brakeOn?0xd92313:0x9c110b);
    tailGlow.material.opacity=brakeOn?.42:headlightOn?.09:.015;
    if(brakeLight){brakeLight.intensity=brakeOn?5.4:headlightOn?.24:0; brakeLight.visible=lightBudget&&brakeLight.intensity>0;}
    brakeLever.rotation.y=THREE.MathUtils.damp(brakeLever.rotation.y,brakeOn?-.39:0,14,dt);
  }

  return {
    root,
    setSkins(skins,color) {
      const key=[skins?.[0]||0,skins?.[2]||0,color||0].join(':');
      if(key===lastSkin)return;lastSkin=key;
      dress(skins,color);
      specialSuit=Boolean(skins?.[2]);
      for(const o of originals) o.visible=true;
      updateRiderArms();
    },
    clearSpray: spray.clear,
    setRiderVisible(visible) {
      riderArms.visible = visible;
      if(visible)updateRiderArms();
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
      value=THREE.MathUtils.clamp(Number(value)||0,-1,1);
      if(Math.abs(value-lastSteer)<.001)return;
      lastSteer=value;
      bars.rotation.y=-value*.58;
      if(riderArms.visible)updateRiderArms();
      skiL.rotation.y=skiYaw(value,1);
      skiR.rotation.y=skiYaw(value,-1);
      updateLinks();
    },
    setSuspension(lean,pitch,lift=0) {
      if(Math.abs(lean-poseLean)+Math.abs(pitch-posePitch)+Math.abs(lift-poseLift)<.00015)return;
      poseLean=lean;posePitch=pitch;poseLift=lift;
      chassis.rotation.z=lean;chassis.rotation.x=pitch;
      suspensionHeight=.8*Math.sin(lift);
      chassis.position.z=-.8+.8*Math.cos(lift);
      for(const ski of [skiL,skiR]){
        ski.position.y=THREE.MathUtils.clamp(.95*(pitch+lift)-ski.position.x*lean,-.17,.17);
        ski.rotation.x=-(pitch+lift);
        ski.rotation.z=-lean;
      }
      // Track stays on its support plane while the sprung chassis pitches and rolls.
      updateLinks();
    },
    setBraking(braking) {
      brakeOn=Boolean(braking);
      if(brakeOn)updateLamp(0);
    },
    setHeadlight(on) {
      headlightOn=Boolean(on);
      matLamp.color.setHex(headlightOn?0xfff0d7:0x56606b);
      matLamp.emissiveIntensity=headlightOn?2.1:0;
      for(const beam of headlights)beam.visible=headlightOn&&lightBudget;
    },
    setLightBudget(on) {
      lightBudget=Boolean(on);
      for(const beam of headlights)beam.visible=headlightOn&&lightBudget;
      if(brakeLight)brakeLight.visible=lightBudget&&brakeLight.intensity>0;
    },
    stepMotion(dt=.016,speed=0,surface={}) {
      if(dt<=0)return;
      spray.update(dt,speed,{...surface,braking:brakeOn});
      animTime+=dt;
      if(riderArms.visible&&!specialSuit&&animTime>=armRefreshTime&&originals[0]?.visible){armRefreshTime=animTime+.35;updateRiderArms();}
      if(Math.abs(speed)>.025){
        trackOffset=(trackOffset+speed*dt)%track.length;
        for(const w of wheels)w.mesh.rotation.x=(w.mesh.rotation.x+speed*dt/w.r)%(Math.PI*2);
        updateLugs();
      }
      const vib=Math.min(Math.abs(speed)/MAX_SPEED_MPS,1)*.0011;
      chassis.position.y=suspensionHeight+(Math.sin(animTime*49)+.45*Math.sin(animTime*29))*vib;
      updateLamp(dt);displaySpeed(speed);
    },
    dispose() {
      proArms.dispose();
      spray.dispose();
      root.removeFromParent();
      for (const beam of headlights) beam.dispose();
      brakeLight?.dispose();tailGlowMap.dispose();speedTexture?.dispose();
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

export function snowmobileTurn(steer, speed, lift = 0, grip = 1) {
  return steeringRate(steer,speed,lift,grip);
}

// Follow the supporting ground plane instead of driving level through snow hills.
// Used by both local and remote models; the relay protocol does not change.
export function alignSnowmobileToGround(root, world, x, z, yaw, dt=0, steer=0) {
  const support=sampleSnowmobileSupport(world.vehicleSurfaceHeight??world.surfaceHeight,x,z,yaw,steer);
  const blend=dt>0&&root.userData.snowSuspensionReady;
  const y=blend?THREE.MathUtils.damp(root.position.y,support.y,support.y>root.position.y?15:9,dt):support.y;
  const pitch=blend?THREE.MathUtils.damp(root.rotation.x,support.pitch,8,dt):support.pitch;
  const roll=blend?THREE.MathUtils.damp(root.rotation.z,support.roll,4.8,dt):support.roll;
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
  const seatCamera = new THREE.Vector3();
  const position = model.root.position;
  let riding = false;
  let yaw = 0;
  let speed = 0;
  const drive=createDriveState();
  let steering = 0;
  let lean = 0;
  let pitch = 0;
  let headlight = true;
  let edition=null,currentSkins;
  let admin = false, wheelieHeld = false, wheelieAngle = 0;
  
  function updatePose(dt=0) {
    alignSnowmobileToGround(model.root,world,position.x,position.z,yaw,dt,steering);
    model.setSteer(steering);
    model.setSuspension(lean, pitch-wheelieAngle, wheelieAngle);
    model.getHitch(hitch);
  }

  function reset() {
    riding = false;
    model.setRiderVisible(false);
    headlight = true;
    model.setHeadlight(headlight);
    model.setBraking(false);
    yaw = world.parkingYaw;
    speed = steering = lean = pitch = wheelieAngle = 0;
    Object.assign(drive,createDriveState());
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
      if (Math.abs(speed)>.38 || velocity.lengthSq()>.25) return 'moving';
      for (const [side, along] of [[1.40, -0.47], [-1.40, -0.47], [0, -2.16], [0, 2.16]]) {
        const x = position.x + forward.z * side + forward.x * along;
        const z = position.z - forward.x * side + forward.z * along;
        if (!world.canWalkPath(position.x, position.z, x, z)) continue;
        player.set(x, world.surfaceHeight(x, z), z);
        riding = false;
        speed=0;velocity.set(0,0,0);Object.assign(drive,createDriveState());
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

  function update(dt,{throttle=0,steer=0,brake=false,towing=false}={}) {
    if(dt<=0)return;
    const ground=world.vehicleSurfaceHeight??world.surfaceHeight;
    if(!riding){
      lean=THREE.MathUtils.damp(lean,0,4,dt);
      pitch=THREE.MathUtils.damp(pitch,0,5,dt);
      steering=THREE.MathUtils.damp(steering,0,5,dt);
      wheelieAngle=THREE.MathUtils.damp(wheelieAngle,0,4,dt);
      model.setSuspension(lean,pitch-wheelieAngle,wheelieAngle);
      model.setSteer(steering);model.setBraking(false);
      model.stepMotion(dt,0,{ground});return;
    }
    dt=Math.min(.10,dt);
    throttle=THREE.MathUtils.clamp(throttle,-1,1);
    steer=THREE.MathUtils.clamp(steer,-1,1);
    const oldSpeed=speed;
    let turn=0,ice=false,factor=1;
    const steps=Math.max(1,Math.ceil(dt*60)),sub=dt/steps;
    for(let i=0;i<steps;i++){
      factor=world.travelFactor?.(position.x,position.z,true)??1;
      ice=world.isIce?.(position.x,position.z)??false;
      const grip=steeringGrip(ice,factor);
      stepDrive(drive,sub,{throttle,brake},{ice,factor,admin,towing,model:edition});
      speed=drive.speed;
      steering=approachSteering(steering,steer,speed,sub);
      turn=snowmobileTurn(steering,speed,wheelieAngle,grip);
      const headingChange=-turn*sub;
      const nextYaw=yaw+headingChange;
      forward.set(Math.sin(nextYaw),0,Math.cos(nextYaw));
      const along=velocity.dot(forward);
      // Limited lateral grip means the sled drifts a little on ice rather than snapping sideways.
      velocity.addScaledVector(forward,-along).multiplyScalar(Math.exp(-(ice?3.5:7.2)*sub));
      velocity.addScaledVector(forward,speed);
      if(Math.abs(speed)<.025)velocity.multiplyScalar(Math.exp(-8*sub));
      if(velocity.lengthSq()<.0006)velocity.set(0,0,0);
      const x=position.x+velocity.x*sub,z=position.z+velocity.z*sub;
      const travel=world.advanceFootprint(position.x,position.z,x,z,
        VEHICLE_HALF_WIDTH,VEHICLE_HALF_DEPTH,yaw,headingChange);
      position.x=THREE.MathUtils.lerp(position.x,x,travel);
      position.z=THREE.MathUtils.lerp(position.z,z,travel);
      yaw=Math.atan2(Math.sin(yaw+headingChange*travel),Math.cos(yaw+headingChange*travel));
      if(travel<.999){speed=drive.speed=0;velocity.set(0,0,0);break;}
    }
    forward.set(Math.sin(yaw),0,Math.cos(yaw));
    model.setBraking(drive.brake);
    lean=THREE.MathUtils.damp(lean,THREE.MathUtils.clamp(turn*speed*.022,-.15,.15),5.4,dt);
    const acceleration=(Math.abs(speed)-Math.abs(oldSpeed))/dt;
    pitch=THREE.MathUtils.damp(pitch,THREE.MathUtils.clamp(-acceleration*.016,-.075,.085),5.8,dt);
    wheelieAngle=THREE.MathUtils.damp(wheelieAngle,
      admin&&wheelieHeld&&speed>2&&!drive.brake?70*Math.PI/180:0,3.2,dt);
    updatePose(dt);
    model.stepMotion(dt,speed,{ice,factor,ground});
  }

  reset();
  return {
    position,
    updateVisibility(camera) { updateParkedModel(model.root, camera); },
    forward,
    hitch,
    inRange,
    toggle,
    update,
    reset,
    setEdition(value) { edition=value;model.setSkins(currentSkins,edition?.color); },
    setAdmin(value) { admin = value === true; if (!admin) {wheelieHeld = false; speed = drive.speed = Math.min(speed, edition ? edition.kmh/3.6 : MAX_SPEED_MPS);} },
    setWheelie(value) { wheelieHeld = admin && value === true; },
    toggleHeadlight() {
      headlight = !headlight;
      model.setHeadlight(headlight);
      return headlight;
    },
    setHeadlight: model.setHeadlight,
    get headlight() { return headlight; },
    get riding() { return riding; },
    parkAt(spot,heading=world.parkingYaw) {
      position.copy(spot);
      speed=steering=lean=pitch=wheelieAngle=0;Object.assign(drive,createDriveState());velocity.set(0,0,0);model.clearSpray();
      yaw = heading;
      forward.set(Math.sin(yaw), 0, Math.cos(yaw));
      updatePose();
    },
    get yaw() { return yaw; },
    get speed() { return speed; },
    get steer() { return steering; },
    get throttle() {return drive.brake?0:drive.power;},
    get eyeRoll(){return THREE.MathUtils.clamp((model.root.rotation.z+lean)*.36,-.085,.085);},
    getDriverPosition: model.getDriverPosition,
    getDriverEyePosition(out) {
      model.getDriverEyePosition(out);
      if(wheelieAngle<.1){
        model.getDriverPosition(seatCamera);
        out.x=THREE.MathUtils.lerp(seatCamera.x,out.x,.40);
        out.z=THREE.MathUtils.lerp(seatCamera.z,out.z,.40);
      }
      return out;
    },
    setSkins(skins){currentSkins=skins;model.setSkins(skins,edition?.color);},
    getSnapshot() { return { x: position.x, y: position.y, z: position.z, yaw, steer: steering, speed, headlight, brake: riding&&drive.brake, pitch: -wheelieAngle }; },
  };
}


