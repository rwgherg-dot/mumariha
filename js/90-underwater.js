import * as T from 'three';
import { createRemoteFishModel, animateTail } from './06-fishing.js?v=underice1';
import { detailedLure } from './80-tackle-detail.js?v=tackle2';
import { mobile } from './66-mobile.js';
import { createRiverbed } from './91-riverbed.js?v=1';

const {clamp,damp,smoothstep}=T.MathUtils;
const metres=n=>n.toFixed(1).replace('.',',')+' м';
const levels=['За приманкой','У дна','Вполводы','Подо льдом'];
const zooms=[1,1.6,2.4];
function naturalBait(bait){
  const root=new T.Group();
  const metal=new T.MeshStandardMaterial({color:0x9ca9ad,metalness:.35,roughness:.36});
  const red=new T.MeshStandardMaterial({color:bait.id==='bloodworm'?0x9b221b:0xae6550,roughness:.45});
  function tube(points,r,mat){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    root.add(new T.Mesh(new T.TubeGeometry(curve,16,r,6,false),mat));
  }
  tube([[0,.011,0],[0,-.005,0],[.005,-.009,0],[.01,-.007,0],[.009,-.002,0]],.00075,metal);
  if(['worm','bloodworm'].includes(bait.id)){
    for(let i=0;i<3;i++){
      const side=i-1;
      tube([[.009,-.003,0],[side*.004,-.009,i*.002],[.01+side*.008,-.017,.003],
        [.007+side*.013,-.024-i*.002,.002]],.00155,red);
    }
  }else if(bait.id==='minnow'){
    const fry=createRemoteFishModel({id:'roach',scale:.27});
    root.add(fry);
  }else{
    const bead=new T.Mesh(new T.SphereGeometry(.006,10,7),new T.MeshStandardMaterial({
      color:bait.id==='corn'?0xffc346:bait.id==='fish-cut'||bait.id==='shrimp'?0xf09079:0xe5d6b1}));
    bead.position.set(.007,-.005,0);bead.scale.y=1.36;root.add(bead);
  }
  const shot=new T.Mesh(new T.SphereGeometry(.004,8,6),metal);
  shot.position.y=.075;root.add(shot);
  return root;
}

