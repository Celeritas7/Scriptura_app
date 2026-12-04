// LessonView — the focused study loop for one unit. A unit with a `concept`
// opens with a read-once explainer, then each character runs
// Learn (watch it form + mnemonic) → Trace (write it, scored) → Quiz (recall & flip).
// Correct recalls award XP and grade the character into the review schedule.
// Shared by lessons and the existing Flashcard speaker slot. Availability can
// change after recorded clips or device voices finish loading.
function ScripturaSpeakButton({ text, lang, accent, label = 'Hear pronunciation' }) {
  const speech = window.ScripturaSpeech;
  const [available, setAvailable] = React.useState(() => !!(speech && speech.has(lang, text)));
  React.useEffect(() => {
    if (!speech) return;
    const update = () => setAvailable(!!speech.has(lang, text));
    update();
    return speech.subscribe(update);
  }, [speech, lang, text]);
  if (!available) return null;
  return <button type="button" aria-label={label} title={label} onClick={(event) => { event.stopPropagation(); speech.speak(text, lang); }}
    style={{ minWidth: 44, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: accent || 'var(--text-primary)', fontFamily: 'var(--font-ui)', cursor: 'pointer' }}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m11 5-6 4H2v6h3l6 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
    Hear
  </button>;
}
window.SpeakButton = window.SpeakButton || ScripturaSpeakButton;

// The checkpoint belongs to one account (or the guest) and to the exact unit
// catalogue. Old checkpoints cannot move a learner into a different character.
window.ScripturaLessonResume = {
  key(scope, langId, unit) { return `scriptura.lesson.v1.${encodeURIComponent(scope || 'guest')}.${langId}.${unit.id}`; },
  signature(unit) { return unit.chars.map((c) => c.char).join('\u0000'); },
  read(scope, langId, unit) {
    try {
      const raw = localStorage.getItem(this.key(scope, langId, unit));
      if (!raw || raw.length > 500000) return null;
      const value = JSON.parse(raw);
      if (value.version !== 1 || value.signature !== this.signature(unit) || !Number.isInteger(value.ci) || value.ci < 0 || value.ci >= unit.chars.length) return null;
      if (!['concept', 'learn', 'trace', 'quiz'].includes(value.step)) return null;
      return { ...value, got: Array.isArray(value.got) ? [...new Set(value.got.filter((c) => unit.chars.some((x) => x.char === c)))] : [],
        graded: Array.isArray(value.graded) ? value.graded.filter((i) => Number.isInteger(i) && i >= 0 && i < unit.chars.length) : [],
        ink: Array.isArray(value.ink) ? value.ink : [] };
    } catch (e) { return null; }
  },
  write(scope, langId, unit, value) {
    try {
      const next = { ...value, version: 1, signature: this.signature(unit) };
      let json = JSON.stringify(next);
      if (json.length > 500000) { next.ink = []; json = JSON.stringify(next); }
      localStorage.setItem(this.key(scope, langId, unit), json);
      return true;
    } catch (e) { return false; }
  },
  remove(scope, langId, unit) { try { localStorage.removeItem(this.key(scope, langId, unit)); } catch (e) {} },
};

