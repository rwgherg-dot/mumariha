import * as THREE from 'three';
import { addUshanka, makeUshankaFur } from './08-player.js?v=swim1';

const people = [
  {
    name: 'Дядя Вова', offset: [-5.6, -7.5], coat: 0x4a6565, hat: 0x432f31, fur: 0xa58c6d, belly: 1.12, yaw: 0.66,
    remarks: [
      'Бывает, рыба не клюёт. Это она проверяет, кто тут терпеливее.',
      'Близко не бури: мой окунь и так нервный.',
      'Был тут вчера судак. Я его видел. А он меня — нет.',
    ],
    tea: 'Благодарю! Чай с дымком — сразу теплее.',
  },
  {
    name: 'Тётя Лида', offset: [7.2, -10.8], coat: 0x775245, hat: 0x553a37, fur: 0xc1ad95, belly: .95, yaw: -0.46,
    remarks: [
      'Я с утра окуня на паузах брала. Сейчас он глубже стоит.',
      'Бери запасные рукавицы. Рыба подождёт, пальцы — нет.',
      'Будет улов — позовём всех на уху. А пока — тишина.',
    ],
    tea: 'Брусничный? Вот это на рыбалку правильно собрался.',
  },
  {
    name: 'Семёныч', offset: [-1.3, -19.5], coat: 0x676e48, hat: 0x49505d, fur: 0xaca79b, belly: 1.19, yaw: 2.55,
    remarks: [
      'Бормочу себе под нос, чтобы рыба думала, что я пенёк.',
      'Блесну менял трижды. Окунь всё равно выбрал соседа.',
      'Бывает густо, бывает пусто. А лес сегодня красивый в любом случае.',
    ],
    tea: 'Бодрит! Теперь и до вечернего клёва досижу.',
  },
];
const sphere = new THREE.SphereGeometry(1, 22, 14);
const UP = new THREE.Vector3(0, 1, 0);
const bowl = new THREE.CylinderGeometry(0.134, 0.101, 0.25, 14, 1, true);
const STEP = 2.65;

function material(color, roughness = 0.91) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function oval(parent, paint, x, y, z, a, b, c) {
  const mesh = new THREE.Mesh(sphere, paint);
  mesh.position.set(x, y, z);
  mesh.scale.set(a, b, c);
  parent.add(mesh);
  return mesh;
}

function limb(parent, paint, start, end, radius, topRadius = radius) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const delta = b.clone().sub(a);
  const part = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, radius, delta.length(), 8), paint);
  part.position.copy(a).lerp(b, 0.5);
  part.quaternion.setFromUnitVectors(UP, delta.normalize());
  parent.add(part);
  return part;
}

function box(parent, mat, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function createBubble(root) {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 244;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false }));
  mesh.position.set(0, 1.48, 0);
  mesh.scale.set(2.65, 1.19, 1);
  mesh.center.set(0.5, 0);
  mesh.visible = false;
  mesh.renderOrder = 11;
  root.add(mesh);

  function show(name, message) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '500 28px system-ui, sans-serif';
    const lines = [];
    let current = '';
    for (const word of message.split(' ')) {
      const next = current ? `${current} ${word}` : word;
      if (current && ctx.measureText(next).width > 464) {
        lines.push(current);
        current = word;
      } else current = next;
    }
    if (current) lines.push(current);
    const bottom = 218;
    const top = bottom - 66 - 31 * lines.length;
    ctx.fillStyle = 'rgba(16, 34, 44, .94)';
    ctx.strokeStyle = '#7296a3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, top, 512, bottom - top, 23);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(250, bottom - 1);
    ctx.lineTo(270, 241);
    ctx.lineTo(289, bottom - 1);
    ctx.fill();
    ctx.font = '700 27px system-ui, sans-serif';
    ctx.fillStyle = '#edb58a';
    ctx.fillText(name, 37, top + 37);
    ctx.font = '500 28px system-ui, sans-serif';
    ctx.fillStyle = '#f2f9fa';
    lines.forEach((line, index) => ctx.fillText(line, 37, top + 76 + 31 * index));
    texture.needsUpdate = true;
    mesh.visible = true;
  }
  return { mesh, show };
}

