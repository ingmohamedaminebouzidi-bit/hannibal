// Application publique (page unique, navigation par #/…).
import { h, icon, richText, formatDate } from './ui.js';
import { makeT } from './i18n.js';
import { localize } from './schema.js';
import {
  buildRoadmap, checkEligibility, visibleQuestions, cleanAnswers, encodeAnswers, decodeAnswers, answerValues,
} from './engine.js';

// Mode démonstration (scripts/build-static.js) : contenu intégré, sans serveur.
const STATIC = typeof window !== 'undefined' && window.OM_STATIC ? window.OM_STATIC : null;

// ---------- stockage local (téléphone) ----------
const KEYS = {
  lang: 'om.lang', text: 'om.text', contrast: 'om.contrast', content: 'om.content',
  answers: 'om.answers', savedAt: 'om.savedAt', draft: 'om.draft', checked: 'om.checked',
};
const local = {
  get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein ou désactivé */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

const state = {
  lang: local.get(KEYS.lang, (navigator.language || '').startsWith('ar') ? 'ar' : 'fr'),
  content: null,
  version: null,
  offline: false,
  loadFailed: false,
  installPrompt: null,
  navigated: false,
  filters: null,
};
const t = makeT(() => state.lang);
const L = (v) => localize(v, state.lang);
const C = () => state.content;

const byId = (list, id) => (list || []).find((x) => x.id === id) || null;
const org = (id) => byId(C().organisms, id);
const stepById = (id) => byId(C().steps, id);
const question = (id) => byId(C().questions, id);
const optionLabel = (q, v) => L((q?.options || []).find((o) => o.value === v)?.label) || v;

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.textContent = ''; }, 3000);
}

// ---------- coquille : en-tête, réglages, navigation ----------
const NAV = [
  { key: '', href: '#/', icon: 'home', label: 'navHome' },
  { key: 'parcours', href: '#/parcours', icon: 'journey', label: 'navJourney' },
  { key: 'programmes', href: '#/programmes', icon: 'programs', label: 'navPrograms' },
  { key: 'organismes', href: '#/organismes', icon: 'organisms', label: 'navOrganisms' },
  { key: 'feuille-de-route', href: '#/feuille-de-route', icon: 'roadmap', label: 'navRoadmap' },
];
const NAV_ALIASES = { etape: 'parcours', programme: 'programmes', organisme: 'organismes', questionnaire: 'feuille-de-route' };

function applyPrefs() {
  const root = document.documentElement;
  root.lang = state.lang;
  root.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  root.dataset.text = local.get(KEYS.text, 'm');
  root.dataset.contrast = local.get(KEYS.contrast, false) ? 'high' : 'normal';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = root.dataset.contrast === 'high' ? '#000000' : '#080d12';
}

function renderShell() {
  applyPrefs();
  const panelId = 'a11y-panel';
  const sizeBtn = (val, label, aria) => h('button', {
    class: 'btn secondary', type: 'button', 'aria-pressed': String(local.get(KEYS.text, 'm') === val), 'aria-label': aria,
    onclick: () => { local.set(KEYS.text, val); renderShell(); render({ keepScroll: true, focus: false }); document.getElementById('a11y-btn').click(); },
  }, label);

  const panel = h('div', { id: panelId, class: 'a11y-panel', hidden: true, role: 'region', 'aria-label': t('a11yLabel') },
    h('div', { class: 'group', role: 'group', 'aria-label': t('textSize') },
      h('span', { class: 'label' }, t('textSize')),
      sizeBtn('m', 'A', `${t('textSize')} 100%`),
      sizeBtn('l', 'A+', `${t('textSize')} 115%`),
      sizeBtn('xl', 'A++', `${t('textSize')} 130%`)),
    h('div', { class: 'group' },
      h('button', {
        class: 'btn secondary', type: 'button', 'aria-pressed': String(Boolean(local.get(KEYS.contrast, false))),
        onclick: () => { local.set(KEYS.contrast, !local.get(KEYS.contrast, false)); renderShell(); render({ keepScroll: true, focus: false }); document.getElementById('a11y-btn').click(); },
      }, t('contrast'))));

  const header = h('header', { class: 'topbar' },
    stateLogo(),
    h('a', { href: '#/', class: 'brand' },
      logo(),
      h('span', null, t('appName'), h('small', null, t('region')))),
    h('nav', { class: 'topnav', 'aria-label': t('nav') },
      NAV.map((n) => h('a', { href: n.href, dataset: { nav: n.key } }, t(n.label)))),
    h('div', { class: 'tools' },
      h('button', {
        type: 'button', id: 'lang-btn', lang: state.lang === 'fr' ? 'ar' : 'fr', 'aria-label': t('switchLangLabel'),
        onclick: () => { state.lang = state.lang === 'fr' ? 'ar' : 'fr'; local.set(KEYS.lang, state.lang); renderShell(); render({ keepScroll: true, focus: false }); },
      }, t('switchLang')),
      h('button', {
        type: 'button', id: 'a11y-btn', 'aria-expanded': 'false', 'aria-controls': panelId, 'aria-label': t('a11yLabel'),
        onclick: (e) => {
          const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
          e.currentTarget.setAttribute('aria-expanded', String(open));
          document.getElementById(panelId).hidden = !open;
        },
      }, 'Aa')));

  const bottom = h('nav', { class: 'bottomnav', 'aria-label': t('nav') },
    NAV.map((n) => h('a', { href: n.href, dataset: { nav: n.key } }, icon(n.icon), h('span', null, t(n.label)))));

  const footer = h('footer', { class: 'site' },
    h('p', null, t('onlyOrientation')),
    h('p', { class: 'row' },
      h('a', { href: '#/a-propos' }, t('about')),
      h('span', { 'aria-hidden': 'true' }, '·'),
      STATIC ? null : h('a', { href: '/admin/' }, t('adminLink')),
      state.version ? h('span', { class: 'spacer' }) : null,
      state.version ? h('span', null, t('contentVersion', { v: state.version })) : null));

  document.body.replaceChildren(
    h('a', { class: 'skip', href: '#main', onclick: (e) => { e.preventDefault(); document.getElementById('main').focus(); } }, t('skip')),
    header, panel,
    h('main', { id: 'main', tabindex: '-1' }),
    footer, bottom,
    h('div', { class: 'watermark', 'aria-hidden': 'true' },
      h('img', { src: (STATIC && STATIC.watermark) || '/icons/watermark.webp', alt: '', width: '330', height: '430' })),
    h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }));
}

