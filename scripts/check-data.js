// Vérifie les fichiers seed/*.json (ou data/db.json avec --db) sans lancer le serveur.
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DATA_DIR, loadSeedContent } from '../server/store.js';
import { validateContent } from '../public/js/schema.js';

const useDb = process.argv.includes('--db');
const content = useDb
  ? JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR || DEFAULT_DATA_DIR, 'db.json'), 'utf8')).content
  : loadSeedContent();
const problems = validateContent(content);
if (!problems.length) {
  const n = (k) => content[k].length;
  console.log(`OK : ${n('questions')} questions, ${n('steps')} étapes, ${n('organisms')} organismes, ${n('programs')} programmes, ${n('rules')} règles, ${n('references')} pages de référence.`);
  process.exit(0);
}
console.error(`${problems.length} problème(s) :`);
problems.forEach((p) => console.error(` - ${p.collection} / ${p.id || '-'} / ${p.field} : ${p.message}`));
process.exit(1);
