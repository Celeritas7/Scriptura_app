# Scriptura

Script-learning app (Burmese, Thai, Tamil, Kannada, Hindi, Japanese, …): trace, review, master.

## Run
Double-click `run-scriptura.bat` (serves this folder at http://localhost:5144/), or open `index.html` from any static server.

## Word practice

Open **Practice → KG word library** to browse the words your KG Chart account can read. Search by meaning, native spelling or pronunciation, filter by topic, and choose **Practise these words**. **Practice → KG writing tests** has four tests: **Type** (typed spelling), **Tiles** (build the word), **Sentence** (build the sentence) and **Timed** (timed typing).

- **Tiles** can use the correct pieces only or add 2–6 extra tiles, split the word into characters or syllables, and either check at the end or mark each tile (a wrong tap is shown, not placed, and counts like a hint).
- **Sentence** shows a KG sentence's meaning and its words as shuffled tiles. Tap a tile to place it and tap it again to take it back. Answers are checked by the joined text.
- Test settings are remembered on this device.

Word data is read live from KG Chart's existing Supabase project. Sign in to KG Chart with an approved account in the same browser, then return and reload the word library. The deployed GitHub Pages apps share an origin, so Scriptura can reuse KG's existing session. Localhost and isolated previews do not share that session and will correctly show the sign-in/access state. Signed-in Scriptura and KG accounts must match.

New word- and sentence-test results are **saved on this device only**. They are separated by KG account, Scriptura account (or guest), and language. They do not modify KG Chart's results or Scriptura's character review schedule. Use **Download results** if browser storage is unavailable; the screen also offers retry. See [KG writing integration](docs/KG_WRITING.md) for the source behavior, data model, and validation limits.

## Kanji from parts

With Hiragana or Katakana selected, **Practice → Build the kanji** teaches kanji from their bushu (parts). Each kanji is shown first with its parts in colour, its meaning, readings and a memory hook. Then you build it from tiles in writing order: 休 = 亻 + 木. Kanji that don't split into whole parts (母, 生) are built from stroke groups instead. Wrong tiles and hints keep a kanji in **Missed last time**. Results stay on this device, separate for each learner.

The parts and stroke shapes are generated from [KanjiVG](https://kanjivg.tagaini.net/) (© Ulrich Apel, CC BY-SA 3.0). To add kanji, run `node tools/kanji-parts.cjs 学校` (it fetches KanjiVG; use `--dir` for a local copy), then add meanings and hooks to `data/kanji-study.js`. Don't edit `data/kanji-parts.js` by hand. It is a KanjiVG derivative under CC BY-SA 3.0.

## Verification

The static app has no build step. Development dependencies are only for local checks:

```bash
npm ci
npx playwright install chromium
npm run check
npm test
```

`npm run test:unit` runs spelling, catalogue, and account-cleanup tests. `npm run test:ui` runs the handwriting, writing, and full-app browser checks. An existing Chromium executable can be supplied with `SCRIPTURA_BROWSER_EXECUTABLE=/path/to/chromium`. UI tests use synthetic catalogues and isolated browser storage; they never contact live accounts, databases, or audio providers. Screenshots are written to the ignored `test-results/` directory.

## Layout
- `index.html` — the app entry
- `screens/` — Dashboard, LessonView, ReviewSession, PracticeSheet, PracticeHub, VocabularyBrowser, WritingPractice, ProgressScreen, LoginScreen
- `components/` — LessonPath, LessonNode, Flashcard, ConceptCard, WordBuilder, DrawCanvas, StrokeGlyph, Ring, Icons
- `lib/` — `store.js` (state + Supabase sync), `srs.js` (spaced repetition), `trace.js` (stroke scoring), `vocabulary.js` (read-only KG catalogue), `writing.js` (word scoring + device history), `kg-hints.js` (pronunciation hints)
- `data/` — `data.js` language packages
- `icons/` — PWA icons + manifest
- `design-system/` — tokens, shared React primitives, guidelines. Full docs: `design-system/readme.md`, usage rules: `design-system/SKILL.md`
- `styles.css` — one-line shim importing `design-system/styles.css` (the compiler needs it at root)
- `_ds_bundle.js` — generated from `design-system/`; loaded by the app. Never edit by hand.
- `sql/` — Supabase schema + resync catalogue

## Components
Shared primitives compiled into `_ds_bundle.js` (namespace `ScripturaDesignSystem_72b484`), source in `design-system/components/`:
- Button
- NavButton
- Card
- Pill
- StatChip
- RangeSlider
- SegmentedControl
- Toggle
- Tab
- ProgressRing
- XPBar
- DrawingCanvas (`design-system/patches/core/canvas.js`)
