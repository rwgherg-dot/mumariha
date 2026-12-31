import * as THREE from 'three';
import { FISH_STOCK, ITEMS } from './20-tackle.js?v=sonar1';

const accent=item=>item.angle===40?'#ffac58':'#5ee3d6';
const metres=value=>value.toFixed(1).replace('.',',');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const labels=['Низкая','Средняя','Высокая'];
const historySeconds=20;

// The case in the shop and on the ice has the same face and controls.
export function sonarThumbnail(item){
  const face=document.createElement('canvas');
  face.width=224;face.height=196;
  face.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
  const c=face.getContext('2d');
  function rect(x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  rect(38,3,148,190,20,'#16262e');
  rect(44,8,136,180,16,accent(item));
  rect(49,12,126,172,13,'#203541');
  c.font='bold 14px sans-serif';c.fillStyle='#f2fbff';c.fillText('ПЛЁС   '+item.angle,63,33);
  rect(58,42,108,102,5,'#041728');
  for(let i=0;i<4;i++)rect(60,63+i*18,104,1,0,'#1c4153');
  c.fillStyle=accent(item);c.font='bold 25px sans-serif';c.fillText('4,2',67,71);
  for(let x=0;x<104;x++){
    const y=119+Math.sin(x*.05)*5;
    rect(60+x,y,1,141-y,0,'#a85e39');
    rect(60+x,y,1,3,0,'#ffc177');
  }
  c.strokeStyle='#ffdc78';c.lineWidth=4;c.beginPath();c.arc(117,103,13,3.54,5.88);c.stroke();
  for(let i=0;i<3;i++)rect(64+i*35,154,25,17,7,i===2?accent(item):'#708693');
  return face;
}

export function sonarModel(item){
  const root=new THREE.Group();
  function piece(x,y,z,w,h,d,color){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.65}));
    mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  piece(0,.009,0,.175,.018,.115,0x1b2b36);
  for(const side of [-1,1]) {
    piece(.079*side,.06,0,.011,.1,.047,0x354855);
    piece(.084*side,.103,0,.012,.024,.026,item.trim);
  }
  const caseBody=piece(0,.10,0,.138,.18,.052,0x162630);
  caseBody.rotation.x=-.26;
  const tex=new THREE.CanvasTexture(sonarThumbnail(item));tex.colorSpace=THREE.SRGBColorSpace;
  tex.repeat.set(.64,.95);tex.offset.set(.18,.025);
  const front=new THREE.Mesh(new THREE.PlaneGeometry(.136,.178),new THREE.MeshBasicMaterial({map:tex}));
  front.position.z=.0265;caseBody.add(front);
  root.userData.display=front;
  return root;
}

function installation(item){
  const group=new THREE.Group(),unit=sonarModel(item);
  unit.position.set(-.31,.025,0);
  group.add(unit);
  const cord=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.25,.13,-.02),new THREE.Vector3(-.195,.078,-.074),
    new THREE.Vector3(-.105,.023,-.053),new THREE.Vector3(-.05,.006,-.025),
    new THREE.Vector3(-.046,-.16,-.023)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cord,24,.003,6,false),new THREE.MeshStandardMaterial({color:0x152432})));
  for(const [y,r,h,color] of [[.013,.028,.028,item.trim],[-.17,.024,.052,0x172b32]]){
    const puck=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,18),new THREE.MeshStandardMaterial({color}));
    puck.position.set(-.046,y,-.023);group.add(puck);
  }
  group.userData.display=unit.userData.display;
  return group;
}

