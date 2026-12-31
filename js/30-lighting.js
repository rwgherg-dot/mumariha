import {haze} from './106-winter.js';
import * as THREE from 'three';

const cord = new THREE.MeshStandardMaterial({color:0x242521});
const lamp = new THREE.MeshBasicMaterial({color:0xffe6aa, toneMapped:false});
let glow;
function glowMap() {
  if (glow) return glow;
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const ctx=c.getContext('2d'), g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#ffffffff');
  g.addColorStop(.24,'#ffecac88');
  g.addColorStop(1,'#ffab4400');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,64,64);
  glow=new THREE.CanvasTexture(c);
  return glow;
}

export function stringLights(span, sag, count, preview=false) {
  const group=new THREE.Group();
  const curve=new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-span/2,0,0), new THREE.Vector3(0,-2*sag,0), new THREE.Vector3(span/2,0,0));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.009,5,false),cord));
  const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(.039,10,7),lamp,count);
  const sockets=new THREE.InstancedMesh(new THREE.CylinderGeometry(.016,.022,.054,7),cord,count);
  const positions=[], m=new THREE.Matrix4();
  for(let i=0;i<count;i++) {
    const {x,y}=curve.getPoint((i+.5)/count);
    sockets.setMatrixAt(i,m.makeTranslation(x,y-.025,0));
    bulbs.setMatrixAt(i,m.makeScale(1,1.3,1).setPosition(x,y-.09,0));
    bulbs.setColorAt(i,new THREE.Color(i%3===0 ? 0xffbb60 : 0xfff9ea));
    positions.push(x,y-.09,0);
  }
  group.add(bulbs,sockets);
  if(!preview) {
    const halos=new THREE.BufferGeometry();
    halos.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    group.add(new THREE.Points(halos,new THREE.PointsMaterial({
      map:glowMap(),size:.48,color:0xffaf54,opacity:.66,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
    })));
  }
  return group;
}

export function marketLights(van,supplies) {
  const length=supplies ? 3.42 : 2.92;
  const lights=stringLights(length,.19,13);
  lights.position.set(supplies ? 1.035 : 1.11,supplies ? 2.03 : 2.5,supplies ? -.1 : -1.2);
  lights.rotation.y=Math.PI/2;
  van.add(lights);
  const lantern=new THREE.PointLight(0xffac55,14,7,2);
  lantern.position.set(1.81,lights.position.y-.28,.12);
  van.add(lantern);
}


const metal = new THREE.MeshStandardMaterial({color:0x43494b,metalness:.48,roughness:.36});
const yellow = new THREE.MeshStandardMaterial({color:0xdf9126});
const lens = new THREE.MeshBasicMaterial({color:0xfff3cf,toneMapped:false});
const cube = new THREE.BoxGeometry();
const tube = new THREE.CylinderGeometry(1,1,1,16);
export function portableModel(id) {
  const root=new THREE.Group();
  function part(geometry,material,x,y,z,w,h,d,angle=0) {
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.rotation.x=angle;
    root.add(mesh);
    return mesh;
  }
  if(id==='camp-lantern') {
    part(tube,metal,0,.045,0,.116,.09,.116);
    part(tube,lamp,0,.19,0,.082,.22,.082);
    part(tube,yellow,0,.308,0,.115,.045,.115);
    for(const side of [-1,1]) {
      part(tube,cord,side*.098,.195,0,.008,.23,.008);
      part(tube,metal,side*.075,.376,0,.009,.11,.009);
    }
    part(cube,cord,0,.43,0,.17,.025,.025);
  } else if(id==='camp-flood') {
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3;
      const foot=part(tube,metal,Math.sin(a)*.16,.19,Math.cos(a)*.16,.017,.50,.017);
      foot.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(-Math.sin(a)*.32,.38,-Math.cos(a)*.32).normalize());
    }
    part(tube,metal,0,.79,0,.025,1.05,.025);
    part(tube,yellow,0,.85,0,.034,.09,.034);
    part(cube,yellow,0,1.39,0,.45,.28,.10,.46);
    part(cube,lens,0,1.36,.052,.39,.22,.013,.46);
    part(cube,cord,0,1.57,-.055,.23,.05,.05);
  } else {
    part(tube,cord,0,.075,0,.049,.26,.049,Math.PI/2);
    part(tube,yellow,0,.075,.113,.075,.093,.075,Math.PI/2);
    part(tube,lens,0,.075,.162,.062,.007,.062,Math.PI/2);
    for(let i=0;i<5;i++) part(tube,metal,0,.075,-.09+i*.027,.054,.009,.054,Math.PI/2);
  }
  return root;
}

