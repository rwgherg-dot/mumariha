import test from 'node:test';
import assert from 'node:assert/strict';
import { createDrop } from '../js/38-line.js';

for (const fps of [30,60,120]) {
  test('sound bottom, adjust depth and jig at '+fps+' fps',()=>{
    const line=createDrop(4,{lure:{shape:'balance'}},'jig',1,.1);
    const step=(lift=0)=>line.step(1/fps,lift);
    const stages=new Set();
    for(let i=0;i<8*fps && !line.ready;i++){
      step();
      stages.add(line.stage);
      if(line.stage==='bottom') assert.equal(line.depth,4);
    }
    assert.deepEqual([...stages],['lowering','bottom','raising','settling','ready']);
    assert.ok(Math.abs(line.depth-3.9)<.03);
    line.clearance=.3;
    step();
    assert.equal(line.stage,'raising');
    assert.equal(line.ready,false);
    for(let i=0;i<fps;i++) step();
    assert.equal(line.ready,true);
    for(let i=0;i<fps;i++){
      step(.67);
      assert.equal(line.ready,true);
      assert.ok(Math.abs(line.spool)<.001);
    }
    assert.ok(Math.abs(line.depth-(3.7-.34*.67))<.01);
    line.clearance=0;
    step();
    assert.equal(line.stage,'lowering');
    for(let i=0;i<2*fps;i++) step();
    assert.equal(line.depth,4);
    assert.equal(line.ready,true);
  });
}