function logo() {
  // Logo : cuirasse punique de Ksour Essaf (public/icons/logo-96.png).
  return h('img', { class: 'logo', src: (STATIC && STATIC.logo) || '/icons/logo-96.png', alt: '', width: '34', height: '34' });
}

function stateLogo() {
  // Logo officiel de l'État : affiché seulement si l'administrateur l'active dans les paramètres
  // ET si le fichier public/icons/logo-etat.png a été déposé (jamais dans la démo statique).
  const s = state.content && C().settings;
  if (STATIC || !s || !s.showStateLogo) return null;
  const img = h('img', {
    class: 'state-logo', src: '/icons/logo-etat.png', width: '34', height: '34',
    alt: state.lang === 'ar' ? 'الجمهورية التونسية' : 'République tunisienne',
    onerror: () => { img.closest('.state-slot')?.remove(); },
  });
  return h('span', { class: 'state-slot' }, img, h('span', { class: 'state-sep', 'aria-hidden': 'true' }));
}

function updateNav(key) {
  const current = NAV_ALIASES[key] ?? key;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === current) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

// ---------- routeur ----------
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [p, qs] = raw.split('?');
  return { parts: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(qs || '') };
}

const ROUTES = {
  '': viewHome,
  questionnaire: viewQuestionnaire,
  'feuille-de-route': viewRoadmap,
  parcours: viewJourney,
  etape: viewStep,
  programmes: viewPrograms,
  programme: viewProgram,
  organismes: viewOrganisms,
  organisme: viewOrganism,
  references: viewReferences,
  reference: viewReference,
  'a-propos': viewAbout,
};

function render({ keepScroll = false, focus = true } = {}) {
  const main = document.getElementById('main');
  const { parts, query } = parseHash();
  if (!C()) {
    main.replaceChildren(state.loadFailed
      ? h('div', { class: 'loading' }, h('p', null, t('loadError')), h('button', { class: 'btn', type: 'button', onclick: () => { state.loadFailed = false; render(); loadContent(); } }, t('retry')))
      : h('div', { class: 'loading', role: 'status' }, t('loading')));
    return;
  }
  const view = ROUTES[parts[0] || ''] || viewNotFound;
  const nodes = [];
  if (state.offline) nodes.push(h('div', { class: 'notice info small', role: 'status' }, t('offline')));
  nodes.push(view(parts.slice(1), query));
  main.replaceChildren(...nodes);
  updateNav(parts[0] || '');
  const title = main.querySelector('h1, legend');
  document.title = `${title ? `${title.textContent} – ` : ''}${t('appName')}`;
  if (!keepScroll) window.scrollTo(0, 0);
  if (focus && state.navigated) main.focus({ preventScroll: true });
}

window.addEventListener('hashchange', () => { state.navigated = true; render(); });

// ---------- composants ----------
function backLink(href, label = t('back')) {
  return h('a', { href, class: 'back' }, icon('arrowBack', 'flip'), label);
}

function verification(v) {
  if (!v) return null;
  const verified = v.status === 'verifie' && v.date;
  return h('p', { class: `verif ${verified ? '' : 'todo'}` },
    icon(verified ? 'shield' : 'alert'),
    h('span', null,
      verified ? t('verifiedOn', { d: formatDate(v.date, state.lang) }) : t('exampleData'),
      v.source ? h('br') : null,
      v.source ? t('source', { s: v.source }) : null));
}

