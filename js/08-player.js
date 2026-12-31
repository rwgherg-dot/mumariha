import {createRodResponse} from './69-rod-response.js';
import { driverViewYaw } from './59-snowmobile-dynamics.js?v=drive2';
import { fitFisherman, fitArms, fitAuger } from './54-fisherman.js?v=lamp12';
import { suitStyle, drillStyle } from './48-skins.js?v=gift1';
import { extension, nodCurve, NOD_MAX_ANGLE } from './37-nod.js?v=nodphysics1';
import * as THREE from 'three';
import { createRemoteFishModel, remoteFishModelKey } from './06-fishing.js?v=swim1';
import { createRodHandle, disposeTacklePreview } from './21-tackle-models.js?v=tackle2';
import { detailedLiveGuide } from './80-tackle-detail.js?v=tackle2';

const UP = new THREE.Vector3(0, 1, 0);
const ROD_AXIS = new THREE.Vector3(0, 0, 1);
const SPHERE = new THREE.SphereGeometry(1, 16, 10);
const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 12);
const movementCodes = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);

function material(color, roughness = 0.88, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geometry, surface, shadow = false) {
  const result = new THREE.Mesh(geometry, surface);
  result.castShadow = shadow;
  parent.add(result);
  return result;
}

function oval(parent, surface, x, y, z, sx, sy, sz, shadow = false) {
  const result = mesh(parent, SPHERE, surface, shadow);
  result.position.set(x, y, z);
  result.scale.set(sx, sy, sz);
  return result;
}

function bar(parent, surface, from, to, radius, shadow = false) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const axis = end.clone().sub(start);
  const result = mesh(parent, CYLINDER, surface, shadow);
  result.position.copy(start).lerp(end, 0.5);
  result.scale.set(radius, axis.length(), radius);
  result.quaternion.setFromUnitVectors(UP, axis.normalize());
  return result;
}

function ring(parent, surface, radius, thickness, x, y, z, sections = 22) {
  const result = mesh(parent, new THREE.TorusGeometry(radius, thickness, 8, sections), surface);
  result.position.set(x, y, z);
  return result;
}

function makeMaterials() {
  return {
    coat: material(0xc56233),
    seam: material(0x84381f),
    lining: material(0xe2b28a),
    pants: material(0x233645),
    knee: material(0x364e5a),
    mitten: material(0x20363d),
    rubber: material(0x18232b),
    trim: material(0x526775),
    hat: material(0x294852),
    pack: material(0x354f59),
    strap: material(0x263740),
    steel: material(0x8da5a9, 0.36, 0.42),
    amber: material(0xf89d42, 0.55),
    carbon: material(0x273641, 0.42),
    blade: new THREE.MeshStandardMaterial({
      color: 0x861828, metalness: 0.32, roughness: 0.44, side: THREE.DoubleSide,
    }),
  };
}

function makeLeg(root, m, side, castShadow = true) {
  const boot = new THREE.Group();
  root.add(boot);
  oval(boot, m.rubber, 0, -0.068, 0.063, 0.112, 0.044, 0.192);
  oval(boot, m.pants, 0, -0.029, 0.062, 0.107, 0.096, 0.182, castShadow);
  oval(boot, m.rubber, 0, -0.028, 0.154, 0.103, 0.074, 0.103);
  oval(boot, m.trim, 0, 0.035, 0.012, 0.109, 0.062, 0.112);
  bar(boot, m.strap, [-0.078, 0.047, 0.076], [0.078, 0.047, 0.076], 0.012);
  bar(boot, m.strap, [-0.074, 0.031, 0.114], [0.074, 0.031, 0.114], 0.011);

  return {
    side, boot,
    upper: mesh(root, SPHERE, m.pants, castShadow),
    lower: mesh(root, SPHERE, m.pants, castShadow),
    pad: oval(root, m.knee, 0, 0, 0, 0.114, 0.141, 0.066),
    hip: new THREE.Vector3(),
    knee: new THREE.Vector3(side * 0.159, 0.5, 0.035),
    ankle: new THREE.Vector3(side * 0.15, 0.108, 0),
  };
}

function makeAuger(root, m, castShadow = true) {
  const auger = new THREE.Group();
  const rotor = new THREE.Group();
  auger.add(rotor);
  root.add(auger);
  bar(rotor, m.steel, [0, 0.015, 0], [0, 1.06, 0], 0.0125, castShadow);

  const turns = 4.2;
  const steps = 86;
  const points = [];
  const indices = [];
  for (let step = 0; step <= steps; step += 1) {
    const fraction = step / steps;
    const angle = fraction * Math.PI * 2 * turns;
    const y = 0.045 + fraction * 0.62;
    const edgeRadius = 0.121;
    points.push(Math.cos(angle) * 0.014, y + 0.023, Math.sin(angle) * 0.014);
    points.push(Math.cos(angle) * edgeRadius, y, Math.sin(angle) * edgeRadius);
    if (step < steps) {
      const start = step * 2;
      indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
    }
  }
  const helix = new THREE.BufferGeometry();
  helix.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  helix.setIndex(indices);
  helix.computeVertexNormals();
  mesh(rotor, helix, m.blade, castShadow);
  // Narrow cutting head, folding joint and offset crank of a manual ice auger.
  bar(rotor, m.steel, [-.119, .018, -.012], [.119, .018, .012], .009);
  bar(rotor, m.rubber, [0, .76, 0], [0, .88, 0], .022);
  oval(rotor, m.steel, 0, .93, 0, .035, .028, .028);
  bar(rotor, m.steel, [0, 1.03, 0], [.24, 1.10, 0], .014);
  bar(rotor, m.steel, [.24, 1.10, 0], [.24, 1.32, 0], .014);
  bar(rotor, m.steel, [.24, 1.32, 0], [-.10, 1.39, 0], .014);
  bar(rotor, m.steel, [-.10, 1.39, 0], [-.10, 1.58, 0], .014);
  const lowerGrip = bar(rotor, m.rubber, [.24, 1.12, 0], [.24, 1.26, 0], .027);
  lowerGrip.name = 'auger-lower-grip';
  const upperGrip = bar(rotor, m.rubber, [-.10, 1.43, 0], [-.10, 1.57, 0], .027);
  upperGrip.name = 'auger-upper-grip';

  auger.userData.ready=fitAuger(rotor,m.blade,castShadow);
  return { auger, rotor };
}

