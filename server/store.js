// Stockage : un seul fichier JSON (data/db.json), écrit de façon atomique
// (fichier temporaire puis renommage). Suffisant pour un pilote ; voir le
// README pour passer à une base de données.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_KEYS } from '../public/js/schema.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_SEED_DIR = path.join(ROOT, 'seed');
export const DEFAULT_DATA_DIR = path.join(ROOT, 'data');

export function loadSeedContent(seedDir = DEFAULT_SEED_DIR) {
  const content = {};
  for (const key of CONTENT_KEYS) {
    const file = path.join(seedDir, `${key}.json`);
    try {
      content[key] = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new Error(`Lecture impossible de ${file} : ${err.message}`);
    }
  }
  return content;
}

export function emptyStats() {
  return { total: 0, answers: {}, programs: {}, months: {} };
}

export function newDatabase(content) {
  const now = new Date().toISOString();
  return {
    meta: { version: 1, createdAt: now, updatedAt: now },
    content,
    users: [],
    changes: [],
    history: [],
    stats: emptyStats(),
  };
}

export class Store {
  constructor(file, db) {
    this.file = file;
    this.db = db;
    this.timer = null;
  }

  static open({ dataDir = DEFAULT_DATA_DIR, seedDir = DEFAULT_SEED_DIR } = {}) {
    const file = path.join(dataDir, 'db.json');
    let db;
    let created = false;
    if (fs.existsSync(file)) {
      db = JSON.parse(fs.readFileSync(file, 'utf8'));
    } else {
      fs.mkdirSync(dataDir, { recursive: true });
      db = newDatabase(loadSeedContent(seedDir));
      created = true;
    }
    const store = new Store(file, db);
    if (created) store.save();
    return { store, created };
  }

  save() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    this.db.meta.updatedAt = new Date().toISOString();
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 1));
    fs.renameSync(tmp, this.file);
  }

  // Écriture différée (statistiques) pour ne pas écrire à chaque requête.
  saveSoon(delay = 5000) {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.save(); }, delay);
    this.timer.unref?.();
  }

  flush() {
    if (this.timer) this.save();
  }
}
