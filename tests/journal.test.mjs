import test from 'node:test';
import assert from 'node:assert/strict';
import {journalRows,historyDetails} from '../js/82-journal.js';

test('journal keeps history intact when sorting and filtering stored catches',()=>{
  const catches=Array.from({length:240},(_,i)=>({id:i%2?'perch':'pike',massKg:i+1,at:240-i}));
  const state={species:{},catches};
  const byWeight=journalRows(state,true,'pike','weight');
  assert.equal(byWeight.length,120);
  assert.equal(byWeight[0].massKg,239);
  assert.equal(journalRows(state,true,'','latest')[0].massKg,1);
  assert.equal(catches.length,240);
  assert.equal(historyDetails({at:null,lengthCm:0}),'');
  assert.equal(historyDetails({lengthCm:18,rarity:'Обычная'}),'18 см · Обычная');
});
import {createStorage} from '../js/17-storage.js';
import {rigDescription} from '../js/73-records.js';

test('history keeps individual rig settings even below the record after syncing',()=>{
  const s=createStorage();
  const fish={id:'perch',name:'Окунь',massKg:.5,hookDepth:2.41,rigHeight:.3,
    fightSeconds:13,recordDetails:{bait:'Мотыль',method:'Зимняя удочка'}};
  s.addCatch(fish);
  s.addCatch({...fish,massKg:.2,rigHeight:0,recordDetails:{bait:'Опарыш'}});
  s.addCatch({id:'pike',name:'Щука',massKg:1,recordDetails:{bait:'Мотыль'}});
  const copy=createStorage();
  assert.ok(copy.applyRemote(JSON.parse(JSON.stringify(s.state))));
  const state=copy.state;
  const selected=journalRows(state,true,'perch','latest','Мотыль');
  assert.equal(selected.length,1);
  assert.equal(selected[0].notes.heightCm,30);
  assert.match(rigDescription(selected[0].notes),/Глубина 2,4 м · .*30 см над дном · Вываживание 13 с/);
  assert.match(rigDescription(state.catches[1].notes),/на дне/);
  assert.equal(state.species.perch.notes.bait,'Мотыль');
  assert.equal(state.catches[0].notes.heightCm,undefined);
  assert.equal(state.market.unsold[0].notes,undefined);
  assert.equal(rigDescription(undefined),'');
});