function makeRod(parent, m) {
  const rod = new THREE.Group();
  const stockHandle = new THREE.Group();
  rod.add(stockHandle);
  rod.visible = false;
  parent.add(rod);
  bar(stockHandle, m.lining, [0, 0, -0.094], [0, 0, 0.098], 0.028);
  oval(stockHandle, m.rubber, 0, 0, -0.095, 0.032, 0.031, 0.015);
  bar(stockHandle, m.rubber, [0, 0, 0.073], [0, 0, 0.123], 0.027);
  bar(stockHandle, m.amber, [0, 0, 0.106], [0, 0, 0.120], 0.0275);

  bar(stockHandle, m.steel, [0, -0.018, 0.075], [0, -0.058, 0.076], 0.014);
  bar(stockHandle, m.rubber, [-0.034, -0.055, 0.076], [0.035, -0.055, 0.076], 0.043);
  const spool = new THREE.Group();
  spool.position.set(0.036, -0.055, 0.076);
  stockHandle.add(spool);
  bar(spool, m.steel, [0, 0, 0], [0.012, 0, 0], 0.037);
  bar(spool, m.pack, [0.012, 0, 0], [0.016, 0, 0], 0.031);
  for (const offset of [-1, 1]) {
    bar(spool, m.steel, [0.016, 0, 0], [0.016, 0.024 * offset, 0.011], 0.0025);
  }
  const spoolRim = ring(spool, m.amber, 0.035, 0.003, 0.013, 0, 0, 24);
  spoolRim.rotation.y = Math.PI / 2;
  const crank = new THREE.Group();
  crank.position.x = 0.016;
  spool.add(crank);
  bar(crank, m.steel, [0, 0, 0], [0.005, -0.033, 0], 0.0055);
  bar(crank, m.rubber, [0.005, -0.033, 0], [0.026, -0.033, 0], 0.010);

  const sections = 20;
  const springStart = 12;
  const sides = 8;
  let arcLength = 0.365;
  let bendScale = 1, nodLength = .13, steel = false, shaftScale=1;
  const marker = new THREE.MeshStandardMaterial({color:0xff5124,emissive:0x742307,roughness:.52});
  const collar = bar(rod,m.rubber,[0,0,0],[0,0,.022],.008);
  let coils;
  const coilPose = new THREE.Object3D();
  let activeRod, activeNod, activeCrank, activeHandleKey;
  const handles = new Map();
  const positions = new Float32Array((sections + 1) * sides * 3);
  const normals = new Float32Array(positions.length);
  const indices = [];
  for (let i = 0; i < sections; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * sides + j;
      const b = i * sides + (j + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const normal = new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(indices);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  const tipStart = springStart * sides * 6;
  geometry.addGroup(0, tipStart, 0);
  geometry.addGroup(tipStart, indices.length - tipStart, 1);
  const springFinish = new THREE.MeshStandardMaterial({ color: 0xff5a23, emissive: 0x75200b, emissiveIntensity: 0.34, roughness: 0.49 });
  const blankCoat=m.carbon.clone();blankCoat.metalness=.19;blankCoat.roughness=.45;
  const blank = mesh(rod, geometry, [blankCoat, springFinish]);
  blank.frustumCulled = false;

  const guides=new Map([2,4,6,8,10,springStart].map(section=>{
    const radius=.013-section/springStart*.004;
    const shaft=THREE.MathUtils.lerp(.009,.0036,(section/sections)**.58);
    const assembly=detailedLiveGuide(radius,shaft);rod.add(assembly);
    assembly.visible=[4,8,springStart].includes(section);
    if(parent.isCamera)assembly.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    return [section,{radius,assembly}];
  }));
  const tip=ring(rod,marker,.003,.00075,0,0,0,16);
  const band=bar(rod,m.rubber,[0,0,0],[0,.008,0],.0034);
  const flag=bar(rod,marker,[0,0,0],[0,.014,0],.0036);
  guides.set(sections,{radius:.003,hoop:tip});
  const guideBasis=new THREE.Matrix4(),guideRight=new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const tubeNormal = new THREE.Vector3();
  const tubeSide = new THREE.Vector3();
  const center = new THREE.Vector3();

  function configure(item, indicator,reel) {
    const key=item.id+':'+(reel?.id||'default');
    if (activeHandleKey !== key) {
      handles.get(activeHandleKey)?.removeFromParent();
      activeRod = item;
      activeHandleKey=key;
      if (!handles.has(key)) handles.set(key,createRodHandle(item,reel));
      const handle = handles.get(key);
      handles.delete(key); handles.set(key,handle);
      if(handles.size>6){const [oldKey,oldHandle]=handles.entries().next().value;disposeTacklePreview(oldHandle);handles.delete(oldKey);}
      activeCrank = handle.getObjectByName('crank');
      if(parent.isCamera)handle.traverse(o=>{if(o.isMesh)o.castShadow=false;});
      rod.add(handle);
      stockHandle.visible = false;
      shaftScale=item.action==='light'?.76:item.action==='heavy'?1:.87;
      blankCoat.color.setHex(item.action==='light'?0x46525b:item.action==='heavy'?0x303a42:0x39464d);
      for(const [section,g] of guides)if(g.assembly){
        g.assembly.visible=item.action==='heavy'||(item.action==='light'?[4,8,springStart].includes(section):[2,6,10,springStart].includes(section));
        g.assembly.scale.set(shaftScale,shaftScale,1);
      }
      arcLength = Math.max(.12,item.length - .108);
      bendScale = item.flex * (item.action === "heavy" ? .75 : item.action === "light" ? 1.1 : .93);
    }
    nodLength = extension(indicator)/1000;
    if (activeNod !== indicator) {
      activeNod = indicator;
      steel = indicator.category === 'steel';
      springFinish.color.setHex(indicator.color);
      springFinish.metalness = steel ? .6 : .04;
      springFinish.emissiveIntensity = steel ? 0 : .3;
      marker.color.setHex(indicator.trimColor);
      if (steel && !coils) {
        coils = new THREE.InstancedMesh(new THREE.TorusGeometry(.0024,.00055,5,10),m.steel,(sections-springStart)*3);
        coils.frustumCulled=false;
        rod.add(coils);
      }
      if(coils)coils.visible=steel;
    }
  }

  function flex(bend, direction, nod = 0, pitch = 0) {
    bend *= bendScale;
    // Under heavy load the shaft already accounts for part of the end slope.
    const available = THREE.MathUtils.degToRad(83) + pitch - bend * .63;
    const softTip = THREE.MathUtils.clamp(nod,-.12,Math.min(NOD_MAX_ANGLE,Math.max(0,available)));
    const step = nodLength/(sections-springStart);
    const sectionAngle = (index) => {
      const tail = Math.max(0, (index - springStart) / (sections - springStart));
      return bend * Math.min(1,index/springStart) ** 1.8 * .63
        + softTip * nodCurve(tail);
    };
    center.set(0, 0, 0.108);
    tubeSide.crossVectors(ROD_AXIS, direction);
    for (let i = 0; i <= sections; i += 1) {
      const t = i / sections;
      if (i > 0) {
        const midAngle = sectionAngle(i - 0.5);
        const length = i<=springStart ? arcLength/springStart : step;
        center.addScaledVector(ROD_AXIS,Math.cos(midAngle)*length);
        center.addScaledVector(direction,Math.sin(midAngle)*length);
      }
      const angle = sectionAngle(i);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      tangent.copy(ROD_AXIS).multiplyScalar(cos).addScaledVector(direction, sin);
      tubeNormal.copy(direction).multiplyScalar(cos).addScaledVector(ROD_AXIS, -sin);
      if (i===springStart) {
        collar.position.copy(center);
        collar.quaternion.setFromUnitVectors(UP,tangent);
      } else if (steel && i>springStart) {
        coilPose.quaternion.setFromUnitVectors(ROD_AXIS,tangent);
        for(let turn=0;turn<3;turn++){
          coilPose.position.copy(center).addScaledVector(tangent,-step*(turn+.5)/3);
          coilPose.updateMatrix();
          coils.setMatrixAt((i-springStart-1)*3+turn,coilPose.matrix);
        }
      }
      const radius = i<=springStart ? shaftScale*THREE.MathUtils.lerp(.009,.0036,t**.58) : steel ? .0011 : THREE.MathUtils.lerp(.0030,.0016,(i-springStart)/(sections-springStart));
      const flattened = i>springStart && !steel ? .17 : 1;
      for (let j = 0; j < sides; j += 1) {
        const radialAngle = j * Math.PI * 2 / sides;
        const u = Math.cos(radialAngle);
        const v = Math.sin(radialAngle);
        const nx = tubeNormal.x * u + tubeSide.x * v;
        const ny = tubeNormal.y * u + tubeSide.y * v;
        const nz = tubeNormal.z * u + tubeSide.z * v;
        const offset = (i * sides + j) * 3;
        positions[offset] = center.x + (tubeNormal.x * u * flattened + tubeSide.x * v) * radius;
        positions[offset + 1] = center.y + (tubeNormal.y * u * flattened + tubeSide.y * v) * radius;
        positions[offset + 2] = center.z + (tubeNormal.z * u * flattened + tubeSide.z * v) * radius;
        normals[offset] = nx;
        normals[offset + 1] = ny;
        normals[offset + 2] = nz;
      }
      const guide = guides.get(i);
      if (guide?.assembly) {
        guide.assembly.position.copy(center);
        guideRight.crossVectors(tubeNormal,tangent).normalize();
        guideBasis.makeBasis(guideRight,tubeNormal,tangent);
        guide.assembly.quaternion.setFromRotationMatrix(guideBasis);
      } else if(guide?.hoop){
        guide.hoop.position.copy(center).addScaledVector(tubeNormal, guide.radius + radius * flattened * 0.55);
        guide.hoop.quaternion.setFromUnitVectors(ROD_AXIS, tangent);
        // High-contrast paint at the free end remains legible against snow.
        flag.quaternion.setFromUnitVectors(UP,tangent);
        band.quaternion.copy(flag.quaternion);
        flag.position.copy(center).addScaledVector(tangent,-.007);
        band.position.copy(center).addScaledVector(tangent,-.018);
      }
    }
    if (steel) coils.instanceMatrix.needsUpdate = true;
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }

  const tipOffset=new THREE.Vector3(), inverseView=new THREE.Quaternion();
  const down=new THREE.Vector3(0,-1,0);
  function seatDistance(){
    return Math.max(.76,arcLength+.108+nodLength+.22);
  }

  // Solve the grip from the bent tip in level coordinates. Only the final
  // transform goes into the camera frame, so looking around never drags the rod.
  function overHole(hole,dx,dz,bend,nod,lift,cast,side,fighting,progress,wristMotion){
    const length=.108+arcLength+nodLength;
    const yaw=Math.atan2(dx,dz);
    const pitch=fighting ? .15+.31*progress+.21*cast : -.245+.23*lift+.43*cast;
    const reachAngle=Math.asin(Math.min(.43,.17/length));
    rod.rotation.set(-pitch,yaw+reachAngle-.22*side,0,'YXZ');
    flex(bend,down,nod,pitch);
    tipOffset.copy(tip.position).applyQuaternion(rod.quaternion);
    const sweep=side*.19;
    const height=.43+.15*length+.092*lift+.09*cast+wristMotion+(fighting ? .19 : 0);
    rod.position.set(
      hole.x-Math.cos(yaw)*sweep-tipOffset.x,
      hole.y+Math.max(height,.095-tipOffset.y),
      hole.z+Math.sin(yaw)*sweep-tipOffset.z,
    );
    if(parent.isCamera){
      rod.position.applyMatrix4(parent.matrixWorldInverse);
      rod.quaternion.premultiply(inverseView.copy(parent.quaternion).invert());
    }
  }
  flex(0.08,down);
  return { rod, tip, crank: spool, flex, configure, seatDistance, overHole, turnHandle(dt, speed=7) {
    const reel = activeRod ? activeCrank : spool;
    if (reel) reel.rotation.x -= dt*speed;
  } };
}

function addControls(canvas,camera) {
  const pressed = new Set();
  const view = { yaw: 0.32, pitch: 0.19 };
  let sensitivity = 1;
  let lastLook = -Infinity;
  let drag;
  const rotate = (dx, dy) => {
    if (dx || dy) lastLook = performance.now();
    view.yaw -= dx * 0.005 * sensitivity / camera.zoom;
    view.pitch = THREE.MathUtils.clamp(view.pitch + dy * 0.0045 * sensitivity / camera.zoom, -0.55, 1.35);
  };

  window.addEventListener('keydown', event => {
    if (movementCodes.has(event.code) && !event.target?.closest?.('#room-panel, input, textarea, select, [contenteditable="true"]')) {
      pressed.add(event.code);
    }
  });
  window.addEventListener('keyup', event => pressed.delete(event.code));
  window.addEventListener('blur', () => {
    pressed.clear();
    drag = undefined;
  });
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement === canvas) rotate(event.movementX, event.movementY);
  });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.pointerType === 'touch' || document.pointerLockElement === canvas) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.travel += Math.hypot(dx, dy);
    rotate(dx, dy);
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const click = drag.travel < 4 && event.pointerType === 'mouse';
    drag = undefined;
    if (click && canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock()?.catch(() => {});
      } catch {
        // Dragging already provides camera control when the browser limits pointer lock.
      }
    }
  });
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; });

  return {
    pressed, view,
    look: rotate,
    recentlyLooked: () => performance.now() - lastLook < 1300,
    setSensitivity(value) {
      if (Number.isFinite(value)) sensitivity = THREE.MathUtils.clamp(value, 0.2, 2);
    },
    reset() {
      pressed.clear();
      drag = undefined;
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}

function setLimb(part, start, end, width, depth, delta) {
  delta.subVectors(end, start);
  part.position.copy(start).lerp(end, 0.5);
  part.scale.set(width, delta.length() * 0.5 + 0.085, depth);
  part.quaternion.setFromUnitVectors(UP, delta.normalize());
}

// Rotate around the avatar's sideways axis so clothing follows each joint.
function swingWalkJoint(point, pivot, angle) {
  const y = point.y - pivot.y;
  const z = point.z - pivot.z;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  point.y = pivot.y + y * cos + z * sin;
  point.z = pivot.z + z * cos - y * sin;
}

function walkLeg(leg, step) {
  leg.knee.set(leg.side * .158, .5, .064);
  leg.ankle.set(leg.side * .15, .11, 0);
  swingWalkJoint(leg.ankle, leg.knee, -Math.max(0, -step) * .32);
  swingWalkJoint(leg.knee, leg.hip, step * .34);
  swingWalkJoint(leg.ankle, leg.hip, step * .34);
}

function approachAngle(angle, next, amount) {
  const delta = next - angle;
  return angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * amount;
}

function addContactShadow(root) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(28, 52, 66, .48)');
  gradient.addColorStop(0.45, 'rgba(28, 52, 66, .26)');
  gradient.addColorStop(1, 'rgba(28, 52, 66, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 1.89), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.004, 0.08);
  root.add(shadow);
  return shadow;
}

function makeAvatarMaterials() {
  return {
    ...makeMaterials(),
    fur: makeUshankaFur(0xb0a185),
    skin: material(0xb68573),
    cheek: material(0xba7969),
  };
}

let furTexture;

export function makeUshankaFur(color) {
  if (!furTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const context = canvas.getContext('2d');
    context.fillStyle = '#b2b2b2';
    context.fillRect(0, 0, 160, 160);
    let state = 18263;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let i = 0; i < 3300; i++) {
      const x = random() * 160;
      const y = random() * 160;
      const shade = Math.floor(86 + random() * 151);
      context.strokeStyle = `rgba(${shade},${shade},${shade},.38)`;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 1.8, y + 1.5, x + random() * 4, y + 2 + random() * 5);
      context.stroke();
    }
    furTexture = new THREE.CanvasTexture(canvas);
    furTexture.colorSpace = THREE.SRGBColorSpace;
    furTexture.wrapS = furTexture.wrapT = THREE.RepeatWrapping;
  }
  return new THREE.MeshStandardMaterial({ color, map: furTexture, bumpMap: furTexture, bumpScale: .016, roughness: 1 });
}