function createView(world){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(49,1,.018,23);
  const water=new T.Color(0x23515d);
  scene.background=water;scene.fog=new T.FogExp2(water,.27);
  const sky=new T.HemisphereLight(0xc5f7ff,0x617167,1);
  const sun=new T.DirectionalLight(0xddfffc,1.1);
  sun.position.set(-3,6,2);
  const light=new T.SpotLight(0xfff1cc,0,9,.51,.76,1.55);
  scene.add(sky,sun,light,light.target);
  const bed=createRiverbed(scene,world,water);
  const cameraGoal=new T.Vector3(),focus=new T.Vector3(),baitPoint=new T.Vector3();
  const filament=new T.BufferGeometry();
  const linePoints=new T.BufferAttribute(new Float32Array(9*3),3);
  filament.setAttribute('position',linePoints);
  const line=new T.Line(filament,new T.LineBasicMaterial({color:0xcaeeea,transparent:true,opacity:.61}));
  line.frustumCulled=false;scene.add(line);
  const shoal=[],cache=new Map();
  let shoalId=null,bait=null,actor=null,lastTime=0,station=null,depart=0,settled=false;
  function actorFor(fish){
    const model=createRemoteFishModel(fish);
    const group=new T.Group();
    group.add(model);scene.add(group);
    return {group,fish,tail:model.getObjectByName('tail')};
  }
  function showSchool(reading,t){
    const school=reading.school;
    if(school?.id!==shoalId){
      for(const member of shoal)scene.remove(member.group);
      shoal.length=0;shoalId=school?.id;
    }
    if(!school)return;
    const direction=school.seed%2===0?1:-1;
    const count=Math.ceil(school.density*(mobile?4:7));
    while(shoal.length<count){
      shoal.push(actorFor({id:school.id,scale:.48+.13*((school.seed+shoal.length)%4)}));
    }
    for(let i=0;i<shoal.length;i++){
      const {group,tail}=shoal[i];
      group.visible=i<count;
      if(!group.visible)continue;
      const a=t*.66+i*2.7+school.seed;
      const x=((t*.31+i*1.77+school.seed%8)%8-4)*direction;
      const y=clamp(-school.depth+.095*Math.cos(a)+.14*i-.22,-reading.bottom+.115,-.15);
      group.position.set(x,y,-.55-.29*(i%4)+.12*Math.sin(a));
      group.rotation.set(.05*Math.cos(a),direction===1?-.22*Math.cos(a):Math.PI+.22*Math.cos(a),.044*Math.sin(a));
      animateTail(tail,.38*Math.sin(t*7.8+i*2));
    }
  }
  function showBait(s,hole,t){
    line.visible=s.lineDepth!=null && !!s.bait;
    if(bait)bait.visible=false;
    if(!line.visible){baitPoint.set(0,-s.bottom+.16,0);return;}
    const item=s.bait;
    if(!cache.has(item.id)){
      const model=item.slot==='lure'?detailedLure(item):naturalBait(item);
      // The same scaled tackle geometry as the equipment preview, in metres.
      model.scale.multiplyScalar(item.shape==='balance'||item.shape==='spoon'?1.2:1.55);
      // Tackle parts share materials. Drop only the oldest lure's private geometry.
      if(item.slot==='lure'){
        model.userData.cameraLure=true;
        if(cache.size>=14)for(const [id,old] of cache){
          if(!old.userData.cameraLure)continue;
          old.removeFromParent();old.traverse(o=>o.geometry?.dispose());cache.delete(id);break;
        }
      }
      scene.add(model);cache.set(item.id,model);
    }
    bait=cache.get(item.id);bait.visible=true;
    const balance=item.shape==='balance',spoon=item.shape==='spoon';
    const drift=(balance ? .18 : spoon ? .055 : .009)*s.lift;
    const dip=s.tapping ? .01 : s.taking ? (s.style===0 ? -.04 : .023) : 0;
    baitPoint.set(drift*Math.sin(t*5),-Math.min(s.bottom-.018,s.lineDepth+dip),drift*Math.cos(t*4.25));
    if(s.run)baitPoint.subVectors(s.run,hole.position);
    bait.position.copy(baitPoint);
    bait.rotation.set(.13*Math.sin(t*4),balance?Math.PI*.5+.35*Math.sin(5*t):.45*Math.sin(t*2.1),
      (s.lift+.085)*.5*Math.sin(t*5.7));
    for(let i=0;i<9;i++){
      const u=i/8;
      linePoints.setXYZ(i,baitPoint.x*u+.006*Math.sin(u*Math.PI+t)*Math.sin(u*Math.PI),baitPoint.y*u,baitPoint.z*u);
    }
    linePoints.needsUpdate=true;
  }
  function showVisitor(s,t,dt){
    if(s.fish && actor?.fish!==s.fish){
      if(actor)scene.remove(actor.group);
      actor=actorFor(s.fish);depart=0;
      actor.side=s.fish.temperament?.aggression>.5?1:-1;
      actor.contact=0;
    }
    if(!actor)return;
    const {group,tail,fish,side}=actor;
    if(!s.fish){
      depart+=dt;
      group.position.x-=side*dt*(1.12+depart);
      group.position.z-=dt*.65;
      group.rotation.y+=side*dt*2.2;
      if(depart>1.8){scene.remove(group);actor=null;return;}
    }else{
      const k=smoothstep(s.progress,.57,.97),p=fish.temperament;
      const length=fish.lengthCm*.01;
      actor.contact=damp(actor.contact,s.tapping||s.taking||s.run?1:0,s.tapping?38:14,dt);
      const gap=(1-k)*(1.27+.43*p.caution)+(1-actor.contact)*(.045+.04*p.caution+.024*Math.sin(t*3));
      const height=clamp(length*.17,.045,.23);
      group.position.set(baitPoint.x+side*(gap+.48*length),
        clamp(baitPoint.y+(1-k)*.15*Math.sin(t*1.8),-s.bottom+height,-height),
        baitPoint.z-(1-k)*.78+.07*(1-actor.contact)*Math.sin(t*2.75));
      group.rotation.y=(side===1?Math.PI:0)+side*((1-k)*.45+.06*Math.sin(t*4));
      group.rotation.z=clamp((baitPoint.y-group.position.y)/Math.max(.09,length*.51),-.55,.55);
    }
    const fast=depart>0||Boolean(s.run);
    animateTail(tail,(fast ? .59 : .32)*Math.sin(t*(fast?13:7.6)));
  }
  const dark=new T.Color(0x06161f),clear=new T.Color(0x397985);
  function open(hole){
    if(station!==hole){bed.build(hole.position);station=hole;}
    if(actor){scene.remove(actor.group);actor=null;}
    settled=false;
  }
  function draw(renderer,aspect,hole,other,s,weather,settings){
    const t=s.sessionTime,dt=clamp(t-lastTime,0,.1);
    lastTime=t;
    showSchool(s,s.time);
    showBait(s,hole,t);
    showVisitor(s,t,dt);
    const anchor=other?.position??hole.position;
    const viewBottom=other?world.depthAt(anchor.x,anchor.z):s.bottom;
    const auto=clamp((s.lineDepth??s.bottom-.12)-.145,.16,s.bottom-.20);
    const depth=clamp([auto,viewBottom-.23,viewBottom*.48,.30][settings.level],.12,viewBottom-.14);
    const aimDepth=settings.level===0?-(s.lineDepth??s.bottom-.12):-depth;
    const distance=other?anchor.distanceTo(hole.position):.84;
    cameraGoal.set(other?anchor.x-hole.position.x:.065,-depth,other?anchor.z-hole.position.z:distance);
    const followRun=s.run&&settings.level===0;
    const aim=followRun?baitPoint:null;
    const blend=settled?1-Math.exp(-dt*9):1;
    eye.position.lerp(cameraGoal,blend);
    focus.x=damp(focus.x,aim?.x??0,12,settled?dt:1);
    focus.z=damp(focus.z,aim?.z??0,12,settled?dt:1);
    focus.y+=(aimDepth-focus.y)*blend;
    settled=true;
    eye.aspect=aspect;
    const base=aspect<1?57:43;
    eye.fov=2*Math.atan(Math.tan(base*Math.PI/360)/(zooms[settings.zoom]*(other?distance/1.76:1)))*180/Math.PI;
    eye.updateProjectionMatrix();eye.lookAt(focus);
    eye.rotateY(settings.yaw);eye.rotateX(settings.pitch);
    const day=clamp(weather.light*(1-.42*weather.cloud)*Math.exp(.042*eye.position.y),0,1);
    const lamp=settings.light?1:0;
    const murk=.212+.043*weather.storm+.025*Math.sin(hole.position.z*.12)+.045*(1-day);
    water.copy(dark).lerp(clear,.055+day*.92);
    scene.fog.color.copy(water);
    scene.fog.density=murk;
    sky.intensity=.19+1.6*day;
    sun.intensity=2.1*day+.07;
    light.position.copy(eye.position);
    eye.getWorldDirection(light.target.position).add(eye.position);
    light.intensity=lamp*(other?2.8*distance:2.1);
    bed.update(t,day,lamp,murk,eye);
    const shadows=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.render(scene,eye);}finally{renderer.shadowMap.autoUpdate=shadows;}
    return -eye.position.y;
  }
  return {open,draw};
}

