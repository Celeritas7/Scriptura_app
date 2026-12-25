// Kanji builder logic: decks, per-tile checks and device-only results.
// Pieces come from data/kanji-parts.js (generated from KanjiVG). A kanji
// is built in writing order. Bushu tiles with the same part (木 + 木) are
// interchangeable; stroke-group tiles are matched exactly.
(function (root) {
  'use strict';
  const HISTORY_LANG = 'kanji-bushu';
  const shuffle = (items, random) => {
    const out = items.slice(), rng = random || Math.random;
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  const keyOf = piece => piece.label || piece.id;

  // Extra tiles are other kanji's bushu (never one that belongs to this
  // kanji). Stroke-group kanji get no extras: the task is the order.
  function makeDeck(entry, all, extras, random) {
    const target = entry.pieces.map((piece, i) => ({ ...piece, id: 'answer-' + i, key: keyOf(piece) }));
    let extra = [];
    if (entry.kind === 'parts' && extras > 0) {
      const own = new Set(target.map(t => t.key)), seen = new Set();
      const candidates = [];
      for (const other of Object.values(all || {})) {
        if (other.kind !== 'parts' || other.kanji === entry.kanji) continue;
        for (const piece of other.pieces) if (!own.has(piece.label) && !seen.has(piece.label)) { seen.add(piece.label); candidates.push(piece); }
      }
      extra = shuffle(candidates, random).slice(0, extras).map((piece, i) => ({ ...piece, id: 'extra-' + i, key: piece.label }));
    }
    let tiles = shuffle([...target, ...extra], random);
    const inOrder = list => list.length > 1 && list.slice(0, target.length).map(t => t.key).join('|') === target.map(t => t.key).join('|');
    for (let n = 0; n < 8 && inOrder(tiles); n++) tiles = shuffle([...target, ...extra], random);
    return { target, tiles };
  }
  // Only the next piece in writing order can be placed.
  function fits(deck, placed, id) {
    const tile = deck.tiles.find(t => t.id === id), next = deck.target[placed.length];
    return !!tile && !!next && !placed.includes(id) && tile.key === next.key;
  }
  // Hint: place the next correct piece.
  function hint(deck, placed) {
    const next = deck.target[placed.length];
    if (!next) return placed;
    const tile = deck.tiles.find(t => !placed.includes(t.id) && t.key === next.key);
    return tile ? [...placed, tile.id] : placed;
  }
  function result(entry, options) {
    const hints = Math.max(0, Number(options.hints) || 0), mistakes = Math.max(0, Number(options.mistakes) || 0), skipped = !!options.skipped;
    return { correct: !skipped && hints === 0 && mistakes === 0, assisted: !skipped && (hints > 0 || mistakes > 0), skipped, hints, mistakes };
  }
  // Results reuse the word tests' immutable, per-owner device storage.
  function record(owner, entry, options, sessionId) {
    const W = root.ScripturaWriting;
    const row = { id: W.uuid(), owner: W.ownerName(owner), language: HISTORY_LANG, type: 'answer', kind: 'kanji', mode: 'kanji',
      sessionId, kanji: entry.kanji, native: entry.kanji, build: entry.kind, at: new Date().toISOString(), ...result(entry, options) };
    return { row, save: W.retainAttempt(owner, HISTORY_LANG, row) };
  }
  function history(owner) { return root.ScripturaWriting.readHistory(owner, HISTORY_LANG); }
  // Missed = most recent attempt for that kanji was not unaided-correct.
  function missed(records) {
    const last = new Map();
    for (const row of records) if (row.kind === 'kanji') last.set(row.kanji, row);
    return Array.from(last.values()).filter(row => !row.correct).map(row => row.kanji);
  }
  const api = { HISTORY_LANG, shuffle, makeDeck, fits, hint, result, record, history, missed };
  root.ScripturaKanjiBuild = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
