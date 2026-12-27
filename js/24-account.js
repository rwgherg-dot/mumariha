import {recordComparison} from './73-records.js?v=book3';
import { createFreshProfile } from './17-storage.js?v=betaBalance1';
const API = 'https://mumariha-rwgherg-7qfs.onreza.app/api/';
const ACCOUNT_KEY = 'mumarikha.account.v1';
const GAME_KEY = 'mumarikha.journal.v1';
const OWNER_KEY = 'mumarikha.profile.owner.v1';
const GUEST_KEY = 'mumarikha.guest.v1';

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}

function loadAccount() {
  try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY)) || null; } catch { return null; }
}

export function createAccount(document, storage) {
  let account = loadAccount();
  let saving = false, saveGeneration=0;
  let switching = false;
  let recovering = false;
  let conflict = false;
  let needsLogin = false;
  let period = 'week';
  const find = id => document.getElementById(id);
  const status = message => { find('account-status').textContent = message; };
  function persist() {
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    else localStorage.removeItem(ACCOUNT_KEY);
  }
  async function call(path, options = {}) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    timeout?.unref?.();
    try {
      const token=options.token??account?.token;
      const response=await fetch(API+path,{
        method:options.body?'POST':'GET',signal:controller.signal,
        headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
        ...(options.body?{body:JSON.stringify(options.body)}:{}),
      });
      let body;
      try{body=await response.json();}catch{body=null;}
      if(!response.ok){const error=new Error(body?.error||'Ошибка сервера профилей');error.status=response.status;throw error;}
      if(!body||typeof body!=='object')throw new Error('Сервер вернул неполный ответ.');
      return body;
    } catch(error) {
      if(controller.signal.aborted)throw new Error('Сервер не ответил вовремя. Изменения сохранены на устройстве.');
      throw error;
    } finally {clearTimeout(timeout);}
  }
  function updateView() {
    find('account-form').hidden = Boolean(account) && !needsLogin;
    find('account-register').hidden = needsLogin;
    if (needsLogin) find('account-name').value = account.name;
    find('account-logout').hidden = !account;
    find('account-conflict').hidden = !conflict;
    status(needsLogin ? 'Сессия закончилась. Войди снова, чтобы сохранить изменения.' : recovering ? 'Загружается профиль. До синхронизации прогресс не отправляется.' : account ? (conflict ? 'Профиль изменён на другом устройстве. Локальные изменения сохранены на этом устройстве.' : 'Игрок: ' + account.name) : 'Войди или зарегистрируйся, чтобы сохранить профиль и участвовать в рекордах.');
  }
  async function flush() {
    if (!account || saving || conflict || switching || recovering || needsLogin) return;
    saving = true;
    try {
      while (account?.dirty) {
        const snapshot = JSON.stringify(storage.state), sentGeneration=saveGeneration;
        const result = await call('profile', { body: { revision: account.revision, state: JSON.parse(snapshot) } });
        account.revision = Number(result.revision);
        // The rental clock changes in memory each frame, but only committed saves
        // should schedule another network write.
        account.dirty = sentGeneration !== saveGeneration;
        persist();
      }
      // Keep catches rejected by a previous relay version for the next sync.
      for (const entry of [...(account?.pending || [])]) {
        try {
          await call('catches', { body: entry });
        } catch (error) {
          if(error.status===400){
            // Permanent validation failure, not a lost fish or profile. Preserve a
            // local diagnostic rather than blocking every future sync and logout.
            try{const key='mumarikha.rejected-records.'+account.playerId;const raw=JSON.parse(localStorage.getItem(key)||'[]');
              localStorage.setItem(key,JSON.stringify([...(Array.isArray(raw)?raw:[]),{entry,message:error.message}].slice(-50)));
            }catch{}
          } else throw error;
        }
        const index = account?.pending?.indexOf(entry) ?? -1;
        if (index >= 0) account.pending.splice(index,1);
        persist();
      }
      updateView();
    } catch (error) {
      if (error.status === 401) needsLogin = true;
      if (error.status === 409) {
        try {
          const remote = await call('profile');
          if (JSON.stringify(canonical(remote.profile?.state)) === JSON.stringify(canonical(storage.state))) {
            account.revision = Number(remote.profile.revision);
            account.dirty = false;
            persist();
          } else conflict = true;
        } catch {}
      }
      if (conflict || needsLogin) updateView();
      else status('Не удалось сохранить профиль. Повторим при подключении.');
    } finally { saving = false; }
  }
  storage.onSave(() => {
    saveGeneration++;
    if (!account || switching || recovering) return;
    account.dirty = true;
    persist();
    void flush();
  });
  async function donateFish(fish,round) {
    if (!account || needsLogin || switching || recovering) throw new Error('Войди в профиль для участия.');
    if (saving || conflict) throw new Error('Дождись сохранения профиля.');
    if (account.dirty) await flush();
    if (saving || conflict || needsLogin || account.dirty || !account.revision)
      throw new Error('Сначала синхронизируй профиль.');
    saving=true;
    const body={saleId:fish.saleId,at:fish.at,revision:account.revision,round};
    try {
      let result;
      try { result=await call('tree',{body}); }
      catch(error) {
        if(error.status && error.status<500) throw error;
        result=await call('tree',{body});
      }
      account.revision=Number(result.revision);
      storage.confirmDonation(fish);
      persist();
      return result.tree;
    } catch(error) {
      if(error.status===401) needsLogin=true;
      throw error;
    } finally {
      saving=false;
      if(account.dirty) void flush();
    }
  }
  function setSwitching(value) {
    switching=value;
    for(const id of ['account-login','account-register','account-logout']) find(id).disabled=value;
  }
  async function signIn(register) {
    if(switching||saving)return;
    const name=find('account-name').value,password=find('account-password').value;
    setSwitching(true);
    let reload=false;
    try {
      // Keep new credentials provisional. A background autosave must never
      // use the new token with the old player's in-memory progress.
      const result=await call(register?'register':'login',{body:{name,password}});
      if(needsLogin&&account){
        if(String(result.player.id)!==String(account.playerId))throw new Error('Войди под прежним именем, чтобы сохранить изменения.');
        account.token=result.token;needsLogin=false;persist();setSwitching(false);
        await flush();await refresh();updateView();return;
      }
      const next={token:result.token,name:result.player.name,playerId:result.player.id,revision:0,dirty:false,pending:[]};
      let remote=await call('profile',{token:next.token});
      if(!remote.profile){
        // Compatibility with relays which have not yet been updated: only
        // send a brand-new starter state, never storage.state or guest data.
        try{await call('profile',{token:next.token,body:{revision:0,state:createFreshProfile()}});}
        catch(error){if(error.status!==409)throw error;}
        remote=await call('profile',{token:next.token});
      }
      if(!remote.profile||!remote.profile.state||!Number.isSafeInteger(Number(remote.profile.revision)))throw new Error('Не удалось получить новый профиль. Войди снова.');
      const previous=localStorage.getItem(GAME_KEY);
      if(!account&&previous)localStorage.setItem(GUEST_KEY,previous);
      // Replace the in-memory state before attaching the new account.
      if(!storage.applyRemote(remote.profile.state))throw new Error('Не удалось загрузить профиль.');
      next.revision=Number(remote.profile.revision);
      account=next;needsLogin=false;conflict=false;recovering=false;
      localStorage.setItem(OWNER_KEY,String(next.playerId));
      persist();storage.lockWrites();reload=true;location.reload();
    }catch(error){status(error.message);}
    finally{find('account-password').value='';if(!reload)setSwitching(false);}
  }
  async function resolveConflict(useServer) {
    if(switching||saving||!account)return;
    setSwitching(true);
    try {
      const remote = await call('profile');
      if (!remote.profile) throw new Error('Не найден серверный профиль');
      localStorage.setItem('mumarikha.profile.backup.v1', JSON.stringify(storage.state));
      account.revision = Number(remote.profile.revision);
      conflict = false;
      if (useServer) {
        localStorage.setItem(GAME_KEY, JSON.stringify(remote.profile.state));
        account.dirty = false;
        persist();
        location.reload();
      } else {
        const serverCredits = Number(remote.profile.state.rewardCredits || 0);
        const localCredits = Number(storage.state.rewardCredits || 0);
        if (serverCredits > localCredits) {
          storage.state.market.cash += serverCredits - localCredits;
          storage.state.rewardCredits = serverCredits;
          localStorage.setItem(GAME_KEY, JSON.stringify(storage.state));
        }
        account.dirty = true;
        persist();
        setSwitching(false);await flush();
        updateView();
      }
    } catch (error) { status(error.message); }
    finally{setSwitching(false);}
  }
  find('account-use-server').addEventListener('click', () => void resolveConflict(true));
  find('account-use-local').addEventListener('click', () => void resolveConflict(false));
  find('account-login').addEventListener('click', () => void signIn(false));
  find('account-register').addEventListener('click', () => void signIn(true));
  find('account-logout').addEventListener('click', async () => {
    await flush();
    if (saving || account?.dirty || account?.pending?.length) { status('Сначала дождись сохранения профиля.'); return; }
    if(switching||!account)return;
    setSwitching(true);
    try { await call('logout', { body: {} }); } catch { setSwitching(false);status('Не удалось выйти. Проверь подключение.'); return; }
    account=null;needsLogin=false;conflict=false;recovering=false;persist();
    localStorage.removeItem(OWNER_KEY);
    let guest;
    try{guest=JSON.parse(localStorage.getItem(GUEST_KEY));}catch{}
    storage.applyRemote(guest?.market&&guest?.settings?guest:createFreshProfile());
    storage.lockWrites();location.reload();
  });
  let recordsGeneration=0;
  async function records() {
    const generation=++recordsGeneration;
    const list = find('account-records');
    const comparison=find('record-comparison');
    comparison.hidden=true;
    list.textContent='Загружаем рекорды…';
    try {
      const data = await call('records?period=' + period + '&species=' + encodeURIComponent(find('record-species').value));
      if(generation!==recordsGeneration)return;
      list.replaceChildren();
      const leader=data.records?.[0];
      const species=find('record-species').value;
      comparison.textContent=species&&leader?.species_id===species?recordComparison(storage.state.species,leader):'';
      comparison.hidden=!comparison.textContent;
      if (!data.records?.length) { const li = document.createElement('li'); li.textContent = 'Пока нет рекордов'; list.append(li); }
      for (const item of (data.records||[]).slice(0, 5)) {
        const li = document.createElement('li');
        li.className = 'record-entry';
        const fish = document.createElement('span');
        fish.className = 'record-fish record-fish-' + (['perch', 'bream', 'pike', 'burbot'].includes(item.species_id) ? item.species_id : 'perch');
        fish.setAttribute('aria-hidden', 'true');
        fish.innerHTML = '<svg viewBox="0 0 96 64" xmlns="http://www.w3.org/2000/svg"><path class="fish-tail" d="M20 32 3 18v28z"/><path class="fish-body" d="M18 32c10-21 52-24 70 0-18 24-60 21-70 0Z"/><path class="fish-fin" d="m39 16 11-11 13 13M44 47l10 11 11-12"/><circle cx="76" cy="27" r="2.6" fill="#13252d"/></svg>';
        const details = document.createElement('span');
        details.className = 'record-details';
        const title = document.createElement('strong');
        const mine=account && (item.player_id!=null ? String(item.player_id)===String(account.playerId) : item.name===account.name);
        title.textContent = item.name+(mine?' · Вы':'');
        if(mine)li.classList.add('own-record');
        const gap=Math.max(0,Number(data.records[0].weight_kg)-Number(item.weight_kg));
        const catchLine = document.createElement('span');
        catchLine.textContent = `${item.species_name} · ${Number(item.weight_kg).toLocaleString('ru-RU',{maximumFractionDigits:3})} кг`;
        const tackleLine = document.createElement('small');
        tackleLine.textContent = [item.method, item.tackle, item.bait, Math.round(gap*1000)>0?'До лидера '+Math.round(gap*1000)+' г':item===leader?'Лидер':'Вес как у лидера'].filter(Boolean).join(' · ');
        details.append(title, catchLine, tackleLine);
        li.append(fish, details);
        list.append(li);
      }
    } catch { if(generation!==recordsGeneration)return;list.replaceChildren();const li = document.createElement('li'); li.textContent = 'Не удалось загрузить рекорды'; list.append(li); }
  }
  for (const button of document.querySelectorAll('[data-record-period]')) button.addEventListener('click', () => { period = button.dataset.recordPeriod;
    for (const tab of document.querySelectorAll('[data-record-period]')) tab.setAttribute('aria-pressed', tab === button);
    void records(); });
  find('record-species').addEventListener('change', () => void records());
  window.addEventListener('online', () => recovering?void refresh():void flush());
  setInterval(() => { if(recovering)void refresh();else if (account?.dirty || account?.pending?.length) void flush(); }, 30000);
  async function refresh() {
    if (!account || account.dirty || saving || conflict || switching) return;
    const current=account,startRevision=account.revision;
    try {
      const remote = await call('profile');
      if (current!==account||switching||account.revision!==startRevision)return;
      if (remote.profile && !account.dirty && !saving && !storage.hasRentalTime?.() && (recovering||Number(remote.profile.revision)>=account.revision) &&
        (Number(remote.profile.revision)!==account.revision||localStorage.getItem(OWNER_KEY)!==String(account.playerId)||
          JSON.stringify(canonical(remote.profile.state))!==JSON.stringify(canonical(storage.state)))) {
        if (!storage.applyRemote(remote.profile.state)) throw new Error('Не удалось загрузить профиль');
        account.revision = Number(remote.profile.revision);
        localStorage.setItem(OWNER_KEY,String(account.playerId));
        recovering=false;
        persist();
        window.dispatchEvent(new Event('account-profile-updated'));
        status('Профиль обновлён с сервера.');
      }
    } catch (error) {
      if(current!==account||switching)return;
      if (error.status === 401) { needsLogin = true; updateView(); }
      else status('Нет связи с сервером профиля.');
    }
  }
  if (account) {
    const owner=localStorage.getItem(OWNER_KEY);
    if(owner!==String(account.playerId)){
      // A stale local game belongs to another account. Quarantine it, never
      // upload it under this token. Fetch the authenticated player's profile.
      recovering=true;
      const backup='mumarikha.profile.backup.owner.'+(owner??'unknown');
      if(!localStorage.getItem(backup))localStorage.setItem(backup,JSON.stringify(storage.state));
      storage.applyRemote(createFreshProfile());
      account.dirty=false;persist();
      void refresh();
    }else if (account.dirty || account.pending?.length) void flush();
    else void refresh();
  }
  return {
    donateFish,
    sessionToken() { return account?.token || null; },
    hasAccount() { return Boolean(account?.token); },
    playerName() { return account?.name || 'Рыбак'; },
    show({ welcome = false } = {}) {
      find('account-back').textContent = welcome ? 'Играть без входа' : 'Назад';
      updateView();
      void refresh();
    },
    showRecords() { void records(); },
    refreshProfile:refresh,
    record(fish) {
      if (!account || switching || recovering || !fish.recordDetails) return;
      account.pending ||= [];
      account.pending.push({ eventId: crypto.randomUUID(), speciesId: fish.id, speciesName: fish.name, weightKg: fish.massKg, ...fish.recordDetails });
      persist();
      void flush();
    },
  };
}

