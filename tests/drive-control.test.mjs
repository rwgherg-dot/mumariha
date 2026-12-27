import test from 'node:test';
import assert from 'node:assert/strict';
import {createDriveState,stepDrive,steeringRate,approachSteering,MAX_SPEED} from '../js/59-snowmobile-dynamics.js';

function run(speed,throttle,hz,surface={},duration=2){
  const state={...createDriveState(),speed,power:throttle};
  for(let i=0;i<hz*duration;i++) stepDrive(state,1/hz,{throttle},surface);
  return state.speed;
}
test('small joystick input cannot cancel drag, including at the speed limit',()=>{
  for(const ice of [true,false])for(const speed of [15,MAX_SPEED,-4.1]){
    const drift=run(speed,0,60,{ice});
    const partial=run(speed,.03*Math.sign(speed),60,{ice});
    assert.ok(Math.abs(drift)<Math.abs(partial));
    assert.ok(Math.abs(partial)<Math.abs(speed));
    assert.ok(Math.abs(run(speed,.03*Math.sign(speed),30,{ice})-partial)<.01);
  }
  assert.equal(run(0,.02,60),0);
  assert.equal(run(0,1,60,{},12),MAX_SPEED);
});
test('reverse through zero waits for the transmission, even at creeping speed',()=>{
  const state={...createDriveState(),speed:.045,power:1};
  const tick=()=>stepDrive(state,1/60,{throttle:-1});
  tick(); assert.equal(state.speed,0);assert.equal(state.power,0);
  for(let i=0;i<12;i++)tick();
  assert.equal(state.speed,0);
  for(let i=0;i<15;i++)tick();
  assert.ok(state.speed<0);
});
test('single ski has a tighter parking turn and remains stable at speed',()=>{
  const yaw=(v,single)=>steeringRate(approachSteering(0,1,v,1,single),v,0,1,single);
  assert.ok(yaw(2,true)>yaw(2,false));
  for(const single of [false,true]){
    assert.equal(yaw(-2,single),-yaw(2,single));
    for(const v of [6,10,15,25,55])assert.ok(yaw(v,single)*v<=8+.2*v+1e-6);
  }
});
