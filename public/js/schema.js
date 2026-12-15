// Schéma du contenu, partagé par l'espace d'administration (génération des
// formulaires) et par le serveur (validation avant publication).
// Ajouter un champ ici suffit pour qu'il apparaisse dans les formulaires et
// soit validé à l'enregistrement.

export const LANGS = ['fr', 'ar'];

export const OPERATORS = {
  any: { fr: 'est l’un de', ar: 'هو أحد' },
  none: { fr: 'n’est aucun de', ar: 'ليس أيا من' },
  all: { fr: 'comprend tous', ar: 'يشمل كل' },
};

export const VERIFICATION_STATUS = [
  { value: 'a_verifier', label: { fr: 'À vérifier', ar: 'للتثبت' } },
  { value: 'verifie', label: { fr: 'Vérifiée', ar: 'تم التثبت' } },
];

export const QUESTION_TYPES = [
  { value: 'single', label: { fr: 'Choix unique', ar: 'اختيار واحد' } },
  { value: 'multiple', label: { fr: 'Choix multiples', ar: 'اختيارات متعددة' } },
  { value: 'select', label: { fr: 'Liste déroulante', ar: 'قائمة منسدلة' } },
];

export const STEP_ICONS = ['idea', 'plan', 'money', 'stamp', 'gift', 'scale', 'rocket'].map((v) => ({
  value: v,
  label: { fr: v, ar: v },
}));

export const ROLES = [
  { value: 'admin', label: { fr: 'Administrateur général', ar: 'مشرف عام' } },
  { value: 'editor', label: { fr: 'Éditeur d’un organisme', ar: 'محرر هيكل' } },
];

const L = (fr, ar) => ({ fr, ar });

const verificationFields = [
  { key: 'verification.source', type: 'text', required: true, label: L('Source', 'المصدر'),
    help: L('Document, page web ou personne qui a fourni l’information.', 'الوثيقة أو الموقع أو الشخص الذي قدم المعلومة.') },
  { key: 'verification.date', type: 'date', label: L('Date de dernière vérification', 'تاريخ آخر تثبت') },
  { key: 'verification.status', type: 'select', required: true, options: VERIFICATION_STATUS, label: L('État', 'الحالة') },
  { key: 'verification.reviewEveryDays', type: 'number', min: 7, max: 1095, label: L('À revoir tous les (jours)', 'المراجعة كل (أيام)') },
];

