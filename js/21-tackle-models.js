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
  const hoop = mesh(group, new THREE.TorusGeometry(size, width, 6, 14), color, at, [1,1,1], .4);
  return hoop;
}

export function createRodHandle(item) {
  const root = new THREE.Group();
  const dark = 0x22282b, steel = 0xa5b2b4, cork = 0xb09068;
  const axis = (from, to, width, color) => bar(root,[0,0,from],[0,0,to],width,color);
  if (item.style === 'balalaika') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.202, 12),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.007;
    handle.castShadow = true;
    root.add(handle);

   const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.045, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.6, roughness: 0.4 }),
    );
    stem.position.set(0, -0.04, 0.035);
    stem.castShadow = true;
    root.add(stem);

    const reel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.6 }),
    );
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.015, -0.06, 0.035);
    reel.castShadow = true;
    root.add(reel);

   const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.copy(reel.position);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.034, 8),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.2 }),
    );
    shaft.rotation.z = Math.PI / 2;
    crank.add(shaft);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.024, 0.005),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.2 }),
    );
    arm.position.set(0.015, -0.011, 0);
    crank.add(arm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.015, 8),
      new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.7 }),
    );
    knob.position.set(0.021, -0.021, 0);
    knob.rotation.z = Math.PI / 2;
    crank.add(knob);

    root.add(crank);
} else if (item.style === 'telescopic') {
    // СЛОТ 2 — 2-я удочка в магазине (telescopic)
    const hColor = item.handleColor || 0x222222;
    const rColor = item.reelColor || 0x444444;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.028, 0.202, 12),
      new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.7, metalness: 0.1, flatShading: true }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.007;
    handle.castShadow = true;
    handle.receiveShadow = true;
    root.add(handle);

    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.015, 12),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }),
    );
    butt.rotation.x = Math.PI / 2;
    butt.position.z = -0.094;
    root.add(butt);

    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 1.0 });
    for (let i = 0; i < 3; i++) {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0285, 0.0285, 0.006, 12),
        gripMat,
      );
      grip.rotation.x = Math.PI / 2;
      grip.position.z = -0.06 + (i * 0.02);
      root.add(grip);
    }

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.4 });
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.035, 0.03),
      stemMat,
    );
    stem.position.set(0, -0.035, 0.015);
    stem.castShadow = true;
    root.add(stem);

    const reelBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16),
      new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.3, roughness: 0.6 }),
    );
    reelBody.rotation.z = Math.PI / 2;
    reelBody.position.set(0.015, -0.058, 0.015);
    reelBody.castShadow = true;
    root.add(reelBody);

    const reelCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.033, 0.005, 16),
      stemMat,
    );
    reelCap.rotation.z = Math.PI / 2;
    reelCap.position.set(0.026, -0.058, 0.015);
    root.add(reelCap);

    const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.set(0.028, -0.058, 0.015);

    const crankAxis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8),
      stemMat,
    );
    crankAxis.rotation.z = Math.PI / 2;
    crankAxis.position.x = 0.005;
    crank.add(crankAxis);

    const crankArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.03, 0.008),
      stemMat,
    );
    crankArm.position.set(0.012, 0.012, 0);
    crank.add(crankArm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.016, 10),
      new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 }),
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.012, 0.025, 0);
    crank.add(knob);

    root.add(crank);

    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.01, 6),
      stemMat,
    );
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.103;
    root.add(nut);
 } else if (item.style === 'perch') {
    // СЛОТ 3 — 3-я удочка в магазине (perch)
    const hColor = item.handleColor || 0x2a2a2a;
    const rColor = item.reelColor || 0x1a1a1a;
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 });

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.202, 12),
      new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.8 }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.007;
    root.add(handle);

    const accentRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0245, 0.0245, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: 0x1c3f6e, roughness: 0.5 }),
    );
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.z = -0.02;
    root.add(accentRing);

    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12),
      metalMat,
    );
    butt.rotation.x = Math.PI / 2;
    butt.position.z = -0.094;
    root.add(butt);

    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.03, 0.02),
      metalMat,
    );
    stem.position.set(0, -0.035, 0.03);
    root.add(stem);

    const reelBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.018, 16),
      new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.5, roughness: 0.5 }),
    );
    reelBody.rotation.z = Math.PI / 2;
    reelBody.position.set(0.012, -0.055, 0.03);
    root.add(reelBody);

    const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.set(0.022, -0.055, 0.03);

    const crankArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.02, 0.006),
      metalMat,
    );
    crankArm.position.set(0.008, 0.008, 0);
    crank.add(crankArm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.012, 8),
      new THREE.MeshStandardMaterial({ color: 0x111111 }),
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.008, 0.016, 0);
    crank.add(knob);

    root.add(crank);

    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.008, 6),
      metalMat,
    );
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.103;
    root.add(nut);
 } else if (item.style === 'split') {
    // СЛОТ 4 — 4-я удочка в магазине (split)
    const hColor = item.handleColor || 0x4a3b2b;
    const rColor = item.reelColor || 0x555555;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.028, 0.202, 16),
      new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.9, flatShading: true }),
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.007;
    root.add(handle);

    const butt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.7, roughness: 0.4 }),
    );
    butt.rotation.x = Math.PI / 2;
    butt.position.z = -0.094;
    root.add(butt);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.6, roughness: 0.5 });
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.04, 0.035),
      stemMat,
    );
    stem.position.set(0, -0.045, 0.02);
    root.add(stem);

    const reelBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.3, roughness: 0.6 }),
    );
    reelBody.rotation.z = Math.PI / 2;
    reelBody.position.set(0.018, -0.07, 0.02);
    root.add(reelBody);

    const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.set(0.03, -0.07, 0.02);

    const crankArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.032, 0.008),
      stemMat,
    );
    crankArm.position.set(0.01, 0.015, 0);
    crank.add(crankArm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.018, 10),
      new THREE.MeshStandardMaterial({ color: 0x222222 }),
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.01, 0.028, 0);
    crank.add(knob);

    root.add(crank);

    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.01, 6),
      stemMat,
    );
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.103;
    root.add(nut);
  } else if (item.style === 'zander') {
    // СЛОТ 5 — 5-я удочка в магазине (zander)
    const accent = 0x7996ac;
    const grip = item.style === 'zander' ? dark : cork;
    if (item.style === 'split') {
      axis(-.124,-.083,.027,cork);
      axis(-.084,-.022,.012,dark);
      axis(-.019,.053,.029,cork);
    } else {
      axis(item.style === 'zander' ? -.17 : -.096,.063,item.style === 'perch' ? .022 : .027,grip);
    }
    axis(.058,.110,.020,dark);
    axis(.069,.078,.022,accent);
    axis(-.100,-.092,.029,accent);
    if (item.style === 'telescopic') {
      axis(.105,.161,.010,0x524a45);
      axis(.15,.157,.013,steel);
    }
    const z = item.style === 'zander' ? -.028 : .040;
    bar(root,[0,-.018,z],[0,-.057,z],.010,dark);
    const radius = item.style === 'zander' ? .048 : .033;
    bar(root,[-.027,-.050,z],[.026,-.050,z],radius,dark);
    bar(root,[.024,-.050,z],[.035,-.050,z],radius*.86,steel);
    bar(root,[.036,-.050,z],[.041,-.050,z],radius*.57,accent);
    const crank = new THREE.Group();
    crank.name = 'crank';
    crank.position.set(.041,-.050,z);
    root.add(crank);
    bar(crank,[0,0,0],[.008,-.032,0],.004,steel);
    oval(crank,dark,[.013,-.032,0],[.011,.009,.009]);
  } else if (item.style === 'rod6') {
    // СЛОТ 6 — пустое место под 6-ю удочку
  } else if (item.style === 'rod7') {
    // СЛОТ 7 — пустое место под 7-ю удочку
  } else if (item.style === 'rod8') {
    // СЛОТ 8 — пустое место под 8-ю удочку
  } else if (item.style === 'rod9') {
    // СЛОТ 9 — пустое место под 9-ю удочку
  } else if (item.style === 'rod10') {
    // СЛОТ 10 — пустое место под 10-ю удочку
  } else if (item.style === 'rod11') {
    // СЛОТ 11 — пустое место под 11-ю удочку
  } else if (item.style === 'rod12') {
    // СЛОТ 12 — пустое место под 12-ю удочку
  }
  return root;
}

