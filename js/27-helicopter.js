import * as THREE from 'three';

function buildHelicopter(scene) {
  const root = new THREE.Group();
  root.name = 'Admin rescue helicopter';
  const body = new THREE.Group();
  root.add(body);
  const hull = new THREE.MeshStandardMaterial({ color: 0x536e59, roughness: .48, metalness: .32 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe7be55, roughness: .55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x19232b, roughness: .55, metalness: .6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x335369, roughness: .14, metalness: .45, transparent: true, opacity: .46, depthWrite: false });
  function mesh(geo, mat, x, y, z) {
    const part = new THREE.Mesh(geo, mat);
    part.position.set(x,y,z);
    part.castShadow = mat !== glass;
    part.receiveShadow = true;
    body.add(part);
    return part;
  }
  function box(mat,x,y,z,w,h,d) { return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z); }
  function tube(a,b,r,mat) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),v=end.clone().sub(start);
    const part=mesh(new THREE.CylinderGeometry(r,r,v.length(),8),mat,...start.lerp(end,.5).toArray());
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
    return part;
  }
  const cabin=mesh(new THREE.SphereGeometry(1,24,16),hull,0,1.35,0);
  cabin.scale.set(1.05,.92,1.85);
  const windscreen=mesh(new THREE.SphereGeometry(1,20,12),glass,0,1.54,.99);
  windscreen.scale.set(.94,.73,1.02);
  box(trim,0,.98,.15,2.1,.16,2.6);
  for(const side of [-1,1]) {
    const window=box(glass,side*1.015,1.66,-.48,.018,.65,.85);
    box(dark,side*1.035,1.22,-.38,.025,.025,.30);
    tube([side*.66,.85,-.8],[side*.92,.28,-.85],.055,dark);
    tube([side*.66,.85,.85],[side*.92,.28,.90],.055,dark);
    tube([side*.92,.25,-1.8],[side*.92,.25,1.95],.07,dark);
    tube([side*.92,.25,1.95],[side*.92,.47,2.22],.07,dark);
    box(trim,side*1.04,1.05,-.8,.03,.20,.30);
  }
  const tail=mesh(new THREE.CylinderGeometry(.13,.43,4.5,12),hull,0,1.7,-3.35);
  tail.rotation.x=-Math.PI/2+.065;
  box(trim,0,1.88,-4.45,2.15,.09,.55);
  const fin=box(hull,0,2.25,-5.43,.10,1.65,.85);
  fin.rotation.x=-.25;
  tube([0,2,0],[0,2.8,0],.085,dark);
  const rotor=new THREE.Group();
  rotor.position.set(0,2.8,0);
  body.add(rotor);
  for(const turn of [0,Math.PI/2]) {
    const blade=new THREE.Mesh(new THREE.BoxGeometry(8.7,.035,.23),dark);
    blade.rotation.y=turn;
    rotor.add(blade);
    for(const side of [-1,1]) {
      const tip=new THREE.Mesh(new THREE.BoxGeometry(.4,.04,.235),trim);
      tip.position.x=side*4.12;
      blade.add(tip);
    }
  }
  const tailRotor=new THREE.Group();
  tailRotor.position.set(.16,2.35,-5.5);
  body.add(tailRotor);
  for(const turn of [0,Math.PI/2]) {
    const blade=new THREE.Mesh(new THREE.BoxGeometry(.035,1.30,.10),dark);
    blade.rotation.x=turn;
    tailRotor.add(blade);
  }
  for(const side of [-1,1]) {
    const nav=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),
      new THREE.MeshBasicMaterial({color:side<0?0xff3930:0x42db64}));
    nav.position.set(side*1.05,1.65,-.95);
    body.add(nav);
  }
  scene.add(root);
  return {root,body,step(dt,speed=0,running=true) {
    rotor.rotation.y+=running?dt*31:0;
    tailRotor.rotation.x+=running?dt*47:0;
    body.rotation.x=THREE.MathUtils.damp(body.rotation.x,-Math.min(.16,Math.abs(speed)*.004),5,dt);
  },dispose() {
    root.removeFromParent();
    const geometries=new Set(),materials=new Set();
    root.traverse(p=>{if(p.geometry)geometries.add(p.geometry);if(p.material)materials.add(p.material);});
    for(const g of geometries)g.dispose();
    for(const m of materials)m.dispose();
  }};
}