function mapUrl(o) {
  const c = o?.contact || {};
  if (c.mapUrl) return c.mapUrl;
  const addr = c.address?.fr || c.address?.ar;
  if (!addr) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.name?.fr || ''}, ${addr}, Tunisie`)}`;
}

const external = { target: '_blank', rel: 'noopener noreferrer' };
const telHref = (phone) => `tel:+216${phone.replace(/\D/g, '').replace(/^216/, '')}`;

function contactBlock(o) {
  const c = o?.contact || {};
  const rows = [];
  const add = (ic, label, value, href, extra) => {
    if (!value) return;
    rows.push(h('li', { class: 'contact-row' }, icon(ic), h('span', null, h('span', { class: 'sr-only' }, `${label} :`),
      href ? h('a', { href, ...(href.startsWith('http') ? external : {}) }, value) : value, extra ? [h('br'), extra] : null)));
  };
  const map = mapUrl(o);
  add('pin', t('address'), L(c.address), null,
    map ? h('a', { href: map, ...external, class: 'chip' }, t('seeMap')) : null);
  add('phone', t('phone'), c.phone, c.phone ? telHref(c.phone) : null);
  add('mail', t('email'), c.email, c.email ? `mailto:${c.email}` : null);
  add('globe', t('website'), c.website, c.website);
  add('clock', t('hours'), L(c.hours));
  if (!rows.length) return h('p', { class: 'muted' }, t('contactPending'));
  return h('div', null,
    h('ul', { class: 'list' }, rows),
    o.verification?.status !== 'verifie' ? h('p', { class: 'small muted' }, t('contactToConfirm')) : null);
}

// Ligne courte « où aller » pour les cartes de la feuille de route.
function whereLine(o) {
  const c = o?.contact || {};
  if (!L(c.address) && !c.phone) return h('p', { class: 'small muted' }, t('contactPending'));
  const map = mapUrl(o);
  return h('p', { class: 'small' },
    h('strong', null, `${t('whereToGo')} : `),
    L(c.address) || '',
    c.phone ? [' · ', h('a', { href: telHref(c.phone) }, c.phone)] : null,
    map ? [' · ', h('a', { href: map, ...external }, t('seeMap'))] : null);
}

function programCard(p) {
  const o = org(p.organismId);
  return h('li', null, h('a', { class: 'card card-link', href: `#/programme/${encodeURIComponent(p.id)}` },
    h('div', { class: 'title' }, L(p.name)),
    o ? h('div', { class: 'small muted' }, L(o.name)) : null,
    h('p', { class: 'small' }, L(p.summary)),
    h('div', { class: 'chips' },
      (p.steps || []).map((s) => h('span', { class: 'badge' }, t('step', { n: s }))),
      L(p.duration) ? h('span', { class: 'badge' }, L(p.duration)) : null)));
}

function eligibilityBadge(status) {
  if (status === 'ok') return h('span', { class: 'badge ok' }, icon('check'), t('eligOk'));
  if (status === 'ko') return h('span', { class: 'badge ko' }, icon('cross'), t('eligKo'));
  return h('span', { class: 'badge warn' }, icon('help'), t('eligUnknown'));
}

function valuesText(q, values) {
  return values.map((v) => optionLabel(q, v)).join(t('or'));
}

function eligibilityDetails(program, answers) {
  const res = checkEligibility(program, answers);
  if (!res.details.length) return h('p', { class: 'muted' }, t('eligNoRules'));
  return h('ul', { class: 'elig' }, res.details.map((d) => {
    const q = question(d.condition.question);
    const status = !d.answered ? 'unknown' : (d.met ? 'ok' : 'ko');
    const expected = valuesText(q, d.condition.values);
    const label = d.condition.operator === 'none' ? t('excluded', { v: expected })
      : d.condition.operator === 'all' ? t('expectedAll', { v: expected }) : t('expected', { v: expected });
    const given = answerValues(answers, d.condition.question);
    return h('li', null,
      h('span', { class: status }, icon(status === 'ok' ? 'check' : status === 'ko' ? 'cross' : 'help')),
      h('span', null,
        h('strong', null, L(q?.label)), h('br'), label, h('br'),
        h('span', { class: 'muted small' }, t('yourAnswer', { v: given.length ? valuesText(q, given) : t('notAnswered') }))));
  }));
}

function savedAnswers() {
  const a = local.get(KEYS.answers, null);
  return a && Object.keys(a).length ? cleanAnswers(C(), a) : null;
}

