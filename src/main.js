import './style.css';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import { FLEET, shipDims, shipCells, shipSvg, jetFlyoverSvg } from './ships.js';
import { sfx, isMuted, toggleMute } from './sfx.js';
import { setTrack, isMusicMuted, toggleMusicMute, unlockMusic, subscribeMusic } from './music.js';
import { initDeckMaker } from './deck-maker.js';

(() => {
const SIZE = 10;
const LETTERS = 'ABCDEFGHIJ';
const STREAK_ICONS = { 2: '🔎', 3: '📡', 4: '⚓', 5: '🚀', 6: '✈️' };
const REWARD_LABEL = {
  scout: '🔎 Scout Card',
  radar: '📡 Radar Card',
  torpedo: '⚓ Torpedo Card (4-Line)',
  missile: '🚀 Missile Card (3×3)',
  airstrike: '✈️ Airstrike Card (Full Line)'
};
const POWERUP_CARDS = [
  { id: 'shot',      cls: 'c-shot',      icon: '💣', name: 'Cannon',    desc: '1×1 Direct Shot',     unlock: 'Always Ready', free: false },
  { id: 'scout',     cls: 'c-scout',     icon: '🔎', name: 'Scout',     desc: '5-Cell + (Yes/No)',   unlock: '2× Streak',    free: true  },
  { id: 'radar',     cls: 'c-radar',     icon: '📡', name: 'Radar',     desc: '3×3 Exact Count',     unlock: '3× Streak',    free: true  },
  { id: 'torpedo',   cls: 'c-torpedo',   icon: '⚓', name: 'Torpedo',   desc: '4-Square Line',       unlock: '4× Streak',    free: false },
  { id: 'missile',   cls: 'c-missile',   icon: '🚀', name: 'Missile',   desc: '3×3 Area Blast',      unlock: '5× Streak',    free: false },
  { id: 'airstrike', cls: 'c-airstrike', icon: '✈️', name: 'Airstrike', desc: 'Full 10-Cell Line',   unlock: '6× Streak',    free: false }
];
const HINTS = {
  shot: 'Cannon Card equipped: tap any square on the Enemy Waters map to fire!',
  scout: '🔎 Scout Card (FREE): checks a small 5-square + cross (Yes/No only — gold marker).',
  radar: '📡 Radar Card (FREE): scans a 3×3 zone for the exact ship count (cyan marker).',
  torpedo: '⚓ Torpedo Card: blasts a 4-square line! Tap Rotate (or press R) to switch Horizontal / Vertical.',
  missile: '🚀 Missile Card: blasts a 3×3 zone (9 squares)! Uses your shot.',
  airstrike: '✈️ Airstrike Card: fighter jet sweeps a FULL 10-square row or column! Tap Rotate (or press R) to switch.'
};

const SHIP_CATALOG = [
  { kind: 'carrier',    name: 'Carrier',     w: 2, h: 5, max: 2, def: 1 },
  { kind: 'battleship', name: 'Battleship',  w: 1, h: 5, max: 3, def: 1 },
  { kind: 'cruiser',    name: 'Cruiser',     w: 1, h: 4, max: 3, def: 1 },
  { kind: 'destroyer',  name: 'Destroyer',   w: 1, h: 3, max: 4, def: 1 },
  { kind: 'patrol',     name: 'Patrol Boat', w: 1, h: 2, max: 5, def: 2 }
];
const MAX_SHIP_CELLS = 54;
const SETTINGS_PRESETS = {
  standard: { carrier: 1, battleship: 1, cruiser: 1, destroyer: 1, patrol: 2 },
  blitz:    { carrier: 0, battleship: 0, cruiser: 1, destroyer: 1, patrol: 2 },
  mega:     { carrier: 2, battleship: 2, cruiser: 2, destroyer: 2, patrol: 2 }
};

const $ = id => document.getElementById(id);
const SCREENS = ['home', 'decks', 'lobby', 'setup', 'coin', 'turn', 'over'];
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
const inBounds = (r, c) => r >= 0 && c >= 0 && r < SIZE && c < SIZE;
const area3x3 = (r, c) => {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inBounds(r + dr, c + dc)) out.push([r + dr, c + dc]);
  return out;
};
const cross5 = (r, c) => [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => inBounds(a, b));
function torpedoLine(r, c, horiz) {
  const out = [];
  const startC = Math.max(0, Math.min(SIZE - 4, c - 1));
  const startR = Math.max(0, Math.min(SIZE - 4, r - 1));
  for (let i = 0; i < 4; i++) out.push(horiz ? [r, startC + i] : [startR + i, c]);
  return out;
}
const fullRow = r => Array.from({ length: SIZE }, (_, c) => [r, c]);
const fullCol = c => Array.from({ length: SIZE }, (_, r) => [r, c]);
const isRotatableWeapon = w => w === 'torpedo' || w === 'airstrike';
const rnd = n => Math.floor(Math.random() * n);

/* ---------- Zoom Settings (~80% Auto Screen Coverage) ---------- */
let zoomMode = localStorage.getItem('gb-zoom') || 'auto';

function computeAutoZoom() {
  const w = window.innerWidth, h = window.innerHeight;
  if (w <= 430) return 0.84;
  if (w <= 720) return 0.89;
  if (w <= 960) return 0.93;
  const scaleW = w / 1520;
  const scaleH = h / 920;
  return Math.max(0.8, Math.min(1.12, Math.min(scaleW, scaleH)));
}

function applyZoom(mode) {
  zoomMode = mode;
  localStorage.setItem('gb-zoom', mode);
  const val = mode === 'auto' ? computeAutoZoom() : Math.max(0.7, Math.min(1.35, Number(mode) || 1));
  document.documentElement.style.setProperty('--ui-zoom', val.toFixed(3));
  const pct = `${Math.round(val * 100)}%`;
  $('btn-zoom-auto').textContent = mode === 'auto' ? 'Auto' : pct;
  $('menu-zoom-val').textContent = mode === 'auto' ? `Auto (~80% · ${pct})` : pct;
  document.querySelectorAll('.z-chip').forEach(b => b.classList.toggle('active', b.dataset.zoom === String(mode)));
}

$('btn-zoom-auto').onclick = () => { sfx.tap(); applyZoom('auto'); toast('Zoom reset to Auto'); };
$('btn-zoom-out').onclick = () => {
  const curVal = zoomMode === 'auto' ? computeAutoZoom() : Number(zoomMode);
  sfx.tap(); applyZoom(String(Math.max(0.7, Math.round((curVal - 0.1) * 100) / 100)));
};
$('btn-zoom-in').onclick = () => {
  const curVal = zoomMode === 'auto' ? computeAutoZoom() : Number(zoomMode);
  sfx.tap(); applyZoom(String(Math.min(1.35, Math.round((curVal + 0.1) * 100) / 100)));
};
document.querySelectorAll('.z-chip').forEach(b => { b.onclick = () => { sfx.tap(); applyZoom(b.dataset.zoom); }; });
window.addEventListener('resize', () => { if (zoomMode === 'auto') applyZoom('auto'); });
applyZoom(zoomMode);

/* ---------- Title / Loading Splash Screen ---------- */
let splashDismissed = false;
let splashHideTimer = null;

function syncSplashReturnBtn() {
  const btn = $('btn-open-splash');
  if (btn) btn.classList.toggle('hidden', !splashDismissed || L.screen !== 'home');
}

function initSplash() {
  setTrack('menu');
  $('splash-ship-1').innerHTML = shipSvg('carrier', true);
  $('splash-ship-2').innerHTML = shipSvg('battleship', true);
  const steps = [
    [25, 'Preparing ocean charts…'],
    [58, 'Launching naval fleet…'],
    [86, 'Shuffling Parts of Speech decks…'],
    [100, 'All stations ready!']
  ];
  let idx = 0;
  const tick = () => {
    if (idx < steps.length) {
      const [pct, msg] = steps[idx++];
      $('load-fill').style.width = pct + '%';
      $('load-status').textContent = msg;
      setTimeout(tick, 300);
    } else if (!splashDismissed) {
      $('splash-loader').classList.add('hidden');
      $('btn-splash-play').classList.remove('hidden');
    }
  };
  setTimeout(tick, 120);
}

function dismissSplash() {
  if (splashDismissed) return;
  splashDismissed = true;
  clearTimeout(splashHideTimer);
  unlockMusic();
  if (L.screen !== 'turn') setTrack('menu');
  sfx.correct();
  const sp = $('screen-splash');
  sp.classList.add('fade-out');
  $('game-shell').classList.remove('hidden');
  $('zoom-widget').classList.remove('hidden');
  syncSplashReturnBtn();
  splashHideTimer = setTimeout(() => sp.classList.add('hidden'), 460);
}

function showSplash() {
  clearTimeout(splashHideTimer);
  splashDismissed = false;
  sfx.tap();
  setTrack('menu');
  const sp = $('screen-splash');
  $('splash-loader').classList.add('hidden');
  $('btn-splash-play').classList.remove('hidden');
  sp.classList.remove('hidden', 'fade-out');
  $('game-shell').classList.add('hidden');
  $('zoom-widget').classList.add('hidden');
  syncSplashReturnBtn();
}

$('btn-splash-play').onclick = dismissSplash;
$('btn-open-splash').onclick = showSplash;

/* ---------- Soundtrack Mute Controls ---------- */
function syncMusicButtons({ muted }) {
  const floatBtn = $('btn-music-float');
  if (floatBtn) {
    floatBtn.textContent = muted ? '🔇 Music: OFF' : '🎵 Music: ON';
    floatBtn.classList.toggle('muted', muted);
    floatBtn.setAttribute('aria-pressed', String(!muted));
  }
  const menuBtn = $('btn-music-mute');
  if (menuBtn) {
    menuBtn.textContent = muted ? '🔇 Soundtrack: OFF' : '🎵 Soundtrack: ON';
  }
}
subscribeMusic(syncMusicButtons);
function handleMusicToggle() {
  const muted = toggleMusicMute();
  sfx.tap();
  toast(muted ? '🔇 Soundtrack muted' : '🎵 Soundtrack enabled');
}
$('btn-music-float').onclick = handleMusicToggle;
$('btn-music-mute').onclick = handleMusicToggle;

/* ---------- client state ---------- */
let ws = null;
let S = null;
let decks = [];
let dmReturnScreen = 'home';

const EXPLAIN_HOLD_MS = 7000;

const L = {
  screen: 'home',
  weapon: 'shot',
  torpHoriz: true,
  mapTab: 'enemy',
  feedback: null,
  feedbackAt: 0,
  feedbackHoldTimer: null,
  explainHistory: [],
  reviewIdx: -1,
  note: '',
  log: [],
  busy: false,
  qKey: null,
  coinFlipPlayed: false,
  plShips: [],
  selectedShipId: 0,
  deckId: 'placeholder',
  sent: false,
  freshFx: { target: -1, cells: [] },
  justSunk: { target: -1, ids: [] }
};

function clearFeedbackHold() {
  if (L.feedbackHoldTimer) {
    clearTimeout(L.feedbackHoldTimer);
    L.feedbackHoldTimer = null;
  }
}

function syncExplainNavBtn() {
  const btn = $('btn-quiz-review');
  if (!btn) return;
  const count = L.explainHistory.length;
  btn.classList.toggle('hidden', count === 0);
  if (!count) return;
  const viewing = L.reviewIdx >= 0;
  btn.classList.toggle('active', viewing);
  btn.textContent = viewing ? '↩ BACK' : `📘 Notes (${count})`;
  btn.title = viewing ? 'Return to active game card' : `Review ${count} previous explanation${count === 1 ? '' : 's'}`;
}

function resetExplainState() {
  clearFeedbackHold();
  L.feedback = null;
  L.feedbackAt = 0;
  L.explainHistory = [];
  L.reviewIdx = -1;
  syncExplainNavBtn();
  $('explain-history-modal')?.classList.add('hidden');
}

function openExplainHistoryModal() {
  const modal = $('explain-history-modal');
  const grid = $('eh-cards');
  const meta = $('eh-meta');
  if (!modal || !grid) return;
  const list = L.explainHistory;
  const right = list.filter(e => e.correct).length;
  if (meta) meta.textContent = `${list.length} Answered Question${list.length === 1 ? '' : 's'} · ${right} Correct · Newest first`;
  grid.innerHTML = '';
  if (!list.length) {
    grid.append(el('p', 'muted-light', 'Answer a question in battle to save its explanation here!'));
  } else {
    list.slice().reverse().forEach(entry => {
      const card = el('div', 'dv-card eh-card ' + (entry.correct ? 'eh-good' : 'eh-bad'));
      const top = el('div', 'dv-card-top');
      top.append(
        el('span', 'dv-num', `#${entry.num} · ${entry.correct ? '✅ Correct' : '❌ Missed'}`),
        el('span', 'dv-fmt', [entry.deckName, entry.formatLabel].filter(Boolean).join(' · ') || 'Grammar Rule')
      );
      card.append(top);
      if (entry.prompt) card.append(el('div', 'dv-prompt', entry.prompt));
      if (entry.sentence) card.append(el('div', 'eh-sentence', `"${entry.sentence}"`));
      if (entry.correctText) card.append(el('div', 'dv-blank-ans shown', `✓ Answer: ${entry.correctText}`));
      if (entry.explanation) card.append(el('div', 'dv-exp', '📘 ' + entry.explanation));
      grid.append(card);
    });
  }
  modal.classList.remove('hidden');
}

function go(name) {
  const prev = L.screen;
  L.screen = name;
  SCREENS.forEach(s => $('screen-' + s).classList.toggle('hidden', s !== name));
  const inRoom = name !== 'home' && name !== 'decks';
  document.body.classList.toggle('in-room', inRoom);
  document.body.classList.toggle('fit-screen', name !== 'decks');
  $('plato-bar').classList.toggle('hidden', !inRoom);
  $('chat-dock').classList.toggle('hidden', !inRoom);
  syncSplashReturnBtn();
  if (prev !== name && window.innerWidth <= 960) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  if (name === 'turn') {
    setTrack('battle', { restart: prev !== 'turn' });
  } else {
    setTrack('menu');
  }
}
document.body.classList.add('fit-screen');

let toastTimer;
function toast(text) {
  const t = $('toast'); t.textContent = text; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}

function pushBubble(text, cls = '') {
  const wrap = $('chat-bubbles');
  const b = el('div', 'bubble ' + cls, text);
  wrap.append(b);
  while (wrap.children.length > 4) wrap.firstChild.remove();
  setTimeout(() => { b.style.opacity = '0'; b.style.transition = 'opacity .35s'; setTimeout(() => b.remove(), 380); }, 4500);
}

let calloutTimer;
function showCallout(text) {
  const b = $('callout-banner');
  b.textContent = text;
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => b.classList.add('hidden'), 1280);
}

function shakeBoard(id = 'enemy-stage', heavy = false) {
  const st = $(id);
  if (!st) return;
  st.classList.remove('board-shake', 'board-shake-heavy');
  void st.offsetWidth;
  st.classList.add(heavy ? 'board-shake-heavy' : 'board-shake');
}

function fireVictoryConfetti() {
  if (typeof confetti !== 'function') return;
  const colors = ['#ffd54f', '#8bc34a', '#43aaf8', '#ffffff'];
  [0, 320, 680, 1050].forEach((delay, i) => {
    setTimeout(() => {
      confetti({ particleCount: 28, angle: i % 2 === 0 ? 60 : 120, spread: 62, origin: { x: i % 2 === 0 ? 0.08 : 0.92, y: 0.72 }, colors });
    }, delay);
  });
}

function miniBurst(fireTheme = false) {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: fireTheme ? 34 : 24,
      spread: fireTheme ? 82 : 65,
      origin: { y: 0.55 },
      colors: fireTheme ? ['#fff3b0', '#ffb703', '#fb5607', '#e63946'] : ['#ffd54f', '#ff6b2b', '#8bc34a', '#ffffff']
    });
  }
}

/* ---------- GPU-Composited Explosive Firing & Ship-Sinking FX ---------- */
function spawnCellBlast(stage, r, c, hit, opts = {}) {
  const big = !!opts.big;
  const sparks = opts.sparks !== undefined ? opts.sparks : (hit ? 8 : 6);
  const cx = `${(c + 0.5) * 10}%`;
  const cy = `${(r + 0.5) * 10}%`;

  if (hit) {
    const wrap = el('div', 'exp-burst' + (big ? ' big' : ''));
    wrap.style.left = cx; wrap.style.top = cy;
    wrap.append(
      el('div', 'exp-flash'),
      el('div', 'exp-core'),
      el('div', 'exp-ring'),
      el('div', 'exp-smoke')
    );
    const dist = big ? 74 : 48;
    for (let i = 0; i < sparks; i++) {
      const ang = (Math.PI * 2 * i) / sparks + (Math.random() - 0.5) * 0.35;
      const d = dist * (0.7 + Math.random() * 0.55);
      const sp = el('div', 'exp-spark');
      sp.style.setProperty('--dx', `${Math.round(Math.cos(ang) * d)}px`);
      sp.style.setProperty('--dy', `${Math.round(Math.sin(ang) * d)}px`);
      sp.style.setProperty('--rot', `${Math.round((ang * 180) / Math.PI)}deg`);
      wrap.append(sp);
    }
    stage.append(wrap);
    setTimeout(() => wrap.remove(), 1050);
  } else {
    const wrap = el('div', 'splash-burst');
    wrap.style.left = cx; wrap.style.top = cy;
    wrap.append(el('div', 'splash-plume'), el('div', 'splash-ring'), el('div', 'splash-ring r2'));
    for (let i = 0; i < sparks; i++) {
      const ang = (Math.PI * 2 * i) / sparks + (Math.random() - 0.5) * 0.3;
      const d = 26 + Math.random() * 18;
      const dr = el('div', 'splash-drop');
      dr.style.setProperty('--dx', `${Math.round(Math.cos(ang) * d)}px`);
      dr.style.setProperty('--dy', `${Math.round(Math.sin(ang) * d)}px`);
      wrap.append(dr);
    }
    stage.append(wrap);
    setTimeout(() => wrap.remove(), 900);
  }
}

