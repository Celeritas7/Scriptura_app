const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../lib/writing.js');

function storage() {
  const data = new Map();
  return { get length() { return data.size; }, key: i => Array.from(data.keys())[i] || null,
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key), data };
}
const attempt = (owner, id, at = '2026-12-04T03:00:00.000Z') => ({
  id, owner, language: 'burmese', at, type: 'answer', native: 'မန်း', answer: 'မန်း', correct: true,
});

test('typed scoring tolerates NFC, keyboard mark order, invisible joiners and terminal punctuation', () => {
  const word = { native: 'မန်\u1038' };
  assert.equal(W.assess(word, '  မန\u1038\u103A\u200D။  ', 'burmese').correct, true);
  assert.equal(W.normalize('e\u0301!', 'tamil'), 'é');
  assert.equal(W.assess(word, 'မင်း', 'burmese').correct, false);
  assert.equal(W.assess(word, '', 'burmese').correct, false);
  assert.notEqual(W.normalize('မ န်း', 'burmese'), W.normalize(word.native, 'burmese'));
});

test('normalization preserves stacked consonants and legitimate script distinctions', () => {
  const stacked = 'မန္တလေး';
  assert.equal(W.normalize(stacked, 'burmese').includes('\u1039'), true);
  assert.notEqual(W.normalize(stacked, 'burmese'), W.normalize('မန်တလေး', 'burmese'));
  assert.equal(W.normalize('सन्त्रे', 'mr'), W.normalize('संत्रे', 'mr'));
  assert.notEqual(W.normalize('सन्त्रे', 'hi'), W.normalize('संत्रे', 'hi'));
});

test('accept only supplied Japanese kana readings, without accepting romaji or unrelated scripts', () => {
  const word = { native: '学校', readings: ['がっこう', 'gakkou', 'school'] };
  assert.equal(W.assess(word, 'がっこう', 'hiragana').correct, true);
  assert.equal(W.assess(word, '学校', 'katakana').correct, true);
  assert.equal(W.assess(word, 'gakkou', 'hiragana').correct, false);
  assert.equal(W.assess(word, 'がっこう', 'chinese').correct, false);
});

test('hints and reveal can never earn an unaided correct result', () => {
  const word = { native: 'ကောင်း' };
  assert.deepEqual(W.assess(word, word.native, 'burmese', { hints: 1 }),
    { matched: true, correct: false, hints: 1, revealed: false, assisted: true });
  assert.equal(W.assess(word, word.native, 'burmese', { revealed: true }).correct, false);
  assert.equal(W.assess(word, word.native, 'burmese').correct, true);
  assert.equal(W.nextHint({ native: 'かきく' }, 'かさ', 'hiragana'), 'かき');
});

test('tile deck preserves repeated clusters and spaces, with distinct reusable identities', () => {
  const word = { native: 'မမ မ' }, pool = [word, { native: 'ကက' }];
  const deck = W.makeTiles(word, pool, 'burmese', 4, () => .4);
  assert.equal(new Set(deck.tiles.map(t => t.id)).size, deck.tiles.length);
  assert.equal(deck.target.join(''), W.normalize(word.native, 'burmese'));
  const correct = deck.tiles.filter(t => t.id.startsWith('answer-'));
  assert.equal(correct.length, deck.target.length);
  let placed = [];
  for (let i = 0; i < deck.target.length; i++) placed = W.hintTiles(deck.target, deck.tiles, placed);
  assert.equal(placed.map(id => deck.tiles.find(t => t.id === id).text).join(''), word.native);
  assert.equal(new Set(placed).size, placed.length);
  assert.equal(W.tileLabel(' '), '␣');
});

test('timed matching tolerates unfinished Myanmar mark order and accepts final kana', () => {
  assert.equal(W.typingMatch('မ\u1038', 'မ\u103A\u1038').wrong, false);
  assert.equal(W.typingMatch('မ\u1038\u103A', 'မ\u103A\u1038').done, true);
  assert.equal(W.typingMatch('မ\u1037', 'မ\u103A\u1038').wrong, true);
  assert.equal(W.timedMatch({ native: '学校', readings: ['がっこう'] }, 'がっこう', 'hiragana').done, true);
  assert.deepEqual(W.timedStats(30, 3, 30), { cpm: 60, accuracy: 91 });
  assert.deepEqual(W.timedStats(0, 0, 0), { cpm: 0, accuracy: 100 });
});

test('attempt history is isolated by KG learner, Scriptura learner and language', () => {
  const store = storage(), a = 'kg:A|scriptura:guest', b = 'kg:B|scriptura:guest', c = 'kg:A|scriptura:account';
  for (const owner of [a, b, c]) assert.equal(W.saveAttempt(owner, 'burmese', attempt(owner, owner), store).ok, true);
  assert.deepEqual(W.readHistory(a, 'burmese', store).records.map(r => r.id), [a]);
  assert.deepEqual(W.readHistory(b, 'burmese', store).records.map(r => r.id), [b]);
  assert.deepEqual(W.readHistory(a, 'tamil', store).records, []);
  assert.equal(W.saveAttempt(a, 'burmese', attempt(b, 'not-yours'), store).ok, false);
});

test('saving is idempotent and immutable; a later failed write never destroys earlier attempts', () => {
  const store = storage(), owner = 'kg:A|scriptura:guest', first = attempt(owner, 'first');
  assert.equal(W.saveAttempt(owner, 'burmese', first, store).ok, true);
  assert.equal(W.saveAttempt(owner, 'burmese', first, store).ok, true);
  assert.equal(store.length, 1);
  assert.equal(W.saveAttempt(owner, 'burmese', { ...first, correct: false }, store).ok, false);
  const originalSet = store.setItem;
  store.setItem = () => { throw new Error('Storage full'); };
  const second = attempt(owner, 'second');
  assert.equal(W.retainAttempt(owner, 'burmese', second, store).ok, false);
  assert.equal(W.pendingAttempts(owner, 'burmese').some(r => r.id === second.id), true);
  assert.equal(W.pendingAttempts('kg:B|scriptura:guest', 'burmese').length, 0);
  assert.equal(W.readHistory(owner, 'burmese', store).records[0].correct, true);
  store.setItem = originalSet;
  assert.equal(W.retainAttempt(owner, 'burmese', second, store).ok, true);
  assert.equal(W.pendingAttempts(owner, 'burmese').length, 0);
  assert.equal(W.readHistory(owner, 'burmese', store).records.length, 2);
});

test('unreadable results are retained with a visible failure; today filtering does not delete older work', () => {
  const store = storage(), owner = 'kg:A|scriptura:guest';
  W.saveAttempt(owner, 'burmese', attempt(owner, 'yesterday', '2026-12-03T03:00:00.000Z'), store);
  W.saveAttempt(owner, 'burmese', attempt(owner, 'today', '2026-12-04T03:00:00.000Z'), store);
  store.setItem(W.historyPrefix(owner, 'burmese') + 'broken', 'not JSON');
  const history = W.readHistory(owner, 'burmese', store);
  assert.equal(history.ok, false);
  assert.match(history.message, /kept/);
  assert.equal(history.records.length, 2);
  assert.deepEqual(W.todayHistory(history.records, '2026-12-04T03:00:00.000Z').map(r => r.id), ['today']);
  assert.equal(store.length, 3);
});
