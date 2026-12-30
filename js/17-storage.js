import {defaultLength,extension,setExtension} from './37-nod.js?v=nodphysics1';
import {readDelivery,kitchenOrder,matchesQuote,serviceDay} from './74-kitchen.js?v=betaBalance1';
import {recordNotes} from './73-records.js?v=lake28b';
import {readCareer,createCareerActions,vehicleById} from './68-career.js?v=swim1';
import { MAX_ACTIVE_TIPUPS, mapQuote } from './40-economy-rules.js?v=betaBalance1';
import { ITEMS, STARTER, SUPPLIES, fishPrice, canKeepMinnow, migrateSave } from './20-tackle.js?v=swim1';

import { GAME_HOUR_MS } from './64-world-clock.js';

const KEY = 'mumarikha.journal.v1';
const SOLO_KEY = 'mumarikha.beta.solo.v1';
const MAX_HISTORY = 240;
const CAMERA_CATCHES = 5;
// Rent and overdue fees use the same game-hour duration as the world.
export const SNOWMOBILE_RENTAL=Object.freeze({price:180,hours:24,gameHourMs:GAME_HOUR_MS,latePerHour:10});
const RENTAL_DURATION=SNOWMOBILE_RENTAL.hours*SNOWMOBILE_RENTAL.gameHourMs;
function readRental(value){
  const until=Number.isSafeInteger(value?.until)&&value.until>0?value.until:0;
  const debt=Number.isSafeInteger(value?.debt)?Math.max(0,value.debt):0;
  if(!until)return debt?{until:0,debt}:null;
  // Old profiles used an absolute deadline; no retroactive offline penalties.
  const remainingMs=Number.isFinite(value.remainingMs)?Math.min(RENTAL_DURATION,value.remainingMs):Math.max(0,Math.min(RENTAL_DURATION,until-Date.now()));
  return {until,debt,remainingMs,model:vehicleById(value.model)?.id||'tour'};
}

function readCollection(input) {
  const valid = x => Number.isInteger(x) && x>0 && x<=4;
  const owned = Array.isArray(input?.owned) ? [...new Set(input.owned.filter(id=>/^[012]:[1-4]$/.test(id)))] : [];
  const equipped = [0,1,2].map(slot=>{
    const id=input?.equipped?.[slot];
    return valid(id) && owned.includes(slot+':'+id) ? id : 0;
  });
  return { owned,equipped,lastGift:Number.isSafeInteger(input?.lastGift)?input.lastGift:0,
    lastTreePayout:Number.isSafeInteger(input?.lastTreePayout)?input.lastTreePayout:0 };
}

export function createFreshProfile() {
  return { collection:readCollection(), settings: { volume: 0.60, sensitivity: 1 }, catches: [], species: {}, fishCount: 0, totalWeight: 0, rewardCredits: 0,
    market: { rodSets:[null,null,null], career:readCareer(), mapUntil: 0, deepTrophyUntil: 0, cash: 0, unsold: [], owned: [], tipupCounts: { 'base-tipup': 1 }, bait: 'bloodworm', equipped: { ...STARTER }, supplies: { ...SUPPLIES } },
  };
}

function validBait(id) {
  return id === 'jig' || (typeof id === 'string' && Boolean(ITEMS[id]?.hook));
}

// A ready rod contains only its tackle. Electronics, tip-ups and stock stay shared.
const rodParts=['rod','reel','line','leader','nod','sinker','hook','lure'];
function readRodSet(raw,market) {
  if(!validBait(raw?.bait))return null;
  const parts={};
  for(const slot of rodParts){
    const id=raw.parts?.[slot];
    const item=typeof id==='string' && ITEMS[id];
    if(item?.slot!==slot || (item.price&&!market.owned.includes(id)))return null;
    parts[slot]=id;
  }
  const normal=defaultLength(ITEMS[parts.nod]);
  const mm=Number.isInteger(raw.mm)?clamp(raw.mm,normal-35,normal+15,normal):normal;
  return {parts,bait:raw.bait,mm};
}

