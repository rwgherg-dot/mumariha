import * as THREE from 'three';

// The auger throws dense fragments tangentially and entrains a slower powder cloud.
export function createIceSpray(scene, remote = false) {
  const root = new THREE.Group();
  scene.add(root);
  const capacity = remote ? 52 : 124;
  const chips = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshStandardMaterial({ color:0xd9efff, roughness:.39, flatShading:true }), capacity);
  chips.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chips.receiveShadow = true;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,.92)');
  gradient.addColorStop(.4,'rgba(255,255,255,.42)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,64,64);
  const map = new THREE.CanvasTexture(canvas);
  const powder = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshLambertMaterial({color:0xf0f7ff,map,transparent:true,opacity:.48,
      depthWrite:false,side:THREE.DoubleSide}), capacity);
  powder.material.forceSinglePass = true;
  root.add(chips,powder);
  chips.frustumCulled = powder.frustumCulled = false;
  powder.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const particles = Array.from({length:capacity}, () => ({age:2,life:0}));
  const transform = new THREE.Object3D();
  let cursor = 0, pending = 0, angle = 0;
  function reset() {
    pending = cursor = 0;
    for (const p of particles) p.life = 0;
    root.visible = false;
  }
  reset();
  function update(dt, target, kick = 0, breakthrough = false) {
    if (!target && !root.visible) return;
    if (target) {
      if (root.position.distanceToSquared(target) > .25) reset();
      root.position.copy(target);
    }
    const force = THREE.MathUtils.clamp(kick,0,1);
    angle += dt * (3 + 15 * force);
    if (force > .06) pending += dt * (remote ? 82 : 196) * force;
    if (breakthrough) pending += remote ? 12 : 32;
    const count = Math.min(capacity, Math.floor(pending));
    pending %= 1;
    for (let i=0; i<count; i++) {
      const p = particles[cursor];
      cursor = (cursor+1)%capacity;
      p.mist = cursor%3 === 0;
      const a = angle + (cursor%2)*Math.PI + (Math.random()-.5)*2.5;
      const speed = (.28 + Math.random()*1.3) * (.4 + force*.75);
      p.x = Math.cos(a)*.12;
      p.z = Math.sin(a)*.12;
      p.vx = Math.cos(a+.68)*speed;
      p.vz = Math.sin(a+.68)*speed;
      p.vy = (.55 + Math.random()*2.2)*(.48 + force*.6);
      p.age = -dt*Math.random();
      p.life = p.mist ? .45+Math.random()*.32 : (p.vy + Math.sqrt(p.vy*p.vy+1.57))/9.81;
      p.size = p.mist ? .12+Math.random()*.16 : .006+Math.random()**2*.023;
      p.spin = Math.random()*6.28;
    }
    chips.count = powder.count = 0;
    for (const p of particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const t = p.age, f = t/p.life;
      if (p.mist) {
        const d = t*(1-.5*f);
        transform.position.set(p.x+p.vx*d+.14*t,.06+d*.36,p.z+p.vz*d);
        transform.rotation.set(-.6,p.spin,0);
        transform.scale.setScalar(p.size*(1+3*f)*(1-f*f));
        transform.updateMatrix();
        powder.setMatrixAt(powder.count++, transform.matrix);
      } else {
        transform.position.set(p.x+p.vx*t,.08+p.vy*t-4.905*t*t,p.z+p.vz*t);
        transform.rotation.set(p.spin+t*12,t*17,p.spin-t*9);
        transform.scale.set(p.size,p.size*.55,p.size*1.35);
        transform.updateMatrix();
        chips.setMatrixAt(chips.count++,transform.matrix);
      }
    }
    root.visible = chips.count + powder.count > 0;
    if (root.visible) chips.instanceMatrix.needsUpdate = powder.instanceMatrix.needsUpdate = true;
  }
  return { update, reset, get active() { return root.visible; }, dispose() {
    root.removeFromParent();
    for (const mesh of [chips,powder]) {
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    map.dispose();
  } };
}
