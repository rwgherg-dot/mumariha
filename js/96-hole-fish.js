import {snagAt} from './105-lake.js';
// Local fish belong to a hole, not to a cast or a rendering device.
// Distances here use the same local metres as the camera. The sonar
// and the bite logic read these objects even when no camera is owned.
import { MathUtils } from 'three';
const {damp,clamp,smoothstep}=MathUtils;
const {sin,cos,PI}=Math;
const random=(low,high)=>low+(high-low)*Math.random();
const angleTo=(from,to)=>Math.atan2(sin(to-from),cos(to-from));
const nearBed=new Set(['ruff','silver-bream']);
const nearSurface=new Set(['rudd','bleak','dace']);

// One disposition per visitor. Changing tackle or turning on a camera never
// gives a motionless hunter a fresh roll. At forecast time use mean traits.
export function pikeActivity(p,c={}) {
  const weather=(c.dawn ? .14 : 0)+(c.stable ? .065 : 0)-(c.abrupt ? .14 : 0)
    -(c.frost ? .06 : 0)-(c.storm||0)*.09;
  const individual=p?.hunger!=null ? .42*p.hunger+.38*p.aggression+.12*p.curiosity-.24*p.caution : .34;
  return clamp(.055+individual+weather,.04,1);
}
export const pikeTakeFactor=drive=>.36+.64*drive;

function body(fish,i,bottom,entering){
  const direction=i%2?1:-1;
  const benthic=nearBed.has(fish.id),pelagic=nearSurface.has(fish.id);
  const height=benthic?random(.11,.23):random(.22,.56);
  const half=.005*fish.lengthCm;
  const radius=Math.max(.017,half*(fish.id==='pike' ? .22 : fish.id==='silver-bream' ? .37 : .30));
  return {fish,i,direction,seed:random(0,6.28),x:direction*(entering?2.45:random(.28,1.18)),
    height,y:-bottom+height,z:random(-.71,-.18),yaw:direction>0?PI:0,
    benthic,pelagic,half,radius,shaft:Math.max(0,half-radius),pace:0,alarm:0,escapeX:0,
    ax:-direction,ay:0,az:0,
    pitch:0,speed:0,taste:0,bolting:0,readyAt:0,claimed:false};
}

function move(f,x,y,z,rate,dt,look,limit=1.6,dip=0){
  const dx=x-f.x,dz=z-f.z;
  const distance=Math.hypot(dx,dz);
  const course=distance>.022?Math.atan2(-dz,dx):f.yaw;
  // Brake into a turn before accelerating. Only the last few cm at a
  // stationary target can be covered by sculling backwards or sideways.
  const hover=look==null?1-smoothstep(distance,.022,.051):f.fish.id==='pike'?1-smoothstep(distance,.24,.50):1-smoothstep(distance,.045,.18);
  const desired=course+hover*angleTo(course,look??course);
  const yawRate=f.bolting||f.alarm>.16?11:f.fish.id==='pike'?1.45:6.7;
  const turn=clamp(angleTo(f.yaw,desired)*(1-Math.exp(-12*dt)),-yawRate*dt,yawRate*dt);
  f.yaw+=turn;
  const aligned=Math.max(0,cos(course-f.yaw));
  const step=Math.min(distance*(1-Math.exp(-rate*dt)),dt*limit);
  const forward=step*aligned*(1-hover),trim=step*hover/Math.max(.001,distance);
  f.x+=cos(f.yaw)*forward+dx*trim;
  f.z+=-sin(f.yaw)*forward+dz*trim;
  const vertical=dt*(f.fish.id==='pike'&&!f.leaving ? .14 : .86);
  const dy=clamp(damp(f.y,y,rate,dt)-f.y,-vertical,vertical);
  f.y+=dy;
  const travel=forward+step*hover;
  f.speed=damp(f.speed,Math.hypot(travel,dy)/Math.max(.001,dt),8,dt);
  f.pitch=damp(f.pitch,clamp(Math.atan2(dy,travel+dt*.19)-dip,-.52,.52),8,dt);
  f.ax=cos(f.yaw)*cos(f.pitch);f.ay=sin(f.pitch);f.az=-sin(f.yaw)*cos(f.pitch);
}

