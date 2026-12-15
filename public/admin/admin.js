// Espace d'administration : fiches, règles, validation, historique,
// simulateur, statistiques et comptes. Les formulaires sont générés à partir
// de /js/schema.js : ajouter un champ au schéma suffit.
import { h, icon, formatDate } from '../js/ui.js';
import {
  COLLECTIONS, OPERATORS, ROLES, getPath, setPath, localize, choiceOptions, validateEntity,
} from '../js/schema.js';
import { buildRoadmap, visibleQuestions, testConditions } from '../js/engine.js';

// ---------- textes ----------
const A = {
  title: ['Hannibal – administration', 'حنبعل – الإدارة'],
  login: ['Connexion', 'تسجيل الدخول'],
  loginIntro: ['Réservé aux agents des organismes et à l’administrateur.', 'مخصص لأعوان الهياكل وللمشرف.'],
  username: ['Identifiant', 'المعرف'],
  password: ['Mot de passe', 'كلمة العبور'],
  signIn: ['Se connecter', 'دخول'],
  signOut: ['Se déconnecter', 'خروج'],
  publicSite: ['Site public', 'الموقع العمومي'],
  dashboard: ['Tableau de bord', 'لوحة القيادة'],
  validations: ['Validations', 'المصادقة'],
  simulator: ['Tester les règles', 'تجربة القواعد'],
  history: ['Historique', 'السجل'],
  users: ['Comptes', 'الحسابات'],
  account: ['Mon compte', 'حسابي'],
  stats: ['Statistiques anonymes', 'إحصائيات مجهولة'],
  role: ['Rôle', 'الدور'],
  organism: ['Organisme', 'الهيكل'],
  hello: ['Bonjour {name}', 'مرحبا {name}'],
  editorScope: ['Vous pouvez modifier les fiches de : {org}. Vos modifications sont publiées après validation par l’administrateur.', 'يمكنك تعديل بطاقات: {org}. تنشر تعديلاتك بعد مصادقة المشرف.'],
  pending: ['Modifications en attente de validation', 'تعديلات في انتظار المصادقة'],
  nothingPending: ['Aucune modification en attente.', 'لا توجد تعديلات في الانتظار.'],
  reviews: ['Fiches à revoir', 'بطاقات للمراجعة'],
  noReviews: ['Toutes les fiches sont à jour.', 'كل البطاقات محينة.'],
  never: ['jamais vérifiée', 'لم يتم التثبت منها'],
  overdue: ['revue dépassée', 'تجاوزت أجل المراجعة'],
  soon: ['à revoir bientôt', 'للمراجعة قريبا'],
  questionnaires: ['Questionnaires remplis', 'استبيانات معبأة'],
  topPrograms: ['Programmes les plus proposés', 'البرامج الأكثر اقتراحا'],
  byQuestion: ['Réponses : {q}', 'الإجابات: {q}'],
  byMonth: ['Par mois', 'حسب الشهر'],
  noStats: ['Pas encore de données.', 'لا توجد معطيات بعد.'],
  new: ['Nouvelle fiche', 'بطاقة جديدة'],
  edit: ['Modifier', 'تعديل'],
  view: ['Voir', 'عرض'],
  search: ['Filtrer', 'تصفية'],
  publishNow: ['Publier immédiatement (administrateur)', 'النشر فورا (المشرف)'],
  note: ['Commentaire pour le validateur (facultatif)', 'ملاحظة للمصادق (اختياري)'],
  submit: ['Envoyer pour validation', 'إرسال للمصادقة'],
  save: ['Enregistrer', 'حفظ'],
  delete: ['Supprimer', 'حذف'],
  confirmDelete: ['Supprimer cette fiche ? La suppression passe aussi par la validation.', 'حذف هذه البطاقة؟ يخضع الحذف أيضا للمصادقة.'],
  markVerified: ['Marquer comme vérifiée aujourd’hui', 'التأشير كمتثبت منها اليوم'],
  markedVerified: ['Date de vérification mise à jour : pensez à enregistrer.', 'تم تحيين تاريخ التثبت: لا تنس الحفظ.'],
  cancel: ['Annuler', 'إلغاء'],
  add: ['Ajouter', 'إضافة'],
  remove: ['Retirer', 'إزالة'],
  up: ['Monter', 'أعلى'],
  down: ['Descendre', 'أسفل'],
  published: ['Publié.', 'تم النشر.'],
  submitted: ['Envoyé pour validation.', 'تم الإرسال للمصادقة.'],
  fixErrors: ['Corrigez les points suivants :', 'يرجى إصلاح ما يلي:'],
  approve: ['Valider et publier', 'المصادقة والنشر'],
  reject: ['Refuser', 'رفض'],
  rejectPrompt: ['Motif du refus (sera visible par l’auteur) :', 'سبب الرفض (يظهر لصاحب التعديل):'],
  withdraw: ['Retirer ma demande', 'سحب الطلب'],
  status: ['État', 'الحالة'],
  st_pending: ['en attente', 'في الانتظار'],
  st_approved: ['publié', 'منشور'],
  st_rejected: ['refusé', 'مرفوض'],
  st_withdrawn: ['retiré', 'مسحوب'],
  act_create: ['création', 'إنشاء'],
  act_update: ['modification', 'تعديل'],
  act_delete: ['suppression', 'حذف'],
  act_reset: ['réinitialisation', 'إعادة تهيئة'],
  by: ['par {name}', 'من {name}'],
  field: ['Champ', 'الحقل'],
  before: ['Avant', 'قبل'],
  after: ['Après', 'بعد'],
  noDiff: ['Aucune différence.', 'لا يوجد فرق.'],
  showAll: ['Tout afficher', 'عرض الكل'],
  pendingOnly: ['En attente', 'في الانتظار'],
  restore: ['Proposer de revenir à cette version', 'اقتراح الرجوع إلى هذه النسخة'],
  restoreDone: ['Formulaire pré-rempli avec l’ancienne version : vérifiez puis enregistrez.', 'تم ملء الاستمارة بالنسخة القديمة: تثبت ثم احفظ.'],
  pendingBadge: ['modification en attente', 'تعديل في الانتظار'],
  inactive: ['non publiée', 'غير منشورة'],
  simIntro: ['Répondez comme un porteur de projet : la feuille de route est calculée avec les règles publiées.', 'أجب كما لو كنت باعثا: تحسب ورقة الطريق بالقواعد المنشورة.'],
  matched: ['Règles appliquées (par priorité)', 'القواعد المطبقة (حسب الأولوية)'],
  noneMatched: ['Aucune règle : les programmes par défaut sont proposés.', 'لا توجد قاعدة: تقترح البرامج الافتراضية.'],
  result: ['Feuille de route obtenue', 'ورقة الطريق المتحصل عليها'],
  contactOrg: ['Organisme à contacter', 'الهيكل الذي يجب الاتصال به'],
  documents: ['Documents', 'الوثائق'],
  nextStep: ['Prochaine étape', 'الخطوة الموالية'],
  newUser: ['Nouveau compte', 'حساب جديد'],
  name: ['Nom affiché', 'الاسم'],
  active: ['Actif', 'نشط'],
  newPassword: ['Nouveau mot de passe (10 caractères minimum)', 'كلمة عبور جديدة (10 أحرف على الأقل)'],
  currentPassword: ['Mot de passe actuel', 'كلمة العبور الحالية'],
  changePassword: ['Changer mon mot de passe', 'تغيير كلمة العبور'],
  passwordChanged: ['Mot de passe modifié.', 'تم تغيير كلمة العبور.'],
  userSaved: ['Compte enregistré.', 'تم حفظ الحساب.'],
  none: ['—', '—'],
  export: ['Exporter tout le contenu (JSON)', 'تصدير كل المحتوى (JSON)'],
  lastVerified: ['Dernière vérification', 'آخر تثبت'],
  dueDate: ['À revoir le', 'المراجعة يوم'],
  fixed: ['Les 7 étapes sont fixes : on peut modifier leur contenu, pas en ajouter.', 'المراحل السبع ثابتة: يمكن تعديل محتواها لا إضافة مراحل.'],
  rulesHelp: ['Une règle dit : « si le porteur a répondu ceci, alors recommander ces programmes ». Les règles de plus haute priorité passent d’abord ; la feuille de route garde 2 ou 3 programmes (voir Paramètres).', 'القاعدة تعني: «إذا أجاب الباعث بكذا، نقترح هذه البرامج». القواعد ذات الأولوية الأعلى تطبق أولا؛ تحتفظ ورقة الطريق ببرنامجين أو ثلاثة (انظر الإعدادات).'],
  conditionsWarn: ['Changer les codes des réponses peut casser des règles : le système refusera une modification qui rend le contenu incohérent.', 'تغيير رموز الإجابات قد يعطل القواعد: يرفض النظام كل تعديل يجعل المحتوى غير متناسق.'],
  addCondition: ['Ajouter une condition', 'إضافة شرط'],
  question: ['Question', 'السؤال'],
  code: ['Code', 'الرمز'],
  exclusive: ['Exclusive', 'حصرية'],
  forbidden: ['Accès réservé à l’administrateur général.', 'الدخول مخصص للمشرف العام.'],
  network: ['Erreur réseau. Réessayez.', 'خطأ في الشبكة. أعد المحاولة.'],
  fallback: ['programme par défaut (Paramètres)', 'برنامج افتراضي (الإعدادات)'],
  elig_ok: ['éligibilité indicative : oui', 'الأهلية الأولية: نعم'],
  elig_ko: ['éligibilité indicative : non', 'الأهلية الأولية: لا'],
  elig_unknown: ['éligibilité : à vérifier', 'الأهلية: للتثبت'],
  yes: ['Oui', 'نعم'],
  no: ['Non', 'لا'],
  editorRead: ['Lecture seule : cette rubrique est gérée par l’administrateur général.', 'للاطلاع فقط: يتصرف في هذا القسم المشرف العام.'],
};

