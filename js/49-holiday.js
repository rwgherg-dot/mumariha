import * as T from 'three';
import { catalog,categories } from './48-skins.js?v=gift1';
import { createSnowmobileModel } from './12-snowmobile.js?v=gift1';
import { previewDrill,createRemotePlayers } from './08-player.js?v=polish1';

const el=id=>document.getElementById(id);
const money=n=>n.toLocaleString('ru-RU')+' ₽';

// The preview reuses gameplay models. Render only on selection or drag.
function showroom() {
  const canvas=el('style-model');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,10/7,.05,30);
  const sun=new T.DirectionalLight(0xfff1de,2.1);
  sun.position.set(3,5,4);
  scene.add(sun,new T.HemisphereLight(0xf1f8ff,0xd3cdcc,2.2));
  let sled,person,people,drill,model,yaw=0,lastX;
  function paint() {
    if(!model) return;
    model.rotation.y=yaw;
    renderer.render(scene,camera);
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);lastX=e.clientX;};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId)) return;
    yaw+=(e.clientX-lastX)*.016;
    lastX=e.clientX;paint();
  };
  return ({slot,id})=>{
    if(model) model.visible=false;
    if(slot===0) {
      sled ||= createSnowmobileModel(scene);
      sled.setSkins([id,0,0]);
      model=sled.root;
      yaw=-1.05;
      camera.position.set(0,1.8,5.75); camera.lookAt(0,.71,0);
    } else if(slot===1) {
      drill ||= previewDrill(scene);
      drill.set(id);model=drill.root;
      model.rotation.z=-.66;
      model.position.set(-.48,.06,0);
      yaw=-.35;
      camera.position.set(0,.95,2.8);camera.lookAt(0,.72,0);
    } else {
      people ||= createRemotePlayers(scene);
      people.setRoster([{id:'preview',name:'',x:0,y:0,z:0,yaw:0,phase:'idle',skins:[0,0,id]}],true);
      people.update(.04);
      person ||= scene.getObjectByName('Fisherman');
      person.traverse(o=>{if(o.isSprite)o.visible=false;});
      model=person;
      yaw=-.34;
      camera.position.set(0,1.23,3.98);camera.lookAt(0,.98,0);
    }
    model.visible=true;paint();
    model.userData.ready?.then(paint);
  };
}

function receiver(scene,tree,world) {
  const root=new T.Group();
  const x=tree.position.x+4.4,z=tree.position.z-1.6;
  root.position.set(x,world.surfaceHeight(x,z),z);
  root.rotation.y=Math.PI*.81;
  scene.add(root);
  function block(c,x,y,z,w,h,d) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c}));
    mesh.position.set(x,y,z);
    mesh.castShadow=true;root.add(mesh);return mesh;
  }
  block(0x865232,0,.39,0,1.06,.78,.62);
  block(0xe4f0ff,0,.78,0,1.11,.065,.66);
  block(0xad2921,0,1.055,0,.97,.49,.33);
  block(0x21272a,0,1.06,.17,.895,.395,.037);
  block(0x141619,0,1.43,0,.51,.04,.05);
  for(const s of [-1,1]) {
    block(0x141619,s*.235,1.355,0,.04,.13,.05);
    const speaker=new T.Mesh(new T.CylinderGeometry(.156,.156,.036,20),new T.MeshStandardMaterial({color:0x111418}));
    speaker.rotation.x=Math.PI/2;speaker.position.set(s*.258,1.06,.2);root.add(speaker);
    for(let i=0;i<5;i++) block(0x41494b,s*.258,.956+i*.052,.22,.215,.012,.014);
  }
  block(0xb9c3cf,.382,1.593,0,.012,.68,.012).rotation.z=-.25;
  const dial=block(0x8befcc,0,1.14,.2,.17,.09,.015);
  const sign=document.createElement('canvas');sign.width=512;sign.height=128;
  const ctx=sign.getContext('2d');
  ctx.fillStyle='#13343c';ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#92a79a';ctx.lineWidth=2;ctx.strokeRect(8,8,496,112);
  ctx.fillStyle='#fff5db';ctx.font='bold 60px Bahnschrift, Arial, sans-serif';ctx.textAlign='center';
  ctx.fillText('РАДИО',288,85);
  ctx.fillStyle='#ffc05a';
  [24,42,66,34,50].forEach((h,i)=>ctx.fillRect(73+i*12,64-h/2,7,h));
  const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
  const label=new T.Mesh(new T.PlaneGeometry(1.03,.26),new T.MeshBasicMaterial({map,toneMapped:false}));
  label.position.set(0,.46,.32);root.add(label);
  return {root,light:on=>dial.material.emissive.setHex(on?0x47eab2:0x000000)};
}

