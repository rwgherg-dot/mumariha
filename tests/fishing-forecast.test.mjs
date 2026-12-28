import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH_STOCK, ITEMS, TACKLE, STARTER } from '../js/20-tackle.js?v=market3';
import { catchShares, contextualCatchShares, fishingWeather, forecastShares, standardRules } from '../js/35-fishing-rules.js?v=forecast1';
import { createForecastUI } from '../js/54-forecast-ui.js';
import { sampleWeather, snowOptics } from '../js/51-weather.js';

const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
test('all 16 species use the original bait probabilities and contextual modifiers',()=>{
  for(const bait of TACKLE.filter(item=>item.targets)){
    for(const dark of [false,true]){
      assert.deepEqual(contextualCatchShares(bait,dark,standardRules),catchShares(bait,dark,standardRules));
      const weights=contextualCatchShares(bait,dark,standardRules,{bottom:5,depth:4.9},true,true,{id:'perch'});
      assert.equal(Object.keys(weights).length,Object.keys(FISH_STOCK).length);
      assert.ok(Math.abs(sum(weights)-1)<1e-10);
      if(!dark)assert.equal(weights.burbot,0);
    }
  }
  const bait=ITEMS.minnow;
  const day=contextualCatchShares(bait,false,standardRules);
  const night=contextualCatchShares(bait,true,standardRules);
  assert.equal(day.burbot,0);assert.ok(night.burbot>0);
  const rules={...standardRules,weights:{...standardRules.weights,burbot:0}};
  assert.equal(contextualCatchShares(bait,true,rules,{bottom:5,depth:4.9},true,true,{id:'burbot'}).burbot,0);
  const low=contextualCatchShares(bait,true,standardRules,{bottom:6,depth:5.9});
  const high=contextualCatchShares(bait,true,standardRules,{bottom:6,depth:2});
  assert.ok(low.burbot>high.burbot);
  const disabled={...standardRules,weights:Object.fromEntries(Object.keys(FISH_STOCK).map(id=>[id,0]))};
  const fallback=forecastShares(contextualCatchShares(bait,true,disabled));
  assert.equal(fallback.perch,1);assert.equal(sum(fallback),1);
});

test('weather modifier keeps the original balance and changes timing, not species',()=>{
  const calm=fishingWeather({wind:0,snowfall:.8,storm:0,night:false});
  assert.equal(calm.factor,.95);assert.equal(calm.flurry,.8);
  const storm=fishingWeather({wind:25,snowfall:1,storm:1,night:true});
  assert.ok(Math.abs(storm.factor-1.59)<1e-12);assert.equal(storm.dark,true);
  assert.equal(fishingWeather({wind:25,snowfall:0,storm:0}).factor,1.2);
  assert.equal(fishingWeather({wind:4,temperature:-14,storm:0}).factor,1);
});

