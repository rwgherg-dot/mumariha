import test from 'node:test';
import assert from 'node:assert/strict';
import {lodgeParkingPose,lodgeParkingCount} from '../js/63-lodge-layout.js';
import {chooseLodgeParking,mustYieldParking} from '../js/69-lodge-parking.js';
const spots=Array.from({length:lodgeParkingCount},(_,i)=>lodgeParkingPose(i));
const peer=(id,i,extra={})=>({id,phase:'idle',vehicle:{...spots[i],speed:0,...extra}});
test('covered parking is allocated before any overflow, six users do not overlap',()=>{
  const roster=[];
  for(let j=0;j<6;j++){
    const id='player-'+j,slot=chooseLodgeParking(id,roster,spots);
    assert.equal(slot>=0,true);assert.equal(slot<3,j<3);
    assert.ok(!roster.some(p=>Math.hypot(p.vehicle.x-spots[slot].x,p.vehicle.z-spots[slot].z)<2.25));
    roster.push(peer(id,slot));
  }
  assert.equal(chooseLodgeParking('seventh',roster,spots),-1);
});
test('already reserved slot stays stable, self and empty remote vehicle do not occupy spots',()=>{
  const roster=[peer('me',1),peer('them',0),{id:'empty',vehicle:null}];
  assert.equal(chooseLodgeParking('me',roster,spots,1),1);
  assert.notEqual(chooseLodgeParking('me',roster,spots,0),0);
});
test('only the higher stable ID yields for simultaneous parked arrivals',()=>{
  assert.equal(mustYieldParking('b',spots[0],[peer('a',0)],true),true);
  assert.equal(mustYieldParking('a',spots[0],[peer('b',0)],true),false);
  assert.equal(mustYieldParking('a',spots[0],[peer('b',0)],false),true);
  assert.equal(mustYieldParking('b',spots[0],[peer('a',0,{speed:2})],true),false);
  assert.equal(mustYieldParking('b',spots[0],[{...peer('a',0),phase:'vehicle'}],true),false);
  assert.equal(mustYieldParking('b',spots[0],[peer('a',1)],true),false);
});
