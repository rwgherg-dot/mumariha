import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { createAuth } from './auth.js';

const allowedOrigin = 'https://rwgherg-dot.github.io';
const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }) : null;
const auth = pool && createAuth(pool);
let initialization;
const attempts = new Map();

async function initialize() {
  if (!pool) throw new Error('DATABASE_URL is missing');
  if (!initialization) initialization = readFile(new URL('./schema.sql', import.meta.url), 'utf8')
    .then(sql => pool.query(sql))
    .catch(error => { initialization = null; throw error; });
  await initialization;
}

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Access-Control-Allow-Origin': allowedOrigin, 'Cache-Control': 'no-store' } });
}

export async function api(request, ip) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== allowedOrigin) return reply({ error: 'Forbidden' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
    'Access-Control-Allow-Origin': allowedOrigin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '600',
  }});
  try {
    await initialize();
    if (request.method === 'POST' && ['/api/register', '/api/login'].includes(url.pathname)) {
      const now = Date.now();
      for (const [key, entry] of attempts) if (entry.until <= now) attempts.delete(key);
      const entry = attempts.get(ip) || { count: 0, until: now + 60000 };
      if (++entry.count > 10) return reply({ error: 'Слишком много попыток. Попробуйте позже.' }, 429);
      attempts.set(ip, entry);
      const text = await request.text();
      if (text.length > 1024) return reply({ error: 'Слишком большой запрос.' }, 413);
      const data = JSON.parse(text);
      const result = url.pathname === '/api/register' ? await auth.register(data.name, data.password) : await auth.login(data.name, data.password);
      return reply(result, result.error ? 400 : 200);
    }
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '');
    if (url.pathname === '/api/session' && request.method === 'GET') {
      const player = await auth.current(token);
      return player ? reply({ player }) : reply({ error: 'Войдите в профиль.' }, 401);
    }
    if (url.pathname === '/api/records' && request.method === 'GET') {
      const periods = { day: "24 hours", week: "7 days", all: null };
      const period = url.searchParams.get('period') || 'week';
      if (!Object.hasOwn(periods, period)) return reply({ error: 'Некорректный период.' }, 400);
      const result = await pool.query(`SELECT c.id, c.species_id, c.species_name, c.weight_kg, c.tackle, c.bait, c.method, c.caught_at, p.name
        FROM catches c JOIN players p ON p.id = c.player_id
        WHERE ($1::interval IS NULL OR c.caught_at >= now() - $1::interval)
        ORDER BY c.weight_kg DESC, c.caught_at ASC, c.id ASC LIMIT 100`, [periods[period]]);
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
          || !/^[a-z][a-z0-9-]{0,30}$/.test(fish.speciesId)
          || typeof fish.eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fish.eventId)
          || typeof fish.weightKg !== 'number' || !Number.isFinite(fish.weightKg) || fish.weightKg <= 0 || fish.weightKg >= 100) {
        return reply({ error: 'Некорректные данные улова.' }, 400);
      }
      await pool.query(`INSERT INTO catches (player_id, species_id, species_name, weight_kg, tackle, bait, method, client_event_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (player_id, client_event_id) DO NOTHING`,
        [player.id, fish.speciesId, fish.speciesName, fish.weightKg, fish.tackle, fish.bait, fish.method, fish.eventId]);
      return reply({ ok: true });
    }
    if (url.pathname === '/api/profile' && request.method === 'GET') {
      const player = await auth.current(token);
      if (!player) return reply({ error: 'Войдите в профиль.' }, 401);
      const result = await pool.query('SELECT revision, state FROM player_profiles WHERE player_id = $1', [player.id]);
      return reply({ player, profile: result.rows[0] || null });
    }
    if (url.pathname === '/api/profile' && request.method === 'POST') {
      const player = await auth.current(token);
      if (!player) return reply({ error: 'Войдите в профиль.' }, 401);
      const text = await request.text();
      if (text.length > 250000) return reply({ error: 'Профиль слишком большой.' }, 413);
      const data = JSON.parse(text);
      if (!data.state || typeof data.state !== 'object' || !Number.isSafeInteger(data.revision) || data.revision < 0) {
        return reply({ error: 'Некорректный профиль.' }, 400);
      }
      const result = data.revision === 0
        ? await pool.query('INSERT INTO player_profiles (player_id, revision, state) VALUES ($1, 1, $2) ON CONFLICT DO NOTHING RETURNING revision', [player.id, data.state])
        : await pool.query('UPDATE player_profiles SET state = $2, revision = revision + 1, updated_at = now() WHERE player_id = $1 AND revision = $3 RETURNING revision', [player.id, data.state, data.revision]);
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
