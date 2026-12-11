import * as THREE from 'three';

const colors = new Map();
const surface = (color, metalness = 0) => {
  const key = color + ':' + metalness;
  if (!colors.has(key)) colors.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness: .62 }));
  return colors.get(key);
};
const sphere = new THREE.SphereGeometry(1, 14, 10);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 14);
const cube = new THREE.BoxGeometry(1, 1, 1);

function mesh(group, shape, color, xyz, scale, metal = 0) {
  const part = new THREE.Mesh(shape, surface(color, metal));
  part.position.fromArray(xyz);
  part.scale.fromArray(scale);
  group.add(part);
  return part;
}
const box = (group, color, xyz, scale) => mesh(group, cube, color, xyz, scale);
const oval = (group, color, xyz, scale, metal) => mesh(group, sphere, color, xyz, scale, metal);

function bar(group, a, b, radius, color) {
  const start = new THREE.Vector3().fromArray(a);
  const end = new THREE.Vector3().fromArray(b);
  const direction = end.clone().sub(start);
  const piece = mesh(group, cylinder, color, start.lerp(end, .5).toArray(), [radius, direction.length(), radius]);
  piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return piece;
}

function ring(group, at, size, width, color) {
  return mesh(group, new THREE.TorusGeometry(size, width, 6, 14), color, at, [1, 1, 1], .4);
}

function addReelAssembly(root, {
  stemPos = [0, -0.038, 0.02],
  stemSize = [0.012, 0.036, 0.028],
  reelPos = [0.016, -0.06, 0.02],
  reelRadius = 0.034,
  reelWidth = 0.022,
  crankPos = [0.028, -0.06, 0.02],
  armDelta = [0.01, 0.013, 0],
  knobDelta = [0.01, 0.025, 0],
  hColor = 0x2a2a2a,
  rColor = 0x3b4348,
  metalColor = 0x8a959a,
  accentColor = 0xc58435,
  withButt = true,
  withNut = true,
}) {
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.027, 0.202, 12),
    new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.78, metalness: 0.12, flatShading: true }),
  );
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.007;
  handle.castShadow = true;
  handle.receiveShadow = true;
  root.add(handle);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0275, 0.0275, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.068;
  root.add(collar);

  if (withButt) {
    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: 0x161a1d, roughness: 0.9 }),
    );
    butt.rotation.x = Math.PI / 2;
    butt.position.z = -0.094;
    root.add(butt);
  }

  const metalMat = new THREE.MeshStandardMaterial({ color: metalColor, metalness: 0.75, roughness: 0.35 });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(...stemSize), metalMat);
  stem.position.set(...stemPos);
  stem.castShadow = true;
  root.add(stem);

  const reelBody = new THREE.Mesh(
    new THREE.CylinderGeometry(reelRadius, reelRadius, reelWidth, 16),
    new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.35, roughness: 0.55 }),
  );
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(...reelPos);
  reelBody.castShadow = true;
  root.add(reelBody);

  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(...crankPos);

  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.026, 0.007), metalMat);
  crankArm.position.set(...armDelta);
  crank.add(crankArm);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0065, 0.0065, 0.015, 10),
    new THREE.MeshStandardMaterial({ color: 0x1c2124, roughness: 0.75 }),
  );
  knob.rotation.x = Math.PI / 2;
  knob.position.set(...knobDelta);
  crank.add(knob);

  root.add(crank);

  if (withNut) {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 6), metalMat);
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.103;
    root.add(nut);
  }
}

