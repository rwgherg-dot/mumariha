import { MAX_ACTIVE_TIPUPS, mapQuote } from './40-economy-rules.js?v=econ2';
import { ITEMS, STARTER, SUPPLIES, fishPrice, canKeepMinnow, migrateSave } from './20-tackle.js?v=market3';

const KEY = 'mumarikha.journal.v1';
const MAX_HISTORY = 240;

function readCollection(input) {
  const valid = x => Number.isInteger(x) && x>0 && x<=4;
  const owned = Array.isArray(input?.owned) ? [...new Set(input.owned.filter(id=>/^[012]:[1-4]$/.test(id)))] : [];
  const equipped = [0,1,2].map(slot=>{
    const id=input?.equipped?.[slot];
    return valid(id) && owned.includes(slot+':'+id) ? id : 0;
  });
  return { owned,equipped,lastGift:Number.isSafeInteger(input?.lastGift)?input.lastGift:0 };
}

export function createFreshProfile() {
  return { collection:readCollection(), settings: { volume: 0.60, sensitivity: 1 }, catches: [], species: {}, fishCount: 0, totalWeight: 0, rewardCredits: 0,
    market: { mapUntil: 0, cash: 0, unsold: [], owned: [], tipupCounts: { 'base-tipup': 1 }, bait: 'bloodworm', equipped: { ...STARTER }, supplies: { ...SUPPLIES } },
  };
}

