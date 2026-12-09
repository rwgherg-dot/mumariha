// js/FishingCabin.js
import * as THREE from 'three';

const ATLAS = {
  WOOD_DARK:   { u0: 0.00, v0: 0.75, u1: 0.25, v1: 1.00 },
  WOOD_MID:    { u0: 0.25, v0: 0.75, u1: 0.50, v1: 1.00 },
  WOOD_LIGHT:  { u0: 0.50, v0: 0.75, u1: 0.75, v1: 1.00 },
  RUST:        { u0: 0.75, v0: 0.75, u1: 1.00, v1: 1.00 },
  BRUSH_METAL: { u0: 0.00, v0: 0.50, u1: 0.25, v1: 0.75 },
  FRIDGE:      { u0: 0.25, v0: 0.50, u1: 0.50, v1: 0.75 },
  MATTRESS:    { u0: 0.50, v0: 0.50, u1: 0.75, v1: 0.75 },
  BLANKET:     { u0: 0.75, v0: 0.50, u1: 1.00, v1: 0.75 },
  PILLOW:      { u0: 0.00, v0: 0.25, u1: 0.25, v1: 0.50 },
  RUG:         { u0: 0.25, v0: 0.25, u1: 0.50, v1: 0.50 },
  RUG_BORDER:  { u0: 0.50, v0: 0.25, u1: 0.75, v1: 0.50 },
  BUCKET:      { u0: 0.75, v0: 0.25, u1: 1.00, v1: 0.50 },
  JAR:         { u0: 0.00, v0: 0.00, u1: 0.25, v1: 0.25 },
  CHROME:      { u0: 0.25, v0: 0.00, u1: 0.50, v1: 0.25 },
  FROST:       { u0: 0.50, v0: 0.00, u1: 0.75, v1: 0.25 },
  FIRE:        { u0: 0.75, v0: 0.00, u1: 1.00, v1: 0.25 },
};

function setUVRect(geo, r) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0));
  }
  uv.needsUpdate = true;
}

function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
}

function makeSolidCanvas(hex) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const ctx = c.getContext('2d');
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 1, 1);
  return c;
}

function loadTextures() {
  const loader = new THREE.TextureLoader();

  const atlas = new THREE.CanvasTexture(makeSolidCanvas(0xffffff));
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;

  loader.load(
    'assets/cabin_atlas.webp',
    (tex) => {
      atlas.image = tex.image;
      atlas.needsUpdate = true;
      console.info('[FishingCabin] atlas loaded');
    },
    undefined,
    () => {
      console.warn('[FishingCabin] atlas not found -> solid-color fallback');
    }
  );

  const woodTile = new THREE.CanvasTexture(makeSolidCanvas(0xffffff));
  woodTile.colorSpace = THREE.SRGBColorSpace;
  woodTile.wrapS = woodTile.wrapT = THREE.RepeatWrapping;
  woodTile.magFilter = THREE.LinearFilter;
  woodTile.minFilter = THREE.LinearMipmapLinearFilter;
  woodTile.anisotropy = 4;
  woodTile.needsUpdate = true;

  loader.load(
    'assets/wood_tile.webp',
    (tex) => {
      woodTile.image = tex.image;
      woodTile.needsUpdate = true;
      console.info('[FishingCabin] wood tile loaded');
    },
    undefined,
    () => {
      console.warn('[FishingCabin] wood tile not found -> solid-color fallback');
    }
  );

  return { atlas, woodTile };
}

