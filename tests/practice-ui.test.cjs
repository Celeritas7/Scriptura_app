const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Babel = require('@babel/standalone');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const compile = (file) => Babel.transform(fs.readFileSync(path.join(root, file), 'utf8'), { presets: ['react'], filename: file }).code;
const lessonCode = compile('screens/LessonView.jsx');

test('lesson checkpoints reject stale catalogues and invalid positions, and stay account scoped', () => {
  const values = new Map();
  const localStorage = { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, v), removeItem: (k) => values.delete(k) };
  const context = { window: {}, localStorage };
  vm.runInNewContext(lessonCode, context);
  const resume = context.window.ScripturaLessonResume;
  const unit = { id: 'vowels', chars: [{ char: 'अ' }, { char: 'आ' }] };
  const position = { ci: 1, step: 'trace', got: ['अ'], graded: [0], ink: [{ pts: [{ x: 10, y: 10 }, { x: 15, y: 15 }] }] };
  assert.equal(resume.write('account-a', 'devanagari', unit, position), true);
  assert.equal(resume.read('account-a', 'devanagari', unit).ci, 1);
  assert.equal(resume.read('account-b', 'devanagari', unit), null);
  assert.equal(resume.read('guest', 'devanagari', unit), null);
  assert.equal(resume.read('account-a', 'devanagari', { ...unit, chars: [{ char: 'इ' }, { char: 'ई' }] }), null);
  for (const ci of [-1, 2, 1.5]) {
    resume.write('account-a', 'devanagari', unit, { ...position, ci });
    assert.equal(resume.read('account-a', 'devanagari', unit), null);
  }
  localStorage.setItem(resume.key('account-a', 'devanagari', unit), '{broken');
  assert.equal(resume.read('account-a', 'devanagari', unit), null);
  resume.remove('account-a', 'devanagari', unit);
  assert.equal(values.size, 0);
});

async function harness(t) {
  const executablePath = process.env.SCRIPTURA_BROWSER_EXECUTABLE || undefined;
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('http://practice.test/', (route) => route.fulfill({ body: '<!doctype html><html><head><style>body{margin:0;font:16px sans-serif}*{box-sizing:border-box}button{cursor:pointer}.sheet-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sheet-cell,.sheet-blank{min-height:200px}.sheet-clear{width:32px;height:32px}.sheet-check{height:32px}.touch-only{display:none}:root{--space-3:8px;--space-4:12px;--space-5:16px;--space-6:20px;--space-8:24px;--bg-primary:#fff;--bg-card:#fff;--text-primary:#222;--text-secondary:#555;--canvas-bg:#eee;--accent-practice:green}</style></head><body><div id="root"></div></body></html>', contentType: 'text/html' }));
  await page.goto('http://practice.test/');
  const reactRoot = path.dirname(require.resolve('react/package.json'));
  const reactDomRoot = path.dirname(require.resolve('react-dom/package.json'));
  await page.addScriptTag({ content: fs.readFileSync(path.join(reactRoot, 'umd/react.development.js'), 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(reactDomRoot, 'umd/react-dom.development.js'), 'utf8') });
  await page.addScriptTag({ content: `
    const e = React.createElement;
    window.ScripturaDesignSystem_72b484 = {
      Card: ({children,...props}) => e('section',props,children),
      Button: ({children,icon,accent,variant,size,...props}) => e('button',props,icon,children),
      Toggle: ({checked,onChange,label}) => e('label',null,e('input',{type:'checkbox',checked,onChange:event=>onChange(event.target.checked)}),label)
    };
    window.Icon = () => null;
    window.ScripturaTrace = { score: (strokes) => strokes.some(s=>s.pts.length) ? {score:95,verdict:'good',hint:'Shape matches',coverage:95,precision:95} : null, color: () => 'green' };
    window.ScripturaCloud = { userId: () => null, isConfigured: () => false };
    window.StrokeGlyph = ({char}) => e('div',null,char);
    window.Flashcard = ({roman,flipped,onFlip}) => e('button',{onClick:()=>onFlip(!flipped)},flipped?'Character answer':roman);
    window.EmptyState = ({title,body,action,children}) => e('section',null,e('h2',null,title),e('p',null,body),children,e('button',{onClick:action.onClick},action.label));
    window.fixtureUnit = { id:'vowels',title:'Vowels',accent:'practice',font:'serif',startIndex:0,chars:[{char:'अ',roman:'a'},{char:'आ',roman:'aa'}] };
    window.fixtureLang = { id:'devanagari',name:'Devanagari',font:'serif',units:[fixtureUnit],allChars:fixtureUnit.chars };
    window.reactRoot = ReactDOM.createRoot(document.getElementById('root'));
    window.mountNumber = 0;
  ` });
  await page.addScriptTag({ content: fs.readFileSync(path.join(root, 'lib/store.js'), 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(root, 'lib/srs.js'), 'utf8') });
  for (const file of ['components/DrawCanvas.jsx', 'screens/PracticeSheet.jsx', 'screens/LessonView.jsx']) await page.addScriptTag({ content: compile(file) });
  await page.addScriptTag({ content: `
    window.mountSheet = () => ReactDOM.flushSync(() => reactRoot.render(e(PracticeSheet,{key:++mountNumber,lang:fixtureLang})));
    window.mountLesson = (target) => ReactDOM.flushSync(() => reactRoot.render(e(LessonView,{key:++mountNumber,unit:fixtureUnit,langId:fixtureLang.id,storageScope:'account-a',initialCharacterIndex:target,onExit:()=>reactRoot.render(e('p',null,'Exited lesson')),onComplete:()=>reactRoot.render(e('p',null,'Completed lesson'))})));
  ` });
  return page;
}