// Separate the nearest points on the two body axes. The small safety margin
// gives way gradually, so swimmers can pass above or behind each other.
// The fish inspecting the hook and a stationary hunter keep their station.
function separate(a,b,lockA,lockB,dt){
  let dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z;
  const range=a.half+b.half+.047;
  if(dx*dx+dy*dy+dz*dz>=range*range)return;
  const dot=a.ax*b.ax+a.ay*b.ay+a.az*b.az;
  const u=dx*a.ax+dy*a.ay+dz*a.az,v=dx*b.ax+dy*b.ay+dz*b.az;
  let s=clamp((dot*v-u)/Math.max(.00001,1-dot*dot),-a.shaft,a.shaft);
  const t=clamp(v+s*dot,-b.shaft,b.shaft);
  s=clamp(t*dot-u,-a.shaft,a.shaft);
  dx+=s*a.ax-t*b.ax;dy+=s*a.ay-t*b.ay;dz+=s*a.az-t*b.az;
  const gap=a.radius+b.radius+.009,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(d>=gap+.038)return;
  // Resolve crossing axes sideways rather than driving a fish into the bed.
  if(dx*dx+dz*dz<.00001){dx=-a.az;dz=a.ax;}
  const push=(Math.max(0,gap-d)+Math.min(.038,gap+.038-d)*Math.min(1,dt*6))
    /Math.sqrt(dx*dx+dz*dz);
  const share=lockA?0:lockB?1:.5;
  a.x+=dx*push*share;a.z+=dz*push*share;
  b.x-=dx*push*(1-share);b.z-=dz*push*(1-share);
}

// Allow only a fish actually pecking to enter the last few centimetres.
// The camera additionally resolves the animated lure's exact orientation.
function clearHook(f,depth,margin){
  const along=clamp(-f.x*f.ax-(f.y+depth)*f.ay-f.z*f.az,-f.shaft,f.shaft);
  let x=f.x+along*f.ax,z=f.z+along*f.az;
  const y=f.y+depth+along*f.ay;
  const r=f.radius+margin;
  const safe=r*r-y*y;
  if(safe<=x*x+z*z)return;
  if(x*x+z*z<.000001){x=-f.az*.001;z=f.ax*.001;}
  const push=Math.sqrt(safe/(x*x+z*z))-1;
  f.x+=x*push;f.z+=z*push;
}

// Fish nearest the predator break first. Keep each escape bearing until
// the threat passes, including after the hunter becomes the hooked fish.
function evade(f,hunter,scatter,dt){
  if(f.bolting>0){
    f.escapeX=f.direction;
    f.alarm=1;
    return;
  }
  const dx=f.x-(hunter?.x??0),dz=f.z-(hunter?.z??0);
  const distance=Math.sqrt(dx*dx+dz*dz);
  const sight=1-smoothstep(distance,.58,2.50+.32*f.fish.temperament.caution);
  const alert=scatter*(hunter?.leaving ? .32 : hunter?.chasing ? .09+.91*sight : .65+.35*sight);
  // Hold a loose perimeter once the pike stops. This avoids cycling between
  // flight and return whenever the fish crosses its own visibility limit.
  if(f.alarm<.07&&alert>=.07)f.escapeX=dx<0?-1:1;
  const rise=4.2+2.6*f.fish.temperament.caution;
  f.alarm=damp(f.alarm,alert,alert>f.alarm?rise:.88+.32*sin(f.seed),dt);
}

