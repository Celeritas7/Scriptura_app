// KG-style word spelling tests. The KG catalogue is read through the separate
// read-only adapter; attempt history is device-only and scoped to this learner.
const WRITING_STYLES = `
  .writing-view { width:100%; max-width:960px; margin:0 auto; display:grid; gap:20px; }
  .writing-view h1,.writing-view h2,.writing-view h3,.writing-view p { margin:0; }
  .writing-view h1 { font-size:clamp(1.7rem,4vw,2.3rem); line-height:1.2; }
  .writing-view h2 { font-size:1.3rem; }
  .writing-view button { min-height:44px; }
  .writing-view button:focus-visible,.writing-view input:focus-visible,.writing-view select:focus-visible { outline:3px solid var(--accent-quiz); outline-offset:4px; }
  .writing-heading,.writing-actions,.writing-status { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .writing-heading { justify-content:space-between; }
  .writing-subtitle { color:var(--text-secondary); line-height:1.55; margin-top:8px!important; }
  .writing-eyebrow { color:var(--accent-quiz); text-transform:uppercase; font-size:.78rem; font-weight:600; letter-spacing:.08em; margin-bottom:8px!important; }
  .writing-panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-2xl); padding:clamp(18px,4vw,28px); display:grid; gap:20px; min-width:0; }
  .writing-options { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
  .writing-option { text-align:left; background:var(--bg-secondary); color:var(--text-primary); border:1px solid var(--border-color); border-radius:14px; padding:16px; cursor:pointer; font:inherit; }
  .writing-option[aria-pressed=true] { border-color:var(--accent-quiz); box-shadow:inset 0 0 0 1px var(--accent-quiz); background:var(--bg-elevated); }
  .writing-option strong { display:block; margin:8px 0 4px; }
  .writing-option small { display:block; color:var(--text-secondary); font-size:.82rem; line-height:1.45; }
  .writing-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
  .writing-field { display:grid; gap:8px; font-weight:500; }
  .writing-field select { width:100%; min-height:48px; border:1px solid var(--border-color); border-radius:10px; background:var(--bg-secondary); color:var(--text-primary); padding:10px 12px; font:inherit; }
  .writing-note { color:var(--text-secondary); font-size:.9rem; line-height:1.55; }
  .writing-warning { border:1px solid var(--accent-review); border-radius:12px; padding:14px; background:var(--bg-secondary); color:var(--text-primary); line-height:1.5; }
  .writing-native { font-size:clamp(2rem,7vw,3.5rem); line-height:1.65; overflow-wrap:anywhere; }
  .writing-prompt { text-align:center; min-height:190px; align-content:center; }
  .writing-prompt-image { max-width:140px; width:auto; height:120px; object-fit:contain; margin:auto; }
  .writing-prompt-emoji { font-size:4.5rem; line-height:1.5; }
  .writing-color { width:120px; height:100px; border:1px solid var(--border-color); border-radius:18px; margin:auto; }
  .writing-meaning { font-size:1.3rem; line-height:1.5; overflow-wrap:anywhere; }
  .writing-hint { font-family:var(--font-devanagari); font-size:1.5rem; line-height:1.7; color:var(--accent-quiz); }
  .writing-input { width:100%; min-height:76px; border:2px solid var(--border-color); border-radius:14px; background:var(--bg-secondary); color:var(--text-primary); font-size:1.8rem; padding:12px 16px; }
  .writing-input[aria-invalid=true] { border-color:var(--error); }
  .writing-progress { flex:1; min-width:100px; height:8px; background:var(--bg-elevated); border-radius:99px; overflow:hidden; }
  .writing-progress > div { height:100%; background:linear-gradient(135deg,var(--accent-quiz),var(--accent-quiz-deep)); }
  .writing-tiles { display:flex; justify-content:center; flex-wrap:wrap; gap:10px; }
  .writing-tile { min-width:52px; min-height:56px!important; padding:8px 12px; font-size:1.8rem; border:1px solid var(--border-color); background:var(--bg-secondary); color:var(--text-primary); border-radius:10px; cursor:pointer; }
  .writing-tile:disabled { opacity:.35; cursor:default; }
  .writing-built { min-height:88px; padding:14px; background:var(--bg-secondary); border:1px dashed var(--text-secondary); border-radius:14px; align-items:center; }
  .writing-result { border-left:4px solid var(--error); }
  .writing-result[data-correct=true] { border-left-color:var(--success); }
  .writing-result[data-assisted=true] { border-left-color:var(--accent-review); }
  .writing-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
  .writing-stat { text-align:center; background:var(--bg-secondary); border-radius:12px; padding:18px 10px; }
  .writing-stat strong { display:block; font-size:2rem; color:var(--accent-quiz); font-variant-numeric:tabular-nums; }
  .writing-stat span { font-size:.84rem; color:var(--text-secondary); }
  .writing-history { display:grid; gap:10px; }
  .writing-history-row { background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:start; gap:16px; flex-wrap:wrap; }
  .writing-view .writing-answer { font-size:1.4rem; line-height:1.7; overflow-wrap:anywhere; }
  .writing-check { display:flex; align-items:center; gap:10px; font-size:.9rem; line-height:1.4; }
  .writing-check input { width:20px; height:20px; accent-color:var(--accent-quiz); }
  @media(max-width:600px) { .writing-options,.writing-fields { grid-template-columns:1fr; } .writing-option strong { display:inline; margin-left:10px; } .writing-option small { margin-top:6px; } .writing-actions > button { flex:1; padding:12px 16px!important; } .writing-stats { gap:8px; } .writing-stat strong { font-size:1.7rem; } }
`;