function LessonView({ unit, learned, onComplete, onExit, xpPerCard = 5, langId, storageScope = 'guest', initialCharacterIndex }) {
  const { Card, Button, NavButton } = window.ScripturaDesignSystem_72b484;
  const SRS = window.ScripturaSRS, Trace = window.ScripturaTrace;
  const accent = `var(--accent-${unit.accent})`;
  const hasConcept = !!(unit.concept && unit.concept.positions);
  const steps = ['learn', 'trace', 'quiz'];
  const targeted = Number.isInteger(initialCharacterIndex) && initialCharacterIndex >= 0 && initialCharacterIndex < unit.chars.length;
  const initial = React.useRef(undefined);
  if (initial.current === undefined) initial.current = targeted ? null : window.ScripturaLessonResume.read(storageScope, langId, unit);
  const [ci, setCi] = React.useState(targeted ? initialCharacterIndex : initial.current ? initial.current.ci : 0);
  const [step, setStep] = React.useState(targeted ? 'learn' : initial.current ? initial.current.step : hasConcept ? 'concept' : 'learn');
  const [flipped, setFlipped] = React.useState(false);
  const [xp, setXp] = React.useState(initial.current ? initial.current.got.length * xpPerCard : 0);
  const [got, setGot] = React.useState(() => new Set(initial.current ? initial.current.got : []));
  const [finished, setFinished] = React.useState(false);
  const [traceFb, setTraceFb] = React.useState(null); // { score, verdict, hint }
  const [hasInk, setHasInk] = React.useState(false);
  const [positionSaved, setPositionSaved] = React.useState(true);
  const ink = React.useRef(initial.current ? initial.current.ink : []);
  const graded = React.useRef(new Set(initial.current ? initial.current.graded : []));
  const grading = React.useRef(false);
  const cv = React.useRef(null);
  const c = unit.chars[ci];
  const totalSteps = (targeted ? 1 : unit.chars.length) * steps.length;
  const doneSteps = step === 'concept' ? 0 : (targeted ? 0 : ci * steps.length) + steps.indexOf(step);
  // global index of this char within the language, for SRS keys
  const baseIdx = unit.startIndex || 0;
  const checkpoint = (overrides) => {
    if (targeted) return true;
    return window.ScripturaLessonResume.write(storageScope, langId, unit,
      { ci, step, got: [...got], graded: [...graded.current], ink: step === 'trace' ? ink.current : [], ...overrides });
  };
  React.useEffect(() => {
    if (!finished) setPositionSaved(checkpoint());
  }, [ci, step, finished, got]);
  React.useEffect(() => { grading.current = false; }, [ci]);
  React.useEffect(() => () => { if (window.ScripturaSpeech) window.ScripturaSpeech.stop(); }, []);
  const leave = () => { if (!finished) checkpoint(); onExit(); };

  const advance = (learnedThis) => {
    if (grading.current) return;
    grading.current = true;
    const nextGot = new Set(got);
    if (!graded.current.has(ci)) {
      if (SRS && langId) SRS.grade(langId, baseIdx + ci, !!learnedThis, traceFb ? traceFb.score : undefined);
      graded.current.add(ci);
      if (learnedThis) { nextGot.add(c.char); setGot(nextGot); setXp((x) => x + xpPerCard); }
    }
    setFlipped(false); setTraceFb(null); setHasInk(false); ink.current = [];
    if (targeted || ci + 1 >= unit.chars.length) {
      if (!targeted) window.ScripturaLessonResume.remove(storageScope, langId, unit);
      setFinished(true); return;
    }
    setPositionSaved(checkpoint({ ci: ci + 1, step: 'learn', got: [...nextGot], graded: [...graded.current], ink: [] }));
    setCi(ci + 1); setStep('learn');
  };

  // Score the traced glyph against the real one. Reads the stroke log DrawCanvas
  // parks on its canvas element. Empty ink never produces a result; the learner
  // can explicitly skip tracing if handwriting input is unavailable.
  const checkTrace = () => {
    const el = cv.current;
    const strokes = el && el.__getStrokes && el.__getStrokes();
    if (!Trace || !el || !strokes || !hasInk) return;
    // DrawCanvas logs points in canvas pixel space — score against that box
    const fb = Trace.score(strokes, c.char, unit.font, el.width, el.height);
    if (!fb) return;
    setTraceFb(fb);
  };

  if (finished) {
    const Stat = ({ n, label, color }) => (
      <div><div style={{ fontSize: 'var(--fs-h2)', fontWeight: 700, color }}>{n}</div>
        <div style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{label}</div></div>
    );
    return (
      <window.EmptyState icon="award" accent={accent} title={targeted ? 'Character practice complete' : `${unit.title} complete`}
        body="Review shows when to practise these characters again."
        action={{ label: 'Back to lessons', icon: 'arrow', accent: unit.accent, onClick: () => onComplete([...got], xp) }}>
        <div style={{ display: 'flex', gap: 'var(--space-7)', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
          <Stat n={`+${xp}`} label="XP earned" color={accent} />
          <Stat n={got.size} label="remembered" color="var(--accent-practice)" />
        </div>
      </window.EmptyState>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* lesson header + progress */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)' }}>
        <button type="button" onClick={leave} aria-label="Exit lesson"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-primary)',
                   width: 44, height: 44, borderRadius: 'var(--radius-full)', cursor: 'pointer', flexShrink: 0,
                   display: 'grid', placeItems: 'center' }}><window.Icon name="x" size={18} /></button>
        <div style={{ flex: 1, height: 12, borderRadius: 'var(--radius-full)', background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${(doneSteps / totalSteps) * 100}%`, background: accent,
                        borderRadius: 'var(--radius-full)', transition: 'width var(--dur-base) var(--ease)' }} />
        </div>
        <span style={{ fontSize: 'var(--fs-small)', color: 'var(--text-secondary)', flexShrink: 0 }}>{targeted ? '1/1' : `${ci + 1}/${unit.chars.length}`}</span>
      </div>
      {!targeted && <div role="status" style={{ color: 'var(--text-secondary)', fontSize: 'var(--fs-small)', textAlign: 'center' }}>
        {positionSaved ? 'Lesson position saved on this device' : 'This browser could not save your lesson position'}
      </div>}

      {/* step chips */}
      <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center' }}>
        {(hasConcept && !targeted ? ['concept'].concat(steps) : steps).map((s) => (
          <span key={s} style={{ fontSize: 'var(--fs-micro)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-tight)',
            padding: '0.3rem 0.9rem', borderRadius: 'var(--radius-pill)',
            background: s === step ? accent : 'var(--bg-secondary)',
            color: s === step ? 'var(--text-on-accent)' : 'var(--text-muted)' }}>{s}</span>
        ))}
      </div>

      {/* STEP BODY */}
      {step === 'concept' && (
        <window.ConceptCard concept={unit.concept} accent={unit.accent} font={unit.font}
          onDone={() => setStep('learn')} doneLabel={`Got it — start ${unit.title}`} />
      )}
      {step === 'learn' && (
        <Card style={{ display: 'flex', gap: 'var(--space-8)', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
          <window.StrokeGlyph char={c.char} accent={accent} size={220} font={unit.font} />
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <div style={{ fontSize: '3rem', fontWeight: 700, color: accent }}>{c.roman}</div>
            {c.name && c.name !== c.roman && <div style={{ fontFamily: unit.font, fontSize: 'var(--fs-title)', marginTop: 4 }}>{c.name}</div>}
            {c.gloss && <div style={{ fontSize: 'var(--fs-body)', color: 'var(--text-secondary)', fontStyle: 'italic' }}>“{c.gloss}”</div>}
            {c.cls && <div style={{ marginTop: 4, fontSize: 'var(--fs-hint)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-tight)' }}>{c.cls} class</div>}
            {c.cognate && (
            <div style={{ marginTop: 'var(--space-5)', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--fs-small)', color: 'var(--text-secondary)' }}>
              <span style={{ fontFamily: 'var(--font-devanagari)', fontSize: '1.4rem', color: 'var(--text-primary)' }}>{c.cognate}</span> Related Devanagari letter
            </div>
            )}
            <div style={{ marginTop: 'var(--space-6)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <Button accent={unit.accent} icon={<window.Icon name="arrow" size={16} />} onClick={() => setStep('trace')}>Start tracing</Button>
              {window.SpeakButton && <window.SpeakButton text={c.char} lang={langId} accent={accent} label={`Hear ${c.roman}`} />}
            </div>
          </div>
        </Card>
      )}

      {step === 'trace' && (
        <Card>
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
            Trace <b style={{ color: 'var(--text-primary)', fontFamily: unit.font }}>{c.char}</b> · <i>{c.roman}</i>
          </div>
          <div ref={(el) => { cv.current = el && el.querySelector('canvas'); }}>
            <window.DrawCanvas key={ci} guide={c.char} guideFont={unit.font} showGuide={true} stroke={8} size={340} accent={accent}
              initialStrokes={ink.current} onInkChange={(value) => { ink.current = value.strokes; setHasInk(value.hasInk); setTraceFb(null); setPositionSaved(checkpoint({ ink: value.strokes })); }} />
          </div>
          {!hasInk && <div style={{ textAlign: 'center', marginTop: 12, color: 'var(--text-secondary)', fontSize: 'var(--fs-small)' }}>Draw the character first, then check your trace.</div>}
          <div style={{ display: 'flex', gap: 'var(--space-4)', justifyContent: 'center', marginTop: 'var(--space-6)', flexWrap: 'wrap' }}>
            <Button variant="secondary" disabled={!hasInk} onClick={() => { if (cv.current && cv.current.__undo) cv.current.__undo(); }}>Undo stroke</Button>
            <Button variant="secondary" icon={<window.Icon name="eraser" size={16} />} onClick={() => { setTraceFb(null); cv.current && cv.current.__clear && cv.current.__clear(); }}>Clear</Button>
            {!traceFb
              ? <Button accent={unit.accent} disabled={!hasInk} icon={<window.Icon name="check" size={16} />} onClick={checkTrace}>Check my trace</Button>
              : <Button accent={unit.accent} icon={<window.Icon name="arrow" size={16} />} onClick={() => setStep('quiz')}>Continue</Button>}
            {!traceFb && <Button variant="secondary" onClick={() => setStep('quiz')}>Skip</Button>}
          </div>
          {traceFb && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)', marginTop: 'var(--space-5)', padding: 'var(--space-5)',
                          borderRadius: 'var(--radius-lg, 14px)', background: 'var(--bg-secondary)',
                          border: `1px solid ${Trace.color(traceFb.score)}` }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: Trace.color(traceFb.score), fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{traceFb.score}<span style={{ fontSize: '1rem' }}>%</span></div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 'var(--fs-small)', fontWeight: 600, textWrap: 'pretty' }}>{traceFb.hint}</div>
                <div style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {traceFb.coverage}% of the letter covered · {traceFb.precision}% of your ink on it
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {step === 'quiz' && (
        <Card style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-6)' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: 'var(--fs-small)' }}>Recall the character for this sound, then flip to check.</div>
          <window.Flashcard char={c.char} roman={c.roman} name={c.name} gloss={c.gloss} font={unit.font} front="roman" accent={accent} flipped={flipped} onFlip={setFlipped} lang={langId} />
          {!flipped ? (
            <Button variant="secondary" icon={<window.Icon name="review" size={16} />} onClick={() => setFlipped(true)}>Flip to check</Button>
          ) : (
            <div style={{ display: 'flex', gap: 'var(--space-5)', flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button accent="danger" variant="secondary" icon={<window.Icon name="review" size={16} />} onClick={() => advance(false)}>Needs practice</Button>
              <Button accent="practice" icon={<window.Icon name="check" size={16} />} onClick={() => advance(true)}>I remembered it · +{xpPerCard}</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
window.LessonView = LessonView;