function inspect(f,probe,food,age,dt){
  const approach=smoothstep(age,0,1.08);
  const reach=probe.bites?smoothstep(age,.99,1.32)*(1-smoothstep(age,1.50,1.92)):0;
  const gap=(probe.bites ? .10 : .17)*(1-reach);
  const radius=f.half+gap+.047*smoothstep(age,1.66,2.04);
  const yaw=Math.atan2(probe.nz,-probe.nx);
  const x=probe.nx*radius,z=probe.nz*radius;
  const y=Math.max(-probe.bottom+f.radius+.009,-food.depth);
  const targetY=probe.y+(y-probe.y)*approach;
  // Slow to inspect from the original side; a final short push closes
  // the remaining gap. Only the lips may reach the hook during that push.
  move(f,probe.x+(x-probe.x)*approach,targetY,probe.z+(z-probe.z)*approach,
    8+17*reach,dt,yaw,1.56);
  const error=Math.hypot(f.x+f.half*f.ax,f.z+f.half*f.az);
  const close=(1-smoothstep(error,.017,.067))*(1-smoothstep(Math.abs(targetY-f.y),.04,.105));
  f.taste=Math.max(.16*approach,reach*close);
  if(age>=1.38&&!probe.tapped&&f.taste>.77){
    probe.tapped=true;
    food.tap();
  }
}

