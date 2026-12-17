// Shared balance values for the client economy. No browser dependencies.
export const MAX_ACTIVE_TIPUPS = 3;
export const TIPUP_CHECK_SECONDS = 12 * 60;
export const TIPUP_BITE_CHANCE = 0.4;
export const TIPUP_RESPONSE_SECONDS = 120;
export const MAP_FULL_PRICE = 720;
export const MAP_PERIOD_MS = 12 * 60 * 60 * 1000;
const MSK_OFFSET_MS = 3 * 60 * 60 * 1000;
export const HOTSPOT_RATE = 1.12;
export const NORMAL_GRADES = [645, 255, 90, 10];
export const HOTSPOT_GRADES = [605, 235, 140, 20];

export function ownedTipUpLimit(counts) {
  return Math.min(MAX_ACTIVE_TIPUPS, Object.values(counts || {}).reduce((sum, n) =>
    sum + (Number.isSafeInteger(n) && n > 0 ? Math.min(MAX_ACTIVE_TIPUPS, n) : 0), 0));
}

export function tipUpPlacement(total, modelPlaced, owned) {
  if (total >= MAX_ACTIVE_TIPUPS) return 'total';
  if (modelPlaced >= owned) return 'model';
  return 'ok';
}

// No missed check consumes bait; no real-time catch-up after a pause.
export function tipUpTransition(flag, now, random = Math.random) {
  if (now < flag.mark) return 'wait';
  if (flag.ready) return 'expired';
  return random() < TIPUP_BITE_CHANCE ? 'bite' : 'retry';
}

export function mapQuote(now) {
  const slot = Math.floor((now + MSK_OFFSET_MS) / MAP_PERIOD_MS);
  const until = (slot + 1) * MAP_PERIOD_MS - MSK_OFFSET_MS;
  const price = Math.max(1, Math.min(MAP_FULL_PRICE, Math.ceil(MAP_FULL_PRICE * (until - now) / MAP_PERIOD_MS)));
  return { slot, until, price };
}

export function formatMapTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 3600) + ':' + String(Math.floor(seconds / 60) % 60).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export function hotspotGrades(grades, active) {
  // Preserve explicit administrator overrides and the four-band server protocol.
  return active && grades.every((n, i) => n === NORMAL_GRADES[i]) ? HOTSPOT_GRADES : grades;
}

export const TROPHY_RADIUS=55;
export const TROPHY_SPOTS=[[-650,-650],[-550,-450],[-450,-750],[-350,-350],[-250,-650],[-150,-450],[-50,-650],[-450,-250],[-350,-750],[-550,-550],[-250,-350],[-150,-750]];

export const DEEP_SPOT=[-350,-550];
export const DEEP_RADIUS=60;
