import * as THREE from 'three';

const HOLE_RADIUS = 0.128;
export const SNOW_BLOCK = 0.68;

function horizontalMesh(geometry, material, y) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

// Bake the damp patch and chip contact shadows once, in the opening's local plane.
function makeWetIce(chips) {
  const size=256, span=.76, pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4, u=(x+.5)/size-.5, v=(y+.5)/size-.5;
    const r=Math.hypot(u,v)*span;
    const grain=.5+.5*Math.sin(x*61+y*13)*Math.sin(y*29-x);
    const noise=.012*Math.sin(u*63+v*24)*Math.cos(v*78)+.013*grain;
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=r<.124?0:Math.max(0,1-Math.abs(r-.145)/(.06+noise))**2*(85+64*grain);
  }
  const m=new THREE.Matrix4(),scale=new THREE.Vector3();
  for(let k=0;k<chips.count;k++){
    chips.getMatrixAt(k,m);
    scale.setFromMatrixScale(m);
    const cx=size*(.5+m.elements[12]/span),cy=size*(.5-m.elements[14]/span);
    const radius=scale.x*size*1.45/span;
    for(let y=Math.max(0,Math.floor(cy-radius));y<Math.min(size,cy+radius);y++){
      for(let x=Math.max(0,Math.floor(cx-radius));x<Math.min(size,cx+radius);x++){
        const i=(y*size+x)*4+3;
        const falloff=Math.max(0,1-((x-cx)**2+(y-cy)**2)/(radius*radius));
        pixels[i]=Math.max(pixels[i],148*falloff**2);
      }
    }
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  const patch=horizontalMesh(new THREE.PlaneGeometry(span,span),new THREE.MeshBasicMaterial({
    color:0x163949,map,transparent:true,depthWrite:false,
  }),.004);
  patch.name='wetIce';
  return patch;
}

export function makeHoleTemplate() {
  const hole = new THREE.Group();
  const water = horizontalMesh(new THREE.CircleGeometry(HOLE_RADIUS, 64), new THREE.MeshStandardMaterial({
    color: 0x132c3b, roughness: 0.12, metalness: 0.18, emissive: 0x061623, emissiveIntensity: 0.58,
  }), 0.012);
  water.name = 'holeWater';
  water.receiveShadow = true;
  hole.add(water);
  const ring = horizontalMesh(new THREE.RingGeometry(HOLE_RADIUS * 0.94, HOLE_RADIUS * 1.25, 80, 4), new THREE.MeshStandardMaterial({
    vertexColors:true, roughness: 0.39, side: THREE.DoubleSide,
  }), 0.016);
  const vertices = ring.geometry.attributes.position;
  const edgeColors=[],tint=new THREE.Color(),snow=new THREE.Color(0xf2faff);
  for (let i = 0; i < vertices.count; i += 1) {
    const angle = Math.atan2(vertices.getY(i), vertices.getX(i));
    const radius = Math.hypot(vertices.getX(i), vertices.getY(i));
    const noise = radius > HOLE_RADIUS*1.15 ? 0.009 : 0.003;
    const adjusted = radius + noise * (Math.sin(angle * 7) + 0.35 * Math.cos(angle * 19));
    const outer=THREE.MathUtils.smoothstep(radius,.122,.158);
    vertices.setXYZ(i, Math.cos(angle)*adjusted, Math.sin(angle)*adjusted,
      -.013*outer+.002*Math.sin(29*angle+radius*164));
    tint.setHex(0x6993a4).lerp(snow,.68*outer+.09*Math.sin(33*angle+radius*284)+.1);
    edgeColors.push(tint.r,tint.g,tint.b);
  }
  ring.geometry.setAttribute('color',new THREE.Float32BufferAttribute(edgeColors,3));
  ring.geometry.computeVertexNormals();
  hole.add(ring);
  const rim = horizontalMesh(new THREE.TorusGeometry(HOLE_RADIUS * 1.12, 0.019, 10, 112), new THREE.MeshStandardMaterial({
    vertexColors:true, roughness: 0.64,
  }), 0.018);
  const ridge = rim.geometry.attributes.position;
  const frost=[];
  for (let i=0; i<ridge.count; i++) {
    const x = ridge.getX(i), y = ridge.getY(i), a = Math.atan2(y,x);
    const mound = 1 + .26*Math.sin(5*a) + .21*Math.sin(13*a) + .1*Math.cos(23*a);
    const scale = 1 + .035*Math.cos(7*a) + .023*Math.sin(17*a);
    const grain=Math.sin(47*a+ridge.getZ(i)*202)*Math.cos(37*a);
    const z=ridge.getZ(i)*mound*.76+.003*grain;
    ridge.setXYZ(i,x*scale,y*scale,z);
    const dry=THREE.MathUtils.smoothstep(z+.004*grain,-.006,.012);
    tint.setHex(0x739cad).lerp(snow,dry);
    frost.push(tint.r,tint.g,tint.b);
  }
  rim.geometry.setAttribute('color',new THREE.Float32BufferAttribute(frost,3));
  rim.geometry.computeVertexNormals();
  rim.receiveShadow = true;
  hole.add(rim);
  const chips = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.48, flatShading: true,
  }), 175);
  const transform = new THREE.Object3D();
  for (let i = 0; i < chips.count; i += 1) {
    const angle = i * 2.399963;
    const radius = 0.133 + 0.19 * (((i * 37) % 173) / 173) ** 2;
    const size = (.0025 + .017 * (((i * 7) % 19) / 19) ** 2) * (radius > .23 ? .53 : 1);
    transform.position.set(Math.cos(angle) * radius, size*.24 + (radius < .165 ? .025 : .004), Math.sin(angle) * radius);
    transform.rotation.set(.3*Math.sin(i),i*.41,.35*Math.cos(i));
    transform.scale.set(size * 1.55, size * 0.58, size);
    transform.updateMatrix();
    chips.setMatrixAt(i, transform.matrix);
    chips.setColorAt(i,tint.setHex(i%5===0?0x9bc5d4:i%3===0?0xc0dae6:0xf3faff));
  }
  chips.name = 'iceChips';
  chips.receiveShadow = true;
  hole.add(chips,makeWetIce(chips));
  return hole;
}

