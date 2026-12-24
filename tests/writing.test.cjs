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

// ---- Build the word: syllables, tile options, per-tile marking -------------
const D = (() => { global.window = global; require('../data/data.js'); const data = global.ScripturaData; delete global.window; return data; })();
const SYLLABLE_CASES = {
  burmese: [['မြန်မာ', ['မြန်', 'မာ']], ['ကျောင်း', ['ကျောင်း']], ['မန့်', ['မန့်']], ['သတ္တဝါ', ['သ', 'တ္တ', 'ဝါ']]],
  hindi: [['नमस्ते', ['न', 'म', 'स्ते']], ['क्षत्रिय', ['क्ष', 'त्रि', 'य']], ['हिंदी', ['हिं', 'दी']]],
  telugu: [['తెలుగు', ['తె', 'లు', 'గు']], ['కృష్ణ', ['కృ', 'ష్ణ']]],
  sinhala: [['ලංකාව', ['ලං', 'කා', 'ව']], ['ශ්\u200Dරී', ['ශ්\u200Dරී']], ['ශ්රී', ['ශ්', 'රී']]],
  tamil: [['தமிழ்', ['த', 'மி', 'ழ்']], ['பள்ளி', ['ப', 'ள்', 'ளி']]],
  hiragana: [['きょう', ['きょ', 'う']], ['がっこう', ['がっ', 'こ', 'う']]],
  katakana: [['コーヒー', ['コー', 'ヒー']], ['ジュース', ['ジュー', 'ス']]],
  korean: [['학교', ['학', '교']]],
  chinese: [['学校', ['学', '校']]],
  thai: [['ไม้', ['ไม้']], ['น้ำ', ['น้ำ']], ['ภาษาไทย', ['ภา', 'ษา', 'ไท', 'ย']], ['เรียน', ['เรี', 'ย', 'น']]],
  kannada: [['ಕನ್ನಡ', ['ಕ', 'ನ್ನ', 'ಡ']], ['ಮನೆ', ['ಮ', 'ನೆ']]],
};

test('every script in data.js has syllable cases, and syllables always rebuild the exact word', () => {
  for (const id of Object.keys(D.languages)) {
    assert.ok(SYLLABLE_CASES[id], 'missing syllable cases for ' + id);
    for (const [word, expected] of SYLLABLE_CASES[id]) {
      const parts = W.syllables(word, id);
      assert.deepEqual(parts, expected, id + ' ' + word);
      assert.equal(parts.join(''), word.normalize('NFC'));
    }
  }
});

test('syllables keep marks with their base where characters split them', () => {
  assert.deepEqual(W.graphemes('ကျောင်း').length > 1, true);
  assert.deepEqual(W.graphemes('ಕನ್ನಡ'), ['ಕ', 'ನ್', 'ನ', 'ಡ']);
  assert.deepEqual(W.units('ಕನ್ನಡ', 'kannada', 'chars'), W.graphemes('ಕನ್ನಡ'));
  assert.deepEqual(W.units('ಕನ್ನಡ', 'kannada', 'syllables'), ['ಕ', 'ನ್ನ', 'ಡ']);
  // Spaces and punctuation stay separate; a mark never joins a space.
  assert.deepEqual(W.syllables('မြန် မာ။', 'burmese'), ['မြန်', ' ', 'မာ', '။']);
  assert.deepEqual(W.syllables('っき', 'hiragana'), ['っ', 'き']);
  // No rule: graphemes. Korean and Chinese characters are already syllables.
  assert.equal(W.hasSyllableRule('korean'), false);
  assert.deepEqual(W.syllables('Ελλάδα', 'greek'), W.graphemes('Ελλάδα'));
});

test('tile options: exact pieces, 2 to 6 extras, syllable decks, and no deck that already reads correctly', () => {
  const word = { native: 'ကျောင်းသား' }, pool = [word, { native: 'ပန်းသီး' }, { native: 'မြန်မာ' }, { native: 'ကား' }, { native: 'ရေနွေး' }];
  const exact = W.makeTiles(word, pool, 'burmese', 0, undefined, 'syllables');
  assert.deepEqual(exact.target, ['ကျောင်း', 'သား']); assert.equal(exact.tiles.length, 2);
  for (const n of [2, 3, 4, 5, 6]) {
    const deck = W.makeTiles(word, pool, 'burmese', n, undefined, 'syllables');
    assert.equal(deck.tiles.filter(t => t.id.startsWith('extra-')).length, n);
    assert.ok(deck.tiles.every(t => t.id.startsWith('answer-') || !deck.target.includes(t.text)));
  }
  // An always-0 random would leave the pieces in order; the reshuffle loop is bounded.
  let calls = 0; const rng = () => (calls++ % 3) / 3;
  for (let i = 0; i < 20; i++) {
    const deck = W.makeTiles({ native: 'がっこう' }, [], 'hiragana', 0, rng, 'chars');
    assert.notEqual(deck.tiles.map(t => t.text).join(''), 'がっこう');
  }
  const same = W.makeTiles({ native: 'まま' }, [], 'hiragana', 0, () => 0, 'chars');
  assert.equal(same.tiles.length, 2);
});

