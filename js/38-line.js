// All distances in metres. Only the part of the rig below the ice is simulated here.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, rate, dt) => v + (target-v)*(1-Math.exp(-rate*dt));

export function lineDiameter(line) {
  return line?.diameter ?? ({'mono-010':.10, 'mono-014':.14, 'mono-020':.20}[line?.id] ?? .1);
}

export function createDrop(bottom, rig, bait, mass, clearance) {
  const diameter = lineDiameter(rig?.line);
  const shape = bait === 'jig' ? rig?.lure?.shape : bait;
  const drag = shape === 'balance' ? 1.65 : shape === 'spoon' ? 1.4 : shape === 'minnow' ? 1.8 : 1;
  const totalMass=mass;
  const speed = clamp(1.05*Math.sqrt(totalMass)/drag,.22,2.1);
  const stroke = shape === 'balance' ? .34 : shape === 'spoon' ? .26 : shape === 'minnow' ? .09 : .16;
  let velocity=0, touched=false, settle=0, paidOut=0;
  const s = {
    bottom, depth:0, clearance:clamp(clearance,0,bottom-.4), ready:false, stage:'lowering',
    load:0, spool:0, movement:0, slack:0,
    step(dt, lift) {
      // Sound the bottom once per cast, pause on contact, then take up the slack.
      const offset = touched && settle<=0 ? s.clearance + stroke*lift : 0;
      const target = Math.max(.32,bottom-offset);
      const old=s.depth;
      const terminal = speed / (1 + diameter*s.depth*.28);
      const count=Math.max(1,Math.ceil(dt*90)), h=dt/count;
      for(let i=0;i<count;i++){
        const error=target-s.depth;
        const desired=clamp(error*16,-1.55,terminal);
        velocity=approach(velocity,desired,desired<0?23:12,h);
        s.depth=clamp(s.depth+velocity*h,0,bottom);
        if(s.depth>=bottom-.002 && target===bottom) {
          if(!touched) {touched=true;settle=.45;}
          s.depth=bottom;
          velocity=0;
        }
        settle=Math.max(0,settle-h);
      }
      const running=(s.depth-old)/Math.max(.001,dt);
      // Wrist action moves the rod without unwinding the reel.
      const nextLine=touched && settle<=0
        ? paidOut+clamp(bottom-s.clearance-paidOut,-1.55*dt,terminal*dt)
        : s.depth;
      s.spool=approach(s.spool,(nextLine-paidOut)/Math.max(dt,.001),15,dt);
      paidOut=nextLine;
      s.movement=approach(s.movement,Math.abs(running),6,dt);
      const onBottom=clamp(1-(bottom-s.depth)/.025,0,1);
      const falling=clamp(running/terminal,0,1);
      s.slack=approach(s.slack,Math.max(onBottom*.91,falling*.74),20,dt);
      s.load=approach(s.load,(1-s.slack)*clamp(s.depth/.15,0,1),24,dt);
      // Wrist strokes move the lure without changing the working length of line.
      const remaining=bottom-s.clearance-paidOut;
      const atLevel=Math.abs(remaining)<.005 && (s.ready || Math.abs(target-s.depth)<.03);
      s.ready=touched && settle<=0 && atLevel;
      s.stage=!touched ? 'lowering' : settle>0 ? 'bottom' : s.ready ? 'ready'
        : Math.abs(remaining)<.005 ? 'settling' : remaining<0 ? 'raising' : 'lowering';
    },
  };
  return s;
}

export function fightMotion(species, line, holeDepth, reelSpeed=1, clean=false) {
  const power = clamp(Math.sqrt(species.massKg),.35,3.8);
  const gauge = lineDiameter(line);
  const predator = ['pike','zander','berch','chub'].includes(species.id);
  const bottomFish = ['bream','silver-bream','burbot','ruff'].includes(species.id);
  const aggression=species.temperament?.aggression??.5;
  const drive=(predator?1.16:bottomFish?.84:1)*(.84+.32*aggression);
  const quick=['perch','ruff','dace','bleak'].includes(species.id);
  let energy=clean ? .88 : 1, pulse=0, turn=0, direction=Math.random()<.5?-1:1;
  let rest=(clean ? .87 : .34)+Math.random()*.43, duration=1, lastRun=false;
  let yielded=false, recovery=0, pair=false;
  return function step(dt,depth,reeling) {
    const near=depth<1.1;
    recovery=Math.max(0,recovery-dt);
    // A run already underway at the ice counts as the final surge.
    if(near && !lastRun && energy>.13) {
      if(!pulse && recovery===0) rest=0;
      lastRun=true;
    }
    if(rest>0)rest=Math.max(0,rest-dt);
    if(rest===0 && pulse<=0) {
      duration=quick ? .42+Math.random()*.28 : bottomFish ? 1.12+Math.random()*.64 : .77+Math.random()*.45;
      yielded=false;
      pulse=duration;direction*=-1;
    }
    const burst=Math.sin(Math.PI*pulse/duration)**2;
    // Yield during a surge, then take up the line as the fish turns.
    if(!yielded && !reeling && burst>.62) {
      yielded=true;
      energy=Math.max(0,energy-.085);
    }
    pulse=Math.max(0,pulse-dt);
    if(!pulse && rest===0) {
      pair=quick && !pair && !yielded && Math.random()<.54;
      rest=pair ? .17 : (.64+Math.random()*1.45)*species.surgePeriod/2.5*(1.22-.44*aggression)*(1.55-.55*energy);
      if(yielded) {
        rest=Math.max(1.05,rest);
        recovery=.95;
      }
    }
    energy=clamp(energy+dt*((reeling?-.052:.018)-burst*(.15+.09*aggression))/(1+.42*power),0,1);
    const pull=(.18+.82*burst)*species.strength*(.32+.68*energy)*(.8+.18*power)*drive;
    const load=clamp((.81+.21*power)*(.10/gauge)**.32,.68,1.52);
    const target=reeling ? .43+.11*load+.60*pull*load:.14+.33*pull;
    turn=approach(turn,direction*(.58+pull*2.35),5,dt);
    const gain=(recovery>0 ? 1.42 : 1)*(species.massKg<.8?1.25:1)*reelSpeed*species.liftRate*clamp(1.29-.92*pull-.065*power,.11,1.12);
    const dive=(.055+pull*.22)*(bottomFish?1.38:1);
    const run=predator && energy>.38 ? Math.max(0,burst-.62)*.72 : 0;
    const change=reeling ? -gain+run : dive+run;
    return {pull,target,turn,energy,depth:Math.min(holeDepth-.04,depth+dt*change)};
  };
}

// Compare component ratings with the line tension limit on the same scale.
export function fightPressure(tension, loads, limit, tipUp=false) {
  let part='line', peak=0;
  for (const [key,ratio] of Object.entries(loads)) {
    if (ratio>peak) {
      peak=ratio;
      part=tipUp?'tipUp':key;
    }
  }
  const excess=Math.max(tension-limit,(peak-1)*.4);
  const critical=peak>1 || (peak>=.95 && tension<limit);
  return {excess, part:critical?part:'line', high:peak>=.95 || tension>=limit-.05};
}

export const failureText={
  hook:'Крючок не выдержал нагрузки, рыба сорвалась',
  rod:'Перегрузка удилища, рыба сорвалась',
  reel:'Перегрузка катушки, рыба сорвалась',
  line:'Леска оборвалась от натяжения',
  tipUp:'Снасть жерлицы не выдержала нагрузки, рыба сорвалась',
};
