import test from 'node:test';
import assert from 'node:assert/strict';
import { nodSetup, setExtension, defaultLength, nodLoadAngle, advanceNod } from '../js/37-nod.js?v=nodphysics1';
import { createTackleModel } from '../js/21-tackle-models.js?v=nodphysics1';
const nod={id:'test-lavsan',category:'lavsan',flex:1.15,range:[.1,.5],slot:'nod',color:0xe75a24,trimColor:0x444444};
const setup=nodSetup(nod,{weight:.3},'jig');
test('nod load, extension, lift bite and damped response',()=>{
  assert.ok(Math.abs(setup.angle-40*Math.PI/180)<1e-8);
  assert.equal(nodLoadAngle(setup,0),0);
  assert.ok(nodLoadAngle(setup,2)>setup.angle);
  setExtension(nod,defaultLength(nod)-30);
  assert.ok(nodSetup(nod,{weight:.3},'jig').angle<setup.angle);
  setExtension(nod,defaultLength(nod));
  const simulate=(fps,target,initial=0)=>{
    let state={angle:initial,velocity:0};
    for(let i=0;i<fps;i++)state=advanceNod(state.angle,state.velocity,target,setup,1/fps);
    return state;
  };
  const a=simulate(30,setup.angle),b=simulate(120,setup.angle);
  assert.ok(Math.abs(a.angle-b.angle)<1e-8);
  assert.ok(Math.abs(a.angle-setup.angle)<1e-6);
  assert.ok(Math.abs(a.velocity)<1e-5);
  assert.ok(Math.abs(simulate(60,0,setup.angle).angle)<1e-6);
});
test('both nod meshes bend continuously and have miniature line guides',()=>{
 for(const category of ['lavsan','steel']){
   const model=createTackleModel({...nod,category});
   model.userData.bend({length:110,angle:.7});
   const body=model.children[0], eye=model.children[1];
   assert.ok(body.geometry.attributes.position.array.every(Number.isFinite));
   assert.ok(eye.position.y<0 && eye.position.z>.07 && eye.position.z<.11);
   assert.ok(eye.geometry.parameters.radius<.003);
 }
});