export function createCampLights(scene,world,storage) {
  const lamps=new Map();
  const dir=new THREE.Vector3(), right=new THREE.Vector3();
  const selected=()=>storage.state.market.equipped.light;
  function getLamp(id) {
    if(lamps.has(id)) return lamps.get(id);
    const model=portableModel(id);
    const warm=id==='camp-lantern', flood=id==='camp-flood';
    const light=warm ? new THREE.PointLight(0xffaf55,5,5,2)
      : new THREE.SpotLight(flood?0xffefcf:0xe4f1ff,flood?38:54,flood?14:32,flood ? .85:.30,.68,2);
    scene.add(model,light);
    if(light.target) scene.add(light.target);
    model.visible=light.visible=false;
    const bulb=model.children.find(part=>part.material===lamp || part.material===lens);
    const entry={beam:warm?null:haze(light),model,light,bulb,lit:bulb.material,warm,flood,placed:false,on:false};
    lamps.set(id,entry);
    return entry;
  }
  function reset() {
    for(const e of lamps.values()) e.on=e.placed=e.light.visible=e.model.visible=false;
  }
  function use(player,camera,state,place) {
    const id=selected();
    if(!id || !storage.state.market.owned.includes(id)) return 'Выбери фонарь в разделе «Свет» в магазине снастей';
    const e=getLamp(id), p=player.position;
    if(!place) {
      e.on=!e.on;
      return e.on ? 'Свет включён' : 'Свет выключен';
    }
    if(e.placed) {
      e.placed=false;
      return 'Фонарь снова с собой';
    }
    const hole=state.nearHole?.position;
    camera.getWorldDirection(dir);
    if(hole) dir.subVectors(hole,p);
    dir.y=0;
    if(dir.lengthSq()<.001) dir.set(0,0,1);
    dir.normalize();
    const origin=hole || p;
    for(const angle of [1.32,-1.32,0]) {
      const yaw=Math.atan2(dir.x,dir.z)+angle;
      const x=origin.x+Math.sin(yaw)*(hole?1.12:1.04);
      const z=origin.z+Math.cos(yaw)*(hole?1.12:1.04);
      if(!world.canFit(x,z,.35,.35,yaw) || !world.canWalkPath(p.x,p.z,x,z)) continue;
      const y=world.surfaceHeight(x,z);
      e.model.position.set(x,y,z);
      e.model.rotation.y=hole ? yaw+Math.PI : Math.atan2(dir.x,dir.z);
      e.light.position.set(x,y+(e.warm ? .39:e.flood?1.34:.12),z);
      if(e.light.target) {
        const reach=e.flood?2.45:5;
        e.light.target.position.set(hole ? hole.x : x+dir.x*reach,y,hole ? hole.z : z+dir.z*reach);
      }
      e.on=e.placed=true;
      return 'Свет установлен · U — забрать';
    }
    return 'Найди свободное место';
  }
  function update(player,camera,riding,snow=0) {
    for(const [id,e] of lamps) {
      if(!storage.state.market.owned.includes(id)) e.placed=e.on=false;
      const carry=!e.placed && id===selected() && !riding;
      e.model.visible=e.placed;
      e.bulb.material=e.on ? e.lit : metal;
      e.light.visible=e.on && (carry || e.placed);
      if(e.light.visible&&e.placed)e.beam?.(snow);
      if(!carry || !e.on) continue;
      camera.getWorldDirection(dir);
      right.set(-dir.z,0,dir.x).normalize();
      e.light.position.copy(player.position).addScaledVector(right,.31);
      e.light.position.y+=e.warm ? .82:1.24;
      if(e.light.target) e.light.target.position.copy(e.light.position).addScaledVector(dir,6);
      e.beam?.(snow);
    }
  }
  return {use,update,reset};
}
