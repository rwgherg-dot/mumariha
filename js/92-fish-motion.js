import * as T from 'three';
import { animateTail, createRemoteFishModel } from './06-fishing.js?v=monitor1';
import { approachPoses, takePose, fightPose } from './93-fish-poses.js?v=1';
import { createFishDetail } from './94-fish-detail.js?v=1';

const {clamp,smoothstep,damp,lerp}=T.MathUtils;
const {sin,cos,PI}=Math;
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
    fish,traits,group,rig,length,seed,side:seed%2?1:-1,pose:new Pose(),
    tail:model.getObjectByName('tail'),girth:length*(highBody.has(fish.id) ? .18:fish.id==='burbot' ? .096 : .13),
    bottom:bottomFeeders.has(fish.id),predator:predators.has(fish.id),
    tempo:size*(quick.has(fish.id)?1.21:fish.id==='burbot' ? .77:1),
    state:'',variant:0,rounds:Object.create(null),clock:0,stroke:seed%6,breath:seed%4,
    yaw:0,pitch:0,bank:0,bend:0,effort : .2,gape:0,motion:0,initialized:false,
    depart:0,surging:false,escapeYaw:0,speed:0,
    mouth:new T.Vector3(),goal:new T.Vector3(),offset:new T.Vector3(),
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
  // Before each possible tap the fish moves in to inspect. Whether it
  // actually touches the hook comes exclusively from the nod simulation.
  const progress=s.progress;
  const closeAt=at=>1-smoothstep(Math.abs(progress-at),.002,.036);
  const ready=Math.max(closeAt(.73),closeAt(.91),smoothstep(progress,.95,1));
  const entry=a.fish.arrival?0:1-smoothstep(progress,.57,.731);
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
  a.stroke+=dt*a.tempo*(4.4+14*effort);
  a.breath+=dt*(3.3+2.6*effort+3*a.fatigue);
  a.bend=damp(a.bend,clamp(turn*.105,-.38,.38),10,dt);
  // A turning fish bends towards the inside of the arc, even on a glide.
  const sweep=sin(a.stroke)+.13*sin(2*a.stroke+.6);
  const wave=(.054+.51*effort)*sweep;
  const angle=clamp(wave+a.bend,-.74,.74);
  animateTail(a.tail,angle);
  a.rig.breathe(a.breath,a.gape,effort,a.bend/.38,a.fatigue,a.stroke);
  a.group.rotation.set(a.bank,a.yaw-.135*wave,a.pitch+.012*sin(a.breath),'YZX');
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
  }else{
    approach(a,s,dt);
    if(s.tapAge<.55){bite=tap(a,s);open=bite*.75;}
    else open=.35*smoothstep(s.progress,.975,1);
  }
  const snap=a.initialized?dt:1;
  a.fatigue=1-s.energy;
  a.gape=damp(a.gape,open,open>a.gape?42:15,snap);
  const rate=s.run?12:s.taking?16:6+a.tempo*2;
  const heading=(a.side===1?PI:0)+a.side*p.arc;
  let yaw=heading+a.side*p.look;
  if(s.run){
    // Align with the orbit of the actual hooked fish, including reversals.
    const radial=Math.atan2(-bait.z,bait.x);
    yaw=radial+Math.sign(s.turn)*(a.surging?1.06:1.93)+p.look;
  }
  const origin=a.fish.arrival;
  const joining=origin&&!s.taking&&!s.run?(1-smoothstep(s.approachAge,0,1.3))*(1-smoothstep(s.progress,.57,.72)):0;
  if(joining)yaw+=angleDiff(origin.yaw,yaw)*joining;
  const delta=angleDiff(yaw,a.yaw);
  const rotation=a.initialized?clamp(delta*(1-Math.exp(-rate*dt)),-dt*7.7,dt*7.7):delta;
  a.yaw+=rotation;
  a.bank=damp(a.bank,a.side*p.bank+clamp(delta*.16,-.21,.21),rate,snap);
  a.goal.set(bait.x+a.side*p.gap*cos(p.arc),bait.y+p.rise,bait.z-p.gap*sin(p.arc));
  if(joining)a.goal.lerp(origin,joining);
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
  const nose=Math.max(.02,a.rig.nose);
  const cx=a.mouth.x-nose*cos(a.yaw),cz=a.mouth.z+nose*sin(a.yaw);
  const low=bed.height(cx,cz)+a.girth;
  const high=-a.girth;
  const bottomLimit=Math.asin(clamp((a.mouth.y-low-a.rig.lip)/nose,-.85,.85));
  const iceLimit=Math.asin(clamp((a.mouth.y-high-a.rig.lip)/nose,-.85,.85));
  a.pitch=clamp(damp(a.pitch,p.pitch,rate,snap),iceLimit,bottomLimit);
  swim(a,dt,a.initialized?rotation/Math.max(.001,dt):0);
  a.offset.set(a.rig.nose,a.rig.lip-a.gape*.008*a.length,0).applyQuaternion(a.group.quaternion);
  a.group.position.subVectors(a.mouth,a.offset);
  a.initialized=true;
}

// A missed strike, dropped bait and a thrown hook all leave a swimming
// fish in the frame. Integrate along its heading instead of sliding it away.
function leave(a,s,bed,dt){
  const pos=a.group.position;
  if(!a.depart){
    begin(a,'escape');
    a.escapeYaw=(a.side===1?0:PI)+a.side*(a.variant===1?1.18 : .63);
  }
  a.depart+=dt;
  const t=a.depart,peel=smoothstep(t,0,.47);
  const miss=s.tapAge<.12;
  if(miss){
    a.gape=.65;swim(a,dt,0);
    return;
  }
  const v=a.variant;
  const course=a.escapeYaw+(v===0 ? .61*sin(t*3)*Math.exp(-t):v===1 ? .18*sin(t*5) : .53*sin(t*6));
  const delta=angleDiff(course,a.yaw);
  const turn=clamp(delta*7,-9,9);
  a.yaw+=turn*dt;
  a.bank=damp(a.bank,clamp(turn*.084,-.56,.56),8,dt);
  a.pitch=damp(a.pitch,v===0 ? .35*(1-peel):v===1?-.22 : .25*sin(t*5),7,dt);
  a.gape=damp(a.gape,0,13,dt);
  a.effort=damp(a.effort,v===2 ? .57+.34*cos(t*7) : .47+.52*Math.exp(-t),10,dt);
  const speed=(.24+peel*(v===2?1.38+.51*sin(t*7):1.72))*(1-.23*a.fatigue);
  pos.x+=dt*speed*cos(a.yaw);pos.z-=dt*speed*sin(a.yaw);
  pos.y=clamp(pos.y+dt*speed*sin(a.pitch),bed.height(pos.x,pos.z)+a.girth,-a.girth);
  swim(a,dt,turn);
}

export function createVisitor(scene,bed){
  const detail=createFishDetail();
  let active=null;
  function reset(){
    active?.group.removeFromParent();active=null;
  }
  function update(s,bait,dt){
    if(s.landed){reset();return null;}
    if(s.fish&&active?.fish!==s.fish){
      reset();active=swimmer(scene,s.fish,detail);
    }
    if(!active)return null;
    if(!s.fish&&active.fish===s.neighborhood?.pike?.fish){
      reset();return null;
    }
    if(s.fish)follow(active,s,bait,bed,dt);
    else if(active.depart<3.6)leave(active,s,bed,dt);
    else reset();
    return active;
  }
  return {update,reset};
}
