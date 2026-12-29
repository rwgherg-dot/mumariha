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

function body(fish,i,bottom,entering){
  const direction=i%2?1:-1;
  const height=nearBed.has(fish.id)?random(.11,.23):random(.22,.56);
  return {fish,i,direction,seed:random(0,6.28),x:direction*(entering?2.45:random(.28,1.18)),
    height,y:-bottom+height,z:random(-.71,-.18),yaw:direction>0?PI:0,
    pitch:0,speed:0,taste:0,bolting:0,readyAt:0,claimed:false};
}

function move(f,x,y,z,rate,dt,look){
  const dx=x-f.x,dz=z-f.z;
  const speed=Math.hypot(dx,dz)*rate;
  const want=look??(speed>.025?Math.atan2(-dz,dx):f.yaw);
  f.yaw+=clamp(angleTo(f.yaw,want)*8,-7,7)*dt;
  f.pitch=damp(f.pitch,clamp((y-f.y)*2,-.44,.44),7,dt);
  f.speed=damp(f.speed,Math.min(1.7,speed),6,dt);
  const step=Math.min(1-Math.exp(-rate*dt),dt*1.6/Math.max(.001,Math.hypot(dx,dz)));
  f.x+=dx*step;f.z+=dz*step;
  f.y+=clamp(damp(f.y,y,rate,dt)-f.y,-dt*.86,dt*.86);
}

export function createHoleFish(smallFish,pikeFish){
  const holes=new WeakMap();
  let time=0;
  function site(hole,bottom){
    let lake=holes.get(hole);
    if(lake&&time-lake.last<85)return lake;
    lake={last:time,fish:[],pike:null,probe:null,scatter:0,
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
  function chase(lake,fish,bottom,depth){
    lake.probe=null;
    const pike=body(fish,Math.random()<.5?0:1,bottom,true);
    pike.visit=time;
    pike.height=clamp(bottom-depth+.2,.33,bottom-.34);
    pike.y=-bottom+pike.height;
    pike.until=time+random(36,52);
    pike.interest=Math.random();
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
  function claim(lake,rolled,drop){
    if(rolled.id==='pike')return lake.pike??chase(lake,rolled,drop.bottom,drop.depth);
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
      if(lake.huntIn<=0&&!occupied)chase(lake,pikeFish(),bottom,food.depth);
    }
    const pike=lake.pike;
    if(pike&&pike.fish!==occupied){
      const t=time-pike.visit,dir=pike.direction;
      pike.chasing=t<6;
      pike.leaving=time>pike.until;
      const y=-bottom+clamp(pike.height+.11*sin(t*.71),.15,bottom-.15);
      const x=pike.leaving?dir*3.6:dir*.76*cos(t*.57);
      move(pike,x,y,-.28-.31*sin(t*.57),1.85,dt);
      if(time>pike.until+2.6)lake.pike=null;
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
        look=f.direction>0?PI:0;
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
