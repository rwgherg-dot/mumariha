import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_ACTIVE_TIPUPS, TIPUP_CHECK_SECONDS, NORMAL_GRADES, HOTSPOT_GRADES, ownedTipUpLimit, tipUpPlacement, tipUpTransition, mapQuote, formatMapTime, hotspotGrades} from '../js/40-economy-rules.js?v=econ1';
import {createStorage} from '../js/17-storage.js?v=polish1';
import {ITEMS, CATCH_LABELS} from '../js/20-tackle.js?v=market3';
import {standardRules} from '../js/35-fishing-rules.js?v=market3';

const time = iso => Date.parse(iso);
function storage(initial) {
  let value = initial ? JSON.stringify(initial) : null;
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem:()=>value,setItem:(_,s)=>{value=s;}
  }});
  return createStorage();
}
test('three active traps across all models, old quantities retained',()=>{
  assert.equal(ownedTipUpLimit({'base-tipup':1,'round-tipup':999}),3);
  assert.equal(ownedTipUpLimit({'base-tipup':1}),1);
  assert.equal(tipUpPlacement(3,0,9),'total');
  assert.equal(tipUpPlacement(2,1,1),'model');
  assert.equal(tipUpPlacement(2,1,3),'ok');
  const g=storage({market:{cash:100000,owned:['round-tipup'],tipupCounts:{'base-tipup':1,'round-tipup':99}},settings:{}});
  assert.equal(g.state.market.tipupCounts['round-tipup'],99);
  assert.equal(g.buy('round-tipup'),false);
});
test('new purchases cannot exceed three of one model; no charge for rejected purchase',()=>{
  const g=storage();g.state.market.cash=10000;
  for(let i=0;i<MAX_ACTIVE_TIPUPS;i++)assert.equal(g.buy('round-tipup'),true);
  const cash=g.state.market.cash;
  assert.equal(g.buy('round-tipup'),false);
  assert.equal(g.state.market.cash,cash);
});
test('traps are probabilistic; no duplicate bite after flag',()=>{
  assert.equal(standardRules.tip,TIPUP_CHECK_SECONDS);
  assert.equal(tipUpTransition({mark:720,ready:false},719,()=>0),'wait');
  assert.equal(tipUpTransition({mark:720,ready:false},720,()=>0.3999),'bite');
  assert.equal(tipUpTransition({mark:720,ready:false},720,()=>0.4),'retry');
  assert.equal(tipUpTransition({mark:840,ready:true},839,()=>0),'wait');
  assert.equal(tipUpTransition({mark:840,ready:true},840,()=>0),'expired');
});
test('map resets at midnight/noon Moscow time and price prorates',()=>{
  const t=time('2026-12-17T11:30:00+03:00'),q=mapQuote(t);
  assert.equal(q.until,time('2026-12-17T12:00:00+03:00'));
  assert.equal(q.price,30);
  assert.equal(mapQuote(q.until).price,720);
  assert.equal(mapQuote(q.until).slot,q.slot+1);
  assert.equal(mapQuote(time('2026-12-17T23:59:59+03:00')).price,1);
  assert.equal(mapQuote(time('2026-12-18T00:00:00+03:00')).price,720);
  assert.equal(formatMapTime(12*3600*1000),'12:00:00');
});
test('map buy charges current price once, expires at boundary; insufficient balance safe',()=>{
  const g=storage(),now=time('2026-12-17T11:30:00+03:00'),q=mapQuote(now);
  assert.equal(g.buyMap(now),false);g.state.market.cash=800;
  assert.equal(g.buyMap(now),true);
  assert.equal(g.state.market.cash,770);
  assert.equal(g.state.market.mapUntil,q.until);
  assert.equal(g.buyMap(now),false);
  assert.equal(g.state.market.cash,770);
  assert.equal(g.buyMap(q.until),true);
  assert.equal(g.state.market.cash,50);
});
test('old map access and inventory remain after load; prices and odds are valid',()=>{
  const until=time('2026-12-17T12:10:00+03:00');
  const g=storage({market:{cash:123,owned:['U2'],equipped:{rod:'U2'},tipupCounts:{'base-tipup':1},mapUntil:until},settings:{}});
  assert.equal(g.state.market.mapUntil,until);assert.equal(g.state.market.cash,123);
  assert.equal(g.state.market.equipped.rod,'U2');
  assert.ok(ITEMS.U2);
  assert.equal(NORMAL_GRADES.reduce((a,b)=>a+b),1000);
  assert.equal(HOTSPOT_GRADES.reduce((a,b)=>a+b),1000);
  assert.deepEqual(hotspotGrades(NORMAL_GRADES,true),HOTSPOT_GRADES);
  assert.deepEqual(hotspotGrades([430,350,180,40],true),[430,350,180,40]);
  assert.equal(new Set(CATCH_LABELS).size,3);
});