// ---------- vues ----------
function viewHome() {
  const hasRoadmap = Boolean(savedAnswers());
  const stepIcons = C().steps.map((s) => h('li', null, h('a', { class: 'chip', href: `#/etape/${s.id}` }, `${s.id}. ${L(s.title)}`)));
  return h('div', null,
    h('section', { class: 'hero' },
      h('h1', null, t('heroTitle')),
      h('p', null, t('heroText')),
      h('div', { class: 'row' },
        h('a', { class: 'btn light', href: '#/questionnaire?nouveau=1' }, t('start'), icon('chevron', 'flip')),
        hasRoadmap ? h('a', { class: 'btn secondary', href: '#/feuille-de-route' }, t('seeMyRoadmap')) : null),
      h('p', { class: 'small' }, t('startHint'))),
    h('div', { class: 'notice info' }, t('onlyOrientation')),
    h('nav', { class: 'tiles', 'aria-label': t('nav') },
      tile('#/parcours', 'journey', t('tileJourney'), t('tileJourneyHint')),
      tile('#/programmes', 'programs', t('tilePrograms'), t('tileProgramsHint')),
      tile('#/organismes', 'organisms', t('tileOrganisms'), t('tileOrganismsHint')),
      tile('#/references', 'references', t('tileReferences'), t('tileReferencesHint'))),
    h('h2', null, t('journey')),
    h('ul', { class: 'chips list' }, stepIcons),
    state.installPrompt ? h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', onclick: install }, icon('download'), t('install'))) : null);
}

function tile(href, ic, label, hint) {
  return h('a', { class: 'tile', href }, icon(ic), h('span', null, label), h('small', null, hint));
}

// ----- questionnaire -----
function viewQuestionnaire(_, query) {
  if (query.get('nouveau')) {
    local.set(KEYS.draft, { answers: {}, index: 0 });
    history.replaceState(null, '', '#/questionnaire');
  } else if (query.get('modifier')) {
    local.set(KEYS.draft, { answers: local.get(KEYS.answers, {}), index: 0 });
    history.replaceState(null, '', '#/questionnaire');
  }
  const draft = local.get(KEYS.draft, null) || { answers: {}, index: 0 };
  const answers = draft.answers || {};
  const qs = visibleQuestions(C(), answers);
  if (!qs.length) return h('p', null, t('loadError'));
  const index = Math.max(0, Math.min(draft.index || 0, qs.length - 1));
  const q = qs[index];
  const isLast = index === qs.length - 1;
  const save = () => local.set(KEYS.draft, { answers, index });

  const go = (delta) => {
    const nextList = visibleQuestions(C(), answers);
    const pos = nextList.findIndex((x) => x.id === q.id);
    const target = (pos < 0 ? index : pos) + delta;
    if (target >= nextList.length) { finish(answers); return; }
    local.set(KEYS.draft, { answers, index: Math.max(0, target) });
    state.navigated = true;
    render();
  };

  const legendId = `q-${q.id}`;
  const helpId = `qh-${q.id}`;
  let field;
  if (q.type === 'select') {
    field = h('div', { class: 'options' },
      h('select', {
        id: `sel-${q.id}`, 'aria-labelledby': legendId, 'aria-describedby': L(q.help) ? helpId : null,
        onchange: (e) => { if (e.target.value) answers[q.id] = e.target.value; else delete answers[q.id]; save(); },
      },
      h('option', { value: '' }, t('chooseOne')),
      q.options.map((o) => h('option', { value: o.value, selected: answers[q.id] === o.value }, L(o.label)))));
  } else {
    const multi = q.type === 'multiple';
    const current = answerValues(answers, q.id);
    field = h('div', { class: 'options' }, q.options.map((o) => h('label', { class: 'option' },
      h('input', {
        type: multi ? 'checkbox' : 'radio', name: q.id, value: o.value, checked: current.includes(o.value),
        onchange: (e) => {
          if (!multi) { answers[q.id] = o.value; save(); return; }
          let vals = answerValues(answers, q.id).filter((v) => v !== o.value);
          if (e.target.checked) {
            vals = o.exclusive ? [o.value] : vals.filter((v) => !q.options.find((x) => x.value === v)?.exclusive).concat(o.value);
          }
          answers[q.id] = vals;
          if (!vals.length) delete answers[q.id];
          e.target.closest('.options').querySelectorAll('input').forEach((inp) => { inp.checked = vals.includes(inp.value); });
          save();
        },
      }),
      h('span', null, L(o.label)))));
  }

  return h('form', { onsubmit: (e) => { e.preventDefault(); go(1); } },
    h('p', { class: 'muted small', id: 'q-progress' }, t('questionOf', { n: index + 1, total: qs.length })),
    h('div', { class: 'progress', role: 'progressbar', 'aria-labelledby': 'q-progress', 'aria-valuemin': '0', 'aria-valuemax': String(qs.length), 'aria-valuenow': String(index + 1) },
      progressFill((index + 1) / qs.length)),
    h('fieldset', { 'aria-describedby': L(q.help) ? helpId : null },
      h('legend', { id: legendId }, L(q.label)),
      L(q.help) ? h('p', { class: 'muted', id: helpId }, L(q.help)) : null,
      field),
    h('div', { class: 'qnav' },
      index > 0 ? h('button', { class: 'btn secondary', type: 'button', onclick: () => go(-1) }, icon('arrowBack', 'flip'), t('previous')) : null,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { delete answers[q.id]; save(); go(1); } }, t('skipQuestion')),
      h('button', { class: 'btn', type: 'submit' }, isLast ? t('seeResult') : t('next'), icon('chevron', 'flip'))),
    h('p', { class: 'small muted' }, icon('shield'), ' ', t('anonymousNote')));
}

