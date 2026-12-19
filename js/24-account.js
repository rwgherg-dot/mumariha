const API = 'https://mumariha-rwgherg-7qfs.onreza.app/api/';
const ACCOUNT_KEY = 'mumarikha.account.v1';
const GAME_KEY = 'mumarikha.journal.v1';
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
  let saving = false;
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
    const response = await fetch(API + path, {
      method: options.body ? 'POST' : 'GET',
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(account?.token ? { Authorization: 'Bearer ' + account.token } : {}) },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    const body = await response.json();
    if (!response.ok) { const error = new Error(body.error || 'Ошибка подключения'); error.status = response.status; throw error; }
    return body;
  }
  function updateView() {
    find('account-form').hidden = Boolean(account) && !needsLogin;
    find('account-register').hidden = needsLogin;
    if (needsLogin) find('account-name').value = account.name;
    find('account-logout').hidden = !account;
    find('account-conflict').hidden = !conflict;
    status(needsLogin ? 'Сессия закончилась. Войди снова, чтобы сохранить изменения.' : account ? (conflict ? 'Профиль изменён на другом устройстве. Локальные изменения сохранены на этом устройстве.' : 'Игрок: ' + account.name) : 'Войди или зарегистрируйся, чтобы сохранить профиль и участвовать в рекордах.');
  }
  async function flush() {
    if (!account || saving || conflict) return;
    saving = true;
    try {
      while (account?.dirty) {
        const snapshot = JSON.stringify(storage.state);
        const result = await call('profile', { body: { revision: account.revision, state: JSON.parse(snapshot) } });
        account.revision = Number(result.revision);
        account.dirty = snapshot !== JSON.stringify(storage.state);
        persist();
      }
      // Keep catches rejected by a previous relay version for the next sync.
      for (const entry of [...(account?.pending || [])]) {
        try {
          await call('catches', { body: entry });
        } catch (error) {
          if (error.status === 400) continue;
          throw error;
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
    if (!account) return;
    account.dirty = true;
    persist();
    void flush();
  });
  async function donateFish(fish,round) {
    if (!account || needsLogin) throw new Error('Войди в профиль для участия.');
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
  async function signIn(register) {
    const name = find('account-name').value;
    const password = find('account-password').value;
    try {
      const result = await call(register ? 'register' : 'login', { body: { name, password } });
      if (needsLogin && account) {
        if (String(result.player.id) !== String(account.playerId)) throw new Error('Войди под прежним именем, чтобы сохранить изменения.');
        account.token = result.token;
        needsLogin = false;
        persist();
        await flush();
        await refresh();
        updateView();
        return;
      }
      account = { token: result.token, name: result.player.name, playerId: result.player.id, revision: 0, dirty: false, pending: [] };
      const remote = await call('profile');
      const existing = localStorage.getItem(GAME_KEY);
      if (existing) localStorage.setItem(GUEST_KEY, existing);
      if (remote.profile) {
        account.revision = Number(remote.profile.revision);
        localStorage.setItem(GAME_KEY, JSON.stringify(remote.profile.state));
      } else if (register) {
        const saved = await call('profile', { body: { revision: 0, state: storage.state } });
        account.revision = Number(saved.revision);
      } else {
        localStorage.removeItem(GAME_KEY);
      }
      persist();
      location.reload();
    } catch (error) { account = loadAccount(); status(error.message); }
    finally { find('account-password').value = ''; }
  }
  async function resolveConflict(useServer) {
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
        await flush();
        updateView();
      }
    } catch (error) { status(error.message); }
  }
  find('account-use-server').addEventListener('click', () => void resolveConflict(true));
  find('account-use-local').addEventListener('click', () => void resolveConflict(false));
  find('account-login').addEventListener('click', () => void signIn(false));
  find('account-register').addEventListener('click', () => void signIn(true));
  find('account-logout').addEventListener('click', async () => {
    await flush();
    if (saving || account?.dirty || account?.pending?.length) { status('Сначала дождись сохранения профиля.'); return; }
    try { await call('logout', { body: {} }); } catch { status('Не удалось выйти. Проверь подключение.'); return; }
    account = null;
    persist();
    const guest = localStorage.getItem(GUEST_KEY);
    if (guest) localStorage.setItem(GAME_KEY, guest); else localStorage.removeItem(GAME_KEY);
    location.reload();
  });
  async function records() {
    const list = find('account-records');
    list.replaceChildren();
    try {
      const data = await call('records?period=' + period + '&species=' + encodeURIComponent(find('record-species').value));
      if (!data.records.length) { const li = document.createElement('li'); li.textContent = 'Пока нет рекордов'; list.append(li); }
      for (const item of data.records.slice(0, 5)) {
        const li = document.createElement('li');
        li.className = 'record-entry';
        const fish = document.createElement('span');
        fish.className = 'record-fish record-fish-' + (['perch', 'bream', 'pike', 'burbot'].includes(item.species_id) ? item.species_id : 'perch');
        fish.setAttribute('aria-hidden', 'true');
        fish.innerHTML = '<svg viewBox="0 0 96 64" xmlns="http://www.w3.org/2000/svg"><path class="fish-tail" d="M20 32 3 18v28z"/><path class="fish-body" d="M18 32c10-21 52-24 70 0-18 24-60 21-70 0Z"/><path class="fish-fin" d="m39 16 11-11 13 13M44 47l10 11 11-12"/><circle cx="76" cy="27" r="2.6" fill="#13252d"/></svg>';
        const details = document.createElement('span');
        details.className = 'record-details';
        const title = document.createElement('strong');
        title.textContent = item.name;
        const catchLine = document.createElement('span');
        catchLine.textContent = `${item.species_name} · ${Number(item.weight_kg).toLocaleString('ru-RU',{maximumFractionDigits:3})} кг`;
        const tackleLine = document.createElement('small');
        tackleLine.textContent = [item.method, item.tackle, item.bait].filter(Boolean).join(' · ');
        details.append(title, catchLine, tackleLine);
        li.append(fish, details);
        list.append(li);
      }
    } catch { const li = document.createElement('li'); li.textContent = 'Не удалось загрузить рекорды'; list.append(li); }
  }
  for (const button of document.querySelectorAll('[data-record-period]')) button.addEventListener('click', () => { period = button.dataset.recordPeriod;
    for (const tab of document.querySelectorAll('[data-record-period]')) tab.setAttribute('aria-pressed', tab === button);
    void records(); });
  find('record-species').addEventListener('change', () => void records());
  window.addEventListener('online', () => void flush());
  setInterval(() => { if (account?.dirty || account?.pending?.length) void flush(); }, 30000);
  async function refresh() {
    if (!account || account.dirty || saving || conflict) return;
    try {
      const remote = await call('profile');
      if (remote.profile && Number(remote.profile.revision) !== account.revision && !account.dirty && !saving) {
        if (!storage.applyRemote(remote.profile.state)) throw new Error('Не удалось загрузить профиль');
        account.revision = Number(remote.profile.revision);
        persist();
        window.dispatchEvent(new Event('account-profile-updated'));
        status('Профиль обновлён с сервера.');
      }
    } catch (error) {
      if (error.status === 401) { needsLogin = true; updateView(); }
      else status('Нет связи с сервером профиля.');
    }
  }
  if (account) {
    if (account.dirty || account.pending?.length) void flush();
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
    record(fish) {
      if (!account || !fish.recordDetails) return;
      account.pending ||= [];
      account.pending.push({ eventId: crypto.randomUUID(), speciesId: fish.id, speciesName: fish.name, weightKg: fish.massKg, ...fish.recordDetails });
      persist();
      void flush();
    },
  };
}