// Description des collections éditables.
//  - adminOnly : seul l'administrateur général peut proposer des changements.
//  - editorScope : champ qui rattache une fiche à un organisme (droits des éditeurs).
//  - fixed : on ne peut ni créer ni supprimer (les 7 étapes).
//  - singleton : un seul objet (paramètres).
export const COLLECTIONS = {
  programs: {
    label: L('Programmes', 'البرامج'),
    titleField: 'name',
    editorScope: 'organismId',
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Identifiant', 'المعرف') },
      { key: 'name', type: 'i18n', required: true, label: L('Nom', 'الاسم') },
      { key: 'organismId', type: 'ref', collection: 'organisms', required: true, label: L('Organisme', 'الهيكل') },
      { key: 'steps', type: 'refs', collection: 'steps', required: true, label: L('Étapes du parcours', 'مراحل المسار') },
      { key: 'summary', type: 'i18n', multiline: true, required: true, label: L('Résumé', 'ملخص') },
      { key: 'audienceText', type: 'i18n', multiline: true, label: L('Public visé', 'الفئة المستهدفة') },
      { key: 'audiences', type: 'choices', source: 'settings:audiences', label: L('Publics (filtres)', 'الفئات (للتصفية)') },
      { key: 'sectors', type: 'choices', source: 'question:sector', label: L('Secteurs (vide = tous)', 'القطاعات (فارغ = الكل)') },
      { key: 'conditions', type: 'i18nList', label: L('Conditions', 'الشروط') },
      { key: 'duration', type: 'i18n', label: L('Durée', 'المدة') },
      { key: 'amount', type: 'i18n', label: L('Montant de la bourse ou de l’aide', 'مبلغ المنحة أو الدعم') },
      { key: 'documents', type: 'i18nList', label: L('Documents à préparer', 'الوثائق المطلوبة') },
      { key: 'howTo', type: 'i18n', multiline: true, label: L('Comment faire', 'كيف أتقدم') },
      { key: 'eligibility', type: 'conditions', label: L('Vérification indicative d’éligibilité', 'التثبت الأولي من الأهلية'),
        help: L('Conditions testées sur les réponses au questionnaire. Toutes doivent être vraies.', 'شروط تختبر على إجابات الاستبيان. يجب أن تتحقق كلها.') },
      ...verificationFields,
      { key: 'active', type: 'bool', label: L('Publiée', 'منشورة') },
    ],
  },
  organisms: {
    label: L('Organismes', 'الهياكل'),
    titleField: 'name',
    editorScope: 'id',
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Identifiant', 'المعرف') },
      { key: 'acronym', type: 'text', label: L('Sigle', 'الاختصار') },
      { key: 'name', type: 'i18n', required: true, label: L('Nom', 'الاسم') },
      { key: 'description', type: 'i18n', multiline: true, label: L('Description', 'الوصف') },
      { key: 'services', type: 'i18nList', label: L('Services', 'الخدمات') },
      { key: 'steps', type: 'refs', collection: 'steps', label: L('Étapes du parcours', 'مراحل المسار') },
      { key: 'contact.address', type: 'i18n', label: L('Adresse', 'العنوان') },
      { key: 'contact.phone', type: 'text', label: L('Téléphone', 'الهاتف') },
      { key: 'contact.email', type: 'email', label: L('Courriel', 'البريد الإلكتروني') },
      { key: 'contact.website', type: 'url', label: L('Site web', 'الموقع') },
      { key: 'contact.mapUrl', type: 'url', label: L('Lien vers la carte (facultatif)', 'رابط الخريطة (اختياري)'),
        help: L('Sans lien, la carte est recherchée à partir du nom et de l’adresse.', 'دون رابط، يتم البحث في الخريطة انطلاقا من الاسم والعنوان.') },
      { key: 'contact.hours', type: 'i18n', label: L('Horaires', 'التوقيت') },
      ...verificationFields,
      { key: 'active', type: 'bool', label: L('Publiée', 'منشورة') },
    ],
  },
  steps: {
    label: L('Étapes', 'المراحل'),
    titleField: 'title',
    adminOnly: true,
    fixed: true,
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Numéro', 'الرقم') },
      { key: 'title', type: 'i18n', required: true, label: L('Titre', 'العنوان') },
      { key: 'summary', type: 'i18n', multiline: true, required: true, label: L('Résumé', 'ملخص') },
      { key: 'todo', type: 'i18nList', label: L('Ce qu’il faut faire', 'ما يجب فعله') },
      { key: 'organismIds', type: 'refs', collection: 'organisms', label: L('Qui aide', 'من يساعد') },
      { key: 'nextAction', type: 'i18n', multiline: true, label: L('Prochaine étape conseillée', 'الخطوة الموالية المقترحة') },
      { key: 'icon', type: 'select', options: STEP_ICONS, label: L('Icône', 'الأيقونة') },
    ],
  },
  rules: {
    label: L('Règles d’orientation', 'قواعد التوجيه'),
    titleField: 'name',
    adminOnly: true,
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Identifiant', 'المعرف') },
      { key: 'name', type: 'i18n', required: true, label: L('Nom de la règle', 'اسم القاعدة') },
      { key: 'active', type: 'bool', label: L('Active', 'مفعلة') },
      { key: 'priority', type: 'number', min: 0, max: 1000, required: true, label: L('Priorité (plus haut = d’abord)', 'الأولوية (الأعلى أولا)') },
      { key: 'conditions', type: 'conditions', label: L('Si toutes ces conditions sont vraies', 'إذا تحققت كل هذه الشروط'),
        help: L('Sans condition, la règle s’applique toujours.', 'بدون شروط، تنطبق القاعدة دائما.') },
      { key: 'programs', type: 'refs', collection: 'programs', ordered: true, required: true, label: L('Alors recommander (dans l’ordre)', 'إذن نقترح (بالترتيب)') },
      { key: 'organismId', type: 'ref', collection: 'organisms', label: L('Organisme à contacter', 'الهيكل الذي يجب الاتصال به') },
      { key: 'explanation', type: 'i18n', multiline: true, label: L('Pourquoi (affiché à l’usager)', 'لماذا (يظهر للمستعمل)') },
      { key: 'nextStep', type: 'i18n', multiline: true, label: L('Prochaine étape', 'الخطوة الموالية') },
    ],
  },
  questions: {
    label: L('Questionnaire', 'الاستبيان'),
    titleField: 'label',
    adminOnly: true,
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Identifiant', 'المعرف') },
      { key: 'order', type: 'number', min: 0, max: 1000, required: true, label: L('Ordre', 'الترتيب') },
      { key: 'label', type: 'i18n', required: true, label: L('Question', 'السؤال') },
      { key: 'help', type: 'i18n', label: L('Aide', 'توضيح') },
      { key: 'type', type: 'select', options: QUESTION_TYPES, required: true, label: L('Type', 'النوع') },
      { key: 'options', type: 'options', required: true, label: L('Réponses possibles', 'الإجابات الممكنة') },
      { key: 'showIf', type: 'conditions', label: L('Afficher seulement si', 'إظهار فقط إذا') },
      { key: 'active', type: 'bool', label: L('Active', 'مفعلة') },
    ],
  },
  references: {
    label: L('Pages de référence', 'صفحات مرجعية'),
    titleField: 'title',
    adminOnly: true,
    fields: [
      { key: 'id', type: 'id', required: true, label: L('Identifiant', 'المعرف') },
      { key: 'title', type: 'i18n', required: true, label: L('Titre', 'العنوان') },
      { key: 'body', type: 'i18n', multiline: true, required: true, label: L('Contenu', 'المحتوى'),
        help: L('Texte simple. Une ligne qui commence par « - » devient une puce.', 'نص بسيط. السطر الذي يبدأ بـ «-» يصبح نقطة.') },
      ...verificationFields,
    ],
  },
  settings: {
    label: L('Paramètres', 'الإعدادات'),
    adminOnly: true,
    singleton: true,
    fields: [
      { key: 'minPrograms', type: 'number', min: 1, max: 5, required: true, label: L('Nombre minimum de programmes recommandés', 'أدنى عدد من البرامج المقترحة') },
      { key: 'maxPrograms', type: 'number', min: 1, max: 5, required: true, label: L('Nombre maximum de programmes recommandés', 'أقصى عدد من البرامج المقترحة') },
      { key: 'fallbackPrograms', type: 'refs', collection: 'programs', ordered: true, label: L('Programmes par défaut (si les règles en trouvent trop peu)', 'برامج افتراضية') },
      { key: 'fallbackOrganismId', type: 'ref', collection: 'organisms', required: true, label: L('Organisme par défaut', 'الهيكل الافتراضي') },
      { key: 'audiences', type: 'options', required: true, label: L('Publics (pour les filtres du catalogue)', 'الفئات (لتصفية الدليل)') },
      { key: 'disclaimer', type: 'i18n', multiline: true, required: true, label: L('Avertissement affiché', 'تنبيه') },
      { key: 'defaultReviewDays', type: 'number', min: 7, max: 1095, required: true, label: L('Revue des fiches par défaut (jours)', 'مراجعة البطاقات (أيام)') },
      { key: 'showStateLogo', type: 'bool', label: L('Afficher le logo de l’État dans l’en-tête (fichier public/icons/logo-etat.png, à fournir par l’autorité compétente)', 'عرض شعار الدولة في أعلى الصفحة') },
    ],
  },
};