async function draw(page, selector) {
  const box = await page.locator(selector).first().boundingBox();
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .65, box.y + box.height * .65, { steps: 4 });
  await page.mouse.up();
}

test('sheet save retains ink, separates attempt correctness from mastery, and rejects duplicate submission after reopening', async (t) => {
  const page = await harness(t);
  await page.evaluate(() => mountSheet());
  const cell = page.locator('.sheet-cell').first();
  // a blank cell shows only the sound to write: no tools, no result chip
  assert.equal(await cell.getByRole('button').count(), 0);
  assert.equal(await cell.innerText(), 'a');
  await draw(page, '.sheet-cell canvas');
  assert.equal(await cell.getByRole('button', { name: 'Check', exact: true }).isEnabled(), true);
  assert.equal(await cell.getByRole('button', { name: 'Clear a handwriting and attempt', exact: true }).count(), 1);
  assert.equal(await cell.getByRole('button', { name: 'a attempt: Not checked', exact: true }).count(), 1);
  assert.equal(await page.locator('.sheet-cell').nth(1).getByRole('button').count(), 0);
  const inkBefore = await page.evaluate(() => localStorage.getItem('scriptura.ink.devanagari'));
  assert.ok(inkBefore);
  await cell.getByRole('button', { name: 'Check', exact: true }).click();
  assert.equal(await cell.getByRole('button', { name: 'a attempt: Correct', exact: true }).count(), 1);
  assert.match(await page.locator('body').innerText(), /Review progress: 0 mastered · 0 learning/);
  await page.getByRole('button', { name: 'Save 1 result', exact: true }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('scriptura.ink.devanagari')), inkBefore);
  assert.match(await page.locator('body').innerText(), /Saved 1 result on this device/);
  assert.match(await page.locator('body').innerText(), /Review progress: 0 mastered · 1 learning/);
  assert.equal(await page.evaluate(() => ScripturaSRS.load('devanagari')[0].c), 1);
  await page.evaluate(() => mountSheet());
  assert.equal(await cell.getByRole('button', { name: 'Check', exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Save results', exact: true }).isDisabled(), true);
  assert.equal(await page.evaluate(() => ScripturaSRS.load('devanagari')[0].c), 1);
  await page.getByText('Practice options', { exact: true }).click();
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm start fresh', exact: true }).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('scriptura.ink.devanagari')), null);
  assert.equal(await page.evaluate(() => ScripturaSRS.load('devanagari')[0].c), 1);
  await page.getByRole('button', { name: 'Focus mode', exact: true }).click();
  const dialog = page.getByRole('dialog');
  assert.equal(await dialog.locator('.sheet-cell').count(), 1);
  const geometry = await dialog.evaluate((element) => {
    const cell = element.querySelector('.sheet-cell').getBoundingClientRect();
    const header = element.querySelector('header').getBoundingClientRect();
    const footer = element.querySelector('footer').getBoundingClientRect();
    return { width:cell.width,height:cell.height,headerTop:header.top,footerBottom:footer.bottom,viewport:innerHeight };
  });
  assert.ok(Math.abs(geometry.width - geometry.height) <= 1);
  assert.ok(geometry.headerTop >= 0 && geometry.footerBottom <= geometry.viewport);
});

test('cell tools appear with the first stroke and go when cleared; per-cell ink encoding matches a full re-encode', async (t) => {
  const page = await harness(t);
  await page.evaluate(() => mountSheet());
  const cells = page.locator('.sheet-cell');
  await draw(page, '.sheet-cell:nth-child(1) canvas');
  await draw(page, '.sheet-cell:nth-child(1) canvas');
  await draw(page, '.sheet-cell:nth-child(2) canvas');
  const stored = await page.evaluate(() => localStorage.getItem('scriptura.ink.devanagari'));
  const parsed = JSON.parse(stored);
  assert.deepEqual(Object.keys(parsed), ['0', '1']);
  assert.equal(parsed[0].length, 2);
  assert.equal(parsed[1].length, 1);
  assert.equal(stored, JSON.stringify(parsed));
  assert.equal(await cells.nth(0).getByRole('button', { name: 'Check', exact: true }).isEnabled(), true);
  await cells.nth(0).getByRole('button', { name: 'Clear a handwriting and attempt', exact: true }).click();
  assert.equal(await cells.nth(0).getByRole('button').count(), 0);
  assert.equal(await cells.nth(1).getByRole('button', { name: 'Check', exact: true }).count(), 1);
  assert.deepEqual(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('scriptura.ink.devanagari')))), ['1']);
  // the ink survives a remount and its tools come back with it
  await page.evaluate(() => mountSheet());
  assert.equal(await cells.nth(0).getByRole('button').count(), 0);
  assert.equal(await cells.nth(1).getByRole('button', { name: 'Check', exact: true }).isEnabled(), true);
});