function readRodSets(source,market){
  return [0,1,2].map(i=>readRodSet(source?.[i],market));
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

export function createStorage({soloBeta = false, offlineRole = null, onWriteError} = {}) {
  const state = createFreshProfile();
  const journalKey = offlineRole ? 'mumariha.offline.'+offlineRole+'.v1' : soloBeta ? SOLO_KEY : KEY;
  function persist() {
    try { localStorage.setItem(journalKey, JSON.stringify(state)); }
    catch {
      onWriteError?.();
      onWriteError = null;
    }
  }
  try {
    // Seed solo play once from the last local journal. Leave account and sync data alone.
    const journal = localStorage.getItem(journalKey);
    const migrate = soloBeta && !offlineRole && journal === null;
    const saved = JSON.parse(migrate ? localStorage.getItem(KEY) : journal);
    if (saved && typeof saved === 'object') {
      state.collection=readCollection(saved.collection);
      state.settings.volume = clamp(saved.settings?.volume, 0, 1, state.settings.volume);
      state.settings.sensitivity = clamp(saved.settings?.sensitivity, 0.25, 2, state.settings.sensitivity);
      state.catches = Array.isArray(saved.catches) ? saved.catches.filter(validCatch).slice(0, MAX_HISTORY) : [];
      state.fishCount = Math.floor(clamp(saved.fishCount, 0, 100000000, state.catches.length));
      state.totalWeight = clamp(saved.totalWeight, 0, 100000000, state.catches.reduce((sum, fish) => sum + fish.massKg, 0));
      state.rewardCredits = Math.floor(clamp(saved.rewardCredits, 0, 1e12, 0));
      const oldMarket = saved.market && typeof saved.market==='object' ? migrateSave({...saved.market,owned:Array.isArray(saved.market.owned)?saved.market.owned:[],equipped:saved.market.equipped&&typeof saved.market.equipped==='object'?{...saved.market.equipped}:{}}) : null;
      if (oldMarket && typeof oldMarket === 'object') {
        const market = state.market;
        if (validBait(oldMarket.bait)) market.bait = oldMarket.bait;
        market.mapUntil = Number.isFinite(oldMarket.mapUntil) && oldMarket.mapUntil>0 ? oldMarket.mapUntil : 0;
        market.deepTrophyUntil=Number.isFinite(oldMarket.deepTrophyUntil)?Math.max(0,oldMarket.deepTrophyUntil):0;
        market.career=readCareer(oldMarket.career);
        market.sonarStart=Math.floor(clamp(oldMarket.sonarStart,0,state.fishCount,0));
        const delivery=readDelivery(oldMarket.delivery);if(delivery)market.delivery=delivery;
        market.cash = Math.floor(clamp(oldMarket.cash, 0, 1e12, 0));
        const rental=readRental(oldMarket.rental);if(rental)market.rental=rental;
        const known = new Set();
        if (Array.isArray(oldMarket.unsold)) {
          market.unsold = oldMarket.unsold.filter(fish => {
            if (!validCatch(fish) || !Number.isSafeInteger(fish.saleId) || fish.saleId < 1 || known.has(fish.saleId)) return false;
            known.add(fish.saleId);
            return true;
          });
        }
        if (Array.isArray(oldMarket.owned)) {
          market.owned = [...new Set(oldMarket.owned.filter(id => Object.hasOwn(ITEMS, id) && ITEMS[id].price && ITEMS[id].slot !== 'supply'))];
        }
        for (const item of Object.values(ITEMS).filter(item => item.slot === 'tipup')) {
          market.tipupCounts[item.id] = Math.floor(clamp(oldMarket.tipupCounts?.[item.id], 0, 999,
            item.id === STARTER.tipup || market.owned.includes(item.id) ? 1 : 0));
        }
        for (const slot of [...Object.keys(STARTER), 'light','sonar','camera']) {
          const item = ITEMS[oldMarket.equipped?.[slot]];
          if (item?.slot === slot && (!item.price || market.owned.includes(item.id))) market.equipped[slot] = item.id;
        }
        market.rodSets=readRodSets(oldMarket.rodSets,market);
        for (const id of Object.keys(SUPPLIES)) {
          market.supplies[id] = Math.floor(clamp(oldMarket.supplies?.[id], 0, 9999, SUPPLIES[id]));
        }
        for (const fish of market.unsold) state.fishCount = Math.max(state.fishCount, fish.saleId);
      }
      for (const item of Object.values(saved.species || {})) {
        if (!validCatch(item)) continue;
        state.species[item.id] = { ...item, count: Math.floor(clamp(item.count, 1, 100000000, 1)) };
      }
      if (migrate) persist();
    }
  } catch {
    // A fresh diary remains available when storage is disabled or corrupt.
  }

  let onSave = null;
  let writesLocked=false, rentalDirtyMs=0;
  function save() {
    if(writesLocked)return;
    rentalDirtyMs=0;
    persist();
    onSave?.(state);
  }

  function addCatch(specimen) {
    if (!validCatch(specimen)) return null;
    const fish = { id: specimen.id, name: specimen.name.slice(0, 40), massKg: specimen.massKg, lengthCm: specimen.lengthCm, grade: specimen.grade, rarity: specimen.rarity, at: Date.now() };
    const record = state.species[fish.id];
    if(record && fish.massKg>record.massKg)market.career.bests++;
    const entry={...fish,notes:recordNotes(specimen)};
    const best=record&&record.massKg>=fish.massKg?record:entry;
    state.species[fish.id] = { ...best, count: (record?.count || 0) + 1 };
    state.catches.unshift(entry);
    if (state.catches.length > MAX_HISTORY) state.catches.pop();
    state.fishCount++;
    state.totalWeight += fish.massKg;
    state.market.unsold.push({ ...fish, saleId: state.fishCount, priceVersion: 2 });
    save();
    return fish;
  }

  function setSetting(name, value) {
    if (name === 'volume') state.settings.volume = clamp(value, 0, 1, state.settings.volume);
    else if (name === 'sensitivity') state.settings.sensitivity = clamp(value, 0.25, 2, state.settings.sensitivity);
    else return;
    save();
  }

  const market = state.market;

  const cafeRequest=()=>kitchenOrder(market,rentalClock());
  function deliverFish(quote){
    const current=cafeRequest();
    if(writesLocked||!matchesQuote(quote,current))return 0;
    market.unsold=market.unsold.filter(f=>f.saleId!==current.saleId);
    market.delivery={day:current.day,paid:current.amount};
    market.cash+=current.amount;
    save();
    return current.amount;
  }

  function sellOthers(quote){
    const current=cafeRequest();
    if(writesLocked||!matchesQuote(quote,current))return 0;
    const total=market.unsold.reduce((s,f)=>s+(f.saleId===current.saleId?0:fishPrice(f)),0);
    if(!total)return 0;
    market.unsold=market.unsold.filter(f=>f.saleId===current.saleId);
    market.cash+=total;
    save();
    return total;
  }

  function sell(saleId) {
    if(writesLocked)return 0;
    const batch = saleId === undefined ? market.unsold : market.unsold.filter(fish => fish.saleId === saleId);
    if (!batch.length) return 0;
    const amount = batch.reduce((sum, fish) => sum + fishPrice(fish), 0);
    market.unsold = saleId === undefined ? [] : market.unsold.filter(fish => fish.saleId !== saleId);
    market.cash += amount;
    save();
    return amount;
  }

  function keepMinnow(saleId) {
    const fish=market.unsold.find(f=>f.saleId===saleId);
    if(!fish || !canKeepMinnow(fish) || market.supplies.minnow>=9999) return false;
    market.unsold=market.unsold.filter(f=>f.saleId!==saleId);
    market.supplies.minnow++;save();return true;
  }
  function payCafe(price) {
    if (writesLocked || !Number.isSafeInteger(price) || price<0 || market.cash<price) return false;
    if (price>0) {
      market.cash-=price;
      save();
    }
    return true;
  }
  const hasSonar=()=>market.owned.some(id=>ITEMS[id]?.slot==='sonar');
  // The account may receive or lose developer permissions after startup.
  // Never infer privileges from cash or persist them in a save.
  let sessionAdmin=false;
  function setSessionAdmin(allowed){sessionAdmin=allowed===true;}
  function cameraRequirement() {
    if(offlineRole==='admin'||sessionAdmin||market.owned.includes('ice-camera'))return '';
    if(!hasSonar())return 'Сначала купи любой эхолот и сохрани ещё '+CAMERA_CATCHES+' рыб в корыто.';
    const count=Math.max(0,state.fishCount-(market.sonarStart??0));
    return count<CAMERA_CATCHES?'После покупки эхолота сохрани улов в корыто · '+count+' из '+CAMERA_CATCHES:'';
  }
  function buy(id) {
    if(writesLocked)return false;
    if (!Object.hasOwn(ITEMS, id)) return false;
    const item = ITEMS[id];
    if (item.legacy || !item.price || market.cash < item.price || (item.slot !== 'tipup' && market.owned.includes(id))) return false;
    if(item.slot==='camera'&&cameraRequirement())return false;
    if(item.slot==='sonar'&&!hasSonar())market.sonarStart=state.fishCount;
    if (item.slot === 'tipup') {
      market.tipupCounts ||= { [STARTER.tipup]: 1 };
      if ((market.tipupCounts[id] || 0) >= MAX_ACTIVE_TIPUPS) return false;
      market.tipupCounts[id] = (market.tipupCounts[id] || 0) + 1;
      if (!market.owned.includes(id)) market.owned.push(id);
    } else if (item.slot === 'supply') {
      if (market.supplies[id] + item.quantity > 9999) return false;
      market.supplies[id] += item.quantity;
    } else market.owned.push(id);
    if (item.slot === 'light' || item.slot === 'nod' || item.slot === 'sonar' || item.slot === 'camera') market.equipped[item.slot] = id;
    market.cash -= item.price;
    save();
    return true;
  }

  function equip(id) {
    if (!Object.hasOwn(ITEMS, id)) return false;
    const item = ITEMS[id];
    if (item.slot === 'supply' || item.slot === 'chart' || (item.price && !market.owned.includes(id))) return false;
    market.equipped[item.slot] = id;
    if(item.slot==='lure')market.bait='jig';
    save();
    return true;
  }

  function setBait(id) {
    if (!validBait(id)) return false;
    if (id === market.bait) return true;
    market.bait = id;
    save();
    return true;
  }

  function consumeSupply(id) {
    if (!Object.hasOwn(SUPPLIES,id)||!Number.isSafeInteger(market.supplies[id])||market.supplies[id]<=0)return false;
    market.supplies[id]--;
    save();
    return true;
  }

  const rig = Object.fromEntries(Object.entries(STARTER).map(([slot, id]) => [slot, ITEMS[id]]));
  function currentRod(){
    return readRodSet({parts:market.equipped,bait:market.bait,mm:extension(ITEMS[market.equipped.nod])},market);
  }

  function storeRod(index,clear=false){
    if(writesLocked || ![0,1,2].includes(index))return false;
    const set=clear ? null : currentRod();
    if(!clear&&!set)return false;
    market.rodSets=market.rodSets.map((prev,i)=>i===index?set:prev);
    save();
    return true;
  }

  function chooseRod(index){
    const set=readRodSet(market.rodSets[index],market);
    if(writesLocked||!set)return false;
    Object.assign(market.equipped,set.parts);
    market.bait=set.bait;
    setExtension(ITEMS[set.parts.nod],set.mm);
    save();
    return true;
  }

  function getRig() {
    for (const [slot, id] of Object.entries(market.equipped)) {
      if (slot === 'light' || slot === 'sonar' || slot === 'camera') continue;
      rig[slot] = ITEMS[id] || ITEMS[STARTER[slot]];
    }
    return rig;
  }

  function applyRemote(remote) {
    if (!remote || typeof remote!=='object' || !remote.market || !remote.settings) return false;
    let incoming;
    try{incoming=JSON.parse(JSON.stringify(remote));}catch{return false;}
    if(!incoming.market||Array.isArray(incoming.market)||typeof incoming.market!=='object')return false;
    const defaults=createFreshProfile(), raw=incoming.market;
    const src=migrateSave({...raw,owned:Array.isArray(raw.owned)?raw.owned:[],equipped:raw.equipped&&typeof raw.equipped==='object'&&!Array.isArray(raw.equipped)?{...raw.equipped}:{}});
    const next={...defaults.market,...src};
    next.career=readCareer(src.career);
    const delivery=readDelivery(src.delivery);if(delivery)next.delivery=delivery;else delete next.delivery;
    next.cash=Math.floor(clamp(src.cash,0,1e12,0));
    const rental=readRental(src.rental);if(rental)next.rental=rental;else delete next.rental;
    next.owned=[...new Set(src.owned.filter(id=>typeof id==='string'&&Object.hasOwn(ITEMS,id)&&ITEMS[id].price&&ITEMS[id].slot!=='supply'))];
    next.supplies=Object.fromEntries(Object.keys(SUPPLIES).map(id=>[id,Math.floor(clamp(src.supplies?.[id],0,9999,SUPPLIES[id]))]));
    next.mapUntil=Number.isFinite(src.mapUntil)&&src.mapUntil>0?src.mapUntil:0;
    next.deepTrophyUntil=Number.isFinite(src.deepTrophyUntil)&&src.deepTrophyUntil>0?src.deepTrophyUntil:0;
    next.tipupCounts=Object.fromEntries(Object.values(ITEMS).filter(i=>i.slot==='tipup').map(i=>[i.id,
      Math.floor(clamp(src.tipupCounts?.[i.id],0,999,i.id===STARTER.tipup||next.owned.includes(i.id)?1:0))]));
    const owned=new Set(next.owned);
    next.equipped={...STARTER};
    for(const slot of [...Object.keys(STARTER),'light','sonar','camera']){
      const id=src.equipped?.[slot],item=Object.hasOwn(ITEMS,id)?ITEMS[id]:null;
      if(item?.slot===slot&&(!item.price||owned.has(id)))next.equipped[slot]=id;
    }
    next.rodSets=readRodSets(src.rodSets,next);
    if(!validBait(next.bait))next.bait='bloodworm';
    const ids=new Set();
    next.unsold=Array.isArray(src.unsold)?src.unsold.filter(f=>{
      if(!validCatch(f)||!Number.isSafeInteger(f.saleId)||f.saleId<1||ids.has(f.saleId))return false;
      ids.add(f.saleId);return true;
    }):[];
    const history=Array.isArray(incoming.catches)?incoming.catches.filter(validCatch).slice(0,MAX_HISTORY):[];
    const species=Object.create(null);
    for(const item of Object.values(incoming.species&&typeof incoming.species==='object'?incoming.species:{})){
      if(validCatch(item))species[item.id]={...item,count:Math.floor(clamp(item.count,1,1e8,1))};
    }
    const fishCount=next.unsold.reduce((n,f)=>Math.max(n,f.saleId),Math.floor(clamp(incoming.fishCount,0,1e8,history.length)));
    next.sonarStart=Math.floor(clamp(src.sonarStart,0,fishCount,0));
    const settings={...defaults.settings,volume:clamp(incoming.settings.volume,0,1,defaults.settings.volume),
      sensitivity:clamp(incoming.settings.sensitivity,.25,2,defaults.settings.sensitivity)};
    const normalized={...defaults,...incoming,settings,collection:readCollection(incoming.collection),catches:history,species,fishCount,
      totalWeight:clamp(incoming.totalWeight,0,1e8,history.reduce((sum,f)=>sum+f.massKg,0)),
      rewardCredits:Math.floor(clamp(incoming.rewardCredits,0,1e12,0))};
    for(const key of Object.keys(market))delete market[key];
    Object.assign(market,next);
    rentalDirtyMs=0;
    for(const key of Object.keys(state))if(key!=='market')delete state[key];
    Object.assign(state,normalized,{market});
    persist();
    return true;
  }

  let rentalServerAnchor=null;
  function setRentalServerTime(epoch){
    if(Number.isFinite(epoch)&&epoch>0)rentalServerAnchor={epoch,local:performance.now()};
  }
  function rentalClock(){return rentalServerAnchor?rentalServerAnchor.epoch+Math.max(0,performance.now()-rentalServerAnchor.local):Date.now();}
  function rentalStatus(){
    const lease=market.rental,until=lease?.until||0,debt=lease?.debt||0;
    const time=until?(lease.remainingMs??0):0;
    const remaining=Math.max(0,time),overdue=Math.max(0,-time);
    const late=Math.ceil(overdue/SNOWMOBILE_RENTAL.gameHourMs)*SNOWMOBILE_RENTAL.latePerHour;
    return {active:until>0,until,debt,remaining,overdue,late,model:lease?.model||'trail'};
  }
  function tickRental(ms,active=true){
    if(writesLocked||!active||!market.rental?.until||!Number.isFinite(ms)||ms<=0)return;
    market.rental.remainingMs-=ms;
    rentalDirtyMs+=ms;
    if(rentalDirtyMs>=10000)save();
  }
  function flushRentalTime(){if(rentalDirtyMs>0)save();}
  const hasRentalTime=()=>rentalDirtyMs>0;
  function rentSnowmobile(id='trail'){
    const q=rentalStatus(),model=vehicleById(id);
    if(writesLocked||!model||market.career.active||q.active||q.debt||market.cash<model.rent)return false;
    market.cash-=model.rent;
    market.rental={until:Math.floor(rentalClock())+RENTAL_DURATION,debt:0,remainingMs:RENTAL_DURATION,model:id};
    save();return true;
  }
  function returnSnowmobile(now=Math.floor(rentalClock())){
    const q=rentalStatus(now);
    if(writesLocked||!q.active)return null;
    const total=q.late+q.debt,paid=Math.min(market.cash,total),debt=total-paid;
    market.cash-=paid;
    if(debt)market.rental={until:0,debt};else delete market.rental;
    save();return {late:q.late,paid,debt};
  }
  function payRentalDebt(){
    const q=rentalStatus();
    if(writesLocked||q.active||!q.debt||market.cash<=0)return 0;
    const paid=Math.min(market.cash,q.debt);
    market.cash-=paid;
    if(q.debt>paid)market.rental={until:0,debt:q.debt-paid};else delete market.rental;
    save();return paid;
  }

  function buyMap(now = Date.now(),kind='trophy') {
    if(writesLocked||!["trophy","deep-trophy"].includes(kind))return false;
    const field=kind==="deep-trophy"?"deepTrophyUntil":"mapUntil";
    const quote = mapQuote(now);
    if (market[field] > now || market.cash < quote.price) return false;
    market.cash -= quote.price;
    market[field] = quote.until;
    save();
    return true;
  }

  function confirmDonation(fish) {
    market.unsold=market.unsold.filter(f=>f.saleId!==fish.saleId || f.at!==fish.at);
    // The relay already committed this profile change in the tree transaction.
    persist();
  }
  function equipSkin(slot,id,price) {
    const {owned,equipped}=state.collection;
    const key=slot+':'+id;
    if(id && !owned.includes(key)) {
      if(!Number.isSafeInteger(price) || price<=0 || market.cash<price) return false;
      market.cash-=price;
      owned.push(key);
    }
    equipped[slot]=id;
    save();
    return true;
  }
  function treeGift(round,catalog) {
    const collection=state.collection;
    if(writesLocked || !Number.isSafeInteger(round) || round<=collection.lastGift)return null;
    const choices=catalog.filter(item=>item.id && !collection.owned.includes(item.slot+':'+item.id));
    const gift=choices[Math.floor(Math.random()*choices.length)];
    const day=serviceDay(rentalClock());
    const payout=!gift && day>collection.lastTreePayout;
    collection.lastGift=round;
    if(gift)collection.owned.push(gift.slot+':'+gift.id);
    if(payout){
      collection.lastTreePayout=day;
      market.cash+=750;
    }
    save();
    return gift || (payout ? {name:'750 ₽'} : null);
  }

  const actions=createCareerActions(state,ITEMS,save,()=>writesLocked,rentalStatus);
  return { ...actions, state, setSessionAdmin, cameraRequirement, cafeRequest, deliverFish, sellOthers, payCafe, setRentalServerTime, rentalStatus, tickRental, flushRentalTime, hasRentalTime, rentSnowmobile, returnSnowmobile, payRentalDebt, lockWrites(){writesLocked=true;}, confirmDonation, equipSkin, treeGift, buyMap, keepMinnow, grantAdminBalance() { if (market.cash < 1000000000) {market.cash = 1000000000; save();} }, addCatch, setSetting, sell, buy, equip, setBait, consumeSupply, currentRod, storeRod, chooseRod, getRig, applyRemote, onSave(callback) { onSave = callback; } };
}

function validCatch(fish) {
  return Boolean(fish && typeof fish.id === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(fish.id) &&
    typeof fish.name === 'string' && Number.isFinite(fish.massKg) && fish.massKg > 0 && fish.massKg < 100);
}

