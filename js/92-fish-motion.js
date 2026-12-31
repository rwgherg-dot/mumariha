import * as T from 'three';
import { animateTail, createRemoteFishModel } from './06-fishing.js?v=swim1';
import { approachPoses, takePose, fightPose } from './93-fish-poses.js?v=swim1';

const {clamp,smoothstep,damp,lerp}=T.MathUtils;
const {sin,cos,PI}=Math;
const up=new T.Vector3(0,1,0);
const angleDiff=(to,from)=>Math.atan2(sin(to-from),cos(to-from));
const predators=new Set(['pike','perch','zander','berch','chub']);
const bottomFeeders=new Set(['burbot','bream','silver-bream','ruff','crucian','whitefish']);
const quick=new Set(['dace','perch','ruff','bleak','rudd']);
const highBody=new Set(['bream','silver-bream','crucian','rudd']);
const duration={hungry:2.2,aggressive:1.75,curious:3.3,cautious:3.6,
  selective:2.8,passive:4.2,bottom:3,chase:1.68};

class Pose {
  set(gap,arc,rise,look,pitch,bank,effort){
    this.gap=gap;this.arc=arc;this.rise=rise;this.look=look;
    this.pitch=pitch;this.bank=bank;this.effort=effort;
  }
}

// No random draws from the fishing simulation. Derive a repeatable sequence
// for this individual and rotate through all three variants before repeating.
function swimmer(scene,fish,detail){
  const traits=fish.temperament;
  const seed=Math.floor((traits.hunger*1777+traits.caution*113+traits.curiosity*691+
    traits.aggression*751+fish.massKg*89)*100);
  const model=createRemoteFishModel(fish);
  const rig=detail(model,fish.id);
  const group=new T.Group();
  group.add(model);scene.add(group);
  const length=fish.lengthCm*.01;
  const size=clamp(Math.pow(.31/length,.34),.66,1.35);
  return {
    fish,traits,group,rig,length,seed,side:fish.arrival?Math.sign(fish.arrival.x)||1:seed%2?1:-1,pose:new Pose(),
    tail:model.getObjectByName('tail'),girth:length*(highBody.has(fish.id) ? .18:fish.id==='burbot' ? .096 : .13),
    bottom:bottomFeeders.has(fish.id),predator:predators.has(fish.id),
    tempo:size*(quick.has(fish.id)?1.21:fish.id==='burbot' ? .77:1),
    state:'',variant:0,rounds:Object.create(null),clock:0,stroke:seed%6,breath:seed%4,
    yaw:0,pitch:0,bank:0,bend:0,effort : .2,gape:0,motion:0,initialized:false,
    depart:0,surging:false,escapeYaw:0,speed:0,
    mouth:new T.Vector3(),goal:new T.Vector3(),offset:new T.Vector3(),previousHook:new T.Vector3(),
    launch:null,
  };
}

function begin(a,state,at=0){
  a.clock=at;
  a.state=state;
  const turn=a.rounds[state]??0;
  a.variant=(a.seed+turn+state.charCodeAt(0))%3;
  a.rounds[state]=turn+1;
}

function character(a,s,first){
  const p=a.traits;
  if(!first){
    if(a.motion>.53&&p.prefersMotion)return 'chase';
    if(a.motion>.53&&!p.prefersMotion)return 'selective';
    if(a.bottom&&s.bottom-s.lineDepth<.31&&a.state!=='bottom')return 'bottom';
    if(p.prefersLive!==(s.bait.slot!=='lure')&&a.state!=='selective')return 'selective';
  }
  const attack=p.aggression+(a.predator ? .14:0);
  const hunger=p.hunger+((s.bait.slot!=='lure')===p.prefersLive ? .065:0);
  const best=Math.max(attack,hunger,p.caution,p.curiosity);
  if(best<.58)return 'passive';
  if(best===p.caution)return 'cautious';
  if(best===p.curiosity)return 'curious';
  return best===attack?'aggressive':'hungry';
}

