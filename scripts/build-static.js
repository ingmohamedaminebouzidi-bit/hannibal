// Construit une page HTML unique et autonome (dist/index.html) : démonstration
// de la partie publique, sans serveur ni administration, avec le contenu de seed/.
//   npm run build:demo
import fs from 'node:fs';
import path from 'node:path';
import { loadSeedContent } from '../server/store.js';
import { publicContent } from '../server/content.js';
import { validateContent } from '../public/js/schema.js';

const png = (f) => `data:image/png;base64,${fs.readFileSync(path.join('public', f)).toString('base64')}`;
const pub = (f) => fs.readFileSync(path.join('public', f), 'utf8');
const content = loadSeedContent();
if (validateContent(content).length) { console.error('seed/ invalide : lancez npm run check-data'); process.exit(1); }

// Transforme chaque module ES en fonction (mini-système de modules, sans outil externe).
const ORDER = ['schema', 'engine', 'ui', 'i18n', 'app'];
const modules = ORDER.map((name) => {
  let src = pub(`js/${name}.js`);
  const exported = [];
  src = src.replace(/import\s*\{([^}]+)\}\s*from\s*'\.\/(\w+)\.js';/g, (_, names, mod) => `const {${names}} = __m.${mod};`);
  src = src.replace(/^export (async function|function|const|let|class) (\w+)/gm, (_, kind, id) => { exported.push(id); return `${kind} ${id}`; });
  return `__m.${name} = (() => {\n${src}\nreturn { ${exported.join(', ')} };\n})();`;
}).join('\n');

const data = { version: 'démo', content: publicContent(content), logo: png('icons/logo-96.png'), watermark: `data:image/webp;base64,${fs.readFileSync('public/icons/watermark.webp').toString('base64')}` };
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const css = pub('css/app.css');
const iconPng = png('icons/icon-192.png');
const title = 'Hannibal – Orientation des porteurs de projet (Mahdia)';

const html = `<!DOCTYPE html>
<html lang="fr" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="claude:search" content="Hannibal, plateforme d’orientation des porteurs de projet du gouvernorat de Mahdia, en français et en arabe. On répond à un questionnaire court et anonyme et on obtient une feuille de route : programmes recommandés, organisme à contacter, documents à préparer et prochaine étape. On y parcourt aussi les 7 étapes de création d’un projet, un catalogue de formations, bourses et financements, et des fiches organismes. Démonstration avec données d’exemple à vérifier.">
<link rel="icon" href="${iconPng}">
<style>
${css}
.demo-banner{background:#a34a06;color:#fff;text-align:center;font-size:.85rem;padding:.35rem 1rem}
</style>
</head>
<body>
<main id="main" tabindex="-1"><div class="loading" role="status">Chargement… · جار التحميل…</div></main>
<script>window.OM_STATIC = ${json};</script>
<script>
{
const __m = {};
${modules}
}
</script>
</body>
</html>
`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(`dist/index.html : ${(html.length / 1024).toFixed(0)} Ko`);
