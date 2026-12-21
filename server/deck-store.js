/* Global persistent JSON deck store (server/global-decks.json).
 * Every published deck is global and immediately visible to all online players.
 * No levels: every deck mixes & shuffles multiple question formats together. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import SEED_DECKS from './questions.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(DIR, 'global-decks.json');
const LEGACY_PATH = path.join(DIR, 'custom-decks.json');

export const QUESTION_FORMATS = [
  { id: 'objective',  label: 'Objective Question',            kind: 'choice' },
  { id: 'fill-blank', label: 'Fill in the Blank',             kind: 'blank' },
  { id: 'builder',    label: 'Build Sentence in Order',       kind: 'builder' },
  { id: 'spot-error', label: 'Click the Error in a Sentence', kind: 'spot' }
];
const FORMAT_MAP = Object.fromEntries(QUESTION_FORMATS.map(f => [f.id, f]));
const LEGACY_FORMAT = {
  'pick-word': 'objective',
  'pick-sentence': 'objective',
  'choice': 'objective',
  'mcq': 'objective',
  'multiple-choice': 'objective',
  'multiple_choice': 'objective',
  'blank': 'fill-blank',
  'fill_blank': 'fill-blank',
  'fill-in-the-blank': 'fill-blank',
  'fill_in_the_blank': 'fill-blank',
  'subjective': 'fill-blank',
  'sentence-builder': 'builder',
  'sentence_builder': 'builder',
  'arrange': 'builder',
  'order': 'builder',
  'spot': 'spot-error',
  'spot_error': 'spot-error',
  'error': 'spot-error',
  'error-correction': 'spot-error',
  'error_correction': 'spot-error'
};

function resolveOptionIndex(rawAns, options) {
  if (Number.isInteger(rawAns) && rawAns >= 0 && rawAns < options.length) return rawAns;
  if (typeof rawAns === 'string') {
    const t = rawAns.trim();
    if (/^[0-3]$/.test(t)) {
      const idx = parseInt(t, 10);
      if (idx >= 0 && idx < options.length) return idx;
    }
    const letterMatch = /^([A-Da-d])(?:[.)\s]|$)/.exec(t);
    if (letterMatch) {
      const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
      if (idx >= 0 && idx < options.length) return idx;
    }
    const lower = t.toLowerCase();
    const byText = options.findIndex(o => o.toLowerCase() === lower);
    if (byText >= 0) return byText;
  }
  return 0;
}

function resolveWordIndex(rawAns, words) {
  if (Number.isInteger(rawAns) && rawAns >= 0 && rawAns < words.length) return rawAns;
  if (typeof rawAns === 'string') {
    const t = rawAns.trim();
    if (/^\d+$/.test(t)) {
      const idx = parseInt(t, 10);
      if (idx >= 0 && idx < words.length) return idx;
    }
    const clean = s => s.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    const target = clean(t);
    const exact = words.findIndex(w => w.toLowerCase() === t.toLowerCase());
    if (exact >= 0) return exact;
    if (target) {
      const byClean = words.findIndex(w => clean(w) === target);
      if (byClean >= 0) return byClean;
    }
  }
  return 0;
}

export function normalizeQuestion(q) {
  if (!q || typeof q !== 'object') return null;
  const rawPrompt = typeof q.prompt === 'string' ? q.prompt : (typeof q.question === 'string' ? q.question : (typeof q.text === 'string' ? q.text : ''));
  const prompt = rawPrompt.trim().slice(0, 260);
  if (!prompt) return null;
  const explanation = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 320) : '';

  const rawFmtKey = String(q.format || q.type || '').trim().toLowerCase();
  const mappedFmt = rawFmtKey ? (LEGACY_FORMAT[rawFmtKey] || rawFmtKey) : null;
  let format = mappedFmt && FORMAT_MAP[mappedFmt] ? mappedFmt : null;
  if (!format) {
    const isBuilder = q.kind === 'builder' || (Array.isArray(q.tiles) && !q.options);
    const isSpot = q.kind === 'spot' || Array.isArray(q.words) || (typeof q.sentence === 'string' && q.sentence.trim() && !q.options);
    const isBlank = q.kind === 'blank' || Array.isArray(q.answers) || (typeof q.answer === 'string' && !q.options && !Array.isArray(q.words));
    format = isBuilder ? 'builder' : (isSpot ? 'spot-error' : (isBlank ? 'fill-blank' : 'objective'));
  }
  const kind = FORMAT_MAP[format].kind;

  if (kind === 'builder') {
    let rawTiles = [];
    if (Array.isArray(q.answer) && q.answer.length) rawTiles = q.answer;
    else if (Array.isArray(q.tiles) && q.tiles.length) rawTiles = q.tiles;
    else if (typeof q.answer === 'string' && q.answer.trim()) {
      const s = q.answer.trim();
      rawTiles = s.includes('|') ? s.split('|') : s.split(/\s+/);
    } else if (typeof q.tiles === 'string' && q.tiles.trim()) {
      const s = q.tiles.trim();
      rawTiles = s.includes('|') ? s.split('|') : s.split(/\s+/);
    }
    const answer = rawTiles.map(t => String(t || '').trim()).filter(Boolean).slice(0, 14);
    if (answer.length < 2) return null;
    return { format, kind: 'builder', prompt, tiles: answer.slice(), answer, explanation };
  }

  if (kind === 'blank') {
    let rawAns = [];
    if (Array.isArray(q.answers)) rawAns = q.answers;
    else if (Array.isArray(q.answer)) rawAns = q.answer;
    else if (typeof q.answer === 'string') rawAns = q.answer.split('|');
    else if (typeof q.answers === 'string') rawAns = q.answers.split('|');
    const answers = rawAns.map(a => String(a || '').trim().slice(0, 80)).filter(Boolean).slice(0, 6);
    if (!answers.length) return null;
    return { format, kind: 'blank', prompt, answers, explanation };
  }

  if (kind === 'spot') {
    let rawWords = [];
    if (Array.isArray(q.words)) {
      rawWords = q.words;
    } else if (typeof q.sentence === 'string' && q.sentence.trim()) {
      const s = q.sentence.trim();
      rawWords = s.includes('|') ? s.split('|') : s.split(/\s+/);
    } else if (Array.isArray(q.options)) {
      rawWords = q.options;
    }
    const words = rawWords.map(w => String(w || '').trim()).filter(Boolean).slice(0, 32);
    if (words.length < 2) return null;
    const ans = resolveWordIndex(q.answer, words);
    return { format, kind: 'spot', prompt, words, answer: ans, explanation };
  }

  let optSrc = [];
  if (Array.isArray(q.options)) optSrc = q.options;
  else if (q.options && typeof q.options === 'object') optSrc = Object.values(q.options);
  else if (Array.isArray(q.choices)) optSrc = q.choices;
  const rawOpts = optSrc.map(o => String(o || '').trim()).filter(Boolean).slice(0, 4);
  if (rawOpts.length < 2) return null;
  const ans = resolveOptionIndex(q.answer, rawOpts);
  return { format, kind: 'choice', prompt, options: rawOpts, answer: ans, explanation };
}

export function normalizeDeck(input, existingId = null) {
  if (!input || typeof input !== 'object') return null;
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const author = typeof input.author === 'string' && input.author.trim() ? input.author.trim().slice(0, 20) : 'Community';
  const rawId = existingId || (typeof input.id === 'string' && input.id.trim() ? input.id.trim() : '');
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || ('deck-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6));
  const questions = Array.isArray(input.questions)
    ? input.questions.map(normalizeQuestion).filter(Boolean).slice(0, 200)
    : [];
  return { id, name, author, global: true, updatedAt: input.updatedAt || Date.now(), questions };
}

let decks = [];
let deckVersion = 1;
let lastDiskMtimeMs = 0;
let suppressWatchUntil = 0;
const externalListeners = new Set();

function load() {
  // Remove legacy file if left over
  try { if (fs.existsSync(LEGACY_PATH)) fs.unlinkSync(LEGACY_PATH); } catch {}
  try {
    if (fs.existsSync(STORE_PATH)) {
      const stat = fs.statSync(STORE_PATH);
      lastDiskMtimeMs = stat.mtimeMs;
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (Array.isArray(parsed)) {
        decks = parsed.map(d => normalizeDeck(d, d.id)).filter(Boolean);
        return;
      }
    }
  } catch (e) {
    console.error('Failed to read global-decks.json:', e.message);
  }
  decks = (SEED_DECKS || []).map(d => normalizeDeck(d, d.id)).filter(Boolean);
}

function persist() {
  const payload = JSON.stringify(decks, null, 2);
  const tmpPath = STORE_PATH + '.tmp';
  suppressWatchUntil = Date.now() + 1500;
  try {
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    fs.writeFileSync(STORE_PATH, payload, 'utf8');
  }
  try { lastDiskMtimeMs = fs.statSync(STORE_PATH).mtimeMs; } catch {}
}

export function syncFromDisk() {
  try {
    if (!fs.existsSync(STORE_PATH)) return false;
    const stat = fs.statSync(STORE_PATH);
    if (stat.mtimeMs <= lastDiskMtimeMs) return false;
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    if (!Array.isArray(parsed)) return false;
    decks = parsed.map(d => normalizeDeck(d, d.id)).filter(Boolean);
    lastDiskMtimeMs = stat.mtimeMs;
    deckVersion++;
    return true;
  } catch {
    return false;
  }
}

export function onDecksDiskChange(fn) {
  externalListeners.add(fn);
  return () => externalListeners.delete(fn);
}

load();

// Poll disk mtime gently so external edits to global-decks.json sync to all players automatically
fs.watchFile(STORE_PATH, { interval: 2000, persistent: false }, () => {
  if (Date.now() < suppressWatchUntil) return;
  if (syncFromDisk()) {
    externalListeners.forEach(fn => { try { fn(); } catch {} });
  }
});

export function getDeckVersion() { return deckVersion; }
export function getAllDecks() { syncFromDisk(); return decks; }

export function getDeckSummary() {
  syncFromDisk();
  return decks.map(d => {
    const formats = [...new Set(d.questions.map(q => q.format))];
    return {
      id: d.id,
      name: d.name,
      author: d.author,
      global: true,
      count: d.questions.length,
      formats,
      updatedAt: d.updatedAt
    };
  });
}

export function findDeck(id) {
  syncFromDisk();
  return decks.find(d => d.id === id) || null;
}

export function saveDeck(input) {
  syncFromDisk();
  const existingIdx = decks.findIndex(d => d.id === input.id);
  const clean = normalizeDeck({ ...input, updatedAt: Date.now() }, existingIdx >= 0 ? decks[existingIdx].id : null);
  if (!clean) return null;
  if (existingIdx >= 0) decks[existingIdx] = clean;
  else decks.unshift(clean); // newest published global decks appear at the top
  deckVersion++;
  persist();
  return clean;
}

export function deleteDeck(id) {
  syncFromDisk();
  const idx = decks.findIndex(d => d.id === id);
  if (idx < 0) return { ok: false, error: 'Deck not found.' };
  decks.splice(idx, 1);
  deckVersion++;
  persist();
  return { ok: true };
}
