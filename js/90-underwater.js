import { cameraId, installMonitor } from './95-camera-unit.js?v=1';
import * as T from 'three';
import { createRemoteFishModel, animateTail } from './06-fishing.js?v=swim1';
import { detailedLure } from './80-tackle-detail.js?v=tackle2';
import { mobile } from './66-mobile.js';
import { createRiverbed } from './91-riverbed.js?v=2';
import { createVisitor, createPatrol } from './92-fish-motion.js?v=swim1';
import { createFishDetail } from './94-fish-detail.js?v=swim1';
import { movementNote } from './93-fish-poses.js?v=swim1';

const {clamp,smoothstep}=T.MathUtils;
const metres=n=>n.toFixed(1).replace('.',',')+' м';
const levels=['У дна','Выше на 1 м','Вполводы','Подо льдом'];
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
    const fry=createRemoteFishModel({id:bait.kind||'roach',scale:(bait.cm||8)/34});
    // Use the rolled baitfish length, including species-specific scales.
    const size=new T.Box3().setFromObject(fry,true).getSize(new T.Vector3());
    if(size.x>.001)fry.scale.multiplyScalar(.01*(bait.cm||8)/size.x);
    root.userData.fry=fry;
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
  const grains=new T.BufferAttribute(new Float32Array((mobile?130:260)*3),3);
  const groundbait=new T.Points(new T.BufferGeometry().setAttribute('position',grains),
    new T.PointsMaterial({color:0xe9b470,size:.009,transparent:true,opacity:.77,depthWrite:false}));
  groundbait.frustumCulled=false;scene.add(groundbait);
  function feedCloud(age){
    groundbait.visible=age>=0&&age<165;
    if(!groundbait.visible)return;
    for(let i=0;i<grains.count;i++){
      const fine=(i*67%103)/103,fall=Math.max(0,age-.55*fine)*(.17+.86*fine*fine);
      const r=.025+Math.min(.58,fall*.098)*(.18+.82*(i*31%97)/97);
      const x=r*Math.sin(i*2.4)+.036*Math.sin(age*.41+i),z=r*Math.cos(i*2.4);
      const floor=bed.height(x,z);
      grains.setXYZ(i,x,Math.max(floor+.005+.021*fine,-fall),z);
    }
    grains.needsUpdate=true;
    groundbait.material.opacity=.8*(1-smoothstep(age,55,165));
  }
  const vertical=new T.Vector3(0,1,0),focus=new T.Vector3(),baitPoint=new T.Vector3();
  const filament=new T.BufferGeometry();
  const linePoints=new T.BufferAttribute(new Float32Array(9*3),3);
  filament.setAttribute('position',linePoints);
  const line=new T.Line(filament,new T.LineBasicMaterial({color:0x9ebabe,transparent:true,opacity:.105,depthWrite:false}));
  line.frustumCulled=false;scene.add(line);
  const shoal=[],cache=new Map();
  const detail=createFishDetail(bed.scales);
  const visitor=createVisitor(scene,bed,detail);
  const hook=new T.Vector3(),tie=new T.Vector3(),lastBait=new T.Vector3();
  let shoalId=null,bait=null,lastTime=0,station=null,settled=false;
  let previousLift=0,swing=0,swingAge=0,livePhase=0,gripSign=0;
  // Bind the actual residents to models. Moving a fish between the patrol
  // and a take never changes its species or rolls another weight.
  // A capsule follows the full bait, including horizontal balancers and
  // live bait. The hook remains the single actual contact point.
  const collision={center:new T.Vector3(),axis:new T.Vector3(),radius:0,half:0};
  const locals=new Map();
  function showResidents(s,dt){
    const lake=s.neighborhood;
    for(const entry of locals.values())entry.seen=false;
    function drawMember(f){
      if(!f||f.readyAt||f.claimed||f.fish===s.fish)return;
      const fish=f.fish;
      let entry=locals.get(fish);
      if(!entry){
        entry=createPatrol(scene,detail,fish,f.seed);
        locals.set(fish,entry);
      }
      entry.seen=true;
      const length=fish.lengthCm*.01;
      const atHook=f.taste>0&&line.visible;
      const dx=atHook?hook.x*f.taste:0,dz=atHook?hook.z*f.taste:0;
      const floor=bed.height(f.x+dx,f.z+dz);
      const limit=Math.max(.022,length*.14);
      const y=atHook?T.MathUtils.lerp(f.y,hook.y,f.taste):f.y;
      const pitch=atHook?Math.min(f.pitch,Math.asin(clamp((y-floor-limit)/(.5*length),-.56,.56))):f.pitch;
      entry.move(dt,f.x+dx,clamp(y,floor+limit,-limit),f.z+dz,f.yaw,pitch,f.bolting?1:0,f.taste,line.visible?collision:null,atHook?hook:null);
      bed.castShade(entry.model);
    }
    if(lake){
      for(const f of lake.fish)drawMember(f);
      // A hunter is always animated by the same rig while watching, even
      // before a bite roll. Keep a second fish visible during its retreat.
      if(s.fish&&s.fish!==lake.pike?.fish)drawMember(lake.pike);
    }
    for(const [fish,entry] of locals)if(!entry.seen){
      entry.remove();locals.delete(fish);
    }
  }
  function showSchool(reading,t,dt){
    const school=reading.school;
    if(school?.seed!==shoalId){
      for(const member of shoal)member?.remove();
      shoal.length=0;shoalId=school?.seed;
    }
    if(!school)return;
    const scatter=reading.neighborhood?.scatter??0;
    const count=mobile?3:6;
    const bottomHugger=['bream','silver-bream','ruff'].includes(school.id);
    // Keep a staggered formation on the actual lake route. The leading
    // edge reaches the lens first; the last fish disappears into the haze.
    const spacing=bottomHugger?.61:school.id==='bleak'?.32:.47;
    const pace=bottomHugger?.83:school.id==='perch'?1.66:1.26;
    const centerX=school.x*.76,centerZ=school.z*.72;
    const threat=reading.neighborhood?.pike;
    for(let i=0;i<count;i++){
      const seed=school.seed+i;
      const along=(i-(count-1)*.5)*spacing;
      const beat=t*pace+seed%19-.37*i;
      const bend=.22*Math.sin(t*.61-.41*i+seed%3);
      const side=i%2?1:-1;
      const groupX=centerX+along-.101*Math.sin(beat);
      const groupZ=centerZ+.43*along+side*.22+bend;
      let member=shoal[i];
      if(!member){
        // Far-away marks should not cost a new fish rig.
        if(groupX*groupX+groupZ*groupZ>64)continue;
        member=shoal[i]=createPatrol(scene,detail,{id:school.id,scale:.48+.13*(seed%4)},seed%6);
        member.alarm=0;
      }
      const entering=!member.model.visible||!member.placed;
      const distance=Math.hypot(groupX-(threat?.x??0),groupZ-(threat?.z??0));
      const warning=scatter*(1-smoothstep(distance,.9,4.7));
      if(warning>.05&&member.alarm<.05)member.away=groupX<(threat?.x??0)?-1:1;
      member.alarm=T.MathUtils.damp(member.alarm,warning,warning>member.alarm?1.35:.52,dt);
      const x=groupX+member.alarm*(member.away??side)*1.44;
      const z=groupZ-member.alarm*(.98+.11*i);
      member.model.visible=x*x+z*z<64;
      if(!member.model.visible)continue;
      const floor=bed.height(x,z);
      const rise=(bottomHugger?.027:.069)*Math.sin(beat*.65)+.063*(i%4)-.081;
      const y=bottomHugger?floor+reading.bottom-school.depth:-school.depth;
      const pulse=smoothstep(Math.sin(beat-1.22),.57,1);
      member.move(entering?0:dt,x,clamp(y+rise,floor+.074,-.105),z,
        entering?-.49:null,null,Math.max(pulse*.46,warning),0,line.visible?collision:null);
      bed.castShade(member.model);
      member.placed=true;
    }
  }
  function showBait(s,hole,t,dt){
    line.visible=s.lineDepth!=null && !!s.bait;
    if(bait)bait.visible=false;
    if(!line.visible){
      baitPoint.set(0,-s.bottom+.16,0);hook.copy(baitPoint);
      swing=previousLift=gripSign=0;
      return;
    }
    const item=s.bait;
    const key=item.kind?item.kind+'-'+item.cm:item.id;
    if(!cache.has(key)){
      const model=item.slot==='lure'?detailedLure(item):naturalBait(item);
      model.scale.multiplyScalar(item.id==='minnow'?1:item.shape==='balance'||item.shape==='spoon'?1.2:1.55);
      // The line ties to the upper eye; the fish takes the hook below it.
      // The split shot above a minnow must not make its body capsule vertical.
      model.updateMatrixWorld(true);
      const bounds=new T.Box3().setFromObject(model.userData.fry??model,true);
      const dims=bounds.getSize(new T.Vector3());
      const axis=new T.Vector3();
      const long=Math.max(dims.x,dims.y,dims.z);
      axis.setComponent(long===dims.x?0:long===dims.y?1:2,1);
      const radius=.5*dims.toArray().sort((a,b)=>b-a)[1]+.003;
      model.userData.shell={center:bounds.getCenter(new T.Vector3()),axis,radius,half:Math.max(0,.5*long-radius)};
      model.userData.tip=Math.max(.004,-bounds.min.y);
      model.userData.tie=item.slot==='lure'?bounds.max.y : .015;
      if(item.id==='minnow'){
        model.userData.tail=model.getObjectByName('tail');
        model.userData.rig=detail(model.userData.fry,item.kind||'roach');
      }
      if(item.slot==='lure'){
        model.userData.cameraLure=true;
        if(cache.size>=14)for(const [id,old] of cache){
          if(!old.userData.cameraLure)continue;
          old.removeFromParent();old.traverse(o=>o.geometry?.dispose());cache.delete(id);break;
        }
      }
      scene.add(model);cache.set(key,model);
    }
    bait=cache.get(key);bait.visible=true;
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
    const attack=s.biteForce,tap=s.tapForce;
    const dip=attack*(s.style===0?-.048:s.style===1?.036:.029)+tap*.012;
    const energy=s.vigor??1;
    const pike=s.fish?.id==='pike';
    const contact=s.taking?1:smoothstep(Math.max(s.rush,s.tapApproach),.73,1);
    // A tethered minnow rests between escape strokes. Tail motion stops
    // as the jaws close. Holding the stroke phase avoids a jump on a pause.
    const age=t-(item.born??0);
    const burst=live?smoothstep(Math.sin(age*1.72+.65*Math.sin(age*.74)),.25,.95):0;
    const drive=energy*(.12+.88*burst)*(1-contact);
    livePhase+=dt*(4.4+drive*15);
    const tailBeat=Math.sin(livePhase)*.62*drive;
    if(tail){
      animateTail(tail,tailBeat);
      bait.userData.rig.breathe(t*3.1,0,drive,0,0,livePhase);
    }
    const drift=live ? .037*energy*Math.sin(age*1.72)*(.42+.58*burst)*(1-contact):move*Math.sin(phase);
    baitPoint.set(drift,-s.lineDepth-dip,move*.51*Math.sin(2*phase));
    const heading=visitor.heading;
    if(heading!=null&&s.fish&&!s.run){
      // A brief inward pulse for suction, or a lateral carry after the
      // jaws close. The rod and lips consume exactly the same contact.
      const suck=pike?0:.012*Math.max(contact,1-smoothstep(s.tapAge,.04,.22));
      const carry=pike&&s.taking?.11*smoothstep(s.phaseTime,.12,.67):0;
      baitPoint.x+=(carry-suck)*Math.cos(heading);
      baitPoint.z-=(carry-suck)*Math.sin(heading);
    }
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
    let yaw=balance?Math.PI*.5+swing*.83*Math.sin(phase):live ? .58*energy*Math.sin(age*1.72) : .41*Math.sin(t*2.1);
    if(live&&pike&&heading!=null&&contact>0){
      // Hold the same flank through the turn instead of flipping the prey
      // when the head crosses the grip's perpendicular bisector.
      if(!gripSign)gripSign=Math.sin(yaw-heading)<0?-1:1;
      const arc=heading+gripSign*Math.PI*.5-yaw;
      yaw+=Math.atan2(Math.sin(arc),Math.cos(arc))*contact;
    }else gripSign=0;
    bait.rotation.set(.075*Math.sin(t*4)+.41*tap,yaw,
      roll+.11*attack*Math.sin(t*7)+ground*.35+(live ? .13*tailBeat:0));
    const shell=bait.userData.shell;
    collision.center.copy(shell.center).applyQuaternion(bait.quaternion).add(baitPoint);
    collision.axis.copy(shell.axis).applyQuaternion(bait.quaternion);
    collision.radius=shell.radius;collision.half=shell.half;
    hook.set(0,live?0:-tip*.82,0).applyQuaternion(bait.quaternion).add(baitPoint);
    tie.set(0,bait.userData.tie,0).applyQuaternion(bait.quaternion).add(baitPoint);
    if(s.baitGone)tie.copy(hook);
    // Soft bait vanishes into the mouth. A metal lure stays tied to the line.
    if(s.baitGone||(s.swallow>.68&&item.slot!=='lure'))bait.visible=false;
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
  const cyan=new T.Color(0xd9fcff),amber=new T.Color(0xffba79);
  const incident=new T.Vector3(), shaft=new T.Vector2();

  const projection=new T.Vector3();
  const frame={depth:0,note:''};
  function open(hole){
    if(station!==hole){bed.build(hole.position);station=hole;}
    visitor.reset();
    swing=previousLift=0;
    settled=false;
  }
  function draw(renderer,target,hole,s,weather,settings){
    const t=s.sessionTime,dt=clamp(t-lastTime,0,.1);
    lastTime=t;
    feedCloud(s.feedAge);
    showBait(s,hole,t,dt);
    bed.clearShades();
    showResidents(s,dt);
    showSchool(s,s.time,dt);
    const actor=visitor.update(s,hook,dt,line.visible?collision:null);
    // The cable length and the lens angle only change on manual input.
    const level=settings.level;
    const depth=clamp([s.bottom-.32,s.bottom-1.32,s.bottom*.5,.34][level],.18,s.bottom-.16);
    eye.position.set(.045,-depth,.78);
    focus.set(0,-depth-(level===0 ? .19 : 0),0);
    eye.aspect=target.width/target.height;
    eye.fov=2*Math.atan(Math.tan(26*Math.PI/180)/zooms[settings.zoom])*180/Math.PI;
    eye.updateProjectionMatrix();eye.lookAt(focus);
    eye.rotateOnWorldAxis(vertical,settings.yaw*Math.PI/180);
    settled=true;
    const surface=world.postLight;
    const blanket=surface.overcast??weather.cloud;
    const day=clamp(weather.light*(1-.39*blanket)*Math.exp(-.071*depth),0,1);
    // Snell's law, air into fresh water. For the translucent ice cover most
    // illumination is diffuse. Only an open bore passes a distinct shaft.
    const beam=surface.clear*smoothstep(surface.sun.y,.005,.23);
    const warm=surface.warm*surface.clear*Math.exp(-depth*.23);
    incident.copy(surface.sun).multiplyScalar(.75);
    incident.y=Math.sqrt(Math.max(0,1-incident.x**2-incident.z**2));
    shaft.set(-incident.x/incident.y,-incident.z/incident.y);
    sun.position.copy(incident);
    sun.color.copy(cyan).lerp(amber,warm);
    const solar=day*beam;
    const lamp=settings.light?1:0;
    const murk=.212+.043*weather.storm+.025*Math.sin(hole.position.z*.12)+.045*(1-day);
    water.copy(dark).lerp(clear,.055+day*.92);
    scene.fog.color.copy(water);
    scene.fog.density=murk;
    sky.intensity=.17+(2.18-.58*beam)*day;
    sun.intensity=.045+.44*day+1.78*solar;
    light.position.copy(eye.position);
    eye.getWorldDirection(light.target.position).add(eye.position);
    light.intensity=lamp*2.1;
    bed.openings(hole,s.openings,t);
    bed.update(t,day,lamp,murk,eye,actor,line.visible?hook:null,dt,target.height,shaft,beam,warm);
    const shadows=renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate=false;
    try{renderer.render(scene,eye);}finally{renderer.shadowMap.autoUpdate=shadows;}
    frame.depth=-eye.position.y;
    frame.note='';
    if(settings.observe&&actor){
      projection.copy(actor.group.position).project(eye);
      if(Math.abs(projection.x)<1&&Math.abs(projection.y)<1&&Math.abs(projection.z)<1){
        frame.note=movementNote(actor);
      }
    }
    return frame;
  }
  return {open,draw};
}