test('forecast UI lists every fish, switches all three sections and refreshes without new rows',()=>{
  class El{
    constructor(){this.children=[];this.dataset={};this.style={};this.hidden=false;this.textContent='';this.attrs={};}
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    get firstElementChild(){return this.children[0];}
    get lastElementChild(){return this.children.at(-1);}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(k,fn){this[k]=fn;}
  }
  const ids=new Map(),tabs=['forecast','weather','guide'].map(fishTab=>Object.assign(new El(),{dataset:{fishTab}}));
  const document={getElementById(id){if(!ids.has(id))ids.set(id,new El());return ids.get(id);},createElement:()=>new El(),querySelectorAll:()=>tabs};
  const ui=createForecastUI(document);
  const weather={...sampleWeather(20,{snow:95,wind:25}),time:600,night:false,visibility:snowOptics(.95,25).visibility};
  const weights=contextualCatchShares(ITEMS.minnow,false,standardRules);
  const f={rod:ITEMS[STARTER.rod].name,bait:ITEMS.minnow.name,weights,grades:standardRules.grades,hasWater:false,interval:[25,45],weatherFactor:1.55,realChance:.8};
  const future=[60,180].map(seconds=>({seconds,weather}));
  ui.selectFishTab('forecast');ui.renderForecast(f,weather,future);
  assert.equal(ids.get('forecast-fish').children.length,16);
  assert.equal(ids.get('forecast-real').textContent,'80%');
  const species=ids.get('forecast-fish').children;
  assert.equal(species.filter(r=>!r.hidden).length,Object.values(weights).filter(n=>n>0).length);
  const first=species[0].children[0].children[1].textContent;
  assert.ok(Math.abs(parseFloat(first.replace(',','.'))-Math.max(...Object.values(weights))*100)<.06);
  ids.get('forecast-filter').click();
  assert.ok(species.every(r=>!r.hidden));
  const oldWeights={...weights};
  const key=Object.keys(weights).find(id=>weights[id]>0);
  const changed={...weights,[key]:0};
  ui.renderForecast({...f,weights:changed,baseline:{bait:'Живец',weights:oldWeights}},weather,future);
  ids.get('forecast-filter').click();
  const lost=ids.get('forecast-fish').children.find(row=>row.lastElementChild.textContent.startsWith('−'));
  assert.ok(lost && !lost.hidden);
  assert.equal(lost.firstElementChild.lastElementChild.textContent,'0%');
  assert.match(ids.get('forecast-explainer').textContent,/Живец/);
  assert.equal(ids.get('forecast-weather-details').children.length,8);
  assert.equal(ids.get('forecast-weather-next').children.length,2);
  ui.renderForecast({...f,feedStatus:{pending:true,seconds:45}},weather,future);
  assert.match(ids.get('forecast-conditions').textContent,/через 0:45/);
  ui.renderForecast({...f,feeding:true,feedStatus:{pending:false,seconds:361}},weather,future);
  assert.match(ids.get('forecast-conditions').textContent,/ещё 6:01/);
  const nightWeights=contextualCatchShares(ITEMS.minnow,true,standardRules);
  ui.renderForecast({...f,weights:nightWeights}, {...weather,night:true},future);
  assert.equal(ids.get('forecast-fish').children.length,16);
  const burbot=ids.get('forecast-fish').children.find(e=>e.children[0].children[0].textContent.startsWith('Налим'));
  assert.notEqual(burbot.children[0].children[1].textContent,'0%');
  tabs[1].click();assert.equal(ids.get('fish-weather').hidden,false);assert.equal(ids.get('fish-forecast').hidden,true);
  tabs[2].click();assert.equal(ids.get('fish-guide').hidden,false);
});