// Radial sweeps attach ornaments to the real branches of the imported model.
// The loading placeholder can be replaced while the event is already underway.
function decorate(tree) {
  const balls=new T.InstancedMesh(new T.SphereGeometry(.125,12,8),new T.MeshStandardMaterial({
    metalness:.23,roughness:.24,emissive:0x572005,emissiveIntensity:1.55,
  }),25);
  balls.frustumCulled=false;balls.count=0;
  tree.add(balls);
  let attached;
  const ray=new T.Raycaster(),matrix=new T.Matrix4(),color=new T.Color();
  return count=>{
    balls.count=Math.min(count,25);
    if(!balls.count) return;
    const model=tree.getObjectByName('christmas-tree-model')||tree.children[0];
    if(attached===model) return;
    attached=model;
    tree.updateWorldMatrix(true,true);
    const box=new T.Box3().setFromObject(model);
    const center=box.getCenter(new T.Vector3()),height=box.max.y-box.min.y;
    for(let i=0;i<25;i++) {
      const f=.17+.68*i/24,a=i*2.4;
      const out=new T.Vector3(Math.cos(a),0,Math.sin(a));
      const origin=center.clone().addScaledVector(out,10);
      origin.y=box.min.y+height*f;
      ray.set(origin,out.clone().negate());
      const hit=ray.intersectObject(model,true)[0];
      const p=hit?hit.point.addScaledVector(out,.055):origin.addScaledVector(out,-10+(1-f)*height*.33);
      tree.worldToLocal(p);
      balls.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z));
      balls.setColorAt(i,color.setHex([0xff263c,0xffcb40,0x24b8ff,0xf6eded,0x37ec91][i%5]));
    }
    balls.instanceMatrix.needsUpdate=balls.instanceColor.needsUpdate=true;
  };
}

