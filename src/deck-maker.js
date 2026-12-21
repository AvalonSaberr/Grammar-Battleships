/* Question Deck Maker UI.
 * Every published deck is stored on the server so all online players can pick it.
 * Levels are removed: every deck mixes & shuffles all 4 Parts of Speech question formats. */
import { sfx } from './sfx.js';

const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}

const FORMAT_LABELS = {
  'objective':  'Objective Question',
  'pick-word':  'Objective Question',
  'fill-blank': 'Fill in the Blank',
  'builder':    'Build Sentence in Order',
  'spot-error': 'Click the Error in a Sentence'
};

export function initDeckMaker({ send, isConnected, toast, getAuthor, onPreviewDeck, onClose }) {
  const state = {
    decks: [],
    activeId: null,
    draft: null,
    optTexts: ['', '', ''],
    optCorrect: 0,
    spotCorrect: 0,
    editIdx: -1,
    dirty: false
  };

  function parseWords(str, max = 32) {
    const raw = (str || '').trim();
    if (!raw) return [];
    return (raw.includes('|') ? raw.split('|') : raw.split(/\s+/)).map(s => s.trim()).filter(Boolean).slice(0, max);
  }
  const parseTiles = str => parseWords(str, 14);

  function syncFormatFields() {
    const fmt = $('q-format-sel').value;
    const isB = fmt === 'builder';
    const isS = fmt === 'spot-error';
    const isBlank = fmt === 'fill-blank';
    $('q-prompt-in').placeholder = isS
      ? 'e.g. Click the incorrect word in the sentence:'
      : isBlank
        ? 'e.g. The captain steered the ship very ______ through the storm.'
        : isB
          ? 'e.g. Arrange the word tiles in the correct order:'
          : 'Enter your objective multiple-choice question…';
    $('dm-choice-fields').classList.toggle('hidden', isB || isS || isBlank);
    $('dm-blank-fields').classList.toggle('hidden', !isBlank);
    $('dm-spot-fields').classList.toggle('hidden', !isS);
    $('dm-builder-fields').classList.toggle('hidden', !isB);
    if (isB) renderTilePreview();
    else if (isS) renderSpotPreview();
    else if (!isBlank) renderOptionRows();
  }

  function resetComposer() {
    state.editIdx = -1;
    state.optTexts = ['', '', ''];
    state.optCorrect = 0;
    state.spotCorrect = 0;
    $('q-prompt-in').value = '';
    $('q-blank-ans-in').value = '';
    $('q-spot-sentence-in').value = '';
    $('q-tiles-in').value = '';
    $('q-explain-in').value = '';
    $('dm-form-title').textContent = 'Add a Question Card';
    $('btn-q-submit').textContent = '+ ADD CARD & PUBLISH';
    $('btn-q-cancel').classList.add('hidden');
    syncFormatFields();
  }

  function renderOptionRows() {
    const wrap = $('dm-opt-rows'); wrap.innerHTML = '';
    state.optTexts.forEach((val, idx) => {
      const row = el('div', 'dm-opt-row');
      const lab = el('label', 'opt-radio' + (state.optCorrect === idx ? ' checked' : ''));
      const rad = document.createElement('input');
      rad.type = 'radio'; rad.name = 'dm-ans'; rad.checked = state.optCorrect === idx;
      rad.onchange = () => { state.optCorrect = idx; renderOptionRows(); };
      lab.append(rad, document.createTextNode(' ✓'));

      const inp = el('input', 'plato-input');
      inp.maxLength = 160;
      const fmt = $('q-format-sel').value;
      const letter = String.fromCharCode(65 + idx);
      inp.placeholder = fmt === 'spot-error'
        ? `Word / phrase ${letter}`
        : `Option ${letter}`;
      inp.value = val;
      inp.oninput = () => { state.optTexts[idx] = inp.value; };

      row.append(lab, inp);
      if (state.optTexts.length > 2 && idx >= 2) {
        const del = el('button', 'opt-del', '✕');
        del.type = 'button'; del.title = 'Remove option';
        del.onclick = () => {
          state.optTexts.splice(idx, 1);
          if (state.optCorrect >= state.optTexts.length) state.optCorrect = 0;
          renderOptionRows();
        };
        row.append(del);
      }
      wrap.append(row);
    });
    $('btn-add-opt').classList.toggle('hidden', state.optTexts.length >= 4);
  }

  function renderSpotPreview() {
    const wrap = $('dm-spot-preview'); wrap.innerHTML = '';
    const words = parseWords($('q-spot-sentence-in').value, 32);
    if (!words.length) {
      wrap.append(el('span', 'muted-light', 'Type a sentence above, then click the word that contains the error…'));
      return;
    }
    if (state.spotCorrect >= words.length) state.spotCorrect = 0;
    words.forEach((w, idx) => {
      const btn = el('button', 'dm-spot-chip' + (idx === state.spotCorrect ? ' is-error' : ''), w + (idx === state.spotCorrect ? ' ✕' : ''));
      btn.type = 'button';
      btn.title = 'Click to mark as the error word';
      btn.onclick = () => { sfx.tap(); state.spotCorrect = idx; renderSpotPreview(); };
      wrap.append(btn);
    });
  }

  function renderTilePreview() {
    const wrap = $('dm-tile-preview'); wrap.innerHTML = '';
    const tiles = parseTiles($('q-tiles-in').value);
    if (!tiles.length) {
      wrap.append(el('span', 'muted-light', 'Word tile preview will appear here…'));
      return;
    }
    tiles.forEach(t => wrap.append(el('span', 'dm-tile-chip', t)));
  }

  function selectDeck(deck) {
    state.activeId = deck.id;
    state.draft = JSON.parse(JSON.stringify(deck));
    state.dirty = false;
    $('dm-name').value = state.draft.name;
    $('dm-author').value = state.draft.author || '';
    resetComposer();
    renderAll();
  }

  function createNewDraft() {
    state.activeId = null;
    state.draft = { id: null, name: '', author: getAuthor() || 'Community', questions: [] };
    state.dirty = true;
    $('dm-name').value = '';
    $('dm-author').value = getAuthor() || '';
    resetComposer();
    renderAll();
    $('dm-name').focus();
  }

  function publishDeck() {
    if (isConnected && !isConnected()) {
      toast('Reconnecting to server… please wait a moment and publish again.');
      sfx.bad();
      return false;
    }
    const name = $('dm-name').value.trim();
    if (!name) {
      toast('Enter a name for your Question Deck first!');
      $('dm-name').focus();
      sfx.bad();
      return false;
    }
    state.draft.name = name;
    state.draft.author = $('dm-author').value.trim() || getAuthor() || 'Community';
    send({ type: 'saveDeck', deck: state.draft });
    return true;
  }

  function renderSidebar() {
    const list = $('dm-deck-list'); list.innerHTML = '';
    if (!state.decks.length) {
      list.append(el('p', 'muted-light', 'No Question Decks published yet. Create and publish the first one!'));
      return;
    }
    state.decks.forEach(d => {
      const btn = el('button', 'dm-deck-btn' + (state.activeId === d.id ? ' active' : ''));
      btn.type = 'button';
      const top = el('div', 'dm-deck-btn-top');
      top.append(
        el('span', null, '📚 ' + d.name),
        el('span', 'deck-count-pill' + (d.questions.length ? '' : ' empty'), `${d.questions.length} Qs`)
      );
      const sub = el('div', 'dm-deck-btn-sub', `Shared Deck · by ${d.author || 'Community'}`);
      btn.append(top, sub);
      btn.onclick = () => { sfx.tap(); selectDeck(d); };
      list.append(btn);
    });
  }

  function renderQuestionsList() {
    const d = state.draft;
    const qs = d ? d.questions : [];
    $('dm-q-count').textContent = String(qs.length);
    $('dm-unsaved-note').textContent = state.dirty ? 'Draft — click Publish Deck' : 'Published for all players';
    $('btn-dm-delete').disabled = !d || !d.id;

    const list = $('dm-q-list'); list.innerHTML = '';
    if (!qs.length) {
      list.append(el('p', 'muted-light', 'No cards in this Question Deck yet. Add mixed parts-of-speech cards above!'));
      return;
    }
    qs.forEach((q, idx) => {
      const card = el('div', 'dm-q-card');
      const body = el('div', 'dm-q-body');
      const fLabel = FORMAT_LABELS[q.format] || (q.kind === 'builder' ? 'Sentence Builder' : 'Multiple Choice');
      const top = el('div', 'dv-card-top');
      top.append(el('span', 'dv-num', `CARD #${idx + 1}`), el('span', 'dv-fmt', fLabel));
      body.append(top, el('div', 'dm-q-prompt', q.prompt));
      if (q.kind === 'builder') {
        const tiles = el('div', 'dv-tiles');
        (q.answer || q.tiles || []).forEach(t => tiles.append(el('span', 'dv-tile', t)));
        body.append(tiles);
      } else if (q.kind === 'blank') {
        body.append(el('div', 'dv-blank-ans', '✏️ Answer: ' + (q.answers || []).join(' / ')));
      } else if (q.kind === 'spot') {
        const sent = el('div', 'dv-spot-sent');
        (q.words || []).forEach((w, wi) => {
          sent.append(el('span', 'dv-spot-word' + (wi === q.answer ? ' is-error' : ''), w));
        });
        body.append(sent);
      } else {
        const opts = el('div', 'dv-opts');
        (q.options || []).forEach((opt, oi) => {
          opts.append(el('div', 'dv-opt' + (oi === q.answer ? ' correct' : ''), `${String.fromCharCode(65 + oi)}. ${opt}${oi === q.answer ? ' ✓' : ''}`));
        });
        body.append(opts);
      }
      if (q.explanation) body.append(el('div', 'dm-q-exp', '📘 ' + q.explanation));

      const btns = el('div', 'dm-q-btns');
      const editBtn = el('button', 'dm-mini-btn', '✏️ Edit');
      editBtn.type = 'button';
      editBtn.onclick = () => loadQuestionIntoComposer(idx);
      const delBtn = el('button', 'dm-mini-btn del', '✕');
      delBtn.type = 'button'; delBtn.title = 'Delete card';
      delBtn.onclick = () => {
        state.draft.questions.splice(idx, 1);
        if (state.editIdx === idx) resetComposer();
        else if (state.editIdx > idx) state.editIdx--;
        sfx.tap();
        if (state.draft.id || $('dm-name').value.trim()) publishDeck();
        renderQuestionsList();
      };
      btns.append(editBtn, delBtn);
      card.append(body, btns);
      list.append(card);
    });
  }

  function loadQuestionIntoComposer(idx) {
    const q = state.draft.questions[idx];
    if (!q) return;
    state.editIdx = idx;
    const resolvedFmt = q.format === 'pick-word' ? 'objective'
      : (q.format || (q.kind === 'builder' ? 'builder' : (q.kind === 'spot' ? 'spot-error' : (q.kind === 'blank' ? 'fill-blank' : 'objective'))));
    $('q-format-sel').value = resolvedFmt;
    $('q-prompt-in').value = q.prompt || '';
    $('q-explain-in').value = q.explanation || '';
    if (q.kind === 'builder') {
      $('q-tiles-in').value = (q.answer || q.tiles || []).join(' | ');
    } else if (q.kind === 'blank') {
      $('q-blank-ans-in').value = (q.answers || []).join(' | ');
    } else if (q.kind === 'spot') {
      const ws = q.words || [];
      $('q-spot-sentence-in').value = ws.some(w => /\s/.test(w)) ? ws.join(' | ') : ws.join(' ');
      state.spotCorrect = Number.isInteger(q.answer) ? q.answer : 0;
    } else {
      state.optTexts = (q.options || ['', '', '']).slice();
      while (state.optTexts.length < 2) state.optTexts.push('');
      state.optCorrect = Number.isInteger(q.answer) ? q.answer : 0;
    }
    $('dm-form-title').textContent = `Editing Card #${idx + 1}`;
    $('btn-q-submit').textContent = '✓ UPDATE & PUBLISH';
    $('btn-q-cancel').classList.remove('hidden');
    syncFormatFields();
    $('q-prompt-in').focus();
  }

  function renderAll() {
    renderSidebar();
    renderQuestionsList();
  }

  $('q-format-sel').onchange = syncFormatFields;
  $('btn-add-opt').onclick = () => { if (state.optTexts.length < 4) { state.optTexts.push(''); renderOptionRows(); } };
  $('q-spot-sentence-in').oninput = renderSpotPreview;
  $('q-tiles-in').oninput = renderTilePreview;
  $('dm-name').oninput = () => { state.dirty = true; $('dm-unsaved-note').textContent = 'Unsaved edits — click Publish Deck'; };
  $('dm-author').oninput = () => { state.dirty = true; $('dm-unsaved-note').textContent = 'Unsaved edits — click Publish Deck'; };

  $('btn-dm-new').onclick = () => { sfx.tap(); createNewDraft(); };
  $('btn-dm-save').onclick = () => { if (publishDeck()) sfx.tap(); };
  $('btn-dm-delete').onclick = () => {
    if (!state.draft || !state.draft.id) return;
    if (isConnected && !isConnected()) { toast('Offline — wait for reconnect to delete.'); sfx.bad(); return; }
    if (!confirm(`Delete the Question Deck "${state.draft.name}" for all players?`)) return;
    send({ type: 'deleteDeck', id: state.draft.id });
  };
  $('btn-dm-back').onclick = () => { sfx.tap(); send({ type: 'closeDeckMaker' }); onClose(); };
  $('btn-dm-preview').onclick = () => {
    if (!state.draft) return;
    sfx.tap();
    onPreviewDeck({
      name: $('dm-name').value.trim() || state.draft.name || 'Untitled Question Deck',
      author: $('dm-author').value.trim() || state.draft.author || 'Community',
      questions: state.draft.questions
    }, true);
  };
  $('btn-q-cancel').onclick = () => { sfx.tap(); resetComposer(); };

  $('btn-q-submit').onclick = () => {
    const format = $('q-format-sel').value;
    const prompt = $('q-prompt-in').value.trim();
    const explanation = $('q-explain-in').value.trim();
    if (!prompt) { toast('Enter a question prompt first.'); $('q-prompt-in').focus(); return; }

    let qObj;
    if (format === 'builder') {
      const tiles = parseTiles($('q-tiles-in').value);
      if (tiles.length < 2) { toast('Enter at least 2 words for the sentence builder.'); $('q-tiles-in').focus(); return; }
      qObj = { format, kind: 'builder', prompt, tiles, answer: tiles.slice(), explanation };
    } else if (format === 'fill-blank') {
      const answers = $('q-blank-ans-in').value.split('|').map(s => s.trim()).filter(Boolean).slice(0, 6);
      if (!answers.length) { toast('Enter at least 1 accepted answer for the blank.'); $('q-blank-ans-in').focus(); return; }
      qObj = { format, kind: 'blank', prompt, answers, explanation };
    } else if (format === 'spot-error') {
      const words = parseWords($('q-spot-sentence-in').value, 32);
      if (words.length < 2) { toast('Enter a sentence with at least 2 words.'); $('q-spot-sentence-in').focus(); return; }
      const ansIdx = Math.max(0, Math.min(words.length - 1, state.spotCorrect));
      qObj = { format, kind: 'spot', prompt, words, answer: ansIdx, explanation };
    } else {
      const pairs = state.optTexts.map((t, i) => ({ text: t.trim(), isAns: i === state.optCorrect })).filter(p => p.text);
      if (pairs.length < 2) { toast('Enter at least 2 answer options.'); return; }
      const ansIdx = pairs.findIndex(p => p.isAns);
      if (ansIdx < 0) { toast('Mark a non-empty option as the correct answer.'); return; }
      qObj = { format, kind: 'choice', prompt, options: pairs.map(p => p.text), answer: ansIdx, explanation };
    }

    if (state.editIdx >= 0) state.draft.questions[state.editIdx] = qObj;
    else state.draft.questions.push(qObj);

    if (!$('dm-name').value.trim()) $('dm-name').value = 'Parts of Speech Deck';
    sfx.correct();
    resetComposer();
    publishDeck();
    renderQuestionsList();
  };

  const SAMPLE_DECK_TEMPLATE = {
    name: 'Set 6',
    author: 'Teacher',
    questions: [
      {
        format: 'objective',
        prompt: 'Which part of speech is "beautiful" in: "The girl has a beautiful dress."?',
        options: ['Noun', 'Adjective', 'Verb', 'Adverb'],
        answer: 1,
        explanation: 'An adjective describes a noun. Here, "beautiful" describes "dress".'
      },
      {
        format: 'fill-blank',
        prompt: 'Complete the sentence: "The students are studying ______ the library."',
        answers: ['in'],
        explanation: '"In" is a preposition of place indicating inside the library.'
      },
      {
        format: 'builder',
        prompt: 'Arrange the words to form a grammatically correct sentence:',
        tiles: ['She', 'wears', 'a', 'beautiful', 'dress.'],
        answer: ['She', 'wears', 'a', 'beautiful', 'dress.'],
        explanation: 'Subject ("She") + verb ("wears") + article + adjective + noun.'
      },
      {
        format: 'spot-error',
        prompt: 'Click the grammatical error in this sentence:',
        words: ['She', 'work', 'every', 'day.'],
        answer: 1,
        explanation: 'The singular subject "She" requires "works", not "work".'
      }
    ]
  };

  const SAMPLE_JSON_STR = JSON.stringify(SAMPLE_DECK_TEMPLATE, null, 2);

  const PDF_TO_JSON_PROMPT = [
    'Convert ALL questions from my uploaded PDF into a single valid JSON object for Grammar: Battleships.',
    'Return ONLY raw valid JSON (no extra commentary) following this exact structure:',
    '',
    SAMPLE_JSON_STR,
    '',
    'Rules:',
    '- Supported formats: "objective" (2-4 options, answer is 0-based index 0-3), "fill-blank" (answers is an array of 1-6 accepted strings), "builder" (tiles & answer are the ordered array of 2-14 words), "spot-error" (words is the sentence split into clickable words/phrases and answer is the 0-based index of the error).',
    '- Keep each prompt <= 260 characters, each explanation <= 320 characters, and each fill-blank answer <= 80 characters.',
    '- Include the grammar explanation for every question.',
    '- Convert open-ended "create your own sentence" prompts into "builder" cards using the sample answer sentence.'
  ].join('\n');

  const IMPORT_FORMAT_ALIASES = {
    'objective': 'objective', 'pick-word': 'objective', 'pick-sentence': 'objective', 'choice': 'objective',
    'mcq': 'objective', 'multiple-choice': 'objective', 'multiple_choice': 'objective',
    'fill-blank': 'fill-blank', 'blank': 'fill-blank', 'fill_blank': 'fill-blank',
    'fill-in-the-blank': 'fill-blank', 'fill_in_the_blank': 'fill-blank', 'subjective': 'fill-blank',
    'builder': 'builder', 'sentence-builder': 'builder', 'sentence_builder': 'builder', 'arrange': 'builder', 'order': 'builder',
    'spot-error': 'spot-error', 'spot': 'spot-error', 'spot_error': 'spot-error', 'error': 'spot-error',
    'error-correction': 'spot-error', 'error_correction': 'spot-error'
  };

  function resolveOptIdx(rawAns, options) {
    if (Number.isInteger(rawAns) && rawAns >= 0 && rawAns < options.length) return rawAns;
    if (typeof rawAns === 'string') {
      const t = rawAns.trim();
      if (/^[0-3]$/.test(t)) {
        const idx = parseInt(t, 10);
        if (idx >= 0 && idx < options.length) return idx;
      }
      const m = /^([A-Da-d])(?:[.)\s]|$)/.exec(t);
      if (m) {
        const idx = m[1].toUpperCase().charCodeAt(0) - 65;
        if (idx >= 0 && idx < options.length) return idx;
      }
      const lower = t.toLowerCase();
      const byText = options.findIndex(o => o.toLowerCase() === lower);
      if (byText >= 0) return byText;
    }
    return 0;
  }

  function resolveSpotIdx(rawAns, words) {
    if (Number.isInteger(rawAns) && rawAns >= 0 && rawAns < words.length) return rawAns;
    if (typeof rawAns === 'string') {
      const t = rawAns.trim();
      if (/^\d+$/.test(t)) {
        const idx = parseInt(t, 10);
        if (idx >= 0 && idx < words.length) return idx;
      }
      const exact = words.findIndex(w => w.toLowerCase() === t.toLowerCase());
      if (exact >= 0) return exact;
      const clean = s => s.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
      const target = clean(t);
      if (target) {
        const byClean = words.findIndex(w => clean(w) === target);
        if (byClean >= 0) return byClean;
      }
    }
    return 0;
  }

  function normalizeImportedQuestion(q) {
    if (!q || typeof q !== 'object') return { ok: false, reason: 'not an object' };
    const rawPrompt = typeof q.prompt === 'string' ? q.prompt : (typeof q.question === 'string' ? q.question : (typeof q.text === 'string' ? q.text : ''));
    const prompt = rawPrompt.trim().slice(0, 260);
    if (!prompt) return { ok: false, reason: 'missing "prompt"' };
    const explanation = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 320) : '';

    const rawFmtKey = String(q.format || q.type || '').trim().toLowerCase();
    let format = IMPORT_FORMAT_ALIASES[rawFmtKey] || null;
    if (!format) {
      const isBuilder = q.kind === 'builder' || (Array.isArray(q.tiles) && !q.options);
      const isSpot = q.kind === 'spot' || Array.isArray(q.words) || (typeof q.sentence === 'string' && q.sentence.trim() && !q.options);
      const isBlank = q.kind === 'blank' || Array.isArray(q.answers) || (typeof q.answer === 'string' && !q.options && !Array.isArray(q.words));
      format = isBuilder ? 'builder' : (isSpot ? 'spot-error' : (isBlank ? 'fill-blank' : 'objective'));
    }

    if (format === 'builder') {
      let rawTiles = [];
      if (Array.isArray(q.answer) && q.answer.length) rawTiles = q.answer;
      else if (Array.isArray(q.tiles) && q.tiles.length) rawTiles = q.tiles;
      else if (typeof q.answer === 'string' && q.answer.trim()) rawTiles = parseTiles(q.answer);
      else if (typeof q.tiles === 'string' && q.tiles.trim()) rawTiles = parseTiles(q.tiles);
      const answer = rawTiles.map(t => String(t || '').trim()).filter(Boolean).slice(0, 14);
      if (answer.length < 2) return { ok: false, reason: 'builder needs at least 2 words in "tiles"/"answer"' };
      return { ok: true, q: { format: 'builder', kind: 'builder', prompt, tiles: answer.slice(), answer, explanation } };
    }

    if (format === 'fill-blank') {
      let rawAns = [];
      if (Array.isArray(q.answers)) rawAns = q.answers;
      else if (Array.isArray(q.answer)) rawAns = q.answer;
      else if (typeof q.answer === 'string') rawAns = q.answer.split('|');
      else if (typeof q.answers === 'string') rawAns = q.answers.split('|');
      const answers = rawAns.map(a => String(a || '').trim().slice(0, 80)).filter(Boolean).slice(0, 6);
      if (!answers.length) return { ok: false, reason: 'fill-blank needs at least 1 answer in "answers"/"answer"' };
      return { ok: true, q: { format: 'fill-blank', kind: 'blank', prompt, answers, explanation } };
    }

    if (format === 'spot-error') {
      let rawWords = [];
      if (Array.isArray(q.words)) rawWords = q.words;
      else if (typeof q.sentence === 'string' && q.sentence.trim()) rawWords = parseWords(q.sentence, 32);
      else if (Array.isArray(q.options)) rawWords = q.options;
      const words = rawWords.map(w => String(w || '').trim()).filter(Boolean).slice(0, 32);
      if (words.length < 2) return { ok: false, reason: 'spot-error needs at least 2 words in "words"/"sentence"' };
      const ans = resolveSpotIdx(q.answer, words);
      return { ok: true, q: { format: 'spot-error', kind: 'spot', prompt, words, answer: ans, explanation } };
    }

    let optSrc = [];
    if (Array.isArray(q.options)) optSrc = q.options;
    else if (q.options && typeof q.options === 'object') optSrc = Object.values(q.options);
    else if (Array.isArray(q.choices)) optSrc = q.choices;
    const options = optSrc.map(o => String(o || '').trim()).filter(Boolean).slice(0, 4);
    if (options.length < 2) return { ok: false, reason: 'objective needs 2-4 items in "options"' };
    const ans = resolveOptIdx(q.answer, options);
    return { ok: true, q: { format: 'objective', kind: 'choice', prompt, options, answer: ans, explanation } };
  }

  function cleanJsonText(raw) {
    let s = String(raw || '').replace(/^\uFEFF/, '').trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    return s;
  }

  function parseImportPayload(rawText, fallbackName = '') {
    const cleaned = cleanJsonText(rawText);
    if (!cleaned) return { ok: false, error: 'Paste JSON or upload a .json file first.' };
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (err) {
      return { ok: false, error: `Invalid JSON syntax: ${err.message}` };
    }

    let rawDecks = [];
    if (Array.isArray(parsed)) {
      if (!parsed.length) return { ok: false, error: 'The JSON array is empty.' };
      const looksLikeDecks = parsed.some(item => item && typeof item === 'object' && Array.isArray(item.questions));
      if (looksLikeDecks) {
        rawDecks = parsed;
      } else {
        rawDecks = [{ name: fallbackName || `Set ${state.decks.length + 1}`, questions: parsed }];
      }
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.decks)) {
        rawDecks = parsed.decks;
      } else if (Array.isArray(parsed.questions)) {
        rawDecks = [parsed];
      } else if (parsed.prompt || parsed.question) {
        rawDecks = [{ name: fallbackName || `Set ${state.decks.length + 1}`, questions: [parsed] }];
      } else {
        return { ok: false, error: 'JSON must contain a deck with "name" and "questions" (or an array of questions).' };
      }
    } else {
      return { ok: false, error: 'JSON root must be an object or array.' };
    }

    const decksOut = [];
    const counts = { objective: 0, 'fill-blank': 0, builder: 0, 'spot-error': 0 };
    let totalValid = 0;
    let totalSkipped = 0;
    const issues = [];
    const overrideName = ($('imp-deck-name')?.value || '').trim();

    rawDecks.forEach((item, dIdx) => {
      if (!item || typeof item !== 'object') return;
      const baseName = String(item.name || item.title || '').trim();
      const name = (rawDecks.length === 1 && overrideName)
        ? overrideName
        : (baseName || fallbackName || `Set ${state.decks.length + decksOut.length + 1}`);
      const author = String(item.author || getAuthor() || 'Community').trim().slice(0, 20);
      const rawQs = Array.isArray(item.questions) ? item.questions : [];
      const cleanQs = [];
      rawQs.forEach((rq, qIdx) => {
        const res = normalizeImportedQuestion(rq);
        if (res.ok) {
          cleanQs.push(res.q);
          counts[res.q.format] = (counts[res.q.format] || 0) + 1;
          totalValid++;
        } else {
          totalSkipped++;
          if (issues.length < 3) issues.push(`Deck ${dIdx + 1} Q#${qIdx + 1}: ${res.reason}`);
        }
      });
      if (cleanQs.length) decksOut.push({ name: name.slice(0, 60), author, questions: cleanQs.slice(0, 200) });
    });

    if (!decksOut.length || !totalValid) {
      const detail = issues.length ? ` (${issues.join('; ')})` : '';
      return { ok: false, error: `No valid questions found in JSON.${detail}` };
    }
    return { ok: true, decks: decksOut, totalValid, totalSkipped, counts, issues };
  }

  let impParsed = null;
  let impFileName = '';

  function refreshImportPreview() {
    const status = $('imp-status');
    const confirmBtn = $('btn-imp-confirm');
    const raw = $('imp-json-text')?.value || '';
    if (!status || !confirmBtn) return;

    if (!raw.trim()) {
      impParsed = null;
      status.className = 'imp-status muted-light';
      status.textContent = 'Upload a .json file or paste JSON above to validate and preview before publishing.';
      confirmBtn.disabled = true;
      return;
    }

    const res = parseImportPayload(raw, impFileName);
    if (!res.ok) {
      impParsed = null;
      status.className = 'imp-status is-err';
      status.textContent = '❌ ' + res.error;
      confirmBtn.disabled = true;
      return;
    }

    impParsed = res;
    const parts = [];
    if (res.counts.objective) parts.push(`${res.counts.objective} Objective`);
    if (res.counts['fill-blank']) parts.push(`${res.counts['fill-blank']} Fill Blank`);
    if (res.counts.builder) parts.push(`${res.counts.builder} Builder`);
    if (res.counts['spot-error']) parts.push(`${res.counts['spot-error']} Spot Error`);
    const skipNote = res.totalSkipped ? ` · ⚠️ ${res.totalSkipped} skipped (${res.issues.join('; ')})` : '';
    const mode = $('imp-mode')?.value || 'new';
    const targetText = mode === 'append'
      ? `Adding ${res.totalValid} Qs to "${$('dm-name').value.trim() || state.draft?.name || 'current deck'}"`
      : `Ready: ${res.decks.length} deck${res.decks.length === 1 ? '' : 's'} (${res.decks.map(d => d.name).join(', ')}) · ${res.totalValid} Qs`;
    status.className = 'imp-status is-ok';
    status.textContent = `✅ ${targetText} [${parts.join(', ')}]${skipNote}`;
    confirmBtn.disabled = false;
  }

  function loadJsonFile(file) {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.pdf')) {
      toast('PDF files need to be converted to JSON first — click "Copy PDF-to-JSON Prompt" on the right!');
      sfx.bad();
      return;
    }
    impFileName = file.name.replace(/\.json$/i, '').replace(/[_-]+/g, ' ').trim();
    const reader = new FileReader();
    reader.onload = () => {
      $('imp-json-text').value = String(reader.result || '');
      refreshImportPreview();
      if (impParsed) sfx.correct();
      else sfx.bad();
    };
    reader.readAsText(file);
  }

  function openImportModal() {
    const pre = $('imp-schema-pre');
    if (pre && !pre.textContent) pre.textContent = SAMPLE_JSON_STR;
    impFileName = '';
    if ($('imp-deck-name')) $('imp-deck-name').value = '';
    if ($('imp-mode')) $('imp-mode').value = 'new';
    refreshImportPreview();
    $('import-json-modal')?.classList.remove('hidden');
  }

  function copyHelperText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.append(ta); ta.select();
        try { document.execCommand('copy'); toast(okMsg); } catch { toast('Could not copy automatically.'); }
        ta.remove();
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.append(ta); ta.select();
      try { document.execCommand('copy'); toast(okMsg); } catch { toast('Could not copy automatically.'); }
      ta.remove();
    }
  }

  $('btn-dm-export').onclick = () => {
    if (!state.draft) return;
    const payload = {
      name: $('dm-name').value.trim() || state.draft.name || 'question-deck',
      author: $('dm-author').value.trim() || state.draft.author || 'Community',
      questions: state.draft.questions
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'deck') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Question Deck exported as JSON!');
  };

  $('btn-dm-import').onclick = () => { sfx.tap(); openImportModal(); };
  $('btn-imp-close')?.addEventListener('click', () => { sfx.tap(); $('import-json-modal')?.classList.add('hidden'); });
  $('import-json-modal')?.addEventListener('click', e => {
    if (e.target === $('import-json-modal')) $('import-json-modal').classList.add('hidden');
  });
  $('btn-imp-browse')?.addEventListener('click', () => { sfx.tap(); $('dm-file-in').click(); });
  $('dm-file-in').onchange = e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    loadJsonFile(file);
  };
  const dz = $('imp-dropzone');
  if (dz) {
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz.addEventListener('drop', e => {
      e.preventDefault(); dz.classList.remove('drag-over');
      const file = e.dataTransfer?.files?.[0];
      loadJsonFile(file);
    });
  }
  $('imp-json-text')?.addEventListener('input', refreshImportPreview);
  $('imp-deck-name')?.addEventListener('input', refreshImportPreview);
  $('imp-mode')?.addEventListener('change', refreshImportPreview);
  $('btn-imp-clear')?.addEventListener('click', () => {
    sfx.tap();
    impFileName = '';
    if ($('imp-json-text')) $('imp-json-text').value = '';
    if ($('imp-deck-name')) $('imp-deck-name').value = '';
    refreshImportPreview();
  });
  $('btn-imp-template')?.addEventListener('click', () => {
    sfx.tap();
    const blob = new Blob([SAMPLE_JSON_STR], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grammar-battleships-template.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Downloaded grammar-battleships-template.json!');
  });
  $('btn-imp-copy-prompt')?.addEventListener('click', () => {
    sfx.tap();
    copyHelperText(PDF_TO_JSON_PROMPT, '📋 Copied PDF-to-JSON prompt! Paste it with your PDF into Gemini / ChatGPT.');
  });
  $('btn-imp-copy-schema')?.addEventListener('click', () => {
    sfx.tap();
    copyHelperText(SAMPLE_JSON_STR, '📋 Copied example JSON format!');
  });
  $('btn-imp-confirm')?.addEventListener('click', () => {
    if (isConnected && !isConnected()) {
      toast('Reconnecting to server… please wait a moment and import again.');
      sfx.bad();
      return;
    }
    refreshImportPreview();
    if (!impParsed || !impParsed.ok) { sfx.bad(); return; }

    const mode = $('imp-mode')?.value || 'new';
    if (mode === 'append') {
      if (!state.draft) createNewDraft();
      const allQs = impParsed.decks.flatMap(d => d.questions);
      state.draft.questions = state.draft.questions.concat(allQs).slice(0, 200);
      if (!$('dm-name').value.trim()) $('dm-name').value = impParsed.decks[0].name;
      if (publishDeck()) {
        sfx.correct();
        $('import-json-modal')?.classList.add('hidden');
        if ($('imp-json-text')) $('imp-json-text').value = '';
        toast(`📚 Added ${allQs.length} question${allQs.length === 1 ? '' : 's'} to "${$('dm-name').value.trim()}"!`);
      }
      return;
    }

    impParsed.decks.forEach(d => {
      send({ type: 'saveDeck', deck: { name: d.name, author: d.author, questions: d.questions } });
    });
    sfx.correct();
    $('import-json-modal')?.classList.add('hidden');
    if ($('imp-json-text')) $('imp-json-text').value = '';
    toast(`📚 Imported & published ${impParsed.decks.length} deck${impParsed.decks.length === 1 ? '' : 's'} (${impParsed.totalValid} Qs)!`);
  });

  return {
    onLibrary(decks) {
      state.decks = decks || [];
      const match = state.activeId && state.decks.find(d => d.id === state.activeId);
      if (match) selectDeck(match);
      else if (state.decks.length) selectDeck(state.decks[0]);
      else createNewDraft();
    },
    onSaved(deck, decks) {
      state.decks = decks || [];
      state.activeId = deck.id;
      state.draft = JSON.parse(JSON.stringify(deck));
      state.dirty = false;
      $('dm-name').value = deck.name;
      $('dm-author').value = deck.author || '';
      renderAll();
      toast(`📚 Published "${deck.name}" (${deck.questions.length} Qs)`);
    },
    onDeleted(decks) {
      state.decks = decks || [];
      if (state.decks.length) selectDeck(state.decks[0]);
      else createNewDraft();
      toast('Question Deck deleted.');
    },
    onRemoteSync(decks) {
      state.decks = decks || [];
      if (state.activeId) {
        const match = state.decks.find(d => d.id === state.activeId);
        if (match) {
          if (!state.dirty && state.editIdx < 0) {
            state.draft = JSON.parse(JSON.stringify(match));
            $('dm-name').value = state.draft.name;
            $('dm-author').value = state.draft.author || '';
            renderAll();
            return;
          }
        } else {
          // Active deck was deleted on another device
          if (!state.dirty && state.editIdx < 0) {
            if (state.decks.length) selectDeck(state.decks[0]);
            else createNewDraft();
            return;
          } else {
            state.activeId = null;
            if (state.draft) state.draft.id = null;
          }
        }
      }
      renderSidebar();
    },
    setSyncStatus(online) {
      const pill = $('dm-sync-pill');
      if (!pill) return;
      pill.classList.toggle('offline', !online);
      pill.textContent = online ? '🟢 Synced with all players' : '🔴 Offline — reconnecting…';
    }
  };
}