export function createRodHandle(item) {
  const root = new THREE.Group();

  let hColor = 0x222222;
  let rColor = 0x111111;
  let metalness = 0.2;
  let roughness = 0.8;

  if (item.cat === 'universal') { hColor = 0x5c3a21; metalness = 0.1; }
  if (item.cat === 'predator') { hColor = 0x1a1a1a; roughness = 0.5; }
  if (item.cat === 'peaceful') { hColor = 0x1c3f6e; metalness = 0.4; roughness = 0.3; }
  if (item.cat === 'special') { hColor = 0x2b2b2b; metalness = 0.8; roughness = 0.2; }

  const isPremium = (item.tier ?? 0) >= 4;
  const metalMat = new THREE.MeshStandardMaterial({
    color: isPremium ? 0xc0a060 : 0x777777,
    metalness: isPremium ? 0.9 : 0.6,
    roughness: isPremium ? 0.2 : 0.5,
  });

  let handleRadiusTop = 0.026;
  let handleRadiusBottom = 0.028;
  const handleLength = 0.202;
  if (item.cat === 'predator') { handleRadiusTop = 0.030; handleRadiusBottom = 0.033; }
  if (item.cat === 'peaceful') { handleRadiusTop = 0.020; handleRadiusBottom = 0.022; }

  const handleGeo = new THREE.CylinderGeometry(handleRadiusTop, handleRadiusBottom, handleLength, 12);
  const handleMat = new THREE.MeshStandardMaterial({ color: hColor, roughness, metalness });
  const handle = new THREE.Mesh(handleGeo, handleMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.007;
  handle.castShadow = true;
  root.add(handle);

  const buttGeo = new THREE.CylinderGeometry(handleRadiusBottom * 1.05, handleRadiusBottom * 1.05, 0.015, 12);
  const butt = new THREE.Mesh(buttGeo, metalMat);
  butt.rotation.x = Math.PI / 2;
  butt.position.z = -0.094;
  root.add(butt);

  if (item.cat === 'predator' || item.cat === 'special') {
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1.0 });
    for (let i = 0; i < 3; i++) {
      const gripGeo = new THREE.CylinderGeometry(handleRadiusTop + 0.001, handleRadiusTop + 0.001, 0.008, 12);
      const grip = new THREE.Mesh(gripGeo, gripMat);
      grip.rotation.x = Math.PI / 2;
      grip.position.z = -0.06 + (i * 0.02);
      root.add(grip);
    }
  }

  const stemHeight = item.cat === 'predator' ? 0.05 : 0.035;
  const stemGeo = new THREE.BoxGeometry(0.012, stemHeight, 0.025);
  const stem = new THREE.Mesh(stemGeo, metalMat);
  stem.position.set(0, stemHeight / 2 + handleRadiusTop, 0.02);
  root.add(stem);

  let reelRadius = 0.035;
  if (item.cat === 'predator') reelRadius = 0.045;
  if (item.cat === 'peaceful') reelRadius = 0.025;

  const reelGeo = new THREE.CylinderGeometry(reelRadius, reelRadius, 0.02, 16);
  const reelMat = new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.5, roughness: 0.5 });
  const reelBody = new THREE.Mesh(reelGeo, reelMat);
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(0.015, stem.position.y + 0.02, 0.02);
  root.add(reelBody);

  const crank = new THREE.Group();
  crank.name = 'crank';
  crank.position.set(0.028, reelBody.position.y, 0.02);

  const crankArmGeo = new THREE.BoxGeometry(0.005, item.cat === 'predator' ? 0.04 : 0.025, 0.008);
  const crankArm = new THREE.Mesh(crankArmGeo, metalMat);
  crankArm.position.set(0.01, 0.012, 0);
  crank.add(crankArm);

  const knobGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.015, 8);
  const knob = new THREE.Mesh(knobGeo, new THREE.MeshStandardMaterial({ color: 0x111111 }));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.01, item.cat === 'predator' ? 0.03 : 0.022, 0);
  crank.add(knob);

  root.add(crank);

  const nutGeo = new THREE.CylinderGeometry(handleRadiusTop * 0.8, handleRadiusTop * 0.8, 0.01, 6);
  const nut = new THREE.Mesh(nutGeo, metalMat);
  nut.rotation.x = Math.PI / 2;
  nut.position.z = 0.103;
  root.add(nut);

  return root;
}

function hook(group, thickness, color, offset = [0, 0, 0], yaw = 0) {
  const shape = new THREE.Group();
  shape.position.fromArray(offset);
  shape.rotation.y = yaw;
  group.add(shape);
  const points = [[0, .052, 0], [0, .003, 0], [.010, -.016, 0], [.028, -.021, 0], [.045, -.012, 0], [.049, .007, 0], [.044, .024, 0]]
    .map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(thickness));
  mesh(shape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, .0021 * thickness, 6, false),
    color, [0, 0, 0], [1, 1, 1], .5);
  ring(shape, [0, .055 * thickness, 0], .005 * thickness, .0016 * thickness, color);
  bar(shape, [.045 * thickness, .018 * thickness, 0], [.040 * thickness, .011 * thickness, 0], .0016 * thickness, color);
}

