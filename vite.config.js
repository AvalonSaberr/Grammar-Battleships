import { defineConfig } from 'vite';
import { attachGame } from './server/game.js';
import { getDeckSummary, getDeckVersion } from './server/deck-store.js';
import { getLanInfo } from './server/net.js';
import { checkForUpdate, performUpdate } from './update.mjs';

function isLocalReq(req) {
  const ip = req.socket?.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

let updateInFlight = false;

/** Runs the multiplayer WebSocket game server inside Vite's own server,
 *  so `npm run dev` / `npm run preview` give you one URL for page + game. */
function decksApiMiddleware(req, res, next) {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath === '/api/host-info' && req.method === 'GET') {
    const reqPort = Number(req.socket?.localPort) || port;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(getLanInfo(reqPort)));
    return;
  }
  if (urlPath === '/api/decks' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ decks: getDeckSummary(), version: getDeckVersion(), serverNow: Date.now() }));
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
  next();
}

function gameServer() {
  return {
    name: 'grammar-battleships-game-server',
    configureServer(server) {
      server.middlewares.use(decksApiMiddleware);
      attachGame(server.httpServer);
    },
    configurePreviewServer(server) {
      server.middlewares.use(decksApiMiddleware);
      attachGame(server.httpServer);
    }
  };
}

const port = Number(process.env.PORT) || 3000;

export default defineConfig({
  plugins: [gameServer()],
  server: { host: true, port, open: process.env.NO_OPEN ? false : true },   // host: true => reachable from other devices on your network
  preview: { host: true, port, allowedHosts: true }
});
