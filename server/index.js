// Point d'entrée : `npm start` (PORT=3000 par défaut).
import http from 'node:http';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

const app = createApp({
  dataDir: process.env.DATA_DIR || undefined,
  secureCookies: process.env.SECURE_COOKIES === '1',
});

const admin = app.bootstrapAdmin();
if (admin) {
  console.log('\n  Compte administrateur créé');
  console.log(`  identifiant : ${admin.username}`);
  console.log(`  mot de passe : ${admin.password}${admin.generated ? '  (généré : notez-le et changez-le après connexion)' : ''}\n`);
}

const server = http.createServer((req, res) => { app.handle(req, res); });
server.listen(port, host, () => {
  console.log(`Plateforme d'orientation : http://localhost:${port}`);
  console.log(`Administration          : http://localhost:${port}/admin/`);
});

function shutdown() {
  app.store.flush();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
