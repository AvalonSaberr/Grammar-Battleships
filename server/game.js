/* Grammar: Battleships - authoritative online multiplayer game server.
 * Custom Host Match Settings (dynamic fleet composition, power-up toggles,
 * extra shot on hit, turn timer, bot difficulty), global shuffled decks,
 * streak power-ups (Scout, Radar, Torpedo, Missile, Airstrike), Heads/Tails coin flip, & rematch. */
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { QUESTION_FORMATS, getAllDecks, getDeckSummary, getDeckVersion, findDeck, saveDeck, deleteDeck, onDecksDiskChange } from './deck-store.js';

const SIZE = 10;
const SHIP_CATALOG = [
  { kind: 'carrier',    name: 'Carrier',     w: 2, h: 5, max: 2, def: 1 },
  { kind: 'battleship', name: 'Battleship',  w: 1, h: 5, max: 3, def: 1 },
  { kind: 'cruiser',    name: 'Cruiser',     w: 1, h: 4, max: 3, def: 1 },
  { kind: 'destroyer',  name: 'Destroyer',   w: 1, h: 3, max: 4, def: 1 },
  { kind: 'patrol',     name: 'Patrol Boat', w: 1, h: 2, max: 5, def: 2 }
];
const MAX_SHIP_CELLS = 54;

const STREAK_MAX = 6;
const STREAK_REWARDS = { 2: 'scout', 3: 'radar', 4: 'torpedo', 5: 'missile', 6: 'airstrike' };
const REWARD_LABEL = {
  scout: '🔎 Scout (5-Cell +)',
  radar: '📡 Radar (3×3)',
  torpedo: '⚓ Torpedo (4-Line)',
  missile: '🚀 Missile (3×3)',
  airstrike: '✈️ Carrier Airstrike (Full Row)'
};
const FORFEIT_MS = 120000;

/* ---------- settings & dynamic fleet helpers ---------- */
function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const scIn = src.shipCounts && typeof src.shipCounts === 'object' ? src.shipCounts : {};
  const shipCounts = {};
  let totalShips = 0, totalCells = 0;

  for (const spec of SHIP_CATALOG) {
    const n = Number.isInteger(scIn[spec.kind]) ? Math.max(0, Math.min(spec.max, scIn[spec.kind])) : spec.def;
    shipCounts[spec.kind] = n;
    totalShips += n;
    totalCells += n * spec.w * spec.h;
  }
  // Enforce valid fleet: at least 1 ship and <= MAX_SHIP_CELLS so 10x10 placement always succeeds
  if (totalShips < 1 || totalCells > MAX_SHIP_CELLS) {
    for (const spec of SHIP_CATALOG) shipCounts[spec.kind] = spec.def;
  }

  const puIn = src.powerups && typeof src.powerups === 'object' ? src.powerups : {};
  const powerups = {
    scout:     puIn.scout     !== false,
    radar:     puIn.radar     !== false,
    torpedo:   puIn.torpedo   !== false,
    missile:   puIn.missile   !== false,
    airstrike: puIn.airstrike !== false
  };

  const validTimers = [0, 15, 30, 45, 60];
  const turnSeconds = validTimers.includes(src.turnSeconds) ? src.turnSeconds : 30;
  const validAcc = [0.5, 0.7, 0.9];
  const botAccuracy = validAcc.includes(src.botAccuracy) ? src.botAccuracy : 0.7;

  return {
    shipCounts,
    powerups,
    extraShotOnHit: !!src.extraShotOnHit,
    turnSeconds,
    botAccuracy
  };
}

function fleetFromSettings(settings) {
  const out = [];
  let id = 0;
  for (const spec of SHIP_CATALOG) {
    const count = settings.shipCounts[spec.kind] || 0;
    for (let i = 0; i < count; i++) {
      out.push({ id: id++, kind: spec.kind, name: spec.name, w: spec.w, h: spec.h });
    }
  }
  return out;
}

/* ---------- grid & geometry helpers ---------- */
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const inBounds = (r, c) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 && r < SIZE && c < SIZE;
const area3x3 = (r, c) => {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inBounds(r + dr, c + dc)) out.push([r + dr, c + dc]);
  return out;
};
const cross5 = (r, c) => [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => inBounds(a, b));
function torpedoLine(r, c, horiz = true) {
  const out = [];
  const startC = Math.max(0, Math.min(SIZE - 4, c - 1));
  const startR = Math.max(0, Math.min(SIZE - 4, r - 1));
  for (let i = 0; i < 4; i++) out.push(horiz ? [r, startC + i] : [startR + i, c]);
  return out;
}
const fullRow = r => Array.from({ length: SIZE }, (_, c) => [r, c]);
const fullCol = c => Array.from({ length: SIZE }, (_, r) => [r, c]);

const makeGrid = () => Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({ ship: null, shot: false })));
const shipDims = (spec, horiz) => (horiz ? { cols: spec.h, rows: spec.w } : { cols: spec.w, rows: spec.h });
function shipCells(spec, r, c, horiz) {
  const { cols, rows } = shipDims(spec, horiz);
  const out = [];
  for (let dr = 0; dr < rows; dr++) for (let dc = 0; dc < cols; dc++) out.push([r + dr, c + dc]);
  return out;
}

function freshDeckState() {
  return {
    activeDeckId: null,
    activeDeckName: null,
    bag: [],
    deckQueue: [],
    completedDecks: [],
    lastQKey: null,
    cycle: 1
  };
}

function freshBattlePlayerFields(fleetLen) {
  return {
    grid: makeGrid(), ships: Array.from({ length: fleetLen }, () => null), placed: false,
    deckId: null,
    deckState: freshDeckState(),
    streak: 0,
    inv: { scout: 0, radar: 0, torpedo: 0, missile: 0, airstrike: 0 },
    scouts: [], scans: [],
    stats: { shots: 0, hits: 0, questions: 0, correct: 0, bestStreak: 0, sunk: 0 }
  };
}

function newPlayer(name, isBot, fleetLen) {
  return {
    name, isBot,
    token: crypto.randomBytes(8).toString('hex'),
    ws: null, connected: !isBot, left: false, dcTimer: null,
    ...freshBattlePlayerFields(fleetLen)
  };
}

