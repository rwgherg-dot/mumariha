import * as T from 'three';
import { createRemoteFishModel, animateTail } from './06-fishing.js?v=underice2';
import { detailedLure } from './80-tackle-detail.js?v=tackle2';
import { mobile } from './66-mobile.js';
import { createRiverbed } from './91-riverbed.js?v=2';
import { createVisitor } from './92-fish-motion.js?v=1';
import { movementNote } from './93-fish-poses.js?v=1';

const {clamp,damp,smoothstep}=T.MathUtils;
const metres=n=>n.toFixed(1).replace('.',',')+' м';
const levels=['За приманкой','У дна','Вполводы','Подо льдом'];
const zooms=[1,1.6,2.4];
function naturalBait(bait){
  const root=new T.Group();
  const metal=new T.MeshStandardMaterial({color:0x9ca9ad,metalness : .35,roughness : .36});
  const red=new T.MeshStandardMaterial({color:bait.id==='bloodworm'?0x9b221b:0xae6550,roughness : .45});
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
    const fry=createRemoteFishModel({id:'roach',scale : .27});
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
  const line=new T.Line(filament,new T.LineBasicMaterial({color:0xcaeeea,transparent:true,opacity : .61}));
  line.frustumCulled=false;scene.add(line);
  const shoal=[],cache=new Map();
  const visitor=createVisitor(scene,bed);
  const hook=new T.Vector3(),tie=new T.Vector3(),lastBait=new T.Vector3();
  let shoalId=null,bait=null,lastTime=0,station=null,settled=false;
  let previousLift=0,swing=0,swingAge=0;
  function showSchool(reading,t,dt){
    const school=reading.school;
    if(school?.seed!==shoalId){
      for(const member of shoal)scene.remove(member.model);
      shoal.length=0;shoalId=school?.seed;
    }
    if(!school)return;
    const direction=school.seed%2===0?1:-1;
    const count=Math.ceil(school.density*(mobile?4:7));
    while(shoal.length<count){
      const seed=school.seed+shoal.length;
      const model=createRemoteFishModel({id:school.id,scale : .48+.13*(seed%4)});
      scene.add(model);
      shoal.push({model,tail:model.getObjectByName('tail'),phase:seed%6,style:seed%3});
    }
    // A continuous patrol with a common heading and staggered turns. Three
    // gaits: short bursts and coasting, rising over the group, or weaving.
    const bottomHugger=['bream','silver-bream','ruff'].includes(school.id);
    const pace=bottomHugger ? .16:school.id==='bleak' ? .32 : .235;
    const lead=t*pace+school.seed%17;
    for(let i=0;i<shoal.length;i++){
      const member=shoal[i],{model,tail,style}=member;
      model.visible=i<count;
      if(!model.visible)continue;
      const beat=t*(1.71+.1*style)+i*2.7;
      const burst=style===0?Math.max(0,Math.sin(beat))**2:0;
      const a=lead-i*.169+.027*Math.sin(beat)-.045*burst;
      const span=1.86+.25*(i%3);
      const x=direction*span*Math.sin(a);
      const weave=style===2 ? .14*Math.sin(beat):0;
      const z=-1.52+.91*Math.cos(a)-.17*(i%3)+weave;
      const dx=direction*span*Math.cos(a),dz=-.91*Math.sin(a);
      const floor=bed.height(x,z);
      const rise=(style===1 ? .18 : .057)*Math.sin(beat*.65)+.084*(i%4)-.11;
      const y=bottomHugger?floor+reading.bottom-school.depth:-school.depth;
      model.position.set(x,clamp(y+rise,floor+.074,-.105),z);
      model.rotation.set(.16*weave+.084*Math.sin(beat),
        Math.atan2(-dz,dx)+weave*1.52,(style===1 ? .19 : .058)*Math.cos(beat*.65),'YZX');
      member.phase+=dt*(6.6+7.3*burst+style*.9);
      const stroke=style===0 ? .12+.47*burst:style===1 ? .28 : .34;
      animateTail(tail,stroke*Math.sin(member.phase)+direction*.086*Math.sin(a));
    }
  }
  function showBait(s,hole,t,dt){
    line.visible=s.lineDepth!=null && !!s.bait;
    if(bait)bait.visible=false;
    if(!line.visible){
      baitPoint.set(0,-s.bottom+.16,0);hook.copy(baitPoint);
      swing=previousLift=0;
      return;
    }
    const item=s.bait;
    if(!cache.has(item.id)){
      const model=item.slot==='lure'?detailedLure(item):naturalBait(item);
      model.scale.multiplyScalar(item.shape==='balance'||item.shape==='spoon'?1.2:1.55);
      // The line ties to the upper eye; the fish takes the hook below it.
      const bounds=new T.Box3().setFromObject(model,true);
      model.userData.tip=Math.max(.004,-bounds.min.y);
      model.userData.tie=item.slot==='lure'?bounds.max.y : .015;
      if(item.id==='minnow')model.userData.tail=model.getObjectByName('tail');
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
    const {tip,tail}=bait.userData;
    const balance=item.shape==='balance',spoon=item.shape==='spoon',live=item.id==='minnow';
    // Store momentum from a real wrist stroke. The balancer returns along a
    // figure eight; a spoon flutters on the fall and settles on the pause.
    const lift=s.lift-previousLift;
    if(lift>.001&&swing<.025)swingAge=0;
    previousLift=s.lift;swingAge+=dt;
    swing=clamp(swing*Math.exp(-dt*(balance?1.13:2.55))+Math.max(0,lift)*1.8,0,1);
    const phase=swingAge*(balance?4.7:7.8);
    const move=balance ? .24*swing:spoon ? .081*swing : .012*swing;
    const attack=s.taking?smoothstep(s.phaseTime,0,s.style===0 ? .28 : .12):0;
    const tap=s.tapAge<.12?Math.sin(s.tapAge*Math.PI/.12):0;
    const pull=s.style===0?-.048:s.style===1 ? .036 : .008+.021*Math.sin(s.phaseTime*13)**2;
    const dip=attack*pull+tap*.012;
    const tailBeat=Math.sin(t*12.7)*(.41+.25*Math.sin(t*2.6));
    if(tail)animateTail(tail,tailBeat);
    const drift=live ? .023*Math.sin(t*3.4):move*Math.sin(phase);
    baitPoint.set(drift,-s.lineDepth-dip,move*.51*Math.sin(2*phase));
    if(s.run){
      baitPoint.set(s.run.x-hole.position.x,-s.lineDepth,s.run.z-hole.position.z);
      if(!settled)lastBait.copy(baitPoint);
      baitPoint.lerp(lastBait,1-smoothstep(s.phaseTime,0,.24));
    }
    const floor=bed.height(baitPoint.x,baitPoint.z);
    const ground=1-smoothstep(baitPoint.y-floor,tip,tip+.032);
    baitPoint.y=Math.max(floor+tip+.003,baitPoint.y);
    if(!s.run)lastBait.copy(baitPoint);
    bait.position.copy(baitPoint);
    const roll=spoon?swing*.93*Math.sin(phase*1.75):swing*.31*Math.sin(phase);
    const yaw=balance?Math.PI*.5+swing*.83*Math.sin(phase):live ? .46*Math.sin(t*3.4) : .41*Math.sin(t*2.1);
    bait.rotation.set(.075*Math.sin(t*4)+.41*tap,yaw,
      roll+.11*attack*Math.sin(t*7)+ground*.35+(live ? .13*tailBeat:0));
    hook.set(0,live?0:-tip*.82,0).applyQuaternion(bait.quaternion).add(baitPoint);
    tie.set(0,bait.userData.tie,0).applyQuaternion(bait.quaternion).add(baitPoint);
    const slack=s.run?clamp(1-s.tension*1.8,0,1):s.slack;
    const bow=Math.min(s.lineDepth*.11,.024+.09*slack)*(s.run ? .27 : .65);
    for(let i=0;i<9;i++){
      const u=i/8,curve=Math.sin(u*Math.PI);
      linePoints.setXYZ(i,tie.x*u+bow*curve*Math.sin(u+t*.88),
        tie.y*u,tie.z*u+bow*curve*Math.cos(t*.9));
    }
    linePoints.needsUpdate=true;
  }
  const dark=new T.Color(0x06161f),clear=new T.Color(0x397985);
  let previousStation=null,frameWidth=0;
  const projection=new T.Vector3();
  const frame={depth:0,note:''};
  function open(hole){
    if(station!==hole){bed.build(hole.position);station=hole;}
    visitor.reset();
    swing=previousLift=frameWidth=0;
    settled=false;
  }
  function draw(renderer,aspect,hole,other,s,weather,settings){
    const t=s.sessionTime,dt=clamp(t-lastTime,0,.1);
    lastTime=t;
    showSchool(s,s.time,dt);
    showBait(s,hole,t,dt);
    const actor=visitor.update(s,hook,dt);
    if(other!==previousStation)settled=false;
    previousStation=other;
    const anchor=other?.position??hole.position;
    const viewBottom=other?world.depthAt(anchor.x,anchor.z):s.bottom;
    const follow=settings.level===0;
    const automatic=follow&&!settings.yaw&&!settings.pitch;
    const auto=clamp((s.lineDepth??s.bottom-.12)-.145,.16,s.bottom-.20);
    const depth=clamp([auto,viewBottom-.23,viewBottom*.48,.30][settings.level],.12,viewBottom-.14);
    const distance=other?anchor.distanceTo(hole.position) : .84;
    const base=aspect<1?57:43;
    // Give the arriving fish room beside the lure, especially in portrait.
    // Zoom and manual panning remain under the player's control.
    const tracking=automatic&&actor&&!actor.depart;
    const subject=tracking?actor.group.position:hook;
    const margin=tracking?Math.min(1.42,actor.length+subject.distanceTo(hook)):0;
    const width=2*Math.tan(base*Math.PI/360)*aspect;
    const widen=automatic&&!settings.zoom?clamp(margin/width-.48,0,1.35):0;
    const snap=settled?dt:1;
    frameWidth=damp(frameWidth,widen,widen>frameWidth?4.7:2.55,snap);
    const run=follow&&s.run;
    const anchorX=run?hook.x:0,anchorZ=run?hook.z:0;
    const weight=tracking?(settings.zoom ? .1 : .37):0;
    const centerX=(subject.x-hook.x)*weight;
    const centerZ=(subject.z-hook.z)*weight;
    cameraGoal.set(other?anchor.x-hole.position.x:anchorX+centerX+.065,
      -depth,other?anchor.z-hole.position.z:anchorZ+distance+frameWidth);
    const blend=settled?1-Math.exp(-dt*(run?17:8)):1;
    eye.position.lerp(cameraGoal,blend);
    eye.position.y=Math.max(eye.position.y,bed.height(eye.position.x,eye.position.z)+.105);
    const aimDepth=follow?hook.y+(subject.y-hook.y)*weight:-depth;
    focus.x=damp(focus.x,(automatic||run?hook.x:0)+centerX,16,snap);
    focus.z=damp(focus.z,(automatic||run?hook.z:0)+centerZ,16,snap);
    focus.y+=(aimDepth-focus.y)*blend;
    settled=true;
    eye.aspect=aspect;
    const sideZoom=other?Math.max(.7,eye.position.distanceTo(focus)/(1.76+frameWidth)):1;
    eye.fov=2*Math.atan(Math.tan(base*Math.PI/360)/(zooms[settings.zoom]*sideZoom))*180/Math.PI;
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
    bed.update(t,day,lamp,murk,eye,actor,line.visible?hook:null,dt,renderer.domElement.height);
    const shadows=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.render(scene,eye);}finally{renderer.shadowMap.autoUpdate=shadows;}
    frame.depth=-eye.position.y;
    frame.note='';
    if(settings.observe&&actor){
      projection.copy(actor.group.position).project(eye);
      if(Math.abs(projection.x)<1&&Math.abs(projection.y)<1&&Math.abs(projection.z)<1){
        frame.note=movementNote(actor,s);
      }
    }
    return frame;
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
    <button class="depth-data" type="button" data-cam="observe"
      title="Подсказки о поведении рыбы" aria-label="Подсказки о поведении рыбы">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
        <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.3"/>
      </svg>
      <strong></strong><span></span>
    </button>
    <nav aria-label="Управление камерой">
      <button type="button" data-cam="light" title="Подсветка (4)">Свет</button>
      <button type="button" data-cam="zoom" title="Приближение (5)">1×</button>
      <button type="button" data-cam="level" title="Глубина камеры (6)">За приманкой</button>
      <button type="button" data-cam="station" title="Выбор лунки (7)">Ракурс</button>
    </nav>
    <output class="fish-note" hidden></output>`;
  hud.append(panel);
  const lens=document.createElement('div');
  lens.className='ice-lens';lens.setAttribute('aria-hidden','true');hud.prepend(lens);
  const btn=k=>panel.querySelector('[data-cam="'+k+'"]');
  const power=btn('power').querySelector('span'),depth=panel.querySelector('strong'),info=panel.querySelector('.depth-data span');
  const note=panel.querySelector('.fish-note');
  const settings={light:false,level:0,zoom:0,yaw:0,pitch:0,observe:false};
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
    btn('observe').setAttribute('aria-pressed',String(settings.observe));
    if(!hole||!settings.observe)note.hidden=true;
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
    if(key==='observe'){
      settings.observe=!settings.observe;
      toast(settings.observe?'Подсказки о поведении рыбы включены':'Подсказки выключены');
    }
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
    const frame=view.draw(renderer,aspect,hole,other,sample,weather,settings);
    set(depth,'Камера '+metres(frame.depth));
    if(note.hidden!==!frame.note)note.hidden=!frame.note;
    if(frame.note)set(note,frame.note);
    set(info,'Дно '+metres(sample.bottom)+(other?' · сбоку '+metres(other.position.distanceTo(hole.position)):''));
  }
  return {toggle,adjust,close,update,render,get active(){return Boolean(hole);}};
}
