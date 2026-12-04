# Scriptura

Script-learning app (Burmese, Thai, Tamil, Kannada, Hindi, Japanese, …): trace, review, master.

## Run
Double-click `run-scriptura.bat` (serves this folder at http://localhost:5144/), or open `index.html` from any static server.

## Word practice

Open **Practice → KG word library** to browse the words your KG Chart account can read. Search by meaning, native spelling or pronunciation, filter by topic, and choose **Practise these words**. **Practice → KG writing tests** opens typed spelling, shuffled word tiles, and timed typing directly.

Word data is read live from KG Chart's existing Supabase project. Sign in to KG Chart with an approved account in the same browser, then return and reload the word library. The deployed GitHub Pages apps share an origin, so Scriptura can reuse KG's existing session. Localhost and isolated previews do not share that session and will correctly show the sign-in/access state. Signed-in Scriptura and KG accounts must match.

New word-test results are **saved on this device only**. They are separated by KG account, Scriptura account (or guest), and language. They do not modify KG Chart's results or Scriptura's character review schedule. Use **Download results** if browser storage is unavailable; the screen also offers retry. See [KG writing integration](docs/KG_WRITING.md) for the source behavior, data model, and validation limits.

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