function approach(a,s,dt){
  a.motion=damp(a.motion,clamp(s.motion*3+s.lift*.46,0,1),5,dt);
  if(!a.state){
    const first=character(a,s,true);
    begin(a,first,(s.approachAge*a.tempo/duration[first])%1);
  }
  a.clock+=dt*a.tempo/duration[a.state];
  const respond=a.motion>.62&&a.clock>.33&&a.state!=='chase'&&a.state!=='selective';
  if(a.clock>=1||respond)begin(a,character(a,s,false));
  const p=a.pose;
  approachPoses[a.state][a.variant](p,a.clock);
  // Curiosity follows the fish's own rhythm, independent of bite odds.
  const ready=.62*Math.max(0,sin(a.breath*.47+a.seed%11))**4;
  const entry=a.fish.arrival?0:1-smoothstep(s.approachAge,0,1.35);
  const unit=clamp(a.length,.21,.56);
  const interest=a.traits.prefersMotion?a.motion:1-a.motion;
  const scale=(1-.84*ready)*(1.08-.23*interest);
  p.gap=.014+1.23*entry+p.gap*unit*scale;
  p.arc=lerp(p.arc,.18,.81*ready)+.39*entry;
  p.rise=p.rise*unit*scale+(a.bottom?-.07 : .09)*entry;
  p.look*=scale;p.pitch*=scale;p.bank*=scale;
  p.effort=Math.max(p.effort,.36*entry);
  if(a.state==='chase')p.rise-=s.lift*.046;
  if(a.state==='selective')p.gap+=.08*a.motion*(1-ready);

}

// Quick peck, lifting nip or sideways tug. The rod registers a tap for
// 120 ms. The longer follow-through also reads on a low frame rate.
function tap(a,s){
  const p=a.pose,age=s.tapAge;
  const v=(a.seed+a.traits.taps)%3;
  const hit=1-smoothstep(age,.085,.18);
  const pull=sin(PI*smoothstep(age,.09,.55));
  p.gap=p.gap*(1-hit)+pull*(v===0 ? .105 : .055);
  p.rise=p.rise*(1-hit)+(v===1 ? .051:0)*pull;
  p.look+=v===2 ? .62*pull:0;
  p.pitch+=v===1 ? .24*pull:-.11*hit;
  p.bank+=v===2?-.31*pull : .11*pull;
  p.effort=Math.max(p.effort,.23+.56*pull);
  return hit;
}

function swim(a,dt,turn){
  const effort=a.effort;
  a.stroke+=dt*a.tempo*(2.7+16*effort);
  a.breath+=dt*(3.3+2.6*effort+3*a.fatigue);
  a.bend=damp(a.bend,clamp(turn*.083,-.42,.42),14,dt);
  // A turning fish bends towards the inside of the arc, even on a glide.
  const sweep=sin(a.stroke)+.13*sin(2*a.stroke+.6);
  const still=a.fish.id==='pike'?1-smoothstep(effort,.04,.32):0;
  const wave=(.016+.54*effort)*sweep*(1-.82*still);
  const angle=clamp(wave-a.bend,-.74,.74);
  animateTail(a.tail,angle);
  a.rig.breathe(a.breath,a.gape,effort,a.bend/.42,a.fatigue,a.stroke);
  a.group.rotation.set(a.bank,a.yaw-.092*wave,a.pitch+.008*sin(a.breath),'YZX');
}

// Residents and background schools use the same swimming rig as the
// close-up visitor. Each keeps its own breathing and tail phase.
export function createPatrol(scene,detail,fish,seed){
  const model=createRemoteFishModel(fish);
  const rig=detail(model,fish.id);
  scene.add(model);
  const length=fish.lengthCm ? fish.lengthCm*.01 : Math.max(.09,rig.nose*2);
  const a={group:model,rig,fish,tail:model.getObjectByName('tail'),tempo:clamp((.26/length)**.34,.62,1.34),
    stroke:seed,breath:seed*.63,fatigue:0,bend:0,effort:.09,bank:0,gape:0};
  function move(dt,x,y,z,yaw,pitch,burst=0,taste=0,lure=null){
    const pos=model.position,dx=x-pos.x,dy=y-pos.y,dz=z-pos.z;
    const first=a.yaw==null||dt<=0||Math.hypot(dx,dy,dz)>.7;
    const speed=first?0:Math.hypot(dx,dy,dz)/dt;
    // For schools use actual displacement including weaving, flight and
    // changes of depth. Residents supply the heading used by their steering.
    if(yaw==null)yaw=!first&&Math.hypot(dx,dz)>dt*.012?Math.atan2(-dz,dx):a.yaw??0;
    if(pitch==null)pitch=first?0:clamp(Math.atan2(dy,Math.hypot(dx,dz)+dt*.1),-.46,.46);
    const turn=first?0:clamp(angleDiff(yaw,a.yaw),-dt*9,dt*9);
    a.yaw=first?yaw:a.yaw+turn;
    a.pitch=first?pitch:damp(a.pitch,pitch,10,dt);
    const rate=first?0:turn/dt;
    const thrust=clamp(speed/(.43+2.35*length),0,1);
    const kick=Math.max(0,thrust-(a.thrust??0));
    a.thrust=thrust;
    const glide=.74+.26*sin(a.breath*.77+seed);
    a.effort=damp(a.effort,clamp(.015+thrust*glide+kick*.8+.48*burst+.043*Math.abs(rate),0,1),12,dt);
    a.gape=damp(a.gape,taste*.66,20,dt);
    a.bank=damp(a.bank,clamp(.072*rate,-.46,.46)+.026*sin(a.stroke)*a.effort,8,dt);
    pos.set(x,y,z);
    swim(a,dt,rate);
    avoidBait(a,lure,smoothstep(taste,.67,1));
  }
  function remove(){model.removeFromParent();rig.release();}
  return {model,move,remove};
}