function buildFleet(fleetSpec, list) {
  if (!Array.isArray(list) || list.length !== fleetSpec.length) return null;
  const grid = makeGrid(), ships = fleetSpec.map(() => null);
  for (const s of list) {
    if (!s || !Number.isInteger(s.id) || s.id < 0 || s.id >= fleetSpec.length || ships[s.id] || typeof s.horiz !== 'boolean') return null;
    const spec = fleetSpec[s.id];
    const cells = shipCells(spec, s.r, s.c, s.horiz);
    if (!cells.every(([r, c]) => inBounds(r, c) && grid[r][c].ship === null)) return null;
    cells.forEach(([r, c]) => { grid[r][c].ship = s.id; });
    ships[s.id] = {
      id: s.id, kind: spec.kind, name: spec.name, w: spec.w, h: spec.h,
      r: s.r, c: s.c, horiz: s.horiz, size: cells.length, cells, hits: 0, sunk: false
    };
  }
  return { grid, ships };
}

function randomFleet(fleetSpec) {
  for (;;) {
    const grid = makeGrid(), placed = [];
    let ok = true;
    for (const spec of fleetSpec) {
      let fit = false;
      for (let t = 0; t < 260; t++) {
        const horiz = Math.random() < 0.5;
        const { cols, rows } = shipDims(spec, horiz);
        const r = rnd(SIZE - rows + 1), c = rnd(SIZE - cols + 1);
        const cells = shipCells(spec, r, c, horiz);
        if (cells.every(([a, b]) => grid[a][b].ship === null)) {
          cells.forEach(([a, b]) => { grid[a][b].ship = spec.id; });
          placed.push({ id: spec.id, r, c, horiz });
          fit = true; break;
        }
      }
      if (!fit) { ok = false; break; }
    }
    if (ok) {
      const built = buildFleet(fleetSpec, placed);
      if (built) return built;
    }
  }
}

/* ---------- shuffled multi-type questions (no levels) ---------- */
let qCounter = 0;
const FORMAT_LABEL = Object.fromEntries(QUESTION_FORMATS.map(f => [f.id, f.label]));

const OBJECTIVE_PLACEHOLDERS = [
  {
    prompt: 'Which word is an adverb in: "The destroyer sailed swiftly across the bay."?',
    options: ['swiftly', 'destroyer', 'across', 'bay'],
    answer: 0,
    explanation: '"swiftly" is an adverb describing how the destroyer sailed.'
  },
  {
    prompt: 'Which word is a preposition in: "The submarine hid beneath the waves."?',
    options: ['beneath', 'submarine', 'hid', 'waves'],
    answer: 0,
    explanation: '"beneath" is a preposition showing where the submarine hid.'
  },
  {
    prompt: 'Which word is an adjective in: "A massive carrier guarded the harbor."?',
    options: ['massive', 'carrier', 'guarded', 'harbor'],
    answer: 0,
    explanation: '"massive" is an adjective modifying the noun "carrier".'
  },
  {
    prompt: 'Which word is a conjunction in: "We fired the radar, and we found the fleet."?',
    options: ['and', 'fired', 'radar', 'fleet'],
    answer: 0,
    explanation: '"and" is a coordinating conjunction joining two independent clauses.'
  }
];

const FILL_BLANK_PLACEHOLDERS = [
  {
    prompt: 'Fill in the blank: "The captain steered the ship very ______ through the storm." (adverb form of "careful")',
    answers: ['carefully'],
    explanation: 'Use the adverb "carefully" to modify the verb "steered".'
  },
  {
    prompt: 'Fill in the blank: "Each of the battleships ______ a strong steel hull." (has / have)',
    answers: ['has'],
    explanation: '"Each" is singular, so it takes the singular verb "has".'
  },
  {
    prompt: 'Fill in the blank: "The crew raised ______ anchor before sunrise." (their / there / they\'re)',
    answers: ['their'],
    explanation: '"their" is a possessive determiner showing ownership.'
  },
  {
    prompt: 'Fill in the blank: "The patrol boat moved ______ than the heavy carrier." (comparative of "fast")',
    answers: ['faster'],
    explanation: 'Use the comparative "faster" when comparing two ships.'
  },
  {
    prompt: 'Fill in the blank: "Neither the cruiser nor the destroyers ______ damaged." (was / were)',
    answers: ['were'],
    explanation: 'With "neither...nor", the verb agrees with the closer plural noun "destroyers" ("were").'
  }
];

const BUILDER_PLACEHOLDERS = [
  {
    words: ['The', 'brave', 'captain', 'sailed', 'swiftly.'],
    explanation: 'Subject ("The brave captain") + verb ("sailed") + adverb ("swiftly.").'
  },
  {
    words: ['Our', 'radar', 'detected', 'two', 'hidden', 'ships.'],
    explanation: 'Subject ("Our radar") + verb ("detected") + object ("two hidden ships.").'
  },
  {
    words: ['The', 'swift', 'destroyer', 'guarded', 'the', 'harbor.'],
    explanation: 'Adjective ("swift") precedes the noun ("destroyer"), followed by the verb and object.'
  },
  {
    words: ['The', 'submarine', 'dove', 'silently', 'beneath', 'waves.'],
    explanation: 'Adverb ("silently") modifies the verb ("dove"), followed by the prepositional phrase.'
  }
];

const SPOT_ERROR_PLACEHOLDERS = [
  {
    sentence: 'The brave sailor steered the ship very careful through the fog.',
    answer: 7,
    explanation: '"careful" is an adjective — use the adverb "carefully" to modify the verb "steered".'
  },
  {
    sentence: 'Each of the battleships have a radar system on deck.',
    answer: 4,
    explanation: '"Each" is a singular pronoun, so the verb should be singular "has" instead of "have".'
  },
  {
    sentence: 'Her and the captain checked the ocean map before sailing.',
    answer: 0,
    explanation: 'Use the subject pronoun "She" ("She and the captain"), not the object pronoun "Her".'
  },
  {
    sentence: 'The crew raised there anchor and sailed toward the island.',
    answer: 3,
    explanation: '"there" refers to a place — use the possessive determiner "their" to show ownership.'
  },
  {
    sentence: 'The fast destroyer moved quickest than the heavy carrier.',
    answer: 4,
    explanation: 'Use the comparative "quicker" (not the superlative "quickest") when comparing two ships.'
  },
  {
    sentence: 'Neither the submarine nor the patrol boats was spotted by radar.',
    answer: 7,
    explanation: 'With "neither...nor", the verb agrees with the closer plural noun "patrol boats", so use "were".'
  },
  {
    sentence: 'The fighter jet flew swift across the stormy sky.',
    answer: 4,
    explanation: '"swift" is an adjective — use the adverb "swiftly" to modify the verb "flew".'
  },
  {
    sentence: 'The sailors was watching the horizon for incoming torpedoes.',
    answer: 2,
    explanation: '"sailors" is plural, so the helping verb should be "were", not "was".'
  }
];

