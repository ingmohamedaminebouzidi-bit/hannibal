// Application HTTP sans dépendance : API publique, authentification,
// API d'administration (changements soumis à validation) et fichiers statiques.
import crypto from 'node:crypto';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { COLLECTIONS, validateContent } from '../public/js/schema.js';
import { Store } from './store.js';
import {
  Sessions, RateLimiter, hashPassword, verifyPassword, parseCookies, randomPassword, MIN_PASSWORD_LENGTH,
} from './auth.js';
import {
  applyChange, canEdit, canSee, ChangeError, clone, entityTitle, findEntity, normalizeEntity,
  publicContent, recordStats, reviewList,
} from './content.js';
import { createStatic } from './static.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COOKIE = 'om_session';
const MAX_BODY = 1024 * 1024;
const HISTORY_MAX = 5000;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function send(res, status, body, headers = {}) {
  let data = Buffer.from(body === undefined ? '' : JSON.stringify(body));
  const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding', ...headers };
  if (data.length > 1024 && /\bgzip\b/.test(res.req?.headers['accept-encoding'] || '')) {
    data = zlib.gzipSync(data);
    h['Content-Encoding'] = 'gzip';
  }
  h['Content-Length'] = data.length;
  res.writeHead(status, h);
  res.end(data);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const type = req.headers['content-type'] || '';
    if (!type.startsWith('application/json')) {
      reject(new HttpError(415, 'Content-Type application/json attendu'));
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Requête trop volumineuse')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) { resolve({}); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'JSON invalide')); }
    });
    req.on('error', reject);
  });
}

const publicUser = (u) => u && ({
  id: u.id, username: u.username, name: u.name, role: u.role, organismId: u.organismId || null,
  active: u.active !== false, createdAt: u.createdAt,
});

const newId = () => crypto.randomBytes(8).toString('hex');