export function createHoleFish(smallFish,pikeFish){
  const holes=new WeakMap();
  let time=0;
  function site(hole,bottom){
    let lake=holes.get(hole);
    if(lake&&time-lake.last<85)return lake;
    lake={snag:snagAt(hole.position,bottom),last:time,fish:[],pike:null,probe:null,scatter:0,
      lane:hole.position.x*.37+hole.position.z*.61,depth:null,motion:0,
      nextProbe:time+random(1.2,3.8),lastProbe:-1,
      huntIn:random(25,75)};
    const count=Math.floor(random(4,8));
    for(let i=0;i<count;i++){
      const fish=smallFish();
      if(fish)lake.fish.push(body(fish,i,bottom,false));
    }
    holes.set(hole,lake);
    return lake;
  }
  function chase(lake,fish,bottom,depth,climate){
    lake.probe=null;
    const pike=body(fish,Math.random()<.5?0:1,bottom,true);
    pike.visit=time;
    if(lake.snag&&bottom-depth<1.3){
      pike.hide=lake.snag;
      pike.direction=lake.snag.side;
      pike.x=pike.direction*2.35;pike.z=lake.snag.z+.57;
      pike.yaw=pike.direction>0?PI:0;
      pike.wait=random(2.4,8.5);
    }
    fish.drive=pikeActivity(fish.temperament,climate);
    pike.drive=fish.drive;
    pike.willing=Math.random()<pikeTakeFactor(fish.drive);
    pike.height=clamp(bottom-depth+.2,.33,bottom-.34);
    pike.y=-bottom+pike.height;
    pike.until=time+random(36,52);
    pike.interest=Math.random();
    pike.station=0;
    pike.nextShift=time+random(8,15);
    pike.feintAt=time+random(9,18);
    pike.settledAt=null;
    lake.pike=pike;
    lake.huntIn=random(90,160);
    return pike;
  }
  function resumePatrol(hole,fish){
    const pike=holes.get(hole)?.pike;
    if(pike?.fish!==fish)return;
    pike.claimed=false;
    pike.fish.temperament.stage=0;
    pike.fish.temperament.taps=0;
  }
  function release(hole,fish){
    const lake=holes.get(hole);
    if(!lake||!fish)return;
    if(lake.pike?.fish===fish)lake.pike=null;
    const local=lake.fish.find(f=>f.fish===fish);
    if(local){
      local.claimed=false;
      local.readyAt=time+random(6,12);
      local.taste=0;
    }
  }
  // Promote an actual fish already swimming past the lens if its species
  // and grade match the catch roll. It keeps its size and temperament.
  function claim(lake,rolled,drop,climate){
    if(rolled.id==='pike')return lake.pike??chase(lake,rolled,drop.bottom,drop.depth,climate);
    if(lake.pike)lake.pike.until=Math.min(lake.pike.until,time);
    const same=lake.fish.filter(f=>!f.readyAt&&!f.bolting&&f.fish.id===rolled.id&&
      f.fish.grade===rolled.grade&&Math.abs(f.y+drop.depth)<1.1);
    const previous=same.find(f=>f.i===lake.lastProbe);
    if(previous)return previous;
    return same[Math.floor(Math.random()*same.length)]??null;
  }
  function missProbe(hole){
    const lake=holes.get(hole);
    if(!lake?.probe)return false;
    const member=lake.probe.member;
    member.bolting=1.8;
    member.direction=member.x<0?-1:1;
    member.taste=0;
    lake.probe=null;
    lake.nextProbe=time+random(2.4,5.5);
    return true;
  }
  function update(hole,dt,bottom,food,occupied,allowPike){
    time+=dt;
    if(!hole)return null;
    const lake=site(hole,bottom);
    lake.last=time;
    // Keep motion tied to the rig, even on a trip without a camera. Recasting
    // at a different depth must not look like a high-speed jig stroke.
    const speed=food&&lake.depth!=null?Math.abs(food.depth-lake.depth)/Math.max(dt,.001):0;
    lake.depth=food?.depth??null;
    const cue=smoothstep(Math.max(speed,food?.motion||0),.028,.37);
    lake.motion=damp(lake.motion,cue,cue>lake.motion?10:2.6,dt);
    const cold=food?.climate?.frost ? .79 : 1;
    lake.lane+=dt*(.31+.075*lake.motion)*cold;
    if(!lake.pike&&food&&allowPike){
      lake.huntIn-=dt;
      if(lake.huntIn<=0&&!occupied)chase(lake,pikeFish(),bottom,food.depth,food.climate);
    }
    const pike=lake.pike;
    if(pike&&(food||pike.fish!==occupied)){
      // The visible ambush and the unclaimed patrol share the same body.
      // A take roll never teleports a hunter from its station to the line.
      const t=time-pike.visit,dir=pike.direction,drive=pike.drive;
      const active=smoothstep(drive,.60,.92);
      pike.leaving=!pike.claimed&&time>pike.until;
      if(time>=pike.nextShift){
        pike.station=random(-1,1);
        pike.nextShift=time+random(7,17)*(1-.55*active);
      }
      const feintAge=time-pike.feintAt;
      if(feintAge>2)pike.feintAt=time+random(5,15);
      const check=feintAge>0&&feintAge<2?sin(PI*feintAge*.5)**2:0;
      const length=pike.fish.lengthCm*.01;
      const nose=.50*length;
      // Short strokes draw a head turn, not an instant change in depth.
      // Even an active pike holds a small stand-off until the real lunge.
      const notice=lake.motion*(.3+.7*drive);
      const gap=Math.max(.098,.19+.16*(1-drive)+.075*pike.interest+.057*pike.station-.11*check-.045*notice);
      const arc=.17+.16*pike.station+.015*sin(t*.71+pike.seed)+.22*active*sin(.59*t);
      let x=dir*(nose+gap)*cos(arc),z=-(nose+gap)*sin(arc);
      if(pike.hide){
        const cover=pike.hide;
        const sx=cover.x+dir*.28,sz=cover.z+.53;
        if(Math.hypot(sx-pike.x,sz-pike.z)<.21)pike.hiddenAt??=time;
        const glide=pike.hiddenAt==null?0:smoothstep(time-pike.hiddenAt,pike.wait,pike.wait+2.6);
        x=sx+(x-sx)*glide;z=sz+(z-sz)*glide;
        if(glide===1||t>23||pike.leaving)pike.hide=null;
      }
      // A pike watches short jig strokes from the same depth. Follow only
      // persistent changes, then stop and trim with the pectoral fins.
      if(food&&Math.abs(bottom-food.depth+.065-pike.height)>.115){
        pike.height=damp(pike.height,bottom-food.depth+.065,.65*(1-.46*lake.motion),dt);
      }
      const y=-bottom+clamp(pike.height+.006*sin(t*.86)+.022*pike.station,
        .07+.105*length,bottom-.15);
      const d=Math.hypot(pike.x-x,pike.z-z);
      const watch=Math.atan2(pike.z,-pike.x);
      if(pike.leaving)move(pike,dir*4.8,y,-1.7,2.1,dt,null,1.52);
      else {
        const cruise=.17+.105*drive+.25*active;
        const trim=.028+.032*drive+.089*active+.088*check;
        move(pike,x,y,z,1.06+check,dt,watch+dir*.053*notice,trim+(cruise-trim)*smoothstep(d,.08,.47));
        if(food)clearHook(pike,food.depth,.085);
      }
      pike.chasing=d>.50&&pike.settledAt==null;
      if(!pike.hide&&d<.19&&pike.settledAt==null)pike.settledAt=time;
      pike.poised=pike.settledAt!=null&&time-pike.settledAt>.9+2.6*(1-drive)+pike.interest
        &&d<.23&&Math.abs(angleTo(pike.yaw,watch))<.61;
      if(!pike.claimed&&time>pike.until+4.4)lake.pike=null;
    }
    lake.scatter=damp(lake.scatter,(lake.pike||occupied?.id==='pike')?1:0,lake.pike?2.3:.43,dt);
    if(!food||occupied||lake.pike||lake.scatter>.15)lake.probe=null;
    else if(!lake.probe&&time>=lake.nextProbe){
      const candidates=lake.fish.filter(f=>!f.readyAt&&!f.bolting&&f.i!==lake.lastProbe&&
        Math.abs(f.y+food.depth)<.85);
      const options=candidates.filter(f=>food.weights[f.fish.id]>0);
      // Small fish can also peck at the trailing hook of an oversized
      // lure. They cannot take it unless its actual catch table allows it.
      if(!options.length)options.push(...candidates);
      if(options.length){
        const member=options[Math.floor(Math.random()*options.length)];
        member.direction=member.x<0?-1:1;
        const p=member.fish.temperament;
        const chance=(.16+.28*p.hunger+.18*p.curiosity-.15*p.caution+(food.natural ? .13 : 0))*(food.weights[member.fish.id]?1:.42);
        const {x,y,z}=member,d=Math.hypot(x,z);
        lake.probe={member,start:time,bites:Math.random()<chance,tapped:false,bottom,x,y,z,
          nx:d>.01?x/d:member.direction,nz:d>.01?z/d:0};
        lake.lastProbe=member.i;
      }
      lake.nextProbe=time+random(3.2,6.1);
    }
    if(lake.probe&&time-lake.probe.start>2.42)lake.probe=null;
    const probe=lake.probe;
    const now=performance.now(),fed=hole.fedUntil>now;
    for(const f of lake.fish){
      if(f.claimed||f.fish===occupied)continue;
      if(f.readyAt){
        if(time<f.readyAt)continue;
        const fish=smallFish();
        if(!fish)continue;
        Object.assign(f,body(fish,f.i,bottom,true));
      }
      f.taste=0;
      evade(f,lake.pike,lake.scatter,dt);
      if(probe?.member===f&&time-probe.start<1.97){
        inspect(f,probe,food,time-probe.start,dt);
        continue;
      }
      const {benthic,pelagic,fish}=f;
      const perch=fish.id==='perch',traits=fish.temperament;
      // Shoal members turn a fraction of a second apart. Perch make short
      // attacks from a hold, while ruff and bream forage close to the bed.
      const roach=fish.id==='roach',school=pelagic||roach;
      const beat=school?lake.lane-.24*f.i+.12*sin(f.seed):time*(benthic ? .23 : .35)+f.seed;
      const impulse=time*(benthic?1.26:perch?1.69:2.22)+f.seed+.38*sin(beat);
      const kick=smoothstep(sin(impulse),perch ? .44 : benthic ? .13 : -.35,.91);
      const curious=traits.curiosity*(traits.prefersMotion?lake.motion:1-lake.motion);
      const night=perch&&food?.climate?.dark;
      const pace=(benthic ? .15 : perch ? .40 : pelagic ? .34 : .27)*cold*(night ? .54 : 1);
      const coast=benthic ? .10 : perch ? .045 : .28;
      const thrust=pace*(coast+kick+.34*curious);
      f.pace=damp(f.pace,thrust,thrust>f.pace?8:2.15,dt);
      const follows=pelagic||(!benthic&&traits.curiosity>.65);
      const height=food&&follows?bottom-food.depth+.48*f.height:f.height;
      let y=-bottom+height+(benthic ? .024 : .061)*sin(beat+f.seed);
      let x=(school ? .66 : .43)*sin(beat)+.14*f.direction;
      let z=-.38-.17*cos(beat)-.096*(f.i%3)+.053*sin(beat*1.72+f.seed);
      if(roach&&lake.snag){
        // Winter roach hold in the lee of the timber between brief group
        // excursions. The shared clock keeps the shoal's departure coherent.
        const hold=.73*(1-smoothstep(sin(lake.lane*.83),.2,.73));
        x+=(lake.snag.x*.56+.078*sin(beat*2)-x)*hold;
        z+=(lake.snag.z*.55+.08*cos(f.seed)-z)*hold;
      }
      let look;
      if(food&&!benthic){
        // A lifted lure draws curious perch up, but a wary fish holds
        // back and closes part of the gap only after the jig settles.
        const interest=clamp(.42*curious+((perch ? .17 : 0)-.26*traits.caution)*lake.motion,-.22,.55);
        x*=1-interest;z*=1-interest;
        if(follows||perch)y+=clamp(-food.depth+.075-y,-.21,.26)*interest;
        if(interest>.33)look=Math.atan2(f.z,-f.x);
      }
      let dip=0;
      if(benthic&&f.alarm<.07){
        const sift=smoothstep(cos(impulse),.66,.97);
        y+=(-bottom+Math.max(.061,f.radius+.023)-y)*sift;
        dip=.31*sift;
      }
      if(fed&&f.alarm<.07){
        const gather=smoothstep((now-hole.fedFrom)/1000,-57+f.i*6,7+f.i*6);
        const angle=beat+f.i*2.4,radius=.18+.115*(f.i%3);
        x+=(radius*sin(angle)-x)*gather;
        z+=(radius*cos(angle)-z)*gather;
        y+=(-bottom+.078+.068*(1-kick)-y)*gather;
        dip=Math.max(dip,.34*gather*kick);
        if(gather>.65)look=Math.atan2(f.z,-f.x);
      }
      let limit=f.pace,rate=2.9;
      if(f.alarm>.06){
        const escape=f.alarm;
        x+=escape*f.escapeX*(1.65+.24*(f.i%3));
        z-=escape*(.91+.32*sin(f.seed));
        y+=escape*(benthic ? .065 : .25+.18*cos(f.seed));
        look=null;
        rate=4.2;
        limit+=Math.min(1,escape*3)*(1.12+.32*traits.aggression);
      }else if(Math.abs(f.x)>1.24)limit=Math.max(limit,.37);
      if(f.bolting){
        f.bolting=Math.max(0,f.bolting-dt);
        if(!f.bolting)f.readyAt=time+random(8,16);
      }
      move(f,x,clamp(y,-bottom+.07,-.14),z,rate,dt,look,limit,dip);
    }
    for(let i=0;i<lake.fish.length;i++){
      const f=lake.fish[i];
      if(f.readyAt||f.claimed||f.fish===occupied)continue;
      for(let j=0;j<i;j++){
        const other=lake.fish[j];
        if(!other.readyAt&&!other.claimed&&other.fish!==occupied)
          separate(f,other,probe?.member===f,probe?.member===other,dt);
      }
      if(lake.pike)separate(f,lake.pike,false,true,dt);
      if(food&&probe?.member!==f)clearHook(f,food.depth,occupied?.id==='pike' ? .23 : .081);
    }
    return lake;
  }
  function signals(hole,bottom,angle){
    const lake=holes.get(hole);
    if(!lake)return [];
    const marks=[];
    function mark(f){
      if(!f||f.readyAt||f.claimed||Math.hypot(f.x,f.z)>-f.y*Math.tan(angle*PI/360))return;
      marks.push({depth:Math.min(bottom,-f.y),mass:f.fish.massKg});
    }
    lake.fish.forEach(mark);mark(lake.pike);
    return marks;
  }
  return {update,resumePatrol,release,claim,missProbe,signals,get:hole=>holes.get(hole)};
}