// History is time on the horizontal axis. The small profile below it is distance.
function paint(canvas,samples,profile,zoom,gain) {
  const c=canvas.getContext('2d'),last=samples.at(-1);
  if(!last)return;
  const {bottom}=last;
  const min=zoom?Math.max(0,bottom-2):0, max=bottom+Math.max(.22,(bottom-min)*.09);
  const w=256,y=d=>8+143*(d-min)/(max-min);
  c.setTransform(2,0,0,2,0,0);
  const bg=c.createLinearGradient(0,0,0,159);
  bg.addColorStop(0,'#0e3548');bg.addColorStop(1,'#03111e');
  c.fillStyle=bg;c.fillRect(0,0,300,194);
  c.fillStyle='#071a24';c.fillRect(w,0,44,160);
  c.font='bold 12px monospace';c.textAlign='right';
  for(let i=0;i<=4;i++){
    const depth=min+(bottom-min)*i/4;
    c.fillStyle='#b4deed';c.fillText(metres(depth),295,y(depth)+4);
    c.fillStyle='#9bdaf025';c.fillRect(0,y(depth),w,1);
  }
  for(let i=1;i<4;i++){c.fillStyle='#aadcf217';c.fillRect(i*w/4,0,1,154);}
  c.save();c.beginPath();c.rect(0,0,w,155);c.clip();
  const floor=y(bottom);
  c.fillStyle='#83432c';c.fillRect(0,floor,w,159-floor);
  c.fillStyle='#ff995c';c.fillRect(0,floor,w,3);
  c.fillStyle='#ffdfa1';c.fillRect(0,floor,w,1);
  for(const s of samples){
    const x=w-2-(last.at-s.at)*w/historySeconds;
    const width=w/historySeconds/s.hz+1;
    if(s.school){
      const school=s.school;
      const mass=FISH_STOCK[school.id].limits[1];
      for(let i=0;i<6;i++){
        const phase=s.time*(.64+i*.08)+school.seed+i*2.7;
        const strength=school.density*(.56+.44*Math.cos(phase));
        if(strength<[.44,.24,.08][gain])continue;
        const d=school.depth-.095*Math.cos(phase)-.14*i+.22;
        const size=1+Math.min(4,Math.sqrt(mass)*2.7)*(.6+strength);
        c.fillStyle=strength>.62?'#ffe386':'#ffa84d';
        c.globalAlpha=.55+.45*strength;
        c.fillRect(x,y(Math.min(bottom-.055,Math.max(.1,d)))-size,width,size);
      }
      c.globalAlpha=1;
    }
    for(const mark of s.nearby){
      if(mark.mass<[.5,.12,0][gain])continue;
      c.fillStyle=mark.mass>.44?'#ffe9a8':'#f1ae51';
      const size=clamp(3*Math.sqrt(mark.mass),1.2,6);
      c.fillRect(x,y(mark.depth)-size,width,size*1.35);
    }
    if(s.approach!=null && gain>0){
      c.fillStyle='#e3bc67';c.fillRect(x,y(s.approach)-3,width,2);
    }
    if(s.lure!=null){
      c.fillStyle='#57f5fc';c.fillRect(x,y(s.lure)-1.4,width,2.4);
    }
    if(s.fishDepth!=null){
      const radius=clamp(Math.sqrt(s.mass)*3,1.8,7);
      c.fillStyle='#fff0a1';c.fillRect(x,y(s.fishDepth)-radius,width,radius*1.6);
    }
  }
  c.restore();
  c.fillStyle='#7edce9';c.fillRect(w-1,0,1,153);
  c.textAlign='left';c.fillStyle='#91b6c4';c.font='11px sans-serif';
  c.fillText('ДНО',8,181);
  const span=Math.max(.15,...profile.map(v=>Math.abs(v-bottom)));
  c.fillStyle='#e68b55';c.beginPath();c.moveTo(44,191);
  profile.forEach((v,i)=>c.lineTo(44+168*i/(profile.length-1),177+10*(v-bottom)/span));
  c.lineTo(212,191);c.fill();
  c.fillStyle='#ffecb9';c.fillRect(127,163,2,28);
  c.fillStyle='#c2dae8';c.textAlign='right';c.fillText('Ø '+metres(last.diameter)+' м',293,181);
}