// Rotate the whole fish about its lips. Until contact the mouth lags behind
// moving bait. When hooked, all body shakes pivot about the same point.
function follow(a,s,bait,bed,dt){
  const p=a.pose;
  let bite=0,open=0;
  if(s.run){
    const surge=a.surging?s.pull>.29||s.slip>.06:s.pull>.49||s.slip>.14;
    const state=s.energy<.34?'tired':surge?'surge':'fight';
    if(a.state!==state||a.clock>2.65)begin(a,state);
    a.clock+=dt;
    a.surging=surge;
    fightPose(p,s,a.variant,surge);
    p.effort=clamp(p.effort+.09*s.pull,0,1);
    bite=1;open=.29+.21*Math.abs(sin(s.phaseTime*9));
  }else if(s.taking){
    if(a.state!=='take')begin(a,'take');
    takePose(p,s.style,a.variant,s.phaseTime);
    bite=1;open=.29+.68*Math.exp(-s.phaseTime*6);
    if(s.style===2)open+=.27*sin(13*s.phaseTime)**2;
    open=open*(1-s.swallow)+.46*sin(PI*s.swallow);
    p.pitch+=.08*s.swallow;
  }else{
    approach(a,s,dt);
    if(s.tapAge<.55){bite=tap(a,s);open=bite*.75;}
    else open=0;
  }
  const snap=a.initialized?dt:1;
  a.fatigue=1-s.energy;
  a.gape=damp(a.gape,open,open>a.gape?42:15,snap);
  const rate=s.run?12:s.taking?16:6+a.tempo*2;
  const heading=(a.side===1?PI:0)+a.side*p.arc;
  let yaw=heading+a.side*p.look;
  const nose=Math.max(.02,a.rig.nose);
  const origin=a.fish.arrival;
  const joining=origin&&!s.taking&&!s.run?1-smoothstep(s.approachAge,0,1.12):0;
  a.goal.set(bait.x+a.side*p.gap*cos(p.arc),bait.y+p.rise,bait.z-p.gap*sin(p.arc));
  if(joining){
    // Patrol positions are body centres, while follow() steers the lips.
    a.offset.set(nose,a.rig.lip,0).applyAxisAngle(up,origin.yaw).add(origin);
    a.goal.lerp(a.offset,joining);
    yaw+=angleDiff(origin.yaw,yaw)*joining;
  }
  let travelPitch=p.pitch;
  if(s.run){
    const dx=bait.x-a.previousHook.x,dz=bait.z-a.previousHook.z;
    if(a.initialized&&Math.hypot(dx,dz)>dt*.04)a.course=Math.atan2(-dz,dx);
    yaw=(a.course??a.yaw)+p.look*(a.surging ? .43 : .7);
  }else if(!s.taking&&a.initialized&&bite<.3){
    const centre=a.group.position;
    const dx=a.goal.x-nose*cos(yaw)-centre.x,dz=a.goal.z+nose*sin(yaw)-centre.z;
    const distance=Math.hypot(dx,dz);
    // Steer on the approach. At close range the fish can scull backwards.
    const steer=smoothstep(distance,.06,.22)*(1-bite)*(1-joining);
    yaw+=angleDiff(Math.atan2(-dz,dx),yaw)*steer;
    travelPitch=lerp(p.pitch,clamp(Math.atan2(a.goal.y-a.mouth.y,distance+.04),-.52,.52),steer);
  }
  a.previousHook.copy(bait);
  const delta=angleDiff(yaw,a.yaw);
  const rotation=a.initialized?clamp(delta*(1-Math.exp(-rate*dt)),-dt*7.7,dt*7.7):delta;
  a.yaw+=rotation;
  a.bank=damp(a.bank,a.side*p.bank+clamp(delta*.16,-.21,.21),rate,snap);
  if(a.launch&&s.taking){
    // Retain the strike heading through contact, ease into the tug.
    const transition=smoothstep(s.phaseTime,0,.36);
    a.yaw+=angleDiff(a.impactYaw,a.yaw)*(1-transition);
    p.effort=lerp(.86,p.effort,transition);
  }
  if(s.swallow){
    const reach=clamp(a.length*.096,.009,.061)*s.swallow;
    a.goal.x+=reach*cos(a.yaw);a.goal.z-=reach*sin(a.yaw);
  }
  const floor=bed.height(a.goal.x,a.goal.z);
  a.goal.y=clamp(a.goal.y,floor+.008,-.023);
  const lag=a.traits.prefersMotion?10:5.7;
  const distance=a.mouth.distanceTo(a.goal);
  const demand=clamp(distance*lag/(.56+2*a.length),0,1);
  // Give the initial acceleration a strong stroke, then let the fish coast.
  const acceleration=Math.max(0,demand-a.speed);
  a.speed=damp(a.speed,demand,5,snap);
  const boost=s.run||s.taking||!a.initialized?0 : .46*acceleration+.15*a.speed;
  a.effort=damp(a.effort,clamp(p.effort+boost,0,1),12,snap);
  a.mouth.lerp(a.goal,lerp(1-Math.exp(-snap*lag),1,bite));
  // Lower the head, not the belly, to feed on the substrate.
  const cx=a.mouth.x-nose*cos(a.yaw),cz=a.mouth.z+nose*sin(a.yaw);
  const low=bed.height(cx,cz)+a.girth;
  const high=-a.girth;
  const bottomLimit=Math.asin(clamp((a.mouth.y-low-a.rig.lip)/nose,-.85,.85));
  const iceLimit=Math.asin(clamp((a.mouth.y-high-a.rig.lip)/nose,-.85,.85));
  a.pitch=clamp(damp(a.pitch,travelPitch,rate,snap),iceLimit,bottomLimit);
  swim(a,dt,a.initialized?rotation/Math.max(.001,dt):0);
  a.offset.set(a.rig.nose,a.rig.lip-a.gape*.008*a.length,0).applyQuaternion(a.group.quaternion);
  a.group.position.subVectors(a.mouth,a.offset);
  a.initialized=true;
}

