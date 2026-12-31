import * as THREE from 'three';
import { detailedRodHandle, detailedRod, detailedReel, detailedLure, detailedSupply } from './80-tackle-detail.js?v=tackle2';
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

export function createRodHandle(item,reel) { return detailedRodHandle(item,reel); }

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
  const reel=new THREE.Group();
  reel.name='tip-spool';
  reel.position.set(-.12,.17,.05);
  reel.userData.radius=radius*.81;
  root.add(reel);
  bar(reel,[0,0,-.025],[0,0,.025],radius,trim);
  ring(reel,[0,0,.03],radius*.72,.008,0xaab5b9);
  const holes=item.price?5:3;
  for(let i=0;i<holes;i++){
    const angle=i*Math.PI*2/holes;
    oval(reel,0x263039,[Math.cos(angle)*radius*.48,Math.sin(angle)*radius*.48,.034],[.009,.009,.004]);
  }
  bar(reel,[0,0,.04],[0,radius*.65,.04],.007,0xb7bdbe);
  oval(reel,0x171e25,[0,radius*.65,.05],[.013,.018,.012]);
  // The guide stays attached to the stand when the spool unwinds.
  bar(root,[-.12+radius*.81,.17,.05],[0,.055,0],.00115,0x989d9e);
  bar(root,[0,.055,0],[0,-.035,0],.00115,0x989d9e);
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
  if (item.slot === 'rod') return detailedRod(item);
  if (item.slot === 'reel') return detailedReel(item);
  if (item.slot === 'lure') return detailedLure(item);
  if (item.slot === 'supply') return detailedSupply(item);
  const root = new THREE.Group();
  const dark = 0x2c3438, steel = 0xabb8b8;
  if (item.slot === 'chart') {
    box(root,0xe5ddd0,[0,0,0],[.11,.15,.003]);
    ring(root,[0,0,.003],.035,.0015,0x537c91);
    ring(root,[0,0,.004],.020,.0015,0x537c91);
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
  }

  return root;
}

// Thumbnail-only meshes share the primitive geometries and materials with the game.
export function disposeTacklePreview(root){const geometries=new Set();root.traverse(o=>{if(o.geometry&&![sphere,cylinder,cube].includes(o.geometry))geometries.add(o.geometry)});for(const g of geometries)g.dispose();}