test('mark each tile only accepts the next correct piece, and wrong taps cost the unaided score', () => {
  const deck = { target: ['が', 'っ', 'こ', 'う'], tiles: [{ id: 'a', text: 'こ' }, { id: 'b', text: 'が' }, { id: 'c', text: 'う' }, { id: 'd', text: 'っ' }, { id: 'x', text: 'き' }] };
  assert.equal(W.tileFits(deck.target, deck.tiles, [], 'a'), false);
  assert.equal(W.tileFits(deck.target, deck.tiles, [], 'x'), false);
  assert.equal(W.tileFits(deck.target, deck.tiles, [], 'b'), true);
  assert.equal(W.tileFits(deck.target, deck.tiles, ['b'], 'd'), true);
  assert.equal(W.tileFits(deck.target, deck.tiles, ['b', 'd', 'a', 'c'], 'x'), false);
  const word = { native: 'がっこう' };
  assert.deepEqual(W.assess(word, 'がっこう', 'hiragana', { mistakes: 2 }),
    { matched: true, correct: false, hints: 0, revealed: false, assisted: true, mistakes: 2 });
  assert.equal(W.assess(word, 'がっこう', 'hiragana', { mistakes: 0 }).correct, true);
});

// ---- Build the sentence ----------------------------------------------------
test('sentences split on spaces or Intl.Segmenter words, with punctuation joined to a word', () => {
  assert.deepEqual(W.sentencePieces('நான் பள்ளிக்குச் செல்கிறேன்.', 'tamil'), ['நான்', 'பள்ளிக்குச்', 'செல்கிறேன்.']);
  assert.deepEqual(W.sentencePieces('मैं  स्कूल जाता हूँ ।', 'hindi'), ['मैं', 'स्कूल', 'जाता', 'हूँ।']);
  assert.deepEqual(W.sentencePieces('ฉันชอบกินข้าว', 'thai'), ['ฉัน', 'ชอบ', 'กิน', 'ข้าว']);
  const burmese = W.sentencePieces('ကျွန်တော် ကျောင်းသွားတယ်။', 'burmese');
  assert.ok(burmese.length >= 3); assert.ok(burmese[burmese.length - 1].endsWith('။'));
  assert.ok(burmese.every(piece => !/^[\p{P}\s]+$/u.test(piece)));
  const japanese = W.sentencePieces('「こんにちは」と言った。', 'hiragana');
  assert.equal(japanese[0][0], '「'); assert.ok(japanese.every(p => !/^[っゃゅょー]+$/u.test(p)));
  assert.ok(japanese[japanese.length - 1].endsWith('。'));
  assert.equal(W.joinSentence(japanese, 'hiragana'), '「こんにちは」と言った。');
  assert.equal(W.joinSentence(['नमस्ते', 'दोस्त।'], 'hindi'), 'नमस्ते दोस्त।');
  // One word still gives pieces to arrange.
  assert.ok(W.sentencePieces('ကျောင်းသား', 'burmese').length >= 2);
  assert.deepEqual(W.sentencePieces('   ', 'thai'), []);
});

test('sentence tiles reshuffle when in order and are checked by joined text', () => {
  const sentence = { native: 'the cat saw the dog.' };
  for (let i = 0; i < 20; i++) {
    const deck = W.makeSentenceTiles(sentence, 'english');
    assert.notEqual(deck.tiles.map(t => t.text).join(' '), sentence.native);
    assert.equal(new Set(deck.tiles.map(t => t.id)).size, deck.tiles.length);
  }
  // Equal tiles in either order are the same sentence.
  assert.equal(W.assessSentence(sentence, ['the', 'cat', 'saw', 'the', 'dog.'], 'english').correct, true);
  assert.equal(W.assessSentence(sentence, ['the', 'dog.', 'saw', 'the', 'cat'], 'english').correct, false);
  assert.equal(W.assessSentence({ native: 'ฉันชอบกินข้าว' }, ['ฉัน', 'ชอบ', 'กิน', 'ข้าว'], 'thai').answer, 'ฉันชอบกินข้าว');
  assert.equal(W.assessSentence({ native: 'ฉัน ชอบกินข้าว' }, ['ฉัน', 'ชอบ', 'กิน', 'ข้าว'], 'thai').correct, true);
  const hinted = W.assessSentence(sentence, ['the', 'cat', 'saw', 'the', 'dog.'], 'english', { hints: 1 });
  assert.equal(hinted.correct, false); assert.equal(hinted.assisted, true);
  assert.equal(W.assessSentence(sentence, [], 'english', { revealed: true }).correct, false);
});

test('test settings are validated, saved and read on this device only', () => {
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  assert.deepEqual(W.readSettings(storage), W.DEFAULT_SETTINGS);
  assert.equal(W.saveSettings({ mode: 'tiles', tileSet: 'exact', extra: 6, split: 'syllables', feedback: 'tile', count: 20, junk: 1 }, storage), true);
  const saved = W.readSettings(storage);
  assert.equal(saved.mode, 'tiles'); assert.equal(saved.extra, 6); assert.equal(saved.split, 'syllables');
  assert.equal(saved.feedback, 'tile'); assert.equal(saved.tileSet, 'exact'); assert.equal(saved.junk, undefined);
  assert.equal(W.cleanSettings({ extra: 9, mode: 'draw', count: 7 }).extra, 4);
  store.set(W.SETTINGS_KEY, '{oops'); assert.deepEqual(W.readSettings(storage), W.DEFAULT_SETTINGS);
  assert.equal(W.saveSettings({}, { setItem() { throw new Error('full'); } }), false);
});