function validBait(id) {
  return id === 'jig' || (typeof id === 'string' && Boolean(ITEMS[id]?.hook));
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

export function createStorage() {
  const state = createFreshProfile();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      state.collection=readCollection(saved.collection);
      state.settings.volume = clamp(saved.settings?.volume, 0, 1, state.settings.volume);
      state.settings.sensitivity = clamp(saved.settings?.sensitivity, 0.25, 2, state.settings.sensitivity);
      state.catches = Array.isArray(saved.catches) ? saved.catches.filter(validCatch).slice(0, MAX_HISTORY) : [];
      state.fishCount = Math.floor(clamp(saved.fishCount, 0, 100000000, state.catches.length));
      state.totalWeight = clamp(saved.totalWeight, 0, 100000000, state.catches.reduce((sum, fish) => sum + fish.massKg, 0));
      state.rewardCredits = Math.floor(clamp(saved.rewardCredits, 0, 1e12, 0));
      const oldMarket = migrateSave(saved.market);
      if (oldMarket && typeof oldMarket === 'object') {
        const market = state.market;
        if (validBait(oldMarket.bait)) market.bait = oldMarket.bait;
        market.mapUntil = Number.isFinite(oldMarket.mapUntil) && oldMarket.mapUntil>0 ? oldMarket.mapUntil : 0;
        market.cash = Math.floor(clamp(oldMarket.cash, 0, 1e12, 0));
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
        for (const slot of [...Object.keys(STARTER), 'light']) {
          const item = ITEMS[oldMarket.equipped?.[slot]];
          if (item?.slot === slot && (!item.price || market.owned.includes(item.id))) market.equipped[slot] = item.id;
        }
        for (const id of Object.keys(SUPPLIES)) {
          market.supplies[id] = Math.floor(clamp(oldMarket.supplies?.[id], 0, 9999, SUPPLIES[id]));
        }
        for (const fish of market.unsold) state.fishCount = Math.max(state.fishCount, fish.saleId);
      }
      for (const item of Object.values(saved.species || {})) {
        if (!validCatch(item)) continue;
        state.species[item.id] = { ...item, count: Math.floor(clamp(item.count, 1, 100000000, 1)) };
      }
    }
  } catch {
    // A fresh diary remains available when storage is disabled or corrupt.
  }

  let onSave = null;
  let writesLocked=false;
  function save() {
    if(writesLocked)return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    onSave?.(state);
  }

  function addCatch(specimen) {
    if (!validCatch(specimen)) return null;
    const fish = { id: specimen.id, name: specimen.name.slice(0, 40), massKg: specimen.massKg, lengthCm: specimen.lengthCm, grade: specimen.grade, rarity: specimen.rarity, at: Date.now() };
    const record = state.species[fish.id];
    state.species[fish.id] = { ...(record && record.massKg >= fish.massKg ? record : fish), count: (record?.count || 0) + 1 };
    state.catches.unshift(fish);
    if (state.catches.length > MAX_HISTORY) state.catches.pop();
    state.fishCount++;
    state.totalWeight += fish.massKg;
    state.market.unsold.push({ ...fish, saleId: state.fishCount });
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

  function sell(saleId) {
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
  function buy(id) {
    if (!Object.hasOwn(ITEMS, id)) return false;
    const item = ITEMS[id];
    if (item.legacy || !item.price || market.cash < item.price || (item.slot !== 'tipup' && market.owned.includes(id))) return false;
    if (item.slot === 'tipup') {
      market.tipupCounts ||= { [STARTER.tipup]: 1 };
      if ((market.tipupCounts[id] || 0) >= MAX_ACTIVE_TIPUPS) return false;
      market.tipupCounts[id] = (market.tipupCounts[id] || 0) + 1;
      if (!market.owned.includes(id)) market.owned.push(id);
    } else if (item.slot === 'supply') {
      if (market.supplies[id] + item.quantity > 9999) return false;
      market.supplies[id] += item.quantity;
    } else market.owned.push(id);
    if (item.slot === 'light' || item.slot === 'nod') market.equipped[item.slot] = id;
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
    if (!Object.hasOwn(SUPPLIES, id) || market.supplies[id] <= 0) return false;
    market.supplies[id]--;
    save();
    return true;
  }

  const rig = Object.fromEntries(Object.entries(STARTER).map(([slot, id]) => [slot, ITEMS[id]]));
  function getRig() {
    for (const [slot, id] of Object.entries(market.equipped)) {
      if (slot === 'light') continue;
      rig[slot] = ITEMS[id] || ITEMS[STARTER[slot]];
    }
    return rig;
  }

  function applyRemote(remote) {
    if (!remote || typeof remote !== 'object' || !remote.market || !remote.settings) return false;
    // Replace rather than merge: a missing property must never inherit the
    // previously loaded player's equipment, rewards or other progress.
    const incoming=JSON.parse(JSON.stringify(remote));
    const defaults=createFreshProfile();
    const nextMarket={...defaults.market,...migrateSave(incoming.market)};
    for(const key of Object.keys(market))delete market[key];
    Object.assign(market,nextMarket);
    market.owned = Array.isArray(market.owned) ? market.owned.filter(id=>ITEMS[id]) : [];
    market.supplies = Object.fromEntries(Object.keys(SUPPLIES).map(id=>[id,Math.floor(clamp(market.supplies?.[id],0,9999,SUPPLIES[id]))]));
    market.mapUntil = Number.isFinite(remote.market.mapUntil) && remote.market.mapUntil>0 ? remote.market.mapUntil : 0;
    if(!incoming.market.tipupCounts)market.tipupCounts=Object.fromEntries(Object.values(ITEMS).filter(item => item.slot === 'tipup')
      .map(item => [item.id, item.id === STARTER.tipup || market.owned.includes(item.id) ? 1 : 0]));
    if (!validBait(market.bait)) market.bait = 'bloodworm';
    market.equipped = {...STARTER,...market.equipped};
    for (const slot of Object.keys(STARTER)) {const item=ITEMS[market.equipped[slot]]; if(item?.slot!==slot || (item.price&&!market.owned.includes(item.id))) market.equipped[slot]=STARTER[slot];}
    const nod = ITEMS[market.equipped.nod];
    if (nod?.slot !== 'nod' || (nod.price && !market.owned.includes(nod.id))) market.equipped.nod = STARTER.nod;
    const rodItem = ITEMS[market.equipped?.rod];
    if (!rodItem || rodItem.slot !== 'rod' || (rodItem.price && !market.owned.includes(rodItem.id))) {
      market.equipped.rod = STARTER.rod;
    }
    for(const key of Object.keys(state))if(key!=='market')delete state[key];
    Object.assign(state, defaults, incoming, { market,collection:readCollection(incoming.collection) });
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    return true;
  }

  function buyMap(now = Date.now()) {
    const quote = mapQuote(now);
    if (market.mapUntil > now || market.cash < quote.price) return false;
    market.cash -= quote.price;
    market.mapUntil = quote.until;
    save();
    return true;
  }

  function confirmDonation(fish) {
    market.unsold=market.unsold.filter(f=>f.saleId!==fish.saleId || f.at!==fish.at);
    // The relay already committed this profile change in the tree transaction.
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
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
    if(!Number.isSafeInteger(round) || round<=collection.lastGift) return null;
    const choices=catalog.filter(item=>item.id && !collection.owned.includes(item.slot+':'+item.id));
    const gift=choices[Math.floor(Math.random()*choices.length)];
    collection.lastGift=round;
    if(gift) collection.owned.push(gift.slot+':'+gift.id);
    else market.cash+=5000;
    save();
    return gift || {name:'5 000 ₽'};
  }

  return { state, lockWrites(){writesLocked=true;}, confirmDonation, equipSkin, treeGift, buyMap, keepMinnow, grantAdminBalance() { if (market.cash < 1000000000) {market.cash = 1000000000; save();} }, addCatch, setSetting, sell, buy, equip, setBait, consumeSupply, getRig, applyRemote, onSave(callback) { onSave = callback; } };
}

function validCatch(fish) {
  return Boolean(fish && typeof fish.id === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(fish.id) &&
    typeof fish.name === 'string' && Number.isFinite(fish.massKg) && fish.massKg > 0 && fish.massKg < 100);
}