function spawnShipSinkFx(stage, ship) {
  if (!stage || !ship) return;
  const cols = ship.horiz ? ship.h : ship.w;
  const rows = ship.horiz ? ship.w : ship.h;
  const centerX = `${(ship.c + cols / 2) * 10}%`;
  const centerY = `${(ship.r + rows / 2) * 10}%`;

  // 1. Molten hull flash across the entire ship footprint
  const glow = el('div', 'ship-detonate-glow');
  glow.style.left = `${ship.c * 10}%`;
  glow.style.top = `${ship.r * 10}%`;
  glow.style.width = `${cols * 10}%`;
  glow.style.height = `${rows * 10}%`;
  stage.append(glow);
  setTimeout(() => glow.remove(), 880);

  // 2. Giant double shockwave rings radiating from ship center
  const w1 = el('div', 'sink-shockwave');
  const w2 = el('div', 'sink-shockwave s2');
  w1.style.left = w2.style.left = centerX;
  w1.style.top = w2.style.top = centerY;
  stage.append(w1, w2);
  setTimeout(() => { w1.remove(); w2.remove(); }, 1200);

  // 3. Flying fiery hull debris chunks
  for (let i = 0; i < 12; i++) {
    const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.3;
    const d = 62 + Math.random() * 56;
    const deb = el('div', 'debris-piece');
    deb.style.left = centerX; deb.style.top = centerY;
    deb.style.setProperty('--dx', `${Math.round(Math.cos(ang) * d)}px`);
    deb.style.setProperty('--dy', `${Math.round(Math.sin(ang) * d)}px`);
    deb.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 540)}deg`);
    stage.append(deb);
    setTimeout(() => deb.remove(), 980);
  }

  // 4. Staggered chain-reaction hull fireballs along the ship's cells
  const cells = (ship.cells && ship.cells.length) ? ship.cells : [[ship.r, ship.c]];
  const step = cells.length > 6 ? 2 : 1;
  let seq = 0;
  for (let i = 0; i < cells.length; i += step) {
    const [cr, cc] = cells[i];
    const delay = seq++ * 90;
    setTimeout(() => spawnCellBlast(stage, cr, cc, true, { big: true, sparks: 6 }), delay);
  }
}

function playShotFx(m) {
  const isOnEnemy = S && m.target === 1 - S.you;
  const stage = isOnEnemy ? $('fx-stage') : $('own-fx-stage');
  const boardId = isOnEnemy ? 'enemy-stage' : 'own-stage';
  if (!isOnEnemy && L.mapTab === 'enemy') {
    const tab = $('tab-own-map');
    tab.classList.remove('flash-hit'); void tab.offsetWidth; tab.classList.add('flash-hit');
  }
  if (!stage) return;

  const struck = m.struck || [];
  const anyHit = struck.some(x => x.hit);
  const sparkBudget = struck.length > 4 ? 4 : 8;

  if (m.weapon === 'airstrike' && m.meta && (Number.isInteger(m.meta.r) || Number.isInteger(m.meta.c))) {
    const horiz = m.meta.horiz !== false;
    const jet = el('div', 'jet-fly-wrap' + (horiz ? '' : ' vertical'));
    if (horiz) {
      jet.style.top = `calc(${(m.meta.r || 0) * 10}% - 3%)`;
    } else {
      jet.style.left = `calc(${(m.meta.c || 0) * 10}% - 3%)`;
    }
    jet.innerHTML = jetFlyoverSvg();
    stage.append(jet);
    setTimeout(() => jet.remove(), 950);
    shakeBoard(boardId, true);
    if (isOnEnemy) showCallout('✈️ CARRIER AIRSTRIKE!');
    // Stagger blasts along the jet's flight path
    struck.slice().sort((a, b) => (horiz ? a.c - b.c : a.r - b.r)).forEach(x => {
      const idx = horiz ? x.c : x.r;
      setTimeout(() => spawnCellBlast(stage, x.r, x.c, x.hit, { sparks: sparkBudget }), 120 + idx * 55);
    });
  } else if (m.weapon === 'torpedo' && struck.length) {
    const wake = el('div', 'torp-wake');
    const rs = struck.map(x => x.r), cs = struck.map(x => x.c);
    const minR = Math.min(...rs), maxR = Math.max(...rs), minC = Math.min(...cs), maxC = Math.max(...cs);
    wake.style.left = `${minC * 10 + 1}%`; wake.style.top = `${minR * 10 + 1}%`;
    wake.style.width = `${(maxC - minC + 1) * 10 - 2}%`; wake.style.height = `${(maxR - minR + 1) * 10 - 2}%`;
    stage.append(wake);
    setTimeout(() => wake.remove(), 700);
    shakeBoard(boardId, anyHit);
    if (isOnEnemy) showCallout('⚓ TORPEDO STRIKE!');
    struck.forEach((x, idx) => {
      setTimeout(() => spawnCellBlast(stage, x.r, x.c, x.hit, { sparks: 6 }), idx * 70);
    });
  } else if (m.weapon === 'missile') {
    if (m.meta && Number.isInteger(m.meta.r) && Number.isInteger(m.meta.c)) {
      const mega = el('div', 'missile-mega');
      mega.style.left = `${(m.meta.c + 0.5) * 10}%`;
      mega.style.top = `${(m.meta.r + 0.5) * 10}%`;
      stage.append(mega);
      setTimeout(() => mega.remove(), 780);
    }
    shakeBoard(boardId, true);
    if (isOnEnemy) showCallout('🚀 MISSILE IMPACT!');
    struck.forEach((x, idx) => {
      setTimeout(() => spawnCellBlast(stage, x.r, x.c, x.hit, { sparks: sparkBudget }), idx * 28);
    });
  } else {
    // Standard Cannon firing explosion / water cannonball splash
    if (anyHit) shakeBoard(boardId, false);
    struck.forEach(x => spawnCellBlast(stage, x.r, x.c, x.hit, { sparks: x.hit ? 8 : 6 }));
  }

  // Dramatic full-hull ship detonation when any ship is sunk!
  if (m.sunkShips && m.sunkShips.length) {
    shakeBoard(boardId, true);
    m.sunkShips.forEach((ship, i) => {
      setTimeout(() => spawnShipSinkFx(stage, ship), 140 + i * 240);
    });
    if (isOnEnemy) {
      showCallout(`💥 ${m.sunkShips[0].name.toUpperCase()} DESTROYED!`);
      miniBurst(true);
    }
  } else if (m.sunk && m.sunk.length && isOnEnemy) {
    shakeBoard(boardId, true);
    showCallout(`💥 ${m.sunk[0].toUpperCase()} DESTROYED!`);
    miniBurst(true);
  }
}

function playIntelFx(m) {
  const stage = $('fx-stage');
  if (!stage || !Number.isInteger(m.r) || !Number.isInteger(m.c)) return;
  if (m.kind === 'radar') {
    const ring = el('div', 'radar-pulse');
    ring.style.left = `${(m.c - 1) * 10}%`; ring.style.top = `${(m.r - 1) * 10}%`;
    ring.style.width = '30%'; ring.style.height = '30%';
    stage.append(ring); setTimeout(() => ring.remove(), 950);
  } else if (m.kind === 'scout') {
    const hBeam = el('div', 'clue-beam');
    const c0 = Math.max(0, m.c - 1), c1 = Math.min(SIZE - 1, m.c + 1);
    const r0 = Math.max(0, m.r - 1), r1 = Math.min(SIZE - 1, m.r + 1);
    hBeam.style.left = `${c0 * 10}%`; hBeam.style.top = `${m.r * 10}%`; hBeam.style.width = `${(c1 - c0 + 1) * 10}%`; hBeam.style.height = '10%';
    const vBeam = el('div', 'clue-beam');
    vBeam.style.left = `${m.c * 10}%`; vBeam.style.top = `${r0 * 10}%`; vBeam.style.width = '10%'; vBeam.style.height = `${(r1 - r0 + 1) * 10}%`;
    stage.append(hBeam, vBeam); setTimeout(() => { hBeam.remove(); vBeam.remove(); }, 900);
  }
}

/* ---------- networking ---------- */
const saveSession = s => sessionStorage.setItem('gb-session', JSON.stringify(s));
const loadSession = () => { try { return JSON.parse(sessionStorage.getItem('gb-session')); } catch { return null; } };
const clearSession = () => sessionStorage.removeItem('gb-session');
const isConnected = () => !!(ws && ws.readyState === 1);
function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
const myName = () => { const n = $('name').value.trim(); localStorage.setItem('gb-name', n); return n; };

let serverClockOffset = 0;
function syncServerClock(serverNow) {
  if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
    serverClockOffset = serverNow - Date.now();
  }
}
const nowServer = () => Date.now() + serverClockOffset;

/* ---------- Question Deck Card Viewer Modal ---------- */
const DV_FORMATS = {
  'objective': 'Objective Question',
  'pick-word': 'Objective Question',
  'fill-blank': 'Fill in the Blank',
  'builder': 'Build Sentence in Order',
  'spot-error': 'Click the Error in a Sentence'
};
let dvDeck = null;
let dvShowAnswers = false;

function openDeckViewer(deck, showAns = false) {
  dvDeck = deck;
  dvShowAnswers = !!showAns;
  renderDeckViewer();
  $('deck-viewer-modal').classList.remove('hidden');
}

function renderDeckViewer() {
  if (!dvDeck) return;
  const qs = dvDeck.questions || [];
  $('dv-title').textContent = `📚 ${dvDeck.name}`;
  $('dv-meta').textContent = `${qs.length} Question Card${qs.length === 1 ? '' : 's'} · by ${dvDeck.author || 'Community'} · Shuffled during gameplay`;
  $('btn-dv-toggle-ans').textContent = dvShowAnswers ? '🙈 HIDE ANSWERS' : '👁 SHOW ANSWERS';

  const grid = $('dv-cards'); grid.innerHTML = '';
  if (!qs.length) {
    grid.append(el('p', 'muted-light', 'This Question Deck has no cards yet. Open the Question Deck Maker to add cards!'));
    return;
  }
  qs.forEach((q, idx) => {
    const card = el('div', 'dv-card');
    const top = el('div', 'dv-card-top');
    const fLabel = DV_FORMATS[q.format] || (q.kind === 'builder' ? 'Sentence Builder' : 'Multiple Choice');
    top.append(el('span', 'dv-num', `CARD #${idx + 1}`), el('span', 'dv-fmt', fLabel));
    card.append(top, el('div', 'dv-prompt', q.prompt));

    if (q.kind === 'builder') {
      const tiles = el('div', 'dv-tiles');
      const list = dvShowAnswers ? (q.answer || q.tiles || []) : (q.tiles || q.answer || []).slice().sort();
      list.forEach(t => tiles.append(el('span', 'dv-tile', t)));
      card.append(tiles);
    } else if (q.kind === 'blank') {
      const ans = dvShowAnswers ? `✏️ Answer: ${(q.answers || []).join(' / ')}` : '✏️ Answer: ______';
      card.append(el('div', 'dv-blank-ans' + (dvShowAnswers ? ' shown' : ''), ans));
    } else if (q.kind === 'spot') {
      const sent = el('div', 'dv-spot-sent');
      (q.words || []).forEach((w, wi) => {
        const isErr = dvShowAnswers && wi === q.answer;
        sent.append(el('span', 'dv-spot-word' + (isErr ? ' is-error' : ''), w));
      });
      card.append(sent);
    } else {
      const opts = el('div', 'dv-opts');
      (q.options || []).forEach((o, oi) => {
        const isAns = dvShowAnswers && oi === q.answer;
        opts.append(el('div', 'dv-opt' + (isAns ? ' correct' : ''), `${String.fromCharCode(65 + oi)}. ${o}${isAns ? ' ✓' : ''}`));
      });
      card.append(opts);
    }

    if (dvShowAnswers && q.explanation) {
      card.append(el('div', 'dv-exp', '📘 ' + q.explanation));
    }
    grid.append(card);
  });
}

$('btn-dv-toggle-ans').onclick = () => { dvShowAnswers = !dvShowAnswers; sfx.tap(); renderDeckViewer(); };
$('btn-dv-close').onclick = () => $('deck-viewer-modal').classList.add('hidden');
$('deck-viewer-modal').onclick = e => { if (e.target === $('deck-viewer-modal')) $('deck-viewer-modal').classList.add('hidden'); };

const deckMaker = initDeckMaker({
  send, isConnected, toast,
  getAuthor: () => $('name').value.trim() || localStorage.getItem('gb-name') || 'Captain',
  onPreviewDeck: openDeckViewer,
  onClose: () => {
    if (dmReturnScreen === 'setup' && S && S.phase === 'setup') { go('setup'); renderSetupDecks(); }
    else go('home');
  }
});

let pendingOpenDeckMaker = false;
function openDeckMakerFrom(from) {
  dmReturnScreen = from;
  sfx.tap();
  if (!isConnected()) {
    pendingOpenDeckMaker = true;
    toast('Connecting to server… opening Question Deck Maker shortly.');
    return;
  }
  send({ type: 'openDeckMaker' });
}

let lastDeckVersion = 0;
function updateDeckLists(list, { remote = false, version = 0 } = {}) {
  if (version && version < lastDeckVersion) return;
  if (version) lastDeckVersion = version;
  decks = list || [];

  const curDeck = decks.find(d => d.id === L.deckId);
  const populated = decks.find(d => d.count > 0);
  if (L.deckId !== 'placeholder' && !curDeck) {
    L.deckId = populated ? populated.id : (decks[0] ? decks[0].id : 'placeholder');
  } else if ((L.deckId === 'placeholder' || (curDeck && curDeck.count === 0)) && populated) {
    L.deckId = populated.id;
  }

  const totalQ = decks.reduce((s, d) => s + (d.count || 0), 0);
  const stats = $('home-deck-stats');
  if (stats) {
    stats.textContent = decks.length
      ? `${decks.length} deck${decks.length === 1 ? '' : 's'} · ${totalQ} Qs`
      : '0 published decks (Placeholder ready)';
  }
  if (L.screen === 'setup') renderSetupDecks();

  // If another device/player updated or deleted a deck currently open in Deck Viewer, sync it live
  if (remote) {
    const dvModal = $('deck-viewer-modal');
    if (dvDeck && dvDeck.id && dvModal && !dvModal.classList.contains('hidden')) {
      const updated = decks.find(d => d.id === dvDeck.id);
      if (!updated) {
        dvModal.classList.add('hidden');
        dvDeck = null;
        toast('That Question Deck was deleted by another player.');
      } else if (updated.updatedAt !== dvDeck.updatedAt) {
        send({ type: 'viewDeck', id: dvDeck.id });
      }
    }
    if (L.screen === 'home' || L.screen === 'setup' || L.screen === 'decks') {
      toast('📚 Question Decks synced across all players');
    }
  }
}

async function fetchDecksHttp() {
  try {
    const res = await fetch('/api/decks', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && Array.isArray(data.decks)) {
      syncServerClock(data.serverNow);
      updateDeckLists(data.decks, { remote: false, version: data.version || 0 });
    }
  } catch {}
}

let lastWakeSync = 0;
function requestDeckSync() {
  const now = Date.now();
  if (now - lastWakeSync < 2000) return;
  lastWakeSync = now;
  if (isConnected()) send({ type: 'syncDecks' });
  else fetchDecksHttp();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') requestDeckSync();
});
window.addEventListener('focus', requestDeckSync);
window.addEventListener('online', requestDeckSync);

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => {
    $('conn').classList.add('hidden');
    deckMaker.setSyncStatus(true);
    const s = loadSession();
    if (s) { dismissSplash(); send({ type: 'resume', code: s.code, token: s.token }); }
    if (L.screen === 'decks' || pendingOpenDeckMaker) {
      pendingOpenDeckMaker = false;
      send({ type: 'openDeckMaker' });
    }
  };
  ws.onmessage = e => handle(JSON.parse(e.data));
  ws.onclose = () => {
    $('conn').classList.remove('hidden');
    deckMaker.setSyncStatus(false);
    setTimeout(connect, 2000);
  };
}

function handle(m) {
  if (m && typeof m.serverNow === 'number') syncServerClock(m.serverNow);
  switch (m.type) {
    case 'hello':
      updateDeckLists(m.decks, { remote: false, version: m.version || 0 });
      break;
    case 'decks':
      updateDeckLists(m.decks, { remote: !!m.remote, version: m.version || 0 });
      break;
    case 'deckLibrary':
      go('decks'); deckMaker.onLibrary(m.decks);
      break;
    case 'deckLibrarySync':
      deckMaker.onRemoteSync(m.decks);
      break;
    case 'deckCards':
      openDeckViewer(m.deck, false);
      break;
    case 'deckSaved':
      if (m.deck && m.deck.id) L.deckId = m.deck.id;
      deckMaker.onSaved(m.deck, m.decks);
      break;
    case 'deckDeleted':
      deckMaker.onDeleted(m.decks);
      break;
    case 'joined':
      saveSession({ code: m.code, token: m.token });
      break;
    case 'state': {
      const prevPhase = S ? S.phase : null;
      const prevTurn = S ? S.current : -1;
      S = m;
      L.busy = false;
      if (S.phase !== 'over') {
        cancelOverTransition();
      }
      if (S.phase === 'battle' && S.current === S.you && S.turnPhase === 'question' && prevTurn !== S.you) {
        if (L.feedback) {
          const remaining = EXPLAIN_HOLD_MS - (Date.now() - (L.feedbackAt || 0));
          if (remaining > 350) {
            clearFeedbackHold();
            L.feedbackHoldTimer = setTimeout(() => {
              L.feedbackHoldTimer = null;
              if (L.feedback && L.reviewIdx < 0 && S && S.phase === 'battle' && isMyTurn() && S.turnPhase === 'question') {
                L.feedback = null;
                L.qKey = null;
                renderQuizWindow();
              }
            }, remaining);
          } else {
            clearFeedbackHold();
            L.feedback = null;
          }
        }
      }
      if (S.phase === 'over' && prevPhase !== 'over') {
        const liveKill = prevPhase === 'battle' && !S.reason;
        const liveEnd = prevPhase === 'battle' || prevPhase === 'setup' || prevPhase === 'coin';
        if (liveKill) {
          // Let the final ship detonation play out on the battle board before revealing Victory/Defeat
          renderPlatoHeader();
          renderTurnTimer();
          if (L.screen === 'turn') renderBattleBoards();
          scheduleOverReveal(950, true);
          return;
        }
        render();
        if (liveEnd) triggerOverCelebration(S.winner === S.you);
        return;
      }
      if (L.screen === 'decks' && S.phase === 'setup') return;
      if (S.phase === 'over' && overRevealPending) return;
      render();
      break;
    }
    case 'shot': {
      L.freshFx = { target: m.target, cells: m.struck || [] };
      const sunkIds = (m.sunkShips || []).map(s => s.id);
      if (sunkIds.length) {
        L.justSunk = { target: m.target, ids: sunkIds };
        setTimeout(() => { L.justSunk = { target: -1, ids: [] }; }, 1250);
      }
      const anyHit = (m.struck || []).some(x => x.hit);
      if (m.weapon === 'airstrike') {
        sfx.airstrike();
        if (m.sunk && m.sunk.length) setTimeout(() => sfx.sunk(), 280);
      } else if (m.weapon === 'torpedo') {
        sfx.torpedo();
        if (m.sunk && m.sunk.length) setTimeout(() => sfx.sunk(), 220);
      } else if (m.sunk && m.sunk.length) {
        sfx.sunk();
      } else if (anyHit) {
        sfx.hit();
      } else {
        sfx.splash();
      }
      playShotFx(m);
      setTimeout(() => { L.freshFx = { target: -1, cells: [] }; }, 650);
      break;
    }
    case 'answerResult': {
      clearFeedbackHold();
      const entry = {
        num: L.explainHistory.length + 1,
        correct: !!m.correct,
        correctText: m.correctText || '',
        explanation: m.explanation || '',
        prompt: m.prompt || '',
        sentence: m.sentence || '',
        deckName: m.deckName || '',
        formatLabel: m.formatLabel || '',
        reward: m.reward || null
      };
      L.explainHistory.push(entry);
      L.feedback = entry;
      L.feedbackAt = Date.now();
      L.reviewIdx = -1;
      L.qKey = null;
      syncExplainNavBtn();
      if (m.correct) {
        L.mapTab = 'enemy';
        if (m.reward) { sfx.streak(); miniBurst(); }
        else sfx.correct();
      } else {
        sfx.wrong();
      }
      if (S && S.phase === 'battle') renderBattle();
      break;
    }
    case 'event':
      L.log.push(m.text);
      renderMenuLog();
      pushBubble(m.text, 'sys');
      if (S && S.phase === 'battle' && !isMyTurn() && !L.feedback) renderQuizWindow();
      break;
    case 'info':
      L.note = m.text;
      sfx.radar();
      playIntelFx(m);
      if (S && S.phase === 'battle') { renderBattleBanner(); renderQuizWindow(); }
      break;
    case 'chat': {
      const mine = S && m.from === S.you;
      pushBubble(mine ? m.text : `${m.name}: ${m.text}`, mine ? 'mine' : '');
      sfx.tap();
      break;
    }
    case 'error':
      if (m.code === 'resume') { clearSession(); S = null; go('home'); }
      else { toast(m.text); sfx.bad(); }
      L.busy = false;
      break;
  }
}

