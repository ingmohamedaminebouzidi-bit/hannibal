// Réinitialise le contenu à partir des fichiers seed/*.json.
//   npm run seed -- --force               remplace tout (contenu, comptes, historique, statistiques)
//   npm run seed -- --force --keep-users  remplace le contenu, garde les comptes et les statistiques
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_DATA_DIR, loadSeedContent, newDatabase } from '../server/store.js';
import { validateContent } from '../public/js/schema.js';

const args = new Set(process.argv.slice(2));
const dataDir = process.env.DATA_DIR || DEFAULT_DATA_DIR;
const file = path.join(dataDir, 'db.json');

const content = loadSeedContent();
const problems = validateContent(content);
if (problems.length) {
  console.error('Les fichiers seed/ contiennent des erreurs :');
  problems.forEach((p) => console.error(` - ${p.collection} / ${p.id} / ${p.field} : ${p.message}`));
  process.exit(1);
}

if (fs.existsSync(file) && !args.has('--force')) {
  console.error(`${file} existe déjà. Ajoutez --force pour le remplacer (et --keep-users pour garder les comptes).`);
  process.exit(1);
}

const db = newDatabase(content);
if (fs.existsSync(file) && args.has('--keep-users')) {
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  db.users = old.users || [];
  db.stats = old.stats || db.stats;
  db.history = old.history || [];
  db.meta.version = (old.meta?.version || 0) + 1;
  db.history.push({ id: `seed-${Date.now()}`, at: new Date().toISOString(), kind: 'seed', action: 'reset', title: 'Contenu réinitialisé depuis seed/', authorName: 'npm run seed' });
}
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(file, JSON.stringify(db, null, 1));
console.log(`Contenu chargé depuis seed/ dans ${file}.`);
if (!db.users.length) console.log('Aucun compte : un administrateur sera créé au prochain « npm start ».');
