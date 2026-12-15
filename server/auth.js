// Mots de passe (scrypt) et sessions en mémoire (cookie HttpOnly).
import crypto from 'node:crypto';

const KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const [algo, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, KEYLEN);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

export function randomPassword() {
  return crypto.randomBytes(9).toString('base64url');
}

export const MIN_PASSWORD_LENGTH = 10;

export class Sessions {
  constructor(ttlMs = 8 * 3600 * 1000) {
    this.ttl = ttlMs;
    this.map = new Map();
  }

  create(userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    this.map.set(token, { userId, expires: Date.now() + this.ttl });
    return token;
  }

  get(token) {
    if (!token) return null;
    const s = this.map.get(token);
    if (!s) return null;
    if (s.expires < Date.now()) { this.map.delete(token); return null; }
    s.expires = Date.now() + this.ttl; // expiration glissante
    return s;
  }

  destroy(token) { this.map.delete(token); }

  destroyUser(userId, exceptToken) {
    for (const [t, s] of this.map) if (s.userId === userId && t !== exceptToken) this.map.delete(t);
  }
}

export function parseCookies(header) {
  const out = {};
  (header || '').split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

// Limiteur simple (tentatives de connexion, statistiques).
export class RateLimiter {
  constructor(max, windowMs) {
    this.max = max;
    this.windowMs = windowMs;
    this.map = new Map();
  }

  hit(key) {
    const now = Date.now();
    let e = this.map.get(key);
    if (!e || e.reset < now) { e = { count: 0, reset: now + this.windowMs }; this.map.set(key, e); }
    e.count += 1;
    if (this.map.size > 10000) for (const [k, v] of this.map) if (v.reset < now) this.map.delete(k);
    return e.count <= this.max;
  }
}
