import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const UP = new THREE.Vector3(0, 1, 0);
const PI2 = Math.PI * 2;
const MOUNT_RANGE = 3.5;
const VEHICLE_HALF_WIDTH = .94;
const VEHICLE_HALF_DEPTH = 1.74;

const SNOWMOBILE_Y_OFFSET = {
  weak: 0,
  pro: -0.03,
};

const gltfLoader = new GLTFLoader();
const snowmobileTemplates = new Map();
const snowmobileCallbacks = new Map();

let fallbackTreadTexture = null;
function getFallbackTreadTexture() {
  if (fallbackTreadTexture) return fallbackTreadTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#242b30';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = '#0d1114';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(0, y, 64, 7);
    ctx.fillStyle = '#333c42';
    ctx.fillRect(4, y + 7, 24, 3);
    ctx.fillRect(36, y + 7, 24, 3);
    ctx.fillStyle = '#0d1114';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  fallbackTreadTexture = tex;
  return tex;
}

function hideOnlyShadowPlanes(root) {
  root.updateMatrixWorld(true);
  const meshBox = new THREE.Box3();
  const meshSize = new THREE.Vector3();

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    if (mats.every(m => m && m.transparent && m.opacity < 0.05)) {
      obj.visible = false;
      return;
    }
    meshBox.setFromObject(obj);
    if (meshBox.isEmpty()) return;
    meshBox.getSize(meshSize);

    const isNamedFloor = /shadow|floor|ground|backdrop|pedestal|turntable|grid|studio|cyclorama|platform/i.test(obj.name);
    const isPaperFlat = meshSize.y < 0.04 && Math.max(meshSize.x, meshSize.z) > 1.2;
    if (isNamedFloor && isPaperFlat) {
      obj.visible = false;
    }
  });
}

function getVisibleBounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    meshBox.setFromObject(obj);
    if (!meshBox.isEmpty()) box.union(meshBox);
  });
  if (box.isEmpty()) box.setFromObject(root);
  return box;
}

function normalizeSnowmobileGltf(root, variant = 'weak') {
  const wrapper = new THREE.Group();
  hideOnlyShadowPlanes(root);

  const box = getVisibleBounds(root);
  const size = box.getSize(new THREE.Vector3());
  if (size.x > size.z) root.rotation.y = Math.PI / 2;

  const alignedBox = getVisibleBounds(root);
  const alignedSize = alignedBox.getSize(new THREE.Vector3());
  const scale = 2.95 / Math.max(0.001, alignedSize.z);
  root.scale.multiplyScalar(scale);

  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const points = [];
  let minY = Infinity;
  let maxY = -Infinity;

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.visible || !obj.geometry) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const pos = obj.geometry.attributes?.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i);
      if (obj.isSkinnedMesh && obj.applyBoneTransform) obj.applyBoneTransform(i, v);
      v.applyMatrix4(obj.matrixWorld);
      points.push({ x: v.x, y: v.y, z: v.z });
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
  });

  const finalBox = getVisibleBounds(root);
  let groundY = finalBox.min.y;
  let centerX = (finalBox.min.x + finalBox.max.x) * 0.5;
  let centerZ = (finalBox.min.z + finalBox.max.z) * 0.5;

  if (points.length > 30 && maxY - minY > 0.1) {
    const binCount = 80;
    const binSize = (maxY - minY) / binCount;
    const bins = new Array(binCount).fill(0);
    for (const p of points) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor((p.y - minY) / binSize)));
      bins[idx]++;
    }
    let peakBin = 0;
    for (let i = 1; i < binCount; i++) {
      if (bins[i] > bins[peakBin]) peakBin = i;
    }
    let lowestBin = peakBin;
    let emptyStreak = 0;
    for (let i = peakBin; i >= 0; i--) {
      if (bins[i] >= 2) {
        lowestBin = i;
        emptyStreak = 0;
      } else {
        emptyStreak++;
        if (emptyStreak >= 2) break;
      }
    }
    groundY = minY + lowestBin * binSize;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of points) {
      if (p.y < groundY - 0.02) continue;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    if (minX < maxX && minZ < maxZ) {
      centerX = (minX + maxX) * 0.5;
      centerZ = (minZ + maxZ) * 0.5;
    }
  }

  root.position.set(-centerX, -groundY + (SNOWMOBILE_Y_OFFSET[variant] || 0), -centerZ);
  wrapper.add(root);
  return wrapper;
}

for (const variant of ['weak', 'pro']) {
  const url = new URL(`../assets/models/snowmobile_${variant}.glb`, import.meta.url).href;
  gltfLoader.load(
    url,
    (gltf) => {
      const normalized = normalizeSnowmobileGltf(gltf.scene, variant);
      snowmobileTemplates.set(variant, normalized);
      const list = snowmobileCallbacks.get(variant) || [];
      for (const cb of list) cb(normalized.clone(true));
      snowmobileCallbacks.delete(variant);
    },
    undefined,
    () => {},
  );
}