const readPref = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let lang = readPref('om.lang', 'fr') === 'ar' ? 'ar' : 'fr';
const T = (k, vars) => {
  let s = (A[k] || [k])[lang === 'ar' ? 1 : 0] ?? A[k][0];
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, x) => vars[x] ?? '');
  return s;
};
const Lz = (v) => localize(v, lang);

// ---------- état et API ----------
const S = { user: null, content: null, pending: [], version: 0, flash: null };

async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw Object.assign(new Error(T('network')), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !url.includes('/auth/login')) { S.user = null; renderLogin(); throw Object.assign(new Error(data.error || '401'), { status: 401, silent: true }); }
  if (!res.ok) throw Object.assign(new Error(data.error || `Erreur ${res.status}`), { status: res.status, problems: data.problems || [] });
  return data;
}

async function refresh() {
  const data = await api('GET', '/api/admin/content');
  S.content = data.content;
  S.pending = data.pending;
  S.version = data.version;
}

const isAdmin = () => S.user?.role === 'admin';
const orgName = (id) => Lz(S.content.organisms.find((o) => o.id === id)?.name) || id || '';
const titleOf = (collection, e) => {
  const def = COLLECTIONS[collection];
  if (def.singleton) return Lz(def.label);
  return Lz(e?.[def.titleField]) || e?.id || '';
};
const clone = (x) => JSON.parse(JSON.stringify(x ?? null));

function flash(msg, kind = 'info') {
  const el = document.getElementById('flash');
  if (!el) return;
  el.replaceChildren(h('div', { class: `notice ${kind === 'info' ? 'info' : ''}`, role: 'status' }, msg));
  el.scrollIntoView({ block: 'nearest' });
}

function errorBox(err) {
  return h('div', { class: 'error-box', role: 'alert' },
    h('strong', null, err.problems?.length ? T('fixErrors') : err.message),
    err.problems?.length ? h('ul', null, err.problems.map((p) => h('li', null,
      [p.collection && p.collection !== currentCollection ? `${Lz(COLLECTIONS[p.collection]?.label)} / ${p.id} – ` : '', fieldLabel(p.collection || currentCollection, p.field), ' : ', p.message].join('')))) : null);
}

let currentCollection = null;
function fieldLabel(collection, key) {
  const f = COLLECTIONS[collection]?.fields.find((x) => x.key === key);
  return f ? Lz(f.label) : key;
}

// ---------- coquille ----------
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.contrast = readPref('om.contrast', false) ? 'high' : 'normal';
  document.documentElement.dataset.text = readPref('om.text', 'm');
}

function topbar() {
  return h('header', { class: 'topbar' },
    h('a', { href: '#/', class: 'brand' }, h('span', null, T('title'), h('small', null, S.user ? `${S.user.name} · ${Lz(ROLES.find((r) => r.value === S.user.role)?.label)}` : ''))),
    h('div', { class: 'tools' },
      h('button', { type: 'button', onclick: () => { lang = lang === 'fr' ? 'ar' : 'fr'; localStorage.setItem('om.lang', JSON.stringify(lang)); route(); } }, lang === 'fr' ? 'عربي' : 'FR'),
      h('a', { href: '/', class: 'btn small light' }, T('publicSite')),
      S.user ? h('button', { type: 'button', onclick: logout }, T('signOut')) : null));
}

