import test from 'node:test';
import assert from 'node:assert/strict';
import {fightMotion,fightPressure,failureText} from '../js/38-line.js';

const fish={id:'pike',massKg:2,strength:1,liftRate:.49,surgePeriod:3};

for(const fps of [30,60,120]){
  test('crossing the ice threshold during a run preserves the recovery at '+fps+' fps',t=>{
    t.mock.method(Math,'random',()=>.5);
    const step=fightMotion(fish,null,5);
    let peak=false,ended=false;
    for(let i=0;i<2.4*fps;i++){
      const {pull}=step(1/fps,peak?1:1.3,!peak||ended);
      if(pull>.9) peak=true;
      if(peak && pull<.25) ended=true;
      if(ended) assert.ok(pull<.25,'unexpected second run immediately under ice');
    }
    assert.ok(ended);
  });
}

test('weak components warn even when ordinary line tension is safe',()=>{
  for(const part of ['hook','reel','rod','line']){
    const loads={rod:.4,line:.6,reel:.5,hook:.7,[part]:.96};
    const warning=fightPressure(.6,loads,.88);
    assert.equal(warning.high,true);
    assert.equal(warning.part,part);
    assert.ok(warning.excess<0);
    loads[part]=1.2;
    const failure=fightPressure(.6,loads,.88);
    assert.ok(failure.excess>0);
    assert.equal(failure.part,part);
    assert.ok(failureText[part]);
  }
});

test('tip-up overload does not report a missing rod, normal tension can still break line',()=>{
  const loads={rod:1.2,reel:1.2,line:1.2,hook:0};
  assert.equal(fightPressure(.7,loads,.84,true).part,'tipUp');
  assert.equal(fightPressure(.9,{...loads,rod:.2,reel:.2,line:.2},.84,true).part,'line');
  assert.equal(fightPressure(.2,{line:.1},.84).high,false);
});