/* ---------- Custom Game Settings (Host Configurator) ---------- */
function defaultHostSettings() {
  return {
    shipCounts: { ...SETTINGS_PRESETS.standard },
    powerups: { scout: true, radar: true, torpedo: true, missile: true, airstrike: true },
    extraShotOnHit: false,
    turnSeconds: 30,
    botAccuracy: 0.7
  };
}

function normalizeHostSettings(raw) {
  const def = defaultHostSettings();
  if (!raw || typeof raw !== 'object') return def;
  const scIn = raw.shipCounts && typeof raw.shipCounts === 'object' ? raw.shipCounts : {};
  const shipCounts = {};
  let totalShips = 0, totalCells = 0;
  for (const spec of SHIP_CATALOG) {
    const n = Number.isInteger(scIn[spec.kind]) ? Math.max(0, Math.min(spec.max, scIn[spec.kind])) : spec.def;
    shipCounts[spec.kind] = n;
    totalShips += n;
    totalCells += n * spec.w * spec.h;
  }
  if (totalShips < 1 || totalCells > MAX_SHIP_CELLS) {
    for (const spec of SHIP_CATALOG) shipCounts[spec.kind] = spec.def;
  }
  const puIn = raw.powerups && typeof raw.powerups === 'object' ? raw.powerups : {};
  const scoutVal = puIn.scout !== undefined ? puIn.scout !== false : puIn.clue !== false;
  return {
    shipCounts,
    powerups: {
      scout:     scoutVal,
      radar:     puIn.radar     !== false,
      torpedo:   puIn.torpedo   !== false,
      missile:   puIn.missile   !== false,
      airstrike: puIn.airstrike !== false
    },
    extraShotOnHit: !!raw.extraShotOnHit,
    turnSeconds: [0, 15, 30, 45, 60].includes(raw.turnSeconds) ? raw.turnSeconds : 30,
    botAccuracy: [0.5, 0.7, 0.9].includes(raw.botAccuracy) ? raw.botAccuracy : 0.7
  };
}

function loadHostSettings() {
  try {
    const v2 = localStorage.getItem('gb-settings-v2');
    if (v2) return normalizeHostSettings(JSON.parse(v2));
    const v1 = localStorage.getItem('gb-settings');
    if (v1) {
      const parsed = JSON.parse(v1);
      if (parsed && parsed.turnSeconds === 0) parsed.turnSeconds = 30;
      return normalizeHostSettings(parsed);
    }
    return defaultHostSettings();
  } catch { return defaultHostSettings(); }
}

let hostSettings = loadHostSettings();
let draftSettings = null;
let settingsContext = 'home';

function fleetStats(shipCounts) {
  let ships = 0, cells = 0;
  for (const spec of SHIP_CATALOG) {
    const n = (shipCounts && shipCounts[spec.kind]) || 0;
    ships += n;
    cells += n * spec.w * spec.h;
  }
  return { ships, cells };
}

function formatSettingsSummary(cfg) {
  const c = normalizeHostSettings(cfg);
  const { ships, cells } = fleetStats(c.shipCounts);
  const puOn = Object.values(c.powerups).filter(Boolean).length;
  const parts = [
    `${ships} Ship${ships === 1 ? '' : 's'} (${cells} sq)`,
    puOn === 5 ? 'All Power-Ups' : (puOn === 0 ? 'No Power-Ups' : `${puOn}/5 Power-Ups`)
  ];
  if (c.extraShotOnHit) parts.push('Bonus Shot on Hit');
  if (c.turnSeconds) parts.push(`${c.turnSeconds}s Timer`);
  return parts.join(' · ');
}

function syncHomeSettingsSummary() {
  const elSum = $('home-settings-summary');
  if (elSum) elSum.textContent = formatSettingsSummary(hostSettings);
}
syncHomeSettingsSummary();

function openSettingsModal(ctx = 'home') {
  settingsContext = ctx;
  const base = (ctx === 'lobby' && S && S.settings) ? S.settings : hostSettings;
  draftSettings = normalizeHostSettings(JSON.parse(JSON.stringify(base)));
  renderSettingsModal();
  $('settings-modal').classList.remove('hidden');
}

function renderSettingsModal() {
  if (!draftSettings) return;
  const { ships, cells } = fleetStats(draftSettings.shipCounts);
  $('cfg-fleet-total').textContent = `${ships} ship${ships === 1 ? '' : 's'} · ${cells} / ${MAX_SHIP_CELLS} sq`;

  const grid = $('cfg-ships-grid'); grid.innerHTML = '';
  SHIP_CATALOG.forEach(spec => {
    const cnt = draftSettings.shipCounts[spec.kind] || 0;
    const area = spec.w * spec.h;
    const card = el('div', 'cfg-ship-card' + (cnt === 0 ? ' zero' : ''));
    const art = el('div', 'cfg-ship-art');
    art.innerHTML = shipSvg(spec.kind, true);
    const step = el('div', 'stepper');
    const minus = el('button', null, '−'); minus.type = 'button';
    minus.disabled = cnt <= 0 || ships <= 1;
    minus.onclick = () => {
      if (cnt <= 0 || ships <= 1) return;
      draftSettings.shipCounts[spec.kind] = cnt - 1;
      sfx.tap(); renderSettingsModal();
    };
    const plus = el('button', null, '+'); plus.type = 'button';
    plus.disabled = cnt >= spec.max || (cells + area) > MAX_SHIP_CELLS;
    plus.onclick = () => {
      if (cnt >= spec.max || (cells + area) > MAX_SHIP_CELLS) return;
      draftSettings.shipCounts[spec.kind] = cnt + 1;
      sfx.tap(); renderSettingsModal();
    };
    step.append(minus, el('span', null, String(cnt)), plus);
    card.append(art, el('div', 'cfg-ship-name', spec.name), el('div', 'cfg-ship-dim', `${spec.w}×${spec.h} (${area} sq)`), step);
    grid.append(card);
  });

  const puRow = $('cfg-pu-row'); puRow.innerHTML = '';
  POWERUP_CARDS.filter(c => c.id !== 'shot').forEach(c => {
    const on = !!draftSettings.powerups[c.id];
    const b = el('button', 'cfg-pu-toggle' + (on ? '' : ' off'), `${c.icon} ${c.name}`);
    b.type = 'button';
    b.onclick = () => { draftSettings.powerups[c.id] = !draftSettings.powerups[c.id]; sfx.tap(); renderSettingsModal(); };
    puRow.append(b);
  });

  const exBtn = $('btn-cfg-extrashot');
  exBtn.classList.toggle('on', !!draftSettings.extraShotOnHit);
  exBtn.textContent = draftSettings.extraShotOnHit
    ? 'ON — Keep firing after a hit!'
    : 'OFF — 1 shot per question';

  $('cfg-timer-row').querySelectorAll('.cfg-seg').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.timer) === draftSettings.turnSeconds);
  });
  $('cfg-bot-row').querySelectorAll('.cfg-seg').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.bot) === draftSettings.botAccuracy);
  });
}

document.querySelectorAll('.cfg-presets .cfg-chip').forEach(b => {
  b.onclick = () => {
    const preset = SETTINGS_PRESETS[b.dataset.preset];
    if (!preset || !draftSettings) return;
    draftSettings.shipCounts = { ...preset };
    sfx.tap(); renderSettingsModal();
  };
});
$('btn-pu-all').onclick = () => {
  if (!draftSettings) return;
  Object.keys(draftSettings.powerups).forEach(k => { draftSettings.powerups[k] = true; });
  sfx.tap(); renderSettingsModal();
};
$('btn-pu-none').onclick = () => {
  if (!draftSettings) return;
  Object.keys(draftSettings.powerups).forEach(k => { draftSettings.powerups[k] = false; });
  sfx.tap(); renderSettingsModal();
};
$('btn-cfg-extrashot').onclick = () => {
  if (!draftSettings) return;
  draftSettings.extraShotOnHit = !draftSettings.extraShotOnHit;
  sfx.tap(); renderSettingsModal();
};
$('cfg-timer-row').querySelectorAll('.cfg-seg').forEach(b => {
  b.onclick = () => { if (!draftSettings) return; draftSettings.turnSeconds = Number(b.dataset.timer); sfx.tap(); renderSettingsModal(); };
});
$('cfg-bot-row').querySelectorAll('.cfg-seg').forEach(b => {
  b.onclick = () => { if (!draftSettings) return; draftSettings.botAccuracy = Number(b.dataset.bot); sfx.tap(); renderSettingsModal(); };
});

function closeSettingsModal() { $('settings-modal').classList.add('hidden'); }
$('btn-open-settings').onclick = () => { sfx.tap(); openSettingsModal('home'); };
$('btn-lobby-settings').onclick = () => { sfx.tap(); openSettingsModal('lobby'); };
$('btn-cfg-close').onclick = closeSettingsModal;
$('btn-cfg-cancel').onclick = closeSettingsModal;
$('settings-modal').onclick = e => { if (e.target === $('settings-modal')) closeSettingsModal(); };
$('btn-cfg-save').onclick = () => {
  hostSettings = normalizeHostSettings(draftSettings);
  localStorage.setItem('gb-settings-v2', JSON.stringify(hostSettings));
  syncHomeSettingsSummary();
  closeSettingsModal();
  sfx.correct();
  if (settingsContext === 'lobby' && S && S.phase === 'lobby' && S.isHost) {
    send({ type: 'updateSettings', settings: hostSettings });
    toast('Match settings updated for this room!');
  } else {
    toast('Custom game settings saved!');
  }
};

/* ---------- home screen & 2nd Player Mobile Link (iOS / Android) ---------- */
$('name').value = localStorage.getItem('gb-name') || '';
const roomFromUrl = new URLSearchParams(location.search).get('room');
if (roomFromUrl) {
  const cleanCode = roomFromUrl.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (cleanCode) {
    $('code').value = cleanCode;
    dismissSplash();
    setTimeout(() => toast(`Room ${cleanCode} ready — enter your name & tap JOIN!`), 350);
  }
}

let hostLanUrl = '';
const isLocalHostName = h => h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
function getShareBaseUrl() {
  if (!isLocalHostName(location.hostname)) return location.origin;
  return hostLanUrl || location.origin;
}

function copyText(text, okMsg = 'Link copied!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => fallbackCopy(text, okMsg));
  } else {
    fallbackCopy(text, okMsg);
  }
}
function fallbackCopy(text, okMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); toast(okMsg); } catch { toast('Tap and hold the link to copy.'); }
  ta.remove();
}

async function renderQrInto(container, url) {
  if (!container || !url) return;
  try {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#07243d', light: '#ffffff' } });
    container.innerHTML = svg;
  } catch {
    container.textContent = url;
  }
}

let lastLobbyQrUrl = '';
function syncLobbyLink() {
  if (!S || S.phase !== 'lobby') return;
  const url = `${getShareBaseUrl()}/?room=${S.code}`;
  $('lobby-link').value = url;
  const wrap = $('lobby-qr-wrap');
  const qrEl = $('lobby-qr');
  if (wrap && qrEl) {
    wrap.classList.remove('hidden');
    if (url !== lastLobbyQrUrl) {
      lastLobbyQrUrl = url;
      renderQrInto(qrEl, url);
    }
  }
}

function syncPlayer2Link() {
  const url = getShareBaseUrl();
  const anchor = $('p2-link-anchor');
  const badge = $('p2-link-badge');
  if (anchor) {
    anchor.href = url;
    anchor.textContent = url;
  }
  if (badge) {
    const isLan = /^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(url);
    badge.textContent = isLan ? '📶 Same Wi-Fi' : (url.startsWith('https://') ? '🌐 Live Online' : '📱 Mobile Link');
  }
  syncLobbyLink();
}

async function fetchHostInfo() {
  try {
    const res = await fetch('/api/host-info', { cache: 'no-store' });
    if (res.ok) {
      const info = await res.json();
      if (info && info.lanUrl) hostLanUrl = info.lanUrl;
    }
  } catch {}
  syncPlayer2Link();
}
syncPlayer2Link();
fetchHostInfo();

function openQrModal(url) {
  sfx.tap();
  const target = url || getShareBaseUrl();
  const linkEl = $('qr-modal-url');
  linkEl.href = target;
  linkEl.textContent = target;
  renderQrInto($('qr-modal-box'), target);
  $('qr-modal').classList.remove('hidden');
}
function closeQrModal() {
  sfx.tap();
  $('qr-modal').classList.add('hidden');
}

$('btn-p2-copy').onclick = () => { sfx.tap(); copyText(getShareBaseUrl(), '📱 2nd Player link copied!'); };
$('btn-p2-qr').onclick = () => openQrModal(getShareBaseUrl());
$('btn-p2-share').onclick = async () => {
  sfx.tap();
  const url = getShareBaseUrl();
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Grammar: Battleships', text: 'Join me for Grammar: Battleships on iOS or Android!', url });
      return;
    } catch {}
  }
  copyText(url, '📱 Link copied — send it to Player 2!');
};
$('btn-qr-close').onclick = closeQrModal;
$('btn-qr-done').onclick = closeQrModal;
$('btn-qr-copy').onclick = () => { sfx.tap(); copyText($('qr-modal-url').textContent, '📱 Mobile link copied!'); };
$('qr-modal').onclick = e => { if (e.target === $('qr-modal')) closeQrModal(); };

$('btn-open-decks').onclick = () => openDeckMakerFrom('home');
$('btn-setup-decks').onclick = () => openDeckMakerFrom('setup');
$('btn-create').onclick = () => { sfx.tap(); send({ type: 'create', name: myName(), settings: hostSettings }); };
$('btn-practice').onclick = () => { sfx.tap(); send({ type: 'create', name: myName(), bot: true, settings: hostSettings }); };
$('btn-join').onclick = () => {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) return toast('Enter the 4-letter room code.');
  sfx.tap(); send({ type: 'join', name: myName(), code });
};
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });

function leaveRoom() {
  cancelOverTransition();
  send({ type: 'leave' });
  clearSession(); S = null; resetExplainState(); L.log = []; L.note = '';
  $('menu-modal').classList.add('hidden');
  renderTurnTimer();
  history.replaceState(null, '', location.pathname);
  go('home');
}
$('btn-lobby-leave').onclick = leaveRoom;
$('btn-again').onclick = leaveRoom;
$('btn-rematch').onclick = () => { sfx.tap(); send({ type: 'rematch' }); };
$('btn-back').onclick = () => {
  if (!S || S.phase === 'lobby' || S.phase === 'over' || confirm('Leave the current match?')) leaveRoom();
};
$('btn-copy').onclick = () => {
  $('lobby-link').select();
  (navigator.clipboard ? navigator.clipboard.writeText($('lobby-link').value) : Promise.reject())
    .then(() => toast('Invite link copied!'))
    .catch(() => document.execCommand('copy'));
};

/* ---------- Plato "..." menu & chat ---------- */
function syncMuteBtn() { $('btn-mute').textContent = isMuted() ? '🔇 Sound FX: OFF' : '🔊 Sound FX: ON'; }
syncMuteBtn();
$('btn-menu').onclick = () => {
  $('menu-room').textContent = S ? `Room Code: ${S.code}` : '';
  const surBtn = $('btn-menu-surrender');
  if (surBtn) surBtn.classList.toggle('hidden', !(S && S.phase === 'battle'));
  renderMenuLog();
  $('menu-modal').classList.remove('hidden');
};
$('btn-menu-close').onclick = () => $('menu-modal').classList.add('hidden');
$('btn-mute').onclick = () => { toggleMute(); syncMuteBtn(); sfx.tap(); };
$('btn-show-log').onclick = () => $('menu-log').classList.toggle('hidden');
$('btn-menu-surrender').onclick = () => {
  if (!S || S.phase !== 'battle') return;
  if (!confirm('Surrender this battle? Your opponent will be declared the winner.')) return;
  sfx.tap();
  $('menu-modal').classList.add('hidden');
  send({ type: 'surrender' });
};
$('btn-menu-leave').onclick = leaveRoom;
$('menu-modal').onclick = e => { if (e.target === $('menu-modal')) $('menu-modal').classList.add('hidden'); };

