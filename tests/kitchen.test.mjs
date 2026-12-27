import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage} from '../js/17-storage.js';
import {fishPrice,FISH_STOCK} from '../js/20-tackle.js';
import {serviceDay,kitchenOrder} from '../js/74-kitchen.js';
const noon=Date.parse('2026-12-27T09:00:00Z');
function kitchen(){
 const s=createStorage();s.setRentalServerTime(noon);
 const {id,name}=s.cafeRequest();
 const add=massKg=>s.addCatch({id,name,massKg,lengthCm:20});
 return {s,add,market:s.state.market};
}
test('a new catch request appears at Moscow midnight and covers six species',()=>{
 const midnight=Date.parse('2026-12-27T21:00:00Z');
 assert.equal(serviceDay(midnight-1)+1,serviceDay(midnight));
 const ids=new Set();
 for(let i=0;i<6;i++){
   const q=kitchenOrder({unsold:[]},midnight+i*86400000);
   assert.ok(FISH_STOCK[q.id]);
   assert.equal(q.amount,0);
   ids.add(q.id);
 }
 assert.equal(ids.size,6);
});
test('the kitchen buys exactly one small fish and the journal survives',()=>{
 const {s,add,market}=kitchen();
 add(1.8);const small=add(.35);add(.5);
 const q=s.cafeRequest();assert.equal(q.saleId,2);
 const income=fishPrice(small)+150;
 assert.equal(s.deliverFish(q),income);
 assert.equal(s.deliverFish(q),0);
 assert.equal(s.cafeRequest().paid,income);
 assert.equal(market.cash,income);
 assert.deepEqual(market.unsold.map(f=>f.saleId),[1,3]);
 assert.equal(s.state.fishCount,3);
 assert.equal(s.state.species[q.id].massKg,1.8);
 const copy=kitchen().s;copy.applyRemote(JSON.parse(JSON.stringify(s.state)));
 assert.equal(copy.cafeRequest().paid,income);
 copy.setRentalServerTime(noon+86400000);
 assert.equal(copy.cafeRequest().paid,0);
});
test('a changed order never silently sells another fish or pays twice',()=>{
 const {s,add,market}=kitchen();
 add(.8);const first=s.cafeRequest();add(.2);
 assert.equal(s.deliverFish(first),0);assert.equal(s.sellOthers(first),0);
 const second=s.cafeRequest();
 assert.equal(s.deliverFish({...second,amount:9000}),0);
 const other=fishPrice(market.unsold[0]);assert.equal(s.sellOthers(second),other);
 assert.equal(s.sellOthers(second),0);
 assert.deepEqual(market.unsold.map(f=>f.saleId),[2]);
 s.setRentalServerTime(noon+86400000);assert.equal(s.deliverFish(second),0);
 s.setRentalServerTime(noon);s.lockWrites();assert.equal(s.deliverFish(second),0);
 assert.equal(s.sell(),0);
});