const NAV = () => [
  ['#/', 'dashboard'],
  ['#/validations', 'validations', S.pending.length],
  ['#/c/programs', null, null, 'programs'],
  ['#/c/organisms', null, null, 'organisms'],
  ['#/c/rules', null, null, 'rules'],
  ['#/simulateur', 'simulator'],
  ['#/c/steps', null, null, 'steps'],
  ['#/c/questions', null, null, 'questions'],
  ['#/c/references', null, null, 'references'],
  ['#/c/settings', null, null, 'settings'],
  ['#/historique', 'history'],
  isAdmin() ? ['#/comptes', 'users'] : null,
  ['#/compte', 'account'],
].filter(Boolean);

function layout(content) {
  const hash = location.hash || '#/';
  const nav = h('nav', { class: 'admin-nav', 'aria-label': T('title') }, NAV().map(([href, key, count, coll]) => {
    const current = href === '#/' ? hash === '#/' || hash === '#' : hash.startsWith(href);
    return h('a', { href, 'aria-current': current ? 'page' : null }, coll ? Lz(COLLECTIONS[coll].label) : T(key), count ? h('span', { class: 'count' }, String(count)) : null);
  }));
  const flashEl = h('div', { id: 'flash' }, S.flash ? h('div', { class: 'notice info', role: 'status' }, S.flash) : null);
  S.flash = null;
  document.body.replaceChildren(topbar(), nav, h('main', { id: 'main', tabindex: '-1' }, flashEl, content));
}

function renderLogin(message) {
  applyLang();
  const err = h('div', { role: 'alert' }, message ? h('div', { class: 'error-box' }, message) : null);
  const form = h('form', {
    class: 'card login',
    onsubmit: async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const data = await api('POST', '/api/auth/login', { username: fd.get('username'), password: fd.get('password') });
        S.user = data.user;
        await refresh();
        route();
      } catch (ex) {
        err.replaceChildren(h('div', { class: 'error-box' }, ex.message));
      }
    },
  },
  h('h1', null, T('login')),
  h('p', { class: 'muted' }, T('loginIntro')),
  err,
  h('div', { class: 'field' }, h('label', { for: 'u' }, T('username')), h('input', { id: 'u', name: 'username', type: 'text', autocomplete: 'username', required: true, autocapitalize: 'none' })),
  h('div', { class: 'field' }, h('label', { for: 'p' }, T('password')), h('input', { id: 'p', name: 'password', type: 'password', autocomplete: 'current-password', required: true })),
  h('button', { class: 'btn block', type: 'submit' }, T('signIn')));
  document.body.replaceChildren(topbar(), h('main', { id: 'main' }, form));
  document.getElementById('u').focus();
}

async function logout() {
  await api('POST', '/api/auth/logout', {}).catch(() => {});
  S.user = null;
  renderLogin();
}

// ---------- routeur ----------
async function route() {
  applyLang();
  if (!S.user) { renderLogin(); return; }
  const parts = (location.hash.replace(/^#\/?/, '').split('?')[0] || '').split('/').filter(Boolean).map(decodeURIComponent);
  try {
    let view;
    if (!parts.length) view = await viewDashboard();
    else if (parts[0] === 'validations') view = await viewChanges();
    else if (parts[0] === 'c' && COLLECTIONS[parts[1]]) {
      if (COLLECTIONS[parts[1]].singleton) view = viewForm(parts[1], parts[1]);
      else if (parts[2] === 'new') view = viewForm(parts[1], null);
      else if (parts[2] === 'edit') view = viewForm(parts[1], parts[3]);
      else view = viewList(parts[1]);
    } else if (parts[0] === 'simulateur') view = viewSimulator();
    else if (parts[0] === 'historique') view = await viewHistory();
    else if (parts[0] === 'comptes') view = isAdmin() ? await viewUsers() : h('p', null, T('forbidden'));
    else if (parts[0] === 'compte') view = viewAccount();
    else view = h('p', null, '404');
    layout(view);
    const h1 = document.querySelector('main h1');
    document.title = `${h1 ? `${h1.textContent} – ` : ''}${T('title')}`;
    window.scrollTo(0, 0);
  } catch (err) {
    if (!err.silent) layout(errorBox(err));
  }
}
window.addEventListener('hashchange', route);

// ---------- tableau de bord ----------
async function viewDashboard() {
  const [reviews, stats] = await Promise.all([api('GET', '/api/admin/reviews'), api('GET', '/api/admin/stats')]);
  const myOrg = S.user.organismId ? orgName(S.user.organismId) : '';
  return h('div', null,
    h('h1', null, T('hello', { name: S.user.name })),
    !isAdmin() ? h('div', { class: 'notice info' }, T('editorScope', { org: myOrg })) : null,
    h('div', { class: 'kpis' },
      kpi(S.content.programs.length, Lz(COLLECTIONS.programs.label)),
      kpi(S.content.organisms.length, Lz(COLLECTIONS.organisms.label)),
      kpi(S.content.rules.filter((r) => r.active !== false).length, Lz(COLLECTIONS.rules.label)),
      kpi(S.pending.length, T('pending')),
      kpi(stats.total, T('questionnaires'))),
    h('div', { class: 'grid-2' },
      h('section', { class: 'card' },
        h('h2', null, T('pending')),
        S.pending.length
          ? h('ul', { class: 'list' }, S.pending.slice(0, 8).map((c) => h('li', null,
            h('a', { href: '#/validations' }, `${Lz(COLLECTIONS[c.collection]?.label)} · ${c.entityId}`), ' ',
            h('span', { class: 'badge' }, T(`act_${c.action}`)), ' ', h('span', { class: 'small muted' }, T('by', { name: c.authorName })))))
          : h('p', { class: 'muted' }, T('nothingPending'))),
      h('section', { class: 'card' },
        h('h2', null, T('reviews'), ' ', h('span', { class: 'count' }, String(reviews.length))),
        reviews.length
          ? h('ul', { class: 'list' }, reviews.slice(0, 12).map((r) => h('li', null,
            h('a', { href: `#/c/${r.collection}/edit/${encodeURIComponent(r.id)}` }, r.title), ' ',
            h('span', { class: `badge ${r.state === 'soon' ? 'warn' : 'ko'}` }, T(r.state)),
            r.lastVerified ? h('span', { class: 'small muted' }, ` · ${formatDate(r.lastVerified, lang)}`) : null)))
          : h('p', { class: 'muted' }, T('noReviews')),
        reviews.length > 12 ? h('p', { class: 'small muted' }, `+ ${reviews.length - 12}`) : null)),
    statsSection(stats),
    isAdmin() ? h('p', null, h('a', { href: '/api/admin/export', class: 'btn secondary', download: true }, icon('download'), T('export'))) : null);
}

function kpi(n, label) {
  return h('div', { class: 'kpi' }, h('strong', null, String(n)), label);
}

function bars(entries, labelOf) {
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return entries.map(([k, n]) => {
    const fill = h('div', { class: 'fill' });
    fill.style.width = `${Math.round((n / max) * 100)}%`;
    return h('div', { class: 'bar' }, h('span', null, labelOf(k)), h('div', { class: 'track', role: 'img', 'aria-label': `${labelOf(k)} : ${n}` }, fill), h('span', null, String(n)));
  });
}

function statsSection(stats) {
  if (!stats.total) return h('section', { class: 'card' }, h('h2', null, T('stats')), h('p', { class: 'muted' }, T('noStats')));
  const top = Object.entries(stats.programs).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const progName = (id) => Lz(S.content.programs.find((p) => p.id === id)?.name) || id;
  const perQuestion = ['step', 'sector', 'delegation', 'situation', 'needs'].map((qid) => {
    const q = S.content.questions.find((x) => x.id === qid);
    const counts = stats.answers[qid];
    if (!q || !counts) return null;
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return h('div', { class: 'card' }, h('h3', null, T('byQuestion', { q: Lz(q.label) })),
      bars(entries, (v) => Lz(q.options.find((o) => o.value === v)?.label) || v));
  });
  const months = Object.entries(stats.months).sort();
  return h('section', null,
    h('h2', null, T('stats')),
    h('div', { class: 'grid-2' },
      h('div', { class: 'card' }, h('h3', null, T('topPrograms')), bars(top, progName)),
      h('div', { class: 'card' }, h('h3', null, T('byMonth')), bars(months, (m) => m)),
      perQuestion));
}

// ---------- listes ----------
function viewList(collection) {
  currentCollection = collection;
  const def = COLLECTIONS[collection];
  const pendingIds = new Set(S.pending.filter((c) => c.collection === collection).map((c) => c.entityId));
  const canCreate = !def.fixed && (isAdmin() || (!def.adminOnly && collection === 'programs'));
  const readOnly = def.adminOnly && !isAdmin();
  const items = S.content[collection]
    .filter((e) => isAdmin() || def.adminOnly || (collection === 'organisms' ? e.id === S.user.organismId : e.organismId === S.user.organismId) || readOnly);
  const tbody = h('tbody');
  const fill = (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    tbody.replaceChildren(...items
      .filter((e) => !words.length || words.every((w) => `${e.id} ${JSON.stringify(e[def.titleField] || '')}`.toLowerCase().includes(w)))
      .map((e) => h('tr', null,
        h('td', null, h('a', { href: `#/c/${collection}/edit/${encodeURIComponent(e.id)}` }, titleOf(collection, e)), h('br'), h('code', null, e.id)),
        h('td', null,
          collection === 'programs' ? orgName(e.organismId) : null,
          collection === 'rules' ? `${T('status')} : ${e.active === false ? T('no') : T('yes')} · P${e.priority}` : null,
          collection === 'questions' ? `#${e.order} · ${e.type}` : null),
        h('td', null,
          e.active === false ? h('span', { class: 'badge warn' }, T('inactive')) : null, ' ',
          pendingIds.has(e.id) ? h('span', { class: 'badge' }, T('pendingBadge')) : null, ' ',
          e.verification ? h('span', { class: `badge ${e.verification.status === 'verifie' ? 'ok' : 'warn'}` },
            e.verification.status === 'verifie' ? formatDate(e.verification.date, lang) : T('never')) : null))));
  };
  fill('');
  return h('div', null,
    h('div', { class: 'row' },
      h('h1', null, Lz(def.label)),
      h('span', { class: 'spacer' }),
      canCreate ? h('a', { class: 'btn', href: `#/c/${collection}/new` }, T('new')) : null),
    collection === 'rules' ? h('p', { class: 'muted' }, T('rulesHelp')) : null,
    def.fixed ? h('p', { class: 'muted' }, T('fixed')) : null,
    readOnly ? h('div', { class: 'notice info' }, T('editorRead')) : null,
    h('div', { class: 'field' }, h('label', { for: 'flt' }, T('search')), h('input', { id: 'flt', type: 'search', oninput: (e) => fill(e.target.value) })),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, tbody)));
}

