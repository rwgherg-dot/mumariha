import { ensureProfile } from './starter-profile.js';
import pg from 'pg';
import { donate, readTree } from './holiday.js';

export async function holidayState() {
  await initialize();
  return readTree(pool);
}
import { readFile } from 'node:fs/promises';
import { createAuth } from './auth.js';
import { recordCatch, checkRewards } from './rewards.js';

const allowedOrigins = new Set(['https://rwgherg-dot.github.io', 'https://sdfsoejiph4213.gitverse.site']);
const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) : null;
const auth = pool && createAuth(pool);
let initialization;
const attempts = new Map();
// Must agree with the client catch limits (kg).
export const species = {
  "perch": {
    "name": "Окунь",
    "max": 2.6
  },
  "bream": {
    "name": "Лещ",
    "max": 7
  },
  "pike": {
    "name": "Щука",
    "max": 18
  },
  "burbot": {
    "name": "Налим",
    "max": 11
  },
  "roach": {
    "name": "Плотва",
    "max": 1.65
  },
  "zander": {
    "name": "Судак",
    "max": 13
  },
  "ruff": {
    "name": "Ёрш",
    "max": 0.43
  },
  "silver-bream": {
    "name": "Густера",
    "max": 1.7
  },
  "ide": {
    "name": "Язь",
    "max": 5.8
  },
  "berch": {
    "name": "Берш",
    "max": 2.6
  },
  "dace": {
    "name": "Елец",
    "max": 0.8
  },
  "rudd": {
    "name": "Краснопёрка",
    "max": 1.7
  },
  "bleak": {
    "name": "Уклейка",
    "max": 0.23
  },
  "crucian": {
    "name": "Карась",
    "max": 3.8
  },
  "chub": {
    "name": "Голавль",
    "max": 5.5
  },
  "whitefish": {
    "name": "Сиг",
    "max": 5.4
  }
};


async function initialize() {
  if (!pool) { const error = new Error('DATABASE_URL is missing'); error.code = 'DATABASE_URL_MISSING'; throw error; }
  if (!initialization) initialization = readFile(new URL('./schema.sql', import.meta.url), 'utf8')
    .then(sql => pool.query(sql)).then(() => checkRewards(pool))
    .catch(error => { initialization = null; throw error; });
  await initialization;
}

