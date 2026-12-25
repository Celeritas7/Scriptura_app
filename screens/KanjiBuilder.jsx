// Build the kanji: learn a kanji from its bushu, then assemble it from tiles
// in writing order. Parts and strokes are generated from KanjiVG
// (data/kanji-parts.js, CC BY-SA 3.0); meanings and hooks are Scriptura's
// own (data/kanji-study.js). Results stay on this device per learner.
const KANJI_STYLES = `
  .kanji-view { width:100%; max-width:760px; margin:0 auto; display:grid; gap:16px; }
  .kanji-view h1,.kanji-view h2,.kanji-view p { margin:0; }
  .kanji-view h1 { font-size:clamp(1.7rem,4vw,2.3rem); line-height:1.2; }
  .kanji-view h2 { font-size:1.2rem; line-height:1.4; }
  .kanji-view button { min-height:44px; }
  .kanji-view button:focus-visible { outline:3px solid var(--accent-cjk); outline-offset:3px; }
  .kanji-eyebrow { color:var(--accent-cjk); text-transform:uppercase; font-size:.78rem; font-weight:600; letter-spacing:.08em; margin-bottom:6px!important; }
  .kanji-note { color:var(--text-secondary); font-size:.9rem; line-height:1.55; }
  .kanji-panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-2xl); padding:clamp(14px,3.5vw,24px); display:grid; gap:16px; min-width:0; }
  .kanji-heading { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
  .kanji-jp { font-family:var(--font-japanese); }
  .kanji-choice { display:grid; gap:8px; }
  .kanji-choice-label { color:var(--text-secondary); font-size:.78rem; font-weight:600; letter-spacing:.06em; text-transform:uppercase; }
  .kanji-chips { display:flex; flex-wrap:wrap; gap:8px; }
  .kanji-chip { min-height:44px; padding:8px 14px; border-radius:var(--radius-pill); border:1px solid var(--border-color); background:var(--bg-secondary); color:var(--text-primary); font:inherit; font-size:.95rem; cursor:pointer; }
  .kanji-chip[aria-pressed=true] { border-color:var(--accent-cjk); background:color-mix(in srgb, var(--accent-cjk) 16%, var(--bg-secondary)); box-shadow:inset 0 0 0 1px var(--accent-cjk); font-weight:600; }
  .kanji-chip:disabled { opacity:.45; cursor:not-allowed; }
  .kanji-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(96px,1fr)); gap:8px; }
  .kanji-card { position:relative; display:grid; justify-items:center; gap:2px; padding:10px 6px; background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:14px; }
  .kanji-card b { font-family:var(--font-japanese); font-size:2rem; line-height:1.3; font-weight:500; }
  .kanji-card small { color:var(--text-secondary); font-size:.78rem; text-align:center; line-height:1.3; }
  .kanji-card-mark { position:absolute; top:6px; right:8px; font-size:.8rem; font-weight:700; }
  .kanji-card-mark[data-state=right] { color:var(--success); } .kanji-card-mark[data-state=wrong] { color:var(--error); }
  .kanji-startbar { position:sticky; bottom:0; z-index:4; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:12px 16px calc(12px + env(safe-area-inset-bottom)); background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-2xl); box-shadow:var(--shadow-card); }
  .kanji-runbar { display:flex; align-items:center; gap:12px; }
  .kanji-progress { flex:1; height:8px; background:var(--bg-elevated); border-radius:99px; overflow:hidden; }
  .kanji-progress > div { height:100%; background:linear-gradient(135deg,var(--accent-cjk),var(--accent-cjk-deep)); }
  .kanji-count { color:var(--text-secondary); font-size:.9rem; white-space:nowrap; font-variant-numeric:tabular-nums; }
  .kanji-learn { display:grid; grid-template-columns:auto 1fr; gap:18px 22px; align-items:center; }
  .kanji-learn-body { display:grid; gap:10px; min-width:0; }
  .kanji-big { font-size:clamp(3rem,14vw,4.5rem); line-height:1.1; }
  .kanji-meaning { font-size:1.3rem; font-weight:600; }
  .kanji-reading { color:var(--text-secondary); font-size:.95rem; }
  .kanji-equation { display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:1rem; }
  .kanji-equation .kanji-part { display:inline-flex; align-items:baseline; gap:6px; padding:4px 10px; border-radius:10px; background:var(--bg-secondary); border:1px solid var(--border-color); }
  .kanji-equation .kanji-part b { font-family:var(--font-japanese); font-size:1.4rem; font-weight:500; }
  .kanji-hook { color:var(--text-primary); line-height:1.5; }
  .kanji-canvas { width:min(64vw,220px); aspect-ratio:1; border-radius:18px; background:var(--bg-secondary); border:2px dashed var(--border-color); justify-self:center; }
  .kanji-canvas[data-done=true] { border-style:solid; }
  .kanji-canvas svg, .kanji-mini svg { display:block; width:100%; height:100%; }
  .kanji-prompt { text-align:center; display:grid; gap:6px; }
  .kanji-pool { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; }
  .kanji-tile { position:relative; display:grid; justify-items:center; align-content:center; gap:2px; min-width:64px; min-height:64px!important; padding:6px 10px; border:1px solid var(--border-color); border-bottom-width:3px; border-radius:14px; background:var(--bg-card); color:var(--text-primary); cursor:pointer; font:inherit; touch-action:manipulation; }
  .kanji-tile b { font-family:var(--font-japanese); font-size:1.9rem; line-height:1.2; font-weight:500; }
  .kanji-tile small { color:var(--text-secondary); font-size:.72rem; max-width:88px; line-height:1.2; text-align:center; }
  .kanji-tile[data-used=true] { visibility:hidden; }
  .kanji-tile[data-state=wrong] { border-color:var(--error); background:color-mix(in srgb, var(--error) 16%, var(--bg-card)); animation:kanji-shake .32s ease; }
  .kanji-mini { width:52px; height:52px; border-radius:8px; background:var(--bg-secondary); }
  .kanji-mark { position:absolute; top:-8px; right:-8px; width:20px; height:20px; border-radius:50%; display:grid; place-items:center; font-size:.72rem; font-weight:700; color:var(--bg-card); background:var(--error); }
  @keyframes kanji-shake { 25% { transform:translateX(-4px); } 75% { transform:translateX(4px); } }
  @media (prefers-reduced-motion: reduce) { .kanji-tile[data-state=wrong] { animation:none; } }
  .kanji-feedback { display:grid; grid-template-columns:auto 1fr; gap:12px 14px; align-items:start; border:2px solid var(--error); background:color-mix(in srgb, var(--error) 8%, var(--bg-card)); }
  .kanji-feedback[data-result=right] { border-color:var(--success); background:color-mix(in srgb, var(--success) 8%, var(--bg-card)); }
  .kanji-feedback[data-result=assisted] { border-color:var(--accent-review); background:color-mix(in srgb, var(--accent-review) 8%, var(--bg-card)); }
  .kanji-feedback-icon { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; font-size:1.4rem; font-weight:700; color:var(--bg-card); background:var(--error); }
  .kanji-feedback[data-result=right] .kanji-feedback-icon { background:var(--success); }
  .kanji-feedback[data-result=assisted] .kanji-feedback-icon { background:var(--accent-review); }
  .kanji-feedback > div { display:grid; gap:8px; min-width:0; }
  .kanji-actionbar { position:sticky; bottom:0; z-index:4; display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; padding:10px 0 calc(10px + env(safe-area-inset-bottom)); background:linear-gradient(to bottom, transparent, var(--bg-primary) 26%); }
  .kanji-actionbar[data-layout=single] { grid-template-columns:1fr; }
  .kanji-actionbar > button { width:100%; min-height:52px!important; padding-left:8px!important; padding-right:8px!important; }
  .kanji-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
  .kanji-stat { text-align:center; background:var(--bg-secondary); border-radius:12px; padding:16px 8px; }
  .kanji-stat strong { display:block; font-size:1.8rem; color:var(--accent-cjk); font-variant-numeric:tabular-nums; }
  .kanji-stat span { font-size:.84rem; color:var(--text-secondary); }
  .kanji-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  @media (max-width:560px) { .kanji-learn { grid-template-columns:1fr; justify-items:center; text-align:center; } .kanji-equation { justify-content:center; } }
`;
const KANJI_SETTINGS_KEY = 'scriptura.kanjiSettings.v1';
const PIECE_COLOURS = ['var(--accent-quiz)', 'var(--accent-cjk)', 'var(--accent-practice)', 'var(--accent-review)', 'var(--accent-sheet)', 'var(--accent-indic)'];

function readKanjiSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(KANJI_SETTINGS_KEY) || '{}') || {};
    return { learn: s.learn !== false, extras: [0, 2, 4].includes(s.extras) ? s.extras : 2 };
  } catch (_) { return { learn: true, extras: 2 }; }
}

// Draws pieces in their KanjiVG positions. `colour` picks one colour per piece.
function KanjiStrokes({ pieces, colour, width = 4, label }) {
  return <svg viewBox="0 0 109 109" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {pieces.map((piece, i) => <g key={piece.id + ':' + i} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={width}
      stroke={colour ? colour(piece, i) : 'var(--text-primary)'}>{piece.paths.map((d, j) => <path key={j} d={d} />)}</g>)}
  </svg>;
}

function KanjiBuilder({ user, onExit }) {
  const owner = user?.id || 'guest';
  return <KanjiBuilderScreen key={owner} owner={owner} onExit={onExit} />;
}

function KanjiBuilderScreen({ owner, onExit }) {
  const K = window.ScripturaKanjiBuild, PARTS = window.ScripturaKanjiParts, STUDY = window.ScripturaKanjiStudy;
  const { Button } = window.ScripturaDesignSystem_72b484;
  const all = PARTS?.kanji || {};
  const order = (STUDY?.order || []).filter(k => all[k]).concat(Object.keys(all).filter(k => !(STUDY?.order || []).includes(k)));
  const info = k => STUDY?.kanji?.[k] || { meaning: '', on: '', kun: '', hook: '' };
  const partName = label => STUDY?.parts?.[label] || '';
  const [settings, setSettingsState] = React.useState(readKanjiSettings);
  const setSetting = (key, value) => setSettingsState(prev => {
    const next = { ...prev, [key]: value };
    try { localStorage.setItem(KANJI_SETTINGS_KEY, JSON.stringify(next)); } catch (_) {}
    return next;
  });
  const [which, setWhich] = React.useState('all');
  const [phase, setPhase] = React.useState('setup');
  const [run, setRun] = React.useState(null);
  const [index, setIndex] = React.useState(0);
  const [step, setStep] = React.useState('build');
  const [placed, setPlaced] = React.useState([]);
  const [hints, setHints] = React.useState(0);
  const [mistakes, setMistakes] = React.useState(0);
  const [wrongTap, setWrongTap] = React.useState(null);
  const [answer, setAnswer] = React.useState(null);
  const [results, setResults] = React.useState([]);
  const [records, setRecords] = React.useState(() => K.history(owner).records);
  const [saveError, setSaveError] = React.useState('');
  const refresh = () => setRecords(K.history(owner).records);
  const missedNow = K.missed(records).filter(k => all[k]);
  const lastResult = React.useMemo(() => { const m = new Map(); for (const r of records) if (r.kind === 'kanji') m.set(r.kanji, r.correct); return m; }, [records]);
  const kanji = run?.list[index];
  const entry = kanji ? all[kanji] : null;
  const deck = React.useMemo(() => entry ? K.makeDeck(entry, all, run.extras) : { target: [], tiles: [] }, [run, index]);
  const byId = React.useMemo(() => Object.fromEntries(deck.tiles.map(t => [t.id, t])), [deck]);
  React.useEffect(() => { if (!wrongTap) return; const id = setTimeout(() => setWrongTap(null), 900); return () => clearTimeout(id); }, [wrongTap]);

  if (!order.length) return <div className="kanji-view"><style>{KANJI_STYLES}</style><p role="status">Kanji data is not available. Reload the page.</p><Button variant="secondary" onClick={onExit}>Back to practice</Button></div>;

  const resetQuestion = learnFirst => { setPlaced([]); setHints(0); setMistakes(0); setWrongTap(null); setAnswer(null); setStep(learnFirst ? 'learn' : 'build'); };
  const start = list => {
    const chosen = list.filter(k => all[k]);
    if (!chosen.length) return;
    setRun({ list: chosen, learn: settings.learn, extras: settings.extras, sessionId: window.ScripturaWriting.uuid() });
    setIndex(0); setResults([]); setSaveError(''); resetQuestion(settings.learn); setPhase('run');
  };
  const finish = (ids, skipped = false) => {
    const outcome = K.record(owner, entry, { hints, mistakes, skipped }, run.sessionId);
    if (!outcome.save.ok) setSaveError(outcome.save.message);
    refresh(); setAnswer(outcome.row); setResults(rows => [...rows, outcome.row]); if (ids) setPlaced(ids);
  };
  const place = id => {
    if (answer || placed.includes(id)) return;
    if (!K.fits(deck, placed, id)) { setMistakes(n => n + 1); setWrongTap(id); return; }
    const next = [...placed, id];
    setPlaced(next); setWrongTap(null);
    if (next.length === deck.target.length) finish(next);
  };
  const useHint = () => {
    if (answer) return;
    const next = K.hint(deck, placed);
    setHints(n => n + 1); setPlaced(next);
    if (next.length === deck.target.length) {
      const outcome = K.record(owner, entry, { hints: hints + 1, mistakes, skipped: false }, run.sessionId);
      if (!outcome.save.ok) setSaveError(outcome.save.message);
      refresh(); setAnswer(outcome.row); setResults(rows => [...rows, outcome.row]);
    }
  };
  const skip = () => { if (!answer) finish(null, true); };
  const next = () => {
    if (index + 1 >= run.list.length) { setPhase('done'); return; }
    setIndex(i => i + 1); resetQuestion(run.learn);
  };

  const Header = <header className="kanji-heading"><div><p className="kanji-eyebrow">Japanese · Kanji from parts</p><h1>Build the kanji</h1>
    <p className="kanji-note" style={{ marginTop: 6 }}>Learn each kanji from its bushu, then put it together in writing order.</p></div>
    <Button variant="secondary" onClick={onExit}>Back to practice</Button></header>;
  const SaveNotice = saveError ? <p className="kanji-note" role="alert">Not saved on this device: {saveError}</p> : null;
  const equation = (k, showNames = true) => {
    const e = all[k];
    if (e.kind !== 'parts') return <p className="kanji-note">Built from {e.pieces.length} stroke groups, in writing order ({e.strokeCount} strokes).</p>;
    return <div className="kanji-equation" aria-label={e.pieces.map(p => p.label + (partName(p.label) ? ' ' + partName(p.label) : '')).join(' plus ') + ' makes ' + k}>
      {e.pieces.map((p, i) => <React.Fragment key={p.id}>{i > 0 && <span aria-hidden="true">+</span>}
        <span className="kanji-part" style={{ borderColor: PIECE_COLOURS[i % PIECE_COLOURS.length] }}><b lang="ja">{p.label}</b>{showNames && partName(p.label) && <span className="kanji-note">{partName(p.label)}</span>}</span></React.Fragment>)}
      <span aria-hidden="true">→</span><span className="kanji-part"><b lang="ja">{k}</b></span></div>;
  };
  const reading = k => { const i = info(k); return [i.on, i.kun].filter(Boolean).join(' · '); };

  if (phase === 'setup') {
    const list = which === 'missed' ? missedNow : order;
    return <div className="kanji-view"><style>{KANJI_STYLES}</style>{Header}{SaveNotice}
      <section className="kanji-panel" aria-labelledby="kanji-how"><h2 id="kanji-how">How to practise</h2>
        <div className="kanji-choice" role="group" aria-label="Before building"><span className="kanji-choice-label" aria-hidden="true">Before building</span>
          <div className="kanji-chips"><button type="button" className="kanji-chip" aria-pressed={settings.learn} onClick={() => setSetting('learn', true)}>Learn it first</button>
            <button type="button" className="kanji-chip" aria-pressed={!settings.learn} onClick={() => setSetting('learn', false)}>Build from memory</button></div></div>
        <div className="kanji-choice" role="group" aria-label="Extra bushu tiles"><span className="kanji-choice-label" aria-hidden="true">Extra bushu tiles</span>
          <div className="kanji-chips">{[0, 2, 4].map(n => <button type="button" key={n} className="kanji-chip" aria-pressed={settings.extras === n} onClick={() => setSetting('extras', n)}>{n === 0 ? 'None' : n}</button>)}</div></div>
        <p className="kanji-note">Only the next piece in writing order can be placed. A wrong tile is shown and not placed; wrong tiles and hints keep the kanji in your practice list.</p>
      </section>
      <section className="kanji-panel" aria-labelledby="kanji-which"><h2 id="kanji-which">Which kanji</h2>
        <div className="kanji-chips" role="group" aria-label="Which kanji"><button type="button" className="kanji-chip" aria-pressed={which === 'all'} onClick={() => setWhich('all')}>All {order.length}</button>
          <button type="button" className="kanji-chip" aria-pressed={which === 'missed'} disabled={!missedNow.length} onClick={() => setWhich('missed')}>Missed last time ({missedNow.length})</button></div>
        <div className="kanji-grid">{order.map(k => { const last = lastResult.get(k);
          return <div key={k} className="kanji-card"><b lang="ja">{k}</b><small>{info(k).meaning}</small>
            {last !== undefined && <span className="kanji-card-mark" data-state={last ? 'right' : 'wrong'} aria-label={last ? 'Last built correctly' : 'Missed last time'}>{last ? '✓' : '✗'}</span>}</div>; })}</div>
      </section>
      <div className="kanji-startbar"><p className="kanji-note">{list.length} kanji · {settings.learn ? 'learn, then build' : 'from memory'}</p>
        <Button accent="cjk" onClick={() => start(list)} disabled={!list.length}>Start building</Button></div>
      <p className="kanji-note">Results stay on this device. Stroke data: <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-cjk)' }}>KanjiVG</a> © Ulrich Apel, CC BY-SA 3.0.</p>
    </div>;
  }

  if (phase === 'done') {
    const right = results.filter(r => r.correct).length, missedHere = results.filter(r => !r.correct).map(r => r.kanji);
    return <div className="kanji-view"><style>{KANJI_STYLES}</style>
      <header><p className="kanji-eyebrow">Build the kanji</p><h1>Session complete</h1></header>{SaveNotice}
      <section className="kanji-panel"><div className="kanji-stats">
        <div className="kanji-stat"><strong>{right}/{results.length}</strong><span>built unaided</span></div>
        <div className="kanji-stat"><strong>{results.filter(r => r.assisted).length}</strong><span>with help</span></div>
        <div className="kanji-stat"><strong>{results.filter(r => r.skipped).length}</strong><span>skipped</span></div></div>
        {missedHere.length > 0 && <><h2>Practise these again</h2><div className="kanji-grid">{missedHere.map(k => <div key={k} className="kanji-card"><b lang="ja">{k}</b><small>{info(k).meaning}</small></div>)}</div></>}
        <div className="kanji-heading" style={{ justifyContent: 'flex-start' }}>
          {missedHere.length > 0 && <Button accent="cjk" onClick={() => start(missedHere)}>Practise missed kanji</Button>}
          <Button variant="secondary" onClick={() => start(run.list)}>Same set again</Button>
          <Button variant="secondary" onClick={() => setPhase('setup')}>Back to setup</Button></div>
      </section></div>;
  }

  const i = info(kanji);
  const placedPieces = placed.map(id => byId[id]).filter(Boolean);
  const shown = answer ? deck.target : placedPieces;
  const result = answer ? (answer.correct ? 'right' : answer.assisted ? 'assisted' : 'wrong') : null;
  const colourFor = (_, n) => answer ? 'var(--text-primary)' : n === placedPieces.length - 1 ? 'var(--accent-cjk)' : 'var(--text-primary)';
  return <div className="kanji-view"><style>{KANJI_STYLES}</style>
    <header className="kanji-runbar"><Button variant="secondary" size="sm" onClick={() => setPhase('setup')}>Back to setup</Button>
      <div className="kanji-progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={run.list.length} aria-valuenow={index}><div style={{ width: index / run.list.length * 100 + '%' }} /></div>
      <span className="kanji-count">{index + 1} / {run.list.length}</span></header>{SaveNotice}
    {step === 'learn' ? <>
      <section className="kanji-panel" aria-label="Learn this kanji"><div className="kanji-learn">
        <div className="kanji-canvas" data-done="true"><KanjiStrokes pieces={entry.pieces} colour={(_, n) => PIECE_COLOURS[n % PIECE_COLOURS.length]} label={kanji + ', parts in colour'} /></div>
        <div className="kanji-learn-body"><div><span className="kanji-big kanji-jp" lang="ja">{kanji}</span></div>
          <div className="kanji-meaning">{i.meaning}</div><div className="kanji-reading kanji-jp" lang="ja">{reading(kanji)}</div>
          {equation(kanji)}<p className="kanji-hook">{i.hook}</p></div></div></section>
      <div className="kanji-actionbar" data-layout="single"><Button accent="cjk" onClick={() => setStep('build')}>Build it</Button></div>
    </> : <>
      <section className="kanji-panel kanji-prompt" aria-label="Kanji prompt"><p className="kanji-note">Build the kanji for</p>
        <div className="kanji-meaning">{i.meaning}</div><div className="kanji-reading kanji-jp" lang="ja">{reading(kanji)}</div></section>
      <section className="kanji-panel" aria-label="Your kanji">
        <div className="kanji-canvas" data-done={!!answer}><KanjiStrokes pieces={shown} colour={colourFor} label={answer ? kanji : placedPieces.length ? placedPieces.length + ' of ' + deck.target.length + ' pieces placed' : 'Empty'} /></div>
        <p className="kanji-note" style={{ textAlign: 'center' }}>{answer ? '' : placedPieces.length + ' of ' + deck.target.length + ' pieces · next piece in writing order'}</p>
        {!answer && <div className="kanji-pool" role="group" aria-label="Available tiles">{deck.tiles.map(tile => { const used = placed.includes(tile.id), wrong = wrongTap === tile.id;
          const name = tile.label ? tile.label + (partName(tile.label) ? ', ' + partName(tile.label) : '') : 'stroke group, ' + tile.paths.length + (tile.paths.length > 1 ? ' strokes' : ' stroke');
          return <button key={tile.id} type="button" className="kanji-tile" data-used={used} data-state={wrong ? 'wrong' : undefined} disabled={used} aria-hidden={used || undefined}
            aria-label={'Add ' + name} onClick={() => place(tile.id)}>
            {tile.label ? <><b lang="ja">{tile.label}</b>{partName(tile.label) && <small>{partName(tile.label).split(' (')[0]}</small>}</>
              : <span className="kanji-mini"><KanjiStrokes pieces={[tile]} width={6} /></span>}
            {wrong && <span className="kanji-mark" aria-hidden="true">✗</span>}</button>; })}</div>}
        <p className="kanji-sr" role="status">{wrongTap ? 'Not that piece yet. Try another.' : ''}</p>
        {!answer && (hints > 0 || mistakes > 0) && <p className="kanji-note" role="status">{[hints ? hints + ' hint' + (hints > 1 ? 's' : '') : '', mistakes ? mistakes + ' wrong tile' + (mistakes > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')} so far. This kanji will stay in your practice list.</p>}
      </section>
      {answer && <section className="kanji-panel kanji-feedback" data-result={result} aria-label="Result">
        <span className="kanji-feedback-icon" aria-hidden="true">{result === 'wrong' ? '✗' : '✓'}</span>
        <div><h2 aria-live="polite">{answer.correct ? 'Correct' : answer.skipped ? 'Skipped — here it is' : answer.hints ? 'Built with a hint' : 'Built after wrong tiles'}</h2>
          <div><span className="kanji-big kanji-jp" lang="ja" style={{ fontSize: '2.6rem' }}>{kanji}</span> <span className="kanji-meaning">{i.meaning}</span></div>
          <div className="kanji-reading kanji-jp" lang="ja">{reading(kanji)}</div>{equation(kanji)}<p className="kanji-hook">{i.hook}</p></div>
      </section>}
      {answer ? <div className="kanji-actionbar" data-layout="single"><Button accent="cjk" onClick={next}>{index + 1 >= run.list.length ? 'See results' : 'Next kanji'}</Button></div>
        : <div className="kanji-actionbar"><Button variant="ghost" onClick={skip} aria-label="Skip and show the kanji">Skip</Button>
          <Button variant="secondary" onClick={useHint}>Hint</Button>
          <Button variant="secondary" onClick={() => setPlaced(p => p.slice(0, -1))} disabled={!placed.length}>Undo</Button></div>}
    </>}
  </div>;
}
window.KanjiBuilder = KanjiBuilder;
