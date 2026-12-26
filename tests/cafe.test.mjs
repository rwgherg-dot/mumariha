import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage} from '../js/17-storage.js';
import {orderCafe,quoteCafe,coolDown} from '../js/67-cafe.js';

function setup(cash=0){
  const storage=createStorage();
  storage.state.market.cash=cash;
  const session={warmth:.85,servings:5};
  const order=id=>orderCafe(id,session,storage.state.market.cash,storage.payCafe);
  return {storage,session,order,market:storage.state.market};
}

test('first tea is free per session and warmth stays capped',()=>{
  const {session,order,market}=setup(5);
  assert.ok(order('tea'));
  assert.equal(session.warmth,1);
  assert.equal(market.cash,5);
  assert.ok(!order('tea'));
  session.warmth=.5;
  assert.ok(order('tea'));
  assert.equal(market.cash,0);
  assert.equal(session.warmth,.7);
});

test('refill bills only missing cups and saves once',()=>{
  const {session,order,storage,market}=setup(12);
  let saves=0;
  storage.onSave(()=>saves++);
  assert.ok(!order('refill'));
  session.servings=2;
  assert.equal(quoteCafe('refill',session,12).price,12);
  assert.ok(order('refill'));
  assert.equal(market.cash,0);
  assert.equal(session.servings,5);
  assert.equal(saves,1);
});

test('meal protection runs down before cooling, and never stacks',()=>{
  const {session,order,market}=setup(100);
  assert.ok(order('pie'));
  assert.equal(session.insulated,60);
  assert.ok(order('soup'));
  assert.ok(!order('pie'));
  assert.ok(!order('soup'));
  assert.equal(market.cash,50);
  coolDown(session,179,1);
  assert.equal(session.warmth,1);
  coolDown(session,2,1);
  assert.equal(session.warmth,1-.00325);
  assert.equal(session.insulated,0);
});

test('invalid, unaffordable and locked orders have no effects',()=>{
  const {session,order,storage,market}=setup(15);
  assert.ok(!order('soup'));
  assert.ok(!order('other'));
  assert.ok(!storage.payCafe(-5));
  storage.lockWrites();
  assert.ok(!order('pie'));
  assert.equal(market.cash,15);
  assert.deepEqual(session,{warmth:.85,servings:5});
});