// ---------- formulaires générés ----------
function emptyEntity(collection) {
  const def = COLLECTIONS[collection];
  const e = {};
  def.fields.forEach((f) => {
    const empty = {
      i18n: { fr: '', ar: '' }, i18nList: [], refs: [], choices: [], conditions: [], options: [], bool: true,
    }[f.type];
    if (empty !== undefined) setPath(e, f.key, clone(empty));
  });
  if (def.fields.some((f) => f.key === 'verification.status')) {
    setPath(e, 'verification.status', 'a_verifier');
    setPath(e, 'verification.reviewEveryDays', S.content.settings.defaultReviewDays || 180);
    setPath(e, 'verification.source', '');
  }
  if (collection === 'rules') e.priority = 50;
  if (collection === 'questions') { e.type = 'single'; e.order = (Math.max(0, ...S.content.questions.map((q) => q.order || 0)) + 10); }
  if (collection === 'programs' && !isAdmin()) e.organismId = S.user.organismId;
  return e;
}

function canEditEntity(collection, entity, isNew) {
  const def = COLLECTIONS[collection];
  if (isAdmin()) return true;
  if (def.adminOnly) return false;
  if (collection === 'organisms') return !isNew && entity.id === S.user.organismId;
  if (collection === 'programs') return isNew || entity.organismId === S.user.organismId;
  return false;
}

function viewForm(collection, id, preset) {
  currentCollection = collection;
  const def = COLLECTIONS[collection];
  const isNew = !def.singleton && id == null;
  const existing = def.singleton ? S.content[collection] : (isNew ? null : S.content[collection].find((e) => e.id === id));
  if (!isNew && !existing) return h('p', null, '404');
  const draft = preset ? clone(preset) : (isNew ? emptyEntity(collection) : clone(existing));
  const editable = canEditEntity(collection, draft, isNew);
  const errorsEl = h('div');
  const fieldEls = {};

  const lockedFields = new Set();
  if (!isNew) lockedFields.add('id');
  if (collection === 'programs' && !isAdmin()) lockedFields.add('organismId');

  const groups = [];
  let verifGroup = null;
  def.fields.forEach((f) => {
    const el = fieldWidget(f, draft, { disabled: !editable || lockedFields.has(f.key), collection });
    fieldEls[f.key] = el;
    if (f.key.startsWith('verification.')) {
      if (!verifGroup) {
        verifGroup = h('fieldset', { class: 'group' }, h('legend', null, Lz({ fr: 'Source et vérification', ar: 'المصدر والتثبت' })));
        if (editable) {
          verifGroup.appendChild(h('p', null, h('button', {
            type: 'button', class: 'btn small secondary',
            onclick: () => {
              setPath(draft, 'verification.date', new Date().toISOString().slice(0, 10));
              setPath(draft, 'verification.status', 'verifie');
              ['verification.date', 'verification.status'].forEach((k) => {
                const f2 = def.fields.find((x) => x.key === k);
                const fresh = fieldWidget(f2, draft, { disabled: false, collection });
                fieldEls[k].replaceWith(fresh);
                fieldEls[k] = fresh;
              });
              flash(T('markedVerified'));
            },
          }, icon('check'), T('markVerified'))));
        }
        groups.push(verifGroup);
      }
      verifGroup.appendChild(el);
    } else groups.push(el);
  });

  const noteInput = h('textarea', { id: 'note', rows: 2 });
  const publishBox = h('input', { type: 'checkbox', id: 'publish', checked: true });

  const submit = async (action) => {
    errorsEl.replaceChildren();
    Object.values(fieldEls).forEach((el) => { el.classList.remove('has-error'); el.querySelector('.field-error')?.remove(); });
    if (action !== 'delete') {
      const local = validateEntity(collection, draft, S.content);
      if (local.length) { showErrors({ problems: local.map((p) => ({ ...p, collection })) }); return; }
    }
    try {
      const res = await api('POST', '/api/admin/changes', {
        collection, action, entityId: def.singleton ? collection : (isNew ? draft.id : id),
        data: action === 'delete' ? undefined : draft, note: noteInput.value, publish: isAdmin() && publishBox.checked,
      });
      await refresh();
      S.flash = res.change.status === 'approved' ? T('published') : T('submitted');
      if (def.singleton || location.hash === `#/c/${collection}`) await route();
      else location.hash = `#/c/${collection}`;
    } catch (err) {
      if (!err.silent) showErrors(err);
    }
  };

  function showErrors(err) {
    errorsEl.replaceChildren(errorBox(err));
    (err.problems || []).filter((p) => !p.collection || p.collection === collection).forEach((p) => {
      const el = fieldEls[p.field];
      if (el) { el.classList.add('has-error'); el.appendChild(h('p', { class: 'field-error' }, p.message)); }
    });
    errorsEl.scrollIntoView({ block: 'start' });
  }

  const pendingHere = S.pending.filter((c) => c.collection === collection && c.entityId === (def.singleton ? collection : id));
  return h('form', { onsubmit: (e) => { e.preventDefault(); submit(isNew ? 'create' : 'update'); }, novalidate: true },
    def.singleton ? null : h('a', { class: 'back', href: `#/c/${collection}` }, icon('arrowBack', 'flip'), Lz(def.label)),
    h('h1', null, isNew ? T('new') : titleOf(collection, existing)),
    preset ? h('div', { class: 'notice info' }, T('restoreDone')) : null,
    pendingHere.length ? h('div', { class: 'notice' }, h('a', { href: '#/validations' }, `${pendingHere.length} ${T('pendingBadge')}`)) : null,
    collection === 'rules' ? h('p', { class: 'muted' }, T('rulesHelp')) : null,
    collection === 'questions' ? h('p', { class: 'notice' }, T('conditionsWarn')) : null,
    !editable ? h('div', { class: 'notice info' }, T('editorRead')) : null,
    errorsEl,
    groups,
    editable ? h('div', { class: 'field' }, h('label', { for: 'note' }, T('note')), noteInput) : null,
    editable ? h('div', { class: 'form-footer' },
      isAdmin() ? h('label', { class: 'row' }, publishBox, T('publishNow')) : null,
      h('span', { class: 'spacer' }),
      !isNew && !def.fixed && !def.singleton ? h('button', {
        type: 'button', class: 'btn danger', onclick: () => { if (window.confirm(T('confirmDelete'))) submit('delete'); },
      }, T('delete')) : null,
      !isNew && !def.singleton ? h('a', { class: 'btn secondary', href: `#/historique?collection=${collection}&id=${encodeURIComponent(id)}` }, T('history')) : null,
      h('button', { type: 'submit', class: 'btn' }, isAdmin() ? T('save') : T('submit'))) : null);
}

function inputFor(type, value, onChange, attrs = {}) {
  return h('input', {
    type, value: value ?? '', ...attrs,
    oninput: (e) => onChange(type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value),
  });
}

function i18nInputs(value, onChange, { multiline, disabled, idBase }) {
  const v = { fr: '', ar: '', ...(value || {}) };
  const make = (l) => {
    const attrs = { id: `${idBase}-${l}`, lang: l, dir: l === 'ar' ? 'rtl' : 'ltr', disabled, 'aria-label': l === 'ar' ? 'عربي' : 'Français' };
    const handler = (e) => { v[l] = e.target.value; onChange({ ...v }); };
    const el = multiline ? h('textarea', { ...attrs, oninput: handler }) : h('input', { type: 'text', ...attrs, value: v[l], oninput: handler });
    if (multiline) el.value = v[l];
    return h('div', null, h('span', { class: 'lang-tag' }, l === 'ar' ? 'عربي' : 'FR'), el);
  };
  return h('div', { class: 'bi' }, make('fr'), make('ar'));
}

let uid = 0;
function fieldWidget(f, draft, { disabled, collection }) {
  const id = `f-${++uid}`;
  const get = () => getPath(draft, f.key);
  const set = (v) => setPath(draft, f.key, v);
  const wrap = (control, useLabelFor = true) => h('div', { class: 'field', dataset: { key: f.key } },
    useLabelFor ? h('label', { for: id }, Lz(f.label), f.required ? ' *' : '') : h('span', { class: 'field-label', id: `${id}-l` }, Lz(f.label), f.required ? ' *' : ''),
    f.help ? h('p', { class: 'help' }, Lz(f.help)) : null,
    control);

  switch (f.type) {
    case 'id':
    case 'text':
    case 'email':
    case 'url':
      return wrap(inputFor(f.type === 'id' || f.type === 'text' ? 'text' : f.type, get(), set, { id, disabled, dir: f.type === 'id' || f.type === 'email' || f.type === 'url' ? 'ltr' : null }));
    case 'number':
      return wrap(inputFor('number', get(), set, { id, disabled, min: f.min, max: f.max }));
    case 'date':
      return wrap(inputFor('date', get(), set, { id, disabled }));
    case 'bool':
      return h('div', { class: 'field' }, h('label', { class: 'row' },
        h('input', { type: 'checkbox', id, checked: get() !== false, disabled, onchange: (e) => set(e.target.checked) }), Lz(f.label)));
    case 'i18n':
      return wrap(i18nInputs(get(), set, { multiline: f.multiline, disabled, idBase: id }), false);
    case 'select':
      return wrap(h('select', { id, disabled, onchange: (e) => set(e.target.value || undefined) },
        f.required ? null : h('option', { value: '' }, T('none')),
        f.options.map((o) => h('option', { value: o.value, selected: get() === o.value }, Lz(o.label)))));
    case 'ref':
      return wrap(h('select', { id, disabled, onchange: (e) => set(e.target.value || undefined) },
        h('option', { value: '' }, T('none')),
        S.content[f.collection].map((e) => h('option', { value: e.id, selected: get() === e.id }, `${titleOf(f.collection, e)} (${e.id})`))));
    case 'refs':
      return f.ordered ? wrap(orderedRefs(f, get, set, disabled), false) : wrap(checks(S.content[f.collection].map((e) => ({ value: e.id, label: f.collection === 'steps' ? `${e.id}. ${titleOf('steps', e)}` : titleOf(f.collection, e) })), get, set, disabled, id), false);
    case 'choices':
      return wrap(checks(choiceOptions(f.source, S.content).map((o) => ({ value: o.value, label: Lz(o.label) })), get, set, disabled, id), false);
    case 'i18nList':
      return wrap(i18nList(get, set, disabled, id), false);
    case 'conditions':
      return wrap(conditionsEditor(get, set, disabled), false);
    case 'options':
      return wrap(optionsEditor(get, set, disabled, collection === 'questions'), false);
    default:
      return wrap(h('p', null, f.type));
  }
}

