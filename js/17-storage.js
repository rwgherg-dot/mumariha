const KEY = 'mumarikha.journal.v1';
const MAX_HISTORY = 240;

function fresh() {
  return { settings: { volume: 0.60, sensitivity: 1 }, catches: [], species: {}, fishCount: 0, totalWeight: 0 };
}

function clamp(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

export function createStorage() {
  const state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === 'object') {
      state.settings.volume = clamp(saved.settings?.volume, 0, 1, state.settings.volume);
      state.settings.sensitivity = clamp(saved.settings?.sensitivity, 0.25, 2, state.settings.sensitivity);
      state.catches = Array.isArray(saved.catches) ? saved.catches.filter(validCatch).slice(0, MAX_HISTORY) : [];
      state.fishCount = Math.floor(clamp(saved.fishCount, 0, 100000000, state.catches.length));
      state.totalWeight = clamp(saved.totalWeight, 0, 100000000, state.catches.reduce((sum, fish) => sum + fish.massKg, 0));
      for (const item of Object.values(saved.species || {})) {
        if (!validCatch(item)) continue;
        state.species[item.id] = { ...item, count: Math.floor(clamp(item.count, 1, 100000000, 1)) };
      }
    }
  } catch {
    // A fresh diary remains available when storage is disabled or corrupt.
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  }

  function addCatch(specimen) {
    if (!validCatch(specimen)) return null;
    const fish = { id: specimen.id, name: specimen.name.slice(0, 40), massKg: specimen.massKg, at: Date.now() };
    const record = state.species[fish.id];
    state.species[fish.id] = { ...(record && record.massKg >= fish.massKg ? record : fish), count: (record?.count || 0) + 1 };
    state.catches.unshift(fish);
    if (state.catches.length > MAX_HISTORY) state.catches.pop();
    state.fishCount++;
    state.totalWeight += fish.massKg;
    save();
    return fish;
  }

  function setSetting(name, value) {
    if (name === 'volume') state.settings.volume = clamp(value, 0, 1, state.settings.volume);
    else if (name === 'sensitivity') state.settings.sensitivity = clamp(value, 0.25, 2, state.settings.sensitivity);
    else return;
    save();
  }

  return { state, addCatch, setSetting };
}

function validCatch(fish) {
  return Boolean(fish && typeof fish.id === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(fish.id) &&
    typeof fish.name === 'string' && Number.isFinite(fish.massKg) && fish.massKg > 0 && fish.massKg < 100);
}