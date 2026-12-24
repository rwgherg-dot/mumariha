import test from 'node:test';
import assert from 'node:assert/strict';
import {reclaimCandidate} from '../hole-lifecycle.js';
test('reclaims only old unattended holes, prioritising the oldest',()=>{
  const now=3600000,holes=[{x:0,z:0,snow:1},{x:30,z:0,snow:1},{x:90,z:0,snow:1},{x:120,z:0,snow:.2}];
  const touched=new WeakMap(holes.map((h,i)=>[h,now-[600000,900000,120000,500000][i]]));
  assert.equal(reclaimCandidate(holes,[],touched,now),1);
  assert.equal(reclaimCandidate(holes,[{pose:{x:30,z:0,action:{}}}],touched,now),0);
  assert.equal(reclaimCandidate(holes,[{pose:{x:30,z:0,action:{tipUps:[{x:0,z:0}]}}}],touched,now),-1);
  touched.set(holes[3],now-31*60000);
  assert.equal(reclaimCandidate(holes,[],touched,now),3);
});