function checks(options, get, set, disabled, id) {
  return h('div', { class: 'checks', role: 'group', 'aria-labelledby': `${id}-l` }, options.map((o) => h('label', null,
    h('input', {
      type: 'checkbox', value: o.value, checked: (get() || []).includes(o.value), disabled,
      onchange: (e) => {
        const cur = new Set(get() || []);
        if (e.target.checked) cur.add(o.value); else cur.delete(o.value);
        set(options.map((x) => x.value).filter((v) => cur.has(v)));
      },
    }), o.label)));
}

function rowButtons(list, i, rerender, disabled) {
  if (disabled) return null;
  const move = (d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; rerender(); };
  return h('div', { class: 'row-actions' },
    h('button', { type: 'button', class: 'btn small secondary', 'aria-label': T('up'), onclick: () => move(-1) }, '↑'),
    h('button', { type: 'button', class: 'btn small secondary', 'aria-label': T('down'), onclick: () => move(1) }, '↓'),
    h('button', { type: 'button', class: 'btn small secondary', onclick: () => { list.splice(i, 1); rerender(); } }, T('remove')));
}

function orderedRefs(f, get, set, disabled) {
  const box = h('div');
  const render = () => {
    const list = get() || [];
    set(list);
    const sel = h('select', { 'aria-label': T('add') }, h('option', { value: '' }, '…'),
      S.content[f.collection].filter((e) => !list.includes(e.id)).map((e) => h('option', { value: e.id }, `${titleOf(f.collection, e)} (${e.id})`)));
    box.replaceChildren(
      h('div', { class: 'rows' }, list.map((rid, i) => h('div', { class: 'item' },
        h('div', null, h('strong', null, `${i + 1}. `), titleOf(f.collection, S.content[f.collection].find((e) => e.id === rid)) || rid, ' ', h('code', null, rid)),
        rowButtons(list, i, render, disabled)))),
      disabled ? null : h('div', { class: 'row' }, sel, h('button', { type: 'button', class: 'btn small', onclick: () => { if (sel.value) { list.push(sel.value); render(); } } }, T('add'))));
  };
  render();
  return box;
}

function i18nList(get, set, disabled, id) {
  const box = h('div');
  const render = () => {
    const list = get() || [];
    set(list);
    box.replaceChildren(
      h('div', { class: 'rows' }, list.map((item, i) => h('div', { class: 'item' },
        i18nInputs(item, (v) => { list[i] = v; }, { disabled, idBase: `${id}-${i}` }),
        rowButtons(list, i, render, disabled)))),
      disabled ? null : h('button', { type: 'button', class: 'btn small secondary', onclick: () => { list.push({ fr: '', ar: '' }); render(); } }, T('add')));
  };
  render();
  return box;
}

function conditionsEditor(get, set, disabled) {
  const box = h('div');
  const qs = () => S.content.questions.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const render = () => {
    const list = get() || [];
    set(list);
    box.replaceChildren(
      h('div', { class: 'rows' }, list.map((c, i) => {
        const q = S.content.questions.find((x) => x.id === c.question);
        return h('div', { class: 'item' },
          h('div', { class: 'cond' },
            h('select', {
              disabled, 'aria-label': T('question'),
              onchange: (e) => { c.question = e.target.value; c.values = []; render(); },
            }, qs().map((x) => h('option', { value: x.id, selected: x.id === c.question }, Lz(x.label)))),
            h('select', { disabled, 'aria-label': 'opérateur', onchange: (e) => { c.operator = e.target.value; } },
              Object.entries(OPERATORS).map(([k, v]) => h('option', { value: k, selected: c.operator === k }, Lz(v)))),
            h('div', { class: 'checks' }, (q?.options || []).map((o) => h('label', null,
              h('input', {
                type: 'checkbox', disabled, checked: (c.values || []).includes(o.value),
                onchange: (e) => {
                  const cur = new Set(c.values || []);
                  if (e.target.checked) cur.add(o.value); else cur.delete(o.value);
                  c.values = q.options.map((x) => x.value).filter((v) => cur.has(v));
                },
              }), Lz(o.label))))),
          rowButtons(list, i, render, disabled));
      })),
      disabled ? null : h('button', {
        type: 'button', class: 'btn small secondary',
        onclick: () => { list.push({ question: qs()[0]?.id, operator: 'any', values: [] }); render(); },
      }, T('addCondition')));
  };
  render();
  return box;
}

function optionsEditor(get, set, disabled, withExclusive) {
  const box = h('div');
  const render = () => {
    const list = get() || [];
    set(list);
    box.replaceChildren(
      h('div', { class: 'rows' }, list.map((o, i) => h('div', { class: 'item' },
        h('div', { class: 'row' },
          h('label', null, `${T('code')} `, h('input', { type: 'text', dir: 'ltr', value: o.value || '', disabled, oninput: (e) => { o.value = e.target.value.trim(); } })),
          withExclusive ? h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: Boolean(o.exclusive), disabled, onchange: (e) => { if (e.target.checked) o.exclusive = true; else delete o.exclusive; } }), T('exclusive')) : null),
        i18nInputs(o.label, (v) => { o.label = v; }, { disabled, idBase: `opt-${uid}-${i}` }),
        rowButtons(list, i, render, disabled)))),
      disabled ? null : h('button', { type: 'button', class: 'btn small secondary', onclick: () => { list.push({ value: '', label: { fr: '', ar: '' } }); render(); } }, T('add')));
  };
  render();
  return box;
}

