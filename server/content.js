// Règles métier côté serveur : droits, application des changements,
// fiches à revoir, contenu public et statistiques anonymes.
import {
  COLLECTIONS, getPath, setPath, validateContent, localize,
} from '../public/js/schema.js';

export const clone = (x) => JSON.parse(JSON.stringify(x));

// Ne garde que les champs décrits dans le schéma.
export function normalizeEntity(collection, data) {
  const def = COLLECTIONS[collection];
  const out = {};
  for (const f of def.fields) {
    let v = getPath(data, f.key);
    if (v === undefined) continue;
    if (typeof v === 'string') v = v.trim();
    if (f.type === 'i18n' && v && typeof v === 'object') {
      v = { fr: String(v.fr ?? '').trim(), ar: String(v.ar ?? '').trim() };
    }
    if (f.type === 'i18nList' && Array.isArray(v)) {
      v = v.map((x) => ({ fr: String(x?.fr ?? '').trim(), ar: String(x?.ar ?? '').trim() }))
        .filter((x) => x.fr || x.ar);
    }
    setPath(out, f.key, v);
  }
  return out;
}

// Un éditeur ne peut modifier que les fiches de son organisme.
export function canEdit(user, collection, action, entityId, data, content) {
  const def = COLLECTIONS[collection];
  if (!def || !user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'editor' || def.adminOnly || !user.organismId) return false;
  if (collection === 'organisms') {
    return action === 'update' && entityId === user.organismId && (!data || data.id === user.organismId);
  }
  if (collection === 'programs') {
    const existing = (content.programs || []).find((p) => p.id === entityId);
    if (action !== 'create' && (!existing || existing.organismId !== user.organismId)) return false;
    if (action !== 'delete' && (!data || data.organismId !== user.organismId)) return false;
    return true;
  }
  return false;
}

export function canSee(user, collection, entity) {
  if (user.role === 'admin') return true;
  if (collection === 'organisms') return entity.id === user.organismId;
  if (collection === 'programs') return entity.organismId === user.organismId;
  return false;
}

export class ChangeError extends Error {
  constructor(message, problems = []) {
    super(message);
    this.problems = problems;
  }
}

// Applique un changement à une copie du contenu et la valide entièrement.
export function applyChange(content, change) {
  const def = COLLECTIONS[change.collection];
  if (!def) throw new ChangeError('Collection inconnue');
  const next = { ...content };
  if (def.singleton) {
    if (change.action !== 'update') throw new ChangeError('Action impossible sur les paramètres');
    next[change.collection] = clone(change.data);
  } else {
    const list = (content[change.collection] || []).slice();
    const idx = list.findIndex((x) => x.id === change.entityId);
    if (change.action === 'create') {
      if (def.fixed) throw new ChangeError('Création impossible pour cette collection');
      if (list.some((x) => x.id === change.data.id)) throw new ChangeError(`L’identifiant « ${change.data.id} » existe déjà`);
      list.push(clone(change.data));
    } else if (change.action === 'update') {
      if (idx < 0) throw new ChangeError('Fiche introuvable (supprimée entre-temps ?)');
      if (change.data.id !== change.entityId) throw new ChangeError('L’identifiant ne peut pas être modifié');
      list[idx] = clone(change.data);
    } else if (change.action === 'delete') {
      if (def.fixed) throw new ChangeError('Suppression impossible pour cette collection');
      if (idx < 0) throw new ChangeError('Fiche introuvable');
      list.splice(idx, 1);
    } else {
      throw new ChangeError('Action inconnue');
    }
    next[change.collection] = list;
  }
  const problems = validateContent(next);
  if (problems.length) throw new ChangeError('Le contenu ne serait plus valide', problems);
  return next;
}

export function findEntity(content, collection, id) {
  const def = COLLECTIONS[collection];
  if (!def) return null;
  if (def.singleton) return content[collection];
  return (content[collection] || []).find((x) => x.id === id) || null;
}

export function entityTitle(collection, entity) {
  const def = COLLECTIONS[collection];
  if (!entity) return '';
  if (def?.singleton) return localize(def.label, 'fr');
  return localize(entity[def?.titleField], 'fr') || entity.id;
}

const DAY = 86400000;

// Fiches dont la vérification est absente ou trop ancienne.
export function reviewList(content, user, today = new Date()) {
  const defaultDays = content.settings?.defaultReviewDays || 180;
  const out = [];
  for (const collection of ['programs', 'organisms', 'references']) {
    for (const e of content[collection] || []) {
      if (user && !canSee(user, collection, e) && user.role !== 'admin') continue;
      const v = e.verification || {};
      const every = v.reviewEveryDays || defaultDays;
      const last = v.date ? Date.parse(v.date) : null;
      const due = last ? new Date(last + every * DAY) : null;
      const daysLeft = due ? Math.floor((due - today) / DAY) : null;
      let state = 'ok';
      if (!last || v.status !== 'verifie') state = 'never';
      else if (daysLeft < 0) state = 'overdue';
      else if (daysLeft <= 30) state = 'soon';
      if (state === 'ok') continue;
      out.push({
        collection, id: e.id, title: entityTitle(collection, e), lastVerified: v.date || null,
        dueDate: due ? due.toISOString().slice(0, 10) : null, daysLeft, state,
      });
    }
  }
  const order = { overdue: 0, never: 1, soon: 2 };
  return out.sort((a, b) => order[a.state] - order[b.state] || (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
}

// Contenu envoyé au public : uniquement ce qui est publié/actif.
export function publicContent(content) {
  const active = (x) => x.active !== false;
  return {
    settings: content.settings,
    questions: content.questions.filter(active),
    steps: content.steps,
    organisms: content.organisms.filter(active),
    programs: content.programs.filter(active),
    rules: content.rules.filter(active),
    references: content.references,
  };
}

// Statistiques anonymes : uniquement des compteurs, aucune réponse individuelle.
export function recordStats(stats, content, payload, now = new Date()) {
  if (!payload || typeof payload !== 'object') return false;
  const answers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
  const programs = Array.isArray(payload.programs) ? payload.programs : [];
  const qs = new Map(content.questions.map((q) => [q.id, new Set(q.options.map((o) => o.value))]));
  const progIds = new Set(content.programs.map((p) => p.id));
  let valid = false;
  for (const [qid, raw] of Object.entries(answers)) {
    const allowed = qs.get(qid);
    if (!allowed) continue;
    const vals = (Array.isArray(raw) ? raw : [raw]).filter((v) => typeof v === 'string' && allowed.has(v));
    vals.slice(0, 20).forEach((v) => {
      stats.answers[qid] = stats.answers[qid] || {};
      stats.answers[qid][v] = (stats.answers[qid][v] || 0) + 1;
      valid = true;
    });
  }
  if (!valid) return false;
  programs.filter((p) => progIds.has(p)).slice(0, 5).forEach((p) => {
    stats.programs[p] = (stats.programs[p] || 0) + 1;
  });
  const month = now.toISOString().slice(0, 7);
  stats.months[month] = (stats.months[month] || 0) + 1;
  stats.total += 1;
  return true;
}
