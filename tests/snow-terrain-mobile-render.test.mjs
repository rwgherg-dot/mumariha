import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,FogExp2} from 'three';

test('the mobile graphics render loop streams the unified terrain with no legacy road-mesh callback',async()=>{
 globalThis.matchMedia=()=>({matches:true});
 globalThis.screen={width:390,height:844};
 globalThis.window=globalThis;
 const node=()=>({querySelector(){return node();},append(){},add(){},setAttribute(){},addEventListener(){},value:'',hidden:false});
 const elements=new Map();
 globalThis.document={addEventListener(){},createTextNode:node,createElement:node,getElementById(id){if(!elements.has(id))elements.set(id,node());return elements.get(id);}};
 globalThis.Option=function(text,value){this.text=text;this.value=value;};
 globalThis.localStorage={getItem(){return null;},setItem(){}};
 const {createGraphics}=await import('../js/33-graphics.js');
 const graphics=createGraphics(()=>{}),camera=new PerspectiveCamera(52,1,.04,300),scene=new Scene();
 scene.fog=new FogExp2(0xdddddd,.01);
 const calls=[];
 const game={camera,scene,renderer:{shadowMap:{autoUpdate:true},toneMappingExposure:1,render(s,v){assert.equal(s,scene);assert.equal(v,camera);calls.push('render');}},
   npc:{applyGraphics(){}},world:{setSnowAmount(){},setForestDetail(){},postLight:{day:1},updateTerrain(v,secondary){assert.equal(v,camera);assert.equal(secondary,false);calls.push('terrain');}},
   transport:{mode(){return null;},updateVisibility(v){assert.equal(v,camera);calls.push('vehicles');},updateLights(v){assert.equal(v,camera);calls.push('lights');}}};
 graphics.render(game);
 assert.deepEqual(calls,['terrain','vehicles','lights','render']);
 assert.equal(game.renderer.toneMappingExposure,1);
});
