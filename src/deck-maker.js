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
  $('btn-dm-import').onclick = () => $('dm-file-in').click();
  $('dm-file-in').onchange = e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : [parsed];
        let count = 0;
        list.forEach(item => {
          if (item && typeof item.name === 'string' && item.name.trim()) {
            send({ type: 'saveDeck', deck: { name: item.name, author: item.author || getAuthor() || 'Community', questions: item.questions || [] } });
            count++;
          }
        });
        if (!count) toast('JSON must contain a deck with "name" and "questions".');
        else toast(`Published ${count} Question Deck${count > 1 ? 's' : ''}!`);
      } catch {
        toast('Could not read that JSON file.');
      }
    };
    reader.readAsText(file);
  };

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