// ---------- validations ----------
function show(v) {
  if (v == null || v === '') return '—';
  if (Array.isArray(v)) return v.map(show).join('\n');
  if (typeof v === 'object') {
    if ('fr' in v || 'ar' in v) return `FR : ${v.fr || '—'}\nAR : ${v.ar || '—'}`;
    if ('question' in v && 'operator' in v) return `${v.question} ${v.operator} [${(v.values || []).join(', ')}]`;
    if ('value' in v && 'label' in v) return `${v.value} = ${v.label.fr || ''} / ${v.label.ar || ''}${v.exclusive ? ' (exclusive)' : ''}`;
    return JSON.stringify(v);
  }
  return String(v);
}

function diffTable(collection, before, after) {
  const def = COLLECTIONS[collection];
  if (!def) return null;
  const rows = def.fields
    .map((f) => [f, getPath(before, f.key), getPath(after, f.key)])
    .filter(([, a, b]) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null));
  if (!rows.length) return h('p', { class: 'muted' }, T('noDiff'));
  return h('div', { class: 'table-wrap' }, h('table', { class: 'diff' },
    h('thead', null, h('tr', null, h('th', null, T('field')), h('th', null, T('before')), h('th', null, T('after')))),
    h('tbody', null, rows.map(([f, a, b]) => h('tr', null,
      h('th', null, Lz(f.label)),
      h('td', { class: 'old' }, h('pre', null, show(a))),
      h('td', { class: 'new' }, h('pre', null, show(b))))))));
}

async function viewChanges() {
  const all = new URLSearchParams(location.hash.split('?')[1] || '').get('tout');
  const list = await api('GET', `/api/admin/changes?status=${all ? 'all' : 'pending'}`);
  return h('div', null,
    h('div', { class: 'row' }, h('h1', null, T('validations')), h('span', { class: 'spacer' }),
      h('a', { class: 'btn small secondary', href: all ? '#/validations' : '#/validations?tout=1' }, all ? T('pendingOnly') : T('showAll'))),
    list.length ? h('div', null, list.map((c) => changeCard(c))) : h('p', { class: 'muted' }, T('nothingPending')));
}

function changeCard(c) {
  const commentEl = h('div');
  const act = async (path, body) => {
    try {
      await api('POST', `/api/admin/changes/${c.id}/${path}`, body);
      await refresh();
      await route();
    } catch (err) {
      if (!err.silent) commentEl.replaceChildren(errorBox(err));
    }
  };
  return h('article', { class: 'card' },
    h('div', { class: 'row' },
      h('h2', null, `${Lz(COLLECTIONS[c.collection]?.label)} · ${c.title || c.entityId}`),
      h('span', { class: 'badge' }, T(`act_${c.action}`)),
      h('span', { class: `badge ${c.status === 'approved' ? 'ok' : c.status === 'rejected' ? 'ko' : 'warn'}` }, T(`st_${c.status}`))),
    h('p', { class: 'small muted' }, `${T('by', { name: c.authorName })} · ${formatDate(c.createdAt, lang)}`,
      c.reviewerName ? ` · ${c.reviewerName} ${formatDate(c.reviewedAt, lang)}` : ''),
    c.note ? h('p', null, h('strong', null, '✎ '), c.note) : null,
    c.comment ? h('p', { class: 'notice' }, c.comment) : null,
    c.status === 'pending' ? diffTable(c.collection, c.action === 'create' ? {} : c.before, c.action === 'delete' ? {} : c.data) : null,
    commentEl,
    c.status === 'pending' ? h('div', { class: 'actions' },
      isAdmin() ? h('button', { class: 'btn', type: 'button', onclick: () => act('approve', {}) }, icon('check'), T('approve')) : null,
      isAdmin() ? h('button', {
        class: 'btn secondary', type: 'button',
        onclick: () => { const comment = window.prompt(T('rejectPrompt')); if (comment !== null) act('reject', { comment }); },
      }, T('reject')) : null,
      c.authorId === S.user.id ? h('button', { class: 'btn ghost', type: 'button', onclick: () => act('withdraw', {}) }, T('withdraw')) : null) : null);
}

// ---------- historique ----------
async function viewHistory() {
  const qs = new URLSearchParams(location.hash.split('?')[1] || '');
  const collection = qs.get('collection');
  const entityId = qs.get('id');
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (entityId) params.set('entityId', entityId);
  const list = await api('GET', `/api/admin/history?${params}`);
  return h('div', null,
    h('h1', null, T('history'), entityId ? ` · ${entityId}` : ''),
    list.length ? h('ul', { class: 'list' }, list.map((e) => h('li', { class: 'card' },
      h('details', null,
        h('summary', null,
          `${formatDate(e.at, lang)} ${new Date(e.at).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-TN', { hour: '2-digit', minute: '2-digit' })} · `,
          e.collection ? `${Lz(COLLECTIONS[e.collection]?.label)} · ` : '',
          h('strong', null, e.title || e.entityId || ''), ' · ', T(`act_${e.action}`), ' · ',
          T('by', { name: e.authorName || '' }), e.reviewerName && e.reviewerName !== e.authorName ? ` / ${e.reviewerName}` : ''),
        e.note ? h('p', null, '✎ ', e.note) : null,
        e.kind === 'content' ? diffTable(e.collection, e.before || {}, e.after || {}) : null,
        e.kind === 'content' && e.before && canEditEntity(e.collection, e.before, false) && (COLLECTIONS[e.collection].singleton || S.content[e.collection].some((x) => x.id === e.entityId))
          ? h('button', {
            class: 'btn small secondary', type: 'button',
            onclick: () => { layout(viewForm(e.collection, COLLECTIONS[e.collection].singleton ? e.collection : e.entityId, e.before)); },
          }, T('restore')) : null)))) : h('p', { class: 'muted' }, '—'));
}