function WritingAudio({ word, lang }) {
  const Speech = window.ScripturaSpeech;
  const [rev, setRev] = React.useState(0);
  const [error, setError] = React.useState('');
  const audio = React.useRef(null);
  React.useEffect(() => {
    setError(''); Speech?.ensure(lang.id);
    const off = Speech?.subscribe(() => setRev(v => v + 1));
    return () => { off?.(); if (audio.current) audio.current.pause(); Speech?.stop(); };
  }, [lang.id, word.id]);
  const available = !!word.audioUrl || !!Speech?.has(lang.id, word.native);
  if (!available) return null;
  const play = () => {
    setError(''); Speech?.stop(); if (audio.current) audio.current.pause();
    const fallback = () => { if (!Speech?.speak(word.native, lang.id, { rate: .75 })) setError('Audio is unavailable on this device.'); };
    if (!word.audioUrl) { fallback(); return; }
    try {
      const next = new Audio(word.audioUrl); audio.current = next; next.playbackRate = .8; next.preservesPitch = true;
      let failed = false;
      const fail = () => { if (failed) return; failed = true; fallback(); };
      next.onerror = fail; next.play().catch(fail);
    } catch (_) { fallback(); }
  };
  const { Button } = window.ScripturaDesignSystem_72b484;
  return <div><Button variant="secondary" size="sm" onClick={play} aria-label="Listen to the word slowly">Listen slowly</Button>
    {error && <p role="status" className="writing-note">{error}</p>}</div>;
}

function WritingPrompt({ word, level, lang, sound }) {
  const [imageFailed, setImageFailed] = React.useState(false);
  React.useEffect(() => setImageFailed(false), [word.id]);
  return <section className="writing-panel writing-prompt" aria-label="Word prompt">
    {word.colorCode ? <div className="writing-color" style={{ backgroundColor: word.colorCode }} role="img" aria-label={word.meaning || 'Colour prompt'} />
      : word.emoji ? <div className="writing-prompt-emoji" aria-hidden="true">{word.emoji}</div>
      : word.imageUrl && !imageFailed ? <img className="writing-prompt-image" src={word.imageUrl} alt="" onError={() => setImageFailed(true)} />
      : word.topicEmoji ? <div className="writing-prompt-emoji" aria-hidden="true">{word.topicEmoji}</div> : null}
    {level === 'copy' && <div className="writing-native" lang={window.ScripturaWriting.code(lang.id)} style={{ fontFamily: lang.font }}>{word.native}</div>}
    {level === 'dev' && <div className="writing-native writing-hint">{word.hint}</div>}
    <div className="writing-meaning">{word.meaning || 'Word from KG Chart'}</div>
    {level === 'copy' && word.hint && word.hint !== word.native && <div className="writing-hint">{word.hint}</div>}
    {(level === 'copy' || sound) && <WritingAudio word={word} lang={lang} />}
  </section>;
}

function WritingPractice({ lang, user, initialWords = [], onExit, onGo }) {
  const owner = user?.id || 'guest';
  return <ScripturaWritingScreen key={lang.id + ':' + owner} lang={lang} owner={owner}
    initialWords={initialWords} onExit={onExit} onGo={onGo} />;
}

