import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage} from '../js/17-storage.js';
import {personalRecords,recordComparison,recordLines} from '../js/73-records.js';

test('best remembers the winning rig after subsequent catches and profile roundtrip',()=>{
  const s=createStorage();
  const fish={id:'pike',name:'Щука',lengthCm:84,massKg:6.8,recordDetails:{method:'Жерлица',tackle:'Север',bait:'Живец'},hookDepth:2.56,fightSeconds:38};
  s.addCatch(fish);
  const best=s.state.species.pike;
  fish.recordDetails.bait='Мотыль';
  s.addCatch({...fish,massKg:6.2});s.addCatch(fish);
  const copy=createStorage();
  assert.equal(copy.applyRemote(JSON.parse(JSON.stringify(s.state))),true);
  assert.equal(copy.state.species.pike.count,3);
  assert.equal(recordLines(copy.state.species.pike)[1],'Жерлица · Север · Живец · Глубина 2,6 м · Вываживание 38 с');
  assert.equal(best.notes.bait,'Живец');
  copy.addCatch({...fish,massKg:7});
  assert.equal(copy.state.species.pike.notes.bait,'Мотыль');
});
test('legacy records do not display a missing length or invent tackle',()=>{
  assert.deepEqual(recordLines({count:3}),['Поймано 3']);
  const fish={a:{massKg:.4,at:10,count:5},b:{massKg:5,at:1,count:1},c:{massKg:2,at:11,count:2}};
  for(const [sort,id] of [['weight','b'],['latest','c'],['count','a']])assert.equal(personalRecords(fish,sort)[0],fish[id]);
});
test('same-species record comparisons round to grams and distinguish period leaders',()=>{
  const fish={pike:{massKg:6.8,name:'Щука'}};
  const compare=(weight_kg,species_id='pike')=>recordComparison(fish,{weight_kg,species_id});
  assert.match(compare('7.100'),/До лидера 300 г/);
  assert.match(compare(6.80001),/Вес как у лидера/);
  assert.match(compare(6.799),/Тяжелее лидера на 1 г/);
  assert.equal(compare(8,'perch'),'');
  assert.equal(compare('bad'),'');
});