// On an unanswered take the jaw closes first, then a short C-start turns
// the fish through 170 degrees relative to its last actual heading.
function leave(a,s,bed,dt){
  const pos=a.group.position;
  if(a.state!=='escape'){
    begin(a,'escape');
    a.swallowed=s.swallowed===a.fish;
    a.departYaw=a.yaw;
    const direction=cos(a.yaw)>=0?1:-1;
    a.escapeYaw=a.swallowed?a.yaw+direction*PI*170/180:
      (a.side===1?0:PI)+a.side*(a.variant===1?1.18 : .63);
    a.turnTime=clamp(.24+.18*a.length,.27,.43);
  }
  a.depart+=dt;
  const t=a.depart,peel=smoothstep(t,0,.47);
  const miss=!a.swallowed&&s.tapAge<.12;
  if(miss){
    a.gape=.65;swim(a,dt,0);
    return;
  }
  const v=a.variant;
  const lastYaw=a.yaw;
  const pivot=a.swallowed&&t<a.turnTime+.13;
  if(pivot){
    a.yaw=lerp(a.departYaw,a.escapeYaw,smoothstep(t,.045,a.turnTime+.045));
  }else{
    const course=a.escapeYaw+(a.swallowed ? .12*sin((t-a.turnTime)*3) :
      v===0 ? .61*sin(t*3)*Math.exp(-t):v===1 ? .18*sin(t*5) : .53*sin(t*6));
    a.yaw+=clamp(angleDiff(course,a.yaw)*(1-Math.exp(-7*dt)),-9*dt,9*dt);
  }
  const turn=(a.yaw-lastYaw)/Math.max(dt,.001);
  a.bank=damp(a.bank,clamp(turn*.084,-.56,.56),pivot?17:8,dt);
  a.pitch=damp(a.pitch,v===0 ? .35*(1-peel):v===1?-.22 : .25*sin(t*5),7,dt);
  a.gape=damp(a.gape,0,a.swallowed?32:13,dt);
  a.effort=damp(a.effort,v===2 ? .57+.34*cos(t*7) : .47+.52*Math.exp(-t),10,dt);
  const speed=a.swallowed?
    (.085+smoothstep(t,a.turnTime*.62,a.turnTime+.15)*clamp(.83+2.2*a.length,1.1,2.38)):
    (.24+peel*(v===2?1.38+.51*sin(t*7):1.72))*(1-.23*a.fatigue);
  pos.x+=dt*speed*cos(a.yaw);pos.z-=dt*speed*sin(a.yaw);
  pos.y=clamp(pos.y+dt*speed*sin(a.pitch),bed.height(pos.x,pos.z)+a.girth,-a.girth);
  swim(a,dt,turn);
}