/* ---------- How-to-Play Tutorial Modal ---------- */
function openTutorial() {
  sfx.tap();
  $('menu-modal').classList.add('hidden');
  $('tutorial-modal').classList.remove('hidden');
}
function closeTutorial() {
  sfx.tap();
  $('tutorial-modal').classList.add('hidden');
}
$('btn-open-tutorial').onclick = openTutorial;
$('btn-menu-tutorial').onclick = openTutorial;
$('btn-tut-close').onclick = closeTutorial;
$('btn-tut-done').onclick = closeTutorial;
$('tutorial-modal').onclick = e => { if (e.target === $('tutorial-modal')) closeTutorial(); };

/* ---------- Interactive Playable Short Demo Gameplay Tutorial ---------- */
const DEMO_ENEMY_CELLS = [[2, 1], [2, 2], [2, 3]];
let demoState = null;
let demoOppTimer = null;

function openDemo() {
  clearTimeout(demoOppTimer);
  sfx.tap();
  $('tutorial-modal').classList.add('hidden');
  $('menu-modal').classList.add('hidden');
  demoState = {
    step: 1,
    shipHoriz: true,
    rotatedOnce: false,
    qMsg: null,
    weapon: 'torpedo',
    torpHoriz: true,
    shots: new Set(),
    oppTurn: false,
    note: '',
    sunk: false
  };
  $('demo-modal').classList.remove('hidden');
  renderDemo();
}

function closeDemo() {
  clearTimeout(demoOppTimer);
  sfx.tap();
  $('demo-modal').classList.add('hidden');
}

function demoTargets(r, c) {
  if (demoState.weapon === 'torpedo') {
    const out = [];
    const startC = Math.max(0, Math.min(2, c - 1));
    const startR = Math.max(0, Math.min(2, r - 1));
    for (let i = 0; i < 3; i++) out.push(demoState.torpHoriz ? [r, startC + i] : [startR + i, c]);
    return out;
  }
  return [[r, c]];
}

function renderDemo() {
  const ds = demoState;
  if (!ds) return;
  const stage = $('demo-stage');
  const beacon = $('demo-beacon');
  const beaconTxt = $('demo-beacon-text');

  for (let i = 1; i <= 4; i++) {
    const pill = $('demo-st-' + i);
    if (!pill) continue;
    pill.classList.toggle('active', ds.step === i);
    pill.classList.toggle('done', ds.step > i);
  }

  beacon.classList.remove('is-yours', 'is-opp');
  stage.innerHTML = '';

  // STEP 1: Interactive Ship Placement & Rotate
  if (ds.step === 1) {
    beacon.classList.add('is-yours');
    beaconTxt.textContent = ds.rotatedOnce
      ? 'GREAT ROTATION! CLICK "NEXT: ANSWER QUESTION" TO CONTINUE!'
      : 'STEP 1 — TAP THE DESTROYER SHIP (OR 🔄 ROTATE) TO TURN IT 90°!';

    const gridWrap = el('div', 'demo-grid-wrap');
    const cells = el('div', 'demo-cells');
    for (let i = 0; i < 25; i++) cells.append(el('div', 'demo-cell'));
    const shipEl = el('div', 'demo-ship-piece');
    if (ds.shipHoriz) {
      shipEl.style.left = '20%'; shipEl.style.top = '40%'; shipEl.style.width = '60%'; shipEl.style.height = '20%';
    } else {
      shipEl.style.left = '40%'; shipEl.style.top = '20%'; shipEl.style.width = '20%'; shipEl.style.height = '60%';
    }
    shipEl.innerHTML = shipSvg('destroyer', ds.shipHoriz);
    shipEl.title = 'Tap to rotate 90°';
    shipEl.onclick = () => {
      ds.shipHoriz = !ds.shipHoriz;
      ds.rotatedOnce = true;
      sfx.rotate();
      renderDemo();
    };
    gridWrap.append(cells, shipEl);

    const actions = el('div', 'plato-btn-pair wide-pair');
    const rotBtn = el('button', 'btn-plato btn-gold', `🔄 ROTATE SHIP (${ds.shipHoriz ? '↔' : '↕'})`);
    rotBtn.type = 'button';
    rotBtn.onclick = () => {
      ds.shipHoriz = !ds.shipHoriz;
      ds.rotatedOnce = true;
      sfx.rotate();
      renderDemo();
    };
    const nextBtn = el('button', 'btn-plato btn-green', 'NEXT: ANSWER QUESTION ➜');
    nextBtn.type = 'button';
    nextBtn.onclick = () => { sfx.tap(); ds.step = 2; renderDemo(); };
    actions.append(rotBtn, nextBtn);

    stage.append(
      gridWrap,
      el('p', 'demo-note', 'During real setup, drag ships anywhere on your 10×10 ocean grid and tap any ship (or 🔄 Rotate) to turn it 90°.'),
      actions
    );
    return;
  }

  // STEP 2: Interactive Question Card (Green = Your Turn)
  if (ds.step === 2) {
    beacon.classList.add('is-yours');
    beaconTxt.textContent = '🟢 GREEN = YOUR TURN — ANSWER THIS QUESTION TO ARM WEAPONS!';

    const card = el('div', 'q-card q-active-turn');
    card.style.maxWidth = '34rem';
    const ribbon = el('div', 'q-card-ribbon');
    ribbon.append(el('span', 'q-card-suit', '🃏 Demo Question'), el('span', 'q-card-deck-tag', 'Parts of Speech'));
    card.append(ribbon, el('div', 'q-prompt', 'Which word is an adverb in: "The destroyer sailed swiftly across the bay."?'));

    const opts = el('div', 'q-options');
    ['swiftly', 'destroyer', 'across', 'bay'].forEach((word, idx) => {
      const b = el('button', 'q-opt-btn');
      b.type = 'button';
      b.append(el('span', 'opt-letter', String.fromCharCode(65 + idx)), el('span', null, word));
      b.onclick = () => {
        if (idx === 0) {
          sfx.streak();
          miniBurst();
          ds.qMsg = { ok: true, text: '✅ Correct! "swiftly" is an adverb — Weapons armed + ⚓ Torpedo unlocked!' };
          ds.step = 3;
          renderDemo();
        } else {
          sfx.wrong();
          ds.qMsg = { ok: false, text: `❌ "${word}" isn't an adverb — hint: pick the word describing HOW the ship sailed!` };
          renderDemo();
        }
      };
      opts.append(b);
    });
    card.append(opts);
    stage.append(card);
    if (ds.qMsg) {
      stage.append(el('div', 'demo-fb-msg ' + (ds.qMsg.ok ? 'good' : 'bad'), ds.qMsg.text));
    }
    return;
  }

  // STEP 3: Interactive Aim, Rotate Torpedo & Sink Enemy Ship (with Green/Red Turn Demo!)
  if (ds.step === 3) {
    if (ds.oppTurn) {
      beacon.classList.add('is-opp');
      beaconTxt.textContent = '🔴 RED = OPPONENT\'S TURN — INCOMING ENEMY SHOT…';
    } else {
      beacon.classList.add('is-yours');
      beaconTxt.textContent = '🟢 WEAPONS ARMED — TAP THE CYAN RADAR ZONE TO SINK THE ENEMY SHIP!';
    }

    const wBar = el('div', 'demo-weapon-bar');
    const bCannon = el('button', 'demo-weapon-btn' + (ds.weapon === 'shot' ? ' active' : ''), '💣 Cannon (1×1)');
    bCannon.type = 'button';
    bCannon.onclick = () => { ds.weapon = 'shot'; sfx.tap(); renderDemo(); };
    const bTorp = el('button', 'demo-weapon-btn' + (ds.weapon === 'torpedo' ? ' active' : ''), '⚓ Torpedo (3-Line)');
    bTorp.type = 'button';
    bTorp.onclick = () => { ds.weapon = 'torpedo'; sfx.tap(); renderDemo(); };
    const bRot = el('button', 'btn-plato btn-gold btn-sm', `🔄 ROTATE: ${ds.torpHoriz ? '↔ HORIZONTAL' : '↕ VERTICAL'}`);
    bRot.type = 'button';
    bRot.classList.toggle('hidden', ds.weapon !== 'torpedo');
    bRot.onclick = () => { ds.torpHoriz = !ds.torpHoriz; sfx.rotate(); renderDemo(); };
    wBar.append(bCannon, bTorp, bRot);

    const gridWrap = el('div', 'demo-grid-wrap');
    const cellsWrap = el('div', 'demo-cells');
    const cellMatrix = [];
    const enemySet = new Set(DEMO_ENEMY_CELLS.map(([r, c]) => `${r},${c}`));

    const paintDemoPreview = list => {
      cellMatrix.flat().forEach(elC => elC.classList.remove('demo-aim-preview'));
      list.forEach(([r, c]) => { if (cellMatrix[r] && cellMatrix[r][c]) cellMatrix[r][c].classList.add('demo-aim-preview'); });
    };

    for (let r = 0; r < 5; r++) {
      cellMatrix[r] = [];
      for (let c = 0; c < 5; c++) {
        const key = `${r},${c}`;
        const cell = el('div', 'demo-cell');
        if (Math.abs(r - 2) <= 1 && Math.abs(c - 2) <= 1 && !ds.shots.has(key)) {
          cell.classList.add('demo-radar-hint');
        }
        if (r === 2 && c === 2 && !ds.shots.has(key)) {
          cell.append(el('div', 'radar-pin', '📡3'));
        }
        if (ds.shots.has(key)) {
          cell.append(el('div', enemySet.has(key) ? 'hit-mark' : 'miss-x'));
        }
        cell.onpointerenter = e => {
          if (e.pointerType !== 'touch' && !ds.oppTurn && !ds.sunk) paintDemoPreview(demoTargets(r, c));
        };
        cell.onclick = () => {
          if (ds.oppTurn || ds.sunk) return;
          const targets = demoTargets(r, c);
          let hits = 0;
          targets.forEach(([tr, tc]) => {
            const k = `${tr},${tc}`;
            if (!ds.shots.has(k)) {
              ds.shots.add(k);
              if (enemySet.has(k)) hits++;
            }
          });
          const allSunk = DEMO_ENEMY_CELLS.every(([er, ec]) => ds.shots.has(`${er},${ec}`));
          if (allSunk) {
            ds.sunk = true;
            ds.note = '💥 DIRECT HIT — Enemy Destroyer SUNK!';
            sfx.sunk();
            miniBurst(true);
            renderDemo();
            demoOppTimer = setTimeout(() => { ds.step = 4; sfx.win(); fireVictoryConfetti(); renderDemo(); }, 1050);
          } else {
            if (hits > 0) { sfx.hit(); ds.note = `💥 ${hits} hit${hits > 1 ? 's' : ''}! Now watch a quick Red Opponent Turn…`; }
            else { sfx.splash(); ds.note = '💦 Splash! Hint: aim inside the cyan 📡3 Radar zone with Horizontal Torpedo!'; }
            ds.oppTurn = true;
            renderDemo();
            demoOppTimer = setTimeout(() => {
              ds.oppTurn = false;
              sfx.splash();
              ds.note = '🟢 Your turn again! Finish sinking the ship in the cyan 📡3 zone!';
              renderDemo();
            }, 1100);
          }
        };
        cellMatrix[r][c] = cell;
        cellsWrap.append(cell);
      }
    }
    gridWrap.onpointerleave = () => paintDemoPreview([]);
    gridWrap.append(cellsWrap);

    if (ds.sunk) {
      const shipEl = el('div', 'demo-ship-piece sunk-ship');
      shipEl.style.left = '20%'; shipEl.style.top = '40%'; shipEl.style.width = '60%'; shipEl.style.height = '20%';
      shipEl.innerHTML = shipSvg('destroyer', true);
      gridWrap.append(shipEl);
    }

    stage.append(wBar, gridWrap);
    if (ds.note || (ds.qMsg && ds.qMsg.ok)) {
      stage.append(el('div', 'demo-fb-msg good', ds.note || ds.qMsg.text));
    }
    return;
  }

  // STEP 4: Demo Complete!
  beacon.classList.add('is-yours');
  beaconTxt.textContent = '🏆 DEMO COMPLETE — YOU ARE READY FOR REAL NAVAL BATTLE!';
  const box = el('div', 'demo-victory-box');
  box.append(
    el('div', null, '🏆'),
    el('h4', null, 'Victory! Fleet Commander Ready'),
    el('p', 'demo-note', 'You rotated a ship, answered a question to arm your Torpedo, saw Green (Your Turn) vs Red (Opponent) indicators, and sank the enemy ship!')
  );
  box.firstChild.style.fontSize = '3.2rem';

  const btns = el('div', 'plato-btn-pair wide-pair');
  const practiceBtn = el('button', 'btn-plato btn-green', '🤖 PRACTICE VS BOT');
  practiceBtn.type = 'button';
  practiceBtn.onclick = () => {
    closeDemo();
    if (!S) send({ type: 'create', name: myName(), bot: true, settings: hostSettings });
  };
  const replayBtn = el('button', 'btn-plato btn-blue', '🔄 REPLAY DEMO');
  replayBtn.type = 'button';
  replayBtn.onclick = openDemo;
  btns.append(practiceBtn, replayBtn);
  box.append(btns);
  stage.append(box);
}

$('btn-open-demo').onclick = openDemo;
$('btn-tut-start-demo').onclick = openDemo;
$('btn-demo-close').onclick = closeDemo;
$('demo-modal').onclick = e => { if (e.target === $('demo-modal')) closeDemo(); };

/* ---------- Credits & Attributions Modal ---------- */
function openCredits() {
  sfx.tap();
  $('menu-modal').classList.add('hidden');
  $('credits-modal').classList.remove('hidden');
}
function closeCredits() {
  sfx.tap();
  $('credits-modal').classList.add('hidden');
}
$('btn-splash-credits').onclick = openCredits;
$('btn-menu-credits').onclick = openCredits;
$('btn-credits-close').onclick = closeCredits;
$('btn-credits-done').onclick = closeCredits;
$('credits-modal').onclick = e => { if (e.target === $('credits-modal')) closeCredits(); };
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('demo-modal').classList.contains('hidden')) closeDemo();
    if (!$('tutorial-modal').classList.contains('hidden')) closeTutorial();
    if (!$('qr-modal').classList.contains('hidden')) closeQrModal();
    if (!$('over-cinematic').classList.contains('hidden')) hideOverCinematic();
    if (!$('credits-modal').classList.contains('hidden')) closeCredits();
    if (!$('release-modal').classList.contains('hidden')) closeReleaseModal();
  }
});

/* ---------- Latest Release Modal & In-Place Updater ---------- */
let latestUpdateInfo = null;
let updatingNow = false;

function openReleaseModal() {
  sfx.tap();
  $('release-modal').classList.remove('hidden');
  checkHomeUpdate(false);
}
function closeReleaseModal() {
  sfx.tap();
  $('release-modal').classList.add('hidden');
}
$('btn-open-release').onclick = openReleaseModal;
$('btn-rel-close').onclick = closeReleaseModal;
$('btn-rel-done').onclick = closeReleaseModal;
$('release-modal').onclick = e => { if (e.target === $('release-modal')) closeReleaseModal(); };

function syncUpdateUI(info) {
  const badge = $('home-version-badge');
  const relTitle = $('rel-title');
  const relPill = $('rel-pill');
  const relNotes = $('rel-notes');
  const relBtn = $('btn-rel-update');
  const relLink = $('btn-github-releases');

  const cur = info && info.currentVersion ? `v${info.currentVersion}` : 'v1.0.0';
  if (relLink) {
    relLink.href = 'https://github.com/AvalonSaberr/Grammar-Battleships';
  }

  if (info && info.ok && info.updateAvailable) {
    if (badge) badge.textContent = `${cur} → v${info.latestVersion} available!`;
    if (relTitle) relTitle.textContent = info.releaseName || `Release v${info.latestVersion}`;
    if (relPill) {
      relPill.textContent = `${cur} → v${info.latestVersion}`;
      relPill.classList.add('has-update');
    }
    if (relNotes) {
      relNotes.textContent = info.releaseNotes || `Version ${info.latestVersion} is ready to install in-place (keeps your setup & Question Decks).`;
    }
    if (relBtn) {
      relBtn.classList.remove('btn-blue');
      relBtn.classList.add('btn-green');
      relBtn.textContent = info.canSelfUpdate ? `⬆️ INSTALL v${info.latestVersion}` : '⬇️ OPEN RELEASE';
    }
  } else if (info && info.ok) {
    if (badge) badge.textContent = `${cur} · Up to date`;
    if (relTitle) relTitle.textContent = info.releaseName || `Grammar: Battleships ${cur}`;
    if (relPill) {
      relPill.textContent = `${cur} · Up to date`;
      relPill.classList.remove('has-update');
    }
    if (relNotes) {
      relNotes.textContent = info.releaseNotes || `You are running the latest version (${cur}).`;
    }
    if (relBtn) {
      relBtn.classList.remove('btn-green');
      relBtn.classList.add('btn-blue');
      relBtn.textContent = '🔄 CHECK FOR UPDATES';
    }
  } else {
    const errText = info && info.repoNotFound
      ? 'No public GitHub release found yet. Make sure the repository is Public and a Release is published.'
      : 'Could not reach GitHub right now. Check your internet connection or open the GitHub Releases page directly.';
    if (badge) badge.textContent = `${cur} · GitHub`;
    if (relTitle) relTitle.textContent = `Grammar: Battleships ${cur}`;
    if (relPill) {
      relPill.textContent = cur;
      relPill.classList.remove('has-update');
    }
    if (relNotes) relNotes.textContent = errText;
    if (relBtn) {
      relBtn.classList.remove('btn-green');
      relBtn.classList.add('btn-blue');
      relBtn.textContent = '🔄 CHECK FOR UPDATES';
    }
  }
}

async function checkHomeUpdate(manual = false) {
  const relBtn = $('btn-rel-update');
  if (!relBtn) return;
  if (manual) {
    relBtn.disabled = true;
    relBtn.textContent = '⏳ CHECKING…';
  }
  try {
    const res = await fetch('/api/update-check', { cache: 'no-store' });
    const info = await res.json();
    latestUpdateInfo = info;
    syncUpdateUI(info);
    if (manual) {
      if (info.ok && info.updateAvailable) toast(`✨ Update v${info.latestVersion} available!`);
      else if (info.ok) toast(`✅ You're on the latest version (v${info.currentVersion})!`);
      else if (info.repoNotFound) toast('No public release published on GitHub yet.');
      else toast('Could not reach GitHub right now.');
    }
  } catch {
    syncUpdateUI(null);
    if (manual) toast('Could not check for updates.');
  } finally {
    if (!updatingNow) relBtn.disabled = false;
  }
}