test('blocked and partial sheet writes keep a retryable attempt, preserve earlier progress, and never sync an uncommitted result', async (t) => {
  for (const blocked of ['all-progress', 'scriptura.stats.', 'scriptura.savedInk.', 'scriptura.sheetSave.v1.']) {
    await t.test(blocked, async (t) => {
      const page = await harness(t);
      await page.evaluate(() => {
        ScripturaSRS.grade('devanagari', 1, true);
        ProgressStore.recordRated('devanagari', { 1: 'mastered' });
        window.cloudWrites = 0;
        ScripturaCloud.userId = () => 'learner';
        ScripturaCloud.isConfigured = () => true;
        ScripturaCloud.saveStats = async () => { cloudWrites++; return { ok: true }; };
        ScripturaCloud.pushSrs = async () => { cloudWrites++; return { ok: true }; };
        mountSheet();
      });
      const cell = page.locator('.sheet-cell').first();
      await draw(page, '.sheet-cell canvas');
      await cell.getByRole('button', { name: 'Check', exact: true }).click();
      const before = await page.evaluate(() => ({
        srs: localStorage.getItem('scriptura.srs.devanagari'),
        stats: localStorage.getItem('scriptura.stats.devanagari'),
        ink: localStorage.getItem('scriptura.ink.devanagari'),
        marks: localStorage.getItem('scriptura.sheet.devanagari'),
      }));
      await page.evaluate((blocked) => {
        window.originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          const fail = blocked === 'all-progress' ? /^scriptura\.(srs|stats|savedInk)\./.test(key) : key.startsWith(blocked);
          if (fail) throw new DOMException('Storage full', 'QuotaExceededError');
          return originalSetItem.call(this, key, value);
        };
      }, blocked);
      await page.getByRole('button', { name: 'Save 1 result', exact: true }).click();
      assert.match(await page.locator('body').innerText(), /Could not save your results/);
      assert.doesNotMatch(await page.locator('body').innerText(), /Saved 1 result/);
      assert.equal(await page.getByRole('button', { name: 'Retry save', exact: true }).isEnabled(), true);
      assert.deepEqual(await page.evaluate(() => ({
        srs: localStorage.getItem('scriptura.srs.devanagari'),
        stats: localStorage.getItem('scriptura.stats.devanagari'),
        ink: localStorage.getItem('scriptura.ink.devanagari'),
        marks: localStorage.getItem('scriptura.sheet.devanagari'),
      })), before);
      assert.equal(await page.evaluate(() => cloudWrites), 0);
      await page.evaluate(() => { Storage.prototype.setItem = originalSetItem; });
      await page.getByRole('button', { name: 'Retry save', exact: true }).evaluate((button) => { button.click(); button.click(); });
      await page.waitForFunction(() => document.body.textContent.includes('Saved 1 result to your account'));
      assert.deepEqual(await page.evaluate(() => ({ srs: ScripturaSRS.load('devanagari')[0].c, stats: ProgressStore.load('devanagari')[0].c, previous: ScripturaSRS.load('devanagari')[1].c })), { srs: 1, stats: 1, previous: 1 });
      assert.equal(await page.evaluate(() => localStorage.getItem('scriptura.sheet.devanagari')), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('scriptura.sheetSave.v1.devanagari')), null);
      assert.equal(await page.evaluate(() => cloudWrites), 2);
      await page.evaluate(() => mountSheet());
      assert.equal(await cell.getByRole('button', { name: 'Check', exact: true }).isDisabled(), true);
      assert.equal(await page.evaluate(() => ScripturaSRS.load('devanagari')[0].c), 1);
    });
  }
});