function questionKey(raw) {
  if (!raw) return '';
  return `${raw.format || ''}|${raw.prompt || ''}|${Array.isArray(raw.words) ? raw.words.join(' ') : ''}|${Array.isArray(raw.answer) ? raw.answer.join(' ') : ''}`;
}

function shuffleNoBackToBack(items, lastKey) {
  const bag = shuffle(items);
  if (lastKey && bag.length > 1 && questionKey(bag[bag.length - 1]) === lastKey) {
    const swapIdx = rnd(bag.length - 1);
    [bag[bag.length - 1], bag[swapIdx]] = [bag[swapIdx], bag[bag.length - 1]];
  }
  return bag;
}

function shuffleTilesNotSolved(tiles, answer) {
  const target = answer.join(' ');
  const distinct = new Set(tiles);
  if (distinct.size < 2) return tiles.slice();
  for (let tries = 0; tries < 12; tries++) {
    const out = shuffle(tiles);
    if (out.join(' ') !== target) return out;
  }
  const out = tiles.slice();
  const diffIdx = out.findIndex(t => t !== out[0]);
  if (diffIdx > 0) [out[0], out[diffIdx]] = [out[diffIdx], out[0]];
  return out;
}

function drawNextDeckQuestion(room, player) {
  const populated = getAllDecks().filter(d => d.questions.length > 0);
  if (!populated.length) return null;

  const byId = new Map(populated.map(d => [d.id, d]));
  const ds = player.deckState || (player.deckState = freshDeckState());

  if (!ds.activeDeckId) {
    const startDeck = (player.deckId && byId.get(player.deckId)) || populated[0];
    ds.activeDeckId = startDeck.id;
    ds.activeDeckName = startDeck.name;
    ds.bag = shuffleNoBackToBack(startDeck.questions, ds.lastQKey);
    ds.completedDecks = [];
    ds.deckQueue = shuffle(populated.filter(d => d.id !== startDeck.id).map(d => d.id));
  }

  if (!ds.bag.length) {
    const prevId = ds.activeDeckId;
    const prevName = ds.activeDeckName || byId.get(prevId)?.name || 'Question Deck';
    if (prevId && !ds.completedDecks.includes(prevId)) ds.completedDecks.push(prevId);

    // Pick up any newly published populated decks not yet queued or completed in this cycle
    const known = new Set([...ds.completedDecks, ...ds.deckQueue]);
    const extra = populated.filter(d => !known.has(d.id)).map(d => d.id);
    if (extra.length) ds.deckQueue = shuffle([...ds.deckQueue, ...extra]);

    let nextDeck = null;
    while (ds.deckQueue.length && !nextDeck) {
      const candidateId = ds.deckQueue.shift();
      const candidate = byId.get(candidateId);
      if (candidate && candidate.questions.length) nextDeck = candidate;
    }

    if (nextDeck) {
      ds.activeDeckId = nextDeck.id;
      ds.activeDeckName = nextDeck.name;
      ds.bag = shuffleNoBackToBack(nextDeck.questions, ds.lastQKey);
      event(room, `📚 ${player.name} finished "${prevName}" — switching to shuffled deck "${nextDeck.name}"!`);
    } else {
      ds.cycle++;
      ds.completedDecks = [];
      const allIds = shuffle(populated.map(d => d.id));
      if (allIds.length > 1 && allIds[0] === prevId) {
        const swapIdx = 1 + rnd(allIds.length - 1);
        [allIds[0], allIds[swapIdx]] = [allIds[swapIdx], allIds[0]];
      }
      const restartDeck = byId.get(allIds.shift());
      ds.activeDeckId = restartDeck.id;
      ds.activeDeckName = restartDeck.name;
      ds.deckQueue = allIds;
      ds.bag = shuffleNoBackToBack(restartDeck.questions, ds.lastQKey);
      if (populated.length > 1) {
        event(room, `🔀 ${player.name} completed all question decks — reshuffling full question bank (next: "${restartDeck.name}")!`);
      } else {
        event(room, `🔀 ${player.name} finished "${restartDeck.name}" — reshuffling deck for a new round!`);
      }
    }
  }

  const raw = ds.bag.pop();
  ds.lastQKey = questionKey(raw);
  const deckName = ds.activeDeckName || byId.get(ds.activeDeckId)?.name || 'Question Deck';
  return { raw, deckName };
}