async function handleUpdateButton() {
  sfx.tap();
  if (updatingNow) return;
  const info = latestUpdateInfo;
  if (!info || !info.updateAvailable) {
    await checkHomeUpdate(true);
    return;
  }
  if (!info.canSelfUpdate) {
    window.open('https://github.com/AvalonSaberr/Grammar-Battleships', '_blank', 'noopener,noreferrer');
    return;
  }
  const relBtn = $('btn-rel-update');
  const badge = $('home-version-badge');
  const relNotes = $('rel-notes');
  updatingNow = true;
  if (relBtn) { relBtn.disabled = true; relBtn.textContent = '⏳ UPDATING…'; }
  if (badge) badge.textContent = 'Downloading & applying update in-place…';
  if (relNotes) relNotes.textContent = 'Downloading & applying update in-place (keeping your setup and Question Decks)…';
  try {
    const res = await fetch('/api/update', { method: 'POST' });
    const data = await res.json();
    if (data.ok && data.updated) {
      sfx.correct();
      toast(`✅ Updated to v${data.currentVersion}! Reloading…`);
      if (badge) badge.textContent = data.message + ' Reloading…';
      if (relNotes) relNotes.textContent = data.message + ' Reloading…';
      setTimeout(() => location.reload(), 1600);
    } else if (data.ok) {
      toast(data.message || 'Already up to date!');
      await checkHomeUpdate(false);
    } else {
      sfx.bad();
      toast('Update failed: ' + (data.error || 'Unknown error'));
      if (badge) badge.textContent = 'Update failed — try update.bat or GitHub Releases.';
      if (relNotes) relNotes.textContent = 'Update failed: ' + (data.error || 'Unknown error');
    }
  } catch {
    sfx.bad();
    toast('Update failed — try update.bat or GitHub Releases.');
  } finally {
    updatingNow = false;
    if (relBtn) relBtn.disabled = false;
  }
}
$('btn-rel-update').onclick = handleUpdateButton;
checkHomeUpdate(false);

function renderMenuLog() {
  const box = $('menu-log'); box.innerHTML = '';
  (L.log.length ? L.log.slice(-25) : ['No events yet.']).forEach(t => box.append(el('div', null, t)));
  box.scrollTop = box.scrollHeight;
}

$('chat-form').onsubmit = e => {
  e.preventDefault();
  const inp = $('chat-input'), text = inp.value.trim();
  if (!text) return;
  send({ type: 'chat', text });
  inp.value = ''; $('quick-chat-tray').classList.add('hidden');
};
$('btn-quick-chat').onclick = () => $('quick-chat-tray').classList.toggle('hidden');
$('quick-chat-tray').querySelectorAll('button').forEach(b => {
  b.onclick = () => { send({ type: 'chat', text: b.dataset.msg }); $('quick-chat-tray').classList.add('hidden'); };
});

/* ---------- Clean Plato VS Header ---------- */
function renderPlatoHeader() {
  if (!S) return;
  const oppIdx = 1 - S.you;
  const oppName = S.names[oppIdx] || 'Waiting…';
  const meName = S.names[S.you] || 'You';
  $('hdr-room-code').textContent = S.isBotMatch ? 'PRACTICE' : `ROOM ${S.code}`;

  const isOver = S.phase === 'over';
  const meWon = isOver && S.winner === S.you;
  const oppWon = isOver && S.winner === oppIdx;

  const myTurnNow = (S.phase === 'setup' && !S.setup.meReady) || (S.phase === 'battle' && S.current === S.you);
  const oppTurnNow = (S.phase === 'battle' && S.current === oppIdx);

  $('slot-me').classList.toggle('active', myTurnNow);
  $('slot-opp').classList.toggle('active', oppTurnNow);
  $('slot-me').classList.toggle('plate-winner', meWon);
  $('slot-me').classList.toggle('plate-defeated', oppWon);
  $('slot-opp').classList.toggle('plate-winner', oppWon);
  $('slot-opp').classList.toggle('plate-defeated', meWon);

  const lblOpp = $('lbl-opp'), lblMe = $('lbl-me');
  lblOpp.innerHTML = ''; lblMe.innerHTML = '';
  if (S.names[oppIdx]) lblOpp.append(el('span', 'online-dot' + (S.oppConnected ? '' : ' off')));
  lblOpp.append(document.createTextNode(oppName));
  lblMe.append(el('span', 'online-dot'), document.createTextNode(meName));

  if (isOver) {
    $('turn-me').classList.remove('hidden');
    $('turn-opp').classList.remove('hidden');
    $('turn-me').textContent = meWon ? '👑 Winner' : '💥 Defeated';
    $('turn-opp').textContent = oppWon ? '👑 Winner' : '💥 Defeated';
  } else {
    $('turn-opp').classList.toggle('hidden', !oppTurnNow);
    $('turn-opp').textContent = `${oppName}'s Turn`;
    $('turn-me').classList.toggle('hidden', !myTurnNow);
    $('turn-me').textContent = S.phase === 'setup' ? 'Place Fleet' : 'Your Turn';
  }
}

/* ---------- master render ---------- */
const isMyTurn = () => S && S.current === S.you;
const activeFleet = () => (S && S.fleet && S.fleet.length ? S.fleet : FLEET);

function render() {
  if (!S) return;
  renderPlatoHeader();
  renderTurnTimer();
  switch (S.phase) {
    case 'lobby':
      if (L.screen !== 'lobby') go('lobby');
      $('lobby-code').textContent = S.code;
      syncLobbyLink();
      $('lobby-settings-summary').textContent = `⚙️ ${formatSettingsSummary(S.settings)}`;
      $('btn-lobby-settings').classList.toggle('hidden', !S.isHost);
      break;
    case 'setup':
      if (L.screen !== 'setup') enterSetup();
      renderSetup();
      break;
    case 'coin':
      if (L.screen !== 'coin') { L.coinFlipPlayed = false; L.log = []; resetExplainState(); L.note = ''; go('coin'); }
      renderCoin();
      break;
    case 'battle':
      if (L.screen !== 'turn') { lastEnemySig = lastOwnSig = lastFleetSig = ''; go('turn'); L.qKey = null; L.weapon = 'shot'; L.mapTab = 'enemy'; }
      renderBattle();
      break;
    case 'over':
      renderOver();
      break;
  }
}

/* ---------- High-Performance Plato 10x10 Ocean Grid Renderer ---------- */
function renderOceanGrid(container, opts) {
  container.innerHTML = '';
  container._painted = [];
  const cellsLayer = el('div', 'cells-layer');
  const shipsLayer = el('div', 'ships-layer');
  const markersLayer = el('div', 'markers-layer');

  const cellEls = [];
  const fxMap = new Map();
  (opts.fxCells || []).forEach(x => fxMap.set(`${x.r},${x.c}`, x.hit));

  const scanSet = new Set();
  const radarPin = new Map();
  (opts.scans || []).forEach(s => {
    area3x3(s.r, s.c).forEach(([a, b]) => scanSet.add(`${a},${b}`));
    radarPin.set(`${s.r},${s.c}`, s.n);
  });

  const scoutSet = new Set();
  const scoutPin = new Map();
  (opts.scouts || []).forEach(sc => {
    cross5(sc.r, sc.c).forEach(([a, b]) => scoutSet.add(`${a},${b}`));
    scoutPin.set(`${sc.r},${sc.c}`, sc.found);
  });

  const cFrag = document.createDocumentFragment();
  const mFrag = document.createDocumentFragment();
  for (let r = 0; r < SIZE; r++) {
    cellEls[r] = [];
    for (let c = 0; c < SIZE; c++) {
      const cell = el('div', 'g-cell');
      cell.dataset.r = String(r);
      cell.dataset.c = String(c);
      const mCell = el('div', 'm-cell');
      const v = opts.grid ? opts.grid[r][c] : null;
      const isShot = opts.isEnemy ? v !== 0 : (v && v.shot);
      const isHit = opts.isEnemy ? v === 2 : (v && v.shot && v.ship !== null);
      const key = `${r},${c}`;

      if (isShot) cell.classList.add('shot');
      if (scanSet.has(key)) cell.classList.add('scan-zone');
      if (scoutSet.has(key)) cell.classList.add('clue-zone');
      if (radarPin.has(key)) cell.classList.add('radar-center');
      if (scoutPin.has(key)) cell.classList.add('clue-center');

      if (isShot) mCell.append(el('div', isHit ? 'hit-mark' : 'miss-x'));
      if (fxMap.has(key)) mCell.append(el('div', fxMap.get(key) ? 'fx-boom' : 'fx-splash'));
      if (radarPin.has(key)) {
        const pin = el('div', 'radar-pin', `📡${radarPin.get(key)}`);
        pin.title = `Radar placed at ${LETTERS[c]}${r + 1}: ${radarPin.get(key)} hidden ship square(s) in 3×3`;
        mCell.append(pin);
      }
      if (scoutPin.has(key)) {
        const found = scoutPin.get(key);
        const pin = el('div', 'clue-pin' + (found ? ' found' : ' clear'), found ? '🔎!' : '🔎✓');
        pin.title = `Scout placed at ${LETTERS[c]}${r + 1}: ${found ? 'Ship detected in 5-cell + cross' : 'All clear in 5-cell + cross'}`;
        mCell.append(pin);
      }

      cellEls[r][c] = cell;
      cFrag.append(cell);
      mFrag.append(mCell);
    }
  }
  cellsLayer.append(cFrag);
  markersLayer.append(mFrag);

  // Single delegated handlers instead of 200 per-cell closures
  if (opts.onCellClick) {
    cellsLayer.onclick = e => {
      const cell = e.target.closest('.g-cell');
      if (cell) opts.onCellClick(Number(cell.dataset.r), Number(cell.dataset.c));
    };
  }
  if (opts.onCellHover) {
    let lastKey = '';
    cellsLayer.onpointermove = e => {
      if (e.pointerType === 'touch') return;
      const cell = e.target.closest('.g-cell');
      if (!cell) return;
      const key = cell.dataset.r + ',' + cell.dataset.c;
      if (key === lastKey) return;
      lastKey = key;
      opts.onCellHover(Number(cell.dataset.r), Number(cell.dataset.c));
    };
    container.onpointerleave = e => {
      if (e && e.pointerType === 'touch') return;
      lastKey = '';
      if (opts.onLeave) opts.onLeave();
    };
  } else {
    container.onpointerleave = opts.onLeave || null;
  }

  const fleet = opts.fleet || activeFleet();
  (opts.ships || []).forEach(s => {
    if (!s) return;
    const spec = fleet[s.id];
    if (!spec) return;
    const { cols, rows } = shipDims(spec, s.horiz);
    const isJustSunk = !!(s.sunk && opts.justSunkIds && opts.justSunkIds.includes(s.id));
    const isSelected = !!(opts.draggable && opts.selectedShipId === s.id);
    const piece = el('div', 'ship-piece' + (s.sunk ? ' sunk-ship' : '') + (isJustSunk ? ' just-sunk' : '') + (isSelected ? ' selected-ship' : ''));
    piece.dataset.shipId = String(s.id);
    piece.style.left = `${s.c * 10}%`;
    piece.style.top = `${s.r * 10}%`;
    piece.style.width = `${cols * 10}%`;
    piece.style.height = `${rows * 10}%`;
    piece.innerHTML = shipSvg(spec.kind, s.horiz);
    if (opts.draggable && opts.onShipPointerDown) {
      piece.addEventListener('pointerdown', e => opts.onShipPointerDown(e, s.id, piece, cellEls));
    }
    shipsLayer.append(piece);
  });

  if (opts.rowClues) {
    Object.entries(opts.rowClues).forEach(([r, n]) => {
      const b = el('div', 'clue-edge', String(n));
      b.style.left = '-12px'; b.style.top = `calc(${Number(r) * 10}% + 5% - 12px)`;
      container.append(b);
    });
  }
  if (opts.colClues) {
    Object.entries(opts.colClues).forEach(([c, n]) => {
      const b = el('div', 'clue-edge', String(n));
      b.style.top = '-12px'; b.style.left = `calc(${Number(c) * 10}% + 5% - 12px)`;
      container.append(b);
    });
  }

  container.append(cellsLayer, shipsLayer, markersLayer);
  container._cells = cellEls;
  return cellEls;
}

// O(k) dirty-cell highlight (only touches previously painted cells instead of all 100)
function paintCells(container, cellEls, list, cls) {
  const prev = container._painted || [];
  for (let i = 0; i < prev.length; i++) prev[i].classList.remove('aim', 'pv-ok', 'pv-bad');
  const next = [];
  for (let i = 0; i < list.length; i++) {
    const [r, c] = list[i];
    if (inBounds(r, c)) {
      const cell = cellEls[r][c];
      cell.classList.add(cls);
      next.push(cell);
    }
  }
  container._painted = next;
}

/* ---------- Placement Screen ---------- */
function canPlaceLocal(ships, ignoreId, spec, r, c, horiz) {
  const fleet = activeFleet();
  const cells = shipCells(spec, r, c, horiz);
  if (!cells.every(([a, b]) => inBounds(a, b))) return false;
  const occ = new Set();
  ships.forEach(s => {
    if (s.id === ignoreId) return;
    const sp = fleet[s.id];
    if (sp) shipCells(sp, s.r, s.c, s.horiz).forEach(([a, b]) => occ.add(`${a},${b}`));
  });
  return cells.every(([a, b]) => !occ.has(`${a},${b}`));
}

function generateRandomLocal() {
  const fleet = activeFleet();
  const ordered = fleet.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h));
  for (let attempt = 0; attempt < 250; attempt++) {
    const out = [];
    let ok = true;
    for (const spec of ordered) {
      let fit = false;
      for (let t = 0; t < 200; t++) {
        const horiz = Math.random() < 0.5;
        const { cols, rows } = shipDims(spec, horiz);
        const r = rnd(SIZE - rows + 1), c = rnd(SIZE - cols + 1);
        if (canPlaceLocal(out, -1, spec, r, c, horiz)) {
          out.push({ id: spec.id, r, c, horiz });
          fit = true; break;
        }
      }
      if (!fit) { ok = false; break; }
    }
    if (ok) return out.sort((a, b) => a.id - b.id);
  }
  return [];
}

function enterSetup() {
  L.plShips = generateRandomLocal();
  L.selectedShipId = L.plShips.length ? L.plShips[0].id : 0;
  L.sent = false;
  if (L.deckId !== 'placeholder' && !decks.some(d => d.id === L.deckId)) {
    L.deckId = decks.length ? decks[0].id : 'placeholder';
  }
  go('setup');
  renderSetupDecks();
}

function renderSetupDecks() {
  const oppName = S && S.names[1 - S.you] ? S.names[1 - S.you] : 'opponent';
  $('setup-deck-label').textContent = S && S.isBotMatch
    ? 'QUESTION DECK FOR PRACTICE'
    : `QUESTION DECK FOR ${oppName.toUpperCase()}`;
  const wrap = $('setup-deck-cards'); wrap.innerHTML = '';

  const list = decks.length
    ? decks
    : [{ id: 'placeholder', name: 'Placeholder Mode (Shuffled Types)', author: 'Built-in', count: 0 }];
  if (!list.some(d => d.id === L.deckId)) L.deckId = list[0].id;

  list.forEach(d => {
    const row = el('div', 'deck-pick-wrap');
    const btn = el('button', 'deck-pick-item' + (d.id === L.deckId ? ' selected' : ''));
    btn.type = 'button';
    const left = el('div');
    left.append(
      el('span', 'deck-pick-name', (d.id === 'placeholder' ? '🧪 ' : '📚 ') + d.name),
      el('span', 'deck-pick-sub', d.id === 'placeholder' ? 'No Question Decks published yet' : `by ${d.author || 'Community'} · Shuffled question types`)
    );
    const pill = el('span', 'deck-count-pill' + (d.count ? '' : ' empty'), d.count ? `${d.count} Qs` : 'Placeholder');
    btn.append(left, pill);
    btn.onclick = () => { L.deckId = d.id; sfx.tap(); renderSetupDecks(); };
    row.append(btn);
    if (d.id !== 'placeholder') {
      const viewBtn = el('button', 'btn-view-deck', '👁 Cards');
      viewBtn.type = 'button';
      viewBtn.title = 'View all questions on this card deck';
      viewBtn.onclick = () => { sfx.tap(); send({ type: 'viewDeck', id: d.id }); };
      row.append(viewBtn);
    }
    wrap.append(row);
  });
}

function syncSetupRotateBar(locked) {
  const bar = $('setup-rotate-bar');
  if (!bar) return;
  bar.classList.toggle('hidden', !!locked);
  if (locked) return;
  const fleet = activeFleet();
  if (!L.plShips.some(s => s.id === L.selectedShipId)) {
    L.selectedShipId = L.plShips.length ? L.plShips[0].id : 0;
  }
  const ship = L.plShips.find(s => s.id === L.selectedShipId);
  const spec = ship ? fleet[ship.id] : null;
  const btn = $('btn-rotate-ship');
  if (btn && spec) {
    btn.textContent = `🔄 ROTATE ${spec.name.toUpperCase()} (${ship.horiz ? '↔' : '↕'})`;
  }
}

function renderSetup() {
  const fleet = activeFleet();
  if (L.plShips.length !== fleet.length) {
    L.plShips = generateRandomLocal();
    L.selectedShipId = L.plShips.length ? L.plShips[0].id : 0;
  }
  const totalCells = fleet.reduce((sum, sp) => sum + sp.w * sp.h, 0);
  $('setup-fleet-pill').textContent = `${fleet.length} SHIP${fleet.length === 1 ? '' : 'S'} · ${totalCells} SQUARES`;
  $('setup-rules-pill').textContent = `⚙️ ${formatSettingsSummary(S.settings)}`;

  const locked = S.setup.meReady || L.sent;
  const oppName = S.names[1 - S.you] || 'opponent';
  $('setup-hint').classList.toggle('hidden', locked);
  $('setup-deck-box').classList.toggle('hidden', locked);
  $('setup-actions').classList.toggle('hidden', locked);
  $('setup-wait').classList.toggle('hidden', !locked);
  syncSetupRotateBar(locked);
  if (locked) {
    $('setup-wait-text').textContent = `Waiting for ${oppName} to ready up…`;
    renderOceanGrid($('place-board'), { grid: S.me.grid, ships: S.me.ships, isEnemy: false, draggable: false });
    return;
  }
  renderSetupDecks();
  renderOceanGrid($('place-board'), {
    grid: null, ships: L.plShips, isEnemy: false, draggable: true,
    selectedShipId: L.selectedShipId,
    onShipPointerDown: startShipDrag
  });
}

