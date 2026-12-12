import * as THREE from 'three';

const boxGeometry = new THREE.BoxGeometry(1,1,1);
const wheelGeometry = new THREE.CylinderGeometry(1,1,1,28).rotateZ(Math.PI / 2);
const ellipsoid = new THREE.SphereGeometry(1,18,12);
const materials = new Map();
const dark = 0x272d30, metal = 0x8f979a, glass = 0x536970, snow = 0xd8e2e6;

function material(color, roughness = .83) {
  const key = color + ':' + roughness;
  if (!materials.has(key)) materials.set(key,new THREE.MeshStandardMaterial({ color, roughness }));
  return materials.get(key);
}

function part(root, geometry, color, x,y,z,w,h,d) {
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

const box = (root,color,...coords) => part(root, boxGeometry, color, ...coords);

function panel(root, color, points, roughness = .83) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material(color,roughness).clone());
  mesh.material.side = THREE.DoubleSide;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
}

function body(root, color, slices, axles = []) {
  const wheelRadius = .46;
  const stations = slices.map(([z]) => z);
  for (const axle of axles) {
    for(let i=0;i<=12;i++) stations.push(axle+wheelRadius*Math.cos(i*Math.PI/12));
  }
  // Each cross-section follows the lower valance, side, shoulder and roof.
  const rows = stations.sort((a,b)=>a-b).map(z => {
    const next = slices.findIndex(([end],i) => i > 0 && end >= z);
    const a = slices[next-1], b = slices[next];
    const t = (z-a[0])/(b[0]-a[0]);
    const [,w,floor,top,round] = a.map((value,i) => THREE.MathUtils.lerp(value,b[i],t));
    const gap = Math.min(...axles.map(axle => Math.abs(axle-z)));
    const arch = gap < wheelRadius ? .37 + Math.sqrt(wheelRadius**2-gap**2) : 0;
    const bottom = Math.max(floor,arch-.055);
    const sill = Math.max(floor+.095,arch);
    return [
      [-w*.85,bottom,z], [w*.85,bottom,z], [w,sill,z],
      [w,top-round,z], [w-round,top,z], [-w+round,top,z],
      [-w,top-round,z], [-w,sill,z],
    ];
  });
  const points = rows.flat(2), faces = [];
  for (let j = 0; j < rows.length-1; j++) {
    for (let i = 0; i < 8; i++) {
      const a = j*8+i, b = j*8+(i+1)%8;
      faces.push(a,b,b+8,a,b+8,a+8);
    }
  }
  const end = (rows.length-1)*8;
  for (let i=1; i<7; i++) faces.push(0,i+1,i,end,end+i,end+i+1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setIndex(faces);
  const shaped = geo.toNonIndexed();
  shaped.computeVertexNormals();
  geo.dispose();
  part(root,shaped,color,0,0,0,1,1,1);
}

function addWheels(root, axles, x, radius, rearDual = false) {
  for (const side of [-1,1]) {
    for (const z of axles) {
      // The tyre, hub and bolts share one suspension offset.
      const wheel = new THREE.Group();
      wheel.name = 'wheel';
      wheel.position.set(side*x, 0, z);
      root.add(wheel);
      part(wheel,wheelGeometry,dark,0,radius,0,.25,radius,radius);
      if (rearDual && z === axles[0]) part(wheel,wheelGeometry,dark,-side*.23,radius,0,.22,radius,radius);
      part(wheel,wheelGeometry,metal,side*.132,radius,0,.027,radius*.60,radius*.60);
      part(wheel,wheelGeometry,0x555f61,side*.150,radius,0,.021,radius*.30,radius*.30);
      for (let i=0; i<6; i++) {
        const angle = i*Math.PI/3;
        part(wheel,wheelGeometry,dark,side*.15,radius+Math.sin(angle)*radius*.45,
          Math.cos(angle)*radius*.45,.012,.021,.021);
      }
    }
  }
}

export function createMarketVan(supplies) {
  const root = new THREE.Group();
  const paint = supplies ? 0x536343 : 0xc4cbce;
  if (supplies) {
    body(root,paint,[[-2.14,.85,.58,1.94,.15],[-1.98,.99,.52,2.08,.17],
      [1.47,.99,.55,2.10,.18],[1.85,.95,.57,1.99,.21],[2.10,.83,.60,1.81,.18]],[-1.24,1.19]);
    panel(root,glass,[[-.67,1.45,2.112],[.67,1.45,2.112],[.68,1.81,2.112],[-.68,1.81,2.112]],.3);
    box(root,paint,0,1.63,2.12,.039,.37,.018);
    for (const x of [-.59,.59]) part(root,wheelGeometry,0xd9d9bc,x,1.11,2.12,.047,.122,.122).rotation.y = Math.PI/2;
    for (let i=0;i<4;i++) box(root,dark,0,.93+i*.056,2.117,.54,.024,.018);
    for (const side of [-1,1]) {
      for (const z of [-1.21,-.36,.68,1.47]) box(root,glass,side*.983,1.59,z,.028,.34,z===1.47?.52:.69);
      box(root,paint,side*.997,1.55,1.50,.025,.47,.025);
      for(const z of [-.72,.15,1.01]) box(root,dark,side*.998,1.08,z,.014,.93,.023);
    }
    addWheels(root,[-1.24,1.19],.90,.375);
    box(root,snow,-.12,2.103,-.36,1.42,.030,2.68);
    box(root,dark,0,.62,2.145,1.72,.13,.10);
    box(root,dark,0,.62,-2.14,1.72,.13,.13);
    for (const side of [-1,1]) box(root,0xa14c39,.66*side,.91,-2.155,.11,.24,.028);
    box(root,dark,0,1.20,-2.146,.022,1.14,.015);
  } else {
    box(root,dark,0,.57,-.20,1.44,.20,4.65);
    body(root,paint,[[.37,.99,.57,2.18,.14],[1.12,1.02,.56,2.23,.15],
      [1.61,.97,.55,1.93,.12],[1.91,.92,.55,1.36,.09],[2.66,.83,.60,1.15,.07],[2.80,.77,.60,1.07,.07]],[1.70]);
    panel(root,glass,[[-.76,1.46,1.878],[.76,1.46,1.878],[.77,1.949,1.616],[-.77,1.949,1.616]],.28);
    panel(root,glass,[[-.77,1.949,1.616],[.77,1.949,1.616],[.75,2.107,1.343],[-.75,2.107,1.343]],.28);
    for (const side of [-1,1]) {
      const bladeZ = 1.847;
      box(root,dark,side*.38,1.523,bladeZ,.44,.025,.011).rotation.z = side*.08;
    }
    for (const side of [-1,1]) {
      panel(root,glass,[[side*1.019,1.43,.69],[side*.969,1.43,1.73],
        [side*.984,1.95,1.50],[side*1.017,2.00,.71]],.34);
      box(root,dark,side*1.008,1.21,.67,.025,.041,.189);
      box(root,0xaab8b9,side*.56,.970,2.805,.34,.173,.045);
      box(root,0xb68b51,side*.73,.954,2.805,.070,.125,.048);
    }
    box(root,dark,0,.92,2.806,.72,.21,.029);
    for (let i=0;i<4;i++) box(root,metal,0,.85+i*.044,2.827,.66,.012,.026);
    box(root,dark,0,.635,2.816,1.68,.166,.093);
    box(root,0xb6bfc2,0,.89,-1.21,2.14,.62,3.12);
    body(root,0x61717a,[[-2.80,1.043,1.105,2.49,.16],[-2.60,1.062,1.10,2.59,.18],
      [.16,1.062,1.10,2.59,.18],[.38,1.026,1.105,2.50,.16]]);
    box(root,0x4d5f69,0,1.76,-2.797,1.76,1.19,.026);
    for (const side of [-1,1]) {
      for (const z of [-2.64,-1.99,-1.31,-.62,.14]) box(root,0x72808a,side*1.068,1.703,z,.019,1.18,.023);
      box(root,0xa75340,side*.80,.78,-2.797,.24,.12,.035);
    }
    box(root,snow,-.063,2.59,-1.32,1.62,.035,2.36);
    addWheels(root,[-1.59,1.70],.90,.40,true);
  }
  const front = supplies ? 2.201 : 2.868;
  box(root,0xd1d4c8,0,.63,front,.43,.10,.013);
  for (const side of [-1,1]) {
    const mirrorZ = supplies ? 1.64 : 1.37;
    box(root,dark,side*1.04,1.43,mirrorZ,.20,.04,.06);
    box(root,dark,side*1.16,1.50,mirrorZ,.11,.24,.11);
    box(root,metal,side*1.16,1.5,mirrorZ-.06,.083,.185,.017);
  }
  return root;
}

export function createTrader(supplies) {
  const root = new THREE.Group();
  const coat = supplies ? 0x6b5640 : 0x3c5263;
  const trousers = supplies ? 0x373b33 : 0x404a52;
  const skin = 0xbe927b;
  for (const side of [-1,1]) {
    part(root,ellipsoid,trousers,side*.117,.465,0,.111,.394,.108);
    part(root,ellipsoid,dark,side*.115,.144,.025,.098,.156,.123);
    part(root,ellipsoid,dark,side*.115,.073,.081,.102,.075,.164);
    part(root,ellipsoid,coat,side*.225,1.138,.034,.095,.275,.106).rotation.z = side*.17;
    part(root,ellipsoid,dark,side*.263,.917,.096,.058,.085,.063);
    part(root,ellipsoid,0x4e4b43,side*.105,1.625,0,.049,.098,.085);
    part(root,ellipsoid,dark,side*.038,1.579,.124,.009,.008,.006);
  }
  part(root,ellipsoid,coat,0,1.096,0,.247,.358,.168);
  part(root,ellipsoid,0x555247,0,1.411,.016,.142,.060,.130);
  part(root,ellipsoid,skin,0,1.557,.026,.105,.127,.110);
  part(root,ellipsoid,0x544d43,0,1.643,.02,.125,.105,.12);
  part(root,ellipsoid,skin,0,1.551,.131,.026,.030,.028);
  part(root,ellipsoid,0x695b50,0,1.504,.106,.063,.036,.034);
  box(root,0x3e4549,0,1.14,.167,.014,.47,.010);
  for(const side of [-1,1]) box(root,0x9c9789,side*.115,1.026,.154,.104,.023,.022).rotation.z = side*.12;
  return root;
}
