import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../server/app.js';

let server; let base; let dataDir; let app;
const silent = { warn() {}, error() {}, log() {} };

async function req(method, url, { body, cookie } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

async function login(username, password) {
  const r = await req('POST', '/api/auth/login', { body: { username, password } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.cookie;
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'om-test-'));
  app = createApp({ dataDir, log: silent });
  app.bootstrapAdmin('admin-password-123');
  server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('contenu public sans authentification', async () => {
  const r = await req('GET', '/api/content');
  assert.equal(r.status, 200);
  assert.equal(r.data.content.steps.length, 7);
  assert.ok(r.data.content.programs.length > 10);
});

test('administration protégée', async () => {
  assert.equal((await req('GET', '/api/admin/content')).status, 401);
  assert.equal((await req('POST', '/api/auth/login', { body: { username: 'admin', password: 'faux' } })).status, 401);
});

test('statistiques anonymes : seuls les codes connus sont comptés', async () => {
  await req('POST', '/api/stats', { body: { answers: { sector: 'artisanat', nom: 'Ali', delegation: 'inconnue' }, programs: ['ona_accompagnement', 'x'] } });
  const cookie = await login('admin', 'admin-password-123');
  const s = (await req('GET', '/api/admin/stats', { cookie })).data;
  assert.equal(s.total, 1);
  assert.deepEqual(s.answers, { sector: { artisanat: 1 } });
  assert.deepEqual(s.programs, { ona_accompagnement: 1 });
});

test('parcours éditeur → validation administrateur → publication et historique', async () => {
  const admin = await login('admin', 'admin-password-123');
  const created = await req('POST', '/api/admin/users', { cookie: admin, body: { username: 'agent.apia', name: 'Agent APIA', role: 'editor', organismId: 'apia', password: 'editeur-apia-123' } });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const editor = await login('agent.apia', 'editeur-apia-123');

  const { data: { content } } = await req('GET', '/api/admin/content', { cookie: editor });
  const prog = structuredClone(content.programs.find((p) => p.id === 'apia_primes'));
  prog.amount = { fr: 'Jusqu’à 30 % (exemple)', ar: 'إلى غاية 30 % (مثال)' };
  prog.verification = { ...prog.verification, date: '2026-12-01', status: 'verifie' };

  // Un éditeur ne peut pas modifier la fiche d'un autre organisme ni publier directement.
  const other = structuredClone(content.programs.find((p) => p.id === 'cree'));
  assert.equal((await req('POST', '/api/admin/changes', { cookie: editor, body: { collection: 'programs', action: 'update', entityId: 'cree', data: other } })).status, 403);
  assert.equal((await req('POST', '/api/admin/changes', { cookie: editor, body: { collection: 'rules', action: 'update', entityId: 'agricole', data: content.rules[0] } })).status, 403);

  const sub = await req('POST', '/api/admin/changes', { cookie: editor, body: { collection: 'programs', action: 'update', entityId: 'apia_primes', data: prog, publish: true } });
  assert.equal(sub.status, 200);
  assert.equal(sub.data.change.status, 'pending');
  let pub = await req('GET', '/api/content');
  assert.notEqual(pub.data.content.programs.find((p) => p.id === 'apia_primes').amount.fr, prog.amount.fr, 'pas publié avant validation');

  assert.equal((await req('POST', `/api/admin/changes/${sub.data.change.id}/approve`, { cookie: editor, body: {} })).status, 403);
  const ok = await req('POST', `/api/admin/changes/${sub.data.change.id}/approve`, { cookie: admin, body: {} });
  assert.equal(ok.status, 200);
  pub = await req('GET', '/api/content');
  assert.equal(pub.data.content.programs.find((p) => p.id === 'apia_primes').amount.fr, prog.amount.fr);

  const hist = await req('GET', '/api/admin/history?collection=programs&entityId=apia_primes', { cookie: admin });
  assert.equal(hist.data[0].after.amount.fr, prog.amount.fr);
  assert.ok(hist.data[0].before.amount.fr);

  const reviews = (await req('GET', '/api/admin/reviews', { cookie: editor })).data;
  assert.ok(reviews.every((r) => r.id !== 'apia_primes'), 'fiche vérifiée retirée des fiches à revoir');
});

test('une modification incohérente est refusée (référence cassée)', async () => {
  const admin = await login('admin', 'admin-password-123');
  // Supprimer un organisme utilisé par des programmes
  const del = await req('POST', '/api/admin/changes', { cookie: admin, body: { collection: 'organisms', action: 'delete', entityId: 'apia', publish: true } });
  assert.equal(del.status, 422);
  assert.ok(del.data.problems.length > 0);
  // Règle qui cite une réponse inexistante
  const { data: { content } } = await req('GET', '/api/admin/content', { cookie: admin });
  const rule = structuredClone(content.rules[0]);
  rule.conditions = [{ question: 'sector', operator: 'any', values: ['espace'] }];
  const bad = await req('POST', '/api/admin/changes', { cookie: admin, body: { collection: 'rules', action: 'update', entityId: rule.id, data: rule, publish: true } });
  assert.equal(bad.status, 422);
});

test('l’administrateur crée une règle publiée immédiatement, utilisée par le moteur', async () => {
  const admin = await login('admin', 'admin-password-123');
  const rule = {
    id: 'tourisme_ontt', name: { fr: 'Tourisme → ONTT', ar: 'السياحة' }, active: true, priority: 74,
    conditions: [{ question: 'sector', operator: 'any', values: ['tourisme'] }],
    programs: ['bfpme_financement'], organismId: 'ontt', explanation: { fr: 'Projet touristique.', ar: 'مشروع سياحي.' }, nextStep: { fr: '', ar: '' },
  };
  const r = await req('POST', '/api/admin/changes', { cookie: admin, body: { collection: 'rules', action: 'create', data: rule, publish: true } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.change.status, 'approved');
  const pub = await req('GET', '/api/content');
  assert.ok(pub.data.content.rules.some((x) => x.id === 'tourisme_ontt'));
});

test('les données sont conservées sur disque', async () => {
  const db = JSON.parse(fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8'));
  assert.ok(db.content.rules.some((x) => x.id === 'tourisme_ontt'));
  assert.ok(db.users.every((u) => u.passwordHash.startsWith('scrypt$')));
});

test('fichiers statiques et en-têtes de sécurité', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await fetch(`${base}/../package.json`)).status, 404);
});
