import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createBookReader,createTableMenus} from '../js/83-table-menu.js';
import {createStorage} from '../js/17-storage.js';
const noop=()=>{};
for(const [width,height] of [[1440,900],[780,360],[390,844]]){
  test('world book hit testing, checkout and exit '+width+'×'+height,()=>{
    const old=globalThis.document,clock=globalThis.performance;
    const ctx=new Proxy({measureText:s=>({width:s.length*20}),createLinearGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});
    const listeners={},status={},exit={},layer={style:{},addEventListener:(k,fn)=>listeners[k]=fn,
      getBoundingClientRect:()=>({top:12,left:7,width,height})};
    let now=0;
    globalThis.performance={now:()=>now};
    globalThis.document={createElement:()=>({getContext:()=>ctx}),getElementById:id=>id==='cafe-screen'?layer:id==='cafe-status'?status:exit};
    try{
      const root=new T.Group();root.position.set(-131,0,9);
      const menus=createTableMenus(root,noop,{prop:[]});
      menus.place(-2.66,3.8,-7.98);
      const book=menus.books[0],idle=book.material;
      const camera=new T.PerspectiveCamera(52,width/height,.045,2000);
      camera.position.set(-132.4,4.6,1.1);camera.lookAt(book.getWorldPosition(new T.Vector3()));
      const session={warmth:.52,servings:2},store=createStorage();
      store.state.market.cash=100;
      const reader=createBookReader(store,noop,()=>reader.close());
      reader.open(book,{session,camera});now=600;
      function hit(x,y){
        const view=reader.camera(now,camera),point=book.localToWorld(new T.Vector3((x/1536-.5)*.56,(.5-y/960)*.35,0)).project(view);
        assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1);
        listeners.click({clientX:7+width*(point.x+1)/2,clientY:12+height*(1-point.y)/2,target:layer});
      }
      hit(350,350);
      assert.match(status.textContent,/Рыбный пирог/);
      assert.equal(store.state.market.cash,100);
      if(width<height){
        hit(1100,820);assert.equal(store.state.market.cash,100,'no accidental double-tap order');
        now+=350;
      }
      hit(1100,820);assert.equal(store.state.market.cash,85);
      assert.ok(Math.abs(session.warmth-.92)<.001);
      if(width<height)hit(1100,95);
      hit(342,600);assert.match(status.textContent,/Чай в термос/);
      now+=350;hit(1100,820);assert.equal(session.servings,5);
      assert.equal(store.state.market.cash,73);
      exit.onclick();assert.equal(book.material,idle);
      assert.equal(reader.camera(now,camera),null);
    }finally{globalThis.document=old;globalThis.performance=clock;}
  });
}