test('real fishing controller forecasts selected bait, actual cast and zone access without consuming bait',async(t)=>{
  const savedDocument=globalThis.document,savedStorage=globalThis.localStorage;
  const noop=()=>{},gradient={addColorStop:noop};
  globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>gradient,fillRect:noop})})};
  globalThis.localStorage={getItem:()=>null,setItem:noop};
  try{
    const THREE=await import('three');
    const {createFishing}=await import('../js/06-fishing.js?v=polish1');
    const {createStorage}=await import('../js/17-storage.js?v=polish1');
    const loadout=createStorage();
    const scene=new THREE.Scene(),position=new THREE.Vector3(10,0,10);
    const audio=new Proxy({},{get:()=>noop});
    let hot=false,deep=false;
    const fishing=createFishing(scene,{canDrill:(x)=>x>0,depthAt:()=>5,inHotspot:()=>hot,inDeepZone:()=>deep,loadout,audio,setBore:noop});
    const weather={wind:0,snowfall:0,storm:0,night:false};
    const before=loadout.state.market.supplies.bloodworm;
    const f=fishing.getForecast(position,weather);
    assert.equal(f.bait,ITEMS.bloodworm.name);assert.equal(f.bottom,5);assert.equal(f.height,.1);
    assert.equal(loadout.state.market.supplies.bloodworm,before);
    assert.equal(f.hotspot,false);assert.equal(f.grades[2],90);
    hot=deep=true;
    const zone=fishing.getForecast(position,weather);
    assert.equal(zone.hotspot,true);assert.equal(zone.deepZone,true);assert.ok(zone.grades[2]>90&&zone.grades[2]<140);
    const tip=fishing.getForecast(position,weather,'tipup');
    assert.equal(tip.realChance,.4);assert.deepEqual(tip.interval,[720,720]);
    assert.deepEqual(tip.weights,contextualCatchShares(ITEMS.minnow,false,standardRules,null,true));
    const flags=createFishing(new THREE.Scene(),{canDrill:()=>true,depthAt:()=>5,loadout,audio,setBore:noop});
    flags.addRemoteHole({x:10,z:10,snow:0});
    assert.equal(flags.toggleTipUp(position),true);
    const minnows=loadout.state.market.supplies.minnow;
    assert.equal(flags.tipUpStock().free,minnows-1);
    assert.equal(flags.tipUpStock().reserved,1);
    assert.ok(flags.toggleTipUp(position));
    assert.equal(flags.tipUpStock().free,minnows);
    assert.equal(flags.tipUpStock().reserved,0);
    assert.ok(flags.toggleTipUp(position));
    const random=t.mock.method(Math,'random',()=>.1);
    flags.update(720,position,position,()=>0,0,null,false);
    assert.equal(flags.tipUpStock().free,minnows-1);
    assert.equal(flags.tipUpStock().reserved,0);
    assert.equal(loadout.state.market.supplies.minnow,minnows-1);
    const specimen=flags.state.nearHole.tipUp.fish;
    assert.ok(specimen?.massKg>0);
    random.mock.mockImplementation(()=>.95);
    const other=new THREE.Vector3(13.2,0,10),between=new THREE.Vector3(11.85,0,10);
    loadout.state.market.tipupCounts[STARTER.tipup]=2;
    flags.addRemoteHole(other);
    assert.equal(flags.toggleTipUp(other),true);
    flags.update(.1,between,between,()=>0,0,null,false);
    assert.equal(flags.state.nearHole.position.x,other.x);
    assert.equal(flags.state.nearTipUp.position.x,position.x);
    assert.equal(flags.state.nearTipUp.ready,true);
    flags.toggleSeat(between);
    assert.equal(flags.state.nearTipUp.ready,false);
    assert.equal(flags.hookTipUp(between),false);
    flags.toggleSeat(between);
    assert.equal(flags.toggleTipUp(between),true);
    assert.equal(flags.state.activeHole.position.x,position.x);
    assert.equal(flags.state.tipUpCount,1);
    assert.equal(flags.getNearbyHole(other).tipUp.ready,false);
    assert.equal(flags.state.phase,'reeling');
    assert.equal(flags.state.handPull,0);
    assert.equal(flags.state.castRig,null);
    flags.setReeling(true);
    flags.update(1/30,position,position,()=>0);
    assert.ok(flags.state.handPull>0);
    assert.equal(flags.networkAction().handPull,flags.state.handPull);
    assert.ok(flags.state.tipUpLoad>0);
    flags.setReeling(false);
    const pulled=flags.state.handPull;
    flags.update(1/30,position,position,()=>0);
    assert.equal(flags.state.handPull,pulled);
    assert.equal(specimen.recordDetails.method,'Жерлица');
    random.mock.restore();
    fishing.addRemoteHole({x:10,z:10,snow:0});
    const hole=fishing.getNearbyHole(position);
    hole.school={id:'roach',depth:4.9,until:100,chain:1};
    const next=fishing.getForecast(position,weather);
    assert.equal(next.school,true);
    assert.ok(next.weights.roach>zone.weights.roach);
    assert.equal(fishing.getForecast(position,weather,'rod','minnow').school,false);
    hole.school.depth=2;
    assert.equal(fishing.getForecast(position,weather).school,false);
    let now=1000;
    const timer=t.mock.method(performance,'now',()=>now);
    assert.equal(fishing.feed(position),true);
    assert.deepEqual(fishing.getForecast(position,weather).feedStatus,{pending:true,seconds:60});
    now+=60000;
    assert.deepEqual(fishing.getForecast(position,weather).feedStatus,{pending:false,seconds:420});
    assert.equal(fishing.getForecast(position,weather).feeding,true);
    assert.equal(fishing.feed(position),false);
    now+=420000;
    assert.equal(fishing.getForecast(position,weather).feedStatus,null);
    timer.mock.restore();
    fishing.setRemoteTipUps([{action:{tipUps:[{x:10,z:10,snow:0}]}}]);
    fishing.cast(position);
    assert.equal(fishing.state.phase,'idle');
    assert.equal(loadout.state.market.supplies.bloodworm,before);
    fishing.setRemoteTipUps([]);
    fishing.cast(position);
    loadout.setBait('minnow');
    const cast=fishing.getForecast(position,weather);
    assert.equal(cast.current,true);assert.equal(cast.bait,ITEMS.bloodworm.name);
    assert.equal(loadout.state.market.supplies.bloodworm,before-1);
  }finally{globalThis.document=savedDocument;globalThis.localStorage=savedStorage;}
});