function furPanel(width, height, depth, radius) {
  const w = width / 2;
  const h = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + radius, -h);
  shape.lineTo(w - radius, -h);
  shape.quadraticCurveTo(w, -h, w, -h + radius);
  shape.lineTo(w, h - radius);
  shape.quadraticCurveTo(w, h, w - radius, h);
  shape.lineTo(-w + radius, h);
  shape.quadraticCurveTo(-w, h, -w, h - radius);
  shape.lineTo(-w, -h + radius);
  shape.quadraticCurveTo(-w, -h, -w + radius, -h);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .01, bevelSize: .014, bevelSegments: 2, curveSegments: 5 });
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 6);
  return geometry;
}

const ushankaFront = furPanel(.245, .099, .036, .028);
const ushankaEar = furPanel(.137, .204, .028, .046);

export function addUshanka(head, shell, fur) {
  oval(head, shell, 0, .119, .006, .182, .124, .163, true);
  oval(head, shell, 0, .033, -.063, .167, .157, .101);
  const shield = mesh(head, ushankaFront, fur);
  shield.position.set(0, .122, .126);
  shield.rotation.x = -.14;
  for (const side of [-1, 1]) {
    const ear = mesh(head, ushankaEar, fur);
    ear.position.set(side * .143, -.019, .019);
    ear.rotation.set(.13, side * (Math.PI / 2 - .16), side * .08);
    oval(head, shell, side * .112, -.027, .015, .063, .113, .083);
    bar(head, shell, [side * .158, -.099, .020], [side * .144, -.185, .11], .006);
    oval(head, shell, side * .143, -.185, .11, .009, .015, .009);
  }
}

let camoMaterial;

function camouflageMaterial() {
  if (camoMaterial) return camoMaterial;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#586144';
  context.fillRect(0, 0, 256, 256);
  const colors = ['#394332', '#7c825b', '#939276', '#4c5039'];
  let seed = 24579;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    context.fillStyle = colors[i % colors.length];
    const x = random() * 256;
    const y = random() * 256;
    const radiusX = 5 + random() * 18;
    const radiusY = 4 + random() * 11;
    const angle = random() * Math.PI;
    for (const offsetX of [-256, 0, 256]) {
      for (const offsetY of [-256, 0, 256]) {
        context.beginPath();
        context.ellipse(x + offsetX, y + offsetY, radiusX, radiusY, angle, 0, Math.PI * 2);
        context.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1.5);
  camoMaterial = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.96 });
  return camoMaterial;
}

const localSeatedPhases = new Set(['seated', 'cast', 'fishing', 'bite', 'reeling']);

const poseAliases = {
  waiting: 'fishing',
  casting: 'cast',
  sit: 'seated',
  placingGear: 'placing',
  retrievingGear: 'retrieving',
};


const danceDelta = new THREE.Vector3();
function animateAdminDance(avatar,time) {
  const beat=time*5.5;
  avatar.torso.position.set(Math.sin(beat)*.07,.89+Math.abs(Math.sin(beat))*.08,0);
  avatar.torso.rotation.set(.03,Math.sin(beat*.5)*.16,Math.sin(beat)*.13);
  avatar.torso.updateMatrix();
  avatar.head.rotation.z=Math.sin(beat+.6)*.12;
  avatar.stool.visible=avatar.rod.visible=avatar.auger.visible=false;
  for(const leg of avatar.legs) {
    const lift=Math.max(0,Math.sin(beat+leg.side*Math.PI/2));
    leg.hip.set(leg.side*.145,avatar.torso.position.y,0);
    leg.knee.set(leg.side*(.18+lift*.08),.43+lift*.12,.07);
    leg.ankle.set(leg.side*(.20+lift*.13),.10+lift*.13,.04);
    setLegLimb(leg.upper,leg.hip,leg.knee,.143,.138,danceDelta);
    setLegLimb(leg.lower,leg.knee,leg.ankle,.111,.117,danceDelta);
    leg.pad.position.copy(leg.knee);leg.pad.position.z+=.09;
    leg.boot.position.copy(leg.ankle);
  }
  for(const arm of avatar.arms) {
    const wave=Math.sin(beat+arm.side);
    arm.shoulder.set(arm.side*.291,.493,0).applyMatrix4(avatar.torso.matrix);
    arm.elbow.set(arm.side*.50,1.35+wave*.15,.12);
    arm.hand.set(arm.side*.58,1.65+wave*.20,.15);
    setLimb(arm.upper,arm.shoulder,arm.elbow,.116,.111,danceDelta);
    setLimb(arm.lower,arm.elbow,arm.hand,.09,.088,danceDelta);
    arm.mitten.position.copy(arm.hand);
  }
}


// The lip of the skimmer follows the hole in world space. Keep the handle
// attached to the mitten even when the view changes midway through a stroke.
function makeSkimmer(scene) {
  const root=new THREE.Group(),bowl=new THREE.Group();
  scene.add(root);
  root.add(bowl);
  root.visible=false;
  const steel=material(0x9aadb8,.42,.42);
  steel.side=THREE.DoubleSide;
  const disc=new THREE.Shape();
  disc.absarc(0,0,.079,0,Math.PI*2,false);
  for(const [count,radius] of [[1,0],[6,.029],[12,.057]]){
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count;
      const hole=new THREE.Path();
      hole.absarc(radius*Math.cos(a),radius*Math.sin(a),.007,0,Math.PI*2,true);
      disc.holes.push(hole);
    }
  }
  const plate=new THREE.ShapeGeometry(disc,5);
  const pts=plate.attributes.position;
  for(let i=0;i<pts.count;i++)pts.setZ(i,3.8*(pts.getX(i)**2+pts.getY(i)**2)-.024);
  plate.computeVertexNormals();
  mesh(bowl,plate,steel).rotation.x=-Math.PI/2;
  ring(bowl,steel,.079,.003,0,0,0,28).rotation.x=-Math.PI/2;
  const snow=oval(bowl,material(0xd9e7ef),0,.004,0,.073,.035,.071);
  const shaft=mesh(root,CYLINDER,steel);
  const grip=mesh(root,CYLINDER,material(0x864520));
  const axis=new THREE.Vector3(),end=new THREE.Vector3();
  const {smoothstep}=THREE.MathUtils;
  function stroke(t,camera,target,hand){
    const u=(2*t)%1;
    const sweep=smoothstep(u,.36,.78)*(1-smoothstep(u,.79,1));
    const dip=smoothstep(u,0,.26)*(1-smoothstep(u,.31,.62));
    const tip=smoothstep(u,.61,.8)*(1-smoothstep(u,.8,.98));
    hand.set((.20+.13*sweep)*Math.min(1,camera.aspect),-.185-.097*dip+.063*sweep,-.62-.13*dip);
    const yaw=Math.atan2(camera.position.x-target.x,camera.position.z-target.z);
    const x=.27*sweep,z=.045-.087*dip+.061*sweep;
    bowl.position.copy(target);
    bowl.position.x+=x*Math.cos(yaw)+z*Math.sin(yaw);
    bowl.position.z+=z*Math.cos(yaw)-x*Math.sin(yaw);
    bowl.position.y+=.151-.13*dip+.07*sweep;
    bowl.rotation.set(.16*dip,yaw,-1.69*tip,'YXZ');
    snow.visible=u>.24&&u<.81;
    snow.scale.y=.035*smoothstep(u,.24,.49)*(1-smoothstep(u,.71,.81));
    snow.position.x=.066*tip;
    end.set(0,0,.075).applyQuaternion(bowl.quaternion).add(bowl.position);
    axis.copy(hand).applyMatrix4(camera.matrixWorld).sub(end);
    const length=axis.length();
    shaft.position.copy(end).addScaledVector(axis,.5);
    shaft.scale.set(.008,length,.008);
    axis.normalize();
    shaft.quaternion.setFromUnitVectors(UP,axis);
    grip.position.copy(end).addScaledVector(axis,length-.023);
    grip.quaternion.copy(shaft.quaternion);
    grip.scale.set(.018,.235,.018);
  }
  return {root,stroke};
}