function makeQuestion(room, player) {
  const drawn = drawNextDeckQuestion(room, player);
  let raw, format, kind, deckName;

  if (drawn && drawn.raw) {
    raw = drawn.raw;
    deckName = drawn.deckName;
    format = raw.format || (raw.kind === 'builder' ? 'builder' : (raw.kind === 'spot' ? 'spot-error' : (raw.kind === 'blank' ? 'fill-blank' : 'objective')));
    kind = raw.kind || (format === 'builder' ? 'builder' : (format === 'spot-error' ? 'spot' : (format === 'fill-blank' ? 'blank' : 'choice')));
  } else {
    deckName = 'Practice Deck';
    let pBag = room.bags.__ph;
    if (!pBag || !pBag.length) pBag = room.bags.__ph = shuffle(QUESTION_FORMATS);
    const fmt = pBag.pop();
    format = fmt.id;
    kind = fmt.kind;
    if (kind === 'builder') {
      let bBag = room.bags.__ph_b;
      if (!bBag || !bBag.length) bBag = room.bags.__ph_b = shuffle(BUILDER_PLACEHOLDERS);
      const sample = bBag.pop();
      raw = {
        prompt: 'Arrange the word tiles in the correct order:',
        tiles: sample.words.slice(),
        answer: sample.words.slice(),
        explanation: sample.explanation
      };
    } else if (kind === 'blank') {
      let fbBag = room.bags.__ph_fb;
      if (!fbBag || !fbBag.length) fbBag = room.bags.__ph_fb = shuffle(FILL_BLANK_PLACEHOLDERS);
      const sample = fbBag.pop();
      raw = {
        prompt: sample.prompt,
        answers: sample.answers.slice(),
        explanation: sample.explanation
      };
    } else if (kind === 'spot') {
      let seBag = room.bags.__ph_se;
      if (!seBag || !seBag.length) seBag = room.bags.__ph_se = shuffle(SPOT_ERROR_PLACEHOLDERS);
      const sample = seBag.pop();
      const words = sample.sentence.split(/\s+/);
      raw = {
        prompt: 'Click the incorrect word in the sentence:',
        words,
        answer: sample.answer,
        explanation: sample.explanation
      };
    } else {
      let obBag = room.bags.__ph_ob;
      if (!obBag || !obBag.length) obBag = room.bags.__ph_ob = shuffle(OBJECTIVE_PLACEHOLDERS);
      const sample = obBag.pop();
      raw = {
        prompt: sample.prompt,
        options: sample.options.slice(),
        answer: sample.answer,
        explanation: sample.explanation
      };
    }
  }

  const q = {
    id: ++qCounter,
    deckName,
    format,
    formatLabel: FORMAT_LABEL[format] || 'Parts of Speech',
    type: kind,
    prompt: raw.prompt,
    explanation: raw.explanation || ''
  };
  if (kind === 'builder') {
    q.tiles = shuffleTilesNotSolved(raw.tiles || raw.answer, raw.answer);
    q.answer = raw.answer;
  } else if (kind === 'blank') {
    q.answers = (raw.answers || []).slice();
  } else if (kind === 'spot') {
    q.words = (raw.words || []).slice();
    q.correctIndex = raw.answer;
  } else {
    const opts = shuffle(raw.options.map((t, i) => ({ text: t, correct: i === raw.answer })));
    q.options = opts.map(o => o.text);
    q.correctIndex = opts.findIndex(o => o.correct);
  }
  return q;
}
const publicQuestion = q => q && ({
  id: q.id, deckName: q.deckName, formatLabel: q.formatLabel,
  type: q.type, prompt: q.prompt, options: q.options, tiles: q.tiles, words: q.words
});

/* ---------- rooms ---------- */
const rooms = new Map();
function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    const code = Array.from({ length: 4 }, () => chars[rnd(chars.length)]).join('');
    if (!rooms.has(code)) return code;
  }
}
function createRoom(name, withBot, rawSettings) {
  const settings = normalizeSettings(rawSettings);
  const fleet = fleetFromSettings(settings);
  const room = {
    code: newCode(),
    settings,
    fleet,
    players: [newPlayer(name, false, fleet.length), null],
    phase: 'lobby', current: 0, first: 0, coin: null, turnPhase: '', question: null,
    turnDeadline: null, turnTimer: null,
    battleStartedAt: null, battleEndedAt: null,
    winner: null, reason: '', timers: [], bags: {}, rematchVotes: new Set()
  };
  rooms.set(room.code, room);
  if (withBot) addBot(room);
  return room;
}
function setupBotFleet(room) {
  const bot = room.players[1];
  const built = randomFleet(room.fleet);
  bot.grid = built.grid; bot.ships = built.ships; bot.placed = true;
  const all = getAllDecks();
  const populated = all.filter(d => d.questions.length > 0);
  room.players[0].deckId = populated.length ? populated[0].id : 'placeholder';
}
function addBot(room) {
  room.players[1] = newPlayer('Captain Bot', true, room.fleet.length);
  setupBotFleet(room);
  room.phase = 'setup';
}
function clearTurnTimer(room) {
  if (room.turnTimer) { clearTimeout(room.turnTimer); room.turnTimer = null; }
  room.turnDeadline = null;
}
function resetForRematch(room) {
  room.timers.forEach(clearTimeout);
  room.timers = [];
  clearTurnTimer(room);
  room.bags = {};
  room.rematchVotes.clear();
  room.phase = 'setup';
  room.coin = null;
  room.turnPhase = '';
  room.question = null;
  room.battleStartedAt = null;
  room.battleEndedAt = null;
  room.winner = null;
  room.reason = '';
  room.players.forEach(p => { if (p) Object.assign(p, freshBattlePlayerFields(room.fleet.length)); });
  if (room.players[1] && room.players[1].isBot) setupBotFleet(room);
  broadcast(room);
}
function deleteRoom(room) {
  room.timers.forEach(clearTimeout);
  clearTurnTimer(room);
  room.players.forEach(p => p && p.dcTimer && clearTimeout(p.dcTimer));
  rooms.delete(room.code);
}
const later = (room, ms, fn) => { const t = setTimeout(() => { room.timers = room.timers.filter(x => x !== t); fn(); }, ms); room.timers.push(t); };

function send(p, obj) { if (p && !p.isBot && p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(obj)); }
function event(room, text) { room.players.forEach(p => send(p, { type: 'event', text })); }

