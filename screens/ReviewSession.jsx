// ReviewSession — flip each card, then report whether you remembered it.
//   mode="review"  (default) the spaced-repetition queue: the grade moves the
//                  character through its Leitner box.
//   mode="practice" free flashcards over every character: nothing is written
//                  to the scheduler, so drilling outside the schedule can never
//                  push a letter further out than it has earned.
function ReviewSession({ queue, onExit, onComplete, xpPerCard = 5, langId, allChars, mode = 'review', onGo }) {
  const { Card, Button, Toggle } = window.ScripturaDesignSystem_72b484;
  const { Icon, EmptyState } = window;
  const SRS = window.ScripturaSRS;
  const practice = mode === 'practice';
  const [i, setI] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [tally, setTally] = React.useState({ good: 0, again: 0 });
  const [done, setDone] = React.useState(false);
  const AUTO_KEY = 'scriptura.review.autoPlay';
  const [autoPlay, setAutoPlayState] = React.useState(() => { try { return localStorage.getItem(AUTO_KEY) === '1'; } catch (e) { return false; } });
  const setAutoPlay = (v) => { setAutoPlayState(v); try { localStorage.setItem(AUTO_KEY, v ? '1' : '0'); } catch (e) {} };
  const c = queue[i];
  const [audioAvailable, setAudioAvailable] = React.useState(false);
  React.useEffect(() => {
    const speech = window.ScripturaSpeech;
    if (!speech || !c) { setAudioAvailable(false); return; }
    const update = () => setAudioAvailable(!!speech.has(langId, c.char));
    update();
    return speech.subscribe(update);
  }, [langId, c && c.char]);
  const rec = (!practice && SRS && langId && c && c._i != null) ? SRS.rec(langId, c._i) : null;
  const grading = React.useRef(false);
  React.useEffect(() => { grading.current = false; }, [i]);
  React.useEffect(() => () => { if (window.ScripturaSpeech) window.ScripturaSpeech.stop(); }, []);

  const grade = (ok) => {
    if (grading.current || !flipped || done) return;
    grading.current = true;
    if (!practice && SRS && langId && c && c._i != null) SRS.grade(langId, c._i, ok);
    setTally((t) => ({ good: t.good + (ok ? 1 : 0), again: t.again + (ok ? 0 : 1) }));
    setFlipped(false);
    if (i + 1 >= queue.length) { setDone(true); return; }
    setI(i + 1);
  };

  if (queue.length === 0) {
    const next = SRS && langId ? SRS.nextDue(langId, (allChars || []).length) : null;
    const summary = SRS && langId ? SRS.summary(langId, (allChars || []).length) : null;
    const firstVisit = !summary || summary.learning + summary.mastered === 0;
    // immersive screen (no app bar / nav) — the empty state must carry its own way out
    return (
      <EmptyState icon={firstVisit ? 'map' : 'check'} accent="var(--accent-quiz)" title={firstVisit ? 'Your review list is empty' : 'You’re caught up'}
        body={firstVisit ? 'Complete your first lesson to add characters to scheduled review. Free flashcards are also available in Practice.' : `Nothing is due now.${next ? ` Your next review is ${next}.` : ''} Free flashcards let you practise without changing the schedule.`}
        action={onGo ? { label: firstVisit ? 'Start your first lesson' : 'Practise with flashcards', icon: firstVisit ? 'map' : 'cards', accent: 'quiz', onClick: () => onGo({ screen: firstVisit ? 'path' : 'flashcards' }) }
                     : { label: 'Back to dashboard', accent: 'quiz', onClick: onExit }}
        secondary={onGo ? { label: 'Back to dashboard', icon: 'home', onClick: onExit } : undefined} />
    );
  }

  if (done) {
    const xp = practice ? 0 : tally.good * xpPerCard;
    const Stat = ({ n, label, color }) => (
      <div><div style={{ fontSize: 'var(--fs-h2)', fontWeight: 700, color }}>{n}</div>
        <div style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{label}</div></div>
    );
    return (
      <EmptyState icon="award" accent="var(--accent-quiz)" title={practice ? 'Flashcards complete' : 'Review complete'}
        body={practice ? 'Practice only — your review schedule is unchanged.' : 'Your answers update when these characters return. Progress shows what to practise next.'}
        action={{ label: 'Done', accent: 'quiz', onClick: () => onComplete(xp) }}>
        <div style={{ display: 'flex', gap: 'var(--space-7)', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
          <Stat n={tally.good} label="remembered" color="var(--success)" />
          <Stat n={tally.again} label="needs practice" color="var(--error)" />
          {!practice && <Stat n={`+${xp}`} label="XP" color="var(--accent-indic)" />}
        </div>
      </EmptyState>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-5)' }}>
        <button type="button" onClick={onExit} aria-label={practice ? 'Exit flashcards' : 'Exit review'}
          style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-primary)',
                   width: 44, height: 44, borderRadius: 'var(--radius-full)', cursor: 'pointer', flexShrink: 0,
                   display: 'grid', placeItems: 'center' }}><Icon name="x" size={18} /></button>
        <div style={{ flex: 1, height: 12, borderRadius: 'var(--radius-full)', background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${(i / queue.length) * 100}%`, background: 'var(--accent-quiz)',
                        borderRadius: 'var(--radius-full)', transition: 'width var(--dur-base) var(--ease)' }} />
        </div>
        <span style={{ fontSize: 'var(--fs-small)', color: 'var(--text-secondary)', flexShrink: 0 }}>{i + 1}/{queue.length}</span>
      </div>

      {practice ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 'var(--fs-hint)', color: 'var(--text-muted)' }}>
          <Icon name="cards" size={14} /> Flashcards · practice only, schedule unchanged
        </div>
      ) : rec && rec.b > 0 && (
        /* which Leitner box this card is in — makes the schedule legible */
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((b) => (
            <span key={b} title={`Box ${b}`} style={{ width: b === rec.b ? 22 : 8, height: 8, borderRadius: 'var(--radius-full)',
                           background: b === rec.b ? 'var(--accent-quiz)' : 'var(--border-color)',
                           transition: 'width var(--dur-fast, .15s) var(--ease)' }} />
          ))}
          <span style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-muted)', marginLeft: 6 }}>box {rec.b} of 5</span>
        </div>
      )}

      <Card style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-6)' }}>
        <window.Flashcard char={c.char} roman={c.roman} name={c.name} gloss={c.gloss} font={c.font} front="char" accent="var(--accent-quiz)" flipped={flipped} onFlip={setFlipped} lang={langId} autoPlay={autoPlay} />
        {!flipped ? (
          <Button variant="secondary" icon={<Icon name="review" size={16} />} onClick={() => setFlipped(true)}>Flip to check</Button>
        ) : (
          <div style={{ display: 'flex', gap: 'var(--space-5)', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
            <Button accent="danger" variant="secondary" icon={<Icon name="review" size={16} />} onClick={() => grade(false)}>Needs practice</Button>
            <Button accent="practice" icon={<Icon name="check" size={16} />} onClick={() => grade(true)}>{practice ? 'I remembered it' : `I remembered it · +${xpPerCard}`}</Button>
          </div>
        )}
        {Toggle && audioAvailable && <Toggle checked={autoPlay} onChange={setAutoPlay} label="Play sound on flip" />}
      </Card>
    </div>
  );
}
window.ReviewSession = ReviewSession;