function surface(color, roughness = 0.65, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function sideProfile(parent, outline, width, material, bevel = 0.02) {
  const shape = new THREE.Shape();
  shape.moveTo(...outline[0]);
  for (const [z, y] of outline.slice(1)) shape.lineTo(z, y);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  geometry.translate(0, 0, bevel - width / 2);
  geometry.rotateY(-Math.PI / 2);
  return mesh(parent, geometry, material);
}

function strut(parent, from, to, radius, material) {
  const a = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(a);
  const center = a.addScaledVector(direction, 0.5);
  const part = mesh(parent, new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material, center.x, center.y, center.z);
  part.quaternion.setFromUnitVectors(UP, direction.normalize());
  return part;
}

function shapedHood(parent, material) {
  const stations = [
    [-0.26, 0.29, 0.58, 0.84], [0.03, 0.38, 0.52, 0.91], [0.38, 0.41, 0.5, 0.90],
    [0.79, 0.36, 0.48, 0.79], [1.13, 0.27, 0.48, 0.65], [1.22, 0.14, 0.51, 0.58],
  ];
  const positions = [];
  const triangles = [];
  const sides = 12;
  for (const [z, width, base, top] of stations) {
    for (let i = 0; i < sides; i++) {
      const angle = i * PI2 / sides;
      positions.push(Math.cos(angle) * width, (base + top) * 0.5 + Math.sin(angle) * (top - base) * 0.5, z);
    }
  }
  for (let row = 1; row < stations.length; row++) {
    for (let i = 0; i < sides; i++) {
      const a = (row - 1) * sides + i;
      const b = (row - 1) * sides + (i + 1) % sides;
      triangles.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const front = (stations.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++) triangles.push(0, i + 1, i, front, front + i, front + i + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const hood = mesh(parent, geometry, material);
  hood.castShadow = true;
}

function computeLocalBox(obj, targetSpace, outBox) {
  outBox.makeEmpty();
  const box = new THREE.Box3();
  obj.updateMatrixWorld(true);
  box.setFromObject(obj);
  if (box.isEmpty()) return outBox;
  const v = new THREE.Vector3();
  for (let xi = 0; xi < 2; xi++) {
    for (let yi = 0; yi < 2; yi++) {
      for (let zi = 0; zi < 2; zi++) {
        v.set(xi ? box.max.x : box.min.x, yi ? box.max.y : box.min.y, zi ? box.max.z : box.min.z);
        targetSpace.worldToLocal(v);
        outBox.expandByPoint(v);
      }
    }
  }
  return outBox;
}

function detectTrackUvAxis(meshObj, body) {
  const geo = meshObj.geometry;
  const pos = geo?.attributes?.position;
  const uv = geo?.attributes?.uv;
  if (!pos || !uv) return { axis: 'y', sign: 1 };
  const index = geo.index;
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  let sumDu = 0;
  let sumDv = 0;
  const step = Math.max(1, Math.floor(triCount / 200));
  for (let t = 0; t < triCount; t += step) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    v0.fromBufferAttribute(pos, i0).applyMatrix4(meshObj.matrixWorld);
    v1.fromBufferAttribute(pos, i1).applyMatrix4(meshObj.matrixWorld);
    body.worldToLocal(v0);
    body.worldToLocal(v1);
    const dz = v1.z - v0.z;
    if (Math.abs(dz) < 0.01) continue;
    const du = uv.getX(i1) - uv.getX(i0);
    const dv = uv.getY(i1) - uv.getY(i0);
    sumDu += Math.abs(du) * Math.sign(dz * du || 1);
    sumDv += Math.abs(dv) * Math.sign(dz * dv || 1);
  }
  if (Math.abs(sumDu) > Math.abs(sumDv) * 1.25) {
    return { axis: 'x', sign: sumDu >= 0 ? -1 : 1 };
  }
  return { axis: 'y', sign: sumDv >= 0 ? -1 : 1 };
}

function extractMergedHandlebars(modelClone, body, bars, gripY, gripZ, gripHalfWidth) {
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const extracted = [];
  const wholeMeshes = [];

  modelClone.traverse((obj) => {
    if (!obj.isMesh || !obj.visible || obj.isSkinnedMesh || !obj.geometry) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    if (mats.some(m => m && m.transparent)) return;

    const pos = obj.geometry.attributes?.position;
    if (!pos) return;
    const idxAttr = obj.geometry.index;
    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);
    if (triCount < 4) return;

    const groups = obj.geometry.groups && obj.geometry.groups.length > 0
      ? obj.geometry.groups
      : [{ start: 0, count: triCount * 3, materialIndex: 0 }];

    const barIndices = [];
    const hullIndices = [];
    const barGroups = [];
    const hullGroups = [];
    const maxX = gripHalfWidth + 0.11;

    const inBarZone = (v) =>
      Math.abs(v.x) <= maxX &&
      v.y >= gripY - 0.18 && v.y <= gripY + 0.14 &&
      v.z >= gripZ - 0.16 && v.z <= gripZ + 0.18;

    for (const g of groups) {
      const hullStart = hullIndices.length;
      const barStart = barIndices.length;
      const tStart = Math.floor(g.start / 3);
      const tEnd = Math.min(triCount, Math.floor((g.start + g.count) / 3));

      for (let t = tStart; t < tEnd; t++) {
        const a = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const b = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const c = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
        v0.fromBufferAttribute(pos, a).applyMatrix4(obj.matrixWorld);
        v1.fromBufferAttribute(pos, b).applyMatrix4(obj.matrixWorld);
        v2.fromBufferAttribute(pos, c).applyMatrix4(obj.matrixWorld);
        body.worldToLocal(v0);
        body.worldToLocal(v1);
        body.worldToLocal(v2);
        if (inBarZone(v0) && inBarZone(v1) && inBarZone(v2)) {
          barIndices.push(a, b, c);
        } else {
          hullIndices.push(a, b, c);
        }
      }

      if (hullIndices.length > hullStart) {
        hullGroups.push({ start: hullStart, count: hullIndices.length - hullStart, materialIndex: g.materialIndex });
      }
      if (barIndices.length > barStart) {
        barGroups.push({ start: barStart, count: barIndices.length - barStart, materialIndex: g.materialIndex });
      }
    }

    if (barIndices.length >= 6 && hullIndices.length === 0) {
      wholeMeshes.push(obj);
    } else if (barIndices.length >= 6 && hullIndices.length >= 12) {
      const hullGeo = obj.geometry.clone();
      hullGeo.setIndex(hullIndices);
      hullGeo.clearGroups();
      for (const g of hullGroups) hullGeo.addGroup(g.start, g.count, g.materialIndex);
      obj.geometry = hullGeo;

      const barGeo = obj.geometry.clone();
      barGeo.setIndex(barIndices);
      barGeo.clearGroups();
      for (const g of barGroups) barGeo.addGroup(g.start, g.count, g.materialIndex);
      const barMesh = new THREE.Mesh(barGeo, obj.material);
      barMesh.castShadow = true;
      barMesh.receiveShadow = true;
      barMesh.position.copy(obj.position);
      barMesh.quaternion.copy(obj.quaternion);
      barMesh.scale.copy(obj.scale);
      if (obj.parent) obj.parent.add(barMesh);
      extracted.push(barMesh);
    }
  });

  if (extracted.length > 0 || wholeMeshes.length > 0) {
    body.updateMatrixWorld(true);
    for (const part of extracted) bars.attach(part);
    for (const part of wholeMeshes) bars.attach(part);
  }
  return extracted.length > 0 || wholeMeshes.length > 0;
}

export function createSnowmobileModel(scene, variant = 'weak') {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  scene.add(root);
  const plastic = surface(0xd34d27, 0.36, 0.12);
  const stripe = surface(0xffb15d, 0.5);
  const rubber = surface(0x162026, 0.88);
  const trim = surface(0x303b40, 0.57);
  const frame = surface(0x80939a, 0.46, 0.47);
  const glass = new THREE.MeshStandardMaterial({ color: 0x548093, transparent: true, opacity: 0.51, roughness: 0.21, metalness: 0.21, side: THREE.DoubleSide, depthWrite: false });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff0cd, emissive: 0xffd8a4, emissiveIntensity: 0.36, roughness: 0.24 });
  const brakeLamp = new THREE.MeshStandardMaterial({ color: 0xb62c20, emissive: 0x7e1e14, emissiveIntensity: 0.3, roughness: 0.34 });

  const track = sideProfile(root, [[-1.39, 0.23], [-1.26, 0.075], [0.16, 0.075], [0.37, 0.24], [0.27, 0.42], [-1.26, 0.42]], 0.48, rubber, 0.035);
  track.castShadow = true;
  const treadGeometry = new THREE.BoxGeometry(0.50, 0.022, 0.027);
  const proceduralTreads = [];
  for (let i = 0; i < 14; i++) {
    const tread = mesh(root, treadGeometry, trim, 0, 0.055, -1.21 + 0.109 * i);
    proceduralTreads.push({ mesh: tread, offset: i / 14 });
  }
  const bogie = new THREE.CylinderGeometry(0.101, 0.101, 0.035, 12);
  const hub = new THREE.CylinderGeometry(0.047, 0.047, 0.041, 10);
  const proceduralWheels = [];
  for (const side of [-1, 1]) {
    for (const z of [-1.18, -0.85, -0.49, -0.13, 0.16]) {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(side * 0.247, 0.228, z);
      root.add(wheelPivot);
      mesh(wheelPivot, bogie, trim, 0, 0, 0).rotation.z = Math.PI / 2;
      mesh(wheelPivot, hub, frame, side * 0.013, 0, 0).rotation.z = Math.PI / 2;
      proceduralWheels.push(wheelPivot);
    }
    mesh(body, new THREE.BoxGeometry(0.155, 0.085, 1.18), frame, side * 0.31, 0.42, -0.55);
    strut(body, [side * 0.19, 0.56, 0.81], [side * 0.51, 0.125, 0.78], 0.032, frame);
    strut(body, [side * 0.13, 0.39, 0.33], [side * 0.50, 0.145, 0.77], 0.024, trim);
    strut(body, [side * 0.17, 0.48, 0.56], [side * 0.48, 0.19, 0.81], 0.037, rubber);
  }

  const skis = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.51, 0, 0.78);
    root.add(pivot);
    const runner = sideProfile(pivot, [[-0.50, 0.051], [0.55, 0.051], [0.78, 0.088], [0.91, 0.205], [0.83, 0.18], [0.70, 0.054], [0.51, 0.028], [-0.43, 0.025]], 0.163, trim, 0.01);
    runner.castShadow = true;
    strut(pivot, [0, 0.09, 0.56], [0, 0.217, 0.78], 0.020, trim);
    strut(pivot, [0, 0.061, 0.90], [0, 0.217, 0.78], 0.020, trim);
    return pivot;
  });

  sideProfile(body, [[-1.45, 0.40], [0.67, 0.41], [0.92, 0.52], [0.58, 0.66], [-1.34, 0.59], [-1.47, 0.53]], 0.65, trim, 0.037).castShadow = true;
  shapedHood(body, plastic);
  sideProfile(body, [[-0.99, 0.59], [-0.17, 0.59], [0.06, 0.65], [0.01, 0.74], [-0.44, 0.81], [-0.91, 0.77], [-1.04, 0.69]], 0.49, rubber, 0.041).castShadow = true;
  sideProfile(body, [[-1.41, 0.53], [-1.03, 0.56], [-1.09, 0.66], [-1.42, 0.63]], 0.51, plastic, 0.024);

  for (const side of [-1, 1]) {
    const accent = mesh(body, new THREE.BoxGeometry(0.015, 0.055, 0.55), stripe, side * 0.382, 0.647, 0.50);
    accent.rotation.x = 0.19;
    accent.rotation.y = -side * 0.12;
    for (let i = 0; i < 4; i++) {
      const vent = mesh(body, new THREE.BoxGeometry(0.015, 0.048, 0.061), trim, side * (0.375 - i * 0.014), 0.575, 0.63 + i * 0.089);
      vent.rotation.x = -0.29;
    }
    strut(body, [side * 0.29, 0.56, -1.04], [side * 0.29, 0.64, -1.40], 0.024, frame);
  }
  strut(body, [-0.29, 0.64, -1.40], [0.29, 0.64, -1.40], 0.024, frame);
  mesh(body, new THREE.BoxGeometry(0.37, 0.056, 0.044), brakeLamp, 0, 0.524, -1.46);
  const headlamp = mesh(body, new THREE.SphereGeometry(1, 14, 8), lamp, 0, 0.639, 1.078);
  headlamp.scale.set(0.241, 0.077, 0.106);
  headlamp.rotation.x = -0.18;

  const windshieldShape = new THREE.Shape();
  windshieldShape.moveTo(-0.24, 0);
  windshieldShape.quadraticCurveTo(-0.21, 0.21, -0.115, 0.25);
  windshieldShape.quadraticCurveTo(0, 0.29, 0.115, 0.25);
  windshieldShape.quadraticCurveTo(0.21, 0.21, 0.24, 0);
  windshieldShape.quadraticCurveTo(0, -0.033, -0.24, 0);
  const windshield = mesh(body, new THREE.ShapeGeometry(windshieldShape, 10), glass, 0, 0.87, 0.59);
  windshield.rotation.x = -0.42;

  strut(body, [0, 0.69, 0.31], [0, 1.06, 0.16], 0.042, frame);
  const bars = new THREE.Group();
  bars.position.set(0, 1.06, 0.16);
  body.add(bars);
  for (const side of [-1, 1]) {
    strut(bars, [0, 0, 0], [side * 0.235, 0.07, 0.015], 0.024, frame);
    strut(bars, [side * 0.235, 0.07, 0.015], [side * 0.394, 0.072, -0.045], 0.034, rubber);
    strut(bars, [side * 0.246, 0.067, 0.061], [side * 0.353, 0.042, 0.066], 0.011, frame);
  }
  mesh(bars, new THREE.BoxGeometry(0.18, 0.080, 0.135), trim, 0, 0.035, 0.025);
  mesh(bars, new THREE.BoxGeometry(0.093, 0.009, 0.055), glass, 0, 0.080, 0.019);
  strut(root, [-0.08, 0.333, -1.49], [0.08, 0.333, -1.49], 0.02, frame);

  const riderArms = new THREE.Group();
  riderArms.name = 'Snowmobile driver arms';
  riderArms.visible = false;
  body.add(riderArms);
  const coat = surface(0x263e48, .94);
  const cuffMaterial = surface(0x1a292e, .98);
  const gloveMaterial = surface(0x20272a, .92);
  const sleeveGeometry = new THREE.CylinderGeometry(1, 1, 1, 10);
  const gloveGeometry = new THREE.SphereGeometry(1, 12, 8);
  const gripLocalOffset = new THREE.Vector3(0.315, 0.072, -0.015);
  const arms = [-1, 1].map(side => {
    const upper = mesh(riderArms, sleeveGeometry, coat);
    const forearm = mesh(riderArms, sleeveGeometry, coat);
    const cuff = mesh(riderArms, sleeveGeometry, cuffMaterial);
    const elbow = mesh(riderArms, gloveGeometry, coat);
    elbow.scale.set(.091, .088, .091);
    const mitten = new THREE.Group();
    riderArms.add(mitten);
    const palm = mesh(mitten, gloveGeometry, gloveMaterial);
    palm.scale.set(.064, .061, .082);
    const fingers = mesh(mitten, gloveGeometry, rubber, 0, -.040, .021);
    fingers.scale.set(.056, .031, .057);
    const thumb = mesh(mitten, gloveGeometry, gloveMaterial, -side * .046, -.027, .049);
    thumb.scale.set(.030, .041, .047);
    return { side, upper, forearm, cuff, elbow, mitten,
      shoulder: new THREE.Vector3(side * .23, 1.27, -.43),
      bend: new THREE.Vector3(), wrist: new THREE.Vector3(), direction: new THREE.Vector3() };
  });
  function fitSleeve(part, from, to, radius, direction) {
    direction.copy(to).sub(from);
    part.position.copy(from).addScaledVector(direction, .5);
    part.scale.set(radius, direction.length(), radius);
    part.quaternion.setFromUnitVectors(UP, direction.normalize());
  }
  function updateRiderArms() {
    for (const arm of arms) {
      const { side, shoulder, bend, wrist, direction } = arm;
      wrist.set(side * gripLocalOffset.x, gripLocalOffset.y, gripLocalOffset.z).applyQuaternion(bars.quaternion).add(bars.position);
      bend.set(side * .41 + (wrist.x - side * gripLocalOffset.x) * .3, 1.00, -.27);
      fitSleeve(arm.upper, shoulder, bend, .089, direction);
      fitSleeve(arm.forearm, bend, wrist, .073, direction);
      arm.elbow.position.copy(bend);
      arm.cuff.position.copy(wrist).addScaledVector(direction, -.041);
      arm.cuff.quaternion.copy(arm.forearm.quaternion);
      arm.cuff.scale.set(.068, .075, .068);
      arm.mitten.position.copy(wrist);
      arm.mitten.quaternion.copy(bars.quaternion);
    }
  }
  updateRiderArms();
  const hitch = new THREE.Vector3(0, 0.333, -1.50);
  const driver = new THREE.Vector3(0, 0.04, -0.47);

  let isGltfActive = false;
  let trackPhase = 0;
  const gltfTrackScrollers = [];
  const gltfBogieWheels = [];

  function applyGltfMesh(modelClone) {
    isGltfActive = true;
    for (const child of root.children) {
      if (child !== body) child.visible = false;
    }
    for (const child of body.children) {
      if (child !== riderArms && child !== bars) child.visible = false;
    }
    body.add(modelClone);
    body.updateMatrixWorld(true);

    const v = new THREE.Vector3();
    let minGripX = Infinity, maxGripX = -Infinity;
    let sumGripY = 0, sumGripZ = 0, gripCount = 0;
    const handlebarMeshes = [];
    const localBox = new THREE.Box3();
    const localSize = new THREE.Vector3();
    const localCenter = new THREE.Vector3();

    modelClone.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry) return;
      computeLocalBox(obj, body, localBox);
      if (localBox.isEmpty()) return;
      localBox.getSize(localSize);
      localBox.getCenter(localCenter);

    // 1. Поиск руля
      const isNamedBar = /handle|bar|steer|руль|rul/i.test(obj.name) && !/bumper|front|guard|ski/i.test(obj.name);
      const isCockpitBar =
        Math.abs(localCenter.x) < 0.14 &&
        localCenter.y > 0.78 && localCenter.y < 1.35 &&
        localCenter.z > -0.18 && localCenter.z < 0.55 &&
        localSize.x > 0.40 && localSize.x < 1.05 &&
        localSize.y < 0.38 && localSize.z < 0.48;

      if (isNamedBar || isCockpitBar) {
        handlebarMeshes.push(obj);
      }

      // 2. Поиск гусеницы для анимации протектора
      const isNamedTrack = /track|belt|tread|гусениц|crawler|caterpillar/i.test(obj.name);
      const isBottomTrack =
        localBox.max.y < 0.56 &&
        localBox.min.y < 0.14 &&
        localBox.max.z < 0.50 &&
        localBox.min.z < -0.60 &&
        Math.abs(localCenter.x) < 0.35 &&
        localSize.z > 0.85 &&
        localSize.x < 0.75;

      if (isNamedTrack || isBottomTrack) {
        const uvInfo = detectTrackUvAxis(obj, body);
        const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const clonedMats = origMats.map((m) => {
          if (!m) return m;
          const cm = m.clone();
          if (!cm.map) {
            cm.map = getFallbackTreadTexture();
            cm.roughness = Math.max(cm.roughness ?? 0.8, 0.85);
          }
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) {
            if (cm[key]) {
              cm[key] = cm[key].clone();
              cm[key].wrapS = THREE.RepeatWrapping;
              cm[key].wrapT = THREE.RepeatWrapping;
              cm[key].needsUpdate = true;
            }
          }
          return cm;
        });
        obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
        gltfTrackScrollers.push({ materials: clonedMats, axis: uvInfo.axis, sign: uvInfo.sign });
      }

      // 3. Поиск опорных катков гусеницы
      const isNamedWheel = /wheel|bogie|roller|sprocket|каток|колес/i.test(obj.name);
      const isSmallRoller =
        localBox.max.y < 0.48 &&
        localBox.max.z < 0.45 &&
        localBox.min.z < -0.35 &&
        localSize.y > 0.08 && localSize.y < 0.34 &&
        Math.abs(localSize.y - localSize.z) < 0.06 &&
        localSize.x < 0.25;

      if (isNamedWheel || isSmallRoller) {
        const pivot = new THREE.Group();
        pivot.position.copy(localCenter);
        body.add(pivot);
        body.updateMatrixWorld(true);
        pivot.attach(obj);
        gltfBogieWheels.push({ pivot, radius: Math.max(0.05, localSize.y * 0.5) });
      }

      // 4. Поиск грипсов руля для точного хвата рук
      const pos = obj.geometry.attributes?.position;
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 2500));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        if (obj.isSkinnedMesh && obj.applyBoneTransform) obj.applyBoneTransform(i, v);
        v.applyMatrix4(obj.matrixWorld);
        body.worldToLocal(v);
        if (v.y > 0.80 && v.y < 1.32 && v.z > -0.15 && v.z < 0.50 && Math.abs(v.x) > 0.20 && Math.abs(v.x) < 0.52) {
          if (v.x < minGripX) minGripX = v.x;
          if (v.x > maxGripX) maxGripX = v.x;
          sumGripY += v.y;
          sumGripZ += v.z;
          gripCount++;
        }
      }
    });

    const gripHalfWidth = gripCount > 10 && maxGripX - minGripX > 0.35
      ? THREE.MathUtils.clamp((maxGripX - minGripX) * 0.44, 0.24, 0.40)
      : 0.315;
    const gripY = gripCount > 10 ? sumGripY / gripCount : 1.12;
    const gripZ = gripCount > 10 ? sumGripZ / gripCount : 0.16;

    for (const barChild of bars.children) barChild.visible = false;

    if (handlebarMeshes.length > 0) {
      const combinedBarBox = new THREE.Box3();
      const tmpBox = new THREE.Box3();
      for (const hb of handlebarMeshes) {
        computeLocalBox(hb, body, tmpBox);
        combinedBarBox.union(tmpBox);
      }
      const hbCenter = combinedBarBox.getCenter(new THREE.Vector3());
      bars.position.set(0, hbCenter.y, hbCenter.z);
      body.updateMatrixWorld(true);
      for (const hb of handlebarMeshes) {
        bars.attach(hb);
      }
    } else {
      bars.position.set(0, gripY - 0.04, gripZ + 0.03);
      body.updateMatrixWorld(true);
      extractMergedHandlebars(modelClone, body, bars, gripY, gripZ, gripHalfWidth);
    }

    gripLocalOffset.set(
      gripHalfWidth,
      gripY - bars.position.y,
      gripZ - bars.position.z,
    );
    updateRiderArms();
  }

      // 2. Поиск гусеницы для анимации протектора
      const isNamedTrack = /track|belt|tread|гусениц|crawler|caterpillar/i.test(obj.name);
      const isBottomTrack =
        localBox.max.y < 0.56 &&
        localBox.min.y < 0.14 &&
        localBox.max.z < 0.50 &&
        localBox.min.z < -0.60 &&
        Math.abs(localCenter.x) < 0.35 &&
        localSize.z > 0.85 &&
        localSize.x < 0.75;

      if (isNamedTrack || isBottomTrack) {
        const uvInfo = detectTrackUvAxis(obj, body);
        const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const clonedMats = origMats.map((m) => {
          if (!m) return m;
          const cm = m.clone();
          if (!cm.map) {
            cm.map = getFallbackTreadTexture();
            cm.roughness = Math.max(cm.roughness ?? 0.8, 0.85);
          }
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) {
            if (cm[key]) {
              cm[key] = cm[key].clone();
              cm[key].wrapS = THREE.RepeatWrapping;
              cm[key].wrapT = THREE.RepeatWrapping;
              cm[key].needsUpdate = true;
            }
          }
          return cm;
        });
        obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
        gltfTrackScrollers.push({ materials: clonedMats, axis: uvInfo.axis, sign: uvInfo.sign });
      }

      // 3. Поиск опорных катков гусеницы
      const isNamedWheel = /wheel|bogie|roller|sprocket|каток|колес/i.test(obj.name);
      const isSmallRoller =
        localBox.max.y < 0.48 &&
        localBox.max.z < 0.45 &&
        localBox.min.z < -0.35 &&
        localSize.y > 0.08 && localSize.y < 0.34 &&
        Math.abs(localSize.y - localSize.z) < 0.06 &&
        localSize.x < 0.25;

      if (isNamedWheel || isSmallRoller) {
        const pivot = new THREE.Group();
        pivot.position.copy(localCenter);
        body.add(pivot);
        body.updateMatrixWorld(true);
        pivot.attach(obj);
        gltfBogieWheels.push({ pivot, radius: Math.max(0.05, localSize.y * 0.5) });
      }

      // 4. Поиск грипсов руля для точного хвата рук
      const pos = obj.geometry.attributes?.position;
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 2500));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i);
        if (obj.isSkinnedMesh && obj.applyBoneTransform) obj.applyBoneTransform(i, v);
        v.applyMatrix4(obj.matrixWorld);
        body.worldToLocal(v);
        if (v.y > 0.80 && v.y < 1.32 && v.z > -0.15 && v.z < 0.50 && Math.abs(v.x) > 0.20 && Math.abs(v.x) < 0.52) {
          if (v.x < minGripX) minGripX = v.x;
          if (v.x > maxGripX) maxGripX = v.x;
          sumGripY += v.y;
          sumGripZ += v.z;
          gripCount++;
        }
      }
    });

    const gripHalfWidth = gripCount > 10 && maxGripX - minGripX > 0.35
      ? THREE.MathUtils.clamp((maxGripX - minGripX) * 0.44, 0.24, 0.40)
      : 0.315;
    const gripY = gripCount > 10 ? sumGripY / gripCount : 1.12;
    const gripZ = gripCount > 10 ? sumGripZ / gripCount : 0.16;

    for (const barChild of bars.children) barChild.visible = false;

    if (handlebarMeshes.length > 0) {
      const combinedBarBox = new THREE.Box3();
      const tmpBox = new THREE.Box3();
      for (const hb of handlebarMeshes) {
        computeLocalBox(hb, body, tmpBox);
        combinedBarBox.union(tmpBox);
      }
      const hbCenter = combinedBarBox.getCenter(new THREE.Vector3());
      bars.position.set(0, hbCenter.y, hbCenter.z);
      body.updateMatrixWorld(true);
      for (const hb of handlebarMeshes) {
        bars.attach(hb);
      }
    } else {
      bars.position.set(0, gripY - 0.04, gripZ + 0.03);
      body.updateMatrixWorld(true);
      extractMergedHandlebars(modelClone, body, bars, gripY, gripZ, gripHalfWidth);
    }

    gripLocalOffset.set(
      gripHalfWidth,
      gripY - bars.position.y,
      gripZ - bars.position.z,
    );
    updateRiderArms();
  }

  function advanceTrack(dt, speed) {
    if (dt <= 0 || Math.abs(speed) < 0.005) return;
    trackPhase += speed * dt;

    if (!isGltfActive) {
      const perimeter = 3.88;
      for (const item of proceduralTreads) {
        const s = (((trackPhase / perimeter + item.offset) % 1) + 1) % 1;
        const dist = s * perimeter;
        if (dist < 1.42) {
          // Нижняя ветвь (едет назад при движении вперёд)
          item.mesh.position.set(0, 0.055, 0.16 - dist);
          item.mesh.rotation.x = 0;
        } else if (dist < 1.90) {
          // Задний загиб
          const t = (dist - 1.42) / 0.48;
          const a = Math.PI * t;
          item.mesh.position.set(0, 0.245 - Math.cos(a) * 0.19, -1.26 - Math.sin(a) * 0.14);
          item.mesh.rotation.x = -a;
        } else if (dist < 3.43) {
          // Верхняя ветвь (едет вперёд)
          const t = (dist - 1.90) / 1.53;
          item.mesh.position.set(0, 0.435, -1.26 + t * 1.53);
          item.mesh.rotation.x = 0;
        } else {
          // Передний загиб
          const t = (dist - 3.43) / 0.45;
          const a = Math.PI * t;
          item.mesh.position.set(0, 0.245 + Math.cos(a) * 0.19, 0.27 + Math.sin(a) * 0.12);
          item.mesh.rotation.x = a;
        }
      }
      for (const wheel of proceduralWheels) {
        wheel.rotation.x += (speed * dt) / 0.101;
      }
      return;
    }

    for (const scroller of gltfTrackScrollers) {
      for (const mat of scroller.materials) {
        if (!mat) continue;
        for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) {
          if (mat[key]) {
            mat[key].offset[scroller.axis] += speed * dt * 1.35 * scroller.sign;
          }
        }
      }
    }
    for (const wheel of gltfBogieWheels) {
      wheel.pivot.rotation.x += (speed * dt) / wheel.radius;
    }
  }

  if (snowmobileTemplates.has(variant)) {
    applyGltfMesh(snowmobileTemplates.get(variant).clone(true));
  } else {
    const list = snowmobileCallbacks.get(variant) || [];
    list.push(applyGltfMesh);
    snowmobileCallbacks.set(variant, list);
  }

  return {
    root,
    setRiderVisible(visible) { riderArms.visible = visible; },
    getHitch(out) { return root.localToWorld(out.copy(hitch)); },
    getDriverPosition(out) { return root.localToWorld(out.copy(driver)); },
    setSteer(value) {
      bars.rotation.y = -value * 0.44;
      updateRiderArms();
      for (const ski of skis) ski.rotation.y = -value * 0.38;
    },
    setSuspension(lean, pitch) {
      body.rotation.z = lean;
      body.rotation.x = pitch;
    },
    advanceTrack,
    dispose() {
      root.removeFromParent();
      const geometries = new Set();
      const materials = new Set();
      root.traverse(part => {
        if (part.geometry) geometries.add(part.geometry);
        if (part.material) materials.add(part.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}

export function createSnowmobile(scene, world, spawn, {
  variant = 'weak',
  label = 'Снегоход',
  offsetX = -1.8,
  offsetZ = -4.1,
  maxSpeed = 15,
  accel = 7.3,
} = {}) {
  const model = createSnowmobileModel(scene, variant);
  model.root.name = `Snowmobile ${variant}`;
  const parked = new THREE.Vector3(spawn.x + offsetX, 0, spawn.z + offsetZ);
  const forward = new THREE.Vector3(0, 0, -1);
  const velocity = new THREE.Vector3();
  const hitch = new THREE.Vector3();
  const position = model.root.position;
  let riding = false;
  let yaw = Math.PI;
  let speed = 0;
  let steering = 0;
  let lean = 0;
  let pitch = 0;

  function updatePose() {
    position.y = world.surfaceHeight(position.x, position.z);
    model.root.rotation.y = yaw;
    model.getHitch(hitch);
    model.setSteer(steering);
    model.setSuspension(lean, pitch);
  }

  function reset() {
    riding = false;
    model.setRiderVisible(false);
    yaw = Math.PI;
    speed = steering = lean = pitch = 0;
    position.copy(parked);
    if (world.advanceFootprint(position.x, position.z, position.x, position.z - 0.5,
      VEHICLE_HALF_WIDTH, VEHICLE_HALF_DEPTH, yaw, 0) < 1) {
      position.set(spawn.x + (offsetX > 0 ? 1.5 : -0.5), 0, spawn.z - 5.5);
    }
    forward.set(0, 0, -1);
    velocity.set(0, 0, 0);
    updatePose();
  }

  function inRange(player) {
    return Math.hypot(player.x - position.x, player.z - position.z) <= MOUNT_RANGE &&
      world.canWalkPath(player.x, player.z, position.x, position.z);
  }

  function toggle(player) {
    if (riding) {
      if (velocity.lengthSq() > 2) return 'moving';
      for (const [side, along] of [[1.40, -.47], [-1.40, -.47], [0, -2.16], [0, 2.16]]) {
        const x = position.x + forward.z * side + forward.x * along;
        const z = position.z - forward.x * side + forward.z * along;
        if (!world.canWalkPath(position.x, position.z, x, z)) continue;
        player.set(x, world.surfaceHeight(x, z), z);
        riding = false;
        model.setRiderVisible(false);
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
    const speedRatio = Math.abs(speed) / maxSpeed;
    const braking = brake || throttle * speed < -0.7;
    const resistance = braking ? 4.6 : throttle ? 0.36 : 0.57;
    const acceleration = braking ? 0 : (throttle >= 0 ? accel : accel * 0.5) * throttle;
    speed = THREE.MathUtils.clamp(speed * Math.exp(-resistance * dt) + acceleration * dt, -4.1, maxSpeed);
    if (Math.abs(speed) < 0.025 && !throttle) speed = 0;
    const turn = steering * speed / (2.9 + 8.4 * speedRatio) * 1.28;
    const headingChange = -turn * dt;
    const nextYaw = yaw + headingChange;
    forward.set(Math.sin(nextYaw), 0, Math.cos(nextYaw));

    const along = velocity.dot(forward);
    velocity.addScaledVector(forward, -along).multiplyScalar(Math.exp(-(braking ? 3.5 : 2.45) * dt));
    velocity.addScaledVector(forward, speed);
    if (velocity.lengthSq() < 0.0006) velocity.set(0, 0, 0);
    const x = position.x + velocity.x * dt;
    const z = position.z + velocity.z * dt;
    const travel = world.advanceFootprint(position.x, position.z, x, z,
      VEHICLE_HALF_WIDTH, VEHICLE_HALF_DEPTH, yaw, headingChange);
    position.x = THREE.MathUtils.lerp(position.x, x, travel);
    position.z = THREE.MathUtils.lerp(position.z, z, travel);
    yaw += headingChange * travel;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    forward.set(Math.sin(yaw), 0, Math.cos(yaw));
    if (travel < 1) {
      speed = 0;
      velocity.set(0, 0, 0);
    }
    lean = THREE.MathUtils.damp(lean, THREE.MathUtils.clamp(turn * speed * 0.039, -0.21, 0.21), 7, dt);
    pitch = THREE.MathUtils.damp(pitch, THREE.MathUtils.clamp((speed - oldSpeed) / dt * 0.012, -0.14, 0.10), 7, dt);
    model.advanceTrack(dt, speed);
    updatePose();
  }

  reset();
  return {
    variant, label, position, forward, hitch, inRange, toggle, update, reset,
    get riding() { return riding; },
    get yaw() { return yaw; },
    get speed() { return speed; },
    getDriverPosition: model.getDriverPosition,
    getSnapshot() { return { x: position.x, y: position.y, z: position.z, yaw, steer: steering }; },
  };
}