export function createApp({ dataDir, seedDir, publicDir = path.join(ROOT, 'public'), secureCookies = false, log = console } = {}) {
  const { store, created } = Store.open({ dataDir, seedDir });
  const db = () => store.db;
  const sessions = new Sessions();
  const loginLimiter = new RateLimiter(10, 15 * 60 * 1000);
  const statsLimiter = new RateLimiter(60, 60 * 60 * 1000);
  const serveStatic = createStatic(publicDir);

  const startupProblems = validateContent(db().content);
  if (startupProblems.length) {
    log.warn(`Attention : ${startupProblems.length} problème(s) dans le contenu. Lancez « npm run check-data ».`);
  }

  // ---------- routeur minimal ----------
  const routes = [];
  const route = (method, pattern, handler, opts = {}) => {
    const keys = [];
    const re = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}$`);
    routes.push({ method, re, keys, handler, opts });
  };

  function currentUser(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    const s = sessions.get(token);
    if (!s) return { user: null, token: null };
    const user = db().users.find((u) => u.id === s.userId && u.active !== false);
    return { user: user || null, token };
  }

  function cookie(token, maxAge) {
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookies ? '; Secure' : ''}`;
  }

  function addHistory(entry) {
    const h = db().history;
    h.push({ id: newId(), at: new Date().toISOString(), ...entry });
    if (h.length > HISTORY_MAX) h.splice(0, h.length - HISTORY_MAX);
  }

  function publish(change, reviewer) {
    const content = db().content;
    const before = clone(findEntity(content, change.collection, change.entityId));
    const next = applyChange(content, change); // lève ChangeError si invalide
    db().content = next;
    db().meta.version += 1;
    change.status = 'approved';
    change.reviewerId = reviewer.id;
    change.reviewerName = reviewer.name;
    change.reviewedAt = new Date().toISOString();
    addHistory({
      kind: 'content',
      collection: change.collection,
      entityId: change.entityId,
      title: change.title,
      action: change.action,
      before: change.action === 'create' ? null : before,
      after: change.action === 'delete' ? null : clone(change.data),
      authorName: change.authorName,
      reviewerName: reviewer.name,
      changeId: change.id,
      note: change.note || '',
    });
  }

  // ---------- API publique ----------
  route('GET', '/api/health', () => ({ ok: true, version: db().meta.version }));

  route('GET', '/api/content', (req, res) => {
    const etag = `W/"c${db().meta.version}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' });
      res.end();
      return undefined;
    }
    send(res, 200, { version: db().meta.version, content: publicContent(db().content) }, { ETag: etag, 'Cache-Control': 'no-cache' });
    return undefined;
  });

  route('POST', '/api/stats', async (req) => {
    const body = await readJson(req);
    if (!statsLimiter.hit(req.socket.remoteAddress || '')) return { ok: false };
    const ok = recordStats(db().stats, db().content, body);
    if (ok) store.saveSoon();
    return { ok };
  });

  // ---------- authentification ----------
  route('POST', '/api/auth/login', async (req, res) => {
    const body = await readJson(req);
    if (!loginLimiter.hit(req.socket.remoteAddress || '')) throw new HttpError(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
    const user = db().users.find((u) => u.username === String(body.username || '').trim().toLowerCase() && u.active !== false);
    if (!user || !verifyPassword(String(body.password || ''), user.passwordHash)) throw new HttpError(401, 'Identifiant ou mot de passe incorrect');
    const token = sessions.create(user.id);
    send(res, 200, { user: publicUser(user) }, { 'Set-Cookie': cookie(token, 8 * 3600) });
    return undefined;
  });

  route('POST', '/api/auth/logout', async (req, res, { token }) => {
    await readJson(req).catch(() => ({}));
    if (token) sessions.destroy(token);
    send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
    return undefined;
  });

  route('GET', '/api/auth/me', (req, res, { user }) => ({ user: publicUser(user) }), { auth: true });

  route('POST', '/api/auth/password', async (req, res, { user, token }) => {
    const body = await readJson(req);
    if (!verifyPassword(String(body.current || ''), user.passwordHash)) throw new HttpError(400, 'Mot de passe actuel incorrect');
    if (typeof body.next !== 'string' || body.next.length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `Au moins ${MIN_PASSWORD_LENGTH} caractères`);
    user.passwordHash = hashPassword(body.next);
    sessions.destroyUser(user.id, token);
    store.save();
    return { ok: true };
  }, { auth: true });

  // ---------- administration : contenu ----------
  route('GET', '/api/admin/content', (req, res, { user }) => ({
    version: db().meta.version,
    content: db().content,
    pending: db().changes.filter((c) => c.status === 'pending' && (user.role === 'admin' || c.authorId === user.id))
      .map(({ id, collection, entityId, action, authorName, createdAt }) => ({ id, collection, entityId, action, authorName, createdAt })),
  }), { auth: true });

  route('GET', '/api/admin/changes', (req, res, { user, query }) => {
    const status = query.get('status') || 'pending';
    return db().changes
      .filter((c) => (status === 'all' || c.status === status) && (user.role === 'admin' || c.authorId === user.id))
      .slice(-300)
      .reverse()
      .map((c) => ({ ...c, before: clone(findEntity(db().content, c.collection, c.entityId)) }));
  }, { auth: true });

  route('POST', '/api/admin/changes', async (req, res, { user }) => {
    const body = await readJson(req);
    const def = COLLECTIONS[body.collection];
    if (!def) throw new HttpError(400, 'Collection inconnue');
    const action = def.singleton ? 'update' : body.action;
    if (!['create', 'update', 'delete'].includes(action)) throw new HttpError(400, 'Action inconnue');
    const data = action === 'delete' ? null : normalizeEntity(body.collection, body.data || {});
    const entityId = def.singleton ? body.collection : (action === 'create' ? data?.id : String(body.entityId || ''));
    if (!canEdit(user, body.collection, action, entityId, data, db().content)) throw new HttpError(403, 'Vous n’avez pas le droit de modifier cette fiche');

    const change = {
      id: newId(),
      collection: body.collection,
      action,
      entityId,
      data,
      title: entityTitle(body.collection, data || findEntity(db().content, body.collection, entityId)),
      note: String(body.note || '').slice(0, 1000),
      authorId: user.id,
      authorName: user.name,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    // Validation immédiate pour un retour rapide à l'auteur.
    try {
      applyChange(db().content, change);
    } catch (err) {
      if (err instanceof ChangeError) throw new HttpError(422, err.message, { problems: err.problems });
      throw err;
    }
    if (body.publish && user.role === 'admin') publish(change, user);
    db().changes.push(change);
    store.save();
    return { change };
  }, { auth: true });

  route('POST', '/api/admin/changes/:id/approve', async (req, res, { user, params }) => {
    await readJson(req).catch(() => ({}));
    if (user.role !== 'admin') throw new HttpError(403, 'Réservé à l’administrateur général');
    const change = db().changes.find((c) => c.id === params.id);
    if (!change || change.status !== 'pending') throw new HttpError(404, 'Changement introuvable ou déjà traité');
    try {
      publish(change, user);
    } catch (err) {
      if (err instanceof ChangeError) throw new HttpError(422, err.message, { problems: err.problems });
      throw err;
    }
    store.save();
    return { change };
  }, { auth: true });

  route('POST', '/api/admin/changes/:id/reject', async (req, res, { user, params }) => {
    const body = await readJson(req);
    if (user.role !== 'admin') throw new HttpError(403, 'Réservé à l’administrateur général');
    const change = db().changes.find((c) => c.id === params.id);
    if (!change || change.status !== 'pending') throw new HttpError(404, 'Changement introuvable ou déjà traité');
    Object.assign(change, {
      status: 'rejected', reviewerId: user.id, reviewerName: user.name, reviewedAt: new Date().toISOString(),
      comment: String(body.comment || '').slice(0, 1000),
    });
    store.save();
    return { change };
  }, { auth: true });

  route('POST', '/api/admin/changes/:id/withdraw', async (req, res, { user, params }) => {
    await readJson(req).catch(() => ({}));
    const change = db().changes.find((c) => c.id === params.id);
    if (!change || change.status !== 'pending' || change.authorId !== user.id) throw new HttpError(404, 'Changement introuvable');
    change.status = 'withdrawn';
    store.save();
    return { change };
  }, { auth: true });

  route('GET', '/api/admin/history', (req, res, { user, query }) => {
    const collection = query.get('collection');
    const entityId = query.get('entityId');
    const limit = Math.min(Number(query.get('limit')) || 200, 1000);
    return db().history
      .filter((h) => (!collection || h.collection === collection) && (!entityId || h.entityId === entityId))
      .filter((h) => user.role === 'admin' || (h.kind === 'content' && canSee(user, h.collection, h.after || h.before || {})))
      .slice(-limit)
      .reverse();
  }, { auth: true });

  route('GET', '/api/admin/reviews', (req, res, { user }) => reviewList(db().content, user), { auth: true });

  route('GET', '/api/admin/stats', () => db().stats, { auth: true });

  route('GET', '/api/admin/export', (req, res, { user }) => {
    if (user.role !== 'admin') throw new HttpError(403, 'Réservé à l’administrateur général');
    send(res, 200, db().content, { 'Content-Disposition': `attachment; filename="contenu-orientation-mahdia-v${db().meta.version}.json"` });
    return undefined;
  }, { auth: true });

  // ---------- administration : utilisateurs ----------
  const requireAdmin = (user) => { if (user.role !== 'admin') throw new HttpError(403, 'Réservé à l’administrateur général'); };

  function checkUserFields(body, isNew) {
    const out = {};
    if (isNew) {
      const username = String(body.username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new HttpError(400, 'Identifiant : 3 à 40 caractères (lettres, chiffres, . _ -)');
      if (db().users.some((u) => u.username === username)) throw new HttpError(400, 'Cet identifiant existe déjà');
      out.username = username;
    }
    if (body.name !== undefined) {
      out.name = String(body.name).trim().slice(0, 100);
      if (!out.name) throw new HttpError(400, 'Nom obligatoire');
    }
    if (body.role !== undefined) {
      if (!['admin', 'editor'].includes(body.role)) throw new HttpError(400, 'Rôle inconnu');
      out.role = body.role;
    }
    if (body.organismId !== undefined) {
      out.organismId = body.organismId || null;
      if (out.organismId && !db().content.organisms.some((o) => o.id === out.organismId)) throw new HttpError(400, 'Organisme inconnu');
    }
    if (body.active !== undefined) out.active = Boolean(body.active);
    if (body.password) {
      if (String(body.password).length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `Mot de passe : au moins ${MIN_PASSWORD_LENGTH} caractères`);
      out.passwordHash = hashPassword(String(body.password));
    }
    return out;
  }

  route('GET', '/api/admin/users', (req, res, { user }) => { requireAdmin(user); return db().users.map(publicUser); }, { auth: true });

  route('POST', '/api/admin/users', async (req, res, { user }) => {
    requireAdmin(user);
    const body = await readJson(req);
    if (!body.password) throw new HttpError(400, 'Mot de passe obligatoire');
    const fields = checkUserFields(body, true);
    const u = { id: newId(), role: 'editor', active: true, createdAt: new Date().toISOString(), ...fields };
    if (!u.name) throw new HttpError(400, 'Nom obligatoire');
    if (u.role === 'editor' && !u.organismId) throw new HttpError(400, 'Un éditeur doit être rattaché à un organisme');
    db().users.push(u);
    addHistory({ kind: 'user', action: 'create', entityId: u.id, title: u.username, authorName: user.name });
    store.save();
    return { user: publicUser(u) };
  }, { auth: true });

  route('PUT', '/api/admin/users/:id', async (req, res, { user, params }) => {
    requireAdmin(user);
    const body = await readJson(req);
    const u = db().users.find((x) => x.id === params.id);
    if (!u) throw new HttpError(404, 'Utilisateur introuvable');
    const fields = checkUserFields(body, false);
    const merged = { ...u, ...fields };
    if (merged.role === 'editor' && !merged.organismId) throw new HttpError(400, 'Un éditeur doit être rattaché à un organisme');
    const admins = db().users.filter((x) => x.role === 'admin' && x.active !== false && x.id !== u.id);
    if (!admins.length && (merged.role !== 'admin' || merged.active === false)) throw new HttpError(400, 'Il faut garder au moins un administrateur actif');
    Object.assign(u, fields);
    if (fields.passwordHash || fields.active === false) sessions.destroyUser(u.id);
    addHistory({ kind: 'user', action: 'update', entityId: u.id, title: u.username, authorName: user.name });
    store.save();
    return { user: publicUser(u) };
  }, { auth: true });

  // ---------- dispatch ----------
  async function handle(req, res) {
    Object.entries(SECURITY_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;

    if (pathname.startsWith('/api/')) {
      const r = routes.find((x) => x.method === req.method && x.re.test(pathname));
      if (!r) { send(res, 404, { error: 'Introuvable' }); return; }
      const m = pathname.match(r.re);
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const { user, token } = currentUser(req);
      try {
        if ((r.opts.auth || pathname.startsWith('/api/admin/')) && !user) throw new HttpError(401, 'Connexion requise');
        const result = await r.handler(req, res, { user, token, params, query: url.searchParams });
        if (result !== undefined && !res.headersSent) send(res, 200, result);
      } catch (err) {
        if (err instanceof HttpError) send(res, err.status, { error: err.message, ...err.extra });
        else { log.error(err); send(res, 500, { error: 'Erreur interne' }); }
      }
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') { send(res, 405, { error: 'Méthode non autorisée' }); return; }
    if (pathname === '/admin') { res.writeHead(301, { Location: '/admin/' }); res.end(); return; }
    try {
      if (serveStatic(req, res, pathname)) return;
      // Application à page unique : les chemins inconnus renvoient l'accueil.
      if (!path.extname(pathname) && serveStatic(req, res, pathname.startsWith('/admin/') ? '/admin/' : '/')) return;
    } catch (err) {
      log.error(err);
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Introuvable');
  }

  // Premier lancement : création du compte administrateur.
  function bootstrapAdmin(password = process.env.ADMIN_PASSWORD) {
    if (db().users.length) return null;
    const pw = password || randomPassword();
    db().users.push({
      id: newId(), username: 'admin', name: 'Administrateur', role: 'admin', organismId: null, active: true,
      createdAt: new Date().toISOString(), passwordHash: hashPassword(pw),
    });
    store.save();
    return { username: 'admin', password: pw, generated: !password };
  }

  return { handle, store, created, bootstrapAdmin, sessions };
}