function hook(group, thickness, color, offset = [0,0,0], yaw = 0) {
  const shape = new THREE.Group();
  shape.position.fromArray(offset);
  shape.rotation.y = yaw;
  group.add(shape);
  const points = [[0,.052,0],[0,.003,0],[.010,-.016,0],[.028,-.021,0],[.045,-.012,0],[.049,.007,0],[.044,.024,0]]
    .map(([x,y,z]) => new THREE.Vector3(x,y,z).multiplyScalar(thickness));
  mesh(shape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, .0021 * thickness, 6, false),
    color, [0,0,0], [1,1,1], .5);
  ring(shape,[0,.055*thickness,0],.005*thickness,.0016*thickness,color);
  bar(shape,[.045*thickness,.018*thickness,0],[.040*thickness,.011*thickness,0],.0016*thickness,color);
}

export function createTackleModel(item) {
  const root = new THREE.Group();
  const dark = 0x2c3438, steel = 0xabb8b8;
  if (item.slot === 'rod') {
    root.add(createRodHandle(item));
    const length = item.length * .78;
    const count = item.style === 'balalaika' ? 2 : item.style === 'zander' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const t = i / count, end = (i+1) / count;
      bar(root,[0,-t*t*.035,.108+t*length],[0,-end*end*.035,.108+end*length],
        .008 - .005*t, i === count-1 && item.action === 'light' ? 0xd85128 : dark);
      ring(root,[0,-end*end*.035-.014,.108+end*length],.011-end*.005,.0017,steel);
    }
  } else if (item.slot === 'hook') {
    hook(root,item.size,steel);
  } else if (item.slot === 'nod') {
    const length = .12 + item.flex*.055;
    bar(root,[0,0,0],[0,-.011,length],.007,item.color);
    box(root,dark,[0,0,0],[.022,.023,.028]);
    ring(root,[0,-.012,length],.007,.002,item.color);
  } else if (item.slot === 'line') {
    bar(root,[0,-.016,0],[0,.016,0],.039,item.color);
    for (const side of [-1,1]) {
      bar(root,[0,side*.016,0],[0,side*.021,0],.046,dark);
      const hoop = ring(root,[0,side*.023,0],.038,.002,steel);
      hoop.rotation.x = Math.PI / 2;
    }
  } else if (item.slot === 'leader') {
    const coil = ring(root,[0,0,0],.052,.0023,dark);
    coil.scale.set(.96,.8,1);
    for (const x of [-.051,.051]) ring(root,[x,.005,0],.008,.0018,steel);
  } else if (item.slot === 'lure') {
    const color = item.color;
    if (item.shape === 'balance') {
      const scale = item.profile === 'heavy' ? 1.4 : 1;
      oval(root,color,[0,0,0],[.018,.025,.062*scale],.28);
      oval(root,0xc4b68c,[0,-.013,0],[.012,.013,.052*scale]);
      box(root,color,[0,0,-.060*scale],[.055,.010,.040*scale]);
      for (const x of [-.016,.016]) oval(root,0xdbb444,[x,.006,.039*scale],[.004,.005,.005]);
      hook(root,.67,steel,[0,-.052,0]);
      hook(root,.52,steel,[0,0,.064*scale],Math.PI*.5);
      hook(root,.52,steel,[0,0,-.068*scale],-Math.PI*.5);
      ring(root,[0,.026,0],.006,.0015,steel);
    } else if (item.shape === 'spoon') {
      const spoon = oval(root,color,[0,.017,0],[.019,.059,.007],.65);
      spoon.rotation.z = .18;
      oval(root,0x916b47,[0,.018,-.005],[.014,.047,.003],.45);
      ring(root,[.008,.074,0],.005,.0015,steel);
      hook(root,.67,steel,[0,-.079,0]);
    } else {
      const shape = oval(root,color,[0,.023,0],item.shape === 'drop' ? [.018,.025,.018] : [.011,.039,.012],.55);
      shape.rotation.z = item.shape === 'uralka' ? .35 : 0;
      oval(root,0xbc3e30,[.006,.018,.011],[.007,.009,.006]);
      if (item.shape === 'devil') {
        for (let i=0; i<3; i++) hook(root,.65,steel,[0,-.050,0],i*Math.PI*2/3);
      } else hook(root,.66,steel,[.006,-.038,0]);
    }
  } else if (item.slot === 'tipup') {
    if (item.id === 'round-tipup') bar(root,[0,0,0],[0,.020,0],.12,dark);
    else box(root,0x846840,[0,.012,0],[.30,.024,.07]);
    bar(root,[0,.02,0],[0,.16,0],.007,steel);
    bar(root,[-.011,.075,0],[.021,.075,0],.041,dark);
    box(root,0xd7462c,[.032,.143,0],[.068,.042,.004]);
  } else {
    if (item.id === 'feed') {
      box(root,0x89795a,[0,.032,0],[.113,.070,.081]);
      box(root,0xbca773,[0,.037,.042],[.091,.045,.003]);
    } else if (item.id === 'minnow') {
      bar(root,[0,0,0],[0,.046,0],.054,0x818e8d);
      bar(root,[0,.043,0],[0,.047,0],.049,0x527681);
      oval(root,item.color,[0,.053,0],[.014,.009,.032]);
      box(root,item.color,[0,.052,-.03],[.013,.003,.019]);
    } else {
      box(root,0x7e6f57,[0,0,0],[.129,.023,.095]);
      for (let i=0; i<5; i++) {
        const x = (i-2)*.021;
        const points = [[x,.013,-.031],[x+.011,.019,-.015],[x-.003,.020,.003],[x+.008,.014,.028]]
          .map(p => new THREE.Vector3(...p));
        mesh(root,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),12,item.id === 'worm' ? .004 : .002,6,false),
          item.color,[0,0,0],[1,1,1]);
      }
    }
  }
  return root;
}
