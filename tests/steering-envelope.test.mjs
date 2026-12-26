import test from 'node:test';
import assert from 'node:assert/strict';
import {approachSteering,steeringLimit,steeringRate} from '../js/59-snowmobile-dynamics.js';
import {skiYaw} from '../js/60-snowmobile-contact.js';

test('full-lock input from a remote snapshot follows actual local ski travel',()=>{
  for(const v of [0,1,4,5,10,12.5,70/3.6,100/3.6,130/3.6,200/3.6]){
    const angle=approachSteering(0,1,v,1);
    const limit=steeringLimit(v);
    assert.equal(angle,limit);
    const expected=v*Math.tan(-(skiYaw(angle,1)+skiYaw(angle,-1))/2)/1.42;
    assert.equal(steeringRate(1,v),expected);
    assert.equal(steeringRate(-1,v),-expected);
    assert.equal(steeringRate(1,-v),-expected);
    assert.ok(Math.abs(steeringRate(1,v,Math.PI/2))<1e-9);
    assert.equal(steeringRate(angle/2,v),v*Math.tan(-(skiYaw(angle/2,1)+skiYaw(angle/2,-1))/2)/1.42);
  }
});

test('faster machines progressively open the turning radius on ice',()=>{
  let previous=Infinity;
  for(let speed=5;speed<=56;speed+=.25){
    const yaw=steeringRate(1,speed,0,.73);
    assert.ok(yaw>0&&yaw<previous);
    previous=yaw;
  }
});