test('mormyshka lowers, bites and can land a fish; early strike does not pull it out',async()=>{
  const savedDocument=globalThis.document,savedStorage=globalThis.localStorage,savedRandom=Math.random;
  const noop=()=>{},gradient={addColorStop:noop};
  const context=new Proxy({createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??noop});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  globalThis.localStorage={getItem:()=>null,setItem:noop};
  Math.random=()=>.10;
  try{
    const THREE=await import('three');
    const {createFishing}=await import('../js/06-fishing.js?v=polish1');
    const {createStorage}=await import('../js/17-storage.js?v=polish1');
    const loadout=createStorage(),scene=new THREE.Scene(),position=new THREE.Vector3(10,0,10),rodTip=new THREE.Vector3(10,1,10);
    const audio=new Proxy({},{get:()=>noop});let landed=null;
    const fishing=createFishing(scene,{canDrill:()=>true,depthAt:()=>5,loadout,audio,setBore:noop,onEvent:e=>{if(e.type==='landed')landed=e.fish;}});
    const weather={wind:0,snowfall:0,storm:0,night:false};fishing.setWeather(weather);
    loadout.equip('drop');assert.equal(loadout.state.market.bait,'jig');
    const preview=fishing.getForecast(position,weather,'rod','mebaru');
    assert.ok(preview.weights.pike>preview.weights.perch);assert.equal(preview.hypothetical,true);
    const actual=fishing.getForecast(position,weather);
    assert.ok(actual.weights.perch>0);assert.equal(actual.weights.pike,0);
    fishing.addRemoteHole({x:10,z:10,snow:0});fishing.cast(position);fishing.hook();
    assert.equal(fishing.state.phase,'waiting');
    let t=0;
    while(fishing.state.phase==='waiting'&&t<120){fishing.update(1/30,position,rodTip,()=>0);t+=1/30;}
    assert.equal(fishing.state.phase,'bite');assert.ok(fishing.state.biteRemaining>3);
    const remaining=fishing.state.biteRemaining;
    for(let i=0;i<30*20;i++)fishing.update(1/30,position,rodTip,()=>0,0,null,false);
    assert.equal(fishing.state.phase,'bite');
    assert.equal(fishing.state.biteRemaining,remaining,'a menu must not consume the bite window');
    fishing.hook();fishing.setReeling(true);
    for(let i=0;i<30*120&&fishing.state.phase==='reeling';i++){
      fishing.update(1/30,position,rodTip,()=>0,-Math.sign(fishing.state.fishSide));
    }
    assert.ok(landed,'starter mormyshka must be able to land fish');
    assert.equal(landed.id,'perch');
    assert.equal(fishing.state.catchCount,0);
    fishing.toggleSeat(position);
    assert.equal(fishing.dropCatch(position,new THREE.Vector3(0,0,-1),()=>0),true);
    for(let i=0;i<24;i++)fishing.update(1/30,position,rodTip,()=>0);
    assert.equal(fishing.frameState.iceFishCount,1);
    assert.equal(fishing.pickUpFish(new THREE.Vector3(5,0,5),true),false);
    assert.equal(fishing.pickUpFish(position),false,'ordinary V pickup still needs aim');
    assert.equal(fishing.pickUpFish(position,true),true,'nearby pickup works without aim');
    assert.equal(fishing.frameState.iceFishCount,0);
    assert.equal(fishing.depositCatch(noop),true);
    assert.equal(fishing.depositCatch(noop),false);
    assert.equal(fishing.state.catchCount,1);
    assert.equal(fishing.state.catches[0],landed);
  }finally{globalThis.document=savedDocument;globalThis.localStorage=savedStorage;Math.random=savedRandom;}
});