function fireworks(scene,tree,audio) {
  const geometry=new T.BufferGeometry(),positions=[],colors=[],starts=[],tails=[];
  for(let n=0;n<9;n++) {
    const c=new T.Color([0xffbf43,0x56deff,0xff4162,0x5fffaa,0xef94ff][n%5]);
    for(let i=0;i<104;i++) {
      const a=i*2.4,y=1-2*(i+.5)/104,r=Math.sqrt(1-y*y),speed=6+Math.random()*5;
      for(let j=0;j<5;j++) {
        positions.push(r*Math.cos(a)*speed,y*speed,r*Math.sin(a)*speed);
        colors.push(c.r,c.g,c.b);
        starts.push(n);
        tails.push(j);
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('tail',new T.Float32BufferAttribute(tails,1));
  geometry.setAttribute('wave',new T.Float32BufferAttribute(starts,1));
  const timer={value:0};
  const points=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{timer},
    vertexShader:`
      attribute float wave; attribute float tail; attribute vec3 tint; uniform float timer;
      varying vec3 vGlow;
      varying float strength;
      void main(){
        float t=timer-wave*1.12-tail*.035;
        if(t<0. || t>=2.8) {gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;}
        float age=clamp(t,0.,2.8);
        vec3 p=vec3(sin(wave*2.3)*13.,21.+7.*sin(wave*7.),cos(wave*1.3)*12.);
        p+=position*(1.-exp(-age*1.35));
        p.y-=1.85*age*age;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(236./max(1.,-mv.z),2.6,14.)*(1.-tail*.135);
        vGlow=tint*(1.55-tail*.24)+vec3(exp(-age*9.));
        strength=(1.-tail*.17)*(1.-smoothstep(.58,2.8,age));
      }`,
    fragmentShader:`
      varying vec3 vGlow;
      varying float strength;
      void main(){
        float alpha=1.-smoothstep(.22,.50,length(gl_PointCoord-.5));
        gl_FragColor=vec4(vGlow,alpha*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  points.position.copy(tree.position);points.visible=false;points.frustumCulled=false;scene.add(points);
  let last=-1;
  return elapsed=>{
    points.visible=elapsed>=0 && elapsed<12;
    if(!points.visible) {last=-1;return;}
    timer.value=elapsed;
    const n=Math.floor(elapsed/1.12);
    if(n!==last && n<9) audio.firework();
    last=n;
  };
}

export function createHoliday(scene,world,storage,account,audio,toast,exit,refreshMoney) {
  const tree=scene.getObjectByName('market-christmas-tree');
  const radio=receiver(scene,tree,world);
  const decorateTree=decorate(tree),show=fireworks(scene,tree,audio);
  const fishList=el('tree-fish'),submit=el('tree-submit'),action=el('style-action');
  let state,offset=0,online=false,busy=false,playing=false,tab='tree',item,preview;
  let previousSecond=-1,notice='',radioOn=true,lastRound=0;
  try {radioOn=localStorage.getItem('mumariha.radio')!=='off';} catch {}
  radio.light(radioOn);
  const parking=scene.getObjectByName('Расчищенная парковка');
  const bounds=new T.Box3().setFromObject(parking);
  // Include the player spawn and rental sleds just east of the cleared lot.
  bounds.expandByPoint(world.getSpawnPoint());
  const nearest=new T.Vector3();
  const now=()=>Date.now()+offset;
  const remaining=()=>state?.finished?Math.max(0,state.finished+state.duration-now()):0;
  const count=()=>!state || (state.finished && !remaining())?0:state.count;
  const screen=el('holiday-screen');
  const active=()=>!screen.hidden;
  const note=text=>{el('holiday-note').textContent=text;};
  const balance=()=>{el('holiday-money').textContent=money(storage.state.market.cash);refreshMoney();};
  const owns=skin=>!skin.id || storage.state.collection.owned.includes(skin.slot+':'+skin.id);
  function meter() {
    const score=count();
    el('tree-total').textContent=online && state?'Игрушки  ·  '+score+' / '+state.goal:'Ожидание общего сервера';
    el('tree-meter').value=score;
    el('tree-clock').textContent=remaining()?'Новый раунд через '+Math.ceil(remaining()/1000)+' с':'';
    submit.disabled=busy || !state || !online || !fishList.value || !account.hasAccount() || remaining()>0;
    submit.textContent=busy?'Отправляем…':'Отдать рыбу и повесить игрушку';
  }
  function fishOptions() {
    const old=fishList.value;
    fishList.replaceChildren();
    for(const fish of storage.state.market.unsold)
      fishList.add(new Option(fish.name+' · '+fish.massKg.toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг',fish.saleId));
    if(!fishList.length) fishList.add(new Option('Нет непроданной рыбы',''));
    else if([...fishList.options].some(o=>o.value===old)) fishList.value=old;
    meter();
  }
  function drawStyles() {
    const list=el('style-list');
    const selected=storage.state.collection.equipped[item.slot];
    const scroll=list.scrollTop;
    list.replaceChildren();
    for(const skin of catalog.filter(s=>s.slot===item.slot)) {
      const row=document.createElement('button'),small=document.createElement('small');
      row.type='button';
      row.setAttribute('aria-pressed',String(skin===item));
      row.textContent=skin.name;
      small.textContent=selected===skin.id?'Выбран':owns(skin)?'В коллекции':money(skin.price);
      row.append(small);
      row.onclick=()=>{item=skin;drawStyles();};
      list.append(row);
    }
    list.scrollTop=scroll;
    el('style-name').textContent=item.name;
    el('style-detail').textContent=item.detail;
    action.disabled=selected===item.id || (!owns(item) && storage.state.market.cash<item.price);
    action.textContent=selected===item.id?'Выбран':owns(item)?'Применить':action.disabled?'Не хватает '+money(item.price-storage.state.market.cash):'Купить за '+money(item.price);
    note(notice || 'Потяни модель, чтобы повернуть. Скины не меняют характеристики.');
    try {preview ||= showroom();preview(item);}
    catch(error) {console.warn('Skin preview',error);note('Предпросмотр недоступен.');}
    balance();
  }
  function choose(value) {
    tab=value;
    const event=tab==='tree';
    el('tree-body').hidden=!event;
    el('style-body').hidden=event;
    el('holiday-title').textContent=event?'Общая ёлка':'Зимняя коллекция';
    for(const btn of el('holiday-tabs').children) btn.setAttribute('aria-pressed',String(btn.dataset.tab===tab));
    balance();
    if(event) {
      fishOptions();
      note(notice || (!account.hasAccount()?'Войди в профиль, чтобы сдать рыбу.':!state?'Дождись подключения ёлки. Улов останется у тебя.':'Сданную рыбу нельзя продать.'));
    } else {
      item=catalog.find(s=>s.slot===Number(tab) && s.id===storage.state.collection.equipped[s.slot]);
      drawStyles();
    }
  }
  for(const btn of el('holiday-tabs').children) btn.onclick=()=>choose(btn.dataset.tab);
  el('holiday-exit').onclick=exit;
  action.onclick=()=>{
    if(!item || action.disabled || !storage.equipSkin(item.slot,item.id,item.price)) return;
    notice='Выбрано  ·  '+item.name;
    drawStyles();notice='';
  };
  function receive(packet) {
    if(!Number.isSafeInteger(packet?.round) || packet.goal!==25 || !Number.isInteger(packet.count) ||
       packet.count<0 || packet.count>25 || !Number.isFinite(packet.now) ||
       !Number.isFinite(packet.finished) || !Number.isFinite(packet.duration)) return;
    if(state && (packet.round<state.round || packet.round===state.round && packet.count<state.count)) return;
    const first=!state;
    state=packet;
    offset=packet.now-Date.now();
    if(remaining() && packet.count===packet.goal && lastRound!==state.round) {
      lastRound=state.round;
      const gift=storage.treeGift(state.round,catalog);
      if(gift) {
        notice='Подарок от ёлки  ·  '+(gift.id?categories[gift.slot]+' «'+gift.name+'»':gift.name);
        if(active() && tab==='tree' && !first) exit();
        toast(notice,11000);refreshMoney();
        if(active() && tab!=='tree') drawStyles();
      }
    }
    if(active() && tab==='tree') {
      meter();
      if(notice || first) note(notice || (account.hasAccount()?'Сданную рыбу нельзя продать.':'Для участия нужен профиль.'));
    }
  }
  submit.onclick=async()=>{
    if(submit.disabled || busy || !online || !state || remaining()) return;
    const fish=storage.state.market.unsold.find(f=>f.saleId===Number(fishList.value));
    if(!fish) {fishOptions();return;}
    busy=true;meter();fishList.disabled=true;notice='';
    try {
      const response=await account.donateFish(fish,state.round+(state.finished?1:0));
      receive(response);
      if(active() && tab==='tree') note(notice || fish.name+' · Игрушка добавлена');
    } catch(error) {
      if(active() && tab==='tree') note(error.message || 'Ошибка соединения. Обнови профиль.');
    } finally {busy=false;fishList.disabled=false;fishOptions();}
  };
  window.addEventListener('account-profile-updated',()=>{if(active())choose(tab);});
  return {
    tree,radio:radio.root,receive,
    connected(value){ online=value; if(!value)state=null; if(active())meter(); },
    open(atTree) {
      el('holiday-tabs').firstElementChild.hidden=!atTree;
      choose(atTree?'tree':'0');
      notice='';
    },
    label(kind) {
      return kind==='radio'?(radioOn?'Выключить радио':'Включить радио'):'Общая ёлка';
    },
    hint(kind) {
      return kind==='radio'?'Новогодняя музыка у ёлки':state?'Игрушки  ·  '+count()+' / 25   ·   Скины и подарки':'Скины и подарки';
    },
    toggleRadio(){
      radioOn=!radioOn;
      try {localStorage.setItem('mumariha.radio',radioOn?'on':'off');} catch {}
      radio.light(radioOn);
      toast(radioOn?'Радио 31.12  ·  Новогодние мелодии':'Радио выключено');
    },
    update(position,live) {
      if(radioOn || playing) {
        const d=position.distanceTo(radio.root.position);
        const outside=position.distanceTo(bounds.clampPoint(position,nearest));
        const level=radioOn && live ? (1-.43*T.MathUtils.smoothstep(d,4,36))*
          (1-T.MathUtils.smoothstep(outside,1,13)):0;
        audio.radio(level);playing=level>0;
      }
      const second=Math.floor(now()/1000);
      if(second!==previousSecond) {
        previousSecond=second;
        if(active() && tab==='tree') meter();
      }
      decorateTree(count());
      show(remaining()?(now()-state.finished)/1000:-1);
    }
  };
}