// Nearest points of the moving lure and the fish's body axis. The forward
// end of the body capsule terminates at the lips, not at the model origin.
// All swimmers share this scratch space, including schools and departing fish.
const forward=new T.Vector3(),start=new T.Vector3(),between=new T.Vector3(),normal=new T.Vector3();
function avoidBait(a,lure,contact){
  if(!lure||contact>=.995)return;
  const pos=a.group.position,nose=a.rig.nose;
  const r=clamp(nose*(a.fish.id==='pike'?.205:.295),.012,.23);
  const reach=nose*1.92-r;
  if(pos.distanceToSquared(lure.center)>(nose*1.3+lure.half+lure.radius+.06)**2)return;
  forward.set(1,0,0).applyQuaternion(a.group.quaternion);
  start.copy(pos).addScaledVector(forward,nose-r);
  between.subVectors(start,lure.center);
  const dot=forward.dot(lure.axis);
  const u=between.dot(forward),v=between.dot(lure.axis);
  let body=clamp((u-dot*v)/Math.max(.00001,1-dot*dot),0,reach);
  const tackle=clamp(v-dot*body,-lure.half,lure.half);
  body=clamp(u-dot*tackle,0,reach);
  normal.copy(between).addScaledVector(forward,-body).addScaledVector(lure.axis,-tackle);
  const d=normal.length();
  const gap=r+lure.radius+.008-d;
  if(gap<=0)return;
  if(d<.0001)normal.copy(forward).negate();
  else normal.multiplyScalar(1/d);
  // When the lure falls onto the back, slide out to the nearer side.
  // Project both capsule radii onto the horizontal flank normal so the
  // belly stays off the substrate even if the spoon is directly overhead.
  if(normal.y<-.32){
    normal.set(-forward.z,0,forward.x).normalize();
    const side=between.dot(normal);
    if(side<0)normal.negate();
    const target=r+lure.radius+.008+lure.half*Math.abs(lure.axis.dot(normal));
    pos.addScaledVector(normal,Math.max(0,target-Math.abs(side))*(1-contact));
  }else pos.addScaledVector(normal,gap*(1-contact));
}

// Use the simulation's stationary pike for the whole watch. There is no
// progress ramp from "interested" to "about to bite" in this animation.
function ambush(a,s,bait,dt,bed){
  const hunter=s.neighborhood.pike;
  const yaw=hunter.yaw;
  const old=a.yaw;
  // Sculling corrections are small enough to preserve a fixed station.
  const attentive=hunter.leaving||hunter.speed>.14?0:1;
  const bearing=Math.atan2(hunter.z-bait.z,bait.x-hunter.x);
  const attention=clamp(angleDiff(bearing,yaw),-.15,.15)*attentive;
  a.yaw=a.initialized?old+angleDiff(yaw+attention,old)*(1-Math.exp(-7*dt)):yaw;
  a.fatigue=0;
  const watch=clamp((bait.y-hunter.y)*.45,-.18,.18)*attentive;
  a.pitch=damp(a.pitch,hunter.pitch+watch+.009*sin(a.breath*.57),4,dt);
  const rate=a.initialized?angleDiff(a.yaw,old)/Math.max(.001,dt):0;
  a.bank=damp(a.bank,clamp(rate*.092,-.21,.21),6,dt);
  a.gape=damp(a.gape,0,12,dt);
  const work=clamp(hunter.speed*1.53,.014,.65);
  const glide=.74+.26*sin(a.breath*.87);
  a.effort=damp(a.effort,work*glide,8,dt);
  if(!a.state)begin(a,'passive');
  swim(a,dt,rate);
  const floor=bed.height(hunter.x,hunter.z)+a.girth;
  a.group.position.set(hunter.x,clamp(hunter.y,floor,-a.girth),hunter.z);
  a.mouth.set(a.rig.nose,a.rig.lip,0).applyQuaternion(a.group.quaternion).add(a.group.position);
  a.previousHook.copy(bait);
  a.initialized=true;
}