function view(room, i) {
  const me = room.players[i], opp = room.players[1 - i];
  const over = room.phase === 'over';
  const v = {
    type: 'state', code: room.code, phase: room.phase, you: i,
    isHost: i === 0,
    isBotMatch: !!(opp && opp.isBot),
    settings: room.settings,
    fleet: room.fleet,
    names: room.players.map(p => (p ? p.name : null)),
    oppConnected: opp ? (opp.isBot || opp.connected) : false,
    current: room.current, first: room.first, coin: room.coin, turnPhase: room.turnPhase,
    turnDeadline: room.turnDeadline,
    turnDuration: room.settings.turnSeconds || 0,
    battleStartedAt: room.battleStartedAt,
    battleEndedAt: room.battleEndedAt,
    serverNow: Date.now(),
    winner: room.winner, reason: room.reason,
    rematchWaiting: room.rematchVotes.has(i),
    oppWantsRematch: room.rematchVotes.has(1 - i),
    setup: { meReady: me.placed && !!opp && opp.deckId !== null, oppReady: !!opp && opp.placed && me.deckId !== null },
    me: { grid: me.grid, ships: me.ships, streak: me.streak, inv: me.inv, scouts: me.scouts, scans: me.scans, stats: me.stats },
    enemy: null,
    question: room.current === i && room.turnPhase === 'question' ? publicQuestion(room.question) : null
  };
  if (opp && opp.placed) {
    v.enemy = {
      grid: opp.grid.map(row => row.map(c => (!c.shot ? 0 : c.ship === null ? 1 : 2))),
      sunk: opp.ships.filter(s => s && s.sunk).map(s => ({
        id: s.id, kind: s.kind, name: s.name, w: s.w, h: s.h, r: s.r, c: s.c, horiz: s.horiz, cells: s.cells, sunk: true
      })),
      fleetStatus: opp.ships.map(s => ({ id: s.id, kind: s.kind, name: s.name, w: s.w, h: s.h, sunk: s.sunk })),
      shipsLeft: opp.ships.filter(s => s && !s.sunk).length
    };
    if (over) {
      v.enemy.reveal = opp.ships;
      v.enemy.stats = opp.stats;
    }
  }
  return v;
}
function broadcast(room) { room.players.forEach((p, i) => { if (p && !p.isBot) send(p, view(room, i)); }); }

/* ---------- game flow ---------- */
function maybeStart(room) {
  const [a, b] = room.players;
  if (room.phase !== 'setup' || !a || !b || !a.placed || !b.placed || a.deckId === null || b.deckId === null) return;
  const caller = b.isBot ? 0 : rnd(2);
  room.phase = 'coin';
  room.coin = { caller, call: null, result: null, winner: null };
  broadcast(room);
}
function resolveCoinCall(room, callerIdx, side) {
  if (room.phase !== 'coin' || !room.coin || room.coin.caller !== callerIdx || room.coin.call) return;
  if (side !== 'heads' && side !== 'tails') return;
  const result = rnd(2) === 0 ? 'heads' : 'tails';
  const winner = result === side ? callerIdx : 1 - callerIdx;
  room.coin = { caller: callerIdx, call: side, result, winner };
  room.first = room.current = winner;
  broadcast(room);
  later(room, 2800, () => {
    if (room.phase !== 'coin') return;
    room.phase = 'battle';
    room.battleStartedAt = Date.now();
    room.battleEndedAt = null;
    beginTurn(room);
  });
}

function armTurnTimer(room) {
  clearTurnTimer(room);
  const p = room.players[room.current];
  if (!room.settings.turnSeconds || !p || p.isBot || room.phase !== 'battle') return;
  const ms = room.settings.turnSeconds * 1000;
  room.turnDeadline = Date.now() + ms;
  room.turnTimer = setTimeout(() => {
    room.turnTimer = null;
    room.turnDeadline = null;
    if (room.phase !== 'battle') return;
    const curP = room.players[room.current];
    curP.streak = 0;
    room.question = null;
    event(room, `⏱ ${curP.name} ran out of time – turn skipped!`);
    nextTurn(room);
  }, ms);
}

function beginTurn(room) {
  const p = room.players[room.current];
  room.turnPhase = 'question';
  room.question = p.isBot ? null : makeQuestion(room, p);
  armTurnTimer(room);
  broadcast(room);
  if (p.isBot) botTurn(room);
}
function nextTurn(room) { clearTurnTimer(room); room.current = 1 - room.current; beginTurn(room); }

function anyPowerupEnabled(settings) {
  return Object.values(settings.powerups).some(Boolean);
}

function applyAnswer(room, p, correct) {
  p.stats.questions++;
  let reward = null;
  if (correct) {
    p.stats.correct++;
    p.streak++;
    if (p.streak > p.stats.bestStreak) p.stats.bestStreak = p.streak;
    const candidate = STREAK_REWARDS[p.streak] || null;
    if (candidate && room.settings.powerups[candidate]) {
      reward = candidate;
      p.inv[reward]++;
    }
    if (p.streak >= STREAK_MAX) p.streak = 0;
  } else {
    p.streak = 0;
  }
  return reward;
}

function fire(shooterP, opp, cells) {
  const res = { hits: 0, misses: 0, sunk: [], sunkShips: [], struck: [] };
  cells.forEach(([r, c]) => {
    const d = opp.grid[r][c];
    if (d.shot) return;
    d.shot = true;
    shooterP.stats.shots++;
    const hit = d.ship !== null;
    res.struck.push({ r, c, hit });
    if (hit) {
      const s = opp.ships[d.ship];
      s.hits++; res.hits++; shooterP.stats.hits++;
      if (s.hits === s.size) {
        s.sunk = true;
        res.sunk.push(s.name);
        res.sunkShips.push({ id: s.id, name: s.name, kind: s.kind, r: s.r, c: s.c, w: s.w, h: s.h, horiz: s.horiz, cells: s.cells });
        shooterP.stats.sunk++;
      }
    } else res.misses++;
  });
  return res;
}
function describe(res) {
  let t = res.hits ? `💥 ${res.hits} hit${res.hits > 1 ? 's' : ''}!` : '💦 Miss.';
  if (res.hits && res.misses) t += ` (${res.misses} miss${res.misses > 1 ? 'es' : ''})`;
  if (res.sunk.length) t += ` 🔥 Sunk: ${res.sunk.join(', ')}!`;
  return t;
}
function countShipCells(opp, cells) { return cells.filter(([r, c]) => opp.grid[r][c].ship !== null && !opp.grid[r][c].shot).length; }