export const CONTENT_KEYS = Object.keys(COLLECTIONS);

// ---------- utilitaires ----------

export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k) => {
    if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
    o = o[k];
  });
  o[keys[keys.length - 1]] = value;
  return obj;
}

export function localize(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] || value.fr || value.ar || '';
}

// Valeurs possibles d'un champ « choices » (ex. options de la question « sector »).
export function choiceOptions(source, content) {
  const [kind, id] = source.split(':');
  if (kind === 'question') {
    const q = (content.questions || []).find((x) => x.id === id);
    return q ? q.options : [];
  }
  if (kind === 'settings') return (content.settings && content.settings[id]) || [];
  return [];
}

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TEXT = 5000;

function isI18n(v) {
  return v && typeof v === 'object' && !Array.isArray(v) &&
    Object.keys(v).every((k) => LANGS.includes(k) && typeof v[k] === 'string' && v[k].length <= MAX_TEXT);
}
function i18nFilled(v) {
  return isI18n(v) && LANGS.some((l) => (v[l] || '').trim() !== '');
}

function idsOf(content, collection) {
  return new Set((content[collection] || []).map((x) => x.id));
}

export function validateConditions(conds, content, errs, key) {
  if (conds == null) return;
  if (!Array.isArray(conds)) { errs.push({ field: key, message: 'liste attendue' }); return; }
  conds.forEach((c, i) => {
    const q = (content.questions || []).find((x) => x.id === c?.question);
    if (!q) { errs.push({ field: key, message: `condition ${i + 1} : question inconnue « ${c?.question} »` }); return; }
    if (!OPERATORS[c.operator]) errs.push({ field: key, message: `condition ${i + 1} : opérateur inconnu` });
    if (!Array.isArray(c.values) || c.values.length === 0) {
      errs.push({ field: key, message: `condition ${i + 1} : choisir au moins une valeur` });
      return;
    }
    const allowed = new Set(q.options.map((o) => o.value));
    c.values.forEach((v) => {
      if (!allowed.has(v)) errs.push({ field: key, message: `condition ${i + 1} : réponse « ${v} » absente de la question « ${q.id} »` });
    });
  });
}