import {recordSounding} from './104-notebook.js';
export function createSonar(scene,world,storage,fishing,audio,toast,player){
  const panel=document.createElement('section');
  panel.className='ice-sonar';panel.hidden=true;
  panel.innerHTML=`
    <button class="sonar-power" type="button" title="Установить датчик или убрать его (O)"><span>Эхолот</span><b>O</b></button>
    <div class="sonar-body">
      <header><strong></strong><span></span></header>
      <canvas width="600" height="388" aria-label="Глубина и история сигналов за 20 секунд"></canvas>
      <div class="sonar-readout"><span></span><b></b></div>
      <nav aria-label="Настройки эхолота">
        <button type="button" data-option="gain" title="Чувствительность (I)"></button>
        <button type="button" data-option="zoom" title="Придонный масштаб (K)"></button>
        <button type="button" data-option="sound" title="Звук (0)"></button>
      </nav>
    </div>`;
  document.getElementById('hud').append(panel);
  const find=q=>panel.querySelector(q);
  const canvas=find('canvas'),power=find('.sonar-power');
  const units=new Map(),history=[],profile=[];
  const powerText=find('.sonar-power span'),powerKey=find('.sonar-power b');
  const readout=find('.sonar-readout span'),echoText=find('.sonar-readout b');
  const depthText=find('header strong'),batteryText=find('header span');
  function label(el,value){if(el.textContent!==value)el.textContent=value;}
  let hole=null,unit=null,item=null,seconds=0,nextScan=0,lastEcho=-10,lastPing=-10;
  let mirror=true;
  let gain=1,zoom=false,sound=true,charge=1,savedAt=0;
  const batteryKey=()=> 'mumariha.sonar.'+item.id;
  function saveBattery(){
    if(!item)return;
    try{localStorage.setItem(batteryKey(),JSON.stringify({charge,at:Date.now(),gain,zoom,sound}));}catch{}
    savedAt=seconds;
  }
  function select(next){
    if(item===next)return;
    reset();item=next;
    if(!item)return;
    charge=1;gain=1;zoom=false;sound=true;
    try{
      const data=JSON.parse(localStorage.getItem(batteryKey()));
      if(Number.isFinite(data?.charge)&&Number.isFinite(data.at)){
        charge=clamp(data.charge+Math.max(0,Date.now()-data.at)/300000,0,1);
        gain=[0,1,2].includes(data.gain)?data.gain:1;
        zoom=Boolean(data.zoom);sound=data.sound!==false;
      }
    }catch{}
    panel.style.setProperty('--beam',accent(item));
  }
  function reset(){
    saveBattery();
    if(hole?.instrument==='sonar')delete hole.instrument;
    unit?.removeFromParent();unit=null;hole=null;history.length=0;
    panel.hidden=true;panel.classList.remove('deployed');
  }
  function target(state){
    if(!['idle','seated','waiting','bite','reeling'].includes(state.phase)||state.snowBlocked)return null;
    const h=state.activeHole??state.nearHole;
    return h&&!h.tipUp&&!h.remoteTipUp ? h : null;
  }
  function controls(){
    find('[data-option=gain]').setAttribute('aria-label','Чувствительность · '+labels[gain]);
    find('[data-option=gain]').textContent='Чувств. '+(gain+1);
    find('[data-option=zoom]').textContent=zoom?'Дно 2 м':'Вся глуб.';
    find('[data-option=sound]').textContent=sound?'Звук вкл':'Звук выкл';
    find('[data-option=sound]').setAttribute('aria-pressed',String(sound));
    find('[data-option=zoom]').setAttribute('aria-pressed',String(zoom));
  }
  function adjust(key){
    if(!hole)return;
    if(key==='gain'){gain=(gain+1)%3;toast('Чувствительность · '+labels[gain]);}
    if(key==='zoom')zoom=!zoom;
    if(key==='sound')sound=!sound;
    controls();saveBattery();nextScan=seconds;
  }
  const equipped=()=>ITEMS[storage.state.market.equipped.sonar];
  function liveScreen(s){
    paint(canvas,history,profile,zoom,gain);
    if(mirror)unit.userData.display.material.map.needsUpdate=true;
    const depth=s.fishDepth??s.lure;
    if(zoom && depth!=null && depth<s.bottom-2){
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#061521';ctx.fillRect(4,4,126,17);
      ctx.fillStyle='#96faff';ctx.textAlign='left';ctx.font='bold 11px sans-serif';
      ctx.fillText('↑ Выше экрана',10,16);
      if(mirror)unit.userData.display.material.map.needsUpdate=true;
    }
  }
  function toggle(position){
    select(equipped());
    if(!item)return toast('Эхолоты продаются в рыболовном магазине');
    if(hole){reset();return;}
    const h=target(fishing.frameState);
    if(!h)return toast('Подойди к открытой лунке без жерлицы');
    if(h.instrument)return toast('Сначала убери камеру из лунки');
    if(charge<.01)return toast('Эхолот заряжается. Подожди несколько секунд');
    hole=h;hole.instrument='sonar';
    if(!units.has(item.id)){
      const model=installation(item);
      const screen=model.userData.display;
      const live=new THREE.CanvasTexture(canvas);live.colorSpace=THREE.SRGBColorSpace;
      live.generateMipmaps=false;live.minFilter=THREE.LinearFilter;
      screen.material.map.dispose();screen.material.map=live;
      units.set(item.id,model);
    }
    unit=units.get(item.id);
    unit.userData.display.visible=mirror;
    unit.position.copy(h.position);
    unit.rotation.y=Math.atan2(position.x-h.position.x,position.z-h.position.z);
    scene.add(unit);
    const depth=world.depthAt(h.position.x,h.position.z);
    const radius=depth*Math.tan(item.angle*Math.PI/360);
    profile.length=0;
    for(let i=-12;i<=12;i++){
      const side=i*radius/12;
      profile.push(world.depthAt(h.position.x+side*Math.cos(unit.rotation.y),h.position.z-side*Math.sin(unit.rotation.y)));
    }
    panel.classList.add('deployed');panel.hidden=false;
    nextScan=seconds;lastEcho=-10;lastPing=-10;controls();
    if(!document.getElementById('hud').classList.contains('is-touch'))toast('I · Чувствительность     K · Масштаб     0 · Звук     O · Убрать',3700);
  }
  function update(dt,state,busy){
    select(equipped());
    if(!item)return;
    seconds+=dt;
    const current=busy?null:target(state);
    const nearby=current?.instrument==='camera'?null:current;
    if(hole && nearby!==hole)reset();
    if(panel.hidden!==!nearby)panel.hidden=!nearby;
    if(!hole){
      charge=Math.min(1,charge+dt/300);
      if(nearby){
        label(powerText,'Эхолот · '+Math.floor(charge*100)+'%');
        label(powerKey,'O');
      }
      return;
    }
    charge=Math.max(0,charge-dt/(60*item.minutes));
    if(!charge){reset();toast('Эхолот разряжен. Датчик убран, идёт зарядка');return;}
    if(seconds-savedAt>15)saveBattery();
    if(seconds<nextScan)return;
    nextScan=seconds+1/item.hz-.002;
    const s=fishing.sonarReading(hole,item.angle);
    if(hole.loggedDepth!==s.bottom){recordSounding(hole.position,s.bottom);hole.loggedDepth=s.bottom;}
    s.at=seconds;s.hz=item.hz;s.diameter=2*s.bottom*Math.tan(item.angle*Math.PI/360);
    history.push(s);
    while(history[0].at<seconds-historySeconds)history.shift();
    liveScreen(s);
    const school=s.school && s.school.density>[.44,.24,.08][gain];
    const nearbyFish=s.nearby.find(mark=>mark.mass>=[.5,.12,0][gain]);
    const echo=nearbyFish || school || s.fishDepth!=null || (gain>0&&s.approach!=null);
    if(echo){
      if(sound && seconds-lastEcho>2 && seconds-lastPing>5){audio.sonarPing();lastPing=seconds;}
      lastEcho=seconds;
    }
    label(powerText,'ПЛЁС '+item.angle+'°');
    label(powerKey,'Убрать ×');
    label(depthText,metres(s.bottom)+' м');
    label(batteryText,'Заряд '+Math.ceil(charge*100)+'%');
    label(readout,s.lure==null?'Приманка —':'Прим. '+metres(s.lure)+' м');
    const depth=s.fishDepth??(gain>0?s.approach:null)??nearbyFish?.depth??(school?s.school.depth:null);
    label(echoText,depth==null?'Нет эха':'Эхо '+metres(depth)+' м');
  }
  power.onclick=()=>{power.blur();audio.unlock();toggle(player.position);};
  for(const button of panel.querySelectorAll('[data-option]')){
    button.onclick=()=>{button.blur();adjust(button.dataset.option);};
  }
  window.addEventListener('pagehide',saveBattery);
  return {toggle,update,adjust,reset,setMirror(enabled){
    mirror=Boolean(enabled);
    if(unit)unit.userData.display.visible=mirror;
  }};
}
