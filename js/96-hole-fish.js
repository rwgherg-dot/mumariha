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
  const height=nearBed.has(fish.id)?random(.11,.23):random(.22,.56);
  return {fish,i,direction,seed:random(0,6.28),x:direction*(entering?2.45:random(.28,1.18)),
    height,y:-bottom+height,z:random(-.71,-.18),yaw:direction>0?PI:0,
    pitch:0,speed:0,taste:0,bolting:0,readyAt:0,claimed:false};
}

function move(f,x,y,z,rate,dt,look,limit=1.6){
  const dx=x-f.x,dz=z-f.z;
  const distance=Math.hypot(dx,dz);
  const course=distance>.008?Math.atan2(-dz,dx):f.yaw;
  // Brake into a turn before accelerating. Only the last few cm at a
  // stationary target can be covered by sculling backwards or sideways.
  const hover=look==null?0:f.fish.id==='pike'?1-smoothstep(distance,.24,.50):1-smoothstep(distance,.045,.18);
  const desired=course+hover*angleTo(course,look??course);
  const yawRate=f.bolting||f.taste>.12?11:f.fish.id==='pike'?1.45:7.8;
  const turn=clamp(angleTo(f.yaw,desired)*(1-Math.exp(-12*dt)),-yawRate*dt,yawRate*dt);
  f.yaw+=turn;
  const aligned=Math.max(0,cos(course-f.yaw));
  const step=Math.min(distance*(1-Math.exp(-rate*dt)),dt*limit);
  const forward=step*aligned*(1-hover),trim=step*hover/Math.max(.001,distance);
  f.x+=cos(f.yaw)*forward+dx*trim;
  f.z+=-sin(f.yaw)*forward+dz*trim;
  const vertical=dt*(f.fish.id==='pike'&&!f.leaving?.14:.86);
  const dy=clamp(damp(f.y,y,rate,dt)-f.y,-vertical,vertical);
  f.y+=dy;
  const travel=forward+step*hover;
  f.speed=damp(f.speed,Math.hypot(travel,dy)/Math.max(.001,dt),8,dt);
  f.pitch=damp(f.pitch,clamp(Math.atan2(dy,travel+dt*.19),-.52,.52),8,dt);
}

export function createHoleFish(smallFish,pikeFish){
  const holes=new WeakMap();
  let time=0;
  function site(hole,bottom){
    let lake=holes.get(hole);
    if(lake&&time-lake.last<85)return lake;
    lake={snag:snagAt(hole.position,bottom),last:time,fish:[],pike:null,probe:null,scatter:0,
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
      const gap=.19+.16*(1-drive)+.075*pike.interest+.057*pike.station-.11*check;
      const arc=.17+.16*pike.station+.045*sin(t*.71+pike.seed)+.26*active*sin(.59*t);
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
        pike.height=damp(pike.height,bottom-food.depth+.065,.65,dt);
      }
      const y=-bottom+clamp(pike.height+.006*sin(t*.86)+.022*pike.station,
        .07+.105*length,bottom-.15);
      const d=Math.hypot(pike.x-x,pike.z-z);
      const watch=Math.atan2(pike.z,-pike.x);
      if(pike.leaving)move(pike,dir*4.8,y,-1.7,2.1,dt,null,1.52);
      else {
        const cruise=.17+.105*drive+.25*active;
        const trim=.028+.032*drive+.089*active+.088*check;
        move(pike,x,y,z,1.06+check,dt,watch,trim+(cruise-trim)*smoothstep(d,.08,.47));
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
        lake.probe={member,start:time,bites:Math.random()<chance,tapped:false};
        lake.lastProbe=member.i;
      }
      lake.nextProbe=time+random(3.2,6.1);
    }
    const probe=lake.probe;
    if(probe){
      const t=time-probe.start;
      if(t>=1.38&&probe.bites&&!probe.tapped){
        probe.tapped=true;
        food.tap();
      }
      if(t>2.42)lake.probe=null;
    }
    for(const f of lake.fish){
      if(f.fish===occupied)continue;
      if(f.readyAt){
        if(time<f.readyAt)continue;
        const fish=smallFish();
        if(!fish)continue;
        Object.assign(f,body(fish,f.i,bottom,true));
      }
      const beat=time*(.61+.042*f.i)+f.seed;
      const radius=.37+.1*(f.i%4);
      const escape=f.bolting>0?1:lake.scatter;
      // Only a few fish follow a change of fishing depth. Bottom feeders
      // stay on the substrate and the others keep their own cruising depth.
      const follows=nearSurface.has(f.fish.id)||(!nearBed.has(f.fish.id)&&f.fish.temperament.curiosity>.65);
      const height=food&&follows?bottom-food.depth+.48*f.height:f.height;
      let y=clamp(-bottom+height+.083*sin(beat),-bottom+.08,-.14);
      let x=radius*sin(beat)+.14*f.direction;
      let z=-.34-.18*cos(beat)-.077*(f.i%3);
      let look;
      if(hole.fedUntil>performance.now()&&escape<.01&&!['pike','zander','burbot'].includes(f.fish.id)){
        const gather=smoothstep((performance.now()-hole.fedFrom)/1000,-57+f.i*6,7+f.i*6);
        x+=(.23*sin(beat)-x)*gather;
        z+=(.24*cos(beat)-z)*gather;
        y+=(-bottom+.10+.048*(1+sin(beat*4))-y)*gather;
        if(gather>.65)look=Math.atan2(z,-x);
      }
      if(escape>.01){
        x+=escape*f.direction*(1.85+.22*(f.i%3));z-=escape*1.13;
        y=Math.min(-.16,y+.35*escape);
      }
      if(f.bolting){
        f.bolting=Math.max(0,f.bolting-dt);
        if(!f.bolting)f.readyAt=time+random(8,16);
      }
      f.taste=0;
      if(probe?.member===f){
        const age=time-probe.start;
        const inRange=smoothstep(age,0,1.23)*(1-smoothstep(age,1.53,2.38));
        const forward=.005*f.fish.lengthCm+(probe.bites?0:.17);
        x+=(f.direction*forward-x)*inRange;
        y+=(-food.depth-y)*inRange;
        z*=1-inRange;
        if(inRange>.52)look=f.direction>0?PI:0;
        f.taste=inRange*(probe.bites?1:.22);
      }
      move(f,x,y,z,probe?.member===f?9:escape>.1?4:3,dt,look);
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
