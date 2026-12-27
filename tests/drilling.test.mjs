import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrillMinigame} from '../js/07-drilling.js';

for(const fps of [30,60,120]){
  test('auger cuts by rotation, stops and restarts at '+fps+' fps',()=>{
    const events=[];
    const drill=createDrillMinigame({audio:{
      startDrill:()=>events.push('start'),stopDrill:()=>events.push('stop')
    }});
    const hold=n=>{
      for(let i=0;i<n;i++){
        drill.tap(6/fps);
        drill.update(1/fps);
      }
    };
    hold(fps);
    const first=drill.state;
    assert.ok(Math.abs(first.angle-14*.84)<1e-8);
    drill.update(.5);
    assert.equal(drill.state.speed,0);
    assert.equal(drill.state.progress,first.progress);
    hold(1);
    assert.ok(drill.state.speed>0 && drill.state.speed<first.speed);
    hold(fps-1);
    assert.ok(Math.abs(drill.state.progress-2*first.progress)<1e-8);
    hold(5*fps);
    assert.equal(drill.state.angle,84);
    assert.equal(drill.state.done,true);
    assert.deepEqual(events,['start','stop','start','stop']);
    drill.reset();
    assert.equal(drill.state.progress,0);
    assert.equal(drill.state.done,false);
  });
}

test('sound and spray follow cutting speed, with no residual cutting after release',()=>{
  const samples=[];
  const drill=createDrillMinigame({audio:{
    startDrill:s=>samples.push(s),updateDrill:s=>samples.push(s)
  }});
  for(let i=0;i<24;i++){
    drill.tap(.1);
    drill.update(1/60);
    assert.ok(Math.abs(drill.state.cuttingRate-Math.min(1,(i+1)/19.2))<1e-8);
  }
  assert.equal(samples.length,24);
  assert.ok(samples[0].intensity<samples.at(-1).intensity);
  assert.ok(samples[0].rate<samples.at(-1).rate);
  drill.update(1/60);
  assert.equal(drill.state.cuttingRate,0);
  assert.equal(samples.length,24);
});
import {createRosterInterpolator} from '../js/25-network-motion.js';

test('other anglers stop throwing chips on pause and never wind backwards at breakthrough',()=>{
  const tracks=createRosterInterpolator({delay:0});
  const push=(time,progress,phase='drilling')=>tracks.push([{
    id:'angler',x:0,y:0,z:0,yaw:0,phase,drillProgress:progress,drillAngle:progress*84
  }],time);
  push(0,.9);
  push(120,.92);
  push(240,.92);
  push(360,0,'idle');
  assert.ok(tracks.sample(60)[0].cuttingRate>.99);
  assert.equal(tracks.sample(180)[0].cuttingRate,0);
  const last=tracks.sample(300)[0];
  assert.equal(last.drillProgress,.92);
  assert.equal(last.drillAngle,.92*84);
  assert.equal(tracks.sample(360)[0].phase,'idle');
});