// ---------- simulateur ----------
function viewSimulator() {
  const answers = {};
  const content = {
    ...S.content,
    questions: S.content.questions.filter((q) => q.active !== false),
    programs: S.content.programs.filter((p) => p.active !== false),
    rules: S.content.rules.filter((r) => r.active !== false),
  };
  const out = h('div', { 'aria-live': 'polite' });
  const qBox = h('div');
  const compute = () => {
    const rm = buildRoadmap(content, answers);
    const rules = content.rules.filter((r) => testConditions(r.conditions, answers)).sort((a, b) => b.priority - a.priority);
    out.replaceChildren(h('div', { class: 'card' },
      h('h2', null, T('result')),
      h('ol', null, rm.programs.map((x) => h('li', null, h('a', { href: `#/c/programs/edit/${x.program.id}` }, Lz(x.program.name)),
        ' ', h('span', { class: 'small muted' }, `← ${x.rule ? Lz(x.rule.name) : T('fallback')}`), ' ',
        h('span', { class: `badge ${{ ok: 'ok', ko: 'ko' }[x.eligibility.status] || 'warn'}` }, T(`elig_${x.eligibility.status}`))))),
      h('p', null, h('strong', null, `${T('contactOrg')} : `), Lz(rm.organism?.name) || '—'),
      h('p', null, h('strong', null, `${T('documents')} : `), rm.documents.map((d) => Lz(d.text)).join(' · ') || '—'),
      h('p', null, h('strong', null, `${T('nextStep')} : `), Lz(rm.nextStep) || '—'),
      h('h3', null, T('matched')),
      rules.length ? h('ol', null, rules.map((r) => h('li', null, h('a', { href: `#/c/rules/edit/${r.id}` }, Lz(r.name)), ` (P${r.priority})`))) : h('p', { class: 'muted' }, T('noneMatched'))));
  };
  const renderQs = () => {
    qBox.replaceChildren(...visibleQuestions(content, answers).map((q) => h('fieldset', { class: 'group' },
      h('legend', null, Lz(q.label)),
      h('div', { class: 'checks' }, q.options.map((o) => h('label', null,
        h('input', {
          type: q.type === 'multiple' ? 'checkbox' : 'radio', name: `sim-${q.id}`, value: o.value,
          checked: [].concat(answers[q.id] || []).includes(o.value),
          onchange: (e) => {
            if (q.type === 'multiple') {
              const cur = new Set([].concat(answers[q.id] || []));
              if (e.target.checked) cur.add(o.value); else cur.delete(o.value);
              answers[q.id] = [...cur];
              if (!cur.size) delete answers[q.id];
            } else answers[q.id] = o.value;
            renderQs();
            compute();
          },
        }), Lz(o.label)))))));
  };
  renderQs();
  compute();
  return h('div', null,
    h('h1', null, T('simulator')),
    h('p', { class: 'muted' }, T('simIntro')),
    h('div', { class: 'grid-2' }, qBox, h('div', null, out)));
}

// ---------- comptes ----------
async function viewUsers() {
  const users = await api('GET', '/api/admin/users');
  const errorsEl = h('div');
  const userForm = (u) => {
    const data = u ? { ...u } : { username: '', name: '', role: 'editor', organismId: '', active: true, password: '' };
    const save = async (e) => {
      e.preventDefault();
      try {
        const body = { name: data.name, role: data.role, organismId: data.organismId || null, active: data.active };
        if (data.password) body.password = data.password;
        if (u) await api('PUT', `/api/admin/users/${u.id}`, body);
        else await api('POST', '/api/admin/users', { ...body, username: data.username, password: data.password });
        S.flash = T('userSaved');
        await route();
      } catch (err) {
        if (!err.silent) errorsEl.replaceChildren(errorBox(err));
      }
    };
    const fid = u ? u.id : 'new';
    return h('form', { class: 'card', onsubmit: save },
      h('h2', null, u ? `${u.name} (${u.username})` : T('newUser')),
      h('div', { class: 'grid-2' },
        u ? null : h('div', { class: 'field' }, h('label', { for: `un-${fid}` }, T('username')), inputFor('text', data.username, (v) => { data.username = v; }, { id: `un-${fid}`, autocomplete: 'off', dir: 'ltr' })),
        h('div', { class: 'field' }, h('label', { for: `nm-${fid}` }, T('name')), inputFor('text', data.name, (v) => { data.name = v; }, { id: `nm-${fid}` })),
        h('div', { class: 'field' }, h('label', { for: `rl-${fid}` }, T('role')),
          h('select', { id: `rl-${fid}`, onchange: (e) => { data.role = e.target.value; } }, ROLES.map((r) => h('option', { value: r.value, selected: data.role === r.value }, Lz(r.label))))),
        h('div', { class: 'field' }, h('label', { for: `og-${fid}` }, T('organism')),
          h('select', { id: `og-${fid}`, onchange: (e) => { data.organismId = e.target.value; } },
            h('option', { value: '' }, T('none')),
            S.content.organisms.map((o) => h('option', { value: o.id, selected: data.organismId === o.id }, Lz(o.name))))),
        h('div', { class: 'field' }, h('label', { for: `pw-${fid}` }, T('newPassword')), inputFor('password', '', (v) => { data.password = v; }, { id: `pw-${fid}`, autocomplete: 'new-password' })),
        h('div', { class: 'field' }, h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: data.active, onchange: (e) => { data.active = e.target.checked; } }), T('active')))),
      h('button', { class: 'btn', type: 'submit' }, T('save')));
  };
  return h('div', null,
    h('h1', null, T('users')),
    errorsEl,
    h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, T('username')), h('th', null, T('name')), h('th', null, T('role')), h('th', null, T('organism')), h('th', null, T('active')))),
      h('tbody', null, users.map((u) => h('tr', null,
        h('td', null, h('code', null, u.username)), h('td', null, u.name), h('td', null, Lz(ROLES.find((r) => r.value === u.role)?.label)),
        h('td', null, orgName(u.organismId)), h('td', null, u.active ? T('yes') : T('no'))))))),
    userForm(null),
    users.map((u) => h('details', { class: 'card' }, h('summary', null, `${T('edit')} : ${u.name}`), userForm(u))));
}

function viewAccount() {
  const errorsEl = h('div');
  const data = { current: '', next: '' };
  return h('div', null,
    h('h1', null, T('account')),
    h('p', null, `${S.user.name} · ${S.user.username} · ${Lz(ROLES.find((r) => r.value === S.user.role)?.label)}${S.user.organismId ? ` · ${orgName(S.user.organismId)}` : ''}`),
    h('form', {
      class: 'card',
      onsubmit: async (e) => {
        e.preventDefault();
        try {
          await api('POST', '/api/auth/password', data);
          e.target.reset();
          flash(T('passwordChanged'));
        } catch (err) { if (!err.silent) errorsEl.replaceChildren(errorBox(err)); }
      },
    },
    h('h2', null, T('changePassword')),
    errorsEl,
    h('div', { class: 'field' }, h('label', { for: 'cp' }, T('currentPassword')), inputFor('password', '', (v) => { data.current = v; }, { id: 'cp', autocomplete: 'current-password' })),
    h('div', { class: 'field' }, h('label', { for: 'np' }, T('newPassword')), inputFor('password', '', (v) => { data.next = v; }, { id: 'np', autocomplete: 'new-password' })),
    h('button', { class: 'btn', type: 'submit' }, T('save'))));
}

// ---------- démarrage ----------
(async () => {
  applyLang();
  try {
    const me = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (me.ok) {
      S.user = (await me.json()).user;
      await refresh();
    }
  } catch { /* hors ligne */ }
  route();
})();
