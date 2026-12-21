import * as THREE from 'three';
import { nodCurve, defaultLength } from './37-nod.js?v=nodphysics1';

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

  const variant = item.modelIndex || 0;
  let hColor = 0x222222;
  let rColor = 0x111111;
  let metalness = 0.2;
  let roughness = 0.8;

  if (item.cat === 'bezmotyl') { hColor = 0x5c3a21; metalness = 0.1; }
  if (item.cat === 'predator') { hColor = 0x1a1a1a; roughness = 0.5; }
  if (item.cat === 'mormyshka') { hColor = 0x1c3f6e; metalness = 0.4; roughness = 0.3; }
  if (item.cat === 'heavy') { hColor = 0x2b2b2b; metalness = 0.8; roughness = 0.2; }

  hColor = item.trimColor || hColor;
  rColor = [0x182b38, 0x7b382c, 0x3e5544, 0x867354][variant % 4];
  const isPremium = (item.tier ?? 0) >= 4;
  const metalMat = new THREE.MeshStandardMaterial({
    color: isPremium ? 0xc0a060 : 0x777777,
    metalness: isPremium ? 0.9 : 0.6,
    roughness: isPremium ? 0.2 : 0.5,
  });

  let handleRadiusTop = 0.026;
  let handleRadiusBottom = 0.028;
  const handleLength = .17 + (item.tier || 1) * .012 + (variant % 3) * .012;
  if (item.cat === 'predator') { handleRadiusTop = 0.030; handleRadiusBottom = 0.033; }
  if (item.cat === 'mormyshka') { handleRadiusTop = 0.020; handleRadiusBottom = 0.022; }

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

  if (item.cat === 'predator' || item.cat === 'heavy') {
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
  if (item.cat === 'mormyshka') reelRadius = 0.025;

  reelRadius *= .88 + (variant % 5) * .075;
  const reelGeo = new THREE.CylinderGeometry(reelRadius, reelRadius, 0.02, 16);
  const reelMat = new THREE.MeshStandardMaterial({ color: rColor, metalness: 0.5, roughness: 0.5 });
  const reelBody = new THREE.Mesh(reelGeo, reelMat);
  reelBody.rotation.z = Math.PI / 2;
  reelBody.position.set(0.015, stem.position.y + 0.02, 0.02);
  root.add(reelBody);
  for (let i=0;i<3+(variant%4);i++) {
    const angle=i*Math.PI*2/(3+(variant%4));
    oval(root,0x0d1820,[.027,reelBody.position.y+Math.cos(angle)*reelRadius*.62,.02+Math.sin(angle)*reelRadius*.62],[.003,.005,.005]);
  }
  if (item.style === 'split' || variant % 3 === 1) {
    for (const z of [-.06,.06]) {
      const grip=ring(root,[0,0,z],handleRadiusTop+.002,.004,item.trimColor || 0x977044);
      grip.rotation.x=Math.PI/2;
    }
  }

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


export function createTipUpModel(item) {
  const root = new THREE.Group();
  const design = item.design || (item.round ? 'disc' : 'wood');
  const trim = item.trimColor || 0xcc4a27;
  const height = item.flagHeight || .47;
  const baseColor = design === 'wood' ? 0x846840 : design === 'insulated' ? 0x33536a : 0x27343e;
  if (design === 'wood') box(root, baseColor, [0,.025,0], [.64,.035,.09]);
  else if (design === 'fold') {
    for (const turn of [-.65,.65]) {
      const leg = box(root, 0x5d6570, [0,.025,0], [.56,.028,.065]);
      leg.rotation.y = turn;
    }
    bar(root, [0,.028,0], [0,.042,0], .033, trim);
  } else {
    const thickness = design === 'insulated' ? .07 : .028;
    bar(root,[0,0,0],[0,thickness,0],design === 'beacon' ? .30 : .28,baseColor);
    if (design === 'insulated') {
      bar(root,[0,.02,0],[0,.055,0],.29,0xc0c6b8);
      bar(root,[0,.055,0],[0,.075,0],.26,baseColor);
    }
    const rim = ring(root,[0,thickness+.004,0],.25,.007,trim);
    rim.rotation.x=Math.PI/2;
    box(root,trim,[.17,thickness+.015,0],[.10,.025,.05]);
  }
  box(root,baseColor,[-.12,.12,0],[.08,.18,.07]);
  const radius = design === 'wood' ? .065 : design === 'fold' ? .072 : design === 'disc' ? .08 : .09;
  bar(root,[-.12,.17,.025],[-.12,.17,.075],radius,trim);
  const spool = ring(root,[-.12,.17,.08],radius*.72,.008,0xaab5b9);
  for (let i=0;i<(item.price ? 5 : 3);i++) {
    const angle=i*Math.PI*2/(item.price ? 5 : 3);
    oval(root,0x263039,[-.12+Math.cos(angle)*radius*.48,.17+Math.sin(angle)*radius*.48,.084],[.009,.009,.004]);
  }
  bar(root,[-.12,.17,.09],[-.12,.17+radius*.65,.09],.007,0xb7bdbe);
  oval(root,0x171e25,[-.12,.17+radius*.65,.10],[.013,.018,.012]);
  const arm=new THREE.Group();
  arm.name='arm';
  arm.position.set(.20,.045,-.012);
  arm.rotation.z=1.31;
  bar(arm,[0,0,0],[0,height,0],.006,0xaab5b9);
  const flag=new THREE.Group();
  flag.name='flag';
  flag.position.set(0,height*.77,0);
  const flagShape=new THREE.Shape();
  flagShape.moveTo(0,0);
  flagShape.lineTo(design==='beacon' ? .23 : .16,.015);
  flagShape.lineTo(design==='fold' ? .12 : .18,.10);
  flagShape.lineTo(0,.12);
  flagShape.closePath();
  const cloth=new THREE.Mesh(new THREE.ShapeGeometry(flagShape),
    new THREE.MeshStandardMaterial({color:design==='beacon'?0xe9f84f:trim,side:THREE.DoubleSide,roughness:.8}));
  flag.add(cloth);
  if(design==='beacon') {
    for(const y of [.12,.32,.52,.72]) {
      const strip=box(arm,0xeaf77b,[0,y,0],[.024,.045,.012]);
      strip.material=new THREE.MeshStandardMaterial({color:0xeaf77b,emissive:0xa8bb35,emissiveIntensity:.35});
    }
    box(flag,0xffffff,[.025,.06,.003],[.025,.11,.004]);
  }
  arm.add(flag);
  root.add(arm);
  return root;
}

export function createTackleModel(item) {
  if (item.slot === 'tipup') return createTipUpModel(item);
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
  } else if (item.slot === 'chart') {
    box(root,0xe5ddd0,[0,0,0],[.11,.15,.003]);
    ring(root,[0,0,.003],.035,.0015,0x537c91);
    ring(root,[0,0,.004],.020,.0015,0x537c91);
  } else if (item.slot === 'reel') {
    const size=.75+item.maxDrag/30;
    root.scale.setScalar(size);
    bar(root,[0,-.018,0],[0,.018,0],.035,dark);
    for(const y of [-.02,.02]) bar(root,[0,y,0],[0,y+.004,0],.045,item.trimColor);
    bar(root,[.035,.005,0],[.072,.005,0],.005,steel);
    box(root, dark,[.072,.005,0],[.017,.02,.025]);
  } else if (item.slot === 'sinker') {
    const size=.012*Math.pow(item.weight/.2,.25);
    oval(root,steel,[0,0,0],[size,size*1.6,size],.5);
    ring(root,[0,size*1.6,0],.004,.0015,dark);
  } else if (item.slot === 'hook') {
    hook(root, item.size, steel);
  } else if (item.slot === 'nod') {
    const steel=item.category==='steel';
    const steps=32, sides=8;
    const geometry=new THREE.BufferGeometry();
    const attr=new THREE.BufferAttribute(new Float32Array((steps+1)*sides*3),3);
    const indices=[];
    for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      indices.push(a,b,a+sides,b,b+sides,a+sides);
    }
    geometry.setAttribute('position',attr);
    geometry.setIndex(indices);
    mesh(root,geometry,item.color,[0,0,0],[1,1,1],steel?.6:0);
    const eye=ring(root,[0,0,0],.0022,.00055,item.trimColor);
    box(root,item.trimColor,[0,0,0],[.012,.013,.022]);
    const coils=[];
    if(steel)for(let i=0;i<16;i++)coils.push(ring(root,[0,0,0],.0024,.00055,0xabb8b8));
    root.userData.bend=({length,angle})=>{
      const arc=length/1000;
      let y=0,z=0;
      for(let i=0;i<=steps;i++){
        const t=i/steps,a=angle*nodCurve(t);
        if(i>0){
          const mid=angle*nodCurve((i-.5)/steps);
          y-=Math.sin(mid)*arc/steps;
          z+=Math.cos(mid)*arc/steps;
        }
        const radius=steel?.0011:.003-.0014*t;
        for(let j=0;j<sides;j++){
          const radial=j*Math.PI*2/sides;
          const x=radius*Math.sin(radial);
          const h=radius*(steel?1:.17)*Math.cos(radial);
          attr.setXYZ(i*sides+j,x,y-h*Math.cos(a),z-h*Math.sin(a));
        }
        if(steel && i>0 && i%2===0){
          const coil=coils[i/2-1];
          coil.position.set(0,y,z); coil.rotation.x=a;
        }
      }
      attr.needsUpdate=true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const offset=.0022+(steel?.0011:.0016*.17)*.55;
      eye.position.set(0,y-offset*Math.cos(angle),z-offset*Math.sin(angle));
      eye.rotation.x=angle;
    };
    root.userData.bend({length:defaultLength(item),angle:0});
  } else if (item.slot === 'line') {
    const spoolSize=.88+(item.modelIndex%4)*.12;
    root.scale.set(spoolSize,1+(item.modelIndex%3)*.18,spoolSize);
    bar(root, [0, -.016, 0], [0, .016, 0], .039, item.color);
    for(let i=0;i<5+(item.modelIndex%5);i++) {
      const winding=ring(root,[0,-.012+i*.003,0],.039,.001,item.color);
      winding.rotation.x=Math.PI/2;
    }
    box(root,item.trimColor,[0,.026,0],[.045,.003,.025]);
    for (const side of [-1, 1]) {
      bar(root, [0, side * .016, 0], [0, side * .021, 0], .046, dark);
      const hoop = ring(root, [0, side * .023, 0], .038, .002, steel);
      hoop.rotation.x = Math.PI / 2;
    }
  } else if (item.slot === 'leader') {
    const coil = ring(root, [0, 0, 0], .052, .0023, dark);
    coil.scale.set(.75+(item.modelIndex%4)*.15, .65+(item.modelIndex%3)*.15, 1);
    if(item.category==='metal') {
      for(let i=0;i<2+(item.modelIndex%3);i++) {
        const strand=ring(root,[0,0,i*.003],.052,.001,steel);
        strand.scale.copy(coil.scale);
      }
    }
    for (const x of [-.051, .051]) ring(root, [x, .005, 0], .008, .0018, steel);
  } else if (item.slot === 'lure') {
    const color = item.color;
    const weightScale=Math.pow(item.weight/3,.22);
    root.scale.setScalar(weightScale);
    root.scale.x*=.88+(item.modelIndex%4)*.09;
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
    if (item.round) bar(root, [0, 0, 0], [0, .020, 0], .12, dark);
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

// Thumbnail-only meshes share the primitive geometries and materials with the game.
export function disposeTacklePreview(root){const geometries=new Set();root.traverse(o=>{if(o.geometry&&![sphere,cylinder,cube].includes(o.geometry))geometries.add(o.geometry)});for(const g of geometries)g.dispose();}
