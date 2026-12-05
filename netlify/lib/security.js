// Senhas (scrypt) e tokens de login (JWT HS256) usando só o Node.
import { scrypt as _scrypt, randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(_scrypt);
const N = 16384, R = 8, P = 1, KEYLEN = 32;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [alg, n, r, p, salt, hash] = String(stored).split('$');
    if (alg !== 'scrypt') return false;
    const expected = Buffer.from(hash, 'base64');
    const key = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: +n, r: +r, p: +p });
    return key.length === expected.length && timingSafeEqual(key, expected);
  } catch { return false; }
}

const b64u = (b) => Buffer.from(b).toString('base64url');

export function signToken(payload, secret, ttlSeconds = 30 * 24 * 3600, now = Date.now()) {
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET ausente ou curto demais (mínimo 32 caracteres)');
  const iat = Math.floor(now / 1000);
  const body = { ...payload, iat, exp: iat + ttlSeconds };
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const data = `${head}.${b64u(JSON.stringify(body))}`;
  return `${data}.${createHmac('sha256', secret).update(data).digest('base64url')}`;
}

export function verifyToken(token, secret, now = Date.now()) {
  try {
    if (!secret || secret.length < 32) return null;
    const [h, b, s] = String(token).split('.');
    if (!h || !b || !s) return null;
    if (JSON.parse(Buffer.from(h, 'base64url').toString()).alg !== 'HS256') return null;
    const good = createHmac('sha256', secret).update(`${h}.${b}`).digest();
    const got = Buffer.from(s, 'base64url');
    if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
    const body = JSON.parse(Buffer.from(b, 'base64url').toString());
    if (!body.exp || body.exp < Math.floor(now / 1000)) return null;
    return body;
  } catch { return null; }
}