export function createTackleModel(item) {
  const root = new THREE.Group();
  const dark = 0x2c3438, steel = 0xabb8b8;
  if (item.slot === 'rod') {
    root.add(createRodHandle(item));
    const length = item.length * .78;
    const count = item.style === 'balalaika' ? 2 : item.style === 'zander' || item.style === 'rod12' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const t = i / count, end = (i + 1) / count;
      bar(root, [0, -t * t * .035, .108 + t * length], [0, -end * end * .035, .108 + end * length],
        .008 - .005 * t, i === count - 1 && item.action === 'light' ? 0xd85128 : dark);
      ring(root, [0, -end * end * .035 - .014, .108 + end * length], .011 - end * .005, .0017, steel);
    }
  } else if (item.slot === 'hook') {
    hook(root, item.size, steel);
  } else if (item.slot === 'nod') {
    const length = .12 + item.flex * .055;
    bar(root, [0, 0, 0], [0, -.011, length], .007, item.color);
    box(root, dark, [0, 0, 0], [.022, .023, .028]);
    ring(root, [0, -.012, length], .007, .002, item.color);
  } else if (item.slot === 'line') {
    bar(root, [0, -.016, 0], [0, .016, 0], .039, item.color);
    for (const side of [-1, 1]) {
      bar(root, [0, side * .016, 0], [0, side * .021, 0], .046, dark);
      const hoop = ring(root, [0, side * .023, 0], .038, .002, steel);
      hoop.rotation.x = Math.PI / 2;
    }
  } else if (item.slot === 'leader') {
    const coil = ring(root, [0, 0, 0], .052, .0023, dark);
    coil.scale.set(.96, .8, 1);
    for (const x of [-.051, .051]) ring(root, [x, .005, 0], .008, .0018, steel);
  } else if (item.slot === 'lure') {
    const color = item.color;
    if (item.shape === 'balance') {
      const scale = item.profile === 'heavy' ? 1.4 : 1;
      oval(root, color, [0, 0, 0], [.018, .025, .062 * scale], .28);
      oval(root, 0xc4b68c, [0, -.013, 0], [.012, .013, .052 * scale]);
      box(root, color, [0, 0, -.060 * scale], [.055, .010, .040 * scale]);
      for (const x of [-.016, .016]) oval(root, 0xdbb444, [x, .006, .039 * scale], [.004, .005, .005]);
      hook(root, .67, steel, [0, -.052, 0]);
      hook(root, .52, steel, [0, 0, .064 * scale], Math.PI * .5);
      hook(root, .52, steel, [0, 0, -.068 * scale], -Math.PI * .5);
      ring(root, [0, .026, 0], .006, .0015, steel);
    } else if (item.shape === 'spoon') {
      const spoon = oval(root, color, [0, .017, 0], [.019, .059, .007], .65);
      spoon.rotation.z = .18;
      oval(root, 0x916b47, [0, .018, -.005], [.014, .047, .003], .45);
      ring(root, [.008, .074, 0], .005, .0015, steel);
      hook(root, .67, steel, [0, -.079, 0]);
    } else {
      const shape = oval(root, color, [0, .023, 0], item.shape === 'drop' ? [.018, .025, .018] : [.011, .039, .012], .55);
      shape.rotation.z = item.shape === 'uralka' ? .35 : 0;
      oval(root, 0xbc3e30, [.006, .018, .011], [.007, .009, .006]);
      if (item.shape === 'devil') {
        for (let i = 0; i < 3; i++) hook(root, .65, steel, [0, -.050, 0], i * Math.PI * 2 / 3);
      } else hook(root, .66, steel, [.006, -.038, 0]);
    }
  } else if (item.slot === 'tipup') {
    if (item.id === 'round-tipup') bar(root, [0, 0, 0], [0, .020, 0], .12, dark);
    else box(root, 0x846840, [0, .012, 0], [.30, .024, .07]);
    bar(root, [0, .02, 0], [0, .16, 0], .007, steel);
    bar(root, [-.011, .075, 0], [.021, .075, 0], .041, dark);
    box(root, 0xd7462c, [.032, .143, 0], [.068, .042, .004]);
  } else {
    if (item.id === 'feed') {
      box(root, 0x89795a, [0, .032, 0], [.113, .070, .081]);
      box(root, 0xbca773, [0, .037, .042], [.091, .045, .003]);
    } else if (item.id === 'minnow') {
      bar(root, [0, 0, 0], [0, .046, 0], .054, 0x818e8d);
      bar(root, [0, .043, 0], [0, .047, 0], .049, 0x527681);
      oval(root, item.color, [0, .053, 0], [.014, .009, .032]);
      box(root, item.color, [0, .052, -.03], [.013, .003, .019]);
    } else {
      box(root, 0x7e6f57, [0, 0, 0], [.129, .023, .095]);
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * .021;
        const points = [[x, .013, -.031], [x + .011, .019, -.015], [x - .003, .020, .003], [x + .008, .014, .028]]
          .map(p => new THREE.Vector3(...p));
        mesh(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, item.id === 'worm' ? .004 : .002, 6, false),
          item.color, [0, 0, 0], [1, 1, 1]);
      }
    }
  }
  return root;
}