test('an interrupted sheet commit reopens with its journal and retries the same grade once', async (t) => {
  const page = await harness(t);
  await page.evaluate(() => mountSheet());
  const cell = page.locator('.sheet-cell').first();
  await draw(page, '.sheet-cell canvas');
  await cell.getByRole('button', { name: 'Check', exact: true }).click();
  // Simulate the process closing after the SRS write but before later stores.
  await page.evaluate(() => {
    const pass = JSON.parse(localStorage.getItem('scriptura.sheet.devanagari'));
    const points = JSON.parse(localStorage.getItem('scriptura.ink.devanagari'))[0];
    const journal = ScripturaSheetSession.prepare('devanagari', pass, { 0: 95 }, { 0: ScripturaSheetSession.fingerprint(points.map((pts) => ({ pts }))) });
    localStorage.setItem(ScripturaSheetSession.journalKey('devanagari'), JSON.stringify(journal));
    localStorage.setItem(journal.entries[0].key, journal.entries[0].after);
    mountSheet();
  });
  assert.equal(await page.getByRole('button', { name: 'Retry save', exact: true }).isEnabled(), true);
  assert.match(await page.locator('body').innerText(), /Could not save your results/);
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => ({ srs: ScripturaSRS.load('devanagari')[0].c, stats: ProgressStore.load('devanagari')[0].c })), { srs: 1, stats: 1 });
  assert.equal(await page.evaluate(() => localStorage.getItem('scriptura.sheetSave.v1.devanagari')), null);
});

test('lesson restores a trace and its character, disables blank checks, and grades each recalled character once', async (t) => {
  const page = await harness(t);
  await page.evaluate(() => mountLesson());
  await page.getByRole('button', { name: 'Start tracing', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Check my trace', exact: true }).isDisabled(), true);
  await draw(page, 'canvas');
  await page.getByRole('button', { name: 'Undo stroke', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Check my trace', exact: true }).isDisabled(), true);
  await draw(page, 'canvas');
  await page.getByRole('button', { name: 'Exit lesson', exact: true }).click();
  await page.evaluate(() => mountLesson());
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((button) => button.textContent === 'Check my trace' && !button.disabled));
  assert.equal(await page.getByRole('button', { name: 'Check my trace', exact: true }).isEnabled(), true);
  const box = await page.locator('canvas').boundingBox();
  assert.ok(Math.abs(box.width - box.height) <= 1);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'Flip to check', exact: true }).click();
  await page.getByRole('button', { name: 'I remembered it · +5', exact: true }).evaluate((button) => { button.click(); button.click(); });
  assert.equal(await page.evaluate(() => ScripturaSRS.load('devanagari')[0].c), 1);
  await page.getByRole('button', { name: 'Exit lesson', exact: true }).click();
  await page.evaluate(() => mountLesson());
  assert.match(await page.locator('body').innerText(), /2\/2/);
  const checkpoint = await page.evaluate(() => ScripturaLessonResume.read('account-a', 'devanagari', fixtureUnit));
  assert.equal(checkpoint.ci, 1);
  assert.deepEqual(checkpoint.graded, [0]);
  await page.evaluate(() => mountLesson(0));
  assert.match(await page.locator('body').innerText(), /1\/1/);
  assert.equal(await page.evaluate(() => ScripturaLessonResume.read('account-a', 'devanagari', fixtureUnit).ci), 1);
});
