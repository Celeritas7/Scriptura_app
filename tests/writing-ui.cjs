// Isolated interaction checks: synthetic catalogue, no real accounts or calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const Babel = require('@babel/standalone');

(async () => {
  const browser = await chromium.launch({ headless: true,
    ...(process.env.SCRIPTURA_BROWSER_EXECUTABLE || process.env.CHROMIUM_PATH
      ? { executablePath: process.env.SCRIPTURA_BROWSER_EXECUTABLE || process.env.CHROMIUM_PATH } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error('Page error:', error.message); });
    await page.route('**/*', route => route.request().url() === 'http://writing.test/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>' }) : route.abort());
    await page.goto('http://writing.test/');
    await page.clock.install();
    const root = path.resolve(__dirname, '..');
    await page.addScriptTag({ path: path.join(root, 'node_modules/react/umd/react.development.js') });
    await page.addScriptTag({ path: path.join(root, 'node_modules/react-dom/umd/react-dom.development.js') });
    await page.addScriptTag({ path: path.join(root, 'lib/writing.js') });
    await page.addScriptTag({ content: `
      window.testOwner = 'kg:alice|scriptura:guest';
      window.catalogListeners = new Set();
      window.catalogWords = [
        {id:'word-school',topicId:'school',topicLabel:'School',native:'がっこう',meaning:'school',hint:'गाक्कोउ',readings:['がっこう']}
      ];
      window.ScripturaVocabulary = {
        load: async () => ({status:'ready',ownerScope:window.testOwner,source:'Synthetic fixture',topics:[],words:window.catalogWords}),
        subscribe: fn => { window.catalogListeners.add(fn); return () => window.catalogListeners.delete(fn); }
      };
      window.ScripturaSpeech = { ensure(){}, has(){return false;}, subscribe(){return ()=>{};}, stop(){} };
      window.ScripturaDesignSystem_72b484 = {Button: ({children,variant,accent,size,icon,...props}) => React.createElement('button',{type:'button',...props},children)};
    ` });
    await page.addScriptTag({ content: Babel.transform(fs.readFileSync(path.join(root, 'screens/WritingPractice.jsx'), 'utf8'), { presets: ['react'], filename: 'WritingPractice.jsx' }).code });
    await page.evaluate(() => ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(window.WritingPractice,
      { lang: { id: 'hiragana', name: 'Japanese', font: 'sans-serif' }, user: null, onExit() {} })));
    await page.getByRole('heading', { name: 'Choose a test' }).waitFor();
    const records = () => page.evaluate(() => window.ScripturaWriting.readHistory(window.testOwner, 'hiragana').records);

    // A hint downgrades a correct spelling, and two submission events produce
    // only one immutable attempt. Retyping leaves that first result intact.
    await page.getByRole('button', { name: 'Start writing test', exact: true }).click();
    await page.getByRole('button', { name: 'Hint', exact: true }).click();
    await page.locator('#writing-answer').fill('がっこう');
    await page.getByRole('button', { name: 'Check answer', exact: true }).evaluate(button => { button.click(); button.click(); });
    if (process.env.WRITING_TEST_DEBUG) console.log(await page.locator('body').innerText());
    await page.getByRole('heading', { name: 'Solved with a hint' }).waitFor();
    let saved = await records();
    assert.equal(saved.length, 1); assert.equal(saved[0].correct, false); assert.equal(saved[0].assisted, true);
    await page.getByRole('button', { name: 'Retype for practice' }).click();
    await page.locator('#writing-answer').fill('がっこう');
    await page.getByRole('button', { name: 'Check retype' }).click();
    await page.getByText('Retyped correctly. Your original score stays the same.').waitFor();
    assert.equal((await records()).length, 1);
    await page.getByRole('button', { name: 'See results' }).click();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // Reveal counts as an attempt even with no input and remains incorrect.
    await page.getByRole('button', { name: 'Start writing test', exact: true }).click();
    await page.getByRole('button', { name: 'Show answer', exact: true }).click();
    await page.getByRole('heading', { name: 'Answer revealed' }).waitFor();
    saved = await records(); assert.equal(saved.length, 2); assert.equal(saved[1].revealed, true); assert.equal(saved[1].correct, false);
    await page.getByRole('button', { name: 'See results' }).click();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // Grapheme tiles retain Japanese voiced marks and can be arranged without
    // typing. The deck also exposes actual button names to keyboard users.
    await page.getByRole('button', { name: /Build the word.*Arrange/ }).click();
    await page.getByRole('button', { name: 'Start building', exact: true }).click();
    for (const tile of ['が', 'っ', 'こ', 'う']) await page.getByRole('button', { name: 'Add tile ' + tile, exact: true }).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await page.getByRole('heading', { name: 'Correct', exact: true }).waitFor();
    saved = await records(); assert.equal(saved.length, 3); assert.equal(saved[2].mode, 'tiles'); assert.equal(saved[2].correct, true);
    await page.getByRole('button', { name: 'See results' }).click();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();

    // The clock stays stopped until a key is entered. IME composition neither
    // submits an answer nor records an unfinished syllable as a mistake.
    await page.getByRole('button', { name: /Timed typing.*Practise speed/ }).click();
    await page.getByLabel('Time', { exact: true }).selectOption('30');
    await page.getByRole('button', { name: 'Start timed test', exact: true }).click();
    await page.clock.runFor(2000);
    assert.equal(await page.getByLabel('Seconds remaining').textContent(), '30s');
    const input = page.locator('#writing-answer');
    await input.dispatchEvent('compositionstart');
    await input.fill('x');
    await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 229, isComposing: true });
    await page.clock.runFor(1200);
    assert.equal(await page.getByLabel('Seconds remaining').textContent(), '29s');
    assert.equal((await records()).length, 3);
    await input.fill('がっこう');
    assert.equal((await records()).length, 3);
    await input.dispatchEvent('compositionend', { data: 'がっこう' });
    await page.getByText('1 typed · 0 skipped', { exact: true }).waitFor();
    saved = await records(); assert.equal(saved.length, 4); assert.equal(saved[3].correct, true);
    await input.fill('x');
    await input.fill('がっこう');
    await page.getByText('2 typed · 0 skipped', { exact: true }).waitFor();
    saved = await records(); assert.equal(saved.length, 5); assert.equal(saved[4].correct, false); assert.equal(saved[4].answer, 'x');
    await page.clock.runFor(30000);
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records(); assert.equal(saved.filter(r => r.type === 'run').length, 1);
    assert.equal(saved.find(r => r.type === 'run').seconds, 30);

    // Changing only the KG account clears an in-memory/results screen and
    // selects a different history namespace, including during guest practice.
    await page.evaluate(() => { window.testOwner = 'kg:bob|scriptura:guest'; window.catalogListeners.forEach(fn => fn()); });
    await page.getByRole('heading', { name: 'Choose a test' }).waitFor();
    assert.equal((await records()).length, 0);
    await page.getByRole('button', { name: 'View results', exact: true }).click();
    await page.getByRole('heading', { name: 'No results in this view' }).waitFor();
    assert.equal(await page.getByText('がっこう', { exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();
    await page.evaluate(() => { window.testOwner = 'kg:alice|scriptura:guest'; window.catalogListeners.forEach(fn => fn()); });
    await page.getByRole('heading', { name: 'Choose a test' }).waitFor();
    assert.equal((await records()).length, 6);

    // Storage failure is visible and recoverable without rewriting prior work.
    await page.getByRole('button', { name: /Type the word.*Use your script/ }).click();
    await page.evaluate(() => { window.originalSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('scriptura.writing.')) throw new Error('Synthetic full storage'); return window.originalSetItem.call(this, key, value);
    }; });
    await page.getByRole('button', { name: 'Start writing test', exact: true }).click();
    await page.locator('#writing-answer').fill('がっこう');
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await page.getByText('1 result is not saved to this device.', { exact: true }).waitFor();
    assert.equal((await records()).length, 6);
    await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem; });
    await page.getByRole('button', { name: 'Retry saving', exact: true }).click();
    await page.getByText('1 result is not saved to this device.', { exact: true }).waitFor({ state: 'detached' });
    assert.equal((await records()).length, 7);

    // A supplied kana reading has four typed characters although the target
    // contains two kanji. CPM must describe those four accepted keystrokes.
    await page.evaluate(() => {
      window.testOwner = 'kg:timer-regression|scriptura:guest';
      window.catalogWords = [{id:'school-kanji',topicId:'school',topicLabel:'School',native:'学校',meaning:'school',readings:['がっこう']}];
      window.catalogListeners.forEach(fn => fn());
    });
    await page.getByRole('heading', { name: 'Choose a test' }).waitFor();
    await page.getByRole('button', { name: /Timed typing.*Practise speed/ }).click();
    await page.getByLabel('Time', { exact: true }).selectOption('30');
    await page.getByRole('button', { name: 'Start timed test', exact: true }).click();
    await page.locator('#writing-answer').fill('がっこう');
    await page.getByText('1 typed · 0 skipped', { exact: true }).waitFor();
    await page.clock.runFor(30100);
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records();
    const kanaRun = saved.find(r => r.type === 'run');
    assert.equal(kanaRun.cpm, 8); assert.equal(kanaRun.done, 1); assert.equal(kanaRun.incomplete, 0);
    assert.equal(saved.filter(r => r.type === 'answer').length, 1);

    // A wrong unfinished word must survive expiry as one reviewable attempt,
    // rather than disappearing when only the run summary is persisted.
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.locator('#writing-answer').fill('x');
    await page.clock.runFor(30100);
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records();
    const partialRun = saved.find(r => r.type === 'run' && r.incomplete === 1);
    assert.ok(partialRun); assert.equal(partialRun.done, 0);
    const partialAnswers = saved.filter(r => r.type === 'answer' && r.sessionId === partialRun.sessionId);
    assert.equal(partialAnswers.length, 1); assert.equal(partialAnswers[0].answer, 'x');
    assert.equal(partialAnswers[0].correct, false); assert.equal(partialAnswers[0].unfinished, true);
    await page.getByRole('button', { name: 'Review results', exact: true }).click();
    await page.getByText('The test ended before this word was completed.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Back to setup', exact: true }).click();
    await page.getByRole('button', { name: 'Practise today’s missed words', exact: true }).waitFor();

    // Completion just before the deadline records the accepted word once;
    // expiry must not create a second, unfinished version of that answer.
    await page.getByRole('button', { name: 'Start timed test', exact: true }).click();
    await page.locator('#writing-answer').fill('が');
    await page.clock.runFor(29500);
    await page.locator('#writing-answer').fill('がっこう');
    await page.getByText('1 typed · 0 skipped', { exact: true }).waitFor();
    await page.clock.runFor(1000);
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records();
    const completedRuns = saved.filter(r => r.type === 'run' && r.done === 1);
    assert.equal(completedRuns.length, 2);
    for (const completedRun of completedRuns) {
      assert.equal(completedRun.incomplete, 0);
      const answers = saved.filter(r => r.type === 'answer' && r.sessionId === completedRun.sessionId);
      assert.equal(answers.length, 1); assert.equal(answers[0].correct, true); assert.equal(answers[0].unfinished, undefined);
    }

    // Clearing an earlier wrong spelling before finishing cannot discard it.
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.locator('#writing-answer').fill('x');
    await page.locator('#writing-answer').fill('');
    await page.getByRole('button', { name: 'Finish test', exact: true }).click();
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records();
    const cleared = saved.find(r => r.type === 'answer' && r.unfinished && r.unfinishedAnswer === '');
    assert.ok(cleared); assert.equal(cleared.answer, 'x'); assert.equal(cleared.correct, false);

    // The expiry callback was installed on the first question. After an
    // advance, it must save the second word rather than that stale question.
    await page.evaluate(() => {
      window.testOwner = 'kg:current-word|scriptura:guest';
      window.catalogWords = [
        {id:'school-kanji',topicId:'things',topicLabel:'Things',native:'学校',meaning:'school',readings:['がっこう']},
        {id:'car-kanji',topicId:'things',topicLabel:'Things',native:'車',meaning:'car',readings:['くるま']}
      ];
      window.catalogListeners.forEach(fn => fn());
    });
    await page.getByRole('heading', { name: 'Choose a test' }).waitFor();
    await page.getByRole('button', { name: 'Start timed test', exact: true }).click();
    const firstTarget = await page.locator('.writing-prompt .writing-native').textContent();
    await page.locator('#writing-answer').fill(firstTarget);
    await page.getByText('1 typed · 0 skipped', { exact: true }).waitFor();
    const secondTarget = await page.locator('.writing-prompt .writing-native').textContent();
    assert.notEqual(firstTarget, secondTarget);
    await page.locator('#writing-answer').fill('x');
    await page.clock.runFor(30100);
    await page.getByRole('heading', { name: 'Your typing results' }).waitFor();
    saved = await records();
    assert.equal(saved.filter(r => r.type === 'answer').length, 2);
    assert.equal(saved.find(r => r.type === 'answer' && r.correct).native, firstTarget);
    assert.equal(saved.find(r => r.type === 'answer' && r.unfinished).native, secondTarget);
    assert.deepEqual(errors, []);
    console.log('Writing UI: hint/reveal, duplicate submission, retype, grapheme tiles, timed IME, owner isolation, save recovery, partial expiry, deadline completion, and accepted-input CPM passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
