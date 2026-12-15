// Moteur d'orientation : transforme les réponses au questionnaire en
// feuille de route. Utilisé tel quel par le navigateur (fonctionne hors
// ligne) et par le serveur / les tests. Aucune dépendance.
//
// Une règle :
//   { id, priority, active, conditions: [{ question, operator, values }],
//     programs: [ids], organismId, explanation: {fr, ar}, nextStep: {fr, ar} }
// Opérateurs : any (la réponse est l'une des valeurs), none (aucune des
// valeurs), all (la réponse à choix multiples contient toutes les valeurs).

export function answerValues(answers, questionId) {
  const a = answers ? answers[questionId] : undefined;
  if (a == null || a === '') return [];
  return Array.isArray(a) ? a : [a];
}

export function isAnswered(answers, questionId) {
  return answerValues(answers, questionId).length > 0;
}

export function testCondition(cond, answers) {
  const got = answerValues(answers, cond.question);
  const expected = cond.values || [];
  switch (cond.operator) {
    case 'any': return got.some((v) => expected.includes(v));
    case 'none': return !got.some((v) => expected.includes(v));
    case 'all': return expected.every((v) => got.includes(v));
    default: return false;
  }
}

export function testConditions(conds, answers) {
  return (conds || []).every((c) => testCondition(c, answers));
}

export function sortedQuestions(content) {
  return (content.questions || [])
    .filter((q) => q.active !== false)
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

// Questions à afficher compte tenu des réponses déjà données.
export function visibleQuestions(content, answers) {
  return sortedQuestions(content).filter((q) => testConditions(q.showIf, answers));
}

// Supprime les réponses aux questions devenues invisibles ou inconnues.
export function cleanAnswers(content, answers) {
  const out = {};
  const qs = sortedQuestions(content);
  // Plusieurs passes car une réponse retirée peut en masquer une autre.
  let current = { ...answers };
  for (let pass = 0; pass < 3; pass++) {
    const visible = new Set(qs.filter((q) => testConditions(q.showIf, current)).map((q) => q.id));
    const next = {};
    qs.forEach((q) => {
      if (!visible.has(q.id)) return;
      const allowed = new Set(q.options.map((o) => o.value));
      const vals = answerValues(current, q.id).filter((v) => allowed.has(v));
      if (vals.length) next[q.id] = q.type === 'multiple' ? vals : vals[0];
    });
    current = next;
  }
  Object.assign(out, current);
  return out;
}

// Vérification indicative d'éligibilité d'un programme.
// status : 'ok' (tout est rempli), 'ko' (au moins une condition non remplie),
// 'unknown' (pas de condition automatique ou réponses manquantes).
export function checkEligibility(program, answers) {
  const conds = program.eligibility || [];
  const details = conds.map((c) => ({
    condition: c,
    answered: c.operator === 'none' ? true : isAnswered(answers, c.question),
    met: testCondition(c, answers),
  }));
  let status = 'unknown';
  if (details.length) {
    if (details.some((d) => d.answered && !d.met)) status = 'ko';
    else if (details.every((d) => d.answered && d.met)) status = 'ok';
  }
  return { status, details };
}

function stepOf(content, answers) {
  const id = answerValues(answers, 'step')[0];
  if (id) return (content.steps || []).find((s) => s.id === id) || null;
  // Sans réponse explicite, on déduit l'étape la plus probable.
  if (answerValues(answers, 'idea_clear')[0] === 'no') return (content.steps || [])[0] || null;
  return null;
}

// Construit la feuille de route.
export function buildRoadmap(content, answers) {
  const settings = content.settings || {};
  const max = settings.maxPrograms || 3;
  const min = Math.min(settings.minPrograms || 2, max);
  const programsById = new Map((content.programs || []).map((p) => [p.id, p]));
  const organismsById = new Map((content.organisms || []).map((o) => [o.id, o]));

  const matchedRules = (content.rules || [])
    .filter((r) => r.active !== false && testConditions(r.conditions, answers))
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));

  const picked = [];
  const take = (pid, rule) => {
    if (picked.length >= max || picked.some((x) => x.program.id === pid)) return;
    const program = programsById.get(pid);
    if (!program || program.active === false) return;
    const eligibility = checkEligibility(program, answers);
    if (eligibility.status === 'ko') return; // une condition connue n'est pas remplie
    picked.push({ program, rule, eligibility, organism: organismsById.get(program.organismId) || null });
  };

  matchedRules.forEach((r) => (r.programs || []).forEach((pid) => take(pid, r)));
  if (picked.length < min) (settings.fallbackPrograms || []).forEach((pid) => { if (picked.length < min) take(pid, null); });

  const leadRule = matchedRules.find((r) => r.organismId) || null;
  const organismId = (leadRule && leadRule.organismId) ||
    (picked[0] && picked[0].program.organismId) || settings.fallbackOrganismId;
  const organism = organismsById.get(organismId) || null;

  // Documents : union des documents des programmes retenus, sans doublon.
  const documents = [];
  const seen = new Map();
  picked.forEach(({ program }) => {
    (program.documents || []).forEach((doc) => {
      const key = (doc.fr || doc.ar || '').trim().toLowerCase();
      if (!key) return;
      if (seen.has(key)) { seen.get(key).programIds.push(program.id); return; }
      const item = { text: doc, programIds: [program.id] };
      seen.set(key, item);
      documents.push(item);
    });
  });

  const step = stepOf(content, answers);
  const nextRule = matchedRules.find((r) => r.nextStep && (r.nextStep.fr || r.nextStep.ar));
  const nextStep = (nextRule && nextRule.nextStep) || (step && step.nextAction) || null;

  return {
    programs: picked,
    organism,
    documents,
    step,
    nextStep,
    matchedRules: matchedRules.map((r) => r.id),
  };
}

// Encodage compact des réponses pour un lien partageable (aucune donnée
// personnelle : uniquement les codes des réponses).
export function encodeAnswers(answers) {
  const json = JSON.stringify(answers || {});
  const b64 = typeof btoa === 'function' ? btoa(json) : Buffer.from(json, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeAnswers(str) {
  try {
    const b64 = String(str).replace(/-/g, '+').replace(/_/g, '/');
    const json = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('utf8');
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    const out = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (!/^[a-z0-9_-]{1,60}$/.test(k)) return;
      if (typeof v === 'string' && v.length <= 60) out[k] = v;
      else if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string' && x.length <= 60).slice(0, 30);
    });
    return out;
  } catch {
    return null;
  }
}