function progressFill(ratio) {
  const d = h('div');
  d.style.width = `${Math.round(ratio * 100)}%`;
  return d;
}

function finish(draftAnswers) {
  const answers = cleanAnswers(C(), draftAnswers);
  local.set(KEYS.answers, answers);
  local.set(KEYS.savedAt, new Date().toISOString());
  local.set(KEYS.checked, {});
  local.del(KEYS.draft);
  const rm = buildRoadmap(C(), answers);
  // Statistiques anonymes : uniquement les codes de réponses et les programmes proposés.
  if (!STATIC) fetch('/api/stats', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ answers, programs: rm.programs.map((x) => x.program.id) }),
  }).catch(() => {});
  location.hash = '#/feuille-de-route';
}

// ----- feuille de route -----
function viewRoadmap(_, query) {
  let answers = null;
  let shared = false;
  if (query.get('r')) {
    const decoded = decodeAnswers(query.get('r'));
    if (decoded) { answers = cleanAnswers(C(), decoded); shared = true; }
  }
  if (!answers) answers = savedAnswers();
  if (!answers) {
    return h('div', null,
      h('h1', null, t('roadmap')),
      h('p', null, t('roadmapEmpty')),
      h('a', { class: 'btn', href: '#/questionnaire?nouveau=1' }, t('start')));
  }
  const rm = buildRoadmap(C(), answers);
  const savedAt = local.get(KEYS.savedAt, null);
  const checked = local.get(KEYS.checked, {});
  const shareUrl = `${location.origin}${location.pathname}#/feuille-de-route?r=${encodeAnswers(answers)}`;

  const section = (n, title, ...body) => h('section', { class: 'roadmap-section', 'aria-labelledby': `rm-${n}` },
    h('h2', { id: `rm-${n}` }, h('span', { class: 'num', 'aria-hidden': 'true' }, String(n)), title), ...body);

  const profile = h('details', { class: 'card no-print' },
    h('summary', null, t('yourAnswers')),
    h('dl', { class: 'facts' }, visibleQuestions(C(), answers).flatMap((q) => {
      const vals = answerValues(answers, q.id);
      return [h('dt', null, L(q.label)), h('dd', null, vals.length ? valuesText(q, vals) : '—')];
    })));

  return h('div', null,
    h('h1', null, t('roadmap')),
    shared
      ? h('div', { class: 'notice info no-print' }, t('roadmapShared'), ' ',
        h('button', { class: 'btn secondary', type: 'button', onclick: () => { local.set(KEYS.answers, answers); local.set(KEYS.savedAt, new Date().toISOString()); location.hash = '#/feuille-de-route'; toast(t('roadmapSaved')); } }, t('saveOnPhone')))
      : h('p', { class: 'muted small' },
        h('span', { class: 'badge ok' }, icon('check'), t('roadmapSaved')), ' ',
        savedAt ? t('createdOn', { date: formatDate(savedAt, state.lang) }) : null),
    profile,

    section(1, t('yourStep'), h('div', { class: 'card' },
      rm.step
        ? [h('h3', null, `${t('step', { n: rm.step.id })} – ${L(rm.step.title)}`), h('p', null, L(rm.step.summary)),
          h('a', { href: `#/etape/${rm.step.id}`, class: 'no-print' }, t('seeSheet'))]
        : h('p', null, t('stepUnknown'), ' ', h('a', { href: '#/parcours' }, t('journey'))))),

    section(2, t('recommended'), h('ul', { class: 'list' }, rm.programs.map(({ program: p, rule, eligibility, organism: o }) => h('li', { class: 'card' },
      h('h3', null, L(p.name)),
      o ? h('p', { class: 'muted small' }, L(o.name)) : null,
      o ? whereLine(o) : null,
      rule && L(rule.explanation) ? h('p', null, h('strong', null, `${t('why')} : `), L(rule.explanation)) : h('p', null, L(p.summary)),
      h('dl', { class: 'facts' },
        L(p.duration) ? [h('dt', null, t('duration')), h('dd', null, L(p.duration))] : null,
        L(p.amount) ? [h('dt', null, t('amount')), h('dd', null, L(p.amount))] : null),
      h('div', { class: 'row' }, eligibilityBadge(eligibility.status), h('span', { class: 'spacer' }),
        h('a', { href: `#/programme/${encodeURIComponent(p.id)}`, class: 'no-print' }, t('seeSheet'))))))),

    section(3, t('contactOrg'), rm.organism ? h('div', { class: 'card' },
      h('h3', null, L(rm.organism.name)),
      contactBlock(rm.organism),
      h('a', { href: `#/organisme/${encodeURIComponent(rm.organism.id)}`, class: 'no-print' }, t('seeSheet'))) : null),

    section(4, t('docsToPrepare'), h('div', { class: 'card' }, rm.documents.length
      ? h('ul', { class: 'checklist' }, rm.documents.map((d) => {
        const key = d.text.fr || d.text.ar;
        const names = d.programIds.map((id) => L(byId(C().programs, id)?.name)).join(', ');
        return h('li', null, h('label', null,
          h('input', {
            type: 'checkbox', checked: Boolean(checked[key]),
            onchange: (e) => { const c = local.get(KEYS.checked, {}); c[key] = e.target.checked; local.set(KEYS.checked, c); },
          }),
          h('span', null, L(d.text), h('br'), h('span', { class: 'small muted' }, t('docsFor', { names })))));
      }))
      : h('p', { class: 'muted' }, t('docsNone')))),

    section(5, t('nextStep'), h('div', { class: 'card next-step' }, h('p', null, rm.nextStep ? L(rm.nextStep) : t('docsNone')))),

    h('div', { class: 'notice' }, L(C().settings.disclaimer)),
    h('p', { class: 'print-only small' }, shareUrl),
    h('div', { class: 'actions' },
      STATIC ? null : h('button', { class: 'btn', type: 'button', onclick: () => window.print() }, icon('print'), t('print')),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => shareLink(shareUrl) }, icon('share'), t('share')),
      h('a', { class: 'btn secondary', href: '#/questionnaire?modifier=1' }, icon('edit'), t('editAnswers')),
      h('button', {
        class: 'btn ghost', type: 'button',
        onclick: () => {
          if (!STATIC && !window.confirm(t('restartConfirm'))) return;
          [KEYS.answers, KEYS.savedAt, KEYS.checked, KEYS.draft].forEach((k) => local.del(k));
          location.hash = '#/questionnaire?nouveau=1';
        },
      }, icon('refresh'), t('restart'))));
}