export function createAdminHelicopter(scene,world,player,toast) {
  const pad=new THREE.Vector3((544-590.64)*(3/1.38),0,(225-223.2)*(3/1.40));
  pad.y=world.surfaceHeight(pad.x,pad.z);
  const marker=new THREE.Mesh(new THREE.RingGeometry(1.45,1.65,40),
    new THREE.MeshBasicMaterial({color:0xe9c572,transparent:true,opacity:.75,side:THREE.DoubleSide}));
  marker.rotation.x=-Math.PI/2;
  marker.position.copy(pad);marker.position.y+=.04;marker.visible=false;scene.add(marker);
  let allowed=false,active=false,speed=0,yaw=0,rise=0;
  let local=null;
  const anchor=new THREE.Vector3(),remotes=new Map();
  const panel=document.createElement('div');
  panel.style.cssText='position:absolute;left:12px;top:76px;z-index:5;display:none;gap:6px;pointer-events:auto';
  const button=(label)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className='hud-button';b.style.cssText='min-height:44px;padding:8px;touch-action:none';panel.append(b);return b;};
  const board=button('Вертолёт · H'),up=button('↑ Взлёт'),down=button('↓ Снижение');
  document.getElementById('hud').append(panel);
  function hide(remove=false) {active=false;speed=rise=0;if(local&&remove)local.root.visible=false;}
  function toggle(canBoard=true) {
    if(!allowed)return;
    if(active) {
      const p=local.root.position;
      if(p.y-world.surfaceHeight(p.x,p.z)>.65 || Math.abs(speed)>2) {toast('Сначала приземлись и остановись');return;}
      let exit=null;
      for(let i=0;i<8;i++) {
        const angle=i*Math.PI/4,x=p.x+Math.cos(angle)*2.5,z=p.z+Math.sin(angle)*2.5;
        if(world.canWalk(x,z)){exit=new THREE.Vector3(x,world.surfaceHeight(x,z),z);break;}
      }
      if(!exit){toast('Здесь нет свободного места для выхода');return;}
      hide();player.position.copy(exit);toast('Ты вышел из вертолёта');return;
    }
    if(!canBoard){toast('Сначала закончи рыбалку или выйди из транспорта');return;}
    const boardingPoint=local?.root.visible ? local.root.position : pad;
    if(Math.hypot(player.position.x-boardingPoint.x,player.position.z-boardingPoint.z)>4) {toast('Подойди к вертолётной площадке справа от выезда к озеру');return;}
    local ||= buildHelicopter(scene);
    if(!local.root.visible || !local.root.userData.spawned) {local.root.position.copy(pad);local.root.rotation.y=yaw=0;}
    local.root.userData.spawned=true;local.root.visible=active=true;speed=0;
    player.face(yaw,.08);
    toast('Вертолёт: WASD — полёт, пробел — вверх, Shift — вниз, H — выход после посадки');
  }
  board.addEventListener('click',()=>toggle(canBoardNow));
  let canBoardNow=false;
  for(const [b,direction] of [[up,1],[down,-1]]) {
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);rise=direction;});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>{rise=0;});
  }
  panel.hidden=true;
  return {
    get active(){return active;},
    canBoardHere(){const p=local?.root.visible?local.root.position:pad;return allowed&&Math.hypot(player.position.x-p.x,player.position.z-p.z)<=4;},
    get location(){return local?.root.visible ? local.root.position : pad;},
    toggle,
    setVertical(value){rise=value;},
    setAllowed(value){allowed=value===true;if(!allowed)hide(true);},
    reset(){hide(true);},
    roster(players) {
      const visible=new Set();
      for(const p of players) {
        const state=p.helicopter;
        if(!state)continue;
        visible.add(p.id);
        let remote=remotes.get(p.id);
        if(!remote){remote={model:buildHelicopter(scene),target:new THREE.Vector3(),yaw:state.yaw};remotes.set(p.id,remote);remote.model.root.position.set(state.x,state.y,state.z);}
        remote.target.set(state.x,state.y,state.z);remote.yaw=state.yaw;remote.occupied=state.occupied!==false;
      }
      for(const [id,r] of remotes)if(!visible.has(id)){r.model.dispose();remotes.delete(id);}
    },
    update(dt,playing,canBoard) {
      canBoardNow=canBoard;
      const hidden=!allowed||!playing;
      if(panel.hidden!==hidden)panel.hidden=hidden;
      panel.style.display=allowed&&playing?'flex':'none';
      marker.visible=allowed&&!active;
      if(up.hidden===active)up.hidden=!active;
      if(down.hidden===active)down.hidden=!active;
      const label=active?'Выйти · H':'Вертолёт · H';
      if(board.textContent!==label)board.textContent=label;
      for(const r of remotes.values()) {
        r.model.root.position.lerp(r.target,1-Math.exp(-12*dt));
        const turn=Math.atan2(Math.sin(r.yaw-r.model.root.rotation.y),Math.cos(r.yaw-r.model.root.rotation.y));
        r.model.root.rotation.y+=turn*(1-Math.exp(-12*dt));r.model.step(dt,0,r.occupied);
      }
      if(!active){if(local?.root.visible)local.step(dt,0,false);return null;}
      const p=local.root.position,input=player.travelInput(false);
      if(playing) {
        yaw-=input.steer*dt*.85;
        speed=THREE.MathUtils.damp(speed,input.throttle*38,1.6,dt);
        const nx=p.x+Math.sin(yaw)*speed*dt,nz=p.z+Math.cos(yaw)*speed*dt;
        const ground=world.surfaceHeight(nx,nz);
        if(Math.abs(nx)<4800&&Math.abs(nz)<4800&&(p.y>ground+3||world.canWalk(nx,nz))) {p.x=nx;p.z=nz;}
        const floor=world.surfaceHeight(p.x,p.z);
        p.y=THREE.MathUtils.clamp(p.y+(rise-(input.brake?1:0))*7*dt,floor,130);
      } else {rise=0;speed=THREE.MathUtils.damp(speed,0,5,dt);}
      local.root.rotation.y=yaw;local.step(dt,speed);
      anchor.set(0,.10,.55);local.root.localToWorld(anchor);
      return {anchor,eyeHeight:1.45,driverCamera:{yaw,speed}};
    },
    snapshot(){if(!local?.root.visible)return null;const p=local.root.position;return {x:p.x,y:p.y,z:p.z,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),occupied:active};},
  };
}

