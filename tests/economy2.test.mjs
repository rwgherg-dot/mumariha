import test from 'node:test';
import assert from 'node:assert/strict';
import { TACKLE, ITEMS, STARTER, ALL_RODS, SUPPLIES, fishWeights, rigLoads, tackleTiming, canKeepMinnow, fishPrice } from '../js/20-tackle.js?v=market3';
import { createStorage } from '../js/17-storage.js?v=market3';
import { mapQuote, MAP_FULL_PRICE, NORMAL_GRADES, HOTSPOT_GRADES, TROPHY_RADIUS, TROPHY_SPOTS, DEEP_SPOT, DEEP_RADIUS, hotspotGrades, tipUpPlacement } from '../js/40-economy-rules.js?v=econ2';
import { waterOutline } from '../js/18-shoreline.js';
const setup=()=>{globalThis.localStorage={getItem:()=>null,setItem:()=>{}};return createStorage()};
test('catalog counts and all legacy rods',()=>{
 assert.equal(ALL_RODS.length,50); assert.equal(new Set(TACKLE.map(t=>t.id)).size,TACKLE.length);
 for(const [slot,n] of Object.entries({rod:50,line:24,reel:18,sinker:12,hook:12,lure:256,tipup:5}))assert.equal(TACKLE.filter(t=>t.slot===slot).length,n);
 for(const prefix of ['U','P','M','S']){for(let i=1;i<=5;i++)assert.ok(ITEMS[prefix+i]);for(let i=1;i<=3;i++)assert.ok(ITEMS[prefix+'X'+i])}
 for(const slot of ['rod','reel','line','hook','lure','sinker','tipup','nod','leader'])assert.equal(ITEMS[STARTER[slot]].price,0);
 assert.equal(Math.max(...ALL_RODS.map(r=>r.price)),28000);
});
test('all baits and colors have normalized shares and night restriction',()=>{
 for(const item of TACKLE.filter(t=>t.slot==='lure'||t.hook)){
  const night=fishWeights(item,true), day=fishWeights(item,false);
  assert.ok(Math.abs(Object.values(night).reduce((a,b)=>a+b,0)-1)<1e-10,item.id);
  const sum=Object.values(day).reduce((a,b)=>a+b,0); assert.ok(sum===0||Math.abs(sum-1)<1e-10,item.id);
  assert.equal(day.burbot,0);
  if(item.hook)assert.ok(Object.hasOwn(SUPPLIES,item.id));
 }
});
test('starter and remote old save have working loadout; stronger gear reduces load',()=>{
 const st=setup();const rig=st.getRig();assert.ok(Number.isFinite(tackleTiming(rig,'bloodworm')));assert.ok(Number.isFinite(tackleTiming(rig,'jig')));
 const fish={massKg:5,strength:1.2};const a=rigLoads(rig,fish,.85);
 st.state.market.cash=100000;
 for(const id of ['S5','reel-17','pro-line-13']){assert.ok(st.buy(id));assert.ok(st.equip(id))}
 const b=rigLoads(st.getRig(),fish,.85);for(const key of Object.keys(a))assert.ok(b[key]<a[key]);
 assert.ok(st.applyRemote({settings:{},market:{owned:['P1'],equipped:{rod:'P1'},supplies:{bloodworm:2},cash:123,unsold:[]}}));
 assert.equal(st.getRig().rod.id,'P1');assert.equal(st.getRig().reel.id,STARTER.reel);assert.equal(st.state.market.supplies.maggot,0);
});
test('live bait sale tradeoff and duplicate conversion prevented',()=>{
 const st=setup();const fish={id:'roach',name:'Плотва',massKg:.08,grade:0};
 assert.ok(canKeepMinnow(fish));assert.equal(ITEMS.minnow.price/ITEMS.minnow.quantity,2.5*fishPrice(fish));
 st.addCatch(fish);const id=st.state.market.unsold[0].saleId;const before=st.state.market.supplies.minnow;
 assert.ok(st.keepMinnow(id));assert.equal(st.state.market.supplies.minnow,before+1);assert.equal(st.sell(id),0);assert.equal(st.keepMinnow(id),false);
});
test('map expiration, price and grade probabilities',()=>{
 const q=mapQuote(Date.parse('2026-12-17T08:30:00Z'));assert.equal(q.price,30);assert.equal(q.until,Date.parse('2026-12-17T09:00:00Z'));assert.equal(MAP_FULL_PRICE,720);
 assert.equal(NORMAL_GRADES.slice(2).reduce((a,b)=>a+b),100);assert.equal(HOTSPOT_GRADES.slice(2).reduce((a,b)=>a+b),160);
 assert.deepEqual(hotspotGrades(NORMAL_GRADES,false),NORMAL_GRADES);assert.deepEqual(hotspotGrades(NORMAL_GRADES,true),HOTSPOT_GRADES);
 const st=setup();st.state.market.cash=1000;assert.ok(st.buyMap(q.until-1800000));assert.equal(st.state.market.cash,970);assert.equal(st.buyMap(q.until-1800000),false);
});
test('all zones are within water and at least 60 m from shore at edge',()=>{
 function clearance(x,y){let inside=false,d=Infinity;for(let i=0,j=waterOutline.length-1;i<waterOutline.length;j=i++){const [a,b]=waterOutline[j],[c,e]=waterOutline[i];if((b>y)!==(e>y)&&x<(c-a)*(y-b)/(e-b)+a)inside=!inside;const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(e-b))/((c-a)**2+(e-b)**2||1)));d=Math.min(d,Math.hypot(x-a-t*(c-a),y-b-t*(e-b)));}return inside?d:-d}
 for(const [x,y] of TROPHY_SPOTS)assert.ok(clearance(x,y)-TROPHY_RADIUS>=60,[x,y]);
 assert.ok(clearance(...DEEP_SPOT)-DEEP_RADIUS>=60);
 assert.equal(tipUpPlacement(3,0,1),'total');
});