export function createUnderwater(world,fishing,toast,player){
  const hud=document.getElementById('hud');
  const panel=document.createElement('section');
  panel.className='under-ice';panel.hidden=true;
  panel.setAttribute('aria-label','Подводная камера');
  panel.innerHTML=`
    <button type="button" class="dive" data-cam="power" title="Подводная камера (3)">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="14" height="12" rx="3"/><path d="M16 10L22 7V17L16 14Z"/></svg>
      <span>Под воду</span>
    </button>
    <button class="recenter" type="button" data-cam="center" title="Вернуться к снасти (8)" hidden>В центр</button>
    <div class="depth-data"><strong></strong><span></span></div>
    <nav aria-label="Управление камерой">
      <button type="button" data-cam="light" title="Подсветка (4)">Свет</button>
      <button type="button" data-cam="zoom" title="Приближение (5)">1×</button>
      <button type="button" data-cam="level" title="Глубина камеры (6)">За приманкой</button>
      <button type="button" data-cam="station" title="Выбор лунки (7)">Ракурс</button>
    </nav>`;
  hud.append(panel);
  const lens=document.createElement('div');
  lens.className='ice-lens';lens.setAttribute('aria-hidden','true');hud.prepend(lens);
  const btn=k=>panel.querySelector('[data-cam="'+k+'"]');
  const power=btn('power').querySelector('span'),depth=panel.querySelector('strong'),info=panel.querySelector('.depth-data span');
  const settings={light:false,level:0,zoom:0,yaw:0,pitch:0};
  const center=panel.querySelector('[data-cam="center"]');
  function resetAim(){
    settings.yaw=settings.pitch=0;center.hidden=true;
  }
  function pan(dx,dy){
    if(!dx&&!dy)return;
    const gain=.0046/zooms[settings.zoom];
    settings.yaw-=dx*gain;
    settings.pitch=clamp(settings.pitch-dy*gain,-1.23,1.23);
    center.hidden=false;
  }
  let view=null,hole=null,other=null,weather=null,busy=false,nextStation=0;
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  function target(state){
    if(busy||state.snowBlocked||!['idle','seated','waiting','bite','reeling'].includes(state.phase)||state.landing)return null;
    const h=state.activeHole??state.nearHole;
    return h&&!h.tipUp&&!h.remoteTipUp?h:null;
  }
  function controls(){
    set(power,hole?'На лёд':'Под воду');
    btn('light').setAttribute('aria-pressed',String(settings.light));
    set(btn('zoom'),String(zooms[settings.zoom]).replace('.',',')+'×');
    set(btn('level'),levels[settings.level]);
    set(btn('station'),other?'К снасти':'Сбоку');
    btn('station').setAttribute('aria-pressed',String(Boolean(other)));
    hud.classList.toggle('submerged',Boolean(hole));
  }
  function close(){
    player.setCameraLook(null);
    resetAim();
    hole=null;other=null;panel.hidden=true;controls();
  }
  function toggle(){
    if(hole){close();return;}
    const selected=target(fishing.frameState);
    if(!selected){toast('Подойди к открытой лунке без жерлицы');return;}
    view??=createView(world);
    view.open(selected);
    resetAim();player.setCameraLook(pan);
    hole=selected;panel.hidden=false;
    settings.level=0;settings.zoom=0;settings.locked=false;
    settings.light=Boolean(world.state.night);
    weather=world.state;
    nextStation=0;
    controls();
    if(!hud.classList.contains('is-touch'))toast('3 · на лёд   4 · свет   5 · зум   6 · глубина   7 · ракурс',4100);
  }
  function adjust(key){
    if(!hole)return;
    if(['level','center','station'].includes(key))resetAim();
    if(key==='center')settings.level=0;
    if(key==='light')settings.light=!settings.light;
    if(key==='zoom')settings.zoom=(settings.zoom+1)%zooms.length;
    if(key==='level')settings.level=(settings.level+1)%levels.length;
    if(key==='station'){
      if(other)other=null;
      else{
        other=fishing.cameraStation(hole);
        if(!other){toast('Для бокового ракурса нужна свободная лунка в 3–6 м');return;}
      }
      settings.zoom=0;
    }
    controls();
  }
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    button.blur();
    if(button.dataset.cam==='power')toggle();
    else adjust(button.dataset.cam);
  });
  function update(dt,state,w,blocked){
    busy=blocked;
    const current=target(state);
    if(hole&&current!==hole)close();
    if(panel.hidden!==!current)panel.hidden=!current;
    if(!hole)return;
    if(state.phase==='bite'&&!settings.locked){
      resetAim();settings.level=0;settings.locked=true;controls();
    }
    if(state.phase!=='bite')settings.locked=false;
    weather=w;
    nextStation-=dt;
    if(other&&nextStation<=0){
      nextStation=.6;
      if(fishing.cameraStation(hole)!==other){
        other=null;controls();toast('Камера вернулась к снасти');
      }
    }
  }
  function render(renderer,aspect){
    const sample=fishing.underwaterReading(hole);
    const at=view.draw(renderer,aspect,hole,other,sample,weather,settings);
    set(depth,'Камера '+metres(at));
    set(info,'Дно '+metres(sample.bottom)+(other?' · сбоку '+metres(other.position.distanceTo(hole.position)):''));
  }
  return {toggle,adjust,close,update,render,get active(){return Boolean(hole);}};
}
