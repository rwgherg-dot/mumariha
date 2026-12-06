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
