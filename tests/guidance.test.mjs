import test from 'node:test';
import assert from 'node:assert/strict';
import {keyName,touchHoleAction,catchAction,walkingAction,lessonSteps,bearingToSled,steeringAdvice} from '../js/71-guidance.js';
const packed={rod:true,drill:true,chair:true},empty={rod:false,drill:false,chair:false};

test('only offer drilling when an auger and valid ice are both available',()=>{
  for(const site of ['ice','shore','crowded']){
    for(const nearSled of [true,false]){
      assert.notEqual(walkingAction({site,nearSled,inventory:empty}).code,'KeyE');
      assert.equal(walkingAction({site,nearSled,inventory:packed}).code==='KeyE',site==='ice');
    }
  }
  const land={site:'shore',nearSled:true,tow:'none'};
  assert.equal(walkingAction({...land,inventory:empty}).code,'KeyQ');
  assert.equal(walkingAction({...land,inventory:packed}).secondary.code,'KeyG');
  assert.equal(walkingAction({...land,inventory:packed,tow:'hand'}).code,'KeyG');
  assert.equal(walkingAction({...land,inventory:empty,vehicle:{code:'KeyM'}}).code,'KeyM');
});

test('a frozen or occupied hole cannot instruct the player to cast',()=>{
  const state={phase:'idle',nearHole:{},canFeed:true,tipUpCount:0,tipUpLimit:1};
  assert.equal(touchHoleAction(state,packed).code,'KeyF');
  assert.equal(touchHoleAction(state,packed).feed.code,'Feed');
  assert.equal(touchHoleAction(state,empty).code,'KeyQ');
  assert.equal(touchHoleAction({...state,snowBlocked:true},packed).code,'KeyE');
  assert.equal(touchHoleAction({...state,nearHole:{remoteTipUp:true}},packed).code,undefined);
  assert.equal(touchHoleAction({...state,nearTipUp:{ready:true}},packed).code,'KeyT');
  assert.equal(touchHoleAction({...state,tipUpCount:1},packed).secondary,null);
});

test('stand before saving the catch, including when the sled is close',()=>{
  for(const near of [false,true]){
    assert.equal(catchAction({seated:true},near).code,'KeyR');
    assert.equal(catchAction({seated:true},near).secondary.code,'KeyV');
  }
  assert.equal(catchAction({seated:false},true).code,'KeyE');
  assert.equal(catchAction({seated:false},false).code,'KeyV');
});

test('bearing to the sled follows the actual view in all four directions',()=>{
  const p={x:7,z:4},f={x:0,z:-1};
  for(const [x,z,stamp] of [[7,2,'↑ 2 м'],[11,4,'→ 4 м'],[7,7,'↓ 3 м'],[2,4,'← 5 м'],[8,3,'↗ 1 м']]){
    assert.equal(bearingToSled(p,f,{x,z}),stamp);
  }
  assert.equal(bearingToSled(p,{x:1,z:0},{x:7,z:8}),'→ 4 м');
  assert.equal(bearingToSled(p,f,p),'');
});

test('mobile lessons do not prescribe keyboard controls',()=>{
  assert.doesNotMatch(lessonSteps(true).flat().join(' '),/WASD|Пробел|клавиш|мышью|\b[A-Z]\b/);
  assert.doesNotMatch(lessonSteps(false).flat().join(' '),/джойстик|пальцем/);
  assert.match(steeringAdvice('driver',true,true),/Тормоз/);
  assert.match(steeringAdvice('driver',true,false),/L  Фары/);
  assert.equal(keyName('KeyM'),'M');
  assert.equal(keyName('Space'),'Пробел');
});

test('distant sled guidance avoids sending the player into a locked inventory',()=>{
  const state={phase:'idle',nearHole:{},tipUpCount:0,tipUpLimit:1};
  for(const inventory of [empty,{chair:true},{rod:true}]){
    const target=touchHoleAction(state,inventory,false);
    assert.equal(target.code,undefined);
    assert.equal(target.findSled,true);
    assert.equal(target.secondary.code,'KeyT');
    assert.equal(touchHoleAction(state,inventory,true).code,'KeyQ');
  }
  assert.equal(touchHoleAction(state,packed,false).code,'KeyF');
});

test('towing on ice preserves drilling with quick access to release the rope',()=>{
  for(const nearSled of [true,false]){
    const target=walkingAction({inventory:packed,nearSled,tow:'hand',site:'ice'});
    assert.equal(target.code,'KeyE');
    assert.equal(target.secondary.code,'KeyG');
  }
});