// A short C-start: flex, accelerate, then close the jaws around the hook.
// Capture the actual last pose once so wobbling bait never tows the fish.
function rush(a,s,bait,dt,bed){
  if(!a.launch){
    a.launch=a.mouth.clone();
    a.launchYaw=a.yaw;a.launchPitch=a.pitch;
  }
  const t=s.rush,reach=smoothstep(t,.12,1),kick=sin(PI*t);
  const dx=bait.x-a.launch.x,dz=bait.z-a.launch.z;
  const turn=angleDiff(Math.atan2(-dz,dx),a.launchYaw);
  const targetPitch=clamp(Math.atan2(bait.y-a.launch.y,Math.hypot(dx,dz)+.001),-.67,.67);
  a.yaw=a.launchYaw+turn*smoothstep(t,0,.81);
  const x=lerp(a.launch.x,bait.x,reach),z=lerp(a.launch.z,bait.z,reach);
  const y=lerp(a.launch.y,bait.y,reach);
  const nose=Math.max(.02,a.rig.nose);
  const floor=bed.height(x-nose*cos(a.yaw),z+nose*sin(a.yaw))+a.girth;
  const maxPitch=Math.asin(clamp((y-floor-a.rig.lip)/nose,-.85,.85));
  const minPitch=Math.asin(clamp((y+a.girth-a.rig.lip)/nose,-.85,.85));
  a.pitch=clamp(lerp(a.launchPitch,targetPitch,reach),minPitch,maxPitch);
  a.bank=a.side*.16*kick;
  a.gape=smoothstep(t,.14,.8);
  a.effort=.28+.72*kick;
  a.stroke+=dt*9;
  swim(a,dt,-a.side*4.8*sin(t*PI*2));
  a.mouth.lerpVectors(a.launch,bait,reach);
  a.offset.set(a.rig.nose,a.rig.lip,0).applyQuaternion(a.group.quaternion);
  a.group.position.subVectors(a.mouth,a.offset);
}

export function createVisitor(scene,bed,detail){
  let active=null;
  function reset(){
    active?.group.removeFromParent();active?.rig.release();active=null;
  }
  function update(s,bait,dt,lure){
    if(s.landed){reset();return null;}
    const hunter=s.neighborhood?.pike;
    const candidate=s.fish??hunter?.fish;
    if(candidate&&active?.fish!==candidate){
      reset();active=swimmer(scene,candidate,detail);
    }
    if(!active)return null;
    if(candidate){
      const a=active;
      const pike=hunter?.fish===candidate&&!s.taking&&!s.run;
      if(!s.rush&&!s.taking&&!s.run)a.launch=null;
      if(pike&&(!s.rush||!a.initialized))ambush(a,s,bait,dt,bed);
      else if(!s.rush||!a.initialized)follow(a,s,bait,bed,dt);
      if(s.rush){
        rush(a,s,bait,dt,bed);
        a.impactYaw=a.yaw;
      }
      if(!s.taking&&!s.run){
        const contact=s.rush?smoothstep(s.rush,.63,1):1-smoothstep(s.tapAge,.085,.18);
        avoidBait(a,lure,contact);
        a.mouth.set(a.rig.nose,a.rig.lip,0).applyQuaternion(a.group.quaternion).add(a.group.position);
      }
    }
    else if(active.depart<3.6){
      leave(active,s,bed,dt);
      avoidBait(active,lure,0);
    }
    else reset();
    return active;
  }
  return {update,reset};
}