async function shareLink(url) {
  if (navigator.share) {
    try { await navigator.share({ title: t('shareText'), text: t('shareText'), url }); return; } catch { /* annulé */ }
  }
  try { await navigator.clipboard.writeText(url); toast(t('linkCopied')); } catch { window.prompt(t('share'), url); }
}

// ----- parcours -----
function viewJourney() {
  const current = answerValues(savedAnswers() || {}, 'step')[0];
  return h('div', null,
    h('h1', null, t('journey')),
    h('p', { class: 'lead' }, t('journeyIntro')),
    h('ol', { class: 'timeline' }, C().steps.map((s) => h('li', { class: s.id === current ? 'current' : null },
      h('span', { class: 'step-num', 'aria-hidden': 'true' }, s.id),
      h('a', { class: 'card card-link', href: `#/etape/${s.id}` },
        h('div', { class: 'row' }, icon(s.icon || 'info'), h('span', { class: 'title' }, `${t('step', { n: s.id })} – ${L(s.title)}`)),
        s.id === current ? h('span', { class: 'badge ok' }, t('youAreHere')) : null,
        h('p', { class: 'small' }, L(s.summary)))))));
}

function viewStep([id]) {
  const s = stepById(id);
  if (!s) return viewNotFound();
  const idx = C().steps.indexOf(s);
  const prev = C().steps[idx - 1];
  const next = C().steps[idx + 1];
  const programs = C().programs.filter((p) => (p.steps || []).includes(s.id));
  return h('div', null,
    backLink('#/parcours', t('journey')),
    h('p', { class: 'muted' }, t('step', { n: s.id })),
    h('h1', { class: 'row' }, icon(s.icon || 'info'), L(s.title)),
    h('p', { class: 'lead' }, L(s.summary)),
    (s.todo || []).length ? [h('h2', null, t('whatToDo')), h('ul', null, s.todo.map((x) => h('li', null, L(x))))] : null,
    h('h2', null, t('whoHelps')),
    h('div', { class: 'chips' }, (s.organismIds || []).map(org).filter(Boolean).map((o) => h('a', { class: 'chip', href: `#/organisme/${encodeURIComponent(o.id)}` }, o.acronym ? `${o.acronym} – ${L(o.name)}` : L(o.name)))),
    programs.length ? [h('h2', null, t('relatedPrograms')), h('ul', { class: 'list' }, programs.map(programCard))] : null,
    L(s.nextAction) ? h('div', { class: 'card next-step' }, h('h2', null, t('nextStep')), h('p', null, L(s.nextAction))) : null,
    h('nav', { class: 'pager', 'aria-label': t('journey') },
      prev ? h('a', { class: 'btn secondary', href: `#/etape/${prev.id}` }, icon('arrowBack', 'flip'), t('prevStep')) : h('span'),
      next ? h('a', { class: 'btn secondary', href: `#/etape/${next.id}` }, t('nextStepNav'), icon('chevron', 'flip')) : h('span')));
}

