import { starterProfile } from './starter-profile.js';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const sessionLifetime = 90 * 24 * 60 * 60 * 1000;

function credentials(name, password) {
  if (typeof name !== 'string' || typeof password !== 'string') return null;
  const displayName = name.normalize('NFKC').trim();
  if (!/^[\p{L}\p{N}_ -]{2,24}$/u.test(displayName) || password.length < 8 || password.length > 128) return null;
  return { displayName, nameKey: displayName.toLowerCase(), password };
}

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  if (!salt || !/^[a-f0-9]{128}$/.test(hash || '')) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createAuth(pool) {
  async function createSession(player) {
    const token = randomBytes(32).toString('base64url');
    await pool.query('INSERT INTO sessions (token_hash, player_id, expires_at) VALUES ($1, $2, $3)',
      [hashToken(token), player.id, new Date(Date.now() + sessionLifetime)]);
    return { token, player: { id: player.id, name: player.name } };
  }

  return {
    async register(name, password) {
      const input = credentials(name, password);
      if (!input) return { error: 'Имя должно содержать 2–24 символа, пароль — от 8 до 128 символов.' };
      const passwordHash = await hashPassword(input.password);
      const result = await pool.query(
        `WITH new_player AS (
          INSERT INTO players (name, name_key, password_hash) VALUES ($1, $2, $3)
          ON CONFLICT (name_key) DO NOTHING RETURNING id, name
        ), new_profile AS (
          INSERT INTO player_profiles (player_id, revision, state)
          SELECT id, 1, $4::jsonb FROM new_player RETURNING player_id
        ) SELECT p.id, p.name FROM new_player p JOIN new_profile s ON s.player_id=p.id`,
        [input.displayName, input.nameKey, passwordHash, starterProfile()]);
      if (!result.rows.length) return { error: 'Это имя уже занято.' };
      return createSession(result.rows[0]);
    },
    async login(name, password) {
      const input = credentials(name, password);
      if (!input) return { error: 'Неверное имя или пароль.' };
      const result = await pool.query('SELECT id, name, password_hash FROM players WHERE name_key = $1', [input.nameKey]);
      const player = result.rows[0];
      if (!player || !await verifyPassword(input.password, player.password_hash)) return { error: 'Неверное имя или пароль.' };
      return createSession(player);
    },
    async current(token) {
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
      const result = await pool.query('SELECT p.id, p.name FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.token_hash = $1 AND s.expires_at > now()', [hashToken(token)]);
      return result.rows[0] || null;
    },
    async logout(token) {
      if (typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
    },
  };
}
