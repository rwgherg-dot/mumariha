import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage} from '../js/17-storage.js';
import {career, fleet, priceFor} from '../js/68-career.js';
import {createRodResponse} from '../js/69-rod-response.js';
import {stepDrive,createDriveState} from '../js/59-snowmobile-dynamics.js';
import {ITEMS} from '../js/20-tackle.js';

test('new species, weight and personal bests accelerate early levels',()=>{
  const s=createStorage(),a=s.state;
  const catchFish=(id,massKg)=>s.addCatch({id,name:id,massKg,lengthCm:30});
  assert.equal(career(a).level,1);
  catchFish('perch',.45);
  assert.equal(career(a).level,2);
  catchFish('pike',4.2);
  catchFish('pike',6.8);
  catchFish('bream',2.45);
  assert.equal(career(a).level,5);
  assert.equal(career(a).discount,2);
  assert.equal(priceFor(fleet[2],a),83300);
  const old=career(a);
  catchFish('pike',6.8);
  assert.equal(career(a).xp,old.xp+15);
  a.fishCount=1e6;
  assert.equal(career(a).level,50);
  assert.equal(career(a).discount,10);
});

test('purchase is permanent, exclusive with rentals, and survives local and remote reload',()=>{
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  try{
    const s=createStorage();
    s.state.market.cash=50000;
    assert.ok(!s.selectVehicle('tour',1));
    assert.ok(!s.selectVehicle('sport',150000));
    assert.ok(s.selectVehicle('tour',35000));
    assert.ok(!s.selectVehicle('tour',35000));
    assert.ok(!s.rentSnowmobile());
    const next=createStorage();
    assert.equal(next.state.market.career.active,'tour');
    assert.equal(next.state.market.cash,15000);
    assert.ok(next.selectVehicle('trail',15000));
    assert.ok(next.selectVehicle('tour'));
    assert.equal(next.state.market.cash,0);
    assert.ok(s.applyRemote(next.state));
    assert.deepEqual(s.state.market.career.owned,['trail','tour']);
    assert.ok(s.selectVehicle(''));
    s.state.market.cash=120;
    assert.ok(s.rentSnowmobile());
    assert.ok(!s.selectVehicle('trail'));
  }finally{delete globalThis.localStorage;}
});

test('one unowned rod per credited milestone with persisted claim count',()=>{
  const s=createStorage(),m=s.state.market;
  s.state.rewardCredits=999;
  assert.ok(!s.claimRecordGift());
  s.state.rewardCredits=2000;
  assert.ok(s.claimRecordGift());
  assert.ok(s.claimRecordGift());
  assert.ok(!s.claimRecordGift());
  assert.equal(new Set(m.owned).size,2);
  for(const id of m.owned)assert.equal(ITEMS[id].slot,'rod');
  const next=createStorage();
  next.applyRemote(s.state);
  assert.ok(!next.claimRecordGift());
  next.state.market.owned=Object.keys(ITEMS);
  next.state.rewardCredits=3000;
  assert.equal(next.claimRecordGift(),'2 500 ₽');
  assert.equal(next.state.market.cash,2500);
});

test('each engine reaches its own top speed on level ice',()=>{
  for(const model of fleet){
    const s=createDriveState();
    for(let i=0;i<1800;i++)stepDrive(s,1/60,{throttle:1},{ice:true,model});
    assert.ok(Math.abs(s.speed*3.6-model.kmh)<.1);
  }
});

test('rod response is stable across frame rates, reacts to a lift and settles',()=>{
  const measure=fps=>{
    const step=createRodResponse();
    let result;
    for(let i=0;i<fps;i++)result=step(1/fps,.72,.3,.2,true,.85,.7);
    const loaded={...result};
    assert.ok(loaded.bend>.95&&loaded.sway>0);
    const lift=step(1/fps,0,.8,.2,false,.85,0);
    assert.notEqual(lift.nod,.2);
    for(let i=0;i<fps;i++)result=step(1/fps,0,0,0,false,.85,0);
    assert.ok(Math.abs(result.bend-.11)<.001&&Math.abs(result.nod)<.001);
    return loaded;
  };
  const slow=measure(30),fast=measure(120);
  assert.ok(Math.abs(slow.bend-fast.bend)<.005);
  assert.ok(Math.abs(slow.wrist-fast.wrist)<.001);
});
