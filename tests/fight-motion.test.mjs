import test from 'node:test';
import assert from 'node:assert/strict';
import {fightMotion} from '../js/38-line.js';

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