const driftGeometry = new THREE.CircleGeometry(HOLE_RADIUS * 1.63, 40);
const driftPositions = driftGeometry.attributes.position;
for (let i = 0; i < driftPositions.count; i += 1) {
  const x = driftPositions.getX(i);
  const z = driftPositions.getY(i);
  const edge = Math.hypot(x, z) / (HOLE_RADIUS * 1.63);
  driftPositions.setZ(i, (1 - edge) * 0.033 + Math.sin(x * 31) * Math.cos(z * 28) * 0.006);
}
driftGeometry.computeVertexNormals();

export function makeHoleDrift(x, z) {
  const coverage = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    color: 0xe3eef3, roughness: 0.91, alphaTest: 0.34, alphaToCoverage: true,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.holeSnow = coverage;
    shader.vertexShader = `varying vec2 snowPosition;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nsnowPosition = position.xy / 0.20864;',
    );
    shader.fragmentShader = `uniform float holeSnow;\nvarying vec2 snowPosition;\n${shader.fragmentShader}`.replace(
      '#include <alphatest_fragment>', `
        vec2 p = snowPosition;
        float ridges = sin(p.y * 17.0 + p.x * 10.0) * sin(p.x * 23.0 - p.y * 9.0);
        float grains = fract(sin(dot(floor(p * 217.0), vec2(15.79, 82.23))) * 35436.8373);
        // Wind pushes the drift in from one side. The outside edge softens into the old ice.
        float advance = holeSnow * 1.94 - (p.x * 0.93 + 0.85 + ridges * 0.105);
        float edge = 0.98 - length(p * vec2(0.96, 1.0)) + ridges * 0.065;
        float mask = min(advance, edge);
        diffuseColor.a *= smoothstep(-0.025, 0.075, mask + (grains - 0.5) * 0.032);
        diffuseColor.rgb *= 0.93 + grains * 0.075 + ridges * 0.035;
        #include <alphatest_fragment>
      `,
    );
  };
  const mesh = horizontalMesh(driftGeometry, material, 0.032);
  mesh.receiveShadow = true;
  mesh.visible = false;
  const angle = Math.sin(x * 35.7 + z * 17.2);
  mesh.rotateZ(angle * 0.82);
  return { mesh, coverage, exposure: 0.85 + angle * 0.16 };
}

export function setHoleSnow(hole, value) {
  hole.snow = THREE.MathUtils.clamp(value, 0, 1);
  hole.drift.mesh.visible = hole.snow > 0.018;
  hole.drift.coverage.value = hole.snow;
  hole.drift.mesh.position.y = 0.025 + hole.snow * 0.029;
}


// The surface opening stays fixed while the auger and the bottom descend together.
export function makeBore(template) {
  const root=template.clone();
  root.getObjectByName('wetIce').visible=false;
  const floor=root.getObjectByName('holeWater');
  floor.material=new THREE.MeshStandardMaterial({color:0x91abb6,roughness:.72});
  const chips=root.getObjectByName('iceChips');
  const limit=chips.count;
  const radius=HOLE_RADIUS*.94;
  const geometry=new THREE.CylinderGeometry(radius,radius,1,64,16,true);
  geometry.translate(0,-.5,0);
  const pos=geometry.attributes.position;
  const tint=new THREE.Color(), colors=[];
  for(let n=0;n<pos.count;n++) {
    const y=pos.getY(n), a=Math.atan2(pos.getZ(n),pos.getX(n));
    const grooves=.91+.08*Math.sin(42*y+2*a)+.035*Math.cos(11*a);
    tint.setHex(0xbde0e9).multiplyScalar((1+.86*y)*grooves);
    colors.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const wall=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.BackSide,roughness:.38,emissive:0x07121a,emissiveIntensity:.22
  }));
  wall.position.y=.016;
  root.add(wall);
  root.visible=false;
  return {root,radius,advance(progress) {
    const depth=.005+.315*progress;
    wall.scale.y=depth+.016;
    floor.position.y=-depth;
    floor.material.color.setHex(0xacc7d1).multiplyScalar(1-.87*progress);
    chips.count=Math.floor(limit*progress);
  }};
}
