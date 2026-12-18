import test from 'node:test';
import assert from 'node:assert/strict';
import { TACKLE, ITEMS, FISH_STOCK, fishWeights } from '../js/20-tackle.js?v=market3';
import { fitsMarket, targetScore } from '../js/42-market-filters.js?v=market3';
import { createStorage } from '../js/17-storage.js?v=market3';
test('every fish has at least three distinct models or baits with a 10% chance',()=>{
 const base=TACKLE.filter(i=>i.targets&&!i.targetSource);
 for(const id of Object.keys(FISH_STOCK)){
  assert.ok(base.filter(i=>fishWeights(i,id==='burbot')[id]>=.10).length>=3,id);
 }
});
test('color editions have the same fish distribution and no daytime burbot',()=>{
 for(const item of TACKLE.filter(i=>i.targetSource)){
  assert.deepEqual(fishWeights(item,true),fishWeights(ITEMS[item.targetSource],true));
  assert.equal(fishWeights(item).burbot,0);
 }
});
test('filters combine target, weight, color, weather, budget and owned',()=>{
 const item=ITEMS['drop-color-silver'];
 assert.ok(fitsMarket(item,{fish:'perch',weight:'0:0.5',color:'silver',weather:'clear',budget:'1000',owned:true},true));
 assert.equal(fitsMarket(item,{fish:'pike'}),false);
 assert.equal(fitsMarket(item,{color:'gold'}),false);
 assert.equal(fitsMarket(item,{budget:'1'}),false);
 assert.equal(fitsMarket(item,{owned:true},false),false);
 assert.equal(fitsMarket(item,{weight:'1:3'}),false);
 assert.ok(targetScore(item,'predators')>=.25);
 assert.ok(fitsMarket(ITEMS['mono-010'],{spec:'diameter:0:0.12'}));
});
test('six listed nods, all existing lure sizes covered, legacy items still usable',()=>{
 const nods=TACKLE.filter(i=>i.slot==='nod'&&!i.legacy);assert.equal(nods.length,6);
 for(const l of TACKLE.filter(i=>i.slot==='lure')){
  assert.ok(nods.some(n=>n.nodClass===(l.category==='jig'?'mormyshka':l.category)&&l.weight>=n.range[0]&&l.weight<=n.range[1]),l.id);
 }
 globalThis.localStorage={getItem:()=>JSON.stringify({market:{owned:['nod-lavsan-015'],equipped:{nod:'nod-lavsan-015'}}}),setItem:()=>{}};
 const st=createStorage();assert.equal(st.getRig().nod.id,'nod-lavsan-015');st.state.market.cash=10000;
 assert.equal(st.buy('nod-lavsan-04'),false);
});
