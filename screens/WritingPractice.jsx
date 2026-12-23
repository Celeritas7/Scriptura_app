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
  .writing-panel { background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-2xl); padding:clamp(16px,4vw,28px); display:grid; gap:20px; min-width:0; }
  .writing-group-title { display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; }
  .writing-group-title small { color:var(--text-secondary); font-size:.85rem; font-weight:400; }
  .writing-choice { display:grid; gap:8px; min-width:0; }
  .writing-choice-label { color:var(--text-secondary); font-size:.78rem; font-weight:600; letter-spacing:.06em; text-transform:uppercase; }
  .writing-chips { display:flex; flex-wrap:wrap; gap:8px; }
  .writing-chip { display:inline-flex; align-items:center; gap:8px; min-height:44px; padding:8px 14px; border-radius:var(--radius-pill); border:1px solid var(--border-color); background:var(--bg-secondary); color:var(--text-primary); font:inherit; font-size:.95rem; cursor:pointer; text-align:left; }
  .writing-chip[aria-pressed=true] { border-color:var(--accent-quiz); background:color-mix(in srgb, var(--accent-quiz) 16%, var(--bg-secondary)); box-shadow:inset 0 0 0 1px var(--accent-quiz); font-weight:600; }
  .writing-chip:disabled { opacity:.45; cursor:not-allowed; }
  .writing-modes { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
  .writing-modes .writing-chip { border-radius:16px; flex-direction:column; align-items:flex-start; gap:2px; padding:12px 14px; }
  .writing-modes .writing-chip > span:first-child { font-size:1.35rem; line-height:1.3; }
  .writing-modes .writing-chip strong { font-size:1rem; }
  .writing-modes .writing-chip small { color:var(--text-secondary); font-size:.8rem; line-height:1.35; font-weight:400; }
  .writing-options-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px 24px; }
  .writing-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
  .writing-field { display:grid; gap:8px; font-weight:500; }
  .writing-field select { width:100%; min-height:48px; border:1px solid var(--border-color); border-radius:10px; background:var(--bg-secondary); color:var(--text-primary); padding:10px 12px; font:inherit; }
  .writing-note { color:var(--text-secondary); font-size:.9rem; line-height:1.55; }
  .writing-warning { border:1px solid var(--accent-review); border-radius:12px; padding:14px; background:var(--bg-secondary); color:var(--text-primary); line-height:1.5; }
  .writing-startbar { position:sticky; bottom:0; z-index:4; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:12px clamp(12px,3vw,20px) calc(12px + env(safe-area-inset-bottom)); background:var(--bg-card); border:1px solid var(--border-color); border-radius:var(--radius-2xl); box-shadow:var(--shadow-card); }
  .writing-startbar > p { flex:1 1 180px; }
  .writing-startbar .writing-actions { flex:1 1 220px; justify-content:flex-end; }
  .writing-native { font-size:clamp(2rem,7vw,3.5rem); line-height:1.65; overflow-wrap:anywhere; }
  .writing-prompt { text-align:center; align-content:center; gap:10px; padding:clamp(14px,3.5vw,24px); }
  .writing-prompt-image { max-width:140px; width:auto; height:clamp(84px,22vw,120px); object-fit:contain; margin:auto; }
  .writing-prompt-emoji { font-size:clamp(3rem,12vw,4.5rem); line-height:1.4; }
  .writing-color { width:clamp(84px,24vw,120px); height:clamp(70px,20vw,100px); border:1px solid var(--border-color); border-radius:18px; margin:auto; }
  .writing-meaning { font-size:1.3rem; line-height:1.5; overflow-wrap:anywhere; }
  .writing-prompt-label { color:var(--text-secondary); font-size:.85rem; }
  .writing-hint { font-family:var(--font-devanagari); font-size:1.5rem; line-height:1.7; color:var(--accent-quiz); }
  .writing-input { width:100%; min-height:72px; border:2px solid var(--border-color); border-radius:14px; background:var(--bg-secondary); color:var(--text-primary); font-size:1.8rem; padding:12px 16px; box-sizing:border-box; }
  .writing-input[aria-invalid=true] { border-color:var(--error); }
  .writing-progress { flex:1; min-width:80px; height:8px; background:var(--bg-elevated); border-radius:99px; overflow:hidden; }
  .writing-progress > div { height:100%; background:linear-gradient(135deg,var(--accent-quiz),var(--accent-quiz-deep)); }
  .writing-run { gap:14px; max-width:720px; }
  .writing-runbar { display:flex; align-items:center; gap:12px; }
  .writing-runbar .writing-count { font-variant-numeric:tabular-nums; color:var(--text-secondary); font-size:.9rem; white-space:nowrap; }
  .writing-answer-panel { gap:14px; padding:clamp(12px,3.5vw,24px); }
  .writing-tray-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .writing-tray-head h2 { font-size:1rem; color:var(--text-secondary); font-weight:600; }
  .writing-tray-head button { min-height:44px; padding:0 12px; border:0; background:none; color:var(--accent-quiz); font:inherit; font-weight:600; cursor:pointer; }
  .writing-tray-head button:disabled { color:var(--text-muted); cursor:default; }
  .writing-tray { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; min-height:68px; padding:10px; background:var(--bg-secondary); border:2px dashed var(--border-color); border-radius:16px; align-items:center; }
  .writing-built-text { text-align:center; font-size:clamp(1.5rem,6vw,2.2rem); line-height:1.6; min-height:1.6em; overflow-wrap:anywhere; }
  .writing-slot { min-width:44px; min-height:52px; border-radius:12px; border:2px dashed var(--border-color); box-sizing:border-box; }
  .writing-pool { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
  .writing-tile { position:relative; display:inline-flex; align-items:center; justify-content:center; min-width:48px; min-height:52px!important; padding:4px 12px; font-size:1.7rem; line-height:1.35; border:1px solid var(--border-color); border-bottom-width:3px; background:var(--bg-card); color:var(--text-primary); border-radius:12px; cursor:pointer; touch-action:manipulation; transition:transform .12s ease, border-color .2s ease, background .2s ease; }
  .writing-tile:active:not(:disabled) { transform:translateY(1px); }
  .writing-tile[data-kind=sentence] { font-size:1.3rem; padding:6px 14px; }
  .writing-tray .writing-tile { background:var(--bg-elevated); border-color:var(--accent-quiz); }
  .writing-tile[data-used=true] { color:transparent; background:transparent; border-style:dashed; border-bottom-width:1px; cursor:default; }
  .writing-tile[data-state=right] { border-color:var(--success); background:color-mix(in srgb, var(--success) 16%, var(--bg-card)); }
  .writing-tile[data-state=wrong] { border-color:var(--error); background:color-mix(in srgb, var(--error) 16%, var(--bg-card)); }
  .writing-tile[data-state=wrong][data-pulse=true] { animation:writing-shake .32s ease; }
  .writing-tile[data-state=hint] { border-color:var(--accent-review); }
  .writing-tile-mark { position:absolute; top:-8px; right:-8px; width:20px; height:20px; border-radius:50%; display:grid; place-items:center; font-size:.72rem; font-family:var(--font-ui); font-weight:700; color:var(--bg-card); }
  .writing-tile[data-state=right] .writing-tile-mark { background:var(--success); }
  .writing-tile[data-state=wrong] .writing-tile-mark { background:var(--error); }
  @keyframes writing-shake { 25% { transform:translateX(-4px); } 75% { transform:translateX(4px); } }
  @media (prefers-reduced-motion: reduce) { .writing-tile { transition:none; } .writing-tile[data-pulse=true] { animation:none; } }
  .writing-actionbar { position:sticky; bottom:0; z-index:4; display:grid; grid-template-columns:1fr 1fr 1.6fr; gap:8px; padding:10px 0 calc(10px + env(safe-area-inset-bottom)); background:linear-gradient(to bottom, transparent, var(--bg-primary) 26%); }
  .writing-actionbar[data-layout=next] { grid-template-columns:1fr 1.6fr; }
  .writing-actionbar[data-layout=single] { grid-template-columns:1fr; }
  .writing-actionbar > button { width:100%; min-height:52px!important; justify-content:center; padding-left:8px!important; padding-right:8px!important; }
  .writing-feedback { display:grid; grid-template-columns:auto 1fr; gap:12px 14px; align-items:start; border:2px solid var(--error); background:color-mix(in srgb, var(--error) 8%, var(--bg-card)); }
  .writing-feedback[data-result=right] { border-color:var(--success); background:color-mix(in srgb, var(--success) 8%, var(--bg-card)); }
  .writing-feedback[data-result=assisted] { border-color:var(--accent-review); background:color-mix(in srgb, var(--accent-review) 8%, var(--bg-card)); }
  .writing-feedback > * { min-width:0; }
  .writing-feedback-icon { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; font-size:1.4rem; font-weight:700; color:var(--bg-card); background:var(--error); }
  .writing-feedback[data-result=right] .writing-feedback-icon { background:var(--success); }
  .writing-feedback[data-result=assisted] .writing-feedback-icon { background:var(--accent-review); }
  .writing-feedback-body { display:grid; gap:10px; }
  .writing-feedback h2 { font-size:1.2rem; line-height:1.4; }
  .writing-correct { display:grid; gap:2px; }
  .writing-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
  .writing-stat { text-align:center; background:var(--bg-secondary); border-radius:12px; padding:18px 10px; }
  .writing-stat strong { display:block; font-size:2rem; color:var(--accent-quiz); font-variant-numeric:tabular-nums; }
  .writing-stat span { font-size:.84rem; color:var(--text-secondary); }
  .writing-history { display:grid; gap:10px; }
  .writing-history-row { background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:start; gap:16px; flex-wrap:wrap; }
  .writing-view .writing-answer { font-size:1.4rem; line-height:1.7; overflow-wrap:anywhere; }
  .writing-check { display:flex; align-items:center; gap:10px; font-size:.9rem; line-height:1.4; min-height:44px; }
  .writing-check input { width:20px; height:20px; accent-color:var(--accent-quiz); }
  .writing-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  @media(max-width:720px) { .writing-modes { grid-template-columns:repeat(2,minmax(0,1fr)); } .writing-options-grid,.writing-fields { grid-template-columns:1fr; } }
  @media(max-width:600px) { .writing-view { gap:14px; } .writing-actions > button { flex:1; padding:12px 16px!important; } .writing-stats { gap:8px; } .writing-stat strong { font-size:1.7rem; } .writing-native { font-size:clamp(1.8rem,9vw,2.6rem); } .writing-meaning { font-size:1.15rem; } .writing-heading > button { padding:8px 14px!important; } }
`;

// A labelled row of toggle chips. Buttons with aria-pressed keep each choice
// a single, large tap target and work with keyboard and screen readers.
function WritingChoice({ label, value, options, onChange, className = 'writing-chips' }) {
  return <div className="writing-choice" role="group" aria-label={label}>
    <span className="writing-choice-label" aria-hidden="true">{label}</span>
    <div className={className}>{options.map(option => <button type="button" key={String(option.value)} className="writing-chip"
      aria-pressed={value === option.value} disabled={!!option.disabled} onClick={() => onChange(option.value)}
      aria-label={option.aria || undefined}>
      {option.icon && <span aria-hidden="true">{option.icon}</span>}
      {option.detail ? <strong>{option.label}</strong> : <span>{option.label}</span>}
      {option.detail && <small>{option.detail}</small>}</button>)}</div>
  </div>;
}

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

function WritingPrompt({ word, level, lang, sound, kind }) {
  const [imageFailed, setImageFailed] = React.useState(false);
  React.useEffect(() => setImageFailed(false), [word.id]);
  const langCode = window.ScripturaWriting.code(lang.id);
  if (kind === 'sentence') return <section className="writing-panel writing-prompt" aria-label="Sentence prompt">
    <div className="writing-prompt-label">Build this sentence{word.group ? ' · ' + word.group : ''}</div>
    <div className="writing-meaning">{word.meaning}</div>
  </section>;
  return <section className="writing-panel writing-prompt" aria-label="Word prompt">
    {word.colorCode ? <div className="writing-color" style={{ backgroundColor: word.colorCode }} role="img" aria-label={word.meaning || 'Colour prompt'} />
      : word.emoji ? <div className="writing-prompt-emoji" aria-hidden="true">{word.emoji}</div>
      : word.imageUrl && !imageFailed ? <img className="writing-prompt-image" src={word.imageUrl} alt="" onError={() => setImageFailed(true)} />
      : word.topicEmoji ? <div className="writing-prompt-emoji" aria-hidden="true">{word.topicEmoji}</div> : null}
    {level === 'copy' && <div className="writing-native" lang={langCode} style={{ fontFamily: lang.font }}>{word.native}</div>}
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

const EMPTY_DECK = { target: [], tiles: [] };
const MODE_NAMES = { type: 'Typed', tiles: 'Tiles', sentence: 'Sentence', timed: 'Timed' };

function ScripturaWritingScreen({ lang, owner: scripturaOwner, initialWords, onExit, onGo }) {
  const W = window.ScripturaWriting, { Button } = window.ScripturaDesignSystem_72b484;
  const langCode = W.code(lang.id);
  const selectedIds = React.useRef(new Set(initialWords.map(w => String(w.id))));
  const [selectedOnly, setSelectedOnly] = React.useState(initialWords.length > 0);
  const [catalog, setCatalog] = React.useState({ status: 'loading', words: [], topics: [] });
  const owner = catalog.status === 'ready' ? catalog.ownerScope : null;
  const [reload, setReload] = React.useState(0);
  const [phase, setPhase] = React.useState('setup');
  // Test settings are saved on this device (not per account): they are
  // preferences, not results. Topic and group depend on the live catalogue.
  const [settings, setSettings] = React.useState(() => W.readSettings());
  const setSetting = (key, value) => setSettings(prev => { const next = W.cleanSettings({ ...prev, [key]: value }); W.saveSettings(next); return next; });
  const { mode, level, count, duration, live, sound } = settings;
  const setMode = value => setSetting('mode', value), setLevel = value => setSetting('level', value);
  const [topic, setTopic] = React.useState('all');
  const [group, setGroup] = React.useState('all');
  const [sentenceCat, setSentenceCat] = React.useState({ status: 'idle', sentences: [], groups: [] });
  const [sentenceReload, setSentenceReload] = React.useState(0);
  const sentenceLoaded = React.useRef('');
  const [run, setRun] = React.useState(null);
  const [index, setIndex] = React.useState(0);
  const [value, setValue] = React.useState('');
  const [placed, setPlaced] = React.useState([]);
  const [hinted, setHinted] = React.useState([]);
  const [hints, setHints] = React.useState(0);
  const [mistakes, setMistakes] = React.useState(0);
  const [wrongTap, setWrongTap] = React.useState(null);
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
  const inputRef = React.useRef(null), latest = React.useRef(null), timer = React.useRef(null), nextRef = React.useRef(null);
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
    sentenceLoaded.current = ''; setSentenceCat({ status: 'idle', sentences: [], groups: [] }); setGroup('all');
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
  // Sentences load only when Sentence mode is chosen, through the same
  // read-only KG session. A different KG owner than the word list fails closed.
  React.useEffect(() => {
    const key = catalog.ownerScope + '|' + sentenceReload;
    if (mode !== 'sentence' || catalog.status !== 'ready' || sentenceLoaded.current === key) return;
    sentenceLoaded.current = key;
    if (!window.ScripturaVocabulary?.loadSentences) {
      setSentenceCat({ status: 'error', sentences: [], groups: [], message: 'The KG Chart sentence connection is unavailable. Reload this page to try again.' });
      return;
    }
    let current = true, finished = false;
    const controller = new AbortController();
    setSentenceCat({ status: 'loading', sentences: [], groups: [] });
    window.ScripturaVocabulary.loadSentences(lang.id, { signal: controller.signal }).then(result => {
      finished = true;
      if (!current) return;
      if (result.status === 'ready' && result.ownerScope !== catalog.ownerScope) {
        setSentenceCat({ status: 'error', sentences: [], groups: [], message: 'Your KG Chart account changed. Reload the words.' }); return;
      }
      setSentenceCat({ ...result, sentences: Array.isArray(result.sentences) ? result.sentences : [], groups: result.groups || [] });
    }).catch(error => {
      finished = true;
      if (current && error.name !== 'AbortError') setSentenceCat({ status: 'error', sentences: [], groups: [], message: 'Sentences could not be loaded. Please try again.' });
    });
    return () => { current = false; if (!finished) sentenceLoaded.current = ''; controller.abort(); };
  }, [mode, catalog.status, catalog.ownerScope, sentenceReload]);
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
  const isSentence = mode === 'sentence';
  const effectiveLevel = mode === 'timed' && level === 'dev' ? 'memory' : level;
  const topicWords = pickedWords.filter(w => topic === 'all' || String(w.topicId) === topic);
  const hintCount = topicWords.filter(w => w.hint?.trim() && w.hint !== w.native).length;
  const pool = effectiveLevel === 'dev' ? topicWords.filter(w => w.hint?.trim() && w.hint !== w.native) : topicWords;
  const sentencePool = (sentenceCat.sentences || []).filter(s => group === 'all' || s.group === group);
  const activePool = isSentence ? sentencePool : pool;
  const topicOptions = Array.from(new Map(pickedWords.map(w => [String(w.topicId), w.topicLabel || String(w.topicId || 'Other')])).entries());
  const question = run?.words[index];
  const usesTiles = run?.mode === 'tiles' || run?.mode === 'sentence';
  const tiles = React.useMemo(() => !question || !usesTiles ? EMPTY_DECK : run.mode === 'sentence' ? W.makeSentenceTiles(question, lang.id)
    : W.makeTiles(question, run.pool, lang.id, run.tileSet === 'exact' ? 0 : run.extra, undefined, run.split), [run, index]);
  const tileById = React.useMemo(() => Object.fromEntries(tiles.tiles.map(t => [t.id, t])), [tiles]);
  const placedTexts = ids => ids.map(id => tileById[id]?.text || '');
  const built = run?.mode === 'sentence' ? W.joinSentence(placedTexts(placed), lang.id) : placedTexts(placed).join('');
  const actualValue = usesTiles ? built : value;
  const perTile = run?.mode === 'tiles' && run.feedback === 'tile';
  const allHistory = W.mergeHistory(owner && history.scope === owner ? history.records : [], pending);
  const answerHistory = allHistory.filter(row => row.type === 'answer');
  const todaysAnswers = W.todayHistory(answerHistory);
  const historyRows = (todayOnly ? todaysAnswers : answerHistory).filter(row => !mistakesOnly || !row.correct).slice().reverse();
  const misses = Array.from(new Set(todaysAnswers.filter(row => !row.correct && row.kind !== 'sentence').map(row => String(row.wordId))));
  const reviewWords = words.filter(w => misses.includes(String(w.id)));
  const score = runResults.filter(row => row.correct).length;
  const matchingBests = allHistory.filter(row => row.type === 'run' && row.mode === 'timed' &&
    row.level === effectiveLevel && row.topicId === topic && row.seconds > 0);
  const bestCpm = matchingBests.length ? Math.max(...matchingBests.map(row => row.cpm)) : null;
  const previousBest = timedResult ? allHistory.filter(row => row.type === 'run' && row.id !== timedResult.id &&
    row.level === timedResult.level && row.topicId === timedResult.topicId && row.seconds > 0) : [];
  const previousBestCpm = previousBest.length ? Math.max(...previousBest.map(row => row.cpm)) : null;
  const activeMatch = question && run?.mode === 'timed' ? W.timedMatch(question, value, lang.id) : { wrong: false };

  const prepareQuestion = () => { answered.current = false; advancing.current = false; composing.current = false;
    setValue(''); setPlaced([]); setHinted([]); setHints(0); setMistakes(0); setWrongTap(null); setAnswer(null); setPractice(null); };
  React.useEffect(() => {
    advancing.current = false;
    if (phase === 'run' && run && (run.mode === 'type' || run.mode === 'timed')) inputRef.current?.focus();
  }, [phase, index]);
  React.useEffect(() => {
    if (!wrongTap) return;
    const id = setTimeout(() => setWrongTap(null), 900);
    return () => clearTimeout(id);
  }, [wrongTap]);
  React.useEffect(() => { if (answer && usesTiles) nextRef.current?.querySelector('button:last-child')?.focus(); }, [answer]);

  const start = (override) => {
    if (catalog.status !== 'ready' || !owner) return;
    const runMode = override && mode === 'sentence' ? 'type' : mode;
    const source = runMode === 'sentence' ? sentencePool
      : (override || pool).filter(w => w.native?.trim() && (effectiveLevel !== 'dev' || w.hint?.trim() && w.hint !== w.native));
    if (!source.length) return;
    const sessionId = W.uuid();
    let selected = W.shuffle(source).slice(0, count === 0 ? source.length : count);
    if (runMode === 'timed') {
      selected = [];
      while (selected.length < 200) selected.push(...W.shuffle(source));
      selected = selected.slice(0, 200);
    }
    prepareQuestion(); setIndex(0); setRunResults([]); setTimedResult(null); setLastReveal(null); setClock(0);
    timer.current = { sessionId, started: 0, finished: false, chars: 0, errors: 0, done: 0, skipped: 0,
      currentIndex: 0, currentText: '', currentHandled: false, wasWrong: false, firstWrong: '' };
    // Extra tiles come from every word in this language, not just the chosen
    // topic, so a small topic still gets the number of extras asked for.
    setRun({ sessionId, words: selected, pool: runMode === 'sentence' ? [] : words, mode: runMode, level: runMode === 'sentence' ? 'meaning' : effectiveLevel,
      duration, topic, group, live, sound, tileSet: settings.tileSet, extra: settings.extra, split: settings.split, feedback: settings.feedback });
    setPhase('run');
  };
  const makeAnswer = (word, typed, options) => ({
    id: W.uuid(), owner: W.ownerName(owner), language: lang.id, type: 'answer', sessionId: run.sessionId,
    mode: run.mode, level: run.level, wordId: word.id, topicId: word.topicId, native: word.native,
    meaning: word.meaning, hint: word.hint || '', answer: typed, at: new Date().toISOString(),
    ...(run.mode === 'tiles' ? { split: run.split, extraTiles: run.tileSet === 'exact' ? 0 : run.extra, feedback: run.feedback } : {}),
    ...W.assess(word, typed, lang.id, options),
  });
  const makeSentenceAnswer = (sentence, pieces, options) => ({
    id: W.uuid(), owner: W.ownerName(owner), language: lang.id, type: 'answer', kind: 'sentence', sessionId: run.sessionId,
    mode: 'sentence', level: 'meaning', sentenceId: sentence.id, group: sentence.group || '', native: sentence.native,
    meaning: sentence.meaning, hint: '', at: new Date().toISOString(), ...W.assessSentence(sentence, pieces, lang.id, options),
  });
  // One immutable attempt per question. `ids` lets a just-completed tile
  // placement or hint be checked before React has re-rendered.
  const check = (revealed = false, ids = placed, usedHints = hints) => {
    if (!question || answered.current || composing.current || run.mode === 'timed') return;
    const text = run.mode === 'sentence' ? W.joinSentence(placedTexts(ids), lang.id) : usesTiles ? placedTexts(ids).join('') : value;
    if (!revealed && !text.trim()) return;
    if (!revealed && run.mode === 'sentence' && ids.length !== tiles.target.length) return;
    answered.current = true;
    const options = { hints: usedHints, revealed, mistakes: perTile ? mistakes : 0 };
    const row = run.mode === 'sentence' ? makeSentenceAnswer(question, placedTexts(ids), options) : makeAnswer(question, text, options);
    storeResult(row); setAnswer(row); setRunResults(rows => [...rows, row]);
  };
  const next = () => {
    if (!answered.current) return;
    if (index + 1 >= run.words.length) { setPhase('done'); return; }
    prepareQuestion(); setIndex(i => i + 1);
  };
  const placeTile = id => {
    if (!run || answer || placed.includes(id) || placed.length >= tiles.target.length) return;
    if (perTile && !W.tileFits(tiles.target, tiles.tiles, placed, id)) {
      setMistakes(n => n + 1); setWrongTap({ id, at: Date.now() }); return;
    }
    const nextPlaced = [...placed, id];
    setPlaced(nextPlaced); setWrongTap(null);
    if (perTile && nextPlaced.length === tiles.target.length) check(false, nextPlaced);
  };
  const removeTile = id => { if (!answer) { setPlaced(p => p.filter(t => t !== id)); setHinted(h => h.filter(t => t !== id)); } };
  const hint = () => {
    if (!question || answered.current) return;
    const used = hints + 1;
    setHints(used);
    if (usesTiles) {
      const nextPlaced = W.hintTiles(tiles.target, tiles.tiles, placed);
      setPlaced(nextPlaced); setHinted(h => [...h, nextPlaced[nextPlaced.length - 1]]);
      if (nextPlaced.length === tiles.target.length) check(false, nextPlaced, used);
    } else { setValue(W.nextHint(question, value, lang.id)); inputRef.current?.focus(); }
  };
  React.useEffect(() => {
    if (phase !== 'run' || !usesTiles) return;
    const onKey = event => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) || event.repeat) return;
      if (event.key === 'Backspace' && !answer && placed.length) { event.preventDefault(); removeTile(placed[placed.length - 1]); }
      else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') {
        event.preventDefault();
        if (answer) next(); else check();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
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
        {row.mistakes > 0 && <p className="writing-note">{row.mistakes} wrong tile{row.mistakes > 1 ? 's' : ''} tapped</p>}
        {row.revealed && <p className="writing-note">Skipped · answer shown</p>}
        {row.unfinished && <p className="writing-note">The test ended before this word was completed.</p>}</div>
      <div><strong style={{ color: row.correct ? 'var(--success)' : 'var(--accent-review)' }}>{row.correct ? 'Correct' : row.assisted ? 'Assisted' : 'Practise again'}</strong>
        <p className="writing-note">{MODE_NAMES[row.mode] || 'Typed'} · {row.level === 'dev' ? 'Hint' : row.level}</p>
        <time className="writing-note" dateTime={row.at}>{new Date(row.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time></div>
    </article>) : <div className="writing-panel"><h2>No results in this view</h2><p className="writing-note">Completed answers appear here as you practise. Turn off a filter to see earlier results.</p></div>}</div>
  </div>;

  if (phase === 'setup') {
    const sentenceState = sentenceCat.status;
    const sentenceReady = sentenceState === 'ready';
    const unitName = isSentence ? (activePool.length === 1 ? 'sentence' : 'sentences') : (activePool.length === 1 ? 'word' : 'words');
    const startLabel = { type: 'Start writing test', tiles: 'Start building', sentence: 'Start sentence test', timed: 'Start timed test' }[mode];
    const testSize = mode === 'timed' ? (duration === 120 ? '2 minutes' : duration === 60 ? '1 minute' : '30 seconds')
      : (count === 0 || count >= activePool.length ? activePool.length : count) + ' ' + (isSentence ? 'sentences' : 'words');
    const canStart = activePool.length > 0 && (!isSentence || sentenceReady);
    return <div className="writing-view"><style>{WRITING_STYLES}</style>{Header}{SaveNotice}
      <section className="writing-panel" aria-labelledby="writing-how"><h2 id="writing-how">How to test</h2>
        <WritingChoice label="Test" value={mode} onChange={setMode} className="writing-modes" options={[
          { value: 'type', icon: '⌨️', label: 'Type', detail: 'Spell the word with your keyboard' },
          { value: 'tiles', icon: '🧩', label: 'Tiles', detail: 'Build the word from pieces' },
          { value: 'sentence', icon: '💬', label: 'Sentence', detail: 'Put the words in order' },
          { value: 'timed', icon: '⏱', label: 'Timed', detail: 'Type fast for 30–120 seconds' },
        ]} />
        <div className="writing-options-grid">
          {!isSentence && <WritingChoice label="Prompt" value={effectiveLevel} onChange={setLevel} options={[
            { value: 'copy', label: 'Copy', aria: 'Copy · see the word' },
            ...(mode !== 'timed' ? [{ value: 'dev', label: 'From Devanagari', disabled: !hintCount, aria: hintCount ? 'From Devanagari' : 'From Devanagari · no hints available' }] : []),
            { value: 'memory', label: 'From memory', aria: 'From memory · picture and meaning' },
          ]} />}
          {mode === 'timed' && <WritingChoice label="Time" value={duration} onChange={v => setSetting('duration', v)} options={[
            { value: 30, label: '30 s', aria: '30 seconds' }, { value: 60, label: '1 min', aria: '1 minute' }, { value: 120, label: '2 min', aria: '2 minutes' }]} />}
          {mode === 'tiles' && <>
            <WritingChoice label="Tiles" value={settings.tileSet} onChange={v => setSetting('tileSet', v)} options={[
              { value: 'exact', label: 'Correct pieces only' }, { value: 'extra', label: 'Correct + extra tiles' }]} />
            {settings.tileSet === 'extra' && <WritingChoice label="Extra tiles" value={settings.extra} onChange={v => setSetting('extra', v)}
              options={[2, 3, 4, 5, 6].map(n => ({ value: n, label: String(n), aria: n + ' extra tiles' }))} />}
            <WritingChoice label="Split into" value={settings.split} onChange={v => setSetting('split', v)} options={[
              { value: 'chars', label: 'Characters' }, { value: 'syllables', label: 'Syllables' }]} />
            <WritingChoice label="Feedback" value={settings.feedback} onChange={v => setSetting('feedback', v)} options={[
              { value: 'end', label: 'Check at the end' }, { value: 'tile', label: 'Mark each tile' }]} />
          </>}
        </div>
        {mode === 'tiles' && <p className="writing-note">{settings.split === 'syllables'
          ? (W.hasSyllableRule(lang.id) ? 'Syllables keep vowel signs, marks and joined letters with their base letter.' : 'This script has no syllable rule yet, so tiles use characters.')
          : 'Characters split the word into its smallest written pieces.'} {settings.feedback === 'tile' ? 'A wrong tile is shown and not placed. Wrong taps count like a hint.' : ''}</p>}
        {(mode === 'type' || (effectiveLevel !== 'copy' && !isSentence)) && <div className="writing-actions">
          {mode === 'type' && <label className="writing-check"><input type="checkbox" checked={live} onChange={e => setSetting('live', e.target.checked)} />Show feedback while answering</label>}
          {effectiveLevel !== 'copy' && !isSentence && <label className="writing-check"><input type="checkbox" checked={sound} onChange={e => setSetting('sound', e.target.checked)} />Allow a listening prompt</label>}
        </div>}
        {(mode === 'type' || mode === 'timed') && <p className="writing-note">Use a {lang.name} keyboard on this device. {langCode === 'ja' ? 'KG Chart’s Japanese words may include kana and kanji. Kana readings are accepted when supplied.' : ''}</p>}
      </section>

      <section className="writing-panel" aria-labelledby="writing-which"><div className="writing-group-title"><h2 id="writing-which">{isSentence ? 'Which sentences' : 'Which words'}</h2>
        {(!isSentence || sentenceReady) && <small>{activePool.length} {unitName} available</small>}</div>
        {isSentence ? (sentenceReady ? <div className="writing-fields">
          <label className="writing-field">Group<select aria-label="Group" value={group} onChange={e => setGroup(e.target.value)}><option value="all">All groups</option>
            {sentenceCat.groups.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
          <label className="writing-field">Sentences per test<select aria-label="Sentences per test" value={count} onChange={e => setSetting('count', Number(e.target.value))}><option value={5}>5 sentences</option><option value={10}>10 sentences</option><option value={20}>20 sentences</option><option value={0}>All available sentences</option></select></label>
        </div> : <div role="status" aria-busy={sentenceState === 'loading' || sentenceState === 'idle'}>
          <p className="writing-note">{sentenceState === 'loading' || sentenceState === 'idle' ? 'Loading your KG Chart sentences…' : sentenceCat.message || 'KG Chart sentences are not available.'}</p>
          {sentenceState !== 'loading' && sentenceState !== 'idle' && sentenceState !== 'unsupported' && sentenceState !== 'empty' &&
            <div className="writing-actions" style={{ marginTop: 10 }}><Button variant="secondary" onClick={() => setSentenceReload(n => n + 1)}>Reload sentences</Button></div>}
        </div>) : <div className="writing-fields">
          <label className="writing-field">Topic<select aria-label="Topic" value={topic} onChange={e => setTopic(e.target.value)}><option value="all">All available topics</option>
            {topicOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          {mode !== 'timed' && <label className="writing-field">Words per test<select aria-label="Words per test" value={count} onChange={e => setSetting('count', Number(e.target.value))}><option value={5}>5 words</option><option value={10}>10 words</option><option value={20}>20 words</option><option value={0}>All available words</option></select></label>}
        </div>}
        {selectedOnly && !isSentence && <p className="writing-note">Using {pickedWords.length} selected {pickedWords.length === 1 ? 'word' : 'words'}. <button type="button" onClick={() => { setSelectedOnly(false); setTopic('all'); }} className="writing-chip" style={{ padding: '8px 12px' }}>Use all words</button></p>}
        <p className="writing-note">{isSentence ? 'Sentences come from KG Chart. Tap the words into order; tap a placed word to take it back.'
          : effectiveLevel === 'dev' ? 'Only words with a Devanagari hint are included.'
          : mode === 'timed' ? 'The clock starts on your first key. Fix a mistake to continue, or reveal and skip the word.'
          : 'Hints and skipped answers count as practice attempts.'}</p>
        {mode === 'timed' && bestCpm !== null && <p className="writing-note">Your best for this prompt and topic: <strong>{bestCpm}</strong> characters / min.</p>}
      </section>

      <div className="writing-startbar"><p className="writing-note" aria-live="polite">{canStart ? MODE_NAMES[mode] + ' · ' + testSize : isSentence && !sentenceReady ? 'Waiting for sentences' : 'Nothing to practise with these choices'}</p>
        <div className="writing-actions">{onGo && !isSentence && <Button variant="secondary" onClick={() => onGo({ screen: 'words' })}>Browse words</Button>}
          <Button accent="quiz" onClick={() => start()} disabled={!canStart}>{startLabel}</Button></div></div>

      <section className="writing-panel"><div className="writing-heading"><div><h2>Keep today’s words close</h2><p className="writing-subtitle">{todaysAnswers.length} answers today · {reviewWords.length} words to revisit</p></div>
        <Button variant="secondary" onClick={() => setPhase('history')}>View results</Button></div>
        <p className="writing-note">Results stay on this device for {scripturaOwner === 'guest' ? 'this KG Chart learner' : 'your Scriptura account'}. They do not sync to KG Chart or change letter review schedules.</p>
        {reviewWords.length > 0 && <div className="writing-actions"><Button variant="secondary" onClick={() => start(reviewWords)}>Practise today’s missed words</Button></div>}
      </section>
    </div>;
  }

  const sentenceRun = run?.mode === 'sentence';
  if (phase === 'done') return <div className="writing-view"><style>{WRITING_STYLES}</style>
    <header><p className="writing-eyebrow">{lang.name} · {run.mode === 'timed' ? 'Timed typing' : sentenceRun ? 'Sentence test' : 'Word test'}</p><h1>{run.mode === 'timed' ? 'Your typing results' : 'Test complete'}</h1></header>
    {SaveNotice}<section className="writing-panel"><div className="writing-stats">
      {timedResult ? <><div className="writing-stat"><strong>{timedResult.cpm}</strong><span>characters / min</span></div><div className="writing-stat"><strong>{timedResult.accuracy}%</strong><span>accuracy</span></div><div className="writing-stat"><strong>{timedResult.done}</strong><span>words typed</span></div></>
        : <><div className="writing-stat"><strong>{score}/{runResults.length}</strong><span>correct unaided</span></div><div className="writing-stat"><strong>{runResults.filter(r => r.assisted).length}</strong><span>with help</span></div><div className="writing-stat"><strong>{runResults.length - score}</strong><span>to practise</span></div></>}
    </div>{timedResult && <p className="writing-note">{timedResult.skipped} skipped{timedResult.incomplete ? ` · ${timedResult.incomplete} unfinished` : ''} · {Math.round(timedResult.seconds)} seconds. {run.level === 'copy' ? 'Copy mode is speed practice.' : 'Recall mode records the first spelling and the completed answer.'}</p>}
    {timedResult && previousBestCpm !== null && <p className="writing-note">{timedResult.cpm > previousBestCpm ? 'New personal best on this device.' : 'Previous best: ' + previousBestCpm + ' characters / min.'}</p>}
    <p className="writing-note" role="status">{pending.length ? 'Some results are waiting to be saved; use the recovery controls above.' : runResults.length ? 'Answers saved on this device. Revisit them in today’s results.' : 'No answers recorded in this run.'}</p>
    <div className="writing-actions"><Button accent="quiz" onClick={() => start()}>Try again</Button><Button variant="secondary" onClick={() => setPhase('history')}>Review results</Button><Button variant="secondary" onClick={resetRun}>Back to setup</Button></div>
    </section>
    {runResults.some(row => !row.correct) && <section className="writing-panel"><h2>{sentenceRun ? 'Sentences to revisit' : 'Words to revisit'}</h2><div className="writing-history">{runResults.filter(row => !row.correct).map(row => <div className="writing-history-row" key={row.id}><div><div className="writing-answer" lang={langCode} style={{ fontFamily: lang.font }}>{row.native}</div><p className="writing-note">{row.meaning}</p></div><span>{row.assisted ? (row.mistakes && !row.hints ? 'Wrong tiles tapped' : 'Hint used') : row.revealed ? 'Skipped' : 'Missed'}</span></div>)}</div></section>}
  </div>;

  if (!question) return <div className="writing-view"><style>{WRITING_STYLES}</style>{Header}<p role="status">No word is available. Return to setup and choose another topic.</p><Button variant="secondary" onClick={resetRun}>Back to setup</Button></div>;
  const timerStats = W.timedStats(timer.current?.chars || 0, timer.current?.errors || 0, clock);
  const keepKeyboard = event => { if (event.pointerType !== 'mouse') event.preventDefault(); };
  const typedWrong = run.mode === 'timed' ? activeMatch.wrong : run.mode === 'type' && run.live && !!value && W.timedMatch(question, value, lang.id).wrong;
  const result = answer ? (answer.correct ? 'right' : answer.assisted ? 'assisted' : 'wrong') : null;
  const slotState = i => {
    const id = placed[i];
    if (!id) return undefined;
    if (answer) return tileById[id].text === tiles.target[i] ? 'right' : 'wrong';
    if (perTile) return 'right';
    return hinted.includes(id) ? 'hint' : undefined;
  };
  const tileKind = sentenceRun ? 'sentence' : 'word';
  const tileText = text => <span lang={langCode} style={{ fontFamily: lang.font }}>{sentenceRun ? text : W.tileLabel(text)}</span>;
  const answerLabel = sentenceRun ? 'Correct sentence' : 'Correct word';
  return <div className="writing-view writing-run"><style>{WRITING_STYLES}</style>
    <header className="writing-runbar"><Button variant="secondary" size="sm" onClick={() => run.mode === 'timed' && timer.current?.started ? finishTimed() : resetRun()}>{run.mode === 'timed' && timer.current?.started ? 'Finish test' : 'Back to setup'}</Button>
      {run.mode === 'timed' ? <div className="writing-status"><strong aria-label="Seconds remaining">{Math.max(0, run.duration - Math.floor(clock))}s</strong><span>{timerStats.cpm} cpm · {timerStats.accuracy}%</span></div>
        : <><div className="writing-progress" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={run.words.length} aria-valuenow={index}><div style={{ width: index / run.words.length * 100 + '%' }} /></div><span className="writing-count">{index + 1} / {run.words.length} · {score} correct</span></>}
    </header>{SaveNotice}
    <WritingPrompt word={question} level={run.level} lang={lang} sound={run.sound} kind={sentenceRun ? 'sentence' : 'word'} />
    {usesTiles ? <section className="writing-panel writing-answer-panel" aria-label="Your answer">
      <div className="writing-tray-head"><h2 id="writing-tray-label">{sentenceRun ? 'Your sentence' : 'Your word'}</h2>
        {!answer && <button type="button" onClick={() => { setPlaced([]); setHinted([]); }} disabled={!placed.length}>Clear</button>}</div>
      <div className="writing-tray" role="group" aria-labelledby="writing-tray-label">
        {tiles.target.map((_, i) => { const id = placed[i]; const state = slotState(i);
          return id ? <button key={id} type="button" className="writing-tile" data-kind={tileKind} data-state={state}
            aria-label={'Remove tile ' + W.tileLabel(tileById[id].text) + (state === 'right' && answer ? ', correct' : state === 'wrong' ? ', wrong' : '')}
            disabled={!!answer} onClick={() => removeTile(id)}>{tileText(tileById[id].text)}
            {answer && <span className="writing-tile-mark" aria-hidden="true">{state === 'right' ? '✓' : '✗'}</span>}</button>
            : <span key={'slot-' + i} className="writing-slot" aria-hidden="true" />; })}
      </div>
      {!sentenceRun && placed.length > 0 && <div className="writing-built-text" lang={langCode} style={{ fontFamily: lang.font }} aria-hidden="true">{built}</div>}
      {!answer && <div className="writing-pool" role="group" aria-label="Available tiles">{tiles.tiles.map(tile => { const used = placed.includes(tile.id);
        const wrong = wrongTap?.id === tile.id;
        return <button key={tile.id} type="button" className="writing-tile" data-kind={tileKind} data-used={used} data-state={wrong ? 'wrong' : undefined} data-pulse={wrong}
          disabled={used} aria-hidden={used || undefined} onClick={() => placeTile(tile.id)} aria-label={'Add tile ' + W.tileLabel(tile.text)}>
          {tileText(tile.text)}{wrong && <span className="writing-tile-mark" aria-hidden="true">✗</span>}</button>; })}</div>}
      <p className="writing-sr" role="status">{wrongTap ? 'Not that tile. Try another.' : ''}</p>
      {!answer && (hints > 0 || mistakes > 0) && <p className="writing-note" role="status">{[hints ? hints + ' hint' + (hints > 1 ? 's' : '') : '', mistakes ? mistakes + ' wrong tile' + (mistakes > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')} used. This {sentenceRun ? 'sentence' : 'word'} will count as an assisted attempt.</p>}
    </section> : <section className="writing-panel writing-answer-panel" aria-label="Your answer">
      <label htmlFor="writing-answer" className="writing-field">{practice ? 'Retype the correct word' : run.mode === 'timed' && !timer.current?.started ? 'Type to start the clock' : 'Your answer'}</label>
      <input id="writing-answer" ref={inputRef} className="writing-input" style={{ fontFamily: lang.font }} lang={langCode} value={value}
        readOnly={!!answer && !practice} onChange={inputChange} onKeyDown={keyDown} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        aria-invalid={!composing.current && !!typedWrong} aria-describedby="writing-input-help"
        onCompositionStart={() => { composing.current = true; }} onCompositionEnd={e => { composing.current = false; if (run.mode === 'timed') evaluateTimed(e.currentTarget.value, false); }} />
      <p id="writing-input-help" className="writing-note">{run.mode === 'timed' ? 'Complete the word to move on automatically.' : practice ? 'Retyping is practice. Your first answer stays in the results.' : 'Press Enter or choose Check when you are ready.'}</p>
      {hints > 0 && !answer && <p className="writing-note" role="status">{hints} hint{hints > 1 ? 's' : ''} used. This word will count as an assisted attempt.</p>}
      {run.mode === 'timed' && <p className="writing-note">{timer.current.done} typed · {timer.current.skipped} skipped</p>}
    </section>}
    {lastReveal && run.mode === 'timed' && <p className="writing-note" role="status">Previous answer: <span className="writing-answer" lang={langCode} style={{ fontFamily: lang.font }}>{lastReveal.native}</span> · {lastReveal.meaning}</p>}
    {answer && <section className="writing-panel writing-feedback" data-result={result} data-correct={answer.correct} data-assisted={answer.assisted} aria-label="Answer feedback">
      <span className="writing-feedback-icon" aria-hidden="true">{result === 'wrong' ? '✗' : '✓'}</span>
      <div className="writing-feedback-body">
        <h2 aria-live="polite">{answer.correct ? 'Correct' : answer.assisted ? (answer.hints ? 'Solved with a hint' : 'Solved after wrong tiles') : answer.revealed ? 'Skipped' : sentenceRun ? 'Not quite — here is the sentence' : 'Keep practising this word'}</h2>
        {answer.assisted && <p className="writing-note">{answer.hints ? 'A hint was used' : 'Wrong tiles were tapped'}, so this attempt stays in your practice list.</p>}
        {!answer.matched && answer.answer && <p className="writing-note">Your answer: <span className="writing-answer" lang={langCode} style={{ fontFamily: lang.font }}>{answer.answer}</span></p>}
        {!answer.correct || !sentenceRun ? <div className="writing-correct"><p className="writing-eyebrow">{answerLabel}</p>
          <div className={sentenceRun ? 'writing-answer' : 'writing-native'} lang={langCode} style={{ fontFamily: lang.font }}>{question.native}</div>
          {question.hint && <div className="writing-hint">{question.hint}</div>}<p>{question.meaning}</p></div> : null}
        <WritingAudio word={question} lang={lang} />
        {practice && <p role="status" className="writing-note">{practice === 'ok' ? 'Retyped correctly. Your original score stays the same.' : practice === 'wrong' ? 'Not quite yet. Try again or continue.' : 'Retype the word in the answer field above.'}</p>}
      </div>
    </section>}
    {run.mode === 'timed' ? <div className="writing-actionbar" data-layout="single"><Button variant="secondary" onPointerDown={keepKeyboard} onClick={skipTimed}>{run.level === 'memory' ? 'Show and skip' : 'Skip word'}</Button></div>
      : answer ? <div className="writing-actionbar" ref={nextRef} data-layout={!answer.correct && run.mode === 'type' && practice !== 'ok' ? 'next' : 'single'}>
        {!answer.correct && run.mode === 'type' && practice !== 'ok' && <Button variant="secondary" onPointerDown={keepKeyboard} onClick={() => {
          if (practice) setPractice(W.assess(question, value, lang.id).matched ? 'ok' : 'wrong');
          else { setValue(''); setPractice('typing'); requestAnimationFrame(() => inputRef.current?.focus()); }
        }}>{practice ? 'Check retype' : 'Retype for practice'}</Button>}
        <Button accent="quiz" onPointerDown={keepKeyboard} onClick={next}>{index + 1 >= run.words.length ? 'See results' : sentenceRun ? 'Next sentence' : 'Next word'}</Button></div>
      : <div className="writing-actionbar"><Button variant="ghost" onPointerDown={keepKeyboard} onClick={() => check(true)} aria-label="Skip and show the answer">Skip</Button>
        <Button variant="secondary" onPointerDown={keepKeyboard} onClick={hint}>Hint</Button>
        <Button accent="quiz" onPointerDown={keepKeyboard} onClick={() => check()} disabled={sentenceRun ? placed.length !== tiles.target.length : !actualValue.trim()}>Check</Button></div>}
  </div>;
}
window.WritingPractice = WritingPractice;