function makePerson(scene, world, profile, x, z) {
  const root = new THREE.Group();
  root.position.set(x, world.surfaceHeight(x, z), z);
  root.rotation.y = profile.yaw;
  scene.add(root);
  const coat = material(profile.coat);
  const hat = material(profile.hat);
  const fur = makeUshankaFur(profile.fur);
  const coatTrim = material(new THREE.Color(profile.coat).multiplyScalar(.70));
  const mitt = material(0x3b4547);
  const skin = material(0xc7957d);
  const trousers = material(0x4b5861);
  const boot = material(0x263740);
  const hardware = material(0x738891, 0.48);
  const binding = material(0x26373b);
  const stool = material(0x91694a);
  const tea = material(0xa98b52, 0.53);
  const black = material(0x243036);
  const cork = material(0xc4986c);
  const nodColor = material(0xf87032, .55);

  box(root, stool, 0, 0.43, -0.07, 0.55, 0.05, 0.35);
  for (const xSide of [-0.19, 0.19]) {
    limb(root, hardware, [xSide, 0.017, -0.23], [xSide, 0.41, 0.10], 0.018);
    limb(root, hardware, [xSide, 0.017, 0.105], [xSide, 0.41, -0.23], 0.018);
  }
  const body = new THREE.Group();
  body.position.set(0, 0.48, -0.03);
  root.add(body);
  oval(body, coat, 0, .265, 0, .306, .337, .213).castShadow = true;
  oval(body, coat, 0, .164, .115, .335 * profile.belly, .24, .316 * profile.belly).castShadow = true;
  oval(body, coatTrim, 0, .006, .06, .29, .048, .257);
  oval(body, fur, 0, .50, .014, .167, .075, .152);
  const front = .115 + .316 * profile.belly;
  const closure = [[0, .016, front - .095], [0, .114, front], [0, .183, front + .004], [0, .265, front - .026], [0, .341, front - .091], [0, .447, .218], [0, .525, .136]];
  for (let i = 1; i < closure.length; i++) limb(body, binding, closure[i-1], closure[i], .007);
  oval(body, hardware, 0, .445, .228, .011, .022, .01);
  oval(body, skin, 0, .662, .052, .134, .151, .12);
  const ushanka = new THREE.Group();
  ushanka.position.set(0, .675, .014);
  body.add(ushanka);
  addUshanka(ushanka, hat, fur);
  for (const side of [-1, 1]) {
    oval(body, black, side * .043, .686, .164, .009, .009, .007);
    oval(body, coatTrim, side * .075, .618, .149, .027, .008, .009);
    const pocket = oval(body, coatTrim, side * .23, .158, front - .073, .093, .059, .020);
    pocket.rotation.y = side * .73;
    limb(root, trousers, [side * 0.137, 0.498, 0.01], [side * 0.154, 0.34, 0.29], 0.101, 0.111);
    oval(root, trousers, side * 0.154, 0.348, 0.29, 0.113, 0.106, 0.108);
    limb(root, trousers, [side * 0.158, 0.10, 0.33], [side * 0.154, 0.34, 0.29], 0.084, 0.097);
    oval(root, boot, side * 0.159, 0.075, 0.40, 0.107, 0.067, 0.165);
  }
  oval(body, skin, 0, 0.645, 0.185, 0.026, 0.036, 0.029);
  oval(body, binding, 0, 0.603, 0.168, 0.050, 0.014, 0.012);

  const fishingArm = new THREE.Group();
  fishingArm.position.set(.251, .398, .018);
  body.add(fishingArm);
  limb(fishingArm, coat, [0, 0, 0], [0.088, -0.201, 0.065], 0.08);
  limb(fishingArm, coat, [0.088, -0.201, 0.065], [0.087, -0.190, 0.272], 0.071, 0.083);
  oval(fishingArm, mitt, 0.085, -0.19, 0.286, 0.077, 0.052, 0.075);
  limb(fishingArm, cork, [.085, -.19, .256], [.054, -.151, .445], .023, .019);
  limb(fishingArm, binding, [.067, -.151, .432], [-.071, -.118, .724], .009, .0036);
  limb(fishingArm, nodColor, [-.071, -.118, .724], [-.116, -.144, .815], .004, .0023);
  limb(fishingArm, hardware, [.036, -.191, .399], [.091, -.191, .399], .032);
  oval(fishingArm, nodColor, .097, -.193, .4, .008, .026, .026);
  const rodTip = new THREE.Vector3(-.116, -.144, .815);
  const teaArm = new THREE.Group();
  teaArm.position.set(-.247, .39, .020);
  body.add(teaArm);
  limb(teaArm, coat, [0, 0, 0], [-0.085, -0.21, 0.035], 0.079);
  limb(teaArm, coat, [-0.085, -0.21, 0.035], [-0.063, -0.228, 0.233], 0.073, 0.081);
  oval(teaArm, mitt, -0.062, -0.228, 0.244, 0.069, 0.053, 0.069);
  const mug = new THREE.Group();
  mug.position.set(-0.061, -0.171, 0.252);
  limb(mug, tea, [0, -0.040, 0], [0, 0.057, 0], 0.039, 0.041);
  limb(mug, binding, [0, 0.052, 0], [0, 0.063, 0], 0.041);
  mug.visible = false;
  teaArm.add(mug);

  const equipment = new THREE.Group();
  root.add(equipment);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.155, 25), new THREE.MeshBasicMaterial({ color: 0x1a4555 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(0.135, 0.012, .94);
  equipment.add(water);
  const ice = new THREE.Mesh(new THREE.TorusGeometry(0.167, 0.025, 6, 23), material(0xb1d0dc));
  ice.position.copy(water.position);
  ice.rotation.x = -Math.PI / 2;
  equipment.add(ice);
  const bucket = new THREE.Mesh(bowl, hardware);
  bucket.position.set(0.53, 0.128, 0.42);
  equipment.add(bucket);
  oval(equipment, binding, 0.53, 0.01, 0.42, 0.102, 0.01, 0.102);
  limb(equipment, tea, [-0.49, 0.03, 0.31], [-0.49, 0.28, 0.31], 0.048);
  limb(equipment, binding, [-0.49, 0.28, 0.31], [-0.49, 0.32, 0.31], 0.051);
  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage));
  const trace = new THREE.Line(wire, new THREE.LineBasicMaterial({ color: 0x527386, transparent: true, opacity: 0.65 }));
  trace.frustumCulled = false;
  root.add(trace);
  const bubble = createBubble(root);
  const hole = root.localToWorld(water.position.clone());
  return { profile, root, body, fishingArm, teaArm, mug, bubble, wire, water, hole, rodTip, elapsed: 0, line: 0, visibleUntil: 0, teaUntil: 0, remarkAt: 5 };
}

