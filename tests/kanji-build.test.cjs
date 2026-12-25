// Kanji builder logic, with small synthetic kanji entries.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../lib/writing.js');
const K = require('../lib/kanji-build.js');

const piece = (label, n) => ({ id: 'x', label, original: '', position: '', radical: false, paths: Array.from({ length: n }, (_, i) => 'M' + i) });
const ALL = {
  '休': { kanji: '休', kind: 'parts', strokeCount: 6, pieces: [piece('亻', 2), piece('木', 4)] },
  '林': { kanji: '林', kind: 'parts', strokeCount: 8, pieces: [piece('木', 4), piece('木', 4)] },
  '明': { kanji: '明', kind: 'parts', strokeCount: 8, pieces: [piece('日', 4), piece('月', 4)] },
  '好': { kanji: '好', kind: 'parts', strokeCount: 6, pieces: [piece('女', 3), piece('子', 3)] },
  '生': { kanji: '生', kind: 'strokes', strokeCount: 3, pieces: [piece('', 1), piece('', 1), piece('', 1)] },
};
const seq = values => { let i = 0; return () => values[i++ % values.length]; };

test('the deck holds the answer pieces plus extras that never belong to the kanji', () => {
  for (let n = 0; n < 20; n++) {
    const deck = K.makeDeck(ALL['休'], ALL, 4);
    assert.deepEqual(deck.target.map(t => t.key), ['亻', '木']);
    assert.equal(deck.tiles.length, 6);
    const extras = deck.tiles.filter(t => t.id.startsWith('extra-')).map(t => t.key);
    assert.ok(extras.every(k => k !== '亻' && k !== '木'), extras.join());
    assert.equal(new Set(extras).size, extras.length);
  }
  assert.equal(K.makeDeck(ALL['生'], ALL, 4).tiles.length, 3, 'stroke kanji get no extras');
  assert.equal(K.makeDeck(ALL['休'], ALL, 0).tiles.length, 2);
});

test('tiles are not dealt in the answer order when another order exists', () => {
  const deck = K.makeDeck(ALL['明'], ALL, 0, seq([0.99, 0.99, 0.99, 0.2, 0.2]));
  assert.notDeepEqual(deck.tiles.map(t => t.key), ['日', '月']);
});

test('only the next piece in writing order fits; equal bushu are interchangeable', () => {
  const deck = K.makeDeck(ALL['休'], ALL, 2);
  const id = key => deck.tiles.find(t => t.key === key).id;
  assert.equal(K.fits(deck, [], id('木')), false);
  assert.equal(K.fits(deck, [], id('亻')), true);
  assert.equal(K.fits(deck, [id('亻')], id('亻')), false, 'a placed tile cannot be placed again');
  assert.equal(K.fits(deck, [id('亻')], id('木')), true);
  const grove = K.makeDeck(ALL['林'], ALL, 0);
  const [a, b] = grove.tiles.map(t => t.id);
  assert.ok(K.fits(grove, [], b) && K.fits(grove, [b], a));
});

test('a hint places the next correct piece, and results grade hints and wrong tiles', () => {
  const deck = K.makeDeck(ALL['生'], ALL, 0);
  let placed = [];
  for (let n = 0; n < 3; n++) placed = K.hint(deck, placed);
  assert.deepEqual(placed.map(id => deck.tiles.find(t => t.id === id).paths), deck.target.map(t => t.paths));
  assert.deepEqual(K.hint(deck, placed), placed);
  assert.deepEqual(K.result(ALL['生'], {}), { correct: true, assisted: false, skipped: false, hints: 0, mistakes: 0 });
  assert.equal(K.result(ALL['生'], { mistakes: 1 }).assisted, true);
  assert.equal(K.result(ALL['生'], { hints: 2 }).correct, false);
  assert.deepEqual(K.result(ALL['生'], { skipped: true, hints: 1 }), { correct: false, assisted: false, skipped: true, hints: 1, mistakes: 0 });
});

test('results are kept per learner on this device, and missed means the latest try was not unaided', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), key: i => [...store.keys()][i] ?? null, get length() { return store.size; } };
  try {
    assert.ok(K.record('alice', ALL['休'], { mistakes: 1 }, 's1').save.ok);
    K.record('alice', ALL['明'], {}, 's1');
    K.record('alice', ALL['明'], { skipped: true }, 's2');
    K.record('alice', ALL['休'], {}, 's2');
    K.record('bob', ALL['好'], { hints: 1 }, 's3');
    const rows = K.history('alice').records;
    assert.equal(rows.length, 4);
    assert.ok(rows.every(r => r.language === 'kanji-bushu' && r.kind === 'kanji'));
    assert.deepEqual(K.missed(rows), ['明']);
    assert.deepEqual(K.missed(K.history('bob').records), ['好']);
  } finally { delete globalThis.localStorage; }
});
