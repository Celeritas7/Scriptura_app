// Bushu generator: synthetic KanjiVG-shaped fixtures only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseKanjiVG, render, fileName } = require('../tools/kanji-parts.cjs');

const svg = body => `<svg><g id="kvg:StrokePaths_0x" style="fill:none">${body}</g><g id="kvg:StrokeNumbers_0x"><text>1</text></g></svg>`;
const p = n => `<path id="s${n}" d="M${n},0L${n},9"/>`;

test('a kanji made only of whole components becomes bushu tiles in stroke order', () => {
  const entry = parseKanjiVG(svg(`<g id="kvg:a" kvg:element="休">
    <g kvg:element="亻" kvg:original="人" kvg:position="left" kvg:radical="general">${p(1)}${p(2)}</g>
    <g kvg:element="木" kvg:position="right">${p(3)}${p(4)}${p(5)}${p(6)}</g></g>`));
  assert.equal(entry.kanji, '休'); assert.equal(entry.kind, 'parts'); assert.equal(entry.strokeCount, 6);
  assert.deepEqual(entry.pieces.map(x => [x.label, x.original, x.position, x.radical, x.paths.length]),
    [['亻', '人', 'left', true, 2], ['木', '', 'right', false, 4]]);
});

test('nested components stay whole at the top level, and cuts deep inside a part do not matter', () => {
  const entry = parseKanjiVG(svg(`<g kvg:element="語">
    <g kvg:element="言" kvg:position="left"><g kvg:element="口">${p(1)}</g>${p(2)}</g>
    <g kvg:element="吾" kvg:position="right"><g kvg:element="五"><g kvg:element="二" kvg:part="1">${p(3)}</g>${p(4)}<g kvg:element="二" kvg:part="2">${p(5)}</g></g></g></g>`));
  assert.equal(entry.kind, 'parts'); assert.deepEqual(entry.pieces.map(x => x.label), ['言', '吾']);
  assert.equal(entry.pieces[1].paths.length, 3);
});

test('loose strokes or a component cut in two fall back to stroke-group tiles', () => {
  const cut = parseKanjiVG(svg(`<g kvg:element="母"><g kvg:element="毋" kvg:part="1">${p(1)}${p(2)}</g>${p(3)}${p(4)}<g kvg:element="毋" kvg:part="2">${p(5)}</g></g>`));
  assert.equal(cut.kind, 'strokes'); assert.deepEqual(cut.pieces.map(x => x.paths.length), [2, 1, 1, 1]);
  assert.ok(cut.pieces.every(x => x.label === '')); assert.equal(cut.strokeCount, 5);
  const plain = parseKanjiVG(svg(`<g kvg:element="生">${p(1)}${p(2)}${p(3)}</g>`));
  assert.equal(plain.kind, 'strokes'); assert.equal(plain.pieces.length, 3);
  // One positionless wrapper group is looked through.
  const wrapped = parseKanjiVG(svg(`<g kvg:element="女"><g kvg:element="女">${p(1)}${p(2)}${p(3)}</g></g>`));
  assert.equal(wrapped.kind, 'strokes'); assert.equal(wrapped.pieces.length, 3);
});

test('bad input is refused and output carries the KanjiVG licence', () => {
  assert.throws(() => parseKanjiVG('<svg></svg>'), /Not a KanjiVG file/);
  assert.equal(fileName('休'), '04f11.svg');
  const out = render([parseKanjiVG(svg(`<g kvg:element="生">${p(1)}${p(2)}</g>`))]);
  assert.match(out, /CC BY-SA 3\.0/); assert.match(out, /Ulrich Apel/);
});

test('generated data: every piece has paths and pieces cover every stroke', () => {
  const data = require('../data/kanji-parts.js');
  assert.equal(data.licence, 'CC BY-SA 3.0');
  const kanji = Object.values(data.kanji);
  assert.ok(kanji.length >= 10);
  for (const k of kanji) {
    assert.ok(['parts', 'strokes'].includes(k.kind), k.kanji);
    assert.equal(k.pieces.reduce((n, x) => n + x.paths.length, 0), k.strokeCount, k.kanji);
    if (k.kind === 'parts') assert.ok(k.pieces.length >= 2 && k.pieces.every(x => x.label), k.kanji);
  }
  assert.equal(data.kanji['母'].kind, 'strokes'); assert.equal(data.kanji['休'].kind, 'parts');
});