export function createUnderwater(scene,world,storage,fishing,toast,player,openRig){
  const panel=document.createElement('section');
  panel.className='under-ice';panel.hidden=true;
  panel.setAttribute('aria-label','Подводная камера');
  panel.innerHTML=`
    <button class="dive" data-cam="power" title="Поставить или убрать камеру (3)">Камера</button>
    <button data-cam="observe" title="Подсказки о поведении рыбы">Глаз</button>
    <nav aria-label="Управление камерой">
      <button data-cam="light" title="Подсветка (4)">Свет</button>
      <button data-cam="zoom" title="Приближение (5)">1×</button>
      <button data-cam="level" title="Глубина камеры (6)">У дна</button>
      <button data-cam="box" title="Поднять снасть и открыть ящик (1)">Ящик</button>
      <button data-cam="turn" title="Повернуть объектив (7)">Поворот</button>
      <button data-cam="center" title="Исходный ракурс (8)">Сброс</button>
    </nav>
    <output hidden></output>`;
  document.getElementById('hud').append(panel);
  const btn=k=>panel.querySelector('[data-cam="'+k+'"]');
  const note=panel.querySelector('output');
  const settings={light:false,level:0,zoom:0,yaw:0,observe:false};
  const owned=()=>storage.state.market.owned.includes(cameraId);
  let hole=null,view=null,unit=null,target=null,busy=false,nextFrame=0;
  function nearby(state){
    if(busy||state.snowBlocked||!['idle','seated','waiting','bite','reeling','holding'].includes(state.phase))return null;
    const h=state.activeHole??state.nearHole;
    return h&&!h.tipUp&&!h.remoteTipUp?h:null;
  }
  function controls(){
    panel.classList.toggle('deployed',!!hole);
    btn('power').textContent=hole?'Убрать камеру':'Камера';
    btn('observe').setAttribute('aria-pressed',String(settings.observe));
    btn('light').setAttribute('aria-pressed',String(settings.light));
    btn('zoom').textContent=String(zooms[settings.zoom]).replace('.',',')+'×';
    btn('level').textContent=levels[settings.level];
    btn('turn').textContent=settings.yaw?'Угол '+settings.yaw+'°':'Поворот';
    note.hidden=true;
    nextFrame=0;
  }
  function close(){
    if(hole?.instrument==='camera')delete hole.instrument;
    unit?.removeFromParent();
    hole=null;panel.hidden=true;controls();
  }
  function toggle(){
    if(hole){close();return;}
    if(!owned())return toast(storage.cameraRequirement()||'Камера продаётся в магазине в разделе «Подводные камеры»');
    const h=nearby(fishing.frameState);
    if(!h)return toast('Подойди к открытой лунке без жерлицы');
    if(h.instrument)return toast('Сначала убери эхолот из лунки');
    if(!view){
      target=new T.WebGLRenderTarget(mobile?288:448,mobile?180:280,{generateMipmaps:false});
      view=createView(world);
      unit=installMonitor(target);
    }
    view.open(h);
    hole=h;hole.instrument='camera';
    unit.position.copy(h.position);
    unit.rotation.y=Math.atan2(player.position.x-h.position.x,player.position.z-h.position.z);
    scene.add(unit);
    settings.light=world.state.light<.24;
    settings.level=settings.zoom=settings.yaw=0;
    panel.hidden=false;controls();
    toast('Монитор у лунки · камера у дна');
  }
  function adjust(key){
    if(!hole)return;
    if(key==='box'){openRig();return;}
    if(key==='center')settings.level=settings.zoom=settings.yaw=0;
    if(key==='light')settings.light=!settings.light;
    if(key==='zoom')settings.zoom=(settings.zoom+1)%zooms.length;
    if(key==='level')settings.level=(settings.level+1)%levels.length;
    if(key==='turn')settings.yaw=(settings.yaw+30)%360;
    if(key==='observe')settings.observe=!settings.observe;
    controls();
  }
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    button.blur();
    if(button.dataset.cam==='power')toggle();
    else adjust(button.dataset.cam);
  });
  function update(state,blocked){
    busy=blocked;
    const current=owned()?nearby(state):null;
    if(hole&&current!==hole)close();
    if(hole){
      const disabled=!['seated','idle','waiting','bite'].includes(state.phase);
      if(btn('box').disabled!==disabled)btn('box').disabled=disabled;
    }
    const hidden=!current||current.instrument==='sonar';
    if(panel.hidden!==hidden)panel.hidden=hidden;
  }
  function render(renderer,now){
    if(!hole)return;
    // The short acceleration should span several monitor frames even on
    // mobile. Go back to the regular refresh rate after the encounter.
    const interval=1000/(fishing.cameraBurst?(mobile?30:48):(mobile?15:24));
    if(nextFrame&&now-nextFrame<interval-1)return;
    nextFrame=now;
    const previous=renderer.getRenderTarget();
    let frame;
    try{
      renderer.setRenderTarget(target);
      frame=view.draw(renderer,target,hole,fishing.underwaterReading(hole),world.state,settings);
    }finally{
      renderer.setRenderTarget(previous);
    }
    const label='◉ '+metres(frame.depth);
    if(btn('observe').textContent!==label)btn('observe').textContent=label;
    if(note.hidden!==!frame.note)note.hidden=!frame.note;
    if(frame.note&&note.textContent!==frame.note)note.textContent=frame.note;
  }
  return {toggle,adjust,close,update,render,
    get screen(){return hole ? unit.getObjectByName('camera-screen') : null;}
  };
}