function ScripturaWritingScreen({ lang, owner: scripturaOwner, initialWords, onExit, onGo }) {
  const W = window.ScripturaWriting, { Button } = window.ScripturaDesignSystem_72b484;
  const selectedIds = React.useRef(new Set(initialWords.map(w => String(w.id))));
  const [selectedOnly, setSelectedOnly] = React.useState(initialWords.length > 0);
  const [catalog, setCatalog] = React.useState({ status: 'loading', words: [], topics: [] });
  const owner = catalog.status === 'ready' ? catalog.ownerScope : null;
  const [reload, setReload] = React.useState(0);
  const [phase, setPhase] = React.useState('setup');
  const [mode, setMode] = React.useState('type');
  const [level, setLevel] = React.useState('copy');
  const [topic, setTopic] = React.useState('all');
  const [count, setCount] = React.useState(10);
  const [duration, setDuration] = React.useState(60);
  const [live, setLive] = React.useState(false);
  const [sound, setSound] = React.useState(false);
  const [run, setRun] = React.useState(null);
  const [index, setIndex] = React.useState(0);
  const [value, setValue] = React.useState('');
  const [placed, setPlaced] = React.useState([]);
  const [hints, setHints] = React.useState(0);
  const [answer, setAnswer] = React.useState(null);
  const [practice, setPractice] = React.useState(null);
  const [runResults, setRunResults] = React.useState([]);
  const [clock, setClock] = React.useState(0);
  const [timedResult, setTimedResult] = React.useState(null);
  const [lastReveal, setLastReveal] = React.useState(null);
  const [history, setHistory] = React.useState({ ok: true, records: [], scope: null });
  const [pendingRows, setPending] = React.useState([]);
  const pending = owner ? pendingRows.filter(row => row.owner === owner) : [];
  const [saveError, setSaveError] = React.useState('');
  const [todayOnly, setTodayOnly] = React.useState(true);
  const [mistakesOnly, setMistakesOnly] = React.useState(false);
  const composing = React.useRef(false), answered = React.useRef(false), advancing = React.useRef(false);
  const inputRef = React.useRef(null), latest = React.useRef(null), timer = React.useRef(null);
  latest.current = { phase, run, index, owner, langId: lang.id };

  const refreshHistory = () => {
    if (!owner) return;
    setHistory({ ...W.readHistory(owner, lang.id), scope: owner }); setPending(W.pendingAttempts(owner, lang.id));
  };
  React.useEffect(() => {
    if (!owner) { setHistory({ ok: true, records: [], scope: null }); setPending([]); setSaveError(''); return; }
    refreshHistory();
  }, [owner, lang.id]);
  const storeResult = row => {
    const result = W.retainAttempt(owner, lang.id, row);
    if (!result.ok) setSaveError(result.message);
    refreshHistory();
    return result;
  };
  const resetRun = () => {
    window.ScripturaSpeech?.stop();
    if (timer.current) timer.current.finished = true;
    setPhase('setup'); setRun(null); setRunResults([]); setAnswer(null); setTimedResult(null); setValue(''); setPlaced([]);
  };
  React.useEffect(() => {
    let current = true;
    const controller = new AbortController();
    resetRun(); setCatalog({ status: 'loading', words: [], topics: [] });
    if (!window.ScripturaVocabulary?.load) {
      setCatalog({ status: 'error', words: [], topics: [], message: 'The KG Chart word connection is unavailable. Reload this page to try again.' });
      return () => controller.abort();
    }
    window.ScripturaVocabulary.load(lang.id, { signal: controller.signal }).then(result => {
      if (current) setCatalog({ ...result, words: Array.isArray(result.words) ? result.words.filter(w => w.native?.trim()) : [], topics: result.topics || [] });
    }).catch(error => {
      if (current && error.name !== 'AbortError') setCatalog({ status: 'error', words: [], topics: [], message: 'Words could not be loaded. Please try again.' });
    });
    return () => { current = false; controller.abort(); };
  }, [lang.id, scripturaOwner, reload]);
  React.useEffect(() => {
    const change = () => { resetRun(); setCatalog({ status: 'loading', words: [], topics: [] }); setReload(v => v + 1); };
    const off = window.ScripturaVocabulary?.subscribe?.(change);
    const storage = event => {
      const currentOwner = latest.current?.owner;
      if (currentOwner && (!event.key || event.key.startsWith(W.historyPrefix(currentOwner, lang.id)))) {
        setHistory({ ...W.readHistory(currentOwner, lang.id), scope: currentOwner }); setPending(W.pendingAttempts(currentOwner, lang.id));
      }
    };
    window.addEventListener('storage', storage);
    return () => { off?.(); window.removeEventListener('storage', storage); window.ScripturaSpeech?.stop(); if (timer.current) timer.current.finished = true; };
  }, [scripturaOwner, lang.id]);

  const words = catalog.words || [];
  const pickedWords = selectedOnly ? words.filter(w => selectedIds.current.has(String(w.id))) : words;
  const effectiveLevel = mode === 'timed' && level === 'dev' ? 'memory' : level;
  const topicWords = pickedWords.filter(w => topic === 'all' || String(w.topicId) === topic);
  const hintCount = topicWords.filter(w => w.hint?.trim() && w.hint !== w.native).length;
  const pool = effectiveLevel === 'dev' ? topicWords.filter(w => w.hint?.trim() && w.hint !== w.native) : topicWords;
  const topicOptions = Array.from(new Map(pickedWords.map(w => [String(w.topicId), w.topicLabel || String(w.topicId || 'Other')])).entries());
  const question = run?.words[index];
  const tiles = React.useMemo(() => question ? W.makeTiles(question, run.words, lang.id, 4) : { target: [], tiles: [] }, [run, index]);
  const built = placed.map(id => tiles.tiles.find(t => t.id === id)?.text || '').join('');
  const actualValue = run?.mode === 'tiles' ? built : value;
  const allHistory = W.mergeHistory(owner && history.scope === owner ? history.records : [], pending);
  const answerHistory = allHistory.filter(row => row.type === 'answer');
  const todaysAnswers = W.todayHistory(answerHistory);
  const historyRows = (todayOnly ? todaysAnswers : answerHistory).filter(row => !mistakesOnly || !row.correct).slice().reverse();
  const misses = Array.from(new Set(todaysAnswers.filter(row => !row.correct).map(row => String(row.wordId))));
  const reviewWords = words.filter(w => misses.includes(String(w.id)));
  const score = runResults.filter(row => row.correct).length;
  const matchingBests = allHistory.filter(row => row.type === 'run' && row.mode === 'timed' &&
    row.level === effectiveLevel && row.topicId === topic && row.seconds > 0);
  const bestCpm = matchingBests.length ? Math.max(...matchingBests.map(row => row.cpm)) : null;
  const previousBest = timedResult ? allHistory.filter(row => row.type === 'run' && row.id !== timedResult.id &&
    row.level === timedResult.level && row.topicId === timedResult.topicId && row.seconds > 0) : [];
  const previousBestCpm = previousBest.length ? Math.max(...previousBest.map(row => row.cpm)) : null;
  const activeMatch = question ? W.timedMatch(question, value, lang.id) : { wrong: false };

  const prepareQuestion = () => { answered.current = false; advancing.current = false; composing.current = false;
    setValue(''); setPlaced([]); setHints(0); setAnswer(null); setPractice(null); };
  React.useEffect(() => {
    advancing.current = false;
    if (phase === 'run' && run?.mode !== 'tiles') inputRef.current?.focus();
  }, [phase, index]);

  const start = (override) => {
    const source = (override || pool).filter(w => w.native?.trim() && (effectiveLevel !== 'dev' || w.hint?.trim() && w.hint !== w.native));
    if (!source.length || catalog.status !== 'ready' || !owner) return;
    const sessionId = W.uuid();
    let selected = W.shuffle(source).slice(0, count === 0 ? source.length : count);
    if (mode === 'timed') {
      selected = [];
      while (selected.length < 200) selected.push(...W.shuffle(source));
      selected = selected.slice(0, 200);
    }
    prepareQuestion(); setIndex(0); setRunResults([]); setTimedResult(null); setLastReveal(null); setClock(0);
    timer.current = { sessionId, started: 0, finished: false, chars: 0, errors: 0, done: 0, skipped: 0,
      currentIndex: 0, currentText: '', currentHandled: false, wasWrong: false, firstWrong: '' };
    setRun({ sessionId, words: selected, mode, level: effectiveLevel, duration, topic, live, sound });
    setPhase('run');
  };
  const makeAnswer = (word, typed, options) => ({
    id: W.uuid(), owner: W.ownerName(owner), language: lang.id, type: 'answer', sessionId: run.sessionId,
    mode: run.mode, level: run.level, wordId: word.id, topicId: word.topicId, native: word.native,
    meaning: word.meaning, hint: word.hint || '', answer: typed, at: new Date().toISOString(),
    ...W.assess(word, typed, lang.id, options),
  });
  const check = (revealed = false) => {
    if (!question || answered.current || composing.current || run.mode === 'timed') return;
    if (!revealed && !actualValue.trim()) return;
    answered.current = true;
    const row = makeAnswer(question, actualValue, { hints, revealed });
    storeResult(row); setAnswer(row); setRunResults(rows => [...rows, row]);
  };
  const next = () => {
    if (!answered.current) return;
    if (index + 1 >= run.words.length) { setPhase('done'); return; }
    prepareQuestion(); setIndex(i => i + 1);
  };
  const hint = () => {
    if (!question || answered.current) return;
    if (run.mode === 'tiles') setPlaced(W.hintTiles(tiles.target, tiles.tiles, placed));
    else setValue(W.nextHint(question, value, lang.id));
    setHints(n => n + 1); inputRef.current?.focus();
  };
  const finishTimed = () => {
    const timing = timer.current;
    if (!run || run.mode !== 'timed' || !timing || timing.finished || timing.sessionId !== run.sessionId) return;
    timing.finished = true;
    // The interval closes over the first render of the run. Read the active
    // word and its last pre-deadline input from the timer ref, not that render's
    // question/value. A completed or skipped word is cleared before advancing.
    const unfinishedWord = run.words[timing.currentIndex];
    const unfinishedText = timing.firstWrong || timing.currentText;
    let incomplete = 0;
    if (unfinishedWord && !timing.currentHandled && unfinishedText.trim()) {
      timing.currentHandled = true; incomplete = 1;
      const unfinished = makeAnswer(unfinishedWord, unfinishedText, {});
      unfinished.correct = false; unfinished.matched = false;
      unfinished.unfinished = true; unfinished.unfinishedAnswer = timing.currentText;
      storeResult(unfinished); setRunResults(rows => [...rows, unfinished]);
    }
    const elapsed = timing.started ? Math.max(.1, Math.min(run.duration, (performance.now() - timing.started) / 1000)) : 0;
    const stats = W.timedStats(timing.chars, timing.errors, elapsed);
    const row = { id: W.uuid(), owner: W.ownerName(owner), language: lang.id, type: 'run', sessionId: run.sessionId,
      mode: 'timed', level: run.level, duration: run.duration, topicId: run.topic, seconds: elapsed,
      done: timing.done, skipped: timing.skipped, incomplete, ...stats, at: new Date().toISOString() };
    if (timing.started) storeResult(row);
    setTimedResult(row); setPhase('done');
  };
  React.useEffect(() => {
    if (phase !== 'run' || run?.mode !== 'timed') return;
    const tick = setInterval(() => {
      const t = timer.current;
      if (!t || t.finished || !t.started) return;
      setClock(Math.min(run.duration, (performance.now() - t.started) / 1000));
      if (performance.now() - t.started >= run.duration * 1000) finishTimed();
    }, 100);
    return () => clearInterval(tick);
  }, [phase, run]);
  const advanceTimed = () => {
    advancing.current = true;
    timer.current.firstWrong = ''; timer.current.wasWrong = false;
    timer.current.currentText = ''; timer.current.currentHandled = false; timer.current.currentIndex = index + 1;
    setValue('');
    if (index + 1 >= run.words.length) finishTimed(); else setIndex(i => i + 1);
  };
  const evaluateTimed = (typed, isComposing) => {
    const timing = timer.current;
    if (!question || !timing || timing.finished || advancing.current) return;
    if (!timing.started && typed) timing.started = performance.now();
    if (timing.started && performance.now() - timing.started >= run.duration * 1000) { finishTimed(); return; }
    timing.currentText = typed;
    const match = W.timedMatch(question, typed, lang.id);
    if (isComposing) return;
    if (match.wrong && !timing.wasWrong) {
      timing.errors++; if (!timing.firstWrong) timing.firstWrong = typed;
    }
    timing.wasWrong = match.wrong;
    if (match.done) {
      timing.currentHandled = true;
      // Accepted kana readings may have more characters than a kanji target.
      // Speed measures what the learner actually completed on the keyboard.
      timing.chars += W.charCount(typed); timing.done++;
      const row = makeAnswer(question, timing.firstWrong || typed, {});
      // KG's copy test counts a corrected mistake as incorrect; recall counts
      // the final completed word. The first mistyped spelling remains visible.
      row.correct = run.level === 'copy' ? !timing.firstWrong : true;
      row.matched = true; row.completedAnswer = typed; row.corrected = !!timing.firstWrong;
      storeResult(row); setRunResults(rows => [...rows, row]); setLastReveal(null); advanceTimed();
    }
  };
  const skipTimed = () => {
    if (!question || timer.current.finished || advancing.current) return;
    timer.current.currentHandled = true;
    timer.current.skipped++;
    const row = makeAnswer(question, value, { revealed: true });
    storeResult(row); setRunResults(rows => [...rows, row]);
    if (run.level === 'memory') setLastReveal(question);
    advanceTimed(); inputRef.current?.focus();
  };
  const inputChange = event => {
    if (run.mode === 'timed' && advancing.current) return;
    setValue(event.target.value);
    if (run.mode === 'timed') evaluateTimed(event.target.value, composing.current || event.nativeEvent?.isComposing);
  };
  const keyDown = event => {
    if (event.key !== 'Enter' || event.repeat || composing.current || event.nativeEvent?.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (run.mode === 'timed') return;
    if (practice) { setPractice(W.assess(question, value, lang.id).matched ? 'ok' : 'wrong'); return; }
    if (answer) next(); else check();
  };
  const retrySaves = () => {
    let failure = '';
    for (const row of W.pendingAttempts(owner, lang.id)) { const result = W.retainAttempt(owner, lang.id, row); if (!result.ok) failure = result.message; }
    setSaveError(failure); refreshHistory();
  };
  const download = () => {
    const blob = new Blob([JSON.stringify({ format: 'scriptura-word-tests-v1', language: lang.id, owner, attempts: allHistory }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'scriptura-word-tests-' + lang.id + '.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const Header = <header className="writing-heading"><div><p className="writing-eyebrow">{lang.name} · Words from KG Chart</p><h1>Word writing tests</h1>
    <p className="writing-subtitle">Copy, build, and recall whole words.</p></div><Button variant="secondary" onClick={onExit}>Back to practice</Button></header>;
  const SaveNotice = pending.length > 0 ? <div className="writing-warning" role="alert"><strong>{pending.length} {pending.length === 1 ? 'result is' : 'results are'} not saved to this device.</strong>
    <p>{saveError || 'Device storage is unavailable.'} Keep this page open or download your results.</p>
    <div className="writing-actions" style={{ marginTop: 10 }}><Button variant="secondary" onClick={retrySaves}>Retry saving</Button><Button variant="secondary" onClick={download}>Download results</Button></div></div>
    : owner && history.scope === owner && !history.ok ? <div className="writing-warning" role="status">{history.message}</div> : null;

  if (catalog.status !== 'ready') return <div className="writing-view"><style>{WRITING_STYLES}</style>{Header}{SaveNotice}
    <section className="writing-panel" aria-busy={catalog.status === 'loading'}><h2>{catalog.status === 'loading' ? 'Loading KG Chart words…'
      : catalog.status === 'unsupported' ? 'No KG Chart words for this script yet' : catalog.status === 'empty' ? 'No words available' : 'Connect to your KG Chart words'}</h2>
      <p className="writing-note" role="status">{catalog.message || (catalog.status === 'loading' ? 'Checking your access and loading the vocabulary.' : 'Open KG Chart with an authorized account, then return here and reload the words.')}</p>
      <div className="writing-actions">{catalog.status !== 'loading' && <Button accent="quiz" onClick={() => setReload(n => n + 1)}>Reload words</Button>}
        {catalog.signInUrl && <a href={catalog.signInUrl} target="_blank" rel="noopener noreferrer">Open KG Chart</a>}
        <Button variant="secondary" onClick={onExit}>Back to practice</Button></div>
    </section></div>;

  if (phase === 'history') return <div className="writing-view"><style>{WRITING_STYLES}</style>
    <header className="writing-heading"><div><p className="writing-eyebrow">Your word tests</p><h1>{todayOnly ? 'Today’s results' : 'Saved results'}</h1></div><Button variant="secondary" onClick={() => setPhase('setup')}>Back to setup</Button></header>
    <p className="writing-note">Saved on this device for {scripturaOwner === 'guest' ? 'this KG Chart learner' : 'your Scriptura account'}. These results are separate from KG Chart progress and letter reviews.</p>
    {SaveNotice}<div className="writing-actions"><label className="writing-check"><input type="checkbox" checked={todayOnly} onChange={e => setTodayOnly(e.target.checked)} />Today only</label>
      <label className="writing-check"><input type="checkbox" checked={mistakesOnly} onChange={e => setMistakesOnly(e.target.checked)} />Missed or assisted words</label>
      <Button variant="secondary" onClick={download} disabled={!allHistory.length}>Download results</Button></div>
    <div className="writing-history">{historyRows.length ? historyRows.map(row => <article key={row.id} className="writing-history-row">
      <div><div className="writing-answer" style={{ fontFamily: lang.font }}>{row.native}</div><p>{row.meaning}</p>
        {(!row.correct || row.corrected) && <p className="writing-note">Your answer: <span style={{ fontFamily: lang.font }}>{row.answer || '(not entered)'}</span></p>}
        {row.hints > 0 && <p className="writing-note">{row.hints} hint{row.hints > 1 ? 's' : ''} used</p>}
        {row.revealed && <p className="writing-note">Answer revealed</p>}
        {row.unfinished && <p className="writing-note">The test ended before this word was completed.</p>}</div>
      <div><strong style={{ color: row.correct ? 'var(--success)' : 'var(--accent-review)' }}>{row.correct ? 'Correct' : row.assisted ? 'Assisted' : 'Practise again'}</strong>
        <p className="writing-note">{row.mode === 'tiles' ? 'Tiles' : row.mode === 'timed' ? 'Timed' : 'Typed'} · {row.level === 'dev' ? 'Hint' : row.level}</p>
        <time className="writing-note" dateTime={row.at}>{new Date(row.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time></div>
    </article>) : <div className="writing-panel"><h2>No results in this view</h2><p className="writing-note">Completed answers appear here as you practise. Turn off a filter to see earlier results.</p></div>}</div>
  </div>;

  if (phase === 'setup') return <div className="writing-view"><style>{WRITING_STYLES}</style>{Header}{SaveNotice}
    <section className="writing-panel"><h2>Choose a test</h2><div className="writing-options" role="group" aria-label="Test type">
      {[
        ['type', '⌨️', 'Type the word', 'Use your script keyboard. Check each answer.'],
        ['tiles', '🧩', 'Build the word', 'Arrange shuffled script tiles in the right order.'],
        ['timed', '⏱', 'Timed typing', 'Practise speed and accuracy for 30–120 seconds.'],
      ].map(([id, icon, label, description]) => <button type="button" key={id} className="writing-option" aria-pressed={mode === id} onClick={() => setMode(id)}>
        <span aria-hidden="true">{icon}</span><strong>{label}</strong><small>{description}</small></button>)}
    </div><div className="writing-fields">
      <label className="writing-field">Prompt<select aria-label="Prompt" value={effectiveLevel} onChange={e => setLevel(e.target.value)}>
        <option value="copy">Copy · see the word</option>{mode !== 'timed' && <option value="dev" disabled={!hintCount}>From Devanagari{!hintCount ? ' · no hints available' : ''}</option>}
        <option value="memory">From memory · picture and meaning</option></select></label>
      <label className="writing-field">Topic<select aria-label="Topic" value={topic} onChange={e => setTopic(e.target.value)}><option value="all">All available topics</option>
        {topicOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      {mode === 'timed' ? <label className="writing-field">Time<select aria-label="Time" value={duration} onChange={e => setDuration(Number(e.target.value))}><option value={30}>30 seconds</option><option value={60}>1 minute</option><option value={120}>2 minutes</option></select></label>
        : <label className="writing-field">Words per test<select aria-label="Words per test" value={count} onChange={e => setCount(Number(e.target.value))}><option value={5}>5 words</option><option value={10}>10 words</option><option value={20}>20 words</option><option value={0}>All available words</option></select></label>}
      <div className="writing-field" style={{ alignContent: 'end' }}>{mode !== 'timed' && <label className="writing-check"><input type="checkbox" checked={live} onChange={e => setLive(e.target.checked)} />Show feedback while answering</label>}
        {effectiveLevel !== 'copy' && <label className="writing-check"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} />Allow a listening prompt</label>}</div>
    </div>
    {selectedOnly && <p className="writing-note">Using {pickedWords.length} selected {pickedWords.length === 1 ? 'word' : 'words'}. <button type="button" onClick={() => { setSelectedOnly(false); setTopic('all'); }} className="writing-option" style={{ padding: '8px 12px' }}>Use all words</button></p>}
    <p className="writing-note">{pool.length} {pool.length === 1 ? 'word' : 'words'} available. {effectiveLevel === 'dev' ? 'Only words with a Devanagari hint are included.'
      : mode === 'timed' ? 'The clock starts on your first key. Fix a mistake to continue, or reveal and skip the word.'
        : 'Hints and answer reveals count as practice attempts. You can retype a missed word after checking.'}</p>
    {mode !== 'tiles' && <p className="writing-note">Use a {lang.name} keyboard on this device. {W.code(lang.id) === 'ja' ? 'KG Chart’s Japanese words may include kana and kanji. Kana readings are accepted when supplied.' : ''}</p>}
    {mode === 'timed' && bestCpm !== null && <p className="writing-note">Your best for this prompt and topic: <strong>{bestCpm}</strong> characters / min.</p>}
    <div className="writing-actions"><Button accent="quiz" onClick={() => start()} disabled={!pool.length}>Start {mode === 'tiles' ? 'building' : mode === 'timed' ? 'timed test' : 'writing test'}</Button>
      {onGo && <Button variant="secondary" onClick={() => onGo({ screen: 'words' })}>Browse words</Button>}</div>
    </section>
    <section className="writing-panel"><div className="writing-heading"><div><h2>Keep today’s words close</h2><p className="writing-subtitle">{todaysAnswers.length} answers today · {reviewWords.length} words to revisit</p></div>
      <Button variant="secondary" onClick={() => setPhase('history')}>View results</Button></div>
      <p className="writing-note">Results stay on this device for {scripturaOwner === 'guest' ? 'this KG Chart learner' : 'your Scriptura account'}. They do not sync to KG Chart or change letter review schedules.</p>
      {reviewWords.length > 0 && <div className="writing-actions"><Button variant="secondary" onClick={() => start(reviewWords)}>Practise today’s missed words</Button></div>}
    </section>
  </div>;

  if (phase === 'done') return <div className="writing-view"><style>{WRITING_STYLES}</style>
    <header><p className="writing-eyebrow">{lang.name} · {run.mode === 'timed' ? 'Timed typing' : 'Word test'}</p><h1>{run.mode === 'timed' ? 'Your typing results' : 'Test complete'}</h1></header>
    {SaveNotice}<section className="writing-panel"><div className="writing-stats">
      {timedResult ? <><div className="writing-stat"><strong>{timedResult.cpm}</strong><span>characters / min</span></div><div className="writing-stat"><strong>{timedResult.accuracy}%</strong><span>accuracy</span></div><div className="writing-stat"><strong>{timedResult.done}</strong><span>words typed</span></div></>
        : <><div className="writing-stat"><strong>{score}/{runResults.length}</strong><span>correct unaided</span></div><div className="writing-stat"><strong>{runResults.filter(r => r.assisted).length}</strong><span>with hints</span></div><div className="writing-stat"><strong>{runResults.length - score}</strong><span>to practise</span></div></>}
    </div>{timedResult && <p className="writing-note">{timedResult.skipped} skipped{timedResult.incomplete ? ` · ${timedResult.incomplete} unfinished` : ''} · {Math.round(timedResult.seconds)} seconds. {run.level === 'copy' ? 'Copy mode is speed practice.' : 'Recall mode records the first spelling and the completed answer.'}</p>}
    {timedResult && previousBestCpm !== null && <p className="writing-note">{timedResult.cpm > previousBestCpm ? 'New personal best on this device.' : 'Previous best: ' + previousBestCpm + ' characters / min.'}</p>}
    <p className="writing-note" role="status">{pending.length ? 'Some results are waiting to be saved; use the recovery controls above.' : runResults.length ? 'Answers saved on this device. Revisit them in today’s results.' : 'No word answers recorded in this run.'}</p>
    <div className="writing-actions"><Button accent="quiz" onClick={() => start()}>Try again</Button><Button variant="secondary" onClick={() => setPhase('history')}>Review results</Button><Button variant="secondary" onClick={resetRun}>Back to setup</Button></div>
    </section>
    {runResults.some(row => !row.correct) && <section className="writing-panel"><h2>Words to revisit</h2><div className="writing-history">{runResults.filter(row => !row.correct).map(row => <div className="writing-history-row" key={row.id}><div><div className="writing-answer" style={{ fontFamily: lang.font }}>{row.native}</div><p className="writing-note">{row.meaning}</p></div><span>{row.assisted ? 'Hint used' : row.revealed ? 'Revealed' : 'Missed'}</span></div>)}</div></section>}
  </div>;

  if (!question) return <div className="writing-view"><style>{WRITING_STYLES}</style>{Header}<p role="status">No word is available. Return to setup and choose another topic.</p><Button variant="secondary" onClick={resetRun}>Back to setup</Button></div>;
  const timerStats = W.timedStats(timer.current?.chars || 0, timer.current?.errors || 0, clock);
  const keepKeyboard = event => { if (event.pointerType !== 'mouse') event.preventDefault(); };
  const typedWrong = run.mode === 'timed' ? activeMatch.wrong : run.live && !!value && W.timedMatch(question, value, lang.id).wrong;
  return <div className="writing-view"><style>{WRITING_STYLES}</style>
    <header className="writing-heading"><Button variant="secondary" onClick={() => run.mode === 'timed' && timer.current?.started ? finishTimed() : resetRun()}>{run.mode === 'timed' && timer.current?.started ? 'Finish test' : 'Back to setup'}</Button>
      {run.mode === 'timed' ? <div className="writing-status"><strong aria-label="Seconds remaining">{Math.max(0, run.duration - Math.floor(clock))}s</strong><span>{timerStats.cpm} cpm · {timerStats.accuracy}%</span></div>
        : <><div className="writing-progress" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={run.words.length} aria-valuenow={index}><div style={{ width: index / run.words.length * 100 + '%' }} /></div><span>{index + 1} / {run.words.length} · {score} correct</span></>}
    </header>{SaveNotice}
    <WritingPrompt word={question} level={run.level} lang={lang} sound={run.sound} />
    <section className="writing-panel" aria-label="Your answer">
      {run.mode === 'tiles' ? <><h2>Build the word</h2><div className="writing-tiles writing-built" aria-label="Your arranged tiles">
        {placed.length ? placed.map((id, i) => { const tile = tiles.tiles.find(t => t.id === id); return <button key={id} type="button" className="writing-tile"
          aria-label={'Remove tile ' + W.tileLabel(tile.text)} disabled={!!answer} onClick={() => setPlaced(p => p.filter(t => t !== id))}
          style={{ fontFamily: lang.font, borderColor: run.live ? tile.text === tiles.target[i] ? 'var(--success)' : 'var(--error)' : undefined }}>{W.tileLabel(tile.text)}</button>; })
          : <span className="writing-note">Tap the tiles below to build the word.</span>}
      </div><div className="writing-tiles" aria-label="Available tiles">{tiles.tiles.map(tile => <button key={tile.id} type="button" className="writing-tile" style={{ fontFamily: lang.font }}
        disabled={!!answer || placed.includes(tile.id) || placed.length >= tiles.target.length} onClick={() => setPlaced(p => [...p, tile.id])} aria-label={'Add tile ' + W.tileLabel(tile.text)}>{W.tileLabel(tile.text)}</button>)}</div>
      {!answer && <div className="writing-actions"><Button variant="secondary" onClick={() => setPlaced(p => p.slice(0, -1))} disabled={!placed.length}>Undo tile</Button><Button variant="secondary" onClick={() => setPlaced([])} disabled={!placed.length}>Clear</Button></div>}
      </> : <><label htmlFor="writing-answer" className="writing-field">{practice ? 'Retype the correct word' : run.mode === 'timed' && !timer.current?.started ? 'Type to start the clock' : 'Your answer'}</label>
        <input id="writing-answer" ref={inputRef} className="writing-input" style={{ fontFamily: lang.font }} lang={W.code(lang.id)} value={value}
          readOnly={!!answer && !practice} onChange={inputChange} onKeyDown={keyDown} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          aria-invalid={!composing.current && !!typedWrong} aria-describedby="writing-input-help"
          onCompositionStart={() => { composing.current = true; }} onCompositionEnd={e => { composing.current = false; if (run.mode === 'timed') evaluateTimed(e.currentTarget.value, false); }} />
        <p id="writing-input-help" className="writing-note">{run.mode === 'timed' ? 'Complete the word to move on automatically.' : practice ? 'Retyping is practice. Your first answer stays in the results.' : 'Press Enter or choose Check answer when you are ready.'}</p></>}
      {hints > 0 && <p className="writing-note" role="status">{hints} hint{hints > 1 ? 's' : ''} used. This word will count as an assisted attempt.</p>}
      {!answer && run.mode !== 'timed' && <div className="writing-actions"><Button accent="quiz" onPointerDown={keepKeyboard} onClick={() => check()} disabled={!actualValue.trim()}>Check answer</Button>
        <Button variant="secondary" onPointerDown={keepKeyboard} onClick={hint}>Hint</Button><Button variant="ghost" onPointerDown={keepKeyboard} onClick={() => check(true)}>Show answer</Button></div>}
      {run.mode === 'timed' && <div className="writing-actions"><span className="writing-note">{timer.current.done} typed · {timer.current.skipped} skipped</span><Button variant="secondary" onPointerDown={keepKeyboard} onClick={skipTimed}>{run.level === 'memory' ? 'Show and skip' : 'Skip word'}</Button></div>}
    </section>
    {lastReveal && run.mode === 'timed' && <p className="writing-note" role="status">Previous answer: <span className="writing-answer" style={{ fontFamily: lang.font }}>{lastReveal.native}</span> · {lastReveal.meaning}</p>}
    {answer && <section className="writing-panel writing-result" data-correct={answer.correct} data-assisted={answer.assisted} aria-label="Answer feedback">
      <h2 aria-live="polite">{answer.correct ? 'Correct' : answer.assisted ? 'Solved with a hint' : answer.revealed ? 'Answer revealed' : 'Keep practising this word'}</h2>
      {answer.assisted && <p className="writing-note">A hint was used, so this attempt stays in your practice list.</p>}
      {!answer.correct && answer.answer && <p className="writing-note">Your answer: <span className="writing-answer" style={{ fontFamily: lang.font }}>{answer.answer}</span></p>}
      <div><p className="writing-eyebrow">Correct word</p><div className="writing-native" style={{ fontFamily: lang.font }}>{question.native}</div>{question.hint && <div className="writing-hint">{question.hint}</div>}<p>{question.meaning}</p></div>
      <WritingAudio word={question} lang={lang} />
      {practice && <p role="status" className="writing-note">{practice === 'ok' ? 'Retyped correctly. Your original score stays the same.' : practice === 'wrong' ? 'Not quite yet. Try again or continue.' : 'Retype the word in the answer field above.'}</p>}
      <div className="writing-actions"><Button accent="quiz" onPointerDown={keepKeyboard} onClick={next}>{index + 1 >= run.words.length ? 'See results' : 'Next word'}</Button>
        {!answer.correct && run.mode === 'type' && practice !== 'ok' && <Button variant="secondary" onPointerDown={keepKeyboard} onClick={() => {
          if (practice) setPractice(W.assess(question, value, lang.id).matched ? 'ok' : 'wrong');
          else { setValue(''); setPractice('typing'); requestAnimationFrame(() => inputRef.current?.focus()); }
        }}>{practice ? 'Check retype' : 'Retype for practice'}</Button>}</div>
    </section>}
  </div>;
}
window.WritingPractice = WritingPractice;