function finishShot(room, res, weapon, meta, prefix) {
  const shooter = room.current;
  const p = room.players[shooter], opp = room.players[1 - shooter];
  clearTurnTimer(room);
  room.players.forEach(pl => send(pl, {
    type: 'shot', shooter, target: 1 - shooter, weapon, meta: meta || {}, struck: res.struck, sunk: res.sunk, sunkShips: res.sunkShips
  }));
  event(room, `${p.name}: ${prefix ? prefix + ' ' : ''}${describe(res)}`);
  if (opp.ships.every(s => s.sunk)) {
    room.phase = 'over'; room.winner = shooter; room.turnPhase = ''; room.question = null;
    room.battleEndedAt = Date.now();
    room.timers.forEach(clearTimeout); room.timers = [];
    broadcast(room);
    return;
  }
  // Custom rule: Bonus shot on hit (Plato classic style)
  if (room.settings.extraShotOnHit && res.hits > 0) {
    event(room, `🎯 ${p.name} scored a hit — bonus shot!`);
    room.turnPhase = 'aim';
    armTurnTimer(room);
    broadcast(room);
    if (p.isBot) later(room, 950, () => { if (room.phase === 'battle' && room.current === shooter) botShoot(room); });
    return;
  }
  nextTurn(room);
}

/* ---------- computer opponent ---------- */
function botTurn(room) {
  const p = room.players[room.current];
  later(room, 1100, () => {
    if (room.phase !== 'battle') return;
    const ok = Math.random() < room.settings.botAccuracy;
    const reward = applyAnswer(room, p, ok);
    if (!ok) { event(room, `${p.name} missed the question – turn skipped!`); nextTurn(room); return; }
    event(room, `${p.name} answered right${reward ? ` (+${REWARD_LABEL[reward]})` : ''} — aiming…`);
    room.turnPhase = 'aim'; broadcast(room);
    later(room, 1100, () => { if (room.phase === 'battle') botShoot(room); });
  });
}
function botShoot(room) {
  const p = room.players[room.current], opp = room.players[1 - room.current];
  const [r, c] = botPick(opp);
  if (p.inv.airstrike > 0 && room.settings.powerups.airstrike) {
    const horiz = Math.random() < 0.5;
    p.inv.airstrike--;
    finishShot(room, fire(p, opp, horiz ? fullRow(r) : fullCol(c)), 'airstrike', { r, c, horiz }, '✈️ Airstrike!');
  } else if (p.inv.missile > 0 && room.settings.powerups.missile && Math.random() < 0.85) {
    p.inv.missile--;
    finishShot(room, fire(p, opp, area3x3(r, c)), 'missile', { r, c }, '🚀 Missile!');
  } else if (p.inv.torpedo > 0 && room.settings.powerups.torpedo && Math.random() < 0.8) {
    const horiz = Math.random() < 0.5;
    p.inv.torpedo--;
    finishShot(room, fire(p, opp, torpedoLine(r, c, horiz)), 'torpedo', { r, c, horiz }, '⚓ Torpedo!');
  } else {
    finishShot(room, fire(p, opp, [[r, c]]), 'shot', { r, c });
  }
}
function botPick(opp) {
  const open = [], hunt = [];
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const d = opp.grid[r][c];
    if (d.shot) continue;
    open.push([r, c]);
    const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
      const a = r + dr, b = c + dc;
      return inBounds(a, b) && opp.grid[a][b].shot && opp.grid[a][b].ship !== null && !opp.ships[opp.grid[a][b].ship].sunk;
    });
    if (adj) hunt.push([r, c]);
  }
  if (hunt.length) return hunt[rnd(hunt.length)];
  const parity = open.filter(([r, c]) => (r + c) % 2 === 0);
  const pool = parity.length ? parity : open;
  return pool[rnd(pool.length)];
}

/* ---------- connections ---------- */
function err(ws, text, code) { ws.send(JSON.stringify({ type: 'error', text, code })); }
const cleanName = (n, d) => (typeof n === 'string' && n.trim() ? n.trim().slice(0, 14) : d);

function isBattleLocked(ctx) {
  return !!(ctx && (ctx.room.phase === 'battle' || ctx.room.phase === 'coin'));
}

function attach(ws, room, i) {
  const p = room.players[i];
  if (p.dcTimer) { clearTimeout(p.dcTimer); p.dcTimer = null; }
  p.ws = ws; p.connected = true; p.left = false;
  ws.inDeckMaker = false;
  ws.ctx = { room, i };
  ws.send(JSON.stringify({ type: 'joined', code: room.code, token: p.token, you: i }));
  broadcast(room);
}
function forfeit(room, i) {
  const opp = room.players[1 - i];
  if (room.phase !== 'over' && opp && !opp.isBot && opp.connected) {
    room.phase = 'over'; room.winner = 1 - i; room.reason = 'forfeit'; room.turnPhase = ''; room.question = null;
    room.battleEndedAt = Date.now();
    clearTurnTimer(room);
    room.timers.forEach(clearTimeout); room.timers = [];
    broadcast(room);
  }
  if (!room.players.some(p => p && !p.isBot && p.connected)) deleteRoom(room);
}
function dropPlayer(ws) {
  const ctx = ws.ctx; if (!ctx) return;
  const { room, i } = ctx, p = room.players[i];
  if (!p || p.ws !== ws) return;
  p.ws = null; p.connected = false;
  if (p.dcTimer) clearTimeout(p.dcTimer);
  p.dcTimer = setTimeout(() => forfeit(room, i), FORFEIT_MS);
  broadcast(room);
}

