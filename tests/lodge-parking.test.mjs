import test from 'node:test';
import assert from 'node:assert/strict';
import {lodgeParkingPose,lodgeParkingCount,lodgeSledPose,lodgeSledCount} from '../js/63-lodge-layout.js';
import {chooseLodgeParking,mustYieldParking,chooseStarterSled,mustYieldStarterSled} from '../js/69-lodge-parking.js';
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

import * as T from 'three';
import {createTransport} from '../js/11-transport.js';
function transportState(active=false){
  const scene=new T.Scene(),player={position:new T.Vector3(),face(){}};
  const world={
    parkingCapacity:spots.length,parkingYaw:spots[0].yaw,getParkingYaw:i=>spots[i].yaw,
    getParkingSpot:i=>new T.Vector3(spots[i].x,0,spots[i].z),surfaceHeight:()=>0,canWalkPath:()=>true
  };
  const equipment={state:{tow:null},updateVisibility(){}};
  const msgs=[],storage={state:{market:{career:{active:''}}},rentalStatus:()=>({active}),
    returnSnowmobile(){active=false;return {late:0,debt:0};}};
  const transport=createTransport(scene,world,world.getParkingSpot(0),player,equipment,{},msg=>msgs.push(msg),storage,()=>{});
  return {scene,transport,player,storage,msgs,world};
}
test('real transport waits with a full garage and restores a model only after a bay opens',()=>{
  const {scene,transport,world}=transportState(true);
  const full=spots.map((_,i)=>peer('p'+i,i));
  transport.setRoster(full,'me',1);
  assert.equal(transport.parkingSlot,-1);
  assert.equal(transport.canRentNow(),false);
  assert.ok(transport.canChangeVehicle(),'no assigned vehicle is available to drive back; menu still usable');
  assert.equal(transport.snapshot().vehicle,null);
  assert.ok(transport.canReturnRental(),'can end an active rental without an inaccessible vehicle');
  transport.updateVisibility({position:world.getParkingSpot(0)});
  assert.equal(scene.children.find(o=>o.name.startsWith('Snowmobile ')).visible,false);
  transport.setRoster(full.slice(0,5),'me',2);
  assert.equal(transport.parkingSlot,5);
  assert.ok(transport.canRentNow());
  assert.ok(transport.snapshot().vehicle);
  transport.updateVisibility({position:world.getParkingSpot(5)});
  assert.equal(scene.children.find(o=>o.name.startsWith('Snowmobile ')).visible,true);
});
test('a manually mounted and parked vehicle is not repositioned by the roster',()=>{
  const {transport,player}=transportState(true);
  transport.setRoster([],'me',1);
  const slot=transport.parkingSlot;
  player.position.copy(transport.vehiclePosition);
  transport.useVehicle();
  assert.equal(transport.mode(),'driver');
  transport.useVehicle();
  assert.equal(transport.mode(),null);
  const old=transport.vehiclePosition.clone();
  transport.setRoster([peer('a',slot)],'me',2);
  assert.equal(transport.parkingSlot,slot);
  assert.ok(transport.vehiclePosition.equals(old));
});

test('several arrivals get distinct full-size starter sled bays; an unused bay stays stable',()=>{
  const bays=Array.from({length:lodgeSledCount},(_,i)=>lodgeSledPose(i)),roster=[];
  for(let i=0;i<bays.length;i++){
    const id='new-'+i,k=chooseStarterSled(id,roster,bays);
    assert.ok(k>=0);assert.equal(chooseStarterSled(id,roster,bays,k),k);
    roster.push({id,sled:{...bays[k],tow:'none',speed:0}});
  }
  assert.equal(chooseStarterSled('another',roster,bays),-1);
  assert.equal(mustYieldStarterSled('b',bays[0],[{id:'a',sled:bays[0]}]),true);
  assert.equal(mustYieldStarterSled('a',bays[0],[{id:'b',sled:bays[0]}]),false);
  assert.equal(mustYieldStarterSled('b',bays[0],[{id:'a',sled:{...bays[0],tow:'hand'}}]),false);
});
