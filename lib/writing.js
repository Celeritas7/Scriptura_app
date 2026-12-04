// Scriptura word tests. Pure spelling/tile helpers are adapted from KG Chart
// index.html (TypeWordRound, WordBuilderRound and TypingView), main cd7ebdf.
// Attempts stay on this device in separate account/guest namespaces. This
// module never writes to KG Chart, Scriptura cloud tables, or letter SRS.
(function (root) {
  'use strict';
  const LANGUAGE_CODES = { burmese: 'my', hindi: 'hi', telugu: 'te', sinhala: 'si', tamil: 'ta',
    hiragana: 'ja', katakana: 'ja', korean: 'ko', chinese: 'zh', thai: 'th', kannada: 'kn', marathi: 'mr' };
  const MARK_RANK = { '\u103B': 1, '\u103C': 2, '\u103D': 3, '\u103E': 4, '\u1031': 5,
    '\u102D': 6, '\u102E': 6, '\u1032': 6, '\u102F': 7, '\u1030': 7, '\u102B': 8,
    '\u102C': 8, '\u1036': 9, '\u1037': 10, '\u103A': 11, '\u1038': 12 };
  const HISTORY_PREFIX = 'scriptura.writing.v1.';
  const pending = new Map();
  const code = lang => LANGUAGE_CODES[lang] || lang;
  const canonMyanmar = value => String(value || '').replace(/[\u102B-\u1032\u1036-\u1038\u103A-\u103E]{2,}/g, run =>
    Array.from(run).map((c, i) => [c, i]).sort((a, b) => (MARK_RANK[a[0]] - MARK_RANK[b[0]]) || (a[1] - b[1])).map(p => p[0]).join(''));

  function normalize(value, lang) {
    let text = canonMyanmar(String(value || '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, ''))
      .trim().replace(/\s+/g, ' ').replace(/[\u104B\u104A\u0964\u0965.,!?\uFF01\uFF1F\u3002\u3001]+$/u, '').trim();
    if (code(lang) === 'mr') text = text.replace(/[\u0919\u091E\u0923\u0928\u092E]\u094D(?=[\u0915-\u0939])/g, '\u0902');
    return text;
  }
  function graphemes(value) {
    const text = String(value || '').normalize('NFC');
    if (typeof Intl !== 'undefined' && Intl.Segmenter)
      return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), item => item.segment);
    // Older browsers still keep combining marks attached to their base.
    const out = [];
    for (const c of Array.from(text)) {
      if (/^\p{M}$/u.test(c) && out.length) out[out.length - 1] += c;
      else out.push(c);
    }
    return out;
  }
  function accepted(word, lang) {
    const readings = code(lang) === 'ja' && Array.isArray(word.readings)
      ? word.readings.filter(v => typeof v === 'string' && /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(v)) : [];
    return [...new Set([word.native, ...readings].map(v => normalize(v, lang)).filter(Boolean))];
  }
  function assess(word, answer, lang, options) {
    const opts = options || {}, text = normalize(answer, lang);
    const matched = !!text && accepted(word, lang).includes(text);
    const hints = Math.max(0, Number(opts.hints) || 0), revealed = !!opts.revealed;
    return { matched, correct: matched && hints === 0 && !revealed, hints, revealed,
      assisted: matched && hints > 0 && !revealed };
  }
  function nextHint(word, answer, lang) {
    const target = graphemes(normalize(word.native, lang)), typed = graphemes(normalize(answer, lang));
    let i = 0;
    while (i < target.length && target[i] === typed[i]) i++;
    return target.slice(0, Math.min(i + 1, target.length)).join('');
  }
  function shuffle(items, random) {
    const out = items.slice(), rng = random || Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function tileLabel(value) { return /\s/u.test(value) ? '␣' : /^\p{M}/u.test(value) ? '\u25CC' + value : value; }
  function makeTiles(word, pool, lang, distractors, random) {
    const target = graphemes(normalize(word.native, lang));
    const others = [...new Set((pool || []).flatMap(w => graphemes(normalize(w.native, lang))))]
      .filter(g => !target.includes(g) && g.trim());
    const extra = shuffle(others, random).slice(0, Math.max(0, Number(distractors) || 0));
    return { target, tiles: shuffle([...target.map((text, i) => ({ id: 'answer-' + i, text })),
      ...extra.map((text, i) => ({ id: 'extra-' + i, text }))], random) };
  }
  function hintTiles(target, tiles, placed) {
    const byId = Object.fromEntries(tiles.map(t => [t.id, t.text]));
    let i = 0;
    while (i < target.length && byId[placed[i]] === target[i]) i++;
    const keep = placed.slice(0, i);
    const next = tiles.find(t => t.text === target[i] && !keep.includes(t.id));
    return next ? [...keep, next.id] : keep;
  }

  const typingNormalize = value => canonMyanmar(String(value || '').normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')).replace(/\s+/g, ' ').trim().toLowerCase();
  function typingMatch(typed, target) {
    const a = Array.from(typingNormalize(typed)), b = Array.from(typingNormalize(target));
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let wrong = a.length > i;
    if (wrong) {
      let base = a.length - 1;
      while (base > 0 && MARK_RANK[a[base]]) base--;
      if (base < a.length - 1 && i > base && a[base] === b[base]) {
        const want = [];
        for (let j = base + 1; j < b.length && MARK_RANK[b[j]]; j++) want.push(b[j]);
        if (a.slice(base + 1).every(c => { const k = want.indexOf(c); if (k < 0) return false; want.splice(k, 1); return true; })) wrong = false;
      }
    }
    return { ok: i, total: a.length, wrong, done: a.length === b.length && i === b.length };
  }
  function timedMatch(word, answer, lang) {
    const targets = code(lang) === 'ja' ? [word.native, ...(word.readings || []).filter(v =>
      typeof v === 'string' && /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(v))] : [word.native];
    const matches = targets.filter(Boolean).map(t => typingMatch(answer, t));
    return matches.find(m => m.done) || matches.find(m => !m.wrong) || matches[0] || { ok: 0, total: 0, wrong: false, done: false };
  }
  const charCount = text => Array.from(String(text || '').normalize('NFC')).filter(c => !/\s/u.test(c)).length;
  function timedStats(chars, errors, seconds) {
    return { cpm: seconds > 0 ? Math.round(chars / (seconds / 60)) : 0,
      accuracy: chars + errors > 0 ? Math.round(chars / (chars + errors) * 100) : 100 };
  }
  const ownerName = owner => owner == null || owner === '' ? 'guest' : String(owner);
  const historyPrefix = (owner, lang) => HISTORY_PREFIX + encodeURIComponent(ownerName(owner)) + '.' + encodeURIComponent(String(lang)) + '.';
  const uuid = () => root.crypto && typeof root.crypto.randomUUID === 'function' ? root.crypto.randomUUID()
    : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
  function getStorage(storage) { return storage || root.localStorage; }
  function saveAttempt(owner, lang, attempt, storage) {
    // Each attempt has its own immutable key. A failed/new write cannot replace
    // a previous day's or another tab's results, and retries are idempotent.
    try {
      if (!attempt || !attempt.id || attempt.owner !== ownerName(owner) || attempt.language !== lang)
        throw new Error('This result belongs to a different learner or language.');
      const store = getStorage(storage), key = historyPrefix(owner, lang) + encodeURIComponent(attempt.id);
      const raw = JSON.stringify(attempt), prior = store.getItem(key);
      if (prior && prior !== raw) throw new Error('An earlier result with this ID is already stored.');
      if (!prior) store.setItem(key, raw);
      if (store.getItem(key) !== raw) throw new Error('This browser did not retain the result.');
      return { ok: true };
    } catch (error) { return { ok: false, message: error.message || 'Device storage is unavailable.' }; }
  }
  function readHistory(owner, lang, storage) {
    const records = [], warnings = [];
    try {
      const store = getStorage(storage), prefix = historyPrefix(owner, lang);
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        try {
          const row = JSON.parse(store.getItem(key));
          if (!row || row.owner !== ownerName(owner) || row.language !== lang || !row.id || !row.at)
            throw new Error('Invalid result.');
          records.push(row);
        } catch (_) { warnings.push('A stored result could not be read. It has been kept on this device.'); }
      }
      return { ok: warnings.length === 0, records: records.sort((a, b) => a.at.localeCompare(b.at)), message: warnings[0] || '' };
    } catch (_) { return { ok: false, records, message: 'This browser could not read saved word tests.' }; }
  }
  function retainAttempt(owner, lang, attempt, storage) {
    const result = saveAttempt(owner, lang, attempt, storage);
    if (attempt && attempt.id && attempt.owner === ownerName(owner) && attempt.language === lang) {
      const key = historyPrefix(owner, lang) + attempt.id;
      if (result.ok) pending.delete(key);
      else pending.set(key, attempt);
    }
    return result;
  }
  function pendingAttempts(owner, lang) {
    const prefix = historyPrefix(owner, lang);
    return Array.from(pending.entries()).filter(([key]) => key.startsWith(prefix)).map(([, row]) => row);
  }
  function localDay(value) {
    const date = new Date(value == null ? Date.now() : value);
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }
  function todayHistory(records, now) { const day = localDay(now); return records.filter(r => localDay(r.at) === day); }
  function mergeHistory(saved, memory) {
    const byId = new Map(saved.map(row => [row.id, row]));
    for (const row of memory) byId.set(row.id, row);
    return Array.from(byId.values()).sort((a, b) => a.at.localeCompare(b.at));
  }
  const api = { LANGUAGE_CODES, code, canonMyanmar, normalize, graphemes, accepted, assess, nextHint,
    shuffle, tileLabel, makeTiles, hintTiles, typingMatch, timedMatch, charCount, timedStats,
    ownerName, historyPrefix, uuid, saveAttempt, readHistory, retainAttempt, pendingAttempts, localDay, todayHistory, mergeHistory };
  root.ScripturaWriting = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
