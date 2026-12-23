// Build the Word settings and Build the Sentence, phone-first (360 px).
// Synthetic words and sentences only; every network request is refused.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const Babel = require('@babel/standalone');

const root = path.resolve(__dirname, '..');
const SENTENCES = [
  // "அவன்" appears twice: swapping the two equal tiles must still be correct.
  { id: 'sent-1', native: 'அவன் பள்ளி போனான், அவன் வீடு வந்தான்.', meaning: 'He went to school, he came home.', group: 'Daily life' },
];

async function mount(page, lang) {
  await page.evaluate(lang => {
    window.__root?.unmount();
    window.__root = ReactDOM.createRoot(document.getElementById('root'));
    window.__root.render(React.createElement(window.WritingPractice, { lang, user: null, onExit() {} }));
  }, lang);
  await page.getByRole('heading', { name: 'How to test' }).waitFor();
}

(async () => {
  const browser = await chromium.launch({ headless: true,
    ...(process.env.SCRIPTURA_BROWSER_EXECUTABLE || process.env.CHROMIUM_PATH
      ? { executablePath: process.env.SCRIPTURA_BROWSER_EXECUTABLE || process.env.CHROMIUM_PATH } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error('Page error:', error.message); });
    page.on('console', message => { if (message.type() === 'error') { errors.push(message.text()); console.error('Console error:', message.text()); } });
    await page.route('**/*', route => route.request().url() === 'http://writing.test/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:12px;box-sizing:border-box}</style></head><body><div id="root"></div></body></html>' }) : route.abort());
    await page.goto('http://writing.test/');
    await page.addScriptTag({ path: path.join(root, 'node_modules/react/umd/react.development.js') });
    await page.addScriptTag({ path: path.join(root, 'node_modules/react-dom/umd/react-dom.development.js') });
    await page.addScriptTag({ path: path.join(root, 'lib/writing.js') });
    await page.addScriptTag({ content: `
      window.testOwner = 'kg:alice|scriptura:guest';
      window.sentenceResult = { status: 'ready', sentences: ${JSON.stringify(SENTENCES)}, groups: ['Daily life'] };
      window.sentenceCalls = 0;
      window.catalogWords = [
        {id:'w-today',topicId:'time',topicLabel:'Time',native:'きょう',meaning:'today'},
        {id:'w-school',topicId:'places',topicLabel:'Places',native:'がっこう',meaning:'school'},
        {id:'w-coffee',topicId:'food',topicLabel:'Food',native:'コーヒー',meaning:'coffee'},
        {id:'w-cat',topicId:'animals',topicLabel:'Animals',native:'ねこ',meaning:'cat'},
        {id:'w-dog',topicId:'animals',topicLabel:'Animals',native:'いぬ',meaning:'dog'},
        {id:'w-fish',topicId:'animals',topicLabel:'Animals',native:'さかな',meaning:'fish'}
      ];
      window.ScripturaVocabulary = {
        load: async () => ({status:'ready',ownerScope:window.testOwner,topics:[],words:window.catalogWords}),
        loadSentences: async () => { window.sentenceCalls++; return { ownerScope: window.testOwner, ...window.sentenceResult }; },
        subscribe: () => () => {}
      };
      window.ScripturaSpeech = { ensure(){}, has(){return false;}, subscribe(){return ()=>{};}, stop(){} };
      window.ScripturaDesignSystem_72b484 = {Button: ({children,variant,accent,size,icon,...props}) => React.createElement('button',{type:'button',...props},children)};
    ` });
    await page.addScriptTag({ content: Babel.transform(fs.readFileSync(path.join(root, 'screens/WritingPractice.jsx'), 'utf8'), { presets: ['react'], filename: 'WritingPractice.jsx' }).code });
    const japanese = { id: 'hiragana', name: 'Japanese', font: 'serif' };
    await mount(page, japanese);
    const records = lang => page.evaluate(lang => window.ScripturaWriting.readHistory(window.testOwner, lang).records, lang);
    const pool = () => page.getByRole('group', { name: 'Available tiles' }).getByRole('button');
    // Positional access must include placed (hidden) tiles so indexes stay stable.
    const slots = () => page.locator('.writing-pool .writing-tile');
    const pressed = name => page.getByRole('button', { name, exact: true }).getAttribute('aria-pressed');
    const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'horizontal overflow');

    // Sentence data is not requested until Sentence mode is chosen.
    assert.equal(await page.evaluate(() => window.sentenceCalls), 0);

    // --- Tiles: correct pieces only ------------------------------------------
    await page.getByRole('button', { name: /^Tiles Build the word/ }).click();
    await page.getByLabel('Topic', { exact: true }).selectOption('time');
    await page.getByRole('button', { name: 'Correct pieces only', exact: true }).click();
    assert.equal(await page.getByRole('group', { name: 'Extra tiles' }).count(), 0);
    await noOverflow();
    await page.getByRole('button', { name: 'Start building', exact: true }).click();
    assert.equal(await pool().count(), 3); // き ょ う
    // Tiles are at least 44 px, use the language font, and the action bar is in thumb reach.
    for (const box of await pool().evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, font: getComputedStyle(el.firstElementChild).fontFamily }; }))) {
      assert.ok(box.w >= 44 && box.h >= 44, 'tile too small: ' + JSON.stringify(box)); assert.equal(box.font, 'serif');
    }
    const bar = await page.locator('.writing-actionbar').boundingBox();
    assert.ok(bar.y + bar.height <= 740 + 1, 'action bar is below the phone viewport');
    await noOverflow();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // --- Tiles: 2–6 extras and syllables -------------------------------------
    await page.getByRole('button', { name: 'Correct + extra tiles', exact: true }).click();
    await page.getByRole('button', { name: '6 extra tiles', exact: true }).click();
    await page.getByRole('button', { name: 'Syllables', exact: true }).click();
    await page.getByText('Syllables keep vowel signs', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Start building', exact: true }).click();
    assert.equal(await page.locator('.writing-tray .writing-slot').count(), 2); // きょ + う
    assert.equal(await pool().count(), 2 + 6);
    await page.getByRole('button', { name: 'Add tile きょ', exact: true }).click();
    await page.getByRole('button', { name: 'Add tile う', exact: true }).click();
    // Tap a placed tile to take it back, then finish and check at the end.
    await page.getByRole('button', { name: 'Remove tile う', exact: true }).click();
    assert.equal(await page.locator('.writing-tray .writing-tile').count(), 1);
    await page.getByRole('button', { name: 'Add tile う', exact: true }).click();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.getByRole('heading', { name: 'Correct', exact: true }).waitFor();
    assert.equal(await page.locator('.writing-feedback-icon').textContent(), '✓');
    let saved = await records('hiragana');
    assert.equal(saved.length, 1); assert.equal(saved[0].split, 'syllables'); assert.equal(saved[0].extraTiles, 6); assert.equal(saved[0].correct, true);
    await page.getByRole('button', { name: 'See results', exact: true }).click();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // --- Tiles: mark each tile ------------------------------------------------
    await page.getByRole('button', { name: 'Mark each tile', exact: true }).click();
    await page.getByRole('button', { name: 'Correct pieces only', exact: true }).click();
    await page.getByRole('button', { name: 'Start building', exact: true }).click();
    await page.getByRole('button', { name: 'Add tile う', exact: true }).click();
    const wrong = page.getByRole('button', { name: 'Add tile う', exact: true });
    assert.equal(await wrong.getAttribute('data-state'), 'wrong');
    assert.equal(await page.locator('.writing-tray .writing-tile').count(), 0, 'a wrong tap must not be placed');
    await page.getByText('1 wrong tile used.', { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Add tile きょ', exact: true }).click();
    assert.equal(await page.locator('.writing-tray .writing-tile').first().getAttribute('data-state'), 'right');
    await page.getByRole('button', { name: 'Add tile う', exact: true }).click(); // completes and checks itself
    await page.getByRole('heading', { name: 'Solved after wrong tiles' }).waitFor();
    saved = await records('hiragana');
    assert.equal(saved.length, 2); assert.equal(saved[1].correct, false); assert.equal(saved[1].assisted, true); assert.equal(saved[1].mistakes, 1);
    assert.equal(saved[1].feedback, 'tile');
    await page.getByRole('button', { name: 'See results', exact: true }).click();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // Tile settings are saved with the other test settings and survive a remount.
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('scriptura.writingSettings.v1')));
    assert.deepEqual([stored.mode, stored.tileSet, stored.extra, stored.split, stored.feedback], ['tiles', 'exact', 6, 'syllables', 'tile']);
    await mount(page, japanese);
    assert.equal(await pressed('Mark each tile'), 'true');
    assert.equal(await pressed('Syllables'), 'true');
    assert.equal(await pressed('Correct pieces only'), 'true');

    // --- Build the sentence ----------------------------------------------------
    const tamil = { id: 'tamil', name: 'Tamil', font: 'monospace' };
    await mount(page, tamil);
    await page.getByRole('button', { name: /^Sentence Put the words/ }).click();
    await page.getByRole('heading', { name: 'Which sentences' }).waitFor();
    await page.getByLabel('Group', { exact: true }).selectOption('Daily life');
    assert.equal(await page.evaluate(() => window.sentenceCalls), 1);
    await noOverflow();
    await page.getByRole('button', { name: 'Start sentence test', exact: true }).click();
    await page.getByText('He went to school, he came home.', { exact: true }).waitFor();
    const pieces = await page.evaluate(s => window.ScripturaWriting.sentencePieces(s, 'tamil'), SENTENCES[0].native);
    assert.deepEqual(pieces, ['அவன்', 'பள்ளி', 'போனான்,', 'அவன்', 'வீடு', 'வந்தான்.']);
    const order = await pool().evaluateAll(els => els.map(el => el.textContent));
    assert.notDeepEqual(order, pieces, 'tiles must not start in the right order');
    // Tap to place, tap again to remove.
    await pool().filter({ hasText: 'வீடு' }).click();
    await page.locator('.writing-tray').getByRole('button', { name: 'Remove tile வீடு' }).click();
    assert.equal(await page.locator('.writing-tray .writing-tile').count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Check', exact: true }).isDisabled(), true);
    // Place the two equal "அவன்" tiles in the opposite order of their ids.
    const avanIds = await slots().evaluateAll(els => els.map((el, i) => el.textContent === 'அவன்' ? i : -1).filter(i => i >= 0));
    const sequence = ['அவன்#2', 'பள்ளி', 'போனான்,', 'அவன்#1', 'வீடு', 'வந்தான்.'];
    for (const piece of sequence) {
      if (piece.startsWith('அவன்')) await slots().nth(avanIds[piece.endsWith('2') ? 1 : 0]).click();
      else await pool().filter({ hasText: piece }).click();
    }
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.getByRole('heading', { name: 'Correct', exact: true }).waitFor();
    saved = await records('tamil');
    assert.equal(saved.length, 1); assert.equal(saved[0].kind, 'sentence'); assert.equal(saved[0].sentenceId, 'sent-1');
    assert.equal(saved[0].correct, true); assert.equal(saved[0].answer, SENTENCES[0].native); assert.equal(saved[0].mode, 'sentence');
    await page.getByRole('button', { name: 'See results', exact: true }).click();

    // A wrong order is marked, and the right sentence is shown.
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    const reversed = (await slots().evaluateAll(els => els.map((el, i) => ({ i, t: el.textContent }))))
      .sort((a, b) => pieces.lastIndexOf(b.t) - pieces.lastIndexOf(a.t));
    for (const { i } of reversed) await slots().nth(i).click();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await page.getByRole('heading', { name: /Not quite/ }).waitFor();
    assert.equal(await page.locator('.writing-feedback').getAttribute('data-result'), 'wrong');
    assert.equal(await page.locator('.writing-feedback-icon').textContent(), '✗');
    await page.locator('.writing-correct').getByText(SENTENCES[0].native, { exact: true }).waitFor();
    assert.ok(await page.locator('.writing-tray .writing-tile[data-state=wrong]').count() > 0);
    await noOverflow();
    saved = await records('tamil');
    assert.equal(saved.length, 2); assert.equal(saved[1].correct, false);
    // Saved per device, separated by account and language.
    assert.equal((await records('hiragana')).filter(r => r.kind === 'sentence').length, 0);
    assert.equal((await page.evaluate(() => window.ScripturaWriting.readHistory('kg:bob|scriptura:guest', 'tamil').records)).length, 0);
    await page.getByRole('button', { name: 'See results', exact: true }).click();
    await page.getByRole('button', { name: 'Review results', exact: true }).click();
    await page.getByText('Sentence · meaning', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // Denied or missing sentence access is explained and cannot start a test.
    await page.evaluate(() => { window.sentenceResult = { status: 'access-denied', message: 'KG Chart did not authorize this read.', sentences: [], groups: [] }; });
    await mount(page, tamil);
    await page.getByText('KG Chart did not authorize this read.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Start sentence test', exact: true }).isDisabled(), true);
    await page.getByRole('button', { name: 'Reload sentences', exact: true }).waitFor();
    // A sentence list from a different KG owner than the word list is refused.
    await page.evaluate(() => { window.sentenceResult = { status: 'ready', ownerScope: 'kg:mallory|scriptura:guest', sentences: [{ id: 'x', native: 'a b', meaning: 'x' }], groups: [] }; });
    await page.getByRole('button', { name: 'Reload sentences', exact: true }).click();
    await page.getByText('Your KG Chart account changed. Reload the words.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Start sentence test', exact: true }).isDisabled(), true);

    assert.deepEqual(errors, []);
    console.log('Build UI: exact/extra tiles, 2–6 extras, syllable split, mark-each-tile, saved settings, sentence place/remove, equal-tile order, wrong-answer reveal, per-language results, denied access and 360 px layout passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
