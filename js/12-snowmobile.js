import {runningGear} from './107-weather-effects.js';
import {frost} from './106-winter.js';
import { utilityBody,utilityRunner,modernBody,instruments } from './72-snowmobile-body.js?v=fleet1';
import { mobile,updateParkedModel } from './66-mobile.js';
import { fitArms } from './54-fisherman.js?v=lamp12';
import { sledStyle } from './48-skins.js?v=career1';
import { UTILITY, SKI_X, SKI_Z, TRACK_WIDTH, skiYaw, sampleSnowmobileSupport } from './60-snowmobile-contact.js?v=fleet1';
import { MAX_SPEED, createDriveState, stepDrive, steeringGrip, steeringRate, approachSteering, engineRevs } from './59-snowmobile-dynamics.js?v=buran1';
import { createBuranHeadlight } from './98-buran-headlight.js?v=buran1';
import * as THREE from 'three';
import { mergeGeometries } from '../assets/vendor/three-addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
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
  constructor(lite=false) {
    this.lite=lite;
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
    return this.add(new THREE.CylinderGeometry(rt, rb, h, this.lite?Math.max(5,Math.round(seg*.6)):seg, 1), color, pos, rot, scl);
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
    const g = new THREE.CylinderGeometry(r,r,len,this.lite?5:seg,1,true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    const mid = A.add(B).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.parts.push(paint(g, color));
    return this;
  }

  build() {
    const g = mergeGeometries(this.parts, false);
    this.parts.forEach(p => p.dispose());
    this.parts.length = 0;
    return g;
  }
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

let cachedTrack,longTrack;
function buildTrackPath(long=false) {
  const circles = long?[
    {z:-1.216,y:.18,r:.159},{z:-.88,y:.127,r:.127},{z:.192,y:.12,r:.12},
    {z:.478,y:.409,r:.111},
  ]:[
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

function buildBeltGeometry(track, width, thick,M=96) {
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

function wheelGeometry({r,w,x,teeth=0,tire=C.WHEEL},twin,lite) {
  const b=new Builder(lite),rotation=[0,0,Math.PI/2];
  const radius=r>.2?r+.009:r;
  const big=radius>.12;
  const segments=big?(lite?18:28):(lite?10:16);
  const hub=big?0x616973:0x42484f;
  if(twin)x=.322;
  else if(r<.095)x=.153;
  w=Math.min(w,.068);
  b.cyl(.017,.017,2*x,6,0x565e69,[0,0,0],rotation);
  for(const s of [-1,1]){
    if(twin)b.cyl(radius,radius,.064,segments,0x21262a,[s*.106,0,0],rotation);
    b.cyl(radius,radius,w,segments,tire,[s*x,0,0],rotation);
    b.cyl(r*.84,r*.84,w+.005,segments,hub,[s*x,0,0],rotation);
    const outer=x+w/2;
    if(big){
      b.cyl(r*.776,r*.776,w+.01,segments,C.BLACK,[s*x,0,0],rotation);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        b.box(.023,r*.58,r*.165,hub,[s*(outer+.006),r*.494*Math.cos(a),r*.494*Math.sin(a)],[a,0,0]);
        if(!lite)b.cyl(.009,.009,.016,6,C.METAL,[s*(outer+.015),r*.28*Math.cos(a),r*.28*Math.sin(a)],rotation);
      }
      b.cyl(r*.37,r*.37,w+.029,segments,hub,[s*x,0,0],rotation);
      b.cyl(r*.241,r*.241,w+.042,segments,0x24272b,[s*x,0,0],rotation);
    }
    b.cyl(r*.33*(big?.55:1),r*.33*(big?.55:1),w+.057,8,C.METAL,[s*x,0,0],rotation);
    if(!lite&&teeth)for(let i=0;i<teeth;i++){
      const a=i*2*Math.PI/teeth;
      b.box(w*.9,.029,.052,0x49505b,[s*x,Math.cos(a)*(r+.005),Math.sin(a)*(r+.005)],[a,0,0]);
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
  builder.geo(new THREE.TubeGeometry(path,builder.lite?Math.max(4,Math.round(segments*.56)):segments,radius,builder.lite?4:6,false),color);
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
  const floor=new Float32Array(capacity);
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
  flakes.userData.travelWarmup=true;
  geometry.setDrawRange(0,0);
  flakes.visible = false;
  // Uploaded positions are world coordinates. Ignore unused slots (and the
  // map origin) when culling the cloud behind a forward-facing rider.
  const bounds=geometry.boundingSphere=new THREE.Sphere();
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
      if (age[i]<=0 || (velocity[k+1]<0 && xyz[k+1]<floor[i])) {
        const last = --count * 3;
        xyz.copyWithin(k, last, last + 3);
        velocity.copyWithin(k, last, last + 3);
        age[i]=age[count];
        floor[i]=floor[count];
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
      const side=(root.userData.edition==='trail'?(Math.random()<.5?-1:1)*UTILITY.belt:0)+(Math.random()-.5)*.34;
      const origin=(sign>0?1.18:-.25)*root.scale.z;
      const spread = side * (4 + power * 7);
      const kick = 1 + Math.random() * 4 * power;
      xyz[k] = THREE.MathUtils.lerp(previous.x, p.x, t) - sx * origin + sz * side;
      xyz[k+1] = p.y + .14;
      xyz[k+2] = THREE.MathUtils.lerp(previous.z, p.z, t) - sz * origin - sx * side;
      velocity[k] = sz * spread - sx * kick*sign;
      velocity[k+1] = .45 + Math.random() * (1 + power * 1.55);
      velocity[k+2] = -sx * spread - sz * kick*sign;
      // Sample the projected landing point once per cosmetic particle.
      // Ski and track contact still use full terrain sampling every step.
      const vy=velocity[k+1], flight=(vy+Math.sqrt(vy*vy+2*9.81*.14))/9.81;
      floor[count-1]=ground?.(xyz[k]+velocity[k]*flight,xyz[k+2]+velocity[k+2]*flight)??(p.y-.45);
    }
    previous.copy(p);
    flakes.visible = count > 0;
    geometry.setDrawRange(0, count);
    if (count) {
      bounds.center.fromArray(xyz);
      let radiusSq=0;
      for(let k=3;k<count*3;k+=3){
        const x=xyz[k]-xyz[0],y=xyz[k+1]-xyz[1],z=xyz[k+2]-xyz[2];
        radiusSq=Math.max(radiusSq,x*x+y*y+z*z);
      }
      bounds.radius=Math.sqrt(radiusSq)+.1;
      positions.needsUpdate=true;
    }
  }
  return { update, clear, dispose() {
    flakes.removeFromParent();
    geometry.dispose();
    material.dispose();sprite.dispose();
  } };
}

export function createSnowmobileModel(scene, options = {}) {
  const {
    edition,
    lite = mobile || options.shadows===false,
    primary = edition?.color ?? 0xe8501c,
    secondary = 0x1b1e24,
    accent = edition?.id==='pro'?0xe9501b:edition?.color??0xffc21a,
  } = options;

  const single=edition?.id==='trail';
  const root = new THREE.Group();
  root.userData.edition=edition?.id||'rental';
  if(single)root.scale.set(UTILITY.x,UTILITY.y,UTILITY.z);
  else root.scale.z=1.09;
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
  const B=new Builder(lite), P=new Builder(lite), Q=new Builder(lite), L=new Builder(lite), T=new Builder(lite), R=new Builder(lite);
  const shell=lite?(sections,exponent,radial=24,subdivisions=4)=>loft(sections,exponent,Math.max(8,Math.ceil(radial/8)*4),Math.max(1,Math.floor(subdivisions*.6))):loft;
  const kit={B,P,Q,L,T,R,beam:roundedBeam,loft:shell,tube:tubePath,primary,secondary,accent,lite};
  const {glass,yl,zl}=single?utilityBody(kit):modernBody(kit,edition?.id);
  const dashboard=instruments(kit,chassis,single,options.shadows!==false);
  const pipeX=single?.42:.31;
  B.between([pipeX*.76,.48,-1.07],[pipeX,.43,-1.34],.035,0x44464a,10);
  B.between([pipeX,.43,-1.34],[pipeX,.43,-1.38],.032,0x17181a,10);
  const bodyMesh=new THREE.Mesh(B.build(),matBody);
  const paintMesh=new THREE.Mesh(P.build(),matPaint);
  const seatMesh=new THREE.Mesh(Q.build(),matSeat);
  for(const m of [bodyMesh,paintMesh,seatMesh]){m.castShadow=true;m.receiveShadow=true;chassis.add(m);}
  if(scene)frost(root,[bodyMesh,paintMesh,seatMesh]);
  const lampMesh=new THREE.Mesh(L.build(),matLamp), tailMesh=new THREE.Mesh(T.build(),matTail);
  chassis.add(lampMesh,tailMesh,new THREE.Mesh(R.build(),matReflect));
  const tailGlowMap=glowTexture();
  const bulb=single?createBuranHeadlight(lampMesh,tailGlowMap,options.readIdlePulse):null;
  const tailGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:tailGlowMap,color:0xff2b0e,opacity:.08,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  tailGlow.position.set(0,.765,-1.474);tailGlow.scale.set(.51,.21,1);chassis.add(tailGlow);
  let brakeOn=false, headlightOn=true, lampLevel=.32;
  const windshield=new THREE.Mesh(glass,matGlass);
  windshield.name='windshield';chassis.add(windshield);
  matGlass.color.setHex(0x819aaf);matGlass.opacity=single?.24:edition?.id==='sport'?.63:.35;

  const trackFrame=new THREE.Group();trackFrame.name='undercarriage';root.add(trackFrame);
  if(single)trackFrame.scale.x=1/UTILITY.x;
  const BELT_W = single?2*UTILITY.halfWidth:TRACK_WIDTH;
  const BELT_T = 0.03;
  const track = single?(cachedTrack ??= buildTrackPath()):(longTrack ??= buildTrackPath(true));
  const beltMesh = new THREE.Mesh(buildBeltGeometry(track, BELT_W, BELT_T,lite?48:96), matBelt);
  beltMesh.castShadow = true;
  beltMesh.name='track';
  trackFrame.add(beltMesh);
  if(single){
    const other=beltMesh.clone();
    beltMesh.position.x=-UTILITY.belt;other.position.x=UTILITY.belt;trackFrame.add(other);
  }

  const lugCount = Math.round(track.length / 0.078);
  const lugBuilder=new Builder(lite);
  if(single){
    for(const s of [-1,1]){
      for(const end of [-1,1])lugBuilder.box(.177,.034,.031,0x24272b,[s*.222+end*.084,0,0],[0,end*.143,0]);
    }
  }else{
  for(const s of [-1,1]){
    lugBuilder.box(.183,.037,.036,0x24272b,[s*.113,0,.005],[0,s*.22,0]);
    if(!lite)lugBuilder.box(.045,.024,.048,0x202327,[s*.205,-.004,0]);
  }
  if(!lite)lugBuilder.box(.065,.033,.036,0x303337,[0,0,-.011]);
  }
  const lugs = new THREE.InstancedMesh(lugBuilder.build(), matLug, lugCount);
  lugs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lugs.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.3,-.4),1.35);
  trackFrame.add(lugs);

  const dummy = new THREE.Object3D();
  const tmp = {};
  let trackOffset = 0;

  function updateLugs() {
    // The sample's unit normal already is (cos, sin) of the rotation
    // about X. Only six entries of each identity instance matrix change.
    const m=lugs.instanceMatrix.array;
    const spacing = track.length / lugCount;
    for (let i = 0; i < lugCount; i++) {
      track.sample(i * spacing - trackOffset, tmp);
      const j=i*16;
      m[j+5]=m[j+10]=tmp.ny;
      m[j+6]=tmp.nz;
      m[j+9]=-tmp.nz;
      m[j+13]=tmp.y+tmp.ny*.0175;
      m[j+14]=tmp.z+tmp.nz*.0175;
    }
    lugs.instanceMatrix.needsUpdate = true;
  }
  updateLugs();

  const rollers=single?WHEELS:[
    {z:-1.216,y:.18,r:.125,x:.153,w:.06},{z:-.88,y:.127,r:.097,x:.155,w:.05},
    {z:-.33,y:.121,r:.091,x:.157,w:.049},{z:.179,y:.12,r:.09,x:.153,w:.048},
    {z:.478,y:.409,r:.08,x:.148,w:.056}
  ];
  const wheels = rollers.map(cfg => {
    const mesh = new THREE.Mesh(wheelGeometry(cfg,single,lite), matBody);
    mesh.position.set(0, cfg.y, cfg.z);
    trackFrame.add(mesh);
    return { mesh, r: cfg.r };
  });

  const rails=new Builder(lite);
  // Return run, tension rails and pivoted bogies. Keep pivot bolts outboard
  // of the moving wheels, not inside their axles.
  if(!single){
    const railColor=edition?.id==='sport'?primary:edition?.id==='tour'?0xa5abae:0x6e7982;
    for(const s of [-1,1]){
      const x=s*.194;
      rails.box(.029,.056,1.123,railColor,[x,.111,-.342]);
      rails.box(.034,.016,1.126,C.BLACK,[x,.074,-.342]);
      rails.between([x,.11,-.887],[x,.178,-1.216],.025,railColor);
      rails.between([x,.11,.186],[x,.179,.326],.026,railColor);
      rails.between([x,.12,-.846],[x,.491,-.492],.023,C.DARK2,8);
      rails.between([x,.11,.131],[x,.424,-.081],.025,C.DARK2,8);
      rails.between([x,.126,-.576],[x,.389,-.569],.017,0x48505a);
      const a=[x,.172,-1.216],b=[x,.479,-.683];
      rails.between(a,b,.018,C.METAL,8);
      rails.between(a,[x,.276,-1.037],.028,C.DARK,8);
      if(!lite){
        const helix=[];
        for(let i=0;i<=46;i++){
          const f=.092+.82*i/46,angle=2*Math.PI*6*i/46;
          helix.push([x+.037*Math.cos(angle),.172+.307*f+.032*Math.sin(angle),-1.216+.533*f-.018*Math.sin(angle)]);
        }
        tubePath(helix,.008,0x393f48,rails,46);
      }
      for(const {z,y} of rollers)rails.cyl(.019,.019,.017,6,C.METAL,[s*.222,y,z],[0,0,Math.PI/2]);
      for(let j=0;j<8;j++)rails.cyl(.012,.012,.006,6,C.BLACK,[x+s*.014,.109,-.693+j*.097],[0,0,Math.PI/2]);
    }
  }else{
  rails.box(.69,.136,1.32,0x191b1e,[0,.46,-.24]);
  rails.box(.45,.21,1.06,0x13171c,[0,.306,-.23]);
  for(const side of [-1,1]){
    const x=side*.372;
    const end=side*.392;
    rails.box(.036,.057,1.158,0x6a747e,[x,.107,-.304]);
    rails.box(.038,.02,1.177,0x27292d,[x,.074,-.304]);
    rails.between([x,.107,-.861],[x,.30,-1],.032,0x707881,6);
    rails.between([x,.107,.265],[x,.151,.30],.032,0x707881,6);
    rails.between([x,.11,-.78],[x,.466,-.561],.034,C.DARK2,8);
    rails.between([x,.11,.062],[x,.46,.264],.034,C.DARK2,8);
    rails.between([x,.115,-.66],[x,.249,-.476],.018,0x454e54,6);
    const start=[x,.145,-.102],finish=[x,.47,-.574];
    rails.between(start,finish,.011,C.METAL,8);
    rails.between(start,[x,.298,-.324],.026,0x22262b,8);
    if(!lite){
      const coil=[];
      for(let i=0;i<=40;i++){
        const f=.065+.84*i/40,a=2*Math.PI*5*i/40;
        coil.push([x+.042*Math.cos(a),.145+.325*f+.0345*Math.sin(a),-.102-.472*f+.024*Math.sin(a)]);
      }
      tubePath(coil,.007,0x999f9f,rails,40);
    }
    for(const [z,y] of [[-1,.30],[-.65,.1],[-.25,.1],[.3,.15],[-.102,.145]]){
      rails.cyl(.029,.029,.015,10,0x262b31,[end,y,z],[0,0,Math.PI/2]);
      rails.cyl(.016,.016,.021,6,0xb8bcc1,[end+side*.004,y,z],[0,0,Math.PI/2]);
    }
  }
  }
  const railsMesh=new THREE.Mesh(rails.build(),matBody);trackFrame.add(railsMesh);
  const K = new Builder(lite);
  if(single)utilityRunner(kit,K);
  else{
  K.geo(shell([[-.43,.052,.035,.077],[-.35,.087,.015,.086],
    [.09,.09,.015,.083],[.45,.088,.022,.088],[.68,.083,.061,.132],
    [.84,.07,.155,.235],[.95,.028,.245,.29]],.42,20,4),secondary);
  K.geo(shell([[-.35,.044,.014,.032],[.32,.046,.014,.032],[.60,.036,.035,.055],
    [.81,.025,.13,.16]],.46,12,3),C.BLACK);
  K.box(.028,.028,.92,C.METAL,[0,.024,.10]);
  K.geo(roundedBeam(.125,.095,.20,.034).translate(0,.116,0),C.DARK2);
  K.between([0,.12,0],[0,.46,0],.031,C.METAL,12);
  K.between([0,.31,0],[0,.31,-.14],.016,C.METAL,8);
  tubePath([[-.024,.083,.38],[-.028,.24,.58],[0,.31,.78],[.028,.283,.89],[.024,.245,.92]],.022,primary,K,18);
  }
  const skiGeo = K.build();

  const skis=(single?[0]:[1,-1]).map(side=>{
    const ski=new THREE.Group();
    ski.name=side===0?'skiCenter':side>0?'skiLeft':'skiRight';
    ski.position.set(side*SKI_X,0,.95);
    const runner=new THREE.Mesh(skiGeo,matBody);
    runner.castShadow=true;ski.add(runner);chassis.add(ski);
    return ski;
  });

  // Visible A-arms and coil-over shocks follow the ski spindles.
  const links=[];
  let shockGeo,rods,shocks;
  if(!single){
  const linkMaterial=new THREE.MeshStandardMaterial({color:0x9ca7b0,roughness:.43,metalness:.48});
  const rodGeometry=new THREE.CylinderGeometry(1,1,1,lite?5:9,1,true);
  rods=new THREE.InstancedMesh(rodGeometry,linkMaterial,10);
  const coil=new Builder(lite);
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
  shockGeo=coil.build();
  shocks=new THREE.InstancedMesh(shockGeo,matBody,2);
  for(const part of [rods,shocks]){
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    part.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.44,.87),1);
    part.castShadow=true;chassis.add(part);
  }
  let armIndex=0,shockIndex=0;
  for(const ski of skis){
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
      links.push({ski,a:new THREE.Vector3(...a),b:new THREE.Vector3(...b),r,
        batch:r?rods:shocks,index:r?armIndex++:shockIndex++});
    }
  }
  }
  const linkEnd=new THREE.Vector3(), linkDir=new THREE.Vector3();
  function updateLinks(){
    if(!links.length)return;
    const mesh=dummy;
    for(const {ski,a,b,r,batch,index} of links){
      linkEnd.copy(b).applyEuler(ski.rotation).add(ski.position);
      linkDir.copy(linkEnd).sub(a);
      mesh.position.copy(a).addScaledVector(linkDir,.5);
      const len=linkDir.length();
      mesh.scale.set(r||1,len,r||1);
      mesh.quaternion.setFromUnitVectors(UP,linkDir.normalize());
      mesh.updateMatrix();
      batch.setMatrixAt(index,mesh.matrix);
    }
    rods.instanceMatrix.needsUpdate=shocks.instanceMatrix.needsUpdate=true;
  }
  updateLinks();

  const S = new Builder(lite);
  S.between([0, -0.12, 0], [0, 0.15, 0], 0.022, C.METAL, 8);
  S.between([-0.28, 0.16, 0], [0.28, 0.16, 0], 0.016, C.METAL, 8);
  S.box(0.18, 0.07, 0.06, secondary, [0, 0.19, 0.01]);
  S.geo(roundedBeam(.192,.079,.092,.02).translate(0,.188,.009),C.GRIP);
  S.box(.114,.004,.031,primary,[0,.229,0]);
  for(const side of [-1,1]){
    S.cyl(.029,.029,.037,8,0x454955,[side*.139,.16,0],[0,0,Math.PI/2]);
    S.cyl(.012,.012,.029,6,C.METAL,[side*.139,.18,0]);
    S.geo(roundedBeam(.066,.077,.076,.014).translate(side*.234,.181,-.01),C.GRIP);
    S.box(.042,.02,.016,side===1?0xe74e24:0x575d60,[side*.234,.192,-.051],[-.24,0,0]);
    S.box(.025,.012,.017,0x62696f,[side*.234,.162,-.051]);
    tubePath([[side*.235,.159,-.03],[side*.186,.074,-.088],[side*.093,.042,-.102],[side*.068,-.07,.004]],.007,C.BLACK,S,8);
  }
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
  const leverBuilder=new Builder(lite);
  tubePath([[0,0,0],[.045,.007,-.009],[.092,.005,-.026],[.115,.003,-.036]],.007,C.METAL,leverBuilder,12);
  const brakeLever=new THREE.Mesh(leverBuilder.build(),matBody);
  brakeLever.position.set(-.31,.185,.021);bars.add(brakeLever);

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
    const fingers = addPart(mitten, gloveGeometry, matBelt.clone(), 0, -0.040, 0.021);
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
  const grips=arms.map(a=>({s:a.side,start:a.shoulder,point:a.wrist,grip:1,axis:new THREE.Vector3()}));
  let specialSuit=false;
  const dress=sledStyle(chassis,bodyMesh,skiGeo,bars,coat,primary,secondary,accent,[paintMesh,shockGeo,railsMesh].filter(Boolean));
  function updateRiderArms() {
    for (const arm of arms) {
      const { side, shoulder, bend, wrist, direction } = arm;
      wrist.set(side * .325, .1825, -.075);
      wrist.applyQuaternion(bars.quaternion).add(bars.position)
        .applyQuaternion(steerPivot.quaternion).add(steerPivot.position);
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
    if (riderArms.visible) {
      for(const grip of grips)grip.axis.set(-grip.s*.05,-.025,.09)
        .applyQuaternion(bars.quaternion).applyQuaternion(steerPivot.quaternion);
      proArms(grips,originals,!specialSuit);
    }
  }
  updateRiderArms();

  const hitch = new THREE.Vector3(0, 0.333, -1.50);
  // This reference sits beneath the pelvis; the avatar hip is 0.54 m above it.
  const driver = new THREE.Vector3(0, 0.50, -0.60);
  let animTime = 0, armRefreshTime=0;
  const spray = createTrackSpray(scene, root);
  const gearFX=options.world?runningGear(scene,root,matBelt,matLug,single):null;
  let suspensionHeight = 0, lastSteer=Infinity, lastSkin='', poseLean=0,posePitch=0,poseLift=0;
  function updateLamp(dt){
    const target=brakeOn?4.8:headlightOn?.32:.075;
    lampLevel=brakeOn?target:THREE.MathUtils.damp(lampLevel,target,18,dt);
    matTail.emissiveIntensity=lampLevel;matTail.color.setHex(brakeOn?0xd92313:0x9c110b);
    tailGlow.material.opacity=brakeOn?.42:headlightOn?.09:.015;
    brakeLever.rotation.y=THREE.MathUtils.damp(brakeLever.rotation.y,brakeOn?-.39:0,14,dt);
  }

  return {
    root,
    lights:{root,chassis,yl,zl,bulb,get on(){return headlightOn;},get brake(){return brakeOn;}},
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
      out.copy(driver);out.y+=1.227;out.z-=.16;
      return chassis.localToWorld(out);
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
      if(single)skis[0].rotation.y=skiYaw(value,0);
      else{
        skis[0].rotation.y=skiYaw(value,1);
        skis[1].rotation.y=skiYaw(value,-1);
      }
      updateLinks();
    },
    setSuspension(lean,pitch,lift=0,dt=0) {
      if(!dt&&Math.abs(lean-poseLean)+Math.abs(pitch-posePitch)+Math.abs(lift-poseLift)<.00015)return;
      poseLean=lean;posePitch=pitch;poseLift=lift;
      chassis.rotation.z=lean;chassis.rotation.x=pitch;
      suspensionHeight=.8*Math.sin(lift);
      chassis.position.z=-.8+.8*Math.cos(lift);
      for(const ski of skis){
        const spring=ski.userData;
        let target=0,angle=0;
        const contact=root.userData.runnerContact;
        if(contact){
          const r=ski.position.x*root.scale.x,f=.95*root.scale.z;
          const ground=r<0?contact.skiRight:contact.skiLeft;
          const slope=r<0?contact.angleRight:contact.angleLeft;
          target=THREE.MathUtils.clamp((ground-root.position.y+f*root.rotation.x-r*root.rotation.z)/root.scale.y,-.13,.14);
          angle=THREE.MathUtils.clamp(slope-root.rotation.x,-.23,.23);
        }
        spring.travel=THREE.MathUtils.damp(spring.travel||0,target,21,dt||1);
        spring.angle=THREE.MathUtils.damp(spring.angle||0,angle,16,dt||1);
        ski.position.y=THREE.MathUtils.clamp(.95*(pitch+lift)-ski.position.x*lean+spring.travel,-.20,.20);
        ski.rotation.x=-(pitch+lift)+spring.angle;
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
      if(bulb)return;
      matLamp.color.setHex(headlightOn?0xfff0d7:0x56606b);
      matLamp.emissiveIntensity=headlightOn?2.1:0;
    },
    stepMotion(dt=.016,speed=0,surface={},throttle=0) {
      if(dt<=0)return;
      if(bulb&&root.visible)bulb.update(dt,headlightOn,engineRevs(speed,throttle));
      gearFX?.step(dt,speed,throttle,surface.ice,options.world.state,!!surface.running);
      spray.update(dt,speed,{...surface,braking:brakeOn});
      animTime+=dt;
      if(riderArms.visible&&!specialSuit&&animTime>=armRefreshTime&&originals[0]?.visible){armRefreshTime=animTime+.35;updateRiderArms();}
      if(Math.abs(speed)>.025){
        trackOffset=(trackOffset+speed*dt/root.scale.z)%track.length;
        for(const w of wheels)w.mesh.rotation.x=(w.mesh.rotation.x+speed*dt/(w.r*root.scale.z))%(Math.PI*2);
        updateLugs();
      }
      const vib=Math.min(Math.abs(speed)/MAX_SPEED_MPS,1)*.0011;
      chassis.position.y=suspensionHeight+(Math.sin(animTime*49)+.45*Math.sin(animTime*29))*vib;
      updateLamp(dt);if(riderArms.visible)dashboard.update(speed);
    },
    dispose() {
      proArms.dispose();
      spray.dispose();gearFX?.dispose();
      root.removeFromParent();
      bulb?.dispose();tailGlowMap.dispose();dashboard.map?.dispose();
      const geometries = new Set();
      const materials = new Set();
      root.traverse(part => {
        if (part.geometry) geometries.add(part.geometry);
        if (part.material) materials.add(part.material);
      });
      lugs.dispose();rods?.dispose();shocks?.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

export function snowmobileTurn(steer, speed, lift = 0, grip = 1, single = false) {
  return steeringRate(steer,speed,lift,grip,single);
}

// Follow the supporting ground plane instead of driving level through snow hills.
// Used by both local and remote models; the relay protocol does not change.
export function alignSnowmobileToGround(root, world, x, z, yaw, dt=0, steer=0) {
  const support=sampleSnowmobileSupport(world.vehicleSurfaceHeight??world.surfaceHeight,x,z,yaw,steer,root.userData.edition==='trail');
  const blend=dt>0&&root.userData.snowSuspensionReady;
  const y=blend?THREE.MathUtils.damp(root.position.y,support.y,support.y>root.position.y?15:9,dt):support.y;
  const pitch=blend?THREE.MathUtils.damp(root.rotation.x,support.pitch,8,dt):support.pitch;
  const roll=blend?THREE.MathUtils.damp(root.rotation.z,support.roll,4.8,dt):support.roll;
  root.position.set(x,y,z);
  root.rotation.set(pitch,yaw,roll,'YXZ');
  root.userData.runnerContact=support;
  root.userData.snowSuspensionReady=true;
}

export function createSnowmobile(scene, world, spawn, initialEdition, readIdlePulse) {
  let edition=initialEdition,currentSkins;
  function assemble(value){
    const sled=createSnowmobileModel(scene,{edition:value,readIdlePulse,world});
    sled.root.name='Snowmobile '+(value?.id||'rental');
    return sled;
  }
  let model=assemble(edition);
  const parked = world.getParkingSpot(0);
  const forward = new THREE.Vector3(0, 0, 1);
  const velocity = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const seatCamera = new THREE.Vector3();
  // Physics owns the position so a garage swap keeps parking and tow anchors.
  const position = new THREE.Vector3();
  let riding = false, warm=0, startLeft=0;
  let yaw = 0;
  let speed = 0;
  const drive=createDriveState();
  let steering = 0;
  let lean = 0;
  let pitch = 0;
  let headlight = true;
  let admin = false, wheelieHeld = false, wheelieAngle = 0;
  
  function updatePose(dt=0) {
    alignSnowmobileToGround(model.root,world,position.x,position.z,yaw,dt,steering);
    position.y=model.root.position.y;
    model.setSteer(steering);
    model.setSuspension(lean, pitch-wheelieAngle, wheelieAngle,dt);
    model.getHitch(hitch);
  }

  function reset() {
    warm=startLeft=0;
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

  function stopped(){return Math.abs(speed)<=.38 && velocity.lengthSq()<=.25;}
  function toggle(player) {
    if (riding) {
      if (!stopped()) return 'moving';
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
    startLeft=warm>0?.48:1.55+.65*THREE.MathUtils.clamp(-(world.state?.temperature??-12)/28,0,1);
    riding = true;
    model.setRiderVisible(true);
    return 'mounted';
  }

  function update(dt,{throttle=0,steer=0,brake=false,towing=false}={}) {
    if(dt<=0)return;
    const ground=world.vehicleSurfaceHeight??world.surfaceHeight;
    if(!riding){
      warm=Math.max(0,warm-dt);startLeft=0;
      lean=THREE.MathUtils.damp(lean,0,4,dt);
      pitch=THREE.MathUtils.damp(pitch,0,5,dt);
      steering=THREE.MathUtils.damp(steering,0,5,dt);
      wheelieAngle=THREE.MathUtils.damp(wheelieAngle,0,4,dt);
      model.setSuspension(lean,pitch-wheelieAngle,wheelieAngle);
      model.setSteer(steering);model.setBraking(false);
      model.stepMotion(dt,0,{ground});return;
    }
    dt=Math.min(.10,dt);
    startLeft=Math.max(0,startLeft-dt);
    if(startLeft)throttle=0;
    else warm=75;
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
      const single=edition?.id==='trail';
      steering=approachSteering(steering,steer,speed,sub,single);
      turn=snowmobileTurn(steering,speed,wheelieAngle,grip,single);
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
        edition?.id==='trail'?.636:VEHICLE_HALF_WIDTH,
        edition?.id==='trail'?1.74:VEHICLE_HALF_DEPTH*1.09,yaw,headingChange);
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
    model.stepMotion(dt,speed,{ice,factor,ground,running:!startLeft},drive.brake?0:drive.power);
  }

  reset();
  return {
    position,
    get starting(){return startLeft>0;},
    get warm(){return warm>0;},
    get lights(){return model.lights;},
    setAvailable(value) { model.root.visible=value; },
    updateVisibility(camera,available=true) { if(available)updateParkedModel(model.root,camera);else model.root.visible=false; },
    forward,
    hitch,
    inRange,
    toggle,
    update,
    reset,
    get edition(){return edition?.id||'';},
    setEdition(value) {
      if(value?.id===edition?.id)return;
      warm=startLeft=0;
      const old=model;
      model=assemble(value);edition=value;
      model.root.visible=old.root.visible;
      model.setSkins(currentSkins,edition?.color);
      model.setHeadlight(headlight);
      model.setRiderVisible(riding);
      updatePose();
      old.dispose();
    },
    setAdmin(value) { admin = value === true; if (!admin) {wheelieHeld = false; speed = drive.speed = Math.min(speed, edition ? edition.kmh/3.6 : MAX_SPEED_MPS);} },
    setWheelie(value) { wheelieHeld = admin && value === true; },
    toggleHeadlight() {
      headlight = !headlight;
      model.setHeadlight(headlight);
      return headlight;
    },
    setHeadlight(value){headlight=Boolean(value);model.setHeadlight(headlight);},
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
    get stopped() { return stopped(); },
    get speed() { return speed; },
    get steer() { return steering; },
    get throttle() {return drive.brake?0:drive.power;},
    get eyeRoll(){return THREE.MathUtils.clamp((model.root.rotation.z+lean)*.36,-.085,.085);},
    getDriverPosition(out){return model.getDriverPosition(out);},
    getDriverEyePosition(out) {
      model.getDriverEyePosition(out);
      if(wheelieAngle<.1){
        model.getDriverPosition(seatCamera);
        out.x=THREE.MathUtils.lerp(seatCamera.x,out.x,.88);
        out.z=THREE.MathUtils.lerp(seatCamera.z,out.z,.88);
      }
      return out;
    },
    setSkins(skins){currentSkins=skins;model.setSkins(skins,edition?.color);},
    getSnapshot() { return { edition:edition?.id, x: position.x, y: position.y, z: position.z, yaw, steer: steering, speed, headlight, brake: riding&&drive.brake, pitch: -wheelieAngle }; },
  };
}