// ----- catalogue -----
const norm = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function viewPrograms(_, query) {
  const f = { q: query.get('q') || '', step: query.get('etape') || '', sector: query.get('secteur') || '', audience: query.get('public') || '' };
  const sectorQ = question('sector');
  const results = h('div', { 'aria-live': 'polite' });

  const update = () => {
    const words = norm(f.q).split(/\s+/).filter(Boolean);
    const list = C().programs.filter((p) => {
      if (f.step && !(p.steps || []).includes(f.step)) return false;
      if (f.sector && (p.sectors || []).length && !p.sectors.includes(f.sector)) return false;
      if (f.audience && !(p.audiences || []).includes(f.audience)) return false;
      if (!words.length) return true;
      const o = org(p.organismId);
      const hay = norm([p.name?.fr, p.name?.ar, p.summary?.fr, p.summary?.ar, o?.acronym, o?.name?.fr, o?.name?.ar].join(' '));
      return words.every((w) => hay.includes(w));
    });
    results.replaceChildren(
      h('p', { class: 'muted' }, t('results', { n: list.length })),
      list.length ? h('ul', { class: 'list' }, list.map(programCard)) : h('p', null, t('noResults')));
    const qs = new URLSearchParams();
    if (f.q) qs.set('q', f.q);
    if (f.step) qs.set('etape', f.step);
    if (f.sector) qs.set('secteur', f.sector);
    if (f.audience) qs.set('public', f.audience);
    const s = qs.toString();
    history.replaceState(null, '', `#/programmes${s ? `?${s}` : ''}`);
  };

  const select = (id, label, key, options) => h('div', null,
    h('label', { for: id }, label),
    h('select', { id, onchange: (e) => { f[key] = e.target.value; update(); } },
      h('option', { value: '' }, t('all')),
      options.map((o) => h('option', { value: o.value, selected: f[key] === o.value }, o.label))));

  const view = h('div', null,
    h('h1', null, t('programs')),
    h('div', { class: 'filters', role: 'search' },
      h('div', { class: 'full' },
        h('label', { for: 'f-q' }, t('search')),
        h('input', { id: 'f-q', type: 'search', value: f.q, placeholder: t('searchPlaceholder'), oninput: (e) => { f.q = e.target.value; update(); } })),
      select('f-step', t('filterStep'), 'step', C().steps.map((s) => ({ value: s.id, label: `${s.id}. ${L(s.title)}` }))),
      select('f-sector', t('filterSector'), 'sector', (sectorQ?.options || []).map((o) => ({ value: o.value, label: L(o.label) }))),
      select('f-audience', t('filterAudience'), 'audience', (C().settings.audiences || []).map((o) => ({ value: o.value, label: L(o.label) })))),
    results);
  update();
  return view;
}

function viewProgram([id]) {
  const p = byId(C().programs, id);
  if (!p) return viewNotFound();
  const o = org(p.organismId);
  const answers = savedAnswers();
  const sectorQ = question('sector');
  const list = (items) => h('ul', null, items.map((x) => h('li', null, L(x))));
  const elig = checkEligibility(p, answers || {});
  return h('div', null,
    backLink('#/programmes', t('programs')),
    h('h1', null, L(p.name)),
    o ? h('p', null, h('a', { href: `#/organisme/${encodeURIComponent(o.id)}` }, L(o.name))) : null,
    h('div', { class: 'chips' },
      (p.steps || []).map((s) => h('a', { class: 'chip', href: `#/etape/${s}` }, `${t('step', { n: s })} – ${L(stepById(s)?.title)}`))),
    verification(p.verification),
    h('p', { class: 'lead' }, L(p.summary)),
    h('dl', { class: 'facts card' },
      L(p.duration) ? [h('dt', null, t('duration')), h('dd', null, L(p.duration))] : null,
      L(p.amount) ? [h('dt', null, t('amount')), h('dd', null, L(p.amount))] : null,
      [h('dt', null, t('sectors')), h('dd', null, (p.sectors || []).length ? p.sectors.map((s) => optionLabel(sectorQ, s)).join(', ') : t('allSectors'))]),
    L(p.audienceText) ? [h('h2', null, t('audience')), h('p', null, L(p.audienceText))] : null,
    (p.conditions || []).length ? [h('h2', null, t('conditions')), list(p.conditions)] : null,
    h('h2', null, t('documents')),
    (p.documents || []).length ? list(p.documents) : h('p', { class: 'muted' }, t('docsNone')),
    L(p.howTo) ? [h('h2', null, t('howTo')), h('p', null, L(p.howTo))] : null,
    h('section', { class: 'card', 'aria-labelledby': 'elig-title' },
      h('h2', { id: 'elig-title' }, t('eligTitle')),
      answers
        ? [eligibilityBadge(elig.status), eligibilityDetails(p, answers)]
        : [h('p', null, t('eligNoAnswers')), h('a', { class: 'btn secondary', href: '#/questionnaire?nouveau=1' }, t('start'))],
      h('p', { class: 'small muted' }, t('eligConfirm'))),
    o ? [h('h2', null, t('contact')), h('div', { class: 'card' }, h('h3', null, L(o.name)), contactBlock(o))] : null,
    h('div', { class: 'actions no-print' },
      STATIC ? null : h('button', { class: 'btn secondary', type: 'button', onclick: () => window.print() }, icon('print'), t('print')),
      h('button', { class: 'btn secondary', type: 'button', onclick: () => shareLink(location.href) }, icon('share'), t('share'))));
}

