/* Production server: serves the Vite build (dist/) and the multiplayer game socket
 * from a single port. Use `npm run build` first, then `npm start`. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachGame } from './server/game.js';
import { getDeckSummary, getDeckVersion } from './server/deck-store.js';
import { getLanInfo } from './server/net.js';
import { checkForUpdate, performUpdate } from './update.mjs';

function isLocalReq(req) {
  if (process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.FLY_APP_NAME) return false;
  if (req.headers['x-forwarded-for']) return false;
  const ip = req.socket?.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

let updateInFlight = false;

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const PORT = process.env.PORT || 3000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.map': 'application/json',
  '.mp3': 'audio/mpeg', '.mpeg': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav'
};

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('No build found. Run "npm run build" first (or use "npm run dev" for local development).');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : '{"ok":true}');
    return;
  }
  if (urlPath === '/api/host-info' && req.method === 'GET') {
    const boundPort = server.address()?.port || Number(PORT) || 3000;
    const body = JSON.stringify(getLanInfo(boundPort));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
    return;
  }
  if (urlPath === '/api/decks' && req.method === 'GET') {
    const body = JSON.stringify({ decks: getDeckSummary(), version: getDeckVersion(), serverNow: Date.now() });
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
    return;
  }
  if (urlPath === '/api/update-check' && req.method === 'GET') {
    checkForUpdate({ timeoutMs: 4500 }).then(info => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ...info, canSelfUpdate: isLocalReq(req) }));
    });
    return;
  }
  if (urlPath === '/api/update' && req.method === 'POST') {
    if (!isLocalReq(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'In-place updates can only be triggered from the host computer.' }));
      return;
    }
    if (updateInFlight) {
      res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'An update is already running.' }));
      return;
    }
    updateInFlight = true;
    performUpdate().then(result => {
      updateInFlight = false;
      res.writeHead(result.ok ? 200 : 500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(result));
    }).catch(err => {
      updateInFlight = false;
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  let rel = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST)) { res.writeHead(403); res.end('Forbidden'); return; }

  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(file).toLowerCase();
    const contentType = TYPES[ext] || 'application/octet-stream';
    const hashed = rel.startsWith('/assets/');
    const isAudio = ext === '.mp3' || ext === '.mpeg' || ext === '.ogg' || ext === '.wav';
    const cacheControl = hashed ? 'public, max-age=31536000, immutable' : (isAudio ? 'public, max-age=86400' : 'no-cache');

    const range = req.headers.range;
    if (range && isAudio) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : 0;
        const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
        if (start <= end && start < stat.size) {
          res.writeHead(206, {
            'Content-Type': contentType,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Cache-Control': cacheControl
          });
          fs.createReadStream(file, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl
    });
    fs.createReadStream(file).pipe(res);
  });
});

attachGame(server);
server.listen(PORT, '0.0.0.0', () => console.log(`Grammar: Battleships running on http://localhost:${PORT}`));