function tryRotateShip(id, pieceEl = null) {
  const ship = L.plShips.find(s => s.id === id);
  if (!ship) return;
  const spec = activeFleet()[id];
  if (!spec) return;
  L.selectedShipId = id;
  const nextHoriz = !ship.horiz;
  const curD = shipDims(spec, ship.horiz);
  const nxtD = shipDims(spec, nextHoriz);
  const baseR = Math.round(ship.r + (curD.rows - nxtD.rows) / 2);
  const baseC = Math.round(ship.c + (curD.cols - nxtD.cols) / 2);
  const offsets = [
    [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0],
    [0, -2], [0, 2], [-2, 0], [2, 0], [-1, -1], [-1, 1], [1, -1], [1, 1],
    [0, -3], [0, 3], [-3, 0], [3, 0]
  ];
  for (const [dr, dc] of offsets) {
    const r = Math.max(0, Math.min(SIZE - nxtD.rows, baseR + dr));
    const c = Math.max(0, Math.min(SIZE - nxtD.cols, baseC + dc));
    if (canPlaceLocal(L.plShips, id, spec, r, c, nextHoriz)) {
      ship.r = r; ship.c = c; ship.horiz = nextHoriz;
      sfx.rotate(); renderSetup(); return;
    }
  }
  sfx.bad();
  const targetEl = pieceEl || document.querySelector(`#place-board .ship-piece[data-ship-id="${id}"]`);
  if (targetEl) {
    targetEl.classList.remove('shake'); void targetEl.offsetWidth; targetEl.classList.add('shake');
  }
  toast('No room to rotate here — drag the ship to open water first.');
}

$('btn-rotate-ship').onclick = () => {
  if (!S || S.phase !== 'setup' || S.setup.meReady || L.sent) return;
  tryRotateShip(L.selectedShipId);
};

function startShipDrag(e, id, pieceEl, cellEls) {
  if (S.setup.meReady || L.sent) return;
  e.preventDefault();
  const board = $('place-board');
  const rect = board.getBoundingClientRect();
  const cellPx = rect.width / SIZE;
  const ship = L.plShips.find(s => s.id === id);
  const spec = activeFleet()[id];
  if (!ship || !spec) return;
  const { cols, rows } = shipDims(spec, ship.horiz);

  L.selectedShipId = id;
  board.querySelectorAll('.ship-piece.selected-ship').forEach(elP => elP.classList.remove('selected-ship'));
  pieceEl.classList.add('selected-ship');
  syncSetupRotateBar(false);

  const activePid = e.pointerId;
  const startX = e.clientX, startY = e.clientY;
  const startTime = performance.now();
  const dragThreshold = e.pointerType === 'touch' ? 14 : 7;
  const origLeftPx = ship.c * cellPx;
  const origTopPx = ship.r * cellPx;
  let moved = false, targetR = ship.r, targetC = ship.c, lastR = -99, lastC = -99, valid = true;

  try { pieceEl.setPointerCapture(activePid); } catch {}

  function onMove(ev) {
    if (ev.pointerId !== activePid) return;
    const dx = ev.clientX - startX, dy = ev.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > dragThreshold) { moved = true; pieceEl.classList.add('dragging'); }
    if (!moved) return;
    // GPU-composited transform (zero layout thrash during drag)
    pieceEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`;
    targetC = Math.round((origLeftPx + dx) / cellPx);
    targetR = Math.round((origTopPx + dy) / cellPx);
    if (targetR !== lastR || targetC !== lastC) {
      lastR = targetR; lastC = targetC;
      valid = canPlaceLocal(L.plShips, id, spec, targetR, targetC, ship.horiz);
      paintCells(board, cellEls, shipCells(spec, targetR, targetC, ship.horiz), valid ? 'pv-ok' : 'pv-bad');
    }
  }

  function finish(ev, cancelled) {
    if (ev && ev.pointerId !== activePid) return;
    pieceEl.removeEventListener('pointermove', onMove);
    pieceEl.removeEventListener('pointerup', onUp);
    pieceEl.removeEventListener('pointercancel', onCancel);
    try { if (pieceEl.hasPointerCapture(activePid)) pieceEl.releasePointerCapture(activePid); } catch {}
    pieceEl.classList.remove('dragging');
    pieceEl.style.transform = '';
    paintCells(board, cellEls, [], 'pv-ok');
    if (cancelled) { renderSetup(); return; }
    const elapsed = performance.now() - startTime;
    // Quick tap or tiny finger wiggle on the same grid cell rotates the ship reliably on iOS/Android
    if (!moved || (targetR === ship.r && targetC === ship.c && elapsed < 320)) {
      tryRotateShip(id, pieceEl);
      return;
    }
    if (valid) {
      ship.r = Math.max(0, Math.min(SIZE - rows, targetR));
      ship.c = Math.max(0, Math.min(SIZE - cols, targetC));
      sfx.tap();
    } else sfx.bad();
    renderSetup();
  }
  const onUp = ev => finish(ev, false);
  const onCancel = ev => finish(ev, true);
  pieceEl.addEventListener('pointermove', onMove);
  pieceEl.addEventListener('pointerup', onUp);
  pieceEl.addEventListener('pointercancel', onCancel);
}

$('btn-random').onclick = () => {
  if (S.setup.meReady || L.sent) return;
  L.plShips = generateRandomLocal(); sfx.rotate(); renderSetup();
};
$('btn-ready').onclick = () => {
  if (S.setup.meReady || L.sent) return;
  sfx.tap();
  send({ type: 'ready', deckId: L.deckId || 'placeholder', ships: L.plShips });
  L.sent = true; renderSetup();
};

/* ---------- Interactive Heads or Tails Coin Flip ---------- */
$('btn-pick-heads').onclick = () => {
  $('btn-pick-heads').disabled = true; $('btn-pick-tails').disabled = true;
  sfx.tap(); send({ type: 'coinCall', side: 'heads' });
};
$('btn-pick-tails').onclick = () => {
  $('btn-pick-heads').disabled = true; $('btn-pick-tails').disabled = true;
  sfx.tap(); send({ type: 'coinCall', side: 'tails' });
};

function renderCoin() {
  const c = S.coin;
  if (!c) return;
  const iAmCaller = c.caller === S.you;
  const callerName = S.names[c.caller] || 'Player';
  const disc = $('coin-disc');
  const choices = $('coin-choices');

  if (!c.call) {
    disc.classList.remove('spinning');
    $('coin-face-icon').textContent = '🪙';
    $('coin-face-text').textContent = 'FLIP';
    $('coin-result').textContent = '';
    if (iAmCaller) {
      $('coin-title').textContent = 'Choose Heads or Tails!';
      $('coin-prompt').textContent = 'Win the coin flip to take the very first turn.';
      choices.classList.remove('hidden');
      $('btn-pick-heads').disabled = false;
      $('btn-pick-tails').disabled = false;
    } else {
      $('coin-title').textContent = 'Coin Flip!';
      $('coin-prompt').textContent = `Waiting for ${callerName} to choose Heads or Tails…`;
      choices.classList.add('hidden');
    }
    return;
  }

  // Coin was called! Spin and reveal result
  choices.classList.add('hidden');
  $('coin-title').textContent = `${iAmCaller ? 'You' : callerName} called ${c.call.toUpperCase()}!`;
  $('coin-prompt').textContent = 'Flipping the coin…';

  if (!L.coinFlipPlayed) {
    L.coinFlipPlayed = true;
    sfx.coin();
    disc.classList.remove('spinning'); void disc.offsetWidth; disc.classList.add('spinning');
    $('coin-result').textContent = '';
    setTimeout(() => {
      if (!S || !S.coin || !S.coin.result) return;
      const isHeads = S.coin.result === 'heads';
      $('coin-face-icon').textContent = isHeads ? '👑' : '⚓';
      $('coin-face-text').textContent = isHeads ? 'HEADS' : 'TAILS';
      const winName = S.coin.winner === S.you ? 'You go first!' : `${S.names[S.coin.winner]} goes first!`;
      $('coin-prompt').textContent = `It landed on ${S.coin.result.toUpperCase()}!`;
      $('coin-result').textContent = `${isHeads ? '👑' : '⚓'} ${winName}`;
      if (S.coin.winner === S.you) sfx.correct();
    }, 1350);
  }
}

/* ---------- Battle Screen (Left Question Cards + Right Map & Ship Pics + Bottom Card Inventory) ---------- */
function toggleTorpedoDir() {
  L.torpHoriz = !L.torpHoriz;
  sfx.rotate();
  syncTorpedoBtn();
  // If the player is currently previewing a touch target, rotate the live preview on that cell!
  if (pendingAimCoord && isRotatableWeapon(L.weapon)) {
    const { r, c } = pendingAimCoord;
    pendingAim = `${L.weapon}:${r},${c}:${L.torpHoriz ? 1 : 0}`;
    const enemyEl = $('board-enemy');
    if (enemyEl && enemyEl._cells) paintCells(enemyEl, enemyEl._cells, previewTargets(r, c), 'aim');
  } else {
    clearPendingAim();
  }
}
function syncTorpedoBtn() {
  const aiming = isMyTurn() && S && S.turnPhase === 'aim';
  const show = aiming && isRotatableWeapon(L.weapon);
  const wName = L.weapon === 'airstrike' ? 'Airstrike' : 'Torpedo';
  const dirLabel = L.weapon === 'airstrike'
    ? (L.torpHoriz ? '↔ Full Row' : '↕ Full Column')
    : (L.torpHoriz ? '↔ Horizontal' : '↕ Vertical');

  const b = $('btn-torp-dir');
  if (b) {
    b.classList.toggle('hidden', !show);
    b.textContent = `🔄 ${wName}: ${dirLabel}`;
  }
  const mapBar = $('map-rotate-bar');
  const mapBtn = $('btn-map-rotate');
  if (mapBar && mapBtn) {
    mapBar.classList.toggle('hidden', !show);
    mapBtn.textContent = `🔄 ROTATE ${wName.toUpperCase()}: ${dirLabel.toUpperCase()}`;
  }
}
$('btn-torp-dir').onclick = toggleTorpedoDir;
$('btn-map-rotate').onclick = toggleTorpedoDir;
document.addEventListener('keydown', e => {
  if ((e.key === 'r' || e.key === 'R') && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    if (L.screen === 'turn' && isRotatableWeapon(L.weapon)) {
      toggleTorpedoDir();
    } else if (L.screen === 'setup' && S && !S.setup.meReady && !L.sent) {
      tryRotateShip(L.selectedShipId);
    }
  }
});

$('tab-enemy-map').onclick = () => { L.mapTab = 'enemy'; sfx.tap(); syncMapTabs(); };
$('tab-own-map').onclick = () => { L.mapTab = 'own'; sfx.tap(); $('tab-own-map').classList.remove('flash-hit'); syncMapTabs(); };

function syncMapTabs() {
  const isEnemy = L.mapTab === 'enemy';
  $('tab-enemy-map').classList.toggle('active', isEnemy);
  $('tab-own-map').classList.toggle('active', !isEnemy);
  $('view-enemy-map').classList.toggle('hidden', !isEnemy);
  $('view-own-map').classList.toggle('hidden', isEnemy);
  if (!isEnemy) $('target-readout').textContent = 'YOUR FLEET';
  if (S && S.phase === 'battle') renderTurnNavigation();
}

function fmtClock(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let lastTickKey = '';
function renderTurnTimer() {
  const now = nowServer();
  const elapsedBox = $('battle-elapsed-box');
  const elapsedTimeEl = $('battle-elapsed-time');
  const hasBattleClock = !!(S && S.battleStartedAt && S.phase === 'battle');
  const elapsedStr = hasBattleClock ? fmtClock((S.battleEndedAt || now) - S.battleStartedAt) : '00:00';

  if (elapsedBox && elapsedTimeEl) {
    elapsedBox.classList.toggle('hidden', !hasBattleClock);
    elapsedTimeEl.textContent = elapsedStr;
  }

  const pill = $('turn-timer');
  const bar = $('turn-timer-bar');
  if (!S || S.phase !== 'battle' || !S.turnDeadline) {
    if (pill) pill.classList.add('hidden');
    if (bar) bar.classList.add('hidden');
    return;
  }

  const remMs = Math.max(0, S.turnDeadline - now);
  const left = Math.ceil(remMs / 1000);
  const totalMs = Math.max(1000, (S.turnDuration || 30) * 1000);
  const ratio = Math.max(0, Math.min(1, remMs / totalMs));
  const warn = left <= 12 && left > 7;
  const urgent = left <= 7;

  if (pill) {
    pill.classList.remove('hidden');
    pill.classList.toggle('urgent', urgent);
    pill.textContent = `⏱ ${left}s`;
  }
  if (bar) {
    bar.classList.remove('hidden');
    bar.classList.toggle('warn', warn);
    bar.classList.toggle('urgent', urgent);
    const mine = isMyTurn();
    const act = S.turnPhase === 'aim' ? 'AIM & FIRE' : 'ANSWER QUESTION';
    $('ttb-label').textContent = mine
      ? `⏱ YOUR TURN — ${act}`
      : `⏳ ${(S.names[S.current] || 'OPPONENT').toUpperCase()}'S TURN`;
    $('ttb-time').textContent = `${left}s`;
    $('ttb-fill').style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  if (isMyTurn() && left > 0 && left <= 5) {
    const key = `${S.turnDeadline}:${left}`;
    if (key !== lastTickKey) {
      lastTickKey = key;
      sfx.tick();
    }
  }
}
setInterval(renderTurnTimer, 200);

