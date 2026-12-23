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
  // Hints, wrong tile taps ("Mark each tile") and reveals never earn an
  // unaided correct score. Help that still ends in the right word is assisted.
  function score(matched, opts) {
    const hints = Math.max(0, Number(opts.hints) || 0), revealed = !!opts.revealed;
    const mistakes = Math.max(0, Number(opts.mistakes) || 0);
    return { matched, correct: matched && hints === 0 && mistakes === 0 && !revealed, hints, revealed,
      assisted: matched && (hints > 0 || mistakes > 0) && !revealed, ...(mistakes ? { mistakes } : {}) };
  }
  function assess(word, answer, lang, options) {
    const text = normalize(answer, lang);
    return score(!!text && accepted(word, lang).includes(text), options || {});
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

  // ---- Syllable splitting -------------------------------------------------
  // "Characters" are grapheme clusters. "Syllables" keep everything that is
  // written as one unit with its base: combining marks and vowel signs,
  // virama conjuncts (Devanagari, Telugu, Kannada; Sinhala only with ZWJ),
  // Myanmar medials, asat finals and stacked consonants, Thai leading vowels,
  // following vowels and tone marks, and Japanese small kana and ー. Scripts
  // without a rule (Korean blocks and Chinese characters are already one
  // syllable each) fall back to graphemes.
  const VIRAMA = { hi: '\u094D', mr: '\u094D', te: '\u0C4D', kn: '\u0CCD', ta: '\u0BCD', si: '\u0DCA' };
  const CONJUNCT = { hi: true, mr: true, te: true, kn: true, ta: false, si: false };
  const isMark = ch => /\p{M}/u.test(ch);
  const isJoiner = ch => ch === '\u200C' || ch === '\u200D';
  const isWordy = token => !!token && /[\p{L}\p{M}]/u.test(token);
  function indicSyllables(chars, c) {
    const out = [], virama = VIRAMA[c];
    let join = false, prev = '';
    for (const ch of chars) {
      const last = out[out.length - 1];
      const attach = isWordy(last) && (isMark(ch) || isJoiner(ch) || (join && /\p{L}/u.test(ch)));
      if (attach) out[out.length - 1] += ch; else out.push(ch);
      if (ch === virama) join = CONJUNCT[c];
      else if (ch === '\u200D' && c === 'si' && prev === virama) join = true;
      else if (!isJoiner(ch)) join = false;
      prev = ch;
    }
    return out;
  }
  const MY_LETTER = /[\u1000-\u102A\u103F\u104C-\u104F\u1050-\u1055\u105A-\u105D\u1061\u1065\u1066\u106E-\u1070\u1075-\u1081\u108E]/u;
  function myanmarSyllables(chars) {
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i], last = out[out.length - 1];
      let j = i + 1;
      while (chars[j] === '\u1037') j++;
      // A consonant with asat closes the previous syllable (မြန်, ကျောင်း).
      const final = MY_LETTER.test(ch) && chars[j] === '\u103A';
      const attach = isWordy(last) && (isMark(ch) || isJoiner(ch) || last.endsWith('\u1039') || final);
      if (attach) out[out.length - 1] += ch; else out.push(ch);
    }
    return out;
  }
  const THAI_LEAD = /^[\u0E40-\u0E44]$/u, THAI_FOLLOW = /^[\u0E30\u0E32\u0E33\u0E45]$/u, THAI_CONSONANT = /^[\u0E01-\u0E2E]$/u;
  function thaiSyllables(chars) {
    const out = [];
    for (const ch of chars) {
      const last = out[out.length - 1];
      const leadWaiting = !!last && THAI_LEAD.test(last);
      const attach = (leadWaiting && THAI_CONSONANT.test(ch)) ||
        (isWordy(last) && !leadWaiting && (isMark(ch) || isJoiner(ch) || THAI_FOLLOW.test(ch)));
      if (attach) out[out.length - 1] += ch; else out.push(ch);
    }
    return out;
  }
  const KANA_SMALL = /^[\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u308E\u3095\u3096\u30A1\u30A3\u30A5\u30A7\u30A9\u30C3\u30E3\u30E5\u30E7\u30EE\u30F5\u30F6\u31F0-\u31FF\u30FC]$/u;
  function japaneseSyllables(chars) {
    const out = [];
    for (const ch of chars) {
      const last = out[out.length - 1];
      if (isWordy(last) && (KANA_SMALL.test(ch) || isMark(ch) || isJoiner(ch))) out[out.length - 1] += ch; else out.push(ch);
    }
    return out;
  }
  const SYLLABLE_RULES = { hi: c => indicSyllables(c, 'hi'), mr: c => indicSyllables(c, 'mr'), te: c => indicSyllables(c, 'te'),
    kn: c => indicSyllables(c, 'kn'), ta: c => indicSyllables(c, 'ta'), si: c => indicSyllables(c, 'si'),
    my: myanmarSyllables, th: thaiSyllables, ja: japaneseSyllables };
  function hasSyllableRule(lang) { return Object.prototype.hasOwnProperty.call(SYLLABLE_RULES, code(lang)); }
  function syllables(value, lang) {
    const text = String(value || '').normalize('NFC'), rule = SYLLABLE_RULES[code(lang)];
    return rule ? rule(Array.from(text)) : graphemes(text);
  }
  function units(value, lang, split) { return split === 'syllables' ? syllables(value, lang) : graphemes(value); }
  const spells = (tiles, target) => target.length > 1 && tiles.slice(0, target.length).map(t => t.text).join('') === target.join('');
  function reshuffled(items, target, random) {
    let out = shuffle(items, random);
    // A deck that already reads correctly is not a test. Equal pieces may make
    // this unavoidable, so the retry count is bounded.
    for (let n = 0; n < 8 && spells(out, target); n++) out = shuffle(items, random);
    return out;
  }
  function makeTiles(word, pool, lang, distractors, random, split) {
    const target = units(normalize(word.native, lang), lang, split);
    const others = [...new Set((pool || []).flatMap(w => units(normalize(w.native, lang), lang, split)))]
      .filter(g => !target.includes(g) && g.trim());
    const extra = shuffle(others, random).slice(0, Math.max(0, Number(distractors) || 0));
    return { target, tiles: reshuffled([...target.map((text, i) => ({ id: 'answer-' + i, text })),
      ...extra.map((text, i) => ({ id: 'extra-' + i, text }))], target, random) };
  }
  // "Mark each tile": only the next correct piece can be placed.
  function tileFits(target, tiles, placed, id) {
    const tile = tiles.find(t => t.id === id);
    return !!tile && placed.length < target.length && tile.text === target[placed.length];
  }
  function hintTiles(target, tiles, placed) {
    const byId = Object.fromEntries(tiles.map(t => [t.id, t.text]));
    let i = 0;
    while (i < target.length && byId[placed[i]] === target[i]) i++;
    const keep = placed.slice(0, i);
    const next = tiles.find(t => t.text === target[i] && !keep.includes(t.id));
    return next ? [...keep, next.id] : keep;
  }

  // ---- Build the sentence -------------------------------------------------
  // Scripts written without spaces are cut into words by Intl.Segmenter.
  // Punctuation never gets its own tile: closing marks join the word before
  // them and opening brackets/quotes join the word after them.
  const NO_SPACE = new Set(['th', 'my', 'zh', 'ja', 'lo', 'km']);
  const spaceless = lang => NO_SPACE.has(code(lang));
  function sentencePieces(value, lang) {
    const c = code(lang);
    const text = String(value || '').normalize('NFC').replace(/[\u200B\uFEFF]/g, ' ').trim();
    if (!text) return [];
    let parts = text.split(/\s+/u);
    if (NO_SPACE.has(c) && typeof Intl !== 'undefined' && Intl.Segmenter) {
      const segmenter = new Intl.Segmenter(c, { granularity: 'word' });
      parts = parts.flatMap(chunk => Array.from(segmenter.segment(chunk), s => s.segment).filter(s => s.trim()));
    }
    const out = [];
    let opening = '';
    for (const part of parts) {
      if (/^[\p{Ps}\p{Pi}]+$/u.test(part)) opening += part;
      else if ((/^[\p{P}\p{S}]+$/u.test(part) || (c === 'ja' && Array.from(part).every(ch => KANA_SMALL.test(ch))))
        && out.length && !opening) out[out.length - 1] += part;
      else { out.push(opening + part); opening = ''; }
    }
    if (opening) { if (out.length) out[out.length - 1] += opening; else out.push(opening); }
    // A one-word "sentence" still needs pieces to arrange.
    return out.length > 1 ? out : syllables(out.join(''), lang).filter(s => s.trim());
  }
  const joinSentence = (pieces, lang) => pieces.join(spaceless(lang) ? '' : ' ');
  const sentenceKey = (value, lang) => { const text = normalize(value, lang); return spaceless(lang) ? text.replace(/\s+/gu, '') : text; };
  function makeSentenceTiles(sentence, lang, random) {
    const target = sentencePieces(sentence.native, lang);
    return { target, tiles: reshuffled(target.map((text, i) => ({ id: 'piece-' + i, text })), target, random) };
  }
  // Checked by the joined text, so equal tiles placed in either order count.
  function assessSentence(sentence, placedTexts, lang, options) {
    const answer = joinSentence(placedTexts || [], lang), key = sentenceKey(answer, lang);
    return { answer, ...score(!!key && key === sentenceKey(sentence.native, lang), options || {}) };
  }

  // ---- Test settings (this device only) ------------------------------------
  const SETTINGS_KEY = 'scriptura.writingSettings.v1';
  const SETTINGS_CHOICES = { mode: ['type', 'tiles', 'sentence', 'timed'], level: ['copy', 'dev', 'memory'],
    count: [5, 10, 20, 0], duration: [30, 60, 120], tileSet: ['exact', 'extra'], extra: [2, 3, 4, 5, 6],
    split: ['chars', 'syllables'], feedback: ['end', 'tile'], live: [false, true], sound: [false, true] };
  const DEFAULT_SETTINGS = Object.freeze({ mode: 'type', level: 'copy', count: 10, duration: 60, tileSet: 'extra', extra: 4,
    split: 'chars', feedback: 'end', live: false, sound: false });
  function cleanSettings(value) {
    const out = { ...DEFAULT_SETTINGS }, input = value && typeof value === 'object' ? value : {};
    for (const key of Object.keys(SETTINGS_CHOICES)) if (SETTINGS_CHOICES[key].includes(input[key])) out[key] = input[key];
    return out;
  }
  function readSettings(storage) {
    try { return cleanSettings(JSON.parse(getStorage(storage).getItem(SETTINGS_KEY) || 'null')); } catch (_) { return { ...DEFAULT_SETTINGS }; }
  }
  function saveSettings(value, storage) {
    try { getStorage(storage).setItem(SETTINGS_KEY, JSON.stringify(cleanSettings(value))); return true; } catch (_) { return false; }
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
    shuffle, tileLabel, syllables, hasSyllableRule, units, makeTiles, tileFits, hintTiles,
    sentencePieces, joinSentence, makeSentenceTiles, assessSentence, spaceless,
    SETTINGS_KEY, DEFAULT_SETTINGS, cleanSettings, readSettings, saveSettings, typingMatch, timedMatch, charCount, timedStats,
    ownerName, historyPrefix, uuid, saveAttempt, readHistory, retainAttempt, pendingAttempts, localDay, todayHistory, mergeHistory };
  root.ScripturaWriting = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