function handle(ws, m) {
  const ctx = ws.ctx;
  switch (m.type) {
    case 'create': {
      if (ctx) return err(ws, 'You are already in a room.');
      const room = createRoom(cleanName(m.name, 'Player 1'), !!m.bot, m.settings);
      attach(ws, room, 0);
      return;
    }
    case 'join': {
      if (ctx) return err(ws, 'You are already in a room.');
      const room = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!room) return err(ws, 'Room not found. Check the code.');
      if (room.players[1] || room.phase !== 'lobby') return err(ws, 'That room is already full.');
      room.players[1] = newPlayer(cleanName(m.name, 'Player 2'), false, room.fleet.length);
      room.phase = 'setup';
      attach(ws, room, 1);
      return;
    }
    case 'resume': {
      const room = rooms.get(String(m.code || '').toUpperCase());
      const i = room ? room.players.findIndex(p => p && !p.isBot && p.token === m.token) : -1;
      if (i < 0) return err(ws, 'Could not rejoin that game.', 'resume');
      const old = room.players[i].ws;
      if (old && old !== ws) { old.ctx = null; old.close(); }
      attach(ws, room, i);
      return;
    }
    case 'leave': {
      if (!ctx) return;
      const { room, i } = ctx, p = room.players[i];
      ws.ctx = null; p.ws = null; p.connected = false; p.left = true;
      if (p.dcTimer) clearTimeout(p.dcTimer);
      forfeit(room, i);
      if (rooms.has(room.code)) broadcast(room);
      return;
    }
    case 'openDeckMaker': {
      if (isBattleLocked(ctx)) return err(ws, 'Finish the battle before editing question decks.');
      ws.inDeckMaker = true;
      ws.send(JSON.stringify({ type: 'deckLibrary', decks: getAllDecks(), version: getDeckVersion() }));
      return;
    }
    case 'closeDeckMaker': {
      ws.inDeckMaker = false;
      return;
    }
    case 'syncDecks': {
      ws.send(JSON.stringify({ type: 'decks', decks: getDeckSummary(), version: getDeckVersion(), serverNow: Date.now(), remote: false }));
      if (ws.inDeckMaker && !isBattleLocked(ctx)) {
        ws.send(JSON.stringify({ type: 'deckLibrarySync', decks: getAllDecks(), version: getDeckVersion() }));
      }
      return;
    }
    case 'viewDeck': {
      if (isBattleLocked(ctx)) return err(ws, 'Cannot inspect deck cards during an active battle.');
      const d = findDeck(m.id);
      if (!d) return err(ws, 'Question deck not found.');
      ws.send(JSON.stringify({ type: 'deckCards', deck: d }));
      return;
    }
    case 'saveDeck': {
      if (isBattleLocked(ctx)) return err(ws, 'Finish the battle before editing question decks.');
      const saved = saveDeck(m.deck);
      if (!saved) return err(ws, 'Please give your deck a valid name.');
      rooms.forEach(r => {
        if (r.phase !== 'battle') {
          delete r.bags[saved.id];
          r.players.forEach(p => { if (p) p.deckState = freshDeckState(); });
        }
      });
      ws.send(JSON.stringify({ type: 'deckSaved', deck: saved, decks: getAllDecks(), version: getDeckVersion() }));
      broadcastDecks(ws);
      return;
    }
    case 'deleteDeck': {
      if (isBattleLocked(ctx)) return err(ws, 'Finish the battle before editing question decks.');
      const res = deleteDeck(m.id);
      if (!res.ok) return err(ws, res.error);
      rooms.forEach(r => {
        if (r.phase !== 'battle') {
          delete r.bags[m.id];
          r.players.forEach(p => { if (p) p.deckState = freshDeckState(); });
        }
      });
      ws.send(JSON.stringify({ type: 'deckDeleted', id: m.id, decks: getAllDecks(), version: getDeckVersion() }));
      broadcastDecks(ws);
      return;
    }
  }
  if (!ctx) return;
  const { room, i } = ctx, me = room.players[i], opp = room.players[1 - i];

  if (m.type === 'updateSettings') {
    if (i !== 0 || room.phase !== 'lobby') return err(ws, 'Only the host can change settings in the lobby.');
    room.settings = normalizeSettings(m.settings);
    room.fleet = fleetFromSettings(room.settings);
    Object.assign(me, freshBattlePlayerFields(room.fleet.length));
    broadcast(room);
    return;
  }

  if (m.type === 'chat') {
    const text = typeof m.text === 'string' ? m.text.trim().slice(0, 120) : '';
    if (!text) return;
    room.players.forEach(pl => send(pl, { type: 'chat', from: i, name: me.name, text }));
    if (opp && opp.isBot && /hi|hello|hey|gg|good/i.test(text)) {
      const replies = ['Ahoy! ⚓', 'Good luck, Captain!', 'Ready for battle!', 'Nice shot!'];
      later(room, 900, () => send(me, { type: 'chat', from: 1 - i, name: opp.name, text: replies[rnd(replies.length)] }));
    }
    return;
  }

  if (m.type === 'rematch' && room.phase === 'over') {
    if (!opp || (!opp.isBot && !opp.connected)) return err(ws, 'Opponent has left the room.');
    if (opp.isBot) { resetForRematch(room); return; }
    room.rematchVotes.add(i);
    if (room.rematchVotes.size >= 2) resetForRematch(room);
    else { event(room, `${me.name} wants a rematch!`); broadcast(room); }
    return;
  }

  if (m.type === 'surrender' && room.phase === 'battle') {
    room.phase = 'over';
    room.winner = 1 - i;
    room.reason = 'surrender';
    room.turnPhase = '';
    room.question = null;
    room.battleEndedAt = Date.now();
    clearTurnTimer(room);
    room.timers.forEach(clearTimeout);
    room.timers = [];
    event(room, `🏳️ ${me.name} surrendered the battle.`);
    broadcast(room);
    return;
  }

  if (m.type === 'coinCall') {
    if (room.phase !== 'coin' || !room.coin || room.coin.caller !== i || room.coin.call) return err(ws, 'Cannot call the coin now.');
    resolveCoinCall(room, i, m.side);
    return;
  }

  if (m.type === 'ready') {
    if (room.phase !== 'setup' || me.placed || !opp) return err(ws, 'Cannot get ready now.');
    const fleet = buildFleet(room.fleet, m.ships);
    if (!fleet) return err(ws, 'Invalid fleet placement.');
    const requested = m.deckId && m.deckId !== 'placeholder' ? findDeck(m.deckId) : null;
    const populated = getAllDecks().filter(d => d.questions.length > 0);
    const chosenDeck = (requested && requested.questions.length > 0)
      ? requested.id
      : (populated.length ? populated[0].id : 'placeholder');
    me.grid = fleet.grid; me.ships = fleet.ships; me.placed = true;
    if (opp.isBot) { me.deckId = chosenDeck; opp.deckId = chosenDeck; }
    else opp.deckId = chosenDeck;
    broadcast(room);
    maybeStart(room);
    return;
  }

  if (room.phase !== 'battle' || room.current !== i) return err(ws, "It's not your turn.");

  if (m.type === 'answer' && room.turnPhase === 'question' && room.question && m.qid === room.question.id) {
    const q = room.question;
    let correct = false, correctText;
    if (q.type === 'builder') {
      correct = Array.isArray(m.order)
        && m.order.length === q.answer.length
        && m.order.every((t, idx) => String(t) === q.answer[idx]);
      correctText = q.answer.join(' ');
    } else if (q.type === 'blank') {
      const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const given = norm(m.text);
      correct = Boolean(given) && (q.answers || []).some(a => norm(a) === given);
      correctText = (q.answers || [])[0] || '';
    } else if (q.type === 'spot') {
      correct = m.choice === q.correctIndex;
      correctText = q.words[q.correctIndex];
    } else {
      correct = m.choice === q.correctIndex;
      correctText = q.options[q.correctIndex];
    }
    const reward = applyAnswer(room, me, correct);
    send(me, {
      type: 'answerResult',
      correct,
      correctText,
      explanation: q.explanation,
      reward,
      streak: me.streak,
      prompt: q.prompt,
      deckName: q.deckName,
      formatLabel: q.formatLabel,
      sentence: q.type === 'spot' && Array.isArray(q.words) ? q.words.join(' ') : ''
    });
    room.question = null;
    if (correct) {
      room.turnPhase = 'aim';
      armTurnTimer(room);
      broadcast(room);
    } else {
      event(room, `${me.name} answered incorrectly – turn skipped.`);
      nextTurn(room);
    }
    return;
  }

  if (m.type === 'fire' && room.turnPhase === 'aim') {
    const { r, c } = m, w = m.weapon;
    if (!inBounds(r, c)) return err(ws, 'Invalid target.');
    if (w === 'shot') {
      if (opp.grid[r][c].shot) return err(ws, 'You already fired there.');
      finishShot(room, fire(me, opp, [[r, c]]), 'shot', { r, c });
    } else if (w === 'torpedo') {
      if (!room.settings.powerups.torpedo || me.inv.torpedo < 1) return err(ws, 'No torpedoes left.');
      const horiz = m.horiz !== false;
      const cells = torpedoLine(r, c, horiz);
      if (cells.every(([a, b]) => opp.grid[a][b].shot)) return err(ws, 'Everything along that line is already hit.');
      me.inv.torpedo--;
      finishShot(room, fire(me, opp, cells), 'torpedo', { r, c, horiz }, '⚓ Torpedo!');
    } else if (w === 'missile') {
      if (!room.settings.powerups.missile || me.inv.missile < 1) return err(ws, 'No missiles left.');
      const cells = area3x3(r, c);
      if (cells.every(([a, b]) => opp.grid[a][b].shot)) return err(ws, 'Everything there is already hit.');
      me.inv.missile--;
      finishShot(room, fire(me, opp, cells), 'missile', { r, c }, '🚀 Missile!');
    } else if (w === 'airstrike') {
      if (!room.settings.powerups.airstrike || me.inv.airstrike < 1) return err(ws, 'No airstrikes left.');
      const horiz = m.horiz !== false;
      const cells = horiz ? fullRow(r) : fullCol(c);
      if (cells.every(([a, b]) => opp.grid[a][b].shot)) return err(ws, `That entire ${horiz ? 'row' : 'column'} is already cleared.`);
      me.inv.airstrike--;
      finishShot(room, fire(me, opp, cells), 'airstrike', { r, c, horiz }, '✈️ Carrier Airstrike!');
    } else if (w === 'radar') {
      if (!room.settings.powerups.radar || me.inv.radar < 1) return err(ws, 'No radar left.');
      const n = countShipCells(opp, area3x3(r, c));
      me.inv.radar--; me.scans.push({ r, c, n });
      send(me, { type: 'info', kind: 'radar', r, c, text: `📡 Radar: ${n} hidden ship square${n === 1 ? '' : 's'} in that 3×3 zone.` });
      broadcast(room);
    } else if (w === 'scout') {
      if (!room.settings.powerups.scout || me.inv.scout < 1) return err(ws, 'No scouts left.');
      const found = countShipCells(opp, cross5(r, c)) > 0;
      me.inv.scout--; me.scouts.push({ r, c, found });
      const coord = `${'ABCDEFGHIJ'[c]}${r + 1}`;
      send(me, {
        type: 'info', kind: 'scout', r, c, found,
        text: found
          ? `🔎 Scout at ${coord}: Ship detected in that 5-square + cross!`
          : `🔎 Scout at ${coord}: All clear in that 5-square + cross.`
      });
      broadcast(room);
    }
  }
}