export async function api(request, ip) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (!allowedOrigins.has(origin)) return Response.json({ error: 'Forbidden' }, { status: 403, headers: { 'Cache-Control': 'no-store', 'Vary': 'Origin' } });
  function reply(body, status = 200) {
    return Response.json(body, { status, headers: { 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store', 'Vary': 'Origin' } });
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
    'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '600',
  }});
  if (url.pathname === '/api/health' && request.method === 'GET') {
    try { await initialize(); return reply({ database: 'ready' }); }
    catch (error) {
      const code = typeof error.code === 'string' && /^[A-Z0-9_]{1,32}$/.test(error.code) ? error.code : 'DATABASE_ERROR';
      return reply({ database: 'unavailable', code }, 503);
    }
  }
  try {
    await initialize();
    if (request.method === 'POST' && ['/api/register', '/api/login'].includes(url.pathname)) {
      const text = await request.text();
      if (text.length > 1024) return reply({ error: 'Слишком большой запрос.' }, 413);
      const data = JSON.parse(text);
      const now = Date.now();
      for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
      const name = typeof data.name === 'string' ? data.name.normalize('NFKC').trim().toLowerCase().slice(0, 24) : '';
      const attemptKey = ip + ':' + name;
      const entry = attempts.get(attemptKey) || { count: 0, until: now + 60000 };
      if (++entry.count > 10) return reply({ error: 'Слишком много попыток. Попробуйте позже.' }, 429);
      attempts.set(attemptKey, entry);
      const result = url.pathname === '/api/register' ? await auth.register(data.name, data.password) : await auth.login(data.name, data.password);
      return reply(result, result.error ? 400 : 200);
    }
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (url.pathname === '/api/tree' && request.method === 'POST') {
      const player = await auth.current(token);
      if (!player) return reply({ error:'Войди в профиль для участия.' },401);
      const text=await request.text();
      if(text.length>1024) return reply({error:'Слишком большой запрос.'},413);
      const data=JSON.parse(text);
      if(!['saleId','at','revision','round'].every(k=>Number.isSafeInteger(data?.[k]) && data[k]>0))
        return reply({error:'Выбери рыбу из своего улова.'},400);
      const result=await donate(pool,player.id,data);
      return reply(result,result.error?409:200);
    }
    if (url.pathname === '/api/session' && request.method === 'GET') {
      const player = await auth.current(token);
      return player ? reply({ player }) : reply({ error: 'Войдите в профиль.' }, 401);
    }
    if (url.pathname === '/api/records' && request.method === 'GET') {
      const periods = { day: "24 hours", week: "7 days", all: null };
      const period = url.searchParams.get('period') || 'week';
      if (!Object.hasOwn(periods, period)) return reply({ error: 'Некорректный период.' }, 400);
      const speciesId = url.searchParams.get('species') || null;
      if (speciesId && !Object.hasOwn(species, speciesId)) return reply({ error: 'Неизвестный вид рыбы.' }, 400);
      const result = await pool.query(`SELECT c.id, c.species_id, c.species_name, c.weight_kg, c.tackle, c.bait, c.method, c.caught_at, p.name
        FROM catches c JOIN players p ON p.id = c.player_id
        LEFT JOIN weekly_leaders l ON l.species_id = c.species_id
        WHERE ($1::interval IS NULL OR c.caught_at >= now() - $1::interval)
          AND ($2 <> 'week' OR c.caught_at >= l.cycle_started_at)
          AND ($3::text IS NULL OR c.species_id = $3)
        ORDER BY c.weight_kg DESC, c.caught_at ASC, c.id ASC LIMIT 5`, [periods[period], period, speciesId]);
      return reply({ records: result.rows });
    }
    if (url.pathname === '/api/catches' && request.method === 'POST') {
      const player = await auth.current(token);
      if (!player) return reply({ error: 'Войдите в профиль.' }, 401);
      const text = await request.text();
      if (text.length > 4096) return reply({ error: 'Слишком большой запрос.' }, 413);
      const fish = JSON.parse(text);
      const fields = ['speciesId', 'speciesName', 'tackle', 'bait', 'method'];
      if (!fields.every(key => typeof fish[key] === 'string' && fish[key].length > 0 && fish[key].length <= 100)
          || !Object.hasOwn(species, fish.speciesId) || fish.speciesName !== species[fish.speciesId].name
          || typeof fish.eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fish.eventId)
          || typeof fish.weightKg !== 'number' || !Number.isFinite(fish.weightKg) || fish.weightKg <= 0 || fish.weightKg > species[fish.speciesId].max) {
        return reply({ error: 'Некорректные данные улова.' }, 400);
      }
      await recordCatch(pool, player.id, fish);
      return reply({ ok: true });
    }
    if (url.pathname === '/api/profile' && request.method === 'GET') {
      const player = await auth.current(token);
      if (!player) return reply({ error: 'Войдите в профиль.' }, 401);
      // A legacy account without a profile gets the server starter, not
      // whatever save happened to be open in its browser.
      await ensureProfile(pool,player.id);
      await checkRewards(pool);
      if (helicopterAdmins.has(player.name.normalize('NFKC').trim().toLowerCase())) {
        await pool.query(`UPDATE player_profiles SET state = jsonb_set(state, '{market,cash}', '1000000000'::jsonb), revision = revision + 1, updated_at = now()
          WHERE player_id = $1 AND COALESCE((state->'market'->>'cash')::numeric, 0) < 1000000000`, [player.id]);
      }
      const result = await pool.query('SELECT revision, state FROM player_profiles WHERE player_id = $1', [player.id]);
      return reply({ player, profile: result.rows[0] || null });
    }
    if (url.pathname === '/api/profile' && request.method === 'POST') {
      const player = await auth.current(token);
      if (!player) return reply({ error: 'Войдите в профиль.' }, 401);
      const text = await request.text();
      if (text.length > 250000) return reply({ error: 'Профиль слишком большой.' }, 413);
      const data = JSON.parse(text);
      if (!data.state || typeof data.state !== 'object' || !data.state.market || !Number.isFinite(data.state.market.cash) || data.state.market.cash < 0 || data.state.market.cash > 1000000000000 || (data.state.rewardCredits !== undefined && (!Number.isSafeInteger(data.state.rewardCredits) || data.state.rewardCredits < 0 || data.state.rewardCredits > 1000000000000)) || !Number.isSafeInteger(data.revision) || data.revision < 0) {
        return reply({ error: 'Некорректный профиль.' }, 400);
      }
      if(data.revision===0){
        await ensureProfile(pool,player.id);
        return reply({error:'Начальный профиль создан сервером. Загрузите профиль заново.'},409);
      }
      if (helicopterAdmins.has(player.name.normalize('NFKC').trim().toLowerCase())) data.state.market.cash = Math.max(1000000000, data.state.market.cash);
      const result = await pool.query('UPDATE player_profiles SET state = $2, revision = revision + 1, updated_at = now() WHERE player_id = $1 AND revision = $3 RETURNING revision', [player.id, data.state, data.revision]);
      if (!result.rows.length) return reply({ error: 'Профиль был изменён на другом устройстве.' }, 409);
      return reply({ revision: Number(result.rows[0].revision) });
    }
    if (url.pathname === '/api/logout' && request.method === 'POST') {
      await auth.logout(token);
      return reply({ ok: true });
    }
    return reply({ error: 'Не найдено.' }, 404);
  } catch (error) {
    console.error('Account API error:', error.message);
    return reply({ error: 'Сервис профилей временно недоступен.' }, 503);
  }
}

if (pool) setInterval(() => initialize().then(() => checkRewards(pool)).catch(error => console.error('Reward check:', error.message)), 60 * 1000).unref();

// WebSocket permissions come from the authenticated account, never the display nickname.
const helicopterAdmins = new Set(['admin777', 'admin_2']);
export async function publicIdentity(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  await initialize();
  const player = await auth.current(token);
  return player && { id: player.id, name: player.name,
    helicopter: helicopterAdmins.has(player.name.normalize('NFKC').trim().toLowerCase()) };
}
