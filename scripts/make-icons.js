// Regénère les icônes PNG à partir du logo public/icons/logo-source.jpg
// (cuirasse punique de Ksour Essaf, fond noir).
// Facultatif : nécessite Playwright ; les PNG sont déjà fournis.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = path.resolve('public/icons');
const src = `data:image/jpeg;base64,${fs.readFileSync(path.join(dir, 'logo-source.jpg')).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(size, file, padding) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:#000;width:${size}px;height:${size}px;display:grid;place-items:center">
    <img src="${src}" style="max-width:${size - padding * 2}px;max-height:${size - padding * 2}px"></body></html>`);
  await page.waitForFunction(() => document.images[0].complete);
  await page.screenshot({ path: path.join(dir, file) });
}
await shot(96, 'logo-96.png', 4);
await shot(192, 'icon-192.png', 8);
await shot(512, 'icon-512.png', 20);
await shot(512, 'icon-maskable-512.png', 90);
await browser.close();
console.log('Icônes générées dans public/icons/');