const activeServers = new Set();
function broadcastDecks(originWs = null) {
  const summary = getDeckSummary();
  const version = getDeckVersion();
  const serverNow = Date.now();
  const fullDecks = getAllDecks();
  const msgSelf = JSON.stringify({ type: 'decks', decks: summary, version, serverNow, remote: false });
  const msgRemote = JSON.stringify({ type: 'decks', decks: summary, version, serverNow, remote: true });
  const libSyncMsg = JSON.stringify({ type: 'deckLibrarySync', decks: fullDecks, version });

  activeServers.forEach(wss => wss.clients.forEach(ws => {
    if (ws.readyState !== 1) return;
    const isRemote = ws !== originWs;
    ws.send(isRemote ? msgRemote : msgSelf);
    if (isRemote && ws.inDeckMaker && !isBattleLocked(ws.ctx)) ws.send(libSyncMsg);
  }));
}

onDecksDiskChange(() => broadcastDecks(null));

export function attachGame(httpServer, { path: wsPath = '/ws' } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });
  activeServers.add(wss);
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== wsPath) return;
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });
  wss.on('connection', ws => {
    ws.isAlive = true;
    ws.inDeckMaker = false;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.send(JSON.stringify({ type: 'hello', decks: getDeckSummary(), version: getDeckVersion(), serverNow: Date.now() }));
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.type !== 'string') return;
      try { handle(ws, m); } catch (e) { console.error(e); err(ws, 'Server error.'); }
    });
    ws.on('close', () => dropPlayer(ws));
  });

  const heartbeat = setInterval(() => wss.clients.forEach(ws => { if (!ws.isAlive) return ws.terminate(); ws.isAlive = false; ws.ping(); }), 30000);
  httpServer.on('close', () => { clearInterval(heartbeat); activeServers.delete(wss); });
  return wss;
}