// ----- organismes -----
function viewOrganisms() {
  return h('div', null,
    h('h1', null, t('organisms')),
    h('ul', { class: 'list' }, C().organisms.map((o) => h('li', null, h('a', { class: 'card card-link', href: `#/organisme/${encodeURIComponent(o.id)}` },
      h('div', { class: 'title' }, L(o.name)),
      o.acronym ? h('span', { class: 'badge' }, o.acronym) : null,
      L(o.description) ? h('p', { class: 'small' }, L(o.description)) : null)))));
}

function viewOrganism([id]) {
  const o = org(id);
  if (!o) return viewNotFound();
  const programs = C().programs.filter((p) => p.organismId === o.id);
  return h('div', null,
    backLink('#/organismes', t('organisms')),
    h('h1', null, L(o.name)),
    o.acronym ? h('span', { class: 'badge' }, o.acronym) : null,
    verification(o.verification),
    L(o.description) ? h('p', { class: 'lead' }, L(o.description)) : null,
    (o.services || []).length ? [h('h2', null, t('services')), h('ul', null, o.services.map((s) => h('li', null, L(s))))] : null,
    h('h2', null, t('contact')),
    h('div', { class: 'card' }, contactBlock(o)),
    (o.steps || []).length ? [h('h2', null, t('steps')), h('div', { class: 'chips' }, o.steps.map((s) => h('a', { class: 'chip', href: `#/etape/${s}` }, `${t('step', { n: s })} – ${L(stepById(s)?.title)}`)))] : null,
    programs.length ? [h('h2', null, t('programsOfOrg')), h('ul', { class: 'list' }, programs.map(programCard))] : null);
}

// ----- références -----
function viewReferences() {
  return h('div', null,
    h('h1', null, t('references')),
    h('ul', { class: 'list' }, C().references.map((r) => h('li', null, h('a', { class: 'card card-link', href: `#/reference/${encodeURIComponent(r.id)}` },
      h('div', { class: 'title' }, L(r.title)))))));
}

function viewReference([id]) {
  const r = byId(C().references, id);
  if (!r) return viewNotFound();
  return h('div', null,
    backLink('#/references', t('references')),
    h('h1', null, L(r.title)),
    verification(r.verification),
    h('div', { class: 'card body-text' }, richText(L(r.body))));
}

// ----- à propos -----
function viewAbout() {
  return h('div', null,
    h('h1', null, t('aboutTitle')),
    h('h2', null, t('aboutWhat')),
    h('p', null, t('aboutWhatText')),
    h('h2', null, t('aboutNot')),
    h('ul', null, t('aboutNotItems').map((x) => h('li', null, x))),
    h('div', { class: 'notice' }, L(C().settings.disclaimer)),
    h('h2', null, t('privacy')),
    h('p', null, t('privacyText')),
    h('button', {
      class: 'btn secondary', type: 'button',
      onclick: () => { [KEYS.answers, KEYS.savedAt, KEYS.checked, KEYS.draft].forEach((k) => local.del(k)); toast(t('dataCleared')); },
    }, t('clearData')),
    h('h2', null, t('installTitle')),
    h('p', null, t('installText')),
    state.installPrompt ? h('button', { class: 'btn', type: 'button', onclick: install }, icon('download'), t('install')) : null);
}

function viewNotFound() {
  return h('div', null, h('h1', null, t('notFound')), h('a', { class: 'btn', href: '#/' }, t('navHome')));
}

// ---------- chargement du contenu, hors ligne, installation ----------
async function loadContent() {
  if (STATIC) {
    state.content = STATIC.content;
    state.version = STATIC.version;
    renderShell();
    render();
    return;
  }
  const cached = local.get(KEYS.content, null);
  if (cached && !C()) {
    state.content = cached.content;
    state.version = cached.version;
    renderShell();
    render();
  }
  try {
    const res = await fetch('/api/content', { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    state.offline = false;
    if (data.version !== state.version || !C()) {
      const first = !C();
      state.content = data.content;
      state.version = data.version;
      local.set(KEYS.content, data);
      renderShell();
      render({ keepScroll: !first, focus: false });
    }
  } catch {
    if (C()) { state.offline = true; render({ keepScroll: true, focus: false }); } else { state.loadFailed = true; render(); }
  }
}

async function install() {
  if (!state.installPrompt) return;
  state.installPrompt.prompt();
  await state.installPrompt.userChoice.catch(() => {});
  state.installPrompt = null;
  render({ keepScroll: true, focus: false });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.installPrompt = e;
  if (C()) render({ keepScroll: true, focus: false });
});
window.addEventListener('online', () => loadContent());

if (!STATIC && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

renderShell();
render();
loadContent();
