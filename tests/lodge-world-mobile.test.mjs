import test from 'node:test';
import {inspectLodgeWorld} from './support/lodge-world-fixture.mjs';
import {assertLodgeWorld} from './support/assert-lodge-world.mjs';

test('complete real game world: lodge in mobile mode',async()=>{
  const result=await inspectLodgeWorld(true);
  if(process.env.LODGE_AUDIT)console.log(JSON.stringify(result));
  assertLodgeWorld(result);
});