export function createNPCs(scene, world, spawn = [0, 0]) {
  const origin = Array.isArray(spawn) ? spawn : [spawn.x, spawn.z];
  const group = [];
  const tip = new THREE.Vector3();
  let clock = 0,range=0,interval=0,animationTime=0;

  function nearest(position, limit) {
    let npc = null;
    let distance = limit;
    for (const peer of group) {
      const gap = Math.hypot(peer.root.position.x - position.x, peer.root.position.z - position.z);
      if (gap < distance) {
        npc = peer;
        distance = gap;
      }
    }
    return npc ? { npc, distance } : null;
  }

  function say(npc, mode) {
    const thermos = mode === 'thermos';
    const { name, remarks, tea } = npc.profile;
    const message = thermos ? tea : remarks[npc.line++ % remarks.length];
    npc.bubble.show(name, message);
    npc.visibleUntil = clock + 7;
    npc.remarkAt = clock + 26;
    if (thermos) npc.teaUntil = clock + 5;
    return { name, message, kind: thermos ? 'thermos' : 'talk' };
  }

  return {
    applyGraphics(options){
      range=options.npcRange||0;
      interval=options.npcHz?1/options.npcHz:0;
      animationTime=interval;
    },
    isOccupied(x, z, spacing = 3) {
      return group.some(({ hole }) => Math.hypot(hole.x - x, hole.z - z) < spacing);
    },
    reset() {
      clock = 0;
      for (const npc of group) {
        npc.elapsed = 0;
        npc.teaUntil = 0;
        npc.visibleUntil = 0;
        npc.remarkAt = 5;
        npc.line = 0;
        npc.bubble.mesh.visible = false;
      }
    },
    nearby(position) {
      const close = nearest(position, STEP);
      return close ? { name: close.npc.profile.name, distance: close.distance } : null;
    },
    interact(position, mode = 'talk') {
      const close = nearest(position, STEP);
      return close ? say(close.npc, mode) : null;
    },
    update(dt, position) {
      clock += dt;
      const talkative = nearest(position, 8);
      if (talkative && clock > talkative.npc.remarkAt) say(talkative.npc, 'talk');
      animationTime+=dt;
      if(animationTime+.0001<interval)return;
      dt=animationTime;animationTime=0;
      for (const [index, npc] of group.entries()) {
        npc.elapsed += dt;
        npc.root.visible=!range||npc.root.position.distanceToSquared(position)<range*range;
        if(!npc.root.visible)continue;
        const t = npc.elapsed + index * 2.04;
        const activity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.17 + index));
        const occasionalPull = Math.pow(Math.max(0, Math.sin(t * 0.39 + Math.sin(t * 0.11))), 18);
        npc.body.rotation.z = 0.013 * Math.sin(t * 0.61) + 0.008 * Math.sin(t * 1.13 + index);
        npc.body.rotation.x = 0.012 * Math.cos(t * 0.46) - occasionalPull * 0.035;
        npc.fishingArm.rotation.x = 0.06 + activity * (0.045 * Math.sin(t * 1.43) + 0.025 * Math.sin(t * 2.11 + index)) - occasionalPull * 0.19;
        npc.teaArm.rotation.x = THREE.MathUtils.damp(npc.teaArm.rotation.x, clock < npc.teaUntil ? -1.1 : 0, 6, dt);
        npc.mug.visible = clock < npc.teaUntil || npc.teaArm.rotation.x < -0.07;
        npc.bubble.mesh.visible = clock < npc.visibleUntil;
        npc.fishingArm.updateWorldMatrix(true, false);
        tip.copy(npc.rodTip).applyMatrix4(npc.fishingArm.matrixWorld);
        npc.root.worldToLocal(tip);
        const line = npc.wire.attributes.position;
        line.setXYZ(0, tip.x, tip.y, tip.z);
        line.setXYZ(1, npc.water.position.x, 0.035, npc.water.position.z);
        line.needsUpdate = true;
      }
    },
  };
}
