// Fichiers statiques avec ETag et compression gzip (réseau faible).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.txt']);

export function createStatic(publicDir) {
  const root = path.resolve(publicDir);
  const cache = new Map();

  function load(file) {
    const st = fs.statSync(file);
    const hit = cache.get(file);
    if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit;
    const raw = fs.readFileSync(file);
    const ext = path.extname(file);
    const entry = {
      mtime: st.mtimeMs,
      size: st.size,
      raw,
      gz: COMPRESSIBLE.has(ext) && raw.length > 512 ? zlib.gzipSync(raw, { level: 9 }) : null,
      etag: `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`,
      type: TYPES[ext] || 'application/octet-stream',
      ext,
    };
    cache.set(file, entry);
    return entry;
  }

  return function serve(req, res, urlPath) {
    let rel = decodeURIComponent(urlPath);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(root, `.${rel}`);
    if (!file.startsWith(root + path.sep)) return false;
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
    const e = load(file);
    const headers = {
      'Content-Type': e.type,
      ETag: e.etag,
      'Cache-Control': (e.ext === '.png' || e.ext === '.webp') ? 'public, max-age=604800' : 'no-cache',
      Vary: 'Accept-Encoding',
    };
    if (req.headers['if-none-match'] === e.etag) {
      res.writeHead(304, headers);
      res.end();
      return true;
    }
    let body = e.raw;
    if (e.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      body = e.gz;
      headers['Content-Encoding'] = 'gzip';
    }
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  };
}