export function createPlayer(scene, camera, canvas) {
  const m = makeAvatarMaterials();
  const camouflage = camouflageMaterial().clone();
  m.coat = camouflage;
  m.yoke = camouflage;
  m.pants = camouflage;
  m.knee = material(0x434c38);
  m.hat = material(0x343d2f);
  m.trim = material(0x606b51);
  m.pack = material(0x424b3a);
  m.strap = material(0x29382c);
  const avatar=makeAvatar(scene,m);
  const { root, torso, head, legs, arms, auger, rotor, rod, stool, tackle } = avatar;
  const cameraArms=fitArms(camera);
  const powder={value:0},dressed=new WeakSet(),fabrics=new Map();
  let exposure=0;
  function snowFabric(mat){
    if(!mat||dressed.has(mat))return;
    dressed.add(mat);
    const original=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-winter-fabric';
    mat.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer);
      shader.uniforms.coatSnow=powder;
      shader.vertexShader='varying vec3 fabricPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfabricPoint=position;');
      shader.fragmentShader='varying vec3 fabricPoint; uniform float coatSnow;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          if(coatSnow>.001){
            vec3 cell=floor(fabricPoint*165.);
            vec3 patchCell=floor(fabricPoint*29.);
            float grains=fract(sin(dot(cell,vec3(13.71,7.63,31.12)))*4375.5);
            float patches=fract(sin(dot(patchCell,vec3(28.3,17.1,43.3)))*3245.);
            float facingUp=inverseTransformDirection(normal,viewMatrix).y;
            float depth=coatSnow*(.21+.79*smoothstep(-.1,.83,facingUp));
            float dust=smoothstep(.04,.31,depth-.41*grains-.32*patches);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.83,.88),dust*.92);
          }
        `);
    };
    mat.needsUpdate=true;
  }
  for(const mat of [m.coat,m.yoke,m.hat,m.pants,m.trim,m.knee,m.mitten])snowFabric(mat);
  function dressRig(model){
    if(!model||dressed.has(model))return;
    dressed.add(model);
    model.traverse(o=>{
      if(!o.isSkinnedMesh||!o.material||/face|skin|eye|goggle/i.test(o.name))return;
      const src=o.material;
      if(!fabrics.has(src)){
        const copy=src.clone();snowFabric(copy);fabrics.set(src,copy);
      }
      o.material=fabrics.get(src);
    });
  }
  function snowWear(dt,weather,seated,inside){
    dressRig(avatar.pro?.outfit);dressRig(cameraArms.outfit());
    const settling=seated&&!inside&&weather.snowfall>.16;
    exposure=settling?Math.min(30,exposure+dt):Math.max(0,exposure-dt*3);
    const rate=settling?(exposure>=30?weather.snowfall*(.004+.006*weather.storm):0)
      :inside?-.09:seated?-.002:-.041;
    powder.value=THREE.MathUtils.clamp(powder.value+dt*rate,0,1);
  }
  const skinState = new Map([...new Set([m.coat,m.yoke,m.pants,m.hat,m.knee,m.trim,m.skin,m.cheek,m.mitten])]
    .map(mat=>[mat,{color:mat.color.clone(),map:mat.map}]));
  let dress=suitStyle(head,torso,m);
  const bladeSkin=drillStyle(rotor,m.blade);
  let currentSuit=0,adminColor=false;
  let hiddenPilot = false;
  const position = root.position;
  position.set(0, 0, 5);
  const controls = addControls(canvas,camera);
  const { pressed, view } = controls;
  root.rotation.y = view.yaw + Math.PI;
  torso.position.y = 0.89;
  addContactShadow(root);
  root.visible = false;
  scene.add(camera);
  const firstPersonTackle = makeRod(camera, m);
  const firstPersonRod = firstPersonTackle.rod;
  const sleeve = oval(camera, m.coat, 0, 0, 0, 1, 1, 1);
  const cuff = oval(camera, m.trim, 0, 0, 0, 0.065, 0.039, 0.069);
  const gripHand = new THREE.Group();
  camera.add(gripHand);
  oval(gripHand, m.mitten, -0.045, -0.034, -0.024, 0.057, 0.051, 0.077);
  oval(gripHand, m.rubber, 0.021, -0.027, -0.021, 0.031, 0.033, 0.061);
  const thumb = oval(gripHand, m.mitten, -0.029, 0.027, 0.002, 0.032, 0.022, 0.052);
  thumb.rotation.y = -0.35;
  const drillHands = [-1, 1].map(side => ({
    side,
    sleeve: oval(camera, m.coat, 0, 0, 0, 1, 1, 1),
    mitten: oval(camera, m.mitten, 0, 0, 0, .073, .079, .062),
    shoulder: new THREE.Vector3(side * .265, -.51, -.21),
    hand: new THREE.Vector3(),
  }));
  const skimmer=makeSkimmer(scene);
  const glove = oval(camera, m.mitten, 0.24, -0.35, -0.55, 0.075, 0.085, 0.10);
  const fishHand = oval(camera, m.mitten, 0.05, -0.34, -0.49, 0.075, 0.08, 0.10);
  const wrist = new THREE.Vector3();
  const sleeveAxis = new THREE.Vector3();
  const sleeveBase = new THREE.Vector3(0.42, -0.49, -0.30);
  const cameraFish = new THREE.Group();
  cameraFish.position.set(0, -0.24, -0.72);
  camera.add(cameraFish);
  const holdingRight = new THREE.Vector3();
  const holdingLeft = new THREE.Vector3();
  const holdingWrist = new THREE.Vector3(.027, -.045, .045);

  const heldFish = new THREE.Group();
  heldFish.visible = false;
  root.add(heldFish);

  const target = new THREE.Vector3();
  const localTarget = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const move = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const center = new THREE.Vector3();
const touchMove = new THREE.Vector2();
  const stepResult = { stepped: false, running: false, moving: false };
  let pose = 'idle';
  let hasTarget = false;
  let poseTime = 0;
  let time = 0;
  let phase = 0;
  let stride = 0;
  let sittingAmount = 0;
  let gearAmount = 0;
  const rodResponse=createRodResponse();
  let rodFlex=1, response;
  let crankSpeed = 0;
  let cameraYaw = view.yaw;
  let cameraPitch = view.pitch;
  let standingPitch = null;
  let framedMonitor = false;
  let viewZoom = 1, lastReach = 0;
  let cameraRoll = 0;
  let cameraReady = false;
  let driverView = false;
  let previousDriverHeading=null;
  let tension = 0, rodSide=0, fishSide=0;
  let reelProgress = 0, handPull = null;
  const handGuide = new THREE.Vector3();
  const handPoints = new THREE.BufferAttribute(new Float32Array(9*3),3);
  const handLine = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position',handPoints),
    new THREE.LineBasicMaterial({color:0x354a52,transparent:true,opacity:.88})
  );
  handLine.visible=false;
  handLine.frustumCulled=false;
  camera.add(handLine);
  let reelHeld = false, spoolSpeed = 0;
  let jigLift = 0;
  let jigNod = 0;
  let seatedPose = false;
  let hasDrill = false;
  let hasCarry=false,hasRod=false,carryCount=0;
  let drillAngle = 0;
  let drillDepth = 0, drillSize=180, cutterSize=0;
  const cutterParts=[];
  // Only resize the cutting section. Crank and hand anchors never shift.
  function sizeCutter(){
    if(drillSize===cutterSize)return;
    if(!cutterParts.length){
      rotor.updateWorldMatrix(true,true);
      const inverse=rotor.matrixWorld.clone().invert();
      rotor.traverse(o=>{
        if(!o.isMesh)return;
        const transform=inverse.clone().multiply(o.matrixWorld);
        cutterParts.push({o,transform,source:o.geometry,variants:new Map()});
      });
    }
    const p=new THREE.Vector3();
    for(const {o,transform,source,variants} of cutterParts){
      if(!variants.has(drillSize)){
        const geometry=source.clone(),a=geometry.attributes.position;
        const inverse=transform.clone().invert();
        for(let i=0;i<a.count;i++){
          p.fromBufferAttribute(a,i).applyMatrix4(transform);
          const scale=1+(drillSize/250-1)*(1-THREE.MathUtils.smoothstep(p.y,.67,.76));
          p.x*=scale;p.z*=scale;p.applyMatrix4(inverse);a.setXYZ(i,p.x,p.y,p.z);
        }
        geometry.computeVertexNormals();geometry.computeBoundingSphere();
        variants.set(drillSize,geometry);
      }
      o.geometry=variants.get(drillSize);
    }
    cutterSize=drillSize;
  }
  auger.userData.ready.then(()=>{
    for(const part of cutterParts){
      part.o.geometry=part.source;
      for(const variant of part.variants.values())variant.dispose();
    }
    cutterParts.length=0;cutterSize=0;
  });
  let drillSpeed = 0;
  const isSitting = () => localSeatedPhases.has(pose) || ((pose === 'holding' || pose === 'clearing') && seatedPose);
  const isGearPose = () => pose === 'placing' || pose === 'retrieving';

  function travelInput(touchRun = true) {
    return {
      steer: THREE.MathUtils.clamp(Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')) + touchMove.x, -1, 1),
      throttle: THREE.MathUtils.clamp(Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')) + touchMove.y, -1, 1),
      brake: pressed.has('ShiftLeft') || pressed.has('ShiftRight') || (touchRun && touchMove.lengthSq() > 0.64),
    };
  }

function movePlayer(dt, { canWalk, busy, surfaceHeight, speedFactor = 1, anchor }) {
    if (anchor) {
      position.copy(anchor);
      velocity.set(0, 0, 0);
      stride = 0;
      stepResult.stepped = stepResult.running = stepResult.moving = false;
      return;
    }
    const active = !busy && (pose === 'idle' || pose === 'walk' || pose === 'holding');
    const { steer: inputX, throttle: forward, brake: running } = travelInput();
    const speed = (running ? 4.95 : 2.65) * THREE.MathUtils.clamp(speedFactor, 0, 2);
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    move.set(cos * inputX - sin * forward, 0, -sin * inputX - cos * forward);
    move.divideScalar(Math.max(1, move.length())).multiplyScalar(active ? speed : 0);
    velocity.lerp(move, 1 - Math.exp(-(active ? 10 : 18) * dt));

    const previousX = position.x;
    const previousZ = position.z;
    if (active) {
      const x = position.x + velocity.x * dt;
      const z = position.z + velocity.z * dt;
      if (!canWalk || canWalk(x, position.z)) position.x = x;
      else velocity.x = 0;
      if (!canWalk || canWalk(position.x, z)) position.z = z;
      else velocity.z = 0;
    }
    if (surfaceHeight) position.y = surfaceHeight(position.x, position.z);

   if (!active && hasTarget) {
      aim.set(target.x - position.x, 0, target.z - position.z);
    } else {
      aim.copy(move);
    }
    if (isSitting() && hasTarget) {
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const dist = Math.hypot(dx, dz);
      const want=firstPersonTackle.seatDistance();
      if(Math.abs(dist-want)>.005){
        const step=THREE.MathUtils.clamp((dist-want)*(1-Math.exp(-11*dt)),-dt*2,dt*2);
        const x=position.x+(dist>.001?dx/dist:-Math.sin(view.yaw))*step;
        const z=position.z+(dist>.001?dz/dist:-Math.cos(view.yaw))*step;
        if(!canWalk||canWalk(x,z)){
          position.x=x;position.z=z;
          if(surfaceHeight)position.y=surfaceHeight(x,z);
        }
      }
    }
    if (aim.lengthSq() > 0.005) {
      root.rotation.y = approachAngle(root.rotation.y, Math.atan2(aim.x, aim.z), 1 - Math.exp(-11 * dt));
    }
    const travelled = Math.hypot(position.x - previousX, position.z - previousZ);
    const actualSpeed = dt > 0 ? travelled / dt : 0;
    stride = THREE.MathUtils.damp(stride, Math.min(actualSpeed / 2.65, 1.45), 11, dt);
    const previousPhase = phase;
    phase += travelled * (running ? 2.9 : 3.8);
   stepResult.moving = active && actualSpeed > 0.38;
    stepResult.stepped = stepResult.moving && Math.floor(phase / Math.PI) !== Math.floor(previousPhase / Math.PI);
    stepResult.running = stepResult.moving && running && actualSpeed > 2.7;
  }

  function followCamera(dt, { eyeHeight, eyeRoll = 0, driverCamera, anchor, cameraAnchor } = {}) {
    if(camera.zoom!==viewZoom){
      camera.zoom=THREE.MathUtils.damp(camera.zoom,viewZoom,15,dt);
      if(Math.abs(camera.zoom-viewZoom)<.002)camera.zoom=viewZoom;
      camera.updateProjectionMatrix();
    }
    const driving = Boolean(driverCamera);
    const blend = cameraReady && driverView === driving ? 1 - Math.exp(-12 * dt) : 1;
    if(driving){
      const heading=driverCamera.yaw;
      view.yaw=driverViewYaw(view.yaw,driverView?previousDriverHeading:null,heading,driverCamera.speed,dt,controls.recentlyLooked());
      previousDriverHeading=heading;
    }else previousDriverHeading=null;
 const sitting = isSitting();
    let targetYaw = view.yaw;
    if (sitting && hasTarget) {
      const toHole = Math.atan2(target.x - position.x, target.z - position.z);
      const lookAtHole = toHole + Math.PI;
      const diff = Math.atan2(Math.sin(targetYaw - lookAtHole), Math.cos(targetYaw - lookAtHole));
      targetYaw = lookAtHole + Math.max(-1.48, Math.min(1.48, diff));
      view.yaw = targetYaw;
    }
    cameraYaw = driving?targetYaw:approachAngle(cameraYaw, targetYaw, blend);
    const targetPitch = pose === 'drilling' ? Math.max(view.pitch, .53) : view.pitch;
    cameraPitch = THREE.MathUtils.lerp(cameraPitch, targetPitch, blend);
    center.set(position.x, position.y + (eyeHeight ?? (sitting ? 1.08 : 1.62)), position.z);
    if(cameraAnchor) center.copy(cameraAnchor);
    center.y += stride * Math.abs(Math.cos(phase)) * 0.012;
    if (anchor) {
      // The seat is already interpolated; another camera delay causes sliding in turns.
      camera.position.copy(center);
    } else {
      camera.position.lerp(center, blend);
    }
    const horizontal = Math.cos(cameraPitch);
    focus.set(
      camera.position.x - Math.sin(cameraYaw) * horizontal,
      camera.position.y - Math.sin(cameraPitch),
      camera.position.z - Math.cos(cameraYaw) * horizontal
    );
    camera.lookAt(focus);
    cameraRoll = THREE.MathUtils.lerp(cameraRoll, eyeRoll, blend);
    camera.rotateZ(cameraRoll);
    camera.updateMatrixWorld(true);

    updateFirstPersonHands(dt, sitting && pose !== 'holding');
    updateDrillHands();
    if(hiddenPilot) {
      for(const part of [handLine,firstPersonRod,gripHand,sleeve,cuff,glove,fishHand,cameraFish]) part.visible=false;
      for(const hand of drillHands) hand.sleeve.visible=hand.mitten.visible=false;
    }
    const grips=[];
    if (!hiddenPilot) {
      if (gripHand.visible) grips.push({s:-1,start:sleeveBase,point:firstPersonRod.position,
        axis:ROD_AXIS.clone().applyQuaternion(firstPersonRod.quaternion),grip:1});
      if (glove.visible) grips.push({s:-1,start:sleeveBase,point:glove.position,axis:new THREE.Vector3(-1,0,0),grip:.55});
      if (fishHand.visible) grips.push({s:1,start:new THREE.Vector3(-.42,-.49,-.30),
        point:fishHand.position,axis:new THREE.Vector3(1,0,0),grip:.48});
      for (const a of drillHands) if(a.mitten.visible) grips.push({s:a.side,start:drillHands[a.side<0?1:0].shoulder,point:a.hand,
        axis:UP.clone().applyQuaternion(camera.quaternion.clone().invert()),grip:1});
    }
    cameraArms(grips,[sleeve,cuff,gripHand,glove,fishHand,...drillHands.flatMap(a=>[a.sleeve,a.mitten])],!adminColor&&!currentSuit);
    cameraReady = true;
    driverView = driving;
  }

  function updateFirstPersonHands(dt, fishing) {
    const holding = pose === 'holding';
    const clearing = pose === 'clearing' && hasTarget;
    skimmer.root.visible = clearing && !hiddenPilot;
    const carryingGear = hasCarry && !clearing && !fishing && !holding && pose !== 'drilling';
    const byHand=handPull!==null;
    handLine.visible=byHand;
    fishing=fishing&&!byHand&&!clearing&&(hasRod||pose==='reeling');
    firstPersonRod.visible = gripHand.visible = fishing;
    sleeve.visible = cuff.visible = fishing || holding || carryingGear || byHand || clearing;
    glove.visible = holding || carryingGear;
    fishHand.visible = holding || carryingGear && carryCount>1;
    const raise = holding ? THREE.MathUtils.smoothstep(poseTime, 0, .28) : 0;
    const fishSway = Math.sin(phase) * stride * .010;
    const catchSize=holding && cameraFish.children[0]?.userData.catchSize;
    const reach = Math.max(.72, .46 / camera.aspect);
    cameraFish.position.set(fishSway, -.26 + .07 * raise, -reach);
    cameraFish.rotation.set(.12, -.32, .08 + fishSway);

    if (clearing) {
      glove.visible=true;
      skimmer.stroke(drillDepth,camera,target,glove.position);
      wrist.copy(glove.position).add(holdingWrist);
    } else if (byHand) {
      glove.visible=fishHand.visible=true;
      // Alternate grips. The lower hand guides the loaded line while
      // the other draws back, then both meet to transfer the load.
      const cycle=handPull*Math.PI;
      const lift=.5-.5*Math.cos(cycle),transfer=Math.sin(cycle)**2;
      const span=Math.min(1,camera.aspect/.88);
      const side=span*(rodSide*.075+fishSide*tension*.029);
      const grip=.092-.017*transfer;
      const tensionDip=.032*tension;
      fishHand.position.set(side-span*(grip+.093*(1-lift)),
        -.224-tensionDip+.229*(1-lift),-.73+.214*(1-lift));
      glove.position.set(side+span*(grip+.093*lift),
        -.224-tensionDip+.229*lift,-.73+.214*lift);
      const leftX=fishHand.position.x+.037*span,rightX=glove.position.x-.037*span;
      handGuide.lerpVectors(glove.position,fishHand.position,THREE.MathUtils.smoothstep(lift,.29,.71));
      handGuide.x=THREE.MathUtils.lerp(rightX,leftX,THREE.MathUtils.smoothstep(lift,.29,.71));
      handGuide.y-=.024*transfer;
      const sag=.009+.039*transfer+.014*(1-tension);
      for(let i=0;i<handPoints.count;i++){
        const t=i/(handPoints.count-1);
        handPoints.setXYZ(i,
          THREE.MathUtils.lerp(leftX,rightX,t),
          THREE.MathUtils.lerp(fishHand.position.y,glove.position.y,t)-4*t*(1-t)*sag,
          THREE.MathUtils.lerp(fishHand.position.z,glove.position.z,t));
      }
      handPoints.needsUpdate=true;
      wrist.copy(glove.position).add(holdingWrist);
    } else if (fishing) {
      const cast=rodStroke();
      firstPersonTackle.overHole(target,target.x-position.x,target.z-position.z,
        response.bend,response.nod,jigLift,cast,rodSweep(),pose==='reeling',reelProgress,response.wrist);
      gripHand.position.copy(firstPersonRod.position);
      gripHand.quaternion.copy(firstPersonRod.quaternion);
      wrist.set(-0.052, -0.059, -0.077).applyQuaternion(gripHand.quaternion).add(gripHand.position);
      if (pose==='reeling' && spoolSpeed>.04) firstPersonTackle.turnHandle(dt,-spoolSpeed*24);
      else if (reelHeld) firstPersonTackle.turnHandle(dt);
      else if (Math.abs(spoolSpeed)>.01) firstPersonTackle.turnHandle(dt,THREE.MathUtils.clamp(-spoolSpeed*24,-28,28));
    } else if (holding) {
      // Follow the length of the catch instead of gripping empty air around small fish.
      const spread=THREE.MathUtils.clamp((catchSize?.x ?? .4)*.24,.061,.174);
      const support=THREE.MathUtils.clamp((catchSize?.y ?? .14)*.22+.043,.052,.138);
      holdingRight.set(spread,-support+.004,.032).applyQuaternion(cameraFish.quaternion);
      holdingLeft.set(-spread,-support-.007,.032).applyQuaternion(cameraFish.quaternion);
      glove.position.copy(cameraFish.position).add(holdingRight);
      fishHand.position.copy(cameraFish.position).add(holdingLeft);
      wrist.copy(glove.position).add(holdingWrist);
    } else if (carryingGear) {
      const sway = Math.sin(phase) * stride;
      const swayY = Math.abs(Math.cos(phase)) * stride * 0.014;
      glove.position.set(.24*Math.min(1,camera.aspect), -.27 - swayY, -.63 + sway * .02);
      if(carryCount>1)fishHand.position.set(-.25*Math.min(1,camera.aspect),-.27-swayY,-.66-sway*.02);
      wrist.copy(glove.position);
      wrist.y -= 0.048;
      wrist.z += 0.055;
    } else {
      glove.position.set(0.24, -0.35, -0.55);
      wrist.copy(glove.position);
      wrist.y -= 0.061;
      wrist.z += 0.049;
    }
    if (sleeve.visible) {
      sleeveAxis.subVectors(wrist, sleeveBase);
      sleeve.position.copy(sleeveBase).lerp(wrist, 0.5);
      sleeve.scale.set(0.092, sleeveAxis.length() * 0.5 + 0.023, 0.096);
      sleeve.quaternion.setFromUnitVectors(UP, sleeveAxis.normalize());
      cuff.position.copy(wrist);
      cuff.quaternion.copy(sleeve.quaternion);
    }
  }

  function updateDrillHands() {
    for (const arm of drillHands) {
      const drilling = pose === 'drilling' && hasTarget;
      if (drilling) {
        setAugerGrip(arm.hand, arm.side);
        rotor.localToWorld(arm.hand);
        camera.worldToLocal(arm.hand);
      }
      const visible = drilling && arm.hand.z < -.18 && Math.abs(arm.hand.x) < .85;
      arm.sleeve.visible = arm.mitten.visible = visible;
      if (!visible) continue;
      setLimb(arm.sleeve, arm.shoulder, arm.hand, .087, .086, sleeveAxis);
      arm.mitten.position.copy(arm.hand);
      arm.mitten.quaternion.copy(arm.sleeve.quaternion);
    }
  }

  function animateLegs(swing) {
    for (const leg of legs) {
      const step = leg.side * swing * stride;
      leg.hip.set(leg.side * 0.145, torso.position.y - 0.025, torso.position.z);
      walkLeg(leg, step);
      leg.knee.set(leg.side * (.158 + sittingAmount * .04),
        THREE.MathUtils.lerp(leg.knee.y, .387, sittingAmount),
        THREE.MathUtils.lerp(leg.knee.z, .26, sittingAmount));
      leg.ankle.set(leg.side * (.15 + sittingAmount * .073),
        THREE.MathUtils.lerp(leg.ankle.y, .11, sittingAmount),
        THREE.MathUtils.lerp(leg.ankle.z, .441, sittingAmount));
      setLegLimb(leg.upper, leg.hip, leg.knee, 0.143, 0.138, delta);
      setLegLimb(leg.lower, leg.knee, leg.ankle, 0.111, 0.117, delta);
      leg.pad.position.copy(leg.knee);
      leg.pad.position.z += 0.091;
      leg.boot.position.copy(leg.ankle);
      leg.boot.rotation.x = -step * 0.145 * (1 - sittingAmount);
      leg.boot.rotation.y = leg.side * 0.09;
    }
  }

  function rodStroke(){
    if(pose==='reeling')return Math.sin(Math.PI*Math.min(1,poseTime/.34));
    return pose==='cast'||pose==='fishing' ? Math.sin(Math.PI*Math.min(1,poseTime/.54)) : 0;
  }
  function rodSweep(){
    return pose==='reeling' ? rodSide+fishSide*tension*.26+response.sway : 0;
  }
  function animateAvatar(dt) {
    const blend = 1 - Math.exp(-14 * dt);
    const sitting = isSitting();
    const gear = isGearPose();
    const holding = pose === 'holding';
    const drilling = pose === 'drilling';
    const reeling = pose === 'reeling';
    response=rodResponse(dt,tension,jigLift,jigNod,reeling,rodFlex,fishSide);
    const castMotion=rodStroke();
    const swing = Math.sin(phase);
    sittingAmount = THREE.MathUtils.damp(sittingAmount, sitting ? 1 : 0, 12, dt);
    gearAmount = THREE.MathUtils.damp(gearAmount, gear ? 1 : 0, 11, dt);
     torso.position.set(
      0,
      0.89 - sittingAmount * 0.35 - gearAmount * 0.14
        + Math.abs(Math.cos(phase)) * stride * 0.043 + Math.sin(time * 2.5) * 0.006 / (1 + stride),
      -sittingAmount * 0.32,
    );
    torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x,
      0.03 + stride * 0.07 + sittingAmount * 0.13 + gearAmount * 0.32 + (drilling ? 0.24 : 0), 11, dt);
    torso.rotation.z = 0;
    torso.updateMatrix();
    head.rotation.x = THREE.MathUtils.damp(head.rotation.x, drilling || gear ? 0.23 : sitting ? 0.12 : 0, 12, dt);
    stool.visible = sitting || sittingAmount > 0.25;

    if (hasTarget) root.worldToLocal(localTarget.copy(target));
    else localTarget.set(0, 0, 0.78);
    if (drilling && auger.parent !== scene) scene.add(auger);
    else if (!drilling && auger.parent !== root) root.add(auger);
    auger.visible = drilling;
    if (drilling) {
      sizeCutter();
      auger.position.copy(target);
      auger.position.y += 0.015 - 0.32 * drillDepth;
      const vibration = Math.min(0.002, Math.abs(drillSpeed) * .0002);
      auger.rotation.set(Math.sin(time * 43) * vibration, 0, Math.cos(time * 37) * vibration);
      auger.scale.setScalar(1);
      rotor.rotation.y = THREE.MathUtils.damp(rotor.rotation.y, drillAngle, 18, dt);
    } else {
      auger.position.set(-0.378, 0.43 - sittingAmount * 0.3, -0.365);
      auger.rotation.set(0.10, 0.18, -0.26);
      auger.scale.setScalar(0.81);
      rotor.rotation.y = 0;
    }

    rod.visible=handPull===null && sitting && !holding && (hasRod||reeling);
    if(rod.visible){
      tackle.overHole(localTarget,localTarget.x,localTarget.z,response.bend,response.nod,
        jigLift,castMotion,rodSweep(),reeling,reelProgress,response.wrist);
    }
    animateLegs(swing);
    for (const arm of arms) {
      const s = arm.side;
      arm.shoulder.set(s * 0.277, 0.493, 0).applyMatrix4(torso.matrix);
      arm.elbow.set(s * 0.355, 1.15 - 0.26 * sittingAmount - 0.14 * gearAmount,
        drilling ? 0.37 : 0.026 + 0.15 * sittingAmount + 0.15 * gearAmount);
      if (drilling) {
        root.worldToLocal(rotor.localToWorld(setAugerGrip(aim,s)));
      } else if (holding) {
        aim.set(s * 0.136, torso.position.y + 0.24, 0.37);
      } else if (gear) {
        aim.set(s * 0.25, 0.95 - gearAmount * 0.48, 0.12 + gearAmount * 0.40);
      } else if (handPull!==null) {
        const lift=.5-s*.5*Math.cos(handPull*Math.PI);
        aim.set(s*(.087+.072*lift),.76+.27*lift,.45-.16*lift);
      } else if (rod.visible && s>0) {
        aim.copy(rod.position);
        aim.y-=.026;
      } else if (sitting) {
        aim.set(s * (reeling ? 0.18 : 0.226)+(s>0?response.sway:0),
          0.846 + (reeling ? 0.145 : 0) + (s > 0 ? castMotion * 0.20 + .085 * jigLift + response.wrist : 0),
          0.395 + (s > 0 ? -0.09 * castMotion : 0));
      } else if (hasCarry && (s > 0 || carryCount>1)) {
        aim.set(s*0.28, 0.88, 0.22);
      } else {
        const armSwing = -s * swing * stride * .27;
        aim.set(s * 0.365, 0.862, 0.071);
        swingWalkJoint(arm.elbow, arm.shoulder, armSwing);
        swingWalkJoint(aim, arm.shoulder, armSwing);
      }
      arm.hand.lerp(aim, blend);
      setLimb(arm.upper, arm.shoulder, arm.elbow, 0.116, 0.111, delta);
      setLimb(arm.lower, arm.elbow, arm.hand, 0.09, 0.088, delta);
      arm.mitten.position.copy(arm.hand);
      arm.mitten.quaternion.copy(arm.lower.quaternion);
    }

    heldFish.visible = holding;
    if (holding) {
      heldFish.position.copy(arms[0].hand).lerp(arms[1].hand, 0.5);
      heldFish.position.y += 0.062;
      heldFish.position.z += 0.028;
      heldFish.rotation.y = 0.08;
      heldFish.rotation.z = -0.09 + Math.sin(time * 3.6) * 0.026;
    }

    if(!rod.visible)return;
    crankSpeed = THREE.MathUtils.damp(crankSpeed, reeling && spoolSpeed>.04 ? -spoolSpeed*24 : reeling && reelHeld ? 6.8 : 0, 13, dt);
    tackle.turnHandle(dt,crankSpeed);
  }

  animateAvatar(1);
  followCamera(0);
  cameraReady = false;

  return {
    position,
    relocate(x, y, z) {
      position.set(x, y, z);
      velocity.set(0, 0, 0);
      cameraReady = false;
      controls.reset();
      touchMove.set(0, 0);
    },
    snowWear,
    setPilotHidden(value) { hiddenPilot = value === true; },
    setSkins(skins) {
      currentSuit=skins?.[2]||0;
      dress(currentSuit);
      avatar.pro.select(!currentSuit&&!adminColor);
      bladeSkin(skins?.[1]);
    },
    setAdmin(value) {
      if(adminColor===Boolean(value)) return;
      adminColor=Boolean(value);
      avatar.pro.select(!currentSuit&&!adminColor);
      dress(0);
      for(const [mat,original] of skinState) {
        mat.color.copy(original.color);
        mat.map=value?null:original.map;
        if(value)mat.color.setHex(0xcf2433);
        mat.needsUpdate=true;
      }
      dress=suitStyle(head,torso,m);
      dress(currentSuit);
    },
    update(dt, movement) {
      time += dt;
      poseTime += dt;
      movePlayer(dt, movement);
      animateAvatar(dt);
      if (pose === 'dance') animateAdminDance({torso,head,legs,arms,stool,rod,auger},time);
      if (root.visible) {
        avatar.heldFish=heldFish;
        avatar.bag=hasCarry;
        avatar.pro.update();
      }
      followCamera(dt, movement);
      return stepResult;
    },
    setPose(nextPose, nextTarget, mechanics = {}) {
      const next = poseAliases[nextPose] ?? nextPose ?? 'idle';
      const entering=!isSitting()||(!hasTarget&&nextTarget);
      const casting=next==='fishing'&&pose!=='fishing'&&pose!=='bite';
      if (next !== pose) poseTime = 0;
      pose = next;
      seatedPose = Boolean(mechanics.seated ?? localSeatedPhases.has(next));
      hasTarget = Boolean(nextTarget);
      if (nextTarget) target.copy(nextTarget);
      // Aim once when sitting or casting. Subsequent mouse and touch input
      // can freely inspect the lake without a forced camera lock.
      const monitor=mechanics.activeHole?.instrument==='camera'&&camera.aspect<1;
      const showMonitor=monitor&&!framedMonitor;
      framedMonitor=monitor;
      const distance=firstPersonTackle.seatDistance();
      const changedLength=Math.abs(lastReach-distance)>.02;
      lastReach=distance;
      if(isSitting()&&hasTarget&&(entering||((casting||showMonitor||changedLength)&&viewZoom===1))){
        standingPitch??=view.pitch;
        const dx=target.x-position.x,dz=target.z-position.z;
        if(Math.hypot(dx,dz)>.01)view.yaw=Math.atan2(dx,dz)+Math.PI;
        const tilt=monitor ? -.17 : -.085;
        view.pitch=THREE.MathUtils.clamp(Math.atan2(position.y+1.08-target.y,distance)+tilt,.4,1.34);
      }else if(!isSitting()&&standingPitch!==null){
        view.pitch=standingPitch;
        standingPitch=null;
      }
      rodSide=mechanics.rodSide ?? 0;
      fishSide=mechanics.fishSide ?? 0;
      tension = THREE.MathUtils.clamp(mechanics.tension ?? 0, 0, 1);
      handPull=next==='reeling' && Number.isFinite(mechanics.handPull) ? mechanics.handPull : null;
      reelProgress = THREE.MathUtils.clamp(mechanics.reelProgress ?? 0, 0, 1);
      reelHeld = Boolean(mechanics.reelHeld);
      spoolSpeed = mechanics.spoolSpeed ?? 0;
      jigLift = THREE.MathUtils.clamp(mechanics.jigLift ?? 0, 0, 1);
      jigNod = mechanics.jigNod ?? 0;
      drillAngle = mechanics.drillAngle ?? 0;
      if(next==="drilling")drillSize=mechanics.diameter??180;
      drillDepth = THREE.MathUtils.clamp(mechanics.progress ?? 0, 0, 1);
      drillSpeed = mechanics.drillSpeed ?? 0;
    },
    setEquipment(inventory, collectedCount = 0) {
      hasDrill = Boolean(inventory.drill);
      const carried=Array.isArray(inventory.carry)?inventory.carry:inventory.carry?[inventory.carry]:[];
      carryCount=carried.length;hasCarry=carryCount>0;hasRod=Boolean(inventory.rod)||carried.includes('rod');
    },
    getForward(out = new THREE.Vector3()) {
      return out.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    },
    setTackle(rod, nod, reel) { rodFlex=rod.flex; firstPersonTackle.configure(rod,nod,reel); tackle.configure(rod,nod,reel); },
    setViewZoom(value, point) {
      viewZoom=THREE.MathUtils.clamp(value,1,3);
      if(point){
        const dx=point.x-camera.position.x,dz=point.z-camera.position.z;
        view.yaw=Math.atan2(-dx,-dz);
        view.pitch=THREE.MathUtils.clamp(Math.atan2(camera.position.y-point.y,Math.hypot(dx,dz)),-.55,1.35);
      }else if(viewZoom===1 && isSitting() && hasTarget){
        const dx=target.x-position.x,dz=target.z-position.z;
        view.yaw=Math.atan2(-dx,-dz);
        view.pitch=THREE.MathUtils.clamp(Math.atan2(camera.position.y-target.y,Math.hypot(dx,dz))-(framedMonitor ? .17 : .085),.4,1.34);
      }
    },
    getRodTip(out = new THREE.Vector3()) {
      if(handPull!==null) return camera.localToWorld(out.copy(handGuide));
      return firstPersonTackle.tip.getWorldPosition(out);
    },
    getHeldFishAnchor() {
      return cameraFish;
    },
    setTouchMove(x, z) {
      touchMove.set(x, z).clampLength(0, 1);
    },
    travelInput,
    face(yaw, pitch = 0.15) {
      standingPitch=null;
      view.yaw = yaw + Math.PI;
      view.pitch = pitch;
    },
    turnView(deltaYaw) {
      view.yaw += deltaYaw;
    },
    look: controls.look,
    setSensitivity: controls.setSensitivity,
    resetInput() {
      controls.reset();
      touchMove.set(0, 0);
    },
  };
}


function makeAvatar(scene, m) {
  const root = new THREE.Group();
  root.name = 'Fisherman';
  scene.add(root);
  const torso = new THREE.Group();
  root.add(torso);
  oval(torso, m.coat, 0, .258, .024, .419, .40, .293, true);
  oval(torso, m.yoke, 0, .456, -.012, .356, .193, .271);
  oval(torso, m.coat, 0, .177, .116, .417, .273, .393, true);
  oval(torso, m.trim, 0, -.014, .091, .354, .066, .292);
  const zipper = [[0, -.018, .40], [0, .075, .48], [0, .169, .512], [0, .264, .495], [0, .358, .417], [0, .444, .322], [0, .528, .245]];
  for (let i = 1; i < zipper.length; i++) bar(torso, m.strap, zipper[i - 1], zipper[i], .0075);
  oval(torso, m.amber, 0, .49, .284, .012, .021, .008);
  oval(torso, m.strap, 0, 0.295, -0.232, 0.244, 0.271, 0.145);
  oval(torso, m.pack, 0, 0.324, -0.305, 0.218, 0.229, 0.11);
  oval(torso, m.hat, 0, 0.398, -0.327, 0.205, 0.094, 0.106);

  for (const side of [-1, 1]) {
    bar(torso, m.strap, [side * 0.181, 0.55, 0.135], [side * 0.23, 0.303, 0.168], 0.028);
    const pocket = oval(torso, m.trim, side * .252, .176, .421, .116, .074, .022);
    pocket.rotation.y = side * .65;
    pocket.rotation.z = -side * .16;
    bar(torso, m.strap, [side * .175, .203, .453], [side * .329, .236, .384], .006);
  }

  const head = new THREE.Group();
  head.position.y = .737;
  torso.add(head);
  oval(head, m.skin, 0, -.008, .038, .134, .154, .127, true);
  oval(head, m.trim, 0, -.149, .008, .179, .061, .14);
  oval(head, m.skin, 0, -.005, .164, .028, .034, .038);
  oval(head, m.rubber, 0, -.080, .154, .056, .014, .013);
  for (const side of [-1, 1]) {
    oval(head, m.cheek, side * .077, -.034, .137, .043, .028, .023);
    oval(head, m.rubber, side * .047, .032, .154, .009, .009, .007);
    const brow = oval(head, m.hat, side * .046, .048, .154, .025, .006, .008);
    brow.rotation.z = side * -.16;
  }
  const hat=new THREE.Group();
  hat.name='winter-hat';
  head.add(hat);
  addUshanka(hat, m.hat, m.fur);

  const legs = [-1, 1].map(side => makeLeg(root, m, side, true));
  const arms = [-1, 1].map(side => ({
    side,
    upper: mesh(root, SPHERE, m.yoke, true),
    lower: mesh(root, SPHERE, m.coat),
    mitten: oval(root, m.mitten, 0, 0, 0, 0.073, 0.092, 0.07),
    shoulder: new THREE.Vector3(),
    elbow: new THREE.Vector3(),
    hand: new THREE.Vector3(),
  }));
  const { auger, rotor } = makeAuger(root, m, true);
  const tackle = makeRod(root, m);
  const { rod } = tackle;

  const stool = new THREE.Group();
  root.add(stool);
  stool.position.z = -0.08;
  oval(stool, m.strap, 0, 0.474, 0, 0.249, 0.035, 0.199);
  for (const side of [-1, 1]) {
    bar(stool, m.steel, [side * 0.18, 0.031, -0.143], [side * 0.164, 0.467, 0.127], 0.016);
    bar(stool, m.steel, [side * 0.18, 0.031, 0.143], [side * 0.164, 0.467, -0.127], 0.016);
  }

  const avatar={ root, torso, head, legs, arms, auger, rotor, rod, stool, tackle };
  avatar.pro=fitFisherman(avatar);
  root.userData.ready=avatar.pro.ready;
  return avatar;
}


export function previewDrill(scene) {
  const materials=makeMaterials();
  const {rotor,auger}=makeAuger(scene,materials,false);
  return {root:auger,set:drillStyle(rotor,materials.blade)};
}

export function createRemotePlayers(scene) {
  const players = new Map();
  const delta = new THREE.Vector3();
  const pull = new THREE.Vector3(0, -1, 0);
  function makeRemote(data) {
    const m = makeAvatarMaterials();
    const camo = camouflageMaterial().clone();
    m.coat = m.yoke = m.pants = camo;
    m.knee = material(0x434c38); m.hat = material(0x343d2f);
    m.trim = material(0x606b51); m.pack = material(0x424b3a); m.strap = material(0x29382c);
    if(data.admin) {
      m.coat=m.yoke=m.pants=material(0xc92434);
      m.hat=m.knee=m.trim=material(0x8e1426);
      m.skin=m.cheek=material(0xed5862);m.mitten=material(0xa41f32);
    }
    const avatar = makeAvatar(scene, m);
    avatar.contact=addContactShadow(avatar.root);
    avatar.dress=suitStyle(avatar.head,avatar.torso,m);
    avatar.bladeSkin=drillStyle(avatar.rotor,m.blade);
    avatar.root.position.set(data.x, data.y, data.z);
    avatar.root.rotation.y = data.yaw;
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512; labelCanvas.height = 96;
    const ctx = labelCanvas.getContext('2d');
    ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = '#1b3039'; ctx.fillStyle = data.admin ? '#ff4656' : '#fff';
    const displayName=(data.admin ? '[Админ] ' : '')+data.name;
    ctx.strokeText(displayName, 256, 58); ctx.fillText(displayName, 256, 58);
    const texture = new THREE.CanvasTexture(labelCanvas);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
    label.scale.set(2.5, .47, 1); label.position.y = 2.05; avatar.root.add(label);
    const heldFish = new THREE.Group();
    avatar.root.add(heldFish);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0x708287, transparent: true, opacity: .7 }));
    line.frustumCulled = false;
    avatar.root.add(line);
    return Object.assign(avatar,{ heldFish, line, action: null, target: new THREE.Vector3(data.x, data.y, data.z), yaw: data.yaw, phase: data.phase, clock: 0, stride: 0, walkPhase: 0, label, texture });
  }
  function remove(id) {
    const a = players.get(id); if (!a) return;
    a.contact.geometry.dispose();a.contact.material.map.dispose();a.contact.material.dispose();
    a.pro.dispose(); scene.remove(a.root); a.line.geometry.dispose(); a.line.material.dispose(); a.label.material.dispose(); a.texture.dispose(); players.delete(id);
  }
  return {
    setRoster(roster, interpolated = false) {
      const ids = new Set();
      for (const data of roster) {
        ids.add(data.id);
        let a = players.get(data.id);
        if (a && a.admin !== Boolean(data.admin)) {remove(data.id);a=null;}
        if (!a) { a = makeRemote(data);a.admin=Boolean(data.admin); players.set(data.id, a); }
        a.dress(data.skins?.[2]);
        a.pro.select(!data.skins?.[2] && !data.admin);
        a.bladeSkin(data.skins?.[1]);
        a.dancing=data.admin===true && data.dance===true;
        a.towing=data.sled?.tow==='hand';
        a.snowmobileRider=data.snowmobileRider===true;
        a.riderQuaternion=data.riderQuaternion;
        a.riderGrips=data.riderGrips;
        a.root.visible=!(data.helicopter && data.helicopter.occupied!==false);
        a.interpolated = interpolated;
        a.action = data.action ?? null;
        a.target.set(data.x, data.y, data.z); a.yaw = data.yaw; a.phase = data.phase;
        a.pitch = data.pitch ?? 0;
        a.roll = data.roll ?? 0;
        a.drillAngle = data.drillAngle ?? 0;
        a.drillProgress = data.drillProgress ?? 0;
        a.onTransport = data.phase === 'vehicle' || data.phase === 'passenger';
        a.contact.visible=!a.onTransport;
      }
      for (const id of players.keys()) if (!ids.has(id)) remove(id);
    },
    update(dt,viewer=null) {
      for (const a of players.values()) {
        const distance = Math.hypot(a.root.position.x - a.target.x, a.root.position.z - a.target.z);
        const walking = !a.dancing && !a.onTransport && (a.phase === 'idle' || a.phase === 'holding' && !a.action?.seated);
        a.stride = THREE.MathUtils.damp(a.stride, walking ? Math.min(distance / Math.max(dt, .001) * .42, 1) : 0, 6, dt);
        a.root.position.lerp(a.target, a.interpolated || a.onTransport ? 1 : 1 - Math.exp(-8 * dt));
        a.root.rotation.y = a.interpolated ? a.yaw : approachAngle(a.root.rotation.y, a.yaw, 1 - Math.exp(-9 * dt));
        a.root.rotation.x = a.pitch;
        a.root.rotation.z = a.roll;
        if(a.snowmobileRider && a.riderQuaternion) a.root.quaternion.fromArray(a.riderQuaternion);
        // Advance the walk cycle by distance, keeping it still when the player stops.
        a.clock += dt * (2 + a.stride * 9);
        if (walking) a.walkPhase += Math.min(distance, 5 * dt) * 3.8;
        if(!a.root.visible)continue;
        // The distant LODs occupy few pixels. Update the expensive skeleton
        // less frequently without slowing network position/yaw interpolation.
        const gap=viewer?Math.hypot(a.root.position.x-viewer.x,a.root.position.z-viewer.z):0;
        const interval=gap>220?.20:gap>100?.10:gap>40?.05:0;
        a.animationDebt=(a.animationDebt||0)+dt;
        if(a.animationDebt+1e-6<interval)continue;
        const animDt=Math.min(.25,a.animationDebt);a.animationDebt=0;
        const fishing = ['seated', 'waiting', 'bite', 'reeling'].includes(a.phase);
        const holding = a.phase === 'holding';
        const clearing = a.phase === 'clearing';
        const seated = fishing || a.onTransport || holding && a.action?.seated;
        const clearingKick = clearing ? Math.sin(Math.PI * (a.action?.progress ?? 0)) : 0;
        const drilling = a.phase === 'drilling';
        const swing = Math.sin(a.walkPhase) * a.stride;
        a.torso.position.set(0, seated ? .54 : .89+.005*Math.sin(a.clock), seated ? -.09 : 0);
        a.torso.rotation.x = a.snowmobileRider ? .10 + Math.max(0,-a.pitch)*.18 : seated ? .13 : a.phase === 'drilling' || clearing ? .23 : .03;
        a.torso.updateMatrix();
        a.stool.visible = fishing || holding && a.action?.seated === true;
        const byHand=a.phase==='reeling' && Number.isFinite(a.action?.handPull);
        a.rod.visible = fishing && !byHand;
        a.auger.visible = drilling;
        if (drilling) {
          if (a.action?.target) {
            a.root.updateMatrixWorld(true);
            a.auger.position.set(a.action.target.x, a.action.target.y, a.action.target.z);
            a.root.worldToLocal(a.auger.position);
          } else a.auger.position.set(0, 0, .80);
          a.auger.position.y += .015 - .32 * a.drillProgress;
          a.rotor.rotation.y = THREE.MathUtils.damp(a.rotor.rotation.y, a.drillAngle, 18, animDt);
        } else a.rotor.rotation.y = 0;
        for (const leg of a.legs) {
          const step = leg.side * swing;
          leg.hip.set(leg.side * .145, a.torso.position.y, 0);
          if (a.snowmobileRider) {
            leg.hip.z=-.09;
            leg.knee.set(leg.side * .38, .30, .18);
            leg.ankle.set(leg.side * .43, -.04, .34);
          } else if (seated) {
            leg.knee.set(leg.side * .16, .39, .26);
            leg.ankle.set(leg.side * .15, .11, .44);
          } else {
            walkLeg(leg, clearing && leg.side > 0 ? clearingKick * 1.5 : step);
          }
          setLegLimb(leg.upper, leg.hip, leg.knee, .143, .138, delta);
          setLegLimb(leg.lower, leg.knee, leg.ankle, .111, .117, delta);
          leg.pad.position.copy(leg.knee); leg.pad.position.z += .09;
          leg.boot.position.copy(leg.ankle);
          leg.boot.rotation.x = seated ? 0 : -step * .145;
        }
        const rodTarget=a.rod.visible && a.action?.target;
        if(rodTarget){
          a.root.worldToLocal(delta.set(rodTarget.x,rodTarget.y,rodTarget.z));
          const fighting=a.phase==='reeling';
          a.nod=THREE.MathUtils.damp(a.nod??0,a.action.jigNod??0,24,animDt);
          const bend=fighting ? .43+(a.action.tension??0) : .11;
          a.tackle.overHole(delta,delta.x,delta.z,bend,a.nod,a.action.jigLift??0,0,0,fighting,0,0);
        }
        for (const arm of a.arms) {
          const side = arm.side;
          arm.shoulder.set(side * .291, .493, 0).applyMatrix4(a.torso.matrix);
          arm.elbow.set(side * .404, seated ? .89 : 1.15, drilling ? .32 : seated ? .20 : .035);
          if (a.snowmobileRider && a.riderGrips) {
            arm.hand.fromArray(a.riderGrips[side < 0 ? 0 : 1]);
            arm.elbow.set(side * .42, .78, .23);
          } else if(rodTarget && side>0){
            arm.hand.copy(a.rod.position);
            arm.hand.y-=.026;
          } else if (byHand) {
            const lift=.5-side*.5*Math.cos(a.action.handPull*Math.PI);
            arm.hand.set(side*.115,.77+.26*lift,.44-.15*lift);
          } else if (holding) {
            arm.hand.set(side * .136, a.torso.position.y + .24, .66);
          } else if (drilling) {
            setAugerGrip(arm.hand, side);
            arm.hand.applyAxisAngle(UP, a.rotor.rotation.y).add(a.auger.position);
          } else {
            arm.hand.set(side * .34, seated ? .80 : .86, seated ? .44 : .065);
            if (walking) {
              const armSwing = -side * swing * .27;
              swingWalkJoint(arm.elbow, arm.shoulder, armSwing);
              swingWalkJoint(arm.hand, arm.shoulder, armSwing);
            }
          }
          setLimb(arm.upper, arm.shoulder, arm.elbow, .116, .111, delta);
          setLimb(arm.lower, arm.elbow, arm.hand, .09, .088, delta);
          arm.mitten.position.copy(arm.hand);
          arm.mitten.quaternion.copy(arm.lower.quaternion);
        }
        if(a.dancing) animateAdminDance(a,a.clock);
        else a.head.rotation.z=0;
        const specimen = holding ? a.action?.fish : null;
        const fishKey = remoteFishModelKey(specimen);
        if (fishKey !== a.fishKey) {
          a.heldFish.clear();
          a.fishKey = fishKey;
          if (specimen) a.heldFish.add(createRemoteFishModel(specimen));
        }
        a.heldFish.visible = Boolean(specimen);
        if (specimen) {
          a.heldFish.position.copy(a.arms[0].hand).lerp(a.arms[1].hand, .5);
          a.heldFish.position.y += .10;
          a.heldFish.position.z += .10;
          a.heldFish.rotation.set(0, .08, -.09 + Math.sin(a.clock * 3.6) * .026);
        }
        a.line.visible = fishing && Boolean(a.action?.target) && a.phase !== 'seated';
        if (fishing) {
          const target=a.action?.target;
          if(!target){
            a.rod.position.copy(a.arms[1].hand);
            a.rod.position.y+=.03;
            a.rod.rotation.set(-.20,-.15,0);
            a.tackle.flex(.11,pull);
          }
          if (a.phase === 'reeling' && a.action?.reelHeld) a.tackle.turnHandle(animDt,6.8);
          if (a.line.visible) {
            a.root.updateMatrixWorld(true);
            (byHand?a.arms[0].mitten:a.tackle.tip).getWorldPosition(delta);
            a.root.worldToLocal(delta);
            const points = a.line.geometry.attributes.position;
            points.setXYZ(0, delta.x, delta.y, delta.z);
            delta.set(target.x, target.y + .006, target.z);
            a.root.worldToLocal(delta);
            points.setXYZ(1, delta.x, delta.y, delta.z);
            points.needsUpdate = true;
          }
        }
        a.pro.update();
      }
    },
    clear() { for (const id of players.keys()) remove(id); },
  };
}

// Keep the front of trouser legs fixed while the leg points downwards.
const legBasis = new THREE.Matrix4();
const legUp = new THREE.Vector3(), legFront = new THREE.Vector3(), legRight = new THREE.Vector3();
function setLegLimb(part, start, end, width, depth, delta) {
  setLimb(part, start, end, width, depth, delta);
  legUp.subVectors(end, start).normalize();
  legFront.set(0, 0, 1).addScaledVector(legUp, -legUp.z).normalize();
  if (legFront.lengthSq() < .001) legFront.set(1, 0, 0);
  legRight.crossVectors(legUp, legFront).normalize();
  legFront.crossVectors(legRight, legUp).normalize();
  part.quaternion.setFromRotationMatrix(legBasis.makeBasis(legRight, legUp, legFront));
}

function setAugerGrip(point, side) {
  return point.set(side < 0 ? -.10 : .24, side < 0 ? 1.50 : 1.19, 0);
}
