import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuth} from '../auth.js';
import {starterProfile,ensureProfile} from '../starter-profile.js';

test('registration creates a server-owned starter in the same SQL statement',async()=>{
  const records=[];
  const pool={async query(sql,params){records.push({sql,params});return {rows:sql.includes('new_player')?[{id:'42',name:'New fisher'}]:[]};}};
  const auth=createAuth(pool);
  const result=await auth.register('New fisher','UniquePassword123');
  assert.equal(result.player.id,'42');
  const registration=records[0];
  assert.match(registration.sql,/INSERT INTO player_profiles/);
  assert.match(registration.sql,/SELECT id, 1, \$4::jsonb FROM new_player/);
  assert.deepEqual(registration.params[3],starterProfile());
  assert.equal(registration.params[3].market.cash,0);
  assert.deepEqual(registration.params[3].market.owned,[]);
  assert.equal(registration.params[3].market.equipped.rod,'U1');
});

test('legacy profile creation only inserts a fresh starter and cannot overwrite existing progress',async()=>{
  const calls=[];
  const pool={async query(sql,params){calls.push({sql,params});return {rows:[]};}};
  const first=starterProfile();first.market.cash=1e9;first.market.owned.push('mebaru');
  await ensureProfile(pool,'12');
  await ensureProfile(pool,'13');
  for(const {sql,params} of calls){
    assert.match(sql,/ON CONFLICT \(player_id\) DO NOTHING/);
    assert.equal(params[1].market.cash,0);assert.deepEqual(params[1].market.owned,[]);
    assert.equal(params[1].market.supplies.bloodworm,14);
  }
  assert.notEqual(calls[0].params[1],calls[1].params[1]);
});