// Valide une fiche. `content` est le contenu complet (pour vérifier les références).
export function validateEntity(collection, entity, content) {
  const def = COLLECTIONS[collection];
  const errs = [];
  if (!def) return [{ field: '', message: 'collection inconnue' }];
  if (!entity || typeof entity !== 'object' || Array.isArray(entity)) return [{ field: '', message: 'objet attendu' }];

  for (const f of def.fields) {
    const v = getPath(entity, f.key);
    const empty = v == null || v === '' || (Array.isArray(v) && v.length === 0) ||
      (f.type === 'i18n' && !i18nFilled(v));
    if (empty) {
      if (f.required) errs.push({ field: f.key, message: 'obligatoire' });
      continue;
    }
    switch (f.type) {
      case 'id':
        if (typeof v !== 'string' || !ID_RE.test(v)) errs.push({ field: f.key, message: 'minuscules, chiffres, « _ » ou « - » uniquement' });
        break;
      case 'text':
        if (typeof v !== 'string' || v.length > MAX_TEXT) errs.push({ field: f.key, message: 'texte invalide' });
        break;
      case 'email':
        if (typeof v !== 'string' || !EMAIL_RE.test(v)) errs.push({ field: f.key, message: 'adresse invalide' });
        break;
      case 'url':
        if (typeof v !== 'string' || !/^https?:\/\/\S+$/.test(v)) errs.push({ field: f.key, message: 'doit commencer par http:// ou https://' });
        break;
      case 'date':
        if (typeof v !== 'string' || !DATE_RE.test(v) || Number.isNaN(Date.parse(v))) errs.push({ field: f.key, message: 'date AAAA-MM-JJ attendue' });
        break;
      case 'number':
        if (typeof v !== 'number' || !Number.isFinite(v)) errs.push({ field: f.key, message: 'nombre attendu' });
        else if ((f.min != null && v < f.min) || (f.max != null && v > f.max)) errs.push({ field: f.key, message: `entre ${f.min} et ${f.max}` });
        break;
      case 'bool':
        if (typeof v !== 'boolean') errs.push({ field: f.key, message: 'oui/non attendu' });
        break;
      case 'i18n':
        if (!isI18n(v)) errs.push({ field: f.key, message: 'texte fr/ar attendu' });
        break;
      case 'i18nList':
        if (!Array.isArray(v) || !v.every(isI18n)) errs.push({ field: f.key, message: 'liste de textes fr/ar attendue' });
        break;
      case 'select':
        if (!f.options.some((o) => o.value === v)) errs.push({ field: f.key, message: 'valeur non autorisée' });
        break;
      case 'ref':
        if (!idsOf(content, f.collection).has(v)) errs.push({ field: f.key, message: `référence inconnue « ${v} »` });
        break;
      case 'refs': {
        if (!Array.isArray(v)) { errs.push({ field: f.key, message: 'liste attendue' }); break; }
        const ids = idsOf(content, f.collection);
        v.forEach((x) => { if (!ids.has(x)) errs.push({ field: f.key, message: `référence inconnue « ${x} »` }); });
        if (new Set(v).size !== v.length) errs.push({ field: f.key, message: 'doublon' });
        break;
      }
      case 'choices': {
        if (!Array.isArray(v)) { errs.push({ field: f.key, message: 'liste attendue' }); break; }
        const allowed = new Set(choiceOptions(f.source, content).map((o) => o.value));
        v.forEach((x) => { if (!allowed.has(x)) errs.push({ field: f.key, message: `valeur inconnue « ${x} »` }); });
        break;
      }
      case 'options': {
        if (!Array.isArray(v)) { errs.push({ field: f.key, message: 'liste attendue' }); break; }
        const seen = new Set();
        v.forEach((o, i) => {
          if (!o || typeof o.value !== 'string' || !ID_RE.test(o.value)) errs.push({ field: f.key, message: `réponse ${i + 1} : code invalide` });
          else if (seen.has(o.value)) errs.push({ field: f.key, message: `réponse ${i + 1} : code en double` });
          else seen.add(o.value);
          if (!i18nFilled(o?.label)) errs.push({ field: f.key, message: `réponse ${i + 1} : libellé obligatoire` });
        });
        break;
      }
      case 'conditions':
        validateConditions(v, content, errs, f.key);
        break;
      default:
        break;
    }
  }
  return errs;
}