let lastMobileFocusKey = '';
function syncMobilePhaseScroll() {
  if (!S || S.phase !== 'battle' || window.innerWidth > 960) return;
  const focusKey = `${S.current}:${S.turnPhase}:${S.question ? S.question.id : 0}`;
  if (focusKey === lastMobileFocusKey) return;
  lastMobileFocusKey = focusKey;
  if (isMyTurn() && S.turnPhase === 'aim') {
    $('map-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (isMyTurn() && S.turnPhase === 'question') {
    $('quiz-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderTurnNavigation() {
  const bar = $('turn-nav-bar');
  if (!bar || !S || S.phase !== 'battle') {
    if (bar) bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden', 'phase-answer', 'phase-aim', 'phase-wait');

  const mine = isMyTurn();
  const answering = mine && S.turnPhase === 'question';
  const aiming = mine && S.turnPhase === 'aim';
  const isMobile = window.innerWidth <= 960;
  const inv = (S.me && S.me.inv) || {};
  const puRules = (S.settings && S.settings.powerups) || {};
  const usablePowerups = ['scout', 'radar', 'torpedo', 'missile', 'airstrike']
    .reduce((sum, k) => sum + (puRules[k] === false ? 0 : (inv[k] || 0)), 0);

  const arrow = $('tn-arrow');
  const msg = $('tn-msg');
  const s1 = $('tn-step-1');
  const s2 = $('tn-step-2');
  const puChip = $('tn-pu-chip');

  s1.classList.remove('active', 'done');
  s2.classList.remove('active', 'done');

  if (answering) {
    bar.classList.add('phase-answer');
    arrow.textContent = isMobile ? '⬇' : '⬅';
    msg.textContent = isMobile
      ? 'YOUR TURN — Answer the Question Card below!'
      : 'YOUR TURN — Answer the Question Card on the left!';
    s1.classList.add('active');
    puChip.classList.add('hidden');
  } else if (aiming) {
    bar.classList.add('phase-aim');
    arrow.textContent = '⬇';
    msg.textContent = L.mapTab !== 'enemy'
      ? 'WEAPONS ARMED — Switch to Enemy Waters & tap to fire!'
      : 'WEAPONS ARMED — Tap any square on Enemy Waters to fire!';
    s1.classList.add('done');
    s2.classList.add('active');
    puChip.classList.toggle('hidden', usablePowerups === 0);
    if (usablePowerups > 0) {
      puChip.textContent = `✨ ${usablePowerups} Power-Up${usablePowerups === 1 ? '' : 's'} Ready`;
    }
  } else {
    bar.classList.add('phase-wait');
    arrow.textContent = '⏳';
    msg.textContent = `${S.names[S.current] || 'Opponent'}'s Turn — Standby or watch Your Fleet`;
    puChip.classList.add('hidden');
  }

  const qBeacon = $('quiz-turn-beacon');
  const qBeaconTxt = $('quiz-turn-beacon-text');
  if (qBeacon && qBeaconTxt) {
    qBeacon.classList.remove('hidden', 'is-yours', 'is-opp');
    if (answering) {
      qBeacon.classList.add('is-yours');
      qBeaconTxt.textContent = 'YOUR TURN — ANSWER THIS QUESTION!';
    } else if (!mine) {
      qBeacon.classList.add('is-opp');
      qBeaconTxt.textContent = `${(S.names[S.current] || 'OPPONENT').toUpperCase()}'S TURN — STANDBY`;
    } else {
      qBeacon.classList.add('hidden');
    }
  }

  $('quiz-nav-cue')?.classList.toggle('hidden', !answering);
  $('map-nav-cue')?.classList.toggle('hidden', !aiming);
  $('inv-nav-cue')?.classList.toggle('hidden', !(aiming && usablePowerups > 0));
  $('tab-enemy-map')?.classList.toggle('tab-attention', aiming && L.mapTab !== 'enemy');
}

$('turn-nav-bar').onclick = () => {
  if (!S || S.phase !== 'battle' || !isMyTurn()) return;
  sfx.tap();
  if (S.turnPhase === 'question') {
    $('quiz-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (S.turnPhase === 'aim') {
    if (L.mapTab !== 'enemy') { L.mapTab = 'enemy'; syncMapTabs(); }
    $('map-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

function renderBattle() {
  $('opp-dc').classList.toggle('hidden', S.oppConnected);
  const mine = isMyTurn();
  const answering = mine && S.turnPhase === 'question';
  const aiming = mine && S.turnPhase === 'aim';
  if (!aiming) clearPendingAim();
  $('quiz-window').classList.toggle('window-active', answering);
  $('quiz-window').classList.toggle('window-opp', !mine);
  $('map-window').classList.toggle('window-active', aiming);
  $('map-window').classList.toggle('window-opp', !mine);
  $('inventory-window').classList.toggle('window-active', aiming);

  syncMapTabs();
  renderTurnNavigation();
  renderTurnTimer();
  renderBattleBanner();
  renderBattleBoards();
  renderInventoryAndStreak();
  renderQuizWindow();
  syncTorpedoBtn();
  syncMobilePhaseScroll();
}

function renderBattleBanner() {
  const b = $('battle-banner');
  const aiming = isMyTurn() && S.turnPhase === 'aim';
  b.classList.toggle('aiming', aiming);
  if (aiming) b.textContent = L.note ? `${L.note} Pick your target!` : `🎯 ARMED! ${HINTS[L.weapon]}`;
  else if (isMyTurn() && S.turnPhase === 'question') b.textContent = '🃏 Answer the Parts of Speech card on the left to arm your weapons!';
  else b.textContent = `⏳ Waiting for ${S.names[S.current]}…`;
}

function previewTargets(r, c) {
  switch (L.weapon) {
    case 'scout': return cross5(r, c);
    case 'radar':
    case 'missile': return area3x3(r, c);
    case 'torpedo': return torpedoLine(r, c, L.torpHoriz);
    case 'airstrike': return L.torpHoriz ? fullRow(r) : fullCol(c);
    default: return [[r, c]];
  }
}

let lastEnemySig = '', lastOwnSig = '', lastFleetSig = '';

function renderBattleBoards() {
  const aiming = isMyTurn() && S.turnPhase === 'aim';
  const enemyEl = $('board-enemy');
  enemyEl.classList.toggle('can-aim', aiming);

  const enemyFx = L.freshFx.target === 1 - S.you ? L.freshFx.cells : [];
  const enemyJustSunk = L.justSunk.target === 1 - S.you ? L.justSunk.ids : [];
  const enemySig = JSON.stringify([S.enemy.grid, S.enemy.sunk.length, S.me.scouts, S.me.scans, enemyFx, enemyJustSunk]);
  if (enemySig !== lastEnemySig || !enemyEl._cells) {
    lastEnemySig = enemySig;
    renderOceanGrid(enemyEl, {
      grid: S.enemy.grid,
      ships: S.enemy.sunk,
      isEnemy: true,
      scouts: S.me.scouts,
      scans: S.me.scans,
      fxCells: enemyFx,
      justSunkIds: enemyJustSunk,
      onCellClick: (r, c) => { if (isMyTurn() && S.turnPhase === 'aim') aimClick(r, c); },
      onCellHover: (r, c) => {
        $('target-readout').textContent = `TARGET: ${LETTERS[c]}${r + 1}`;
        if (isMyTurn() && S.turnPhase === 'aim' && enemyEl._cells) {
          paintCells(enemyEl, enemyEl._cells, previewTargets(r, c), 'aim');
        }
      },
      onLeave: () => {
        $('target-readout').textContent = 'TARGET: --';
        if (enemyEl._cells) paintCells(enemyEl, enemyEl._cells, [], 'aim');
      }
    });
  } else if (!aiming && enemyEl._cells) {
    paintCells(enemyEl, enemyEl._cells, [], 'aim');
  }

  const ownEl = $('board-own');
  const ownFx = L.freshFx.target === S.you ? L.freshFx.cells : [];
  const ownJustSunk = L.justSunk.target === S.you ? L.justSunk.ids : [];
  const ownSig = JSON.stringify([S.me.grid, ownFx, ownJustSunk]);
  if (ownSig !== lastOwnSig || !ownEl._cells) {
    lastOwnSig = ownSig;
    renderOceanGrid(ownEl, { grid: S.me.grid, ships: S.me.ships, isEnemy: false, fxCells: ownFx, justSunkIds: ownJustSunk });
  }

  // Only rebuild miniature SVG ship pictures when fleet list or sunk status changes
  $('ships-left').textContent = String(S.enemy.shipsLeft);
  const fleetStatus = S.enemy.fleetStatus || [];
  const fleetSig = JSON.stringify(fleetStatus.map(fs => `${fs.kind}:${fs.sunk ? 1 : 0}`));
  if (fleetSig !== lastFleetSig) {
    lastFleetSig = fleetSig;
    const picsWrap = $('enemy-fleet-pics'); picsWrap.innerHTML = '';
    const count = fleetStatus.length;
    picsWrap.style.gridTemplateColumns = count && count !== 6
      ? `repeat(auto-fit, minmax(${count <= 4 ? 105 : 82}px, 1fr))`
      : '';
    fleetStatus.forEach(fs => {
      const card = el('div', 'ship-mini-card' + (fs.sunk ? ' sunk' : ''));
      card.title = `${fs.name} (${fs.w}×${fs.h})${fs.sunk ? ' — SUNK' : ' — Afloat'}`;
      const art = el('div', 'ship-mini-art');
      art.innerHTML = shipSvg(fs.kind, true);
      const lbl = el('div', 'ship-mini-lbl', `${fs.name.split(' ')[0]} ${fs.w}×${fs.h}`);
      card.append(art, lbl);
      if (fs.sunk) card.append(el('span', 'ship-sunk-stamp', 'SUNK'));
      picsWrap.append(card);
    });
  }
}

/* ---------- BIG Interactive Power-Up Card Inventory ---------- */
function renderInventoryAndStreak() {
  const st = $('hud-streak'); st.innerHTML = '';
  for (let i = 1; i <= 6; i++) {
    st.append(el('div', 'spip' + (S.me.streak >= i ? ' on' : ''), STREAK_ICONS[i] || String(i)));
  }

  const inv = S.me.inv;
  const puRules = (S.settings && S.settings.powerups) || {};
  if (L.weapon !== 'shot' && ((inv[L.weapon] || 0) < 1 || puRules[L.weapon] === false)) L.weapon = 'shot';
  const totalPowerups = (inv.scout || 0) + (inv.radar || 0) + (inv.torpedo || 0) + (inv.missile || 0) + (inv.airstrike || 0);
  $('inv-ready-badge').textContent = totalPowerups
    ? `${totalPowerups} POWER-UP CARD${totalPowerups === 1 ? '' : 'S'} IN HAND`
    : 'CANNON CARD READY';

  const dock = $('weapons-dock'); dock.innerHTML = '';
  const aiming = isMyTurn() && S.turnPhase === 'aim';

  POWERUP_CARDS.forEach(cardDef => {
    const disabledByRule = cardDef.id !== 'shot' && puRules[cardDef.id] === false;
    const qty = cardDef.id === 'shot' ? null : (inv[cardDef.id] || 0);
    const locked = disabledByRule || qty === 0;
    const isActive = L.weapon === cardDef.id && !disabledByRule;
    const btn = el('button', `pu-card ${cardDef.cls}${isActive ? ' active' : ''}${locked ? ' locked' : ''}${disabledByRule ? ' disabled-rule' : ''}`);
    btn.type = 'button';
    btn.disabled = locked || !aiming;

    const qtyLabel = disabledByRule ? 'OFF' : (qty === null ? '∞' : (qty > 0 ? `×${qty}` : '0'));
    const unlockLabel = disabledByRule ? 'Disabled by Host' : (cardDef.free ? `${cardDef.unlock} · Free` : cardDef.unlock);
    btn.append(
      el('span', 'pu-qty', qtyLabel),
      el('div', 'pu-icon-orb', cardDef.icon),
      el('div', 'pu-name', cardDef.name),
      el('div', 'pu-desc', cardDef.desc),
      el('span', 'pu-unlock', unlockLabel)
    );

    btn.onclick = () => {
      L.weapon = cardDef.id; L.mapTab = 'enemy'; clearPendingAim(); sfx.tap();
      syncMapTabs(); renderBattleBanner(); renderInventoryAndStreak(); syncTorpedoBtn();
      if (window.innerWidth <= 960) $('map-window')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    dock.append(btn);
  });

  $('weapon-hint').textContent = aiming
    ? HINTS[L.weapon]
    : 'Answer Parts of Speech Question Cards correctly to earn streaks and unlock Power-Up Cards!';
}

/* ---------- Visual Question Cards (Left Window) ---------- */
function renderQuizWindow() {
  const panel = $('quiz-panel');
  const title = $('quiz-win-title');
  syncExplainNavBtn();

  // 0. Inline Explanation History Viewer (go back & re-read any answered explanation)
  if (L.reviewIdx >= 0 && L.explainHistory[L.reviewIdx]) {
    L.qKey = null;
    const entry = L.explainHistory[L.reviewIdx];
    const total = L.explainHistory.length;
    title.textContent = '📘 EXPLANATION NOTES';
    $('quiz-win-badge').textContent = `${L.reviewIdx + 1} / ${total}`;
    panel.innerHTML = '';

    const card = el('div', 'q-card ' + (entry.correct ? 'fb-card-good' : 'fb-card-bad') + ' review-card');
    const ribbon = el('div', 'q-card-ribbon');
    ribbon.append(
      el('span', 'q-card-suit', entry.correct ? `✅ Q#${entry.num} · Correct` : `❌ Q#${entry.num} · Missed`),
      el('span', 'q-card-deck-tag', entry.deckName || entry.formatLabel || 'Grammar Rule')
    );
    card.append(ribbon);
    if (entry.prompt) card.append(el('p', 'fb-prompt-recap', entry.prompt));
    if (entry.sentence) card.append(el('p', 'fb-sentence-recap', `"${entry.sentence}"`));
    if (entry.correctText) card.append(el('p', 'fb-correct', `Correct answer: ${entry.correctText}`));
    if (entry.explanation) card.append(el('p', 'fb-explain', '📘 ' + entry.explanation));
    else card.append(el('p', 'fb-explain', '📘 No extra explanation note was provided for this question.'));

    const nav = el('div', 'fb-review-nav');
    const prevBtn = el('button', 'btn-plato btn-dark btn-sm', '◀ PREV');
    prevBtn.type = 'button';
    prevBtn.disabled = L.reviewIdx <= 0;
    prevBtn.onclick = () => { sfx.tap(); L.reviewIdx = Math.max(0, L.reviewIdx - 1); renderQuizWindow(); };

    const counter = el('span', 'fb-review-counter', `Card #${entry.num} of ${total}`);

    const nextBtn = el('button', 'btn-plato btn-dark btn-sm', 'NEXT ▶');
    nextBtn.type = 'button';
    nextBtn.disabled = L.reviewIdx >= total - 1;
    nextBtn.onclick = () => { sfx.tap(); L.reviewIdx = Math.min(total - 1, L.reviewIdx + 1); renderQuizWindow(); };

    nav.append(prevBtn, counter, nextBtn);
    card.append(nav);

    const myQ = isMyTurn() && S.turnPhase === 'question' && S.question;
    const myAim = isMyTurn() && S.turnPhase === 'aim';
    const backBtn = el(
      'button',
      'btn-plato full ' + (myQ || myAim ? 'btn-green' : 'btn-blue'),
      myQ ? '↩ YOUR TURN — BACK TO QUESTION' : (myAim ? '↩ BACK TO AIMING' : '↩ BACK TO BATTLE')
    );
    backBtn.type = 'button';
    backBtn.onclick = () => {
      sfx.tap();
      clearFeedbackHold();
      L.reviewIdx = -1;
      if (myQ) L.feedback = null;
      L.qKey = null;
      renderQuizWindow();
    };
    card.append(backBtn);
    panel.append(card);
    return;
  }

  // 0.5. Keep Explanation Visible Briefly When Next Turn Arrives Quickly (e.g. fast Bot turn)
  if (isMyTurn() && S.turnPhase === 'question' && S.question && L.feedback && (Date.now() - (L.feedbackAt || 0) < EXPLAIN_HOLD_MS)) {
    L.qKey = null;
    const entry = L.feedback;
    title.textContent = '🃏 RULE CARD';
    $('quiz-win-badge').textContent = 'YOUR TURN READY';
    panel.innerHTML = '';

    const card = el('div', 'q-card ' + (entry.correct ? 'fb-card-good' : 'fb-card-bad'));
    card.append(el('div', 'fb-title ' + (entry.correct ? 'fb-good' : 'fb-bad'), entry.correct ? '✅ Previous Question — Correct!' : '❌ Not quite — Rule Review'));
    if (entry.correctText) card.append(el('p', 'fb-correct', `Correct answer: ${entry.correctText}`));
    if (entry.explanation) card.append(el('p', 'fb-explain', '📘 ' + entry.explanation));

    const actions = el('div', 'fb-actions-row');
    const goNextBtn = el('button', 'btn-plato btn-green', '▶ NEXT QUESTION');
    goNextBtn.type = 'button';
    goNextBtn.onclick = () => {
      sfx.tap();
      clearFeedbackHold();
      L.feedback = null;
      L.qKey = null;
      renderQuizWindow();
    };
    const keepBtn = el('button', 'btn-plato btn-gold', '📌 KEEP READING');
    keepBtn.type = 'button';
    keepBtn.onclick = () => {
      sfx.tap();
      clearFeedbackHold();
      L.reviewIdx = Math.max(0, L.explainHistory.length - 1);
      renderQuizWindow();
    };
    actions.append(goNextBtn, keepBtn);
    card.append(actions);
    panel.append(card);
    return;
  }

  // 1. Active Question Card
  if (isMyTurn() && S.turnPhase === 'question' && S.question) {
    title.textContent = '🃏 QUESTION CARD';
    $('quiz-win-badge').textContent = 'PARTS OF SPEECH';
    const q = S.question, key = 'q' + q.id;
    if (L.qKey === key) return;
    L.qKey = key;
    panel.innerHTML = '';

    const promptLen = (q.prompt || '').length;
    const optsLen = (q.options || []).reduce((sum, o) => sum + String(o || '').length, 0);
    const maxOptLen = (q.options || []).reduce((m, o) => Math.max(m, String(o || '').length), 0);
    const tilesCount = (q.tiles || []).length;
    const wordsCount = (q.words || []).length;
    const isLongQ = promptLen > 110 || maxOptLen > 60 || (promptLen + optsLen) > 220 || tilesCount > 7 || wordsCount > 14;

    const card = el('div', 'q-card q-active-turn' + (isLongQ ? ' q-long' : ''));
    const ribbon = el('div', 'q-card-ribbon');
    ribbon.append(
      el('span', 'q-card-suit', `🃏 ${q.formatLabel}`),
      el('span', 'q-card-deck-tag', q.deckName)
    );
    card.append(ribbon, el('div', 'q-prompt', q.prompt));

    if (q.type === 'choice') {
      const opts = el('div', 'q-options');
      q.options.forEach((text, idx) => {
        const b = el('button', 'q-opt-btn');
        b.append(el('span', 'opt-letter', String.fromCharCode(65 + idx)), el('span', null, text));
        b.onclick = () => {
          opts.querySelectorAll('button').forEach(x => { x.disabled = true; });
          send({ type: 'answer', qid: q.id, choice: idx });
        };
        opts.append(b);
      });
      card.append(opts);
    } else if (q.type === 'blank') {
      const form = el('form', 'blank-answer-box');
      form.autocomplete = 'off';
      const hint = el('label', 'blank-hint', '✏️ Type the missing word / answer:');
      const inp = el('input', 'plato-input blank-input');
      inp.type = 'text';
      inp.maxLength = 80;
      inp.placeholder = 'Type your answer here…';
      inp.autocomplete = 'off';
      inp.spellcheck = false;
      const submitBtn = el('button', 'btn-plato btn-green btn-lg full', '✓ SUBMIT ANSWER');
      submitBtn.type = 'submit';
      form.onsubmit = e => {
        e.preventDefault();
        const val = inp.value.trim();
        if (!val) { toast('Type your answer first!'); inp.focus(); return; }
        inp.disabled = true;
        submitBtn.disabled = true;
        sfx.tap();
        send({ type: 'answer', qid: q.id, text: val });
      };
      form.append(hint, inp, submitBtn);
      card.append(form);
      setTimeout(() => { try { inp.focus(); } catch {} }, 40);
    } else if (q.type === 'spot') {
      const box = el('div', 'spot-sentence-box');
      const hint = el('div', 'spot-hint', '👆 Click the word in the sentence that has the error:');
      const wordsWrap = el('div', 'spot-words');
      (q.words || []).forEach((word, idx) => {
        const b = el('button', 'spot-word-btn', word);
        b.type = 'button';
        b.onclick = () => {
          sfx.tap();
          wordsWrap.querySelectorAll('button').forEach(x => { x.disabled = true; });
          b.classList.add('picked');
          send({ type: 'answer', qid: q.id, choice: idx });
        };
        wordsWrap.append(b);
      });
      box.append(hint, wordsWrap);
      card.append(box);
    } else {
      const built = el('div', 'built-zone'), pool = el('div', 'tiles-pool'), chosen = [];
      q.tiles.forEach(t => {
        const b = el('button', 'tile-btn', t);
        b.onclick = () => {
          sfx.tap(); b.classList.add('hidden'); chosen.push(t);
          const c = el('button', 'tile-btn', t);
          c.onclick = () => { sfx.tap(); c.remove(); b.classList.remove('hidden'); chosen.splice(chosen.indexOf(t), 1); };
          built.append(c);
        };
        pool.append(b);
      });
      const check = el('button', 'btn-plato btn-green btn-lg full', '✓ CHECK ANSWER');
      check.onclick = () => {
        if (chosen.length !== q.tiles.length) return toast('Place all word tiles first.');
        check.disabled = true;
        send({ type: 'answer', qid: q.id, order: chosen.slice() });
      };
      card.append(built, pool, check);
    }
    panel.append(card);
    return;
  }

  L.qKey = null;

  // 2. Armed & Aiming Card (shows rule feedback while you pick a Power-Up Card & fire!)
  if (isMyTurn() && S.turnPhase === 'aim') {
    title.textContent = '🎯 WEAPONS ARMED';
    $('quiz-win-badge').textContent = 'YOUR SHOT';
    panel.innerHTML = '';
    const card = el('div', 'q-card fb-card-good');
    if (L.feedback && L.feedback.correct) {
      card.append(el('div', 'fb-title fb-good', '✅ Correct!'));
      if (L.feedback.correctText) card.append(el('p', 'fb-correct', `Answer: ${L.feedback.correctText}`));
      if (L.feedback.explanation) card.append(el('p', 'fb-explain', '📘 ' + L.feedback.explanation));
      if (L.feedback.reward) card.append(el('p', 'fb-reward', `🎁 Streak Bonus! Added ${REWARD_LABEL[L.feedback.reward]} to your Inventory!`));
    }
    if (L.note) card.append(el('p', 'fb-reward', L.note));
    card.append(el('div', 'armed-callout', '👉 Pick a Power-Up Card below & click the RIGHT map to strike!'));
    panel.append(card);
    return;
  }

  // 3. Post-Answer Explanation Card (stays visible during opponent's turn for BOTH right & wrong answers!)
  if (L.feedback) {
    const isRight = !!L.feedback.correct;
    title.textContent = '🃏 RULE CARD';
    $('quiz-win-badge').textContent = isRight ? 'RULE SAVED' : 'TURN SKIPPED';
    panel.innerHTML = '';
    const card = el('div', 'q-card ' + (isRight ? 'fb-card-good' : 'fb-card-bad'));
    card.append(el('div', 'fb-opp-status', `⏳ Waiting for ${S.names[S.current]}…`));
    card.append(el('div', 'fb-title ' + (isRight ? 'fb-good' : 'fb-bad'), isRight ? '✅ Correct! — Rule Recap' : '❌ Not quite — Turn Skipped'));
    if (L.feedback.correctText) card.append(el('p', 'fb-correct', `Correct answer: ${L.feedback.correctText}`));
    if (L.feedback.explanation) card.append(el('p', 'fb-explain', '📘 ' + L.feedback.explanation));
    const actions = el('div', 'fb-actions-row');
    if (L.explainHistory.length > 1) {
      const prevBtn = el('button', 'btn-plato btn-dark', `◀ EARLIER (${L.explainHistory.length - 1})`);
      prevBtn.type = 'button';
      prevBtn.onclick = () => {
        sfx.tap();
        clearFeedbackHold();
        L.reviewIdx = Math.max(0, L.explainHistory.length - 2);
        renderQuizWindow();
      };
      actions.append(prevBtn);
    }
    const btn = el('button', 'btn-plato btn-blue', 'GOT IT →');
    btn.type = 'button';
    btn.onclick = () => { sfx.tap(); clearFeedbackHold(); L.feedback = null; renderQuizWindow(); };
    actions.append(btn);
    card.append(actions);
    panel.append(card);
    return;
  }

  // 4. Waiting Card
  title.textContent = '📡 BATTLE MONITOR';
  $('quiz-win-badge').textContent = 'STANDBY';
  panel.innerHTML = '';
  const card = el('div', 'q-card wait-card is-opp-turn');
  const w = el('div', 'wait-state');
  w.append(el('div', 'wait-radar'));
  w.append(el('h3', 'wait-title', `Waiting for ${S.names[S.current]}…`));
  const last = L.log[L.log.length - 1];
  if (last) w.append(el('div', 'wait-last', last));
  w.append(el('p', 'muted-light', 'Switch to "🚢 Your Fleet" on the right map anytime to watch incoming attacks!'));
  if (L.explainHistory.length > 0) {
    const revBtn = el('button', 'btn-plato btn-gold btn-sm', `📘 VIEW LAST EXPLANATION (${L.explainHistory.length})`);
    revBtn.type = 'button';
    revBtn.onclick = () => {
      sfx.tap();
      L.reviewIdx = L.explainHistory.length - 1;
      renderQuizWindow();
    };
    w.append(revBtn);
  }
  card.append(w);
  panel.append(card);
}

const isTouchPointer = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
let pendingAim = null;
let pendingAimCoord = null;
function clearPendingAim() {
  pendingAim = null;
  pendingAimCoord = null;
  const enemyEl = $('board-enemy');
  if (enemyEl && enemyEl._cells) paintCells(enemyEl, enemyEl._cells, [], 'aim');
}

function aimClick(r, c) {
  if (L.busy || !isMyTurn() || S.turnPhase !== 'aim') return;
  const w = L.weapon;
  if (w === 'shot' && S.enemy.grid[r][c] !== 0) return;

  // On touchscreens (iOS/Android), multi-cell power-ups preview on 1st tap and launch on 2nd tap
  if (w !== 'shot' && isTouchPointer()) {
    const key = `${w}:${r},${c}:${L.torpHoriz ? 1 : 0}`;
    if (pendingAim !== key) {
      pendingAim = key;
      pendingAimCoord = { r, c };
      const enemyEl = $('board-enemy');
      if (enemyEl && enemyEl._cells) paintCells(enemyEl, enemyEl._cells, previewTargets(r, c), 'aim');
      const coord = `${LETTERS[c]}${r + 1}`;
      $('target-readout').textContent = `CONFIRM: ${coord}`;
      sfx.tap();
      const rotTip = isRotatableWeapon(w) ? ' (or tap Rotate above)' : '';
      toast(`🎯 Previewing at ${coord} — tap ${coord} again to launch${rotTip}!`);
      return;
    }
  }

  clearPendingAim();
  L.busy = true; L.note = '';
  const payload = { type: 'fire', weapon: w, r, c };
  if (isRotatableWeapon(w)) payload.horiz = L.torpHoriz;
  send(payload);
  if (w === 'scout' || w === 'radar') L.weapon = 'shot';
  else if (L.feedback) L.feedbackAt = Date.now();
}

/* ---------- Victory / Defeat Screen & Dramatic Banner ---------- */
let emblemUid = 0;
function victoryEmblemSvg() {
  const u = `ve${++emblemUid}_`;
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id="${u}gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff8cc"/>
        <stop offset="45%" stop-color="#ffd54f"/>
        <stop offset="100%" stop-color="#d97706"/>
      </linearGradient>
      <linearGradient id="${u}laurel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#bef264"/>
        <stop offset="100%" stop-color="#65a30d"/>
      </linearGradient>
    </defs>
    <path d="M26 84 C12 66 13 40 28 24 M30 88 C20 74 22 50 34 34" fill="none" stroke="url(#${u}laurel)" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M94 84 C108 66 107 40 92 24 M90 88 C100 74 98 50 86 34" fill="none" stroke="url(#${u}laurel)" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M36 32 L44 16 L60 26 L76 16 L84 32 Z" fill="url(#${u}gold)" stroke="#78350f" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="60" cy="43" r="6.5" fill="none" stroke="url(#${u}gold)" stroke-width="4.5"/>
    <line x1="60" y1="50" x2="60" y2="96" stroke="url(#${u}gold)" stroke-width="7" stroke-linecap="round"/>
    <line x1="43" y1="62" x2="77" y2="62" stroke="url(#${u}gold)" stroke-width="6" stroke-linecap="round"/>
    <path d="M34 74 C36 92 48 100 60 100 C72 100 84 92 86 74" fill="none" stroke="url(#${u}gold)" stroke-width="7" stroke-linecap="round"/>
    <polygon points="31,74 42,72 36,83" fill="url(#${u}gold)"/>
    <polygon points="89,74 78,72 84,83" fill="url(#${u}gold)"/>
    <circle cx="60" cy="24" r="3" fill="#fff"/>
  </svg>`;
}

function defeatEmblemSvg() {
  const u = `de${++emblemUid}_`;
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <linearGradient id="${u}shield" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f87171"/>
        <stop offset="55%" stop-color="#b91c1c"/>
        <stop offset="100%" stop-color="#450a0a"/>
      </linearGradient>
    </defs>
    <path d="M60 14 L98 28 L93 66 C90 86 76 100 60 108 C44 100 30 86 27 66 L22 28 Z" fill="url(#${u}shield)" stroke="#fca5a5" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M64 16 L54 44 L67 56 L50 82 L61 106" fill="none" stroke="#18080e" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M64 16 L54 44 L67 56 L50 82 L61 106" fill="none" stroke="#fecaca" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
    <path d="M35 76 Q48 70 60 76 T85 76" fill="none" stroke="#ffd5d7" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <path d="M40 87 Q50 83 60 87 T80 87" fill="none" stroke="#fca5a5" stroke-width="3.2" stroke-linecap="round" opacity="0.65"/>
  </svg>`;
}

function computeNavalRank(won, st, totalShips) {
  const qAcc = st.questions ? st.correct / st.questions : 0;
  const sAcc = st.shots ? st.hits / st.shots : 0;
  if (won) {
    if (qAcc >= 0.85 && (sAcc >= 0.45 || st.bestStreak >= 4)) return '⭐ S-RANK · GRAND ADMIRAL';
    if (qAcc >= 0.7 || st.bestStreak >= 3) return '🏅 A-RANK · FLEET COMMANDER';
    return '⚓ B-RANK · VICTORIOUS CAPTAIN';
  }
  if (st.questions >= 3 && qAcc >= 0.8) return '📚 GRAMMAR ACE IN DEFEAT';
  if (st.sunk >= Math.max(1, Math.ceil(totalShips / 2))) return '🛡️ VALIANT LAST STAND';
  return '⚓ REGROUP & STRIKE BACK';
}

function getOverCopy(won, opp, totalShips) {
  const shipWord = `${totalShips} ship${totalShips === 1 ? '' : 's'}`;
  if (won) {
    if (S.reason === 'forfeit') {
      return {
        kicker: 'OPPONENT FORFEITED',
        title: 'Victory by Forfeit!',
        sub: `${opp} withdrew from the battlefield. The seas belong to your fleet.`
      };
    }
    if (S.reason === 'surrender') {
      return {
        kicker: 'OPPONENT SURRENDERED',
        title: `${opp} Raised the White Flag!`,
        sub: `Your fleet forced ${opp} to surrender. A decisive naval victory!`
      };
    }
    return {
      kicker: 'ENEMY ARMADA DESTROYED',
      title: 'You Ruled the Seas!',
      sub: `All ${shipWord} of ${opp}'s armada have been sent to the ocean floor!`
    };
  }
  if (S.reason === 'surrender') {
    return {
      kicker: 'FLEET RETREATED',
      title: 'You Surrendered the Battle',
      sub: `${opp} claims the seas this round. Inspect their hidden fleet and launch a rematch!`
    };
  }
  if (S.reason === 'forfeit') {
    return {
      kicker: 'MATCH FORFEITED',
      title: `${opp} Claimed Victory`,
      sub: `The match ended by forfeit. Ready for another clash on the high seas?`
    };
  }
  return {
    kicker: 'YOUR FLEET WAS SUNK',
    title: `${opp} Won the Battle`,
    sub: `${opp} sank all ${shipWord} of your fleet. Study the enemy positions and strike back!`
  };
}

let overRevealTimer = null;
let overCinematicTimer = null;
let overCinematicHideTimer = null;
let overRevealPending = false;

function hideOverCinematic() {
  clearTimeout(overCinematicTimer);
  clearTimeout(overCinematicHideTimer);
  const ov = $('over-cinematic');
  if (!ov || ov.classList.contains('hidden')) return;
  ov.classList.add('fade-out');
  overCinematicHideTimer = setTimeout(() => {
    ov.classList.add('hidden');
    ov.classList.remove('fade-out');
  }, 420);
}

function cancelOverTransition() {
  clearTimeout(overRevealTimer);
  overRevealTimer = null;
  overRevealPending = false;
  clearTimeout(overCinematicTimer);
  clearTimeout(overCinematicHideTimer);
  const ov = $('over-cinematic');
  if (ov) ov.classList.add('hidden', 'fade-out');
}

function showOverCinematic(won, copy) {
  const ov = $('over-cinematic');
  if (!ov) return;
  clearTimeout(overCinematicTimer);
  clearTimeout(overCinematicHideTimer);
  ov.classList.remove('hidden', 'fade-out', 'is-victory', 'is-defeat');
  ov.classList.add(won ? 'is-victory' : 'is-defeat');
  $('oc-emblem').innerHTML = won ? victoryEmblemSvg() : defeatEmblemSvg();
  $('oc-kicker').textContent = copy.kicker;
  $('oc-heading').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('oc-sub').textContent = copy.sub;
  overCinematicTimer = setTimeout(hideOverCinematic, 2200);
}

function triggerOverCelebration(won) {
  const opp = (S && S.names[1 - S.you]) || 'Opponent';
  const totalShips = activeFleet().length;
  const copy = getOverCopy(won, opp, totalShips);
  showOverCinematic(won, copy);
  if (won) {
    sfx.win();
    fireVictoryConfetti();
  } else {
    sfx.defeat();
  }
}

function scheduleOverReveal(delayMs, withCinematic) {
  cancelOverTransition();
  overRevealPending = true;
  overRevealTimer = setTimeout(() => {
    overRevealTimer = null;
    overRevealPending = false;
    if (!S || S.phase !== 'over') return;
    render();
    if (withCinematic) triggerOverCelebration(S.winner === S.you);
  }, delayMs);
}

$('over-cinematic').onclick = () => { sfx.tap(); hideOverCinematic(); };

function renderOver() {
  go('over');
  const won = S.winner === S.you;
  const opp = S.names[1 - S.you] || 'Opponent';
  const meName = S.names[S.you] || 'You';
  const totalShips = activeFleet().length;
  const copy = getOverCopy(won, opp, totalShips);

  const screen = $('screen-over');
  const card = $('over-card');
  screen.classList.toggle('is-victory', won);
  screen.classList.toggle('is-defeat', !won);
  card.classList.toggle('is-victory', won);
  card.classList.toggle('is-defeat', !won);

  const rib = $('over-ribbon');
  rib.textContent = won ? 'VICTORY' : 'DEFEAT';
  rib.classList.toggle('defeat', !won);

  $('over-emblem').innerHTML = won ? victoryEmblemSvg() : defeatEmblemSvg();
  $('over-title').textContent = copy.title;
  $('over-sub').textContent = copy.sub;

  const st = S.me.stats || { shots: 0, hits: 0, questions: 0, correct: 0, bestStreak: 0, sunk: 0 };
  const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  const matchDur = S.battleStartedAt ? fmtClock((S.battleEndedAt || nowServer()) - S.battleStartedAt) : '00:00';
  $('over-rank').textContent = computeNavalRank(won, st, totalShips);

  const statsWrap = $('over-stats'); statsWrap.innerHTML = '';
  [
    [`${acc}%`, 'Shot Accuracy'],
    [`${st.correct}/${st.questions}`, 'Parts of Speech'],
    [`${st.bestStreak}×`, 'Best Streak'],
    [`${st.sunk}/${totalShips}`, 'Ships Sunk'],
    [matchDur, 'Match Time']
  ].forEach(([val, lbl]) => {
    const box = el('div', 'stat-box');
    box.append(el('div', 'stat-val', val), el('div', 'stat-lbl', lbl));
    statsWrap.append(box);
  });

  // Head-to-head comparison table using enemy stats revealed by the server
  const h2h = $('over-h2h');
  const oppSt = S.enemy && S.enemy.stats;
  if (oppSt) {
    h2h.classList.remove('hidden');
    $('h2h-me-name').textContent = meName.toUpperCase();
    $('h2h-opp-name').textContent = opp.toUpperCase();
    const oppAcc = oppSt.shots ? Math.round((oppSt.hits / oppSt.shots) * 100) : 0;
    const rowsWrap = $('over-h2h-rows'); rowsWrap.innerHTML = '';
    const metrics = [
      ['Shot Accuracy', `${acc}%`, `${oppAcc}%`, acc, oppAcc],
      ['Grammar Correct', `${st.correct}/${st.questions}`, `${oppSt.correct}/${oppSt.questions}`, st.correct, oppSt.correct],
      ['Best Streak', `${st.bestStreak}×`, `${oppSt.bestStreak}×`, st.bestStreak, oppSt.bestStreak],
      ['Ships Sunk', `${st.sunk}/${totalShips}`, `${oppSt.sunk}/${totalShips}`, st.sunk, oppSt.sunk]
    ];
    metrics.forEach(([label, meTxt, oppTxt, meNum, oppNum]) => {
      const row = el('div', 'h2h-row');
      row.append(
        el('span', 'h2h-val left' + (meNum > oppNum ? ' lead' : ''), meTxt),
        el('span', 'h2h-metric', label),
        el('span', 'h2h-val right' + (oppNum > meNum ? ' lead' : ''), oppTxt)
      );
      rowsWrap.append(row);
    });
  } else {
    h2h.classList.add('hidden');
  }

  const remBtn = $('btn-rematch'), remNote = $('rematch-note');
  if (S.reason === 'forfeit' || (!S.isBotMatch && !S.oppConnected)) {
    remBtn.disabled = true; remBtn.textContent = 'OPPONENT LEFT'; remNote.classList.add('hidden');
  } else {
    remBtn.disabled = S.rematchWaiting;
    remBtn.textContent = S.rematchWaiting
      ? '⏳ WAITING FOR OPPONENT…'
      : (won ? '🔄 PLAY REMATCH' : '⚔️ DEMAND REMATCH');
    if (S.oppWantsRematch && !S.rematchWaiting) {
      remNote.textContent = `⚔️ ${opp} wants a rematch!`;
      remNote.classList.remove('hidden');
    } else remNote.classList.add('hidden');
  }

  const overRevBtn = $('btn-over-review');
  if (overRevBtn) {
    const cnt = L.explainHistory.length;
    overRevBtn.classList.toggle('hidden', cnt === 0);
    if (cnt) overRevBtn.textContent = `📘 REVIEW NOTES (${cnt})`;
  }

  const myAfloat = (S.me.ships || []).filter(s => s && !s.sunk).length;
  const enemyShips = S.enemy ? (S.enemy.reveal || S.enemy.sunk || []) : [];
  const oppAfloat = enemyShips.filter(s => s && !s.sunk).length;

  $('over-t1').textContent = 'YOUR FLEET';
  $('over-t2').textContent = `${opp.toUpperCase()}'S FLEET`;
  const s1 = $('over-s1'), s2 = $('over-s2');
  s1.textContent = myAfloat ? `${myAfloat}/${totalShips} AFLOAT` : 'ALL SUNK';
  s1.classList.toggle('wiped', myAfloat === 0);
  s2.textContent = oppAfloat ? `${oppAfloat}/${totalShips} AFLOAT` : 'ALL SUNK';
  s2.classList.toggle('wiped', oppAfloat === 0);

  renderOceanGrid($('over-b1'), { grid: S.me.grid, ships: S.me.ships, isEnemy: false });
  if (S.enemy) {
    renderOceanGrid($('over-b2'), { grid: S.enemy.grid, ships: enemyShips, isEnemy: true });
  }
}

$('btn-quiz-review')?.addEventListener('click', () => {
  if (!L.explainHistory.length) return;
  sfx.tap();
  clearFeedbackHold();
  if (L.reviewIdx >= 0) {
    L.reviewIdx = -1;
    if (S && S.phase === 'battle' && isMyTurn() && S.turnPhase === 'question') L.feedback = null;
  } else {
    L.reviewIdx = L.explainHistory.length - 1;
  }
  L.qKey = null;
  renderQuizWindow();
});
$('btn-over-review')?.addEventListener('click', () => { sfx.tap(); openExplainHistoryModal(); });
$('btn-eh-close')?.addEventListener('click', () => { sfx.tap(); $('explain-history-modal')?.classList.add('hidden'); });
$('explain-history-modal')?.addEventListener('click', e => {
  if (e.target === $('explain-history-modal')) $('explain-history-modal').classList.add('hidden');
});

initSplash();
fetchDecksHttp();
connect();
})();
