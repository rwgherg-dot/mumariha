import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage,SNOWMOBILE_RENTAL} from '../js/17-storage.js';
import {fleet} from '../js/68-career.js';
import {ITEMS,tackleTiming,lineTiming,leaderTiming,rigLoads,fishForce,rigHookStrength} from '../js/20-tackle.js';
import {feedWindow,feedMultiplier,fedShares,weightedHotspotGrades,NORMAL_GRADES,DEEP_TROPHY_SPOTS,DEEP_TROPHY_RADIUS,TROPHY_SPOTS, mapQuote} from '../js/40-economy-rules.js';
import {waterOutline} from '../js/18-shoreline.js';
const setup=()=>{const store=new Map();globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};return createStorage()};
test('the four models have exact agreed prices; only active play consumes rental time',()=>{
 const s=setup();
 assert.deepEqual(fleet.map(m=>[m.price,m.rent,m.kmh]),[[3750,180,45],[8125,350,70],[15000,600,100],[25000,900,130]]);
 s.state.market.cash=900;
 assert.equal(s.rentSnowmobile('sport'),true);
 assert.equal(s.state.market.cash,0);
 assert.equal(s.rentalStatus().model,'sport');
 assert.equal(s.rentalStatus().remaining,2400000);
 s.tickRental(900000,false);assert.equal(s.rentalStatus().remaining,2400000);
 s.tickRental(1000,true);s.flushRentalTime();
 const restored=createStorage();
 assert.equal(restored.rentalStatus().remaining,2399000);
 assert.equal(restored.rentalStatus(Date.now()+1e9).remaining,2399000);
 const remote=createStorage();assert.equal(remote.applyRemote(restored.state),true);
 assert.equal(remote.rentalStatus().model,'sport');
 remote.tickRental(2399001,true);
 assert.equal(remote.rentalStatus().late,10);
 assert.deepEqual(remote.returnSnowmobile(),{late:10,paid:0,debt:10});
 assert.equal(remote.rentSnowmobile('trail'),false);
 remote.state.market.cash=6;assert.equal(remote.payRentalDebt(),6);assert.equal(remote.rentalStatus().debt,4);
 remote.state.market.cash=184;assert.equal(remote.payRentalDebt(),4);
 assert.equal(remote.rentSnowmobile('trail'),true);assert.equal(remote.state.market.cash,0);
});
test('legacy leases and unpaid debts retain their meaning after migration',()=>{
 const s=setup();s.state.market.cash=1000;
 s.applyRemote({...s.state,market:{...s.state.market,rental:{until:Date.now()-1e7,debt:50}}});
 assert.equal(s.rentalStatus().active,true);assert.equal(s.rentalStatus().overdue,0);assert.equal(s.rentalStatus().model,'tour');
 assert.equal(s.returnSnowmobile().paid,50);
});
test('two temporary maps are independent and permanent depth chart costs 200',()=>{
 const s=setup(),now=Date.parse('2026-12-17T08:30:00Z');
 s.state.market.cash=1000;
 assert.equal(ITEMS['deep-map'].price,200);assert.ok(s.buy('deep-map'));
 assert.ok(s.buyMap(now));assert.ok(s.buyMap(now,'deep-trophy'));assert.equal(s.state.market.cash,740);
 assert.equal(s.buyMap(now,'deep-trophy'),false);assert.equal(s.buyMap(now),false);
 const restored=createStorage();assert.equal(restored.state.market.deepTrophyUntil,mapQuote(now).until);
 assert.ok(restored.state.market.owned.includes('deep-map'));
 assert.deepEqual(weightedHotspotGrades(NORMAL_GRADES,{perch:1},true,false),[605,235,140,20]);
 assert.deepEqual(weightedHotspotGrades(NORMAL_GRADES,{perch:1},false,true),NORMAL_GRADES);
 assert.deepEqual(weightedHotspotGrades(NORMAL_GRADES,{zander:1},false,true),[605,235,140,20]);
 assert.deepEqual(weightedHotspotGrades(NORMAL_GRADES,{pike:.5,zander:.5},true,false),[625,245,115,15]);
 function shoreClearance(x,z){let inside=false,d=Infinity;for(let i=0,j=waterOutline.length-1;i<waterOutline.length;j=i++){const [a,b]=waterOutline[j],[c,e]=waterOutline[i];if((b>z)!==(e>z)&&x<(c-a)*(z-b)/(e-b)+a)inside=!inside;const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2||1)));d=Math.min(d,Math.hypot(x-a-t*(c-a),z-b-t*(e-b)));}return inside?d:-d}
 DEEP_TROPHY_SPOTS.forEach(([x,z],i)=>{
  assert.ok(shoreClearance(x,z)-DEEP_TROPHY_RADIUS>=202,[x,z]);
  assert.ok(Math.hypot(x-TROPHY_SPOTS[i][0],z-TROPHY_SPOTS[i][1])>=DEEP_TROPHY_RADIUS+55);
 });
});
test('groundbait takes a real minute, works for seven minutes and only improves peaceful bites',()=>{
 const hole=feedWindow(1000),weights={bream:.5,pike:.5};
 assert.equal(feedMultiplier(hole,60999,weights),1);
 assert.ok(feedMultiplier(hole,61000,weights)<1);
 assert.equal(feedMultiplier(hole,480999,{pike:1}),1);
 assert.equal(feedMultiplier(hole,481000,weights),1);
 assert.ok(fedShares(hole,61000,weights).bream>.5);
 assert.equal(feedMultiplier(hole,61000,{bream:1}),.75);
});
test('ultralight rewards sensitivity and matching line; thickness never improves bite interval',()=>{
 const rig=setup().getRig(),ul={...rig,rod:ITEMS.M5};
 assert.ok(tackleTiming(ul,'jig')<.35*tackleTiming(rig,'jig'));
 const diameters=[.08,.1,.12,.14,.16,.20,.25];
 assert.deepEqual(diameters.map(lineTiming),[.85,1,1.2,1.45,1.8,2.4,3.2]);
 for(let i=1;i<diameters.length;i++)assert.ok(tackleTiming({...ul,line:{diameter:diameters[i]}},'jig')>tackleTiming({...ul,line:{diameter:diameters[i-1]}},'jig'));
 assert.ok(tackleTiming({...ul,line:ITEMS['mono-025'],leader:ITEMS['leader-steel']},'jig')>tackleTiming(rig,'jig'));
 assert.deepEqual(['leader-none','leader-fluoro','leader-titanium','leader-steel'].map(id=>leaderTiming(ITEMS[id])),[1,1.125,1.25,1.4]);
 assert.equal(ITEMS.M5.control,undefined);
 const large={massKg:18,strength:1.4},strong={...rig,rod:ITEMS.S5,line:ITEMS['pro-line-13'],reel:ITEMS['reel-17'],lure:ITEMS.mebaru};
 assert.ok(fishForce(large,1)>13);
 assert.ok(Object.values(rigLoads(strong,large,1)).every(x=>x<1));
 assert.ok(Object.values(rigLoads(ul,large,1)).some(x=>x>1));
 assert.equal(rigHookStrength(strong,'jig'),16);
});