export function createFishingCabin({ x = 0, y = 0, z = 0, yaw = 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'FishingCabin';
  group.position.set(x, y, z);
  group.rotation.y = yaw;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  // Перевод мировых координат в локальные координаты избы
  function worldToLocal(wx, wz) {
    const dx = wx - x;
    const dz = wz - z;
    return {
      lx: dx * cosY - dz * sinY,
      lz: dx * sinY + dz * cosY,
    };
  }

  // Перевод локальной точки избы в мировые координаты
  function localToWorld(lx, ly, lz) {
    return new THREE.Vector3(
      x + lx * cosY + lz * sinY,
      y + ly,
      z - lx * sinY + lz * cosY
    );
  }

  const localBoxes = [];
  const colliders = [];
  const interactables = [];
  const updaters = [];

  const { atlas, woodTile } = loadTextures();
  const texturesToDispose = [atlas, woodTile];

  const C = {
    floorA: 0x8a5e3a, floorB: 0x74502f,
    wall: 0x9c6b3f,
    beam: 0x3d2616, ceiling: 0x4a2f1c,
    woodDark: 0x5a3a22, woodMid: 0x8a5a34, woodLight: 0xb07b4a,
    mattress: 0xf0e8d8, blanket: 0x8b2f2f, pillow: 0xf5f1e6,
    stove: 0x3a3a3a, stoveMetal: 0x8a8a8a,
    fridge: 0xf4f0e6, fridgeDark: 0xd8d8d0, handle: 0xc8c8c8,
    glass: 0xa8d0f0, lampShade: 0x2f2f33, bulb: 0xffe0a0,
    switchPlate: 0xece6d8, switchToggle: 0x5a5a5a,
    rug: 0x8a3a2a, rugBorder: 0xd8c8a8,
    bucket: 0x4a6a8a, jar: 0x8fb8a0, metal: 0xc0c4c8,
    snow: 0xe5eff6,
  };

  const mk = (color, opts = {}) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: opts.roughness ?? 0.9,
      metalness: opts.metalness ?? 0.0,
    });
    if (opts.atlasRegion) {
      mat.map = atlas;
      mat.userData.uvRegion = opts.atlasRegion;
    }
    if (opts.tile) {
      mat.map = woodTile;
      mat.userData.usesTile = true;
    }
    for (const k of [
      'transparent', 'opacity', 'side', 'emissive',
      'emissiveIntensity', 'emissiveMap', 'depthWrite',
      'alphaTest', 'polygonOffset', 'polygonOffsetFactor',
    ]) {
      if (opts[k] !== undefined) mat[k] = opts[k];
    }
    return mat;
  };

  const M = {
    floorA:       mk(C.floorA,       { tile: true, roughness: 0.95 }),
    floorB:       mk(C.floorB,       { tile: true, roughness: 0.95 }),
    wall:         mk(C.wall,         { tile: true, roughness: 0.95 }),
    ceiling:      mk(C.ceiling,      { tile: true, roughness: 1.0 }),
    beam:         mk(C.beam,         { atlasRegion: ATLAS.WOOD_DARK }),
    woodDark:     mk(C.woodDark,     { atlasRegion: ATLAS.WOOD_DARK }),
    woodMid:      mk(C.woodMid,      { atlasRegion: ATLAS.WOOD_MID }),
    woodLight:    mk(C.woodLight,    { atlasRegion: ATLAS.WOOD_LIGHT }),
    mattress:     mk(C.mattress,     { atlasRegion: ATLAS.MATTRESS, roughness: 1.0 }),
    blanket:      mk(C.blanket,      { atlasRegion: ATLAS.BLANKET, roughness: 1.0 }),
    pillow:       mk(C.pillow,       { atlasRegion: ATLAS.PILLOW, roughness: 1.0 }),
    stove:        mk(C.stove,        { atlasRegion: ATLAS.RUST, roughness: 0.7, metalness: 0.3 }),
    stoveMetal:   mk(C.stoveMetal,   { atlasRegion: ATLAS.BRUSH_METAL, roughness: 0.45, metalness: 0.6 }),
    metal:        mk(C.metal,        { atlasRegion: ATLAS.CHROME, roughness: 0.35, metalness: 0.85 }),
    fridge:       mk(C.fridge,       { atlasRegion: ATLAS.FRIDGE, roughness: 0.55 }),
    fridgeDark:   mk(C.fridgeDark,   { atlasRegion: ATLAS.BRUSH_METAL, roughness: 0.5, metalness: 0.3 }),
    handle:       mk(C.handle,       { atlasRegion: ATLAS.CHROME, roughness: 0.25, metalness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({
      color: C.glass, transparent: true, opacity: 0.42,
      map: atlas, roughness: 0.1, metalness: 0.0, flatShading: true,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    lampShade: new THREE.MeshStandardMaterial({
      color: C.lampShade, flatShading: true, roughness: 0.8,
      side: THREE.DoubleSide,
    }),
    rug:          mk(C.rug,          { atlasRegion: ATLAS.RUG, roughness: 1.0 }),
    rugBorder:    mk(C.rugBorder,    { atlasRegion: ATLAS.RUG_BORDER, roughness: 1.0 }),
    bucket:       mk(C.bucket,       { atlasRegion: ATLAS.BUCKET, roughness: 0.6, metalness: 0.5 }),
    jar:          mk(C.jar,          { atlasRegion: ATLAS.JAR, roughness: 0.7 }),
    switchPlate:  mk(C.switchPlate,  { atlasRegion: ATLAS.PILLOW }),
    switchToggle: mk(C.switchToggle, { roughness: 0.5, metalness: 0.4 }),
    snow:         mk(C.snow,         { roughness: 0.93 }),
  };

  M.glass.userData.uvRegion = ATLAS.FROST;

  const fireMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xffffff,
    emissiveMap: atlas,
    emissiveIntensity: 1.3,
    flatShading: true,
    roughness: 1.0,
  });
  fireMat.userData.uvRegion = ATLAS.FIRE;
  M.fire = fireMat;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: C.bulb, emissive: 0xffcc66, emissiveIntensity: 1.2,
    flatShading: true,
  });

  function prepareGeo(geo, material, opts = {}) {
    const region = opts.uvRegion || material.userData?.uvRegion;
    if (region) setUVRect(geo, region);
    if (!region && (opts.uvScale || material.userData?.usesTile)) {
      const s = opts.uvScale || [1, 1];
      scaleUV(geo, s[0], s[1]);
    }
    return geo;
  }

  function addBox(parent, w, h, d, lx, ly, lz, material, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    prepareGeo(geo, material, opts);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(lx, ly, lz);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    mesh.castShadow = opts.cast ?? true;
    mesh.receiveShadow = opts.receive ?? true;
    parent.add(mesh);
    return mesh;
  }

  function addCylinder(parent, rTop, rBot, h, seg, lx, ly, lz, material, opts = {}) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    prepareGeo(geo, material, opts);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(lx, ly, lz);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    mesh.castShadow = opts.cast ?? true;
    mesh.receiveShadow = opts.receive ?? true;
    parent.add(mesh);
    return mesh;
  }

  function addCollider(w, h, d, lx, ly, lz, tag = null) {
    const entry = {
      tag,
      active: true,
      minX: lx - w / 2,
      maxX: lx + w / 2,
      minY: ly - h / 2,
      maxY: ly + h / 2,
      minZ: lz - d / 2,
      maxZ: lz + d / 2,
    };
    localBoxes.push(entry);

    // Мировой AABB для совместимости с colliders
    const corners = [
      localToWorld(entry.minX, entry.minY, entry.minZ),
      localToWorld(entry.maxX, entry.minY, entry.minZ),
      localToWorld(entry.minX, entry.maxY, entry.maxZ),
      localToWorld(entry.maxX, entry.maxY, entry.maxZ),
      localToWorld(entry.minX, entry.minY, entry.maxZ),
      localToWorld(entry.maxX, entry.minY, entry.maxZ),
    ];
    const box3 = new THREE.Box3().setFromPoints(corners);
    colliders.push(box3);
    return entry;
  }

  function registerInteractable(meshes, entry) {
    for (const m of meshes) m.userData.interactable = entry;
    interactables.push(entry);
    return entry;
  }

  // РАЗМЕРЫ
  const W = 10, D = 8, H = 3.2, T = 0.2;

  // Фундамент/цоколь под домом (чтобы не висел в воздухе на уклоне)
  addBox(group, W + 0.5, 0.7, D + 0.5, 0, -0.35, 0, M.beam, { cast: false });

  // ПОЛ
  const planks = 12;
  const pw = W / planks;
  for (let i = 0; i < planks; i++) {
    const px = -W / 2 + pw / 2 + i * pw;
    addBox(group, pw - 0.02, 0.2, D, px, -0.1, 0,
      i % 2 ? M.floorA : M.floorB,
      { cast: false, uvScale: [1, 5] });
  }

  // Крыльцо перед дверью
  addBox(group, 2.2, 0.16, 1.3, 0, -0.08, D / 2 + 0.65, M.woodDark, { uvScale: [2, 1] });

  // СТЕНЫ
  const wallUV = [4, 2];

  // Передняя (z = +4.1), проём x in [-0.7, 0.7], y in [0, 2.2]
  const fz = D / 2 + T / 2;
  addBox(group, 4.3, H, T, -2.85, H / 2, fz, M.wall, { uvScale: wallUV });
  addCollider(4.3, H, T, -2.85, H / 2, fz);
  addBox(group, 4.3, H, T, 2.85, H / 2, fz, M.wall, { uvScale: wallUV });
  addCollider(4.3, H, T, 2.85, H / 2, fz);
  addBox(group, 1.4, H - 2.2, T, 0, 2.2 + (H - 2.2) / 2, fz, M.wall, { uvScale: [1.4, 1] });

  // Задняя (z = -4.1), окно x in [-1, 1], y in [1.1, 2.3]
  const bz = -(D / 2 + T / 2);
  addBox(group, 4, H, T, -3, H / 2, bz, M.wall, { uvScale: wallUV });
  addCollider(4, H, T, -3, H / 2, bz);
  addBox(group, 4, H, T, 3, H / 2, bz, M.wall, { uvScale: wallUV });
  addCollider(4, H, T, 3, H / 2, bz);
  addBox(group, 2, 1.1, T, 0, 0.55, bz, M.wall, { uvScale: [2, 1] });
  addCollider(2, 1.1, T, 0, 0.55, bz);
  addBox(group, 2, H - 2.3, T, 0, 2.3 + (H - 2.3) / 2, bz, M.wall, { uvScale: [2, 1] });

  // Боковые
  addBox(group, T, H, D + T * 2, -W / 2 - T / 2, H / 2, 0, M.wall, { uvScale: [4, 2] });
  addCollider(T, H, D + T * 2, -W / 2 - T / 2, H / 2, 0);
  addBox(group, T, H, D + T * 2, W / 2 + T / 2, H / 2, 0, M.wall, { uvScale: [4, 2] });
  addCollider(T, H, D + T * 2, W / 2 + T / 2, H / 2, 0);

  // ОКНО
  const winZ = -4.05, winY = 1.7;
  addBox(group, 2.1, 0.09, 0.14, 0, 2.3, winZ, M.woodDark);
  addBox(group, 2.1, 0.09, 0.14, 0, 1.1, winZ, M.woodDark);
  addBox(group, 0.09, 1.3, 0.14, -1.0, winY, winZ, M.woodDark);
  addBox(group, 0.09, 1.3, 0.14, 1.0, winY, winZ, M.woodDark);
  addBox(group, 0.06, 1.2, 0.08, 0, winY, winZ, M.woodDark);
  addBox(group, 2.0, 0.06, 0.08, 0, winY, winZ, M.woodDark);
  addBox(group, 2.0, 1.2, 0.03, 0, winY, winZ, M.glass, { cast: false });

  // ДВЕРНАЯ КОРОБКА И ДВЕРЬ
  addBox(group, 1.5, 0.1, 0.24, 0, 2.25, 4.05, M.woodDark);
  addBox(group, 0.1, 2.2, 0.24, -0.75, 1.1, 4.05, M.woodDark);
  addBox(group, 0.1, 2.2, 0.24, 0.75, 1.1, 4.05, M.woodDark);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.68, 0, 4.05);
  const doorLeaf = addBox(doorPivot, 1.36, 2.16, 0.07, 0.68, 1.08, 0, M.woodMid, { uvScale: [1, 2] });
  const doorHandleOut = addBox(doorPivot, 0.04, 0.18, 0.14, 1.20, 1.05, 0, M.handle);
  group.add(doorPivot);

  const doorCollider = addCollider(1.4, 2.2, 0.24, 0, 1.1, fz, 'door');
  let doorOpen = false;
  function setDoor(open) {
    doorOpen = open;
    doorCollider.active = !open;
  }
  setDoor(false);

  // ПОТОЛОК + БАЛКИ + ДВУСКАТНАЯ КРЫША СНЕГОМ СНАРУЖИ
  addBox(group, W + T * 2, 0.1, D + T * 2, 0, H + 0.05, 0, M.ceiling,
    { cast: false, uvScale: [6, 5] });
  for (const bx of [-3.75, -1.25, 1.25, 3.75]) {
    addBox(group, 0.22, 0.22, D, bx, H - 0.11, 0, M.beam, { uvScale: [1, 4] });
  }
  addBox(group, W, 0.22, 0.22, 0, H - 0.11, 0, M.beam, { uvScale: [4, 1] });

  // Скатная крыша поверх потолка (чтобы снаружи дом смотрелся полноценной избой)
  const roofRise = 1.65;
  const roofRun = W / 2 + 0.65;
  const roofSlope = Math.hypot(roofRun, roofRise);
  const roofAngle = Math.atan2(roofRise, roofRun);
  for (const side of [-1, 1]) {
    addBox(
      group,
      roofSlope,
      0.16,
      D + 1.1,
      side * (roofRun / 2),
      H + roofRise / 2 + 0.06,
      0,
      M.beam,
      { rz: -side * roofAngle, uvScale: [4, 3] }
    );
    addBox(
      group,
      roofSlope * 0.96,
      0.14,
      D + 1.0,
      side * (roofRun / 2),
      H + roofRise / 2 + 0.20,
      0,
      M.snow,
      { rz: -side * roofAngle, cast: false }
    );
  }
  // Фронтоны спереди и сзади крыши
  const gableShape = new THREE.Shape([
    new THREE.Vector2(-W / 2 - 0.1, 0),
    new THREE.Vector2(W / 2 + 0.1, 0),
    new THREE.Vector2(0, roofRise),
  ]);
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.18, bevelEnabled: false });
  gableGeo.translate(0, 0, -0.09);
  prepareGeo(gableGeo, M.wall, { uvScale: [2, 1] });
  for (const gz of [fz, bz]) {
    const gableMesh = new THREE.Mesh(gableGeo, M.wall);
    gableMesh.position.set(0, H + 0.05, gz);
    gableMesh.castShadow = true;
    gableMesh.receiveShadow = true;
    group.add(gableMesh);
  }

  // КРОВАТЬ
  addBox(group, 2.4, 0.35, 2.6, -3.7, 0.2, -2.6, M.woodDark);
  addCollider(2.4, 0.6, 2.6, -3.7, 0.3, -2.6);
  addBox(group, 2.2, 0.25, 2.4, -3.7, 0.5, -2.6, M.mattress);
  addBox(group, 0.9, 0.18, 0.5, -4.15, 0.71, -3.55, M.pillow);
  addBox(group, 0.85, 0.16, 0.48, -3.35, 0.7, -3.55, M.pillow);
  addBox(group, 2.1, 0.14, 1.55, -3.7, 0.7, -2.05, M.blanket);
  addBox(group, 2.5, 0.9, 0.12, -3.7, 0.65, -3.95, M.woodDark);

  // СТОЛ + СКАМЬЯ + ТАБУРЕТ
  addBox(group, 2.2, 0.1, 1.2, 0, 0.78, 0.5, M.woodLight, { uvScale: [2, 1] });
  addCollider(2.2, 0.85, 1.2, 0, 0.42, 0.5);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, 0.1, 0.76, 0.1, sx * 0.98, 0.38, 0.5 + sz * 0.5, M.woodMid);
    }
  }
  addBox(group, 2.0, 0.09, 0.42, 0, 0.45, -0.55, M.woodMid, { uvScale: [2, 1] });
  addCollider(2.0, 0.5, 0.42, 0, 0.25, -0.55);
  addBox(group, 0.1, 0.44, 0.36, -0.85, 0.22, -0.55, M.woodDark);
  addBox(group, 0.1, 0.44, 0.36, 0.85, 0.22, -0.55, M.woodDark);
  addBox(group, 0.46, 0.08, 0.46, 1.55, 0.44, 0.5, M.woodMid);
  addCollider(0.46, 0.5, 0.46, 1.55, 0.25, 0.5);
  for (const [sx, sz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
    addBox(group, 0.07, 0.4, 0.07, 1.55 + sx, 0.2, 0.5 + sz, M.woodDark);
  }

  // Кружка
  const mugMat = new THREE.MeshStandardMaterial({
    color: 0x2f5f8f, flatShading: true, roughness: 0.5, map: atlas,
  });
  mugMat.userData.uvRegion = ATLAS.BUCKET;
  addCylinder(group, 0.07, 0.06, 0.13, 8, -0.65, 0.9, 0.35, mugMat);

  // Рыба на столе
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0x8c9ea8, flatShading: true, roughness: 0.4, metalness: 0.3, map: atlas,
  });
  fishMat.userData.uvRegion = ATLAS.CHROME;
  addBox(group, 0.42, 0.08, 0.14, 0.55, 0.87, 0.65, fishMat);
  addBox(group, 0.14, 0.08, 0.2, 0.82, 0.87, 0.65, fishMat, { ry: 0.5 });

  // ПЕЧКА + СВЕТ + ТРУБА + ПОЛЕННИЦА
  const stove = addBox(group, 1.2, 1.0, 1.0, 3.7, 0.5, -3.1, M.stove);
  addCollider(1.2, 1.0, 1.0, 3.7, 0.5, -3.1);
  addBox(group, 1.1, 0.06, 0.9, 3.7, 1.03, -3.1, M.stoveMetal);
  addBox(group, 0.55, 0.45, 0.05, 3.7, 0.45, -2.57, M.stoveMetal);
  addBox(group, 0.05, 0.26, 0.06, 3.45, 0.45, -2.53, M.metal);
  const fireMesh = addBox(group, 0.35, 0.22, 0.03, 3.7, 0.45, -2.55, M.fire, { cast: false });
  // Труба печки (выходит на крышу)
  addBox(group, 0.42, 4.1, 0.42, 3.7, 3.05, -3.45, M.stoveMetal);

  const fireLight = new THREE.PointLight(0xff7a22, 1.4, 9, 1.8);
  fireLight.position.set(3.7, 0.6, -2.4);
  fireLight.castShadow = false;
  group.add(fireLight);

  // Поленница
  const logGeoBase = new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6);
  for (const [i, p] of [[0, [2.35, 0.13, -3.55]], [1, [2.35, 0.13, -3.25]], [0, [2.35, 0.36, -3.4]]]) {
    const geo = logGeoBase.clone();
    scaleUV(geo, 2, 1);
    const log = new THREE.Mesh(geo, i % 2 ? M.woodMid : M.woodDark);
    log.rotation.z = Math.PI / 2;
    log.position.set(p[0], p[1], p[2]);
    log.castShadow = true;
    log.receiveShadow = true;
    group.add(log);
  }

  // ХОЛОДИЛЬНИК
  addBox(group, 0.9, 1.8, 0.9, 4.35, 0.9, 1.6, M.fridge);
  addCollider(0.9, 1.8, 0.9, 4.35, 0.9, 1.6);
  addBox(group, 0.94, 0.05, 0.94, 4.35, 1.28, 1.6, M.fridgeDark);
  addBox(group, 0.05, 0.5, 0.05, 3.86, 0.85, 1.9, M.handle);
  addBox(group, 0.05, 0.35, 0.05, 3.86, 1.55, 1.9, M.handle);
  addBox(group, 0.86, 0.06, 0.86, 4.35, 0.03, 1.6, M.fridgeDark);

  // ЛАМПА + СВЕТ
  addBox(group, 0.02, 0.35, 0.02, 0, H - 0.2, 0.5, M.beam, { cast: false });
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.32, 0.22, 8, 1, true),
    M.lampShade
  );
  shade.position.set(0, H - 0.45, 0.5);
  shade.castShadow = false;
  group.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulbMat);
  bulb.position.set(0, H - 0.52, 0.5);
  group.add(bulb);

  const lampLight = new THREE.PointLight(0xffd9a0, 1.2, 12, 1.6);
  lampLight.position.set(0, H - 0.6, 0.5);
  lampLight.castShadow = false;
  group.add(lampLight);

  // ВЫКЛЮЧАТЕЛЬ
  const switchGroup = new THREE.Group();
  switchGroup.position.set(1.05, 1.35, 3.97);
  const plate = addBox(switchGroup, 0.16, 0.22, 0.03, 0, 0, 0, M.switchPlate);
  const toggle = addBox(switchGroup, 0.07, 0.11, 0.06, 0, 0, -0.03, M.switchToggle);
  group.add(switchGroup);

  let lightOn = true;
  function setLight(on) {
    lightOn = on;
    lampLight.visible = on;
    bulbMat.emissiveIntensity = on ? 1.2 : 0.0;
    bulbMat.color.setHex(on ? C.bulb : 0x777777);
    toggle.rotation.x = on ? -0.25 : 0.25;
  }
  setLight(true);

  // ДЕКОР: ковёр, полка, ведро
  addBox(group, 2.6, 0.03, 1.6, 0, 0.02, 2.9, M.rug, { cast: false });
  addBox(group, 2.0, 0.035, 1.1, 0, 0.025, 2.9, M.rugBorder, { cast: false });

  addBox(group, 0.35, 0.05, 1.8, -4.8, 1.9, 1.0, M.woodMid, { uvScale: [1, 2] });
  addBox(group, 0.35, 0.06, 0.06, -4.8, 1.85, 0.25, M.woodDark);
  addBox(group, 0.35, 0.06, 0.06, -4.8, 1.85, 1.75, M.woodDark);
  addBox(group, 0.14, 0.22, 0.14, -4.8, 2.04, 0.55, M.jar);
  addBox(group, 0.14, 0.18, 0.14, -4.8, 2.02, 0.85, M.jar);
  addBox(group, 0.12, 0.24, 0.12, -4.8, 2.05, 1.25, M.jar);

  addCylinder(group, 0.18, 0.14, 0.35, 8, 3.0, 0.175, 2.9, M.bucket);

  // ОСВЕЩЕНИЕ ИЗБЫ (оставлена полная нагрузка из вашего плана)
  const hemi = new THREE.HemisphereLight(0xb8cbe8, 0x6b4a30, 0.45);
  hemi.position.set(0, H, 0);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xcfe0ff, 0.9);
  sun.position.set(-3, 7, -9);
  sun.target.position.set(0, 1.2, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -8;
  sun.shadow.camera.right = 8;
  sun.shadow.camera.top = 8;
  sun.shadow.camera.bottom = -8;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun);
  group.add(sun.target);

  // ИНТЕРАКТИВНЫЕ ЗОНЫ (с мировыми координатами для E)
  const doorZone = localToWorld(0, 1.1, 4.1);
  const switchZone = localToWorld(1.05, 1.35, 3.6);
  const stoveZone = localToWorld(3.7, 0.8, -2.1);

  registerInteractable([doorLeaf, doorHandleOut], {
    id: 'cabin-door',
    point: doorZone,
    radius: 2.1,
    getLabel: () => (doorOpen ? 'Закрыть дверь' : 'Открыть дверь'),
    onInteract: () => {
      setDoor(!doorOpen);
      return doorOpen ? 'Дверь открыта' : 'Дверь закрыта';
    },
  });

  registerInteractable([plate, toggle], {
    id: 'cabin-switch',
    point: switchZone,
    radius: 1.9,
    getLabel: () => (lightOn ? 'Выключить свет' : 'Включить свет'),
    onInteract: () => {
      setLight(!lightOn);
      return lightOn ? 'Свет в доме включён' : 'Свет в доме выключен';
    },
  });

  let fireBoost = 0;
  registerInteractable([stove, fireMesh], {
    id: 'cabin-stove',
    point: stoveZone,
    radius: 2.2,
    getLabel: () => 'Подбросить дров',
    onInteract: () => {
      fireBoost = 1.5;
      return 'Дрова подброшены в печь';
    },
  });

  // АНИМАЦИЯ
  let time = 0;
  let doorAngle = 0;
  updaters.push((dt) => {
    time += dt;
    fireBoost = Math.max(0, fireBoost - dt);
    const boost = fireBoost > 0 ? 1.0 + fireBoost * 0.5 : 1.0;
    fireLight.intensity =
      (1.3 + Math.sin(time * 7.3) * 0.15 + Math.sin(time * 13.1) * 0.08) * boost;
    fireMat.emissiveIntensity = (1.2 + Math.sin(time * 9.1) * 0.25) * boost;

    const targetAngle = doorOpen ? -Math.PI * 0.56 : 0;
    doorAngle = THREE.MathUtils.damp(doorAngle, targetAngle, 10, dt);
    doorPivot.rotation.y = doorAngle;
  });

  // ПРОВЕРКА КОЛЛИЗИЙ В МИРОВОМ ПРОСТРАНСТВЕ (для игрока и снегохода)
  function blocks(wx, wz, halfWidth, halfDepth = 0, bodyYaw = 0) {
    const { lx, lz } = worldToLocal(wx, wz);
    const relYaw = bodyYaw - yaw;
    const c = Math.cos(relYaw);
    const s = Math.sin(relYaw);
    const rx = halfDepth === 0 ? halfWidth : Math.abs(c) * halfWidth + Math.abs(s) * halfDepth;
    const rz = halfDepth === 0 ? halfWidth : Math.abs(s) * halfWidth + Math.abs(c) * halfDepth;

    // Быстрый отсев за пределами избы
    if (lx + rx < -6.0 || lx - rx > 6.0 || lz + rz < -5.0 || lz - rz > 5.0) return false;

    for (const box of localBoxes) {
      if (!box.active) continue;
      if (halfDepth === 0) {
        const cx = THREE.MathUtils.clamp(lx, box.minX, box.maxX);
        const cz = THREE.MathUtils.clamp(lz, box.minZ, box.maxZ);
        const dx = lx - cx;
        const dz = lz - cz;
        if (dx * dx + dz * dz < halfWidth * halfWidth) return true;
      } else {
        if (lx + rx > box.minX && lx - rx < box.maxX && lz + rz > box.minZ && lz - rz < box.maxZ) {
          return true;
        }
      }
    }
    return false;
  }

  function blocksRope(wx1, wz1, wx2, wz2) {
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (blocks(wx1 + (wx2 - wx1) * t, wz1 + (wz2 - wz1) * t, 0.08)) return true;
    }
    return false;
  }

  function clearsTree(wx, wz, radius) {
    const { lx, lz } = worldToLocal(wx, wz);
    return Math.abs(lx) < 6.8 + radius && Math.abs(lz) < 6.2 + radius;
  }

  function getNearbyAction(playerPos) {
    let best = null;
    let bestDist = Infinity;
    for (const item of interactables) {
      const d = Math.hypot(playerPos.x - item.point.x, playerPos.z - item.point.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  return {
    group,
    colliders,
    interactables,
    blocks,
    blocksRope,
    clearsTree,
    getNearbyAction,
    update: (dt) => {
      for (const fn of updaters) fn(dt);
    },
    setLight,
    setDoor,
    get lightOn() {
      return lightOn;
    },
    get doorOpen() {
      return doorOpen;
    },
    dispose() {
      group.traverse((o) => {
        if (o.isMesh) {
          o.geometry?.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material?.dispose();
        }
      });
      for (const t of texturesToDispose) t.dispose();
      group.parent?.remove(group);
    },
  };
}

export function findInteractable(object3d) {
  let o = object3d;
  while (o) {
    if (o.userData && o.userData.interactable) return o.userData.interactable;
    o = o.parent;
  }
  return null;
}

export function resolveCollisions(pos, radius, playerHeight, colliders) {
  for (const box of colliders) {
    if (pos.y + playerHeight < box.min.y || pos.y > box.max.y) continue;
    const cx = THREE.MathUtils.clamp(pos.x, box.min.x, box.max.x);
    const cz = THREE.MathUtils.clamp(pos.z, box.min.z, box.max.z);
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq > radius * radius) continue;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      const dL = pos.x - box.min.x, dR = box.max.x - pos.x;
      const dN = pos.z - box.min.z, dF = box.max.z - pos.z;
      const mX = Math.min(dL, dR), mZ = Math.min(dN, dF);
      if (mX < mZ) pos.x = dL < dR ? box.min.x - radius : box.max.x + radius;
      else pos.z = dN < dF ? box.min.z - radius : box.max.z + radius;
    }
  }
}
