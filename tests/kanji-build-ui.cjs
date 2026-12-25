// Build the kanji, phone-first (360 px), with the real generated kanji data.
// Every network request is refused.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const Babel = require('@babel/standalone');

const root = path.resolve(__dirname, '..');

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
    await page.route('**/*', route => route.request().url() === 'http://kanji.test/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:12px;box-sizing:border-box}</style></head><body><div id="root"></div></body></html>' }) : route.abort());
    await page.goto('http://kanji.test/');
    for (const file of ['node_modules/react/umd/react.development.js', 'node_modules/react-dom/umd/react-dom.development.js',
      'lib/writing.js', 'data/kanji-parts.js', 'data/kanji-study.js', 'lib/kanji-build.js']) await page.addScriptTag({ path: path.join(root, file) });
    await page.addScriptTag({ content: `window.ScripturaDesignSystem_72b484 = {Button: ({children,variant,accent,size,icon,...props}) => React.createElement('button',{type:'button',...props},children)};` });
    await page.addScriptTag({ content: Babel.transform(fs.readFileSync(path.join(root, 'screens/KanjiBuilder.jsx'), 'utf8'), { presets: ['react'], filename: 'KanjiBuilder.jsx' }).code });
    const mount = () => page.evaluate(() => {
      window.__root?.unmount();
      window.__root = ReactDOM.createRoot(document.getElementById('root'));
      window.__root.render(React.createElement(window.KanjiBuilder, { user: null, onExit() {} }));
    });
    const noOverflow = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow: ' + where);
    const pool = page.locator('.kanji-pool .kanji-tile');

    await mount();
    await page.getByRole('heading', { name: 'How to practise' }).waitFor();
    assert.equal(await page.locator('.kanji-card').count(), 10);
    assert.equal(await page.getByRole('button', { name: /Missed last time \(0\)/ }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Learn it first' }).getAttribute('aria-pressed'), 'true');
    await page.getByRole('link', { name: 'KanjiVG' }).waitFor();
    await noOverflow('setup');

    // 林: learn first, then a wrong tile before the right ones.
    await page.getByRole('button', { name: 'Start building' }).click();
    await page.getByRole('region', { name: 'Learn this kanji' }).waitFor();
    assert.match(await page.locator('.kanji-learn').innerText(), /grove[\s\S]*木[\s\S]*tree[\s\S]*Two trees/);
    await noOverflow('learn');
    await page.getByRole('button', { name: 'Build it' }).click();
    assert.equal(await pool.count(), 4, 'two 木 tiles plus two extra bushu');
    const wrong = page.locator('.kanji-pool .kanji-tile:not([aria-label^="Add 木"])').first();
    await wrong.click();
    await page.getByText('1 wrong tile so far.', { exact: false }).waitFor();
    assert.equal(await page.locator('.kanji-tile[data-state=wrong]').count(), 1);
    assert.equal(await page.locator('.kanji-tile[data-used=true]').count(), 0, 'a wrong tile is not placed');
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    assert.equal(await page.locator('.kanji-canvas svg g').count(), 1);
    await page.getByRole('button', { name: 'Undo' }).click();
    assert.equal(await page.locator('.kanji-canvas svg g').count(), 0);
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    await page.getByRole('heading', { name: 'Built after wrong tiles' }).waitFor();
    assert.equal(await page.locator('.kanji-canvas svg g').count(), 2);
    await noOverflow('result');

    // 森: 木 must come before 林.
    await page.getByRole('button', { name: 'Next kanji' }).click();
    await page.getByRole('button', { name: 'Build it' }).click();
    await page.getByRole('button', { name: /^Add 林/ }).click();
    await page.getByText('1 wrong tile so far.', { exact: false }).waitFor();
    await mount(); // restarting mid-question records nothing
    await page.getByRole('button', { name: 'Start building' }).click();
    await page.getByRole('button', { name: 'Build it' }).click();
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    await page.getByRole('button', { name: 'Next kanji' }).click();
    await page.getByRole('button', { name: 'Build it' }).click();
    await page.getByRole('button', { name: /^Add 木/ }).first().click();
    await page.getByRole('button', { name: /^Add 林/ }).click();
    await page.getByRole('heading', { name: 'Correct' }).waitFor();

    // 休 skipped, 明 by hints, the rest skipped; stroke-group kanji 母 by hints.
    const order = ['休', '明', '好', '花', '間', '語', '生', '母'];
    for (const kanji of order) {
      await page.getByRole('button', { name: 'Next kanji' }).click();
      await page.getByRole('button', { name: 'Build it' }).click();
      if (kanji === '明' || kanji === '母') {
        const pieces = await page.evaluate(k => window.ScripturaKanjiParts.kanji[k].pieces.length, kanji);
        if (kanji === '母') assert.equal(await page.locator('.kanji-pool .kanji-mini').count(), pieces, 'stroke-group tiles are drawn');
        for (let n = 0; n < pieces; n++) await page.getByRole('button', { name: 'Hint' }).click();
        await page.getByRole('heading', { name: 'Built with a hint' }).waitFor();
      } else {
        await page.getByRole('button', { name: 'Skip and show the kanji' }).click();
        await page.getByRole('heading', { name: 'Skipped — here it is' }).waitFor();
      }
      if (kanji === '母') break;
    }
    await page.getByRole('button', { name: 'See results' }).click();
    await page.getByRole('heading', { name: 'Session complete' }).waitFor();
    assert.match(await page.locator('.kanji-stats').innerText(), /2\/10[\s\S]*built unaided[\s\S]*2[\s\S]*with help[\s\S]*6[\s\S]*skipped/);
    assert.equal(await page.locator('.kanji-grid .kanji-card').count(), 8);
    await noOverflow('summary');

    const stored = await page.evaluate(() => window.ScripturaKanjiBuild.history('guest').records);
    assert.equal(stored.length, 11, '10 answers plus the first 林 with a wrong tile');
    assert.ok(stored.every(r => r.language === 'kanji-bushu'));

    await page.getByRole('button', { name: 'Practise missed kanji' }).click();
    await page.getByRole('button', { name: 'Build it' }).click();
    assert.equal(await page.locator('.kanji-count').innerText(), '1 / 8');
    await page.getByRole('button', { name: 'Back to setup' }).click();
    await page.getByRole('button', { name: /Missed last time \(8\)/ }).click();
    assert.equal(await page.locator('.kanji-card-mark[data-state=right]').count(), 2, '林 (latest try) and 森');
    assert.equal(await page.getByRole('button', { name: 'Build from memory' }).click().then(() => page.evaluate(() => JSON.parse(localStorage.getItem('scriptura.kanjiSettings.v1')).learn)), false);
    await page.getByRole('button', { name: 'Start building' }).click();
    await page.getByRole('region', { name: 'Kanji prompt' }).waitFor();
    assert.equal(await page.getByRole('region', { name: 'Learn this kanji' }).count(), 0, 'from memory skips the learn step');

    assert.deepEqual(errors, []);
    console.log('Kanji builder UI passed: learn, build in writing order, wrong tiles, undo, hints, skip, stroke groups, results, missed and settings.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