// Valide tout le contenu (utilisé avant chaque publication et par `npm run check-data`).
export function validateContent(content) {
  const problems = [];
  for (const [name, def] of Object.entries(COLLECTIONS)) {
    if (def.singleton) {
      validateEntity(name, content[name], content).forEach((e) => problems.push({ collection: name, id: name, ...e }));
      continue;
    }
    const list = content[name];
    if (!Array.isArray(list)) { problems.push({ collection: name, id: '', field: '', message: 'liste manquante' }); continue; }
    const seen = new Set();
    list.forEach((item) => {
      if (seen.has(item.id)) problems.push({ collection: name, id: item.id, field: 'id', message: 'identifiant en double' });
      seen.add(item.id);
      validateEntity(name, item, content).forEach((e) => problems.push({ collection: name, id: item.id, ...e }));
    });
  }
  const s = content.settings || {};
  if (s.minPrograms > s.maxPrograms) problems.push({ collection: 'settings', id: 'settings', field: 'minPrograms', message: 'le minimum dépasse le maximum' });
  const stepIds = (content.steps || []).map((x) => x.id).join(',');
  if (stepIds !== '1,2,3,4,5,6,7') problems.push({ collection: 'steps', id: '', field: 'id', message: 'les 7 étapes « 1 » à « 7 » sont attendues, dans l’ordre' });
  return problems;
}
