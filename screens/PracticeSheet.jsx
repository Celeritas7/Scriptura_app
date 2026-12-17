// PracticeSheet — a printable worksheet grouped by unit. One writable cell per
// character: a faint "ghost" glyph to trace (toggle), a romanized prompt (no
// answer shown), a canvas to write on, a Check button that scores the trace
// against the real glyph. Attempt results are kept separate from the learner's
// review progress; the persisted rating values still use the existing SRS API.

// Input hygiene (shared with DrawCanvas via window.__scripturaPenSeen): once a
// pen has been seen anywhere in the app, touch is rejected outright — a resting
// palm fires pointerdown and used to commit a one-point stroke, which redraw()
// rendered as a 4px filled dot. Before any pen is seen, touch is still allowed
// (finger writing) but a large contact patch is treated as palm, not ink.
const INK = '#1a1a25';
function acceptPointer(e) {
  if (e.pointerType === 'pen') { window.__scripturaPenSeen = true; return true; }
  if (!e.pointerType || e.pointerType === 'mouse') return true;
  if (window.__scripturaPenSeen) return false;
  return !((e.width || 0) > 35 || (e.height || 0) > 35);
}
// only pen/mouse may leave a deliberate dot; a stray one-point touch renders nothing
const mayDot = (e) => e.pointerType === 'pen' || !e.pointerType || e.pointerType === 'mouse';

// A saved drawing cannot be submitted twice. Only stroke data participates in
// the fingerprint; repaint bookkeeping must not make the same ink a new attempt.
window.ScripturaSheetSession = {
  hasInk(strokes) { return (strokes || []).some((s) => s.pts.length > 1 || (s.dot && s.pts.length === 1)); },
  fingerprint(strokes) {
    const value = JSON.stringify((strokes || []).map((s) => s.pts));
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return `${value.length}:${hash >>> 0}`;
  },
  journalKey(langId) { return `scriptura.sheetSave.v1.${langId}`; },
  writeRaw(key, value) {
    try {
      if (localStorage.getItem(key) === value) return true;
      if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
      return localStorage.getItem(key) === value;
    } catch (e) { return false; }
  },
  readJournal(langId) {
    try {
      const value = JSON.parse(localStorage.getItem(this.journalKey(langId)) || 'null');
      const keys = [`scriptura.srs.${langId}`, `scriptura.stats.${langId}`, `scriptura.savedInk.${langId}`, `scriptura.sheet.${langId}`];
      if (!value || value.version !== 1 || value.langId !== langId || !value.pass || !Array.isArray(value.entries) || value.entries.length !== keys.length) return null;
      if (!value.entries.every((entry, i) => entry.key === keys[i] && (entry.before === null || typeof entry.before === 'string') && (entry.after === null || typeof entry.after === 'string'))) return null;
      return value;
    } catch (e) { return null; }
  },
  prepare(langId, pass, scores, fingerprints) {
    const SRS = window.ScripturaSRS, stats = window.ProgressStore;
    const srsKey = SRS.key(langId), statsKey = stats.key(langId);
    const srsBefore = localStorage.getItem(srsKey), statsBefore = localStorage.getItem(statsKey);
    // Reuse the existing grading rules without invoking their lossy persistence
    // wrappers or queuing a cloud write before the whole pass is durable.
    const scheduleModel = Object.create(SRS);
    scheduleModel.load = () => JSON.parse(srsBefore || '{}');
    scheduleModel.save = () => {};
    scheduleModel.markActive = () => {};
    const statsModel = Object.create(stats);
    statsModel.load = () => JSON.parse(statsBefore || '{}');
    statsModel.save = () => {};
    const entries = [
      { key: srsKey, before: srsBefore, after: JSON.stringify(scheduleModel.recordPass(langId, pass, scores)) },
      { key: statsKey, before: statsBefore, after: JSON.stringify(statsModel.recordRated(langId, pass)) },
      { key: `scriptura.savedInk.${langId}`, before: localStorage.getItem(`scriptura.savedInk.${langId}`), after: JSON.stringify(fingerprints) },
      { key: `scriptura.sheet.${langId}`, before: localStorage.getItem(`scriptura.sheet.${langId}`), after: null },
    ];
    return { version: 1, langId, pass: { ...pass }, entries };
  },
  commit(journal) {
    const key = this.journalKey(journal.langId);
    let previous;
    try {
      previous = journal.entries.map((entry) => localStorage.getItem(entry.key));
      // A journal can be resumed after an interrupted write, but must never
      // overwrite unrelated newer progress from another tab or activity.
      if (journal.entries.some((entry, i) => previous[i] !== entry.before && previous[i] !== entry.after)) return { ok: false, conflict: true };
    } catch (e) { return { ok: false }; }
    if (!this.writeRaw(key, JSON.stringify(journal))) return { ok: false };
    for (const entry of journal.entries) {
      if (this.writeRaw(entry.key, entry.after)) continue;
      // setItem itself is atomic. Restore every successfully written key and
      // verify the original bytes; keep the journal if recovery is incomplete.
      const restored = journal.entries.map((item, i) => this.writeRaw(item.key, previous[i])).every(Boolean);
      if (restored && previous.every((value, i) => value === journal.entries[i].before)) this.writeRaw(key, null);
      return { ok: false };
    }
    // Cleanup is part of the commit: a leftover journal remains retryable and
    // replays these exact snapshots instead of awarding the grade a second time.
    if (!this.writeRaw(key, null)) return { ok: false };
    return { ok: true };
  },
};

function SheetCell({ idx, item, font, showGhost, status, attempt, savedAttempt, accent, onCycle, big, inkStore, rev, locked, frozen, onScore, onInk, checkers }) {
  const canvasRef = React.useRef(null);
  const cellRef = React.useRef(null);
  const fitRef = React.useRef(null);
  const ctxRef = React.useRef(null);
  const dprRef = React.useRef(1);
  const drawing = React.useRef(false);
  const activeId = React.useRef(null); // pointer that owns the in-flight stroke
  // strokes live in the parent's inkStore (keyed by global char index) so the
  // grid cell and its focus-mode twin show the same ink
  const strokes = React.useRef(null);
  if (inkStore) strokes.current = inkStore[idx] || (inkStore[idx] = []); else if (!strokes.current) strokes.current = [];
  const raf = React.useRef(0);

  const getCtx = () => {
    if (!ctxRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.fillStyle = INK;
      ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0); // draw in CSS px, store at device px
      ctxRef.current = ctx;
    }
    return ctxRef.current;
  };

  // Ink is stored in a cell-independent frame: origin at the cell centre, unit =
  // the cell's shorter side. The grid cell and its focus-mode twin are very
  // different sizes and aspect ratios, so raw CSS px drawn in focus mode landed
  // outside the small grid canvas and looked like it had vanished on exit.
  // Normalising keeps the glyph centred and scaled to whichever cell shows it.
  const frame = () => {
    const cv = canvasRef.current, dpr = dprRef.current || 1;
    const w = cv ? cv.width / dpr : 1, h = cv ? cv.height / dpr : 1;
    return { cx: w / 2, cy: h / 2, s: Math.max(1, Math.min(w, h)), w, h };
  };
  const toPx = (p, f) => ({ x: f.cx + p.x * f.s, y: f.cy + p.y * f.s, w: Math.max(1.6, (p.w || 0.02) * f.s) });

  // draw only the segments added since the last flush
  const paint = (ctx, s) => {
    const f = frame();
    const pts = s.pts;
    if (pts.length === 1) {
      if (s.dot && !s.dotDrawn) { const p = toPx(pts[0], f); ctx.beginPath(); ctx.arc(p.x, p.y, p.w / 2, 0, Math.PI * 2); ctx.fill(); s.dotDrawn = true; }
      return;
    }
    for (let i = Math.max(1, (s.drawnUpTo || 0) + 1); i < pts.length; i++) {
      const a = toPx(pts[i - 1], f), b = toPx(pts[i], f);
      ctx.lineWidth = b.w;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    s.drawnUpTo = pts.length - 1;
  };

  // full repaint — reserved for clear / undo / resize, never for pointermove
  const redraw = React.useCallback(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = getCtx(); if (!ctx) return;
    ctx.clearRect(0, 0, cv.width / dprRef.current, cv.height / dprRef.current);
    for (const s of strokes.current) { s.drawnUpTo = 0; s.dotDrawn = false; paint(ctx, s); }
  }, []);

  // Back the canvas with devicePixelRatio pixels so strokes are crisp on retina /
  // Android panels, and re-fit whenever the cell resizes (focus mode, rotation,
  // breakpoint change) or the window moves to a screen with a different DPR.
  React.useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const fit = () => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (cv.width === w && cv.height === h && dprRef.current === dpr) return;
      cv.width = w; cv.height = h; dprRef.current = dpr;
      ctxRef.current = null; // resizing a canvas resets its context state
      redraw();
    };
    fit();
    fitRef.current = fit;
    let ro = null;
    // observe the cell wrapper, not the canvas: ResizeObserver does not report
    // box changes for replaced elements like <canvas> in every engine. RO is a
    // best-effort trigger only — start() re-fits on pointerdown, which is the
    // guarantee that the backing store is right at the moment ink is laid down.
    if (window.ResizeObserver && cellRef.current) { ro = new ResizeObserver(fit); ro.observe(cellRef.current); }
    window.addEventListener('resize', fit);
    return () => { fitRef.current = null; if (ro) ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [redraw, big]);
  // parent bumps rev when ink may have changed elsewhere (focus-mode exit, save)
  React.useEffect(() => { redraw(); }, [redraw, rev]);

  const flush = () => {
    raf.current = 0;
    const ctx = getCtx(); if (!ctx) return;
    const s = strokes.current[strokes.current.length - 1];
    if (s) paint(ctx, s);
  };
  const schedule = () => { if (!raf.current) raf.current = requestAnimationFrame(flush); };
  React.useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const pos = (e) => {
    const cv = canvasRef.current;
    const r = cv.getBoundingClientRect();
    const px = (e.pressure && e.pressure > 0 && e.pointerType === 'pen') ? 2 + e.pressure * 6 : 4;
    const f = frame();
    // normalised frame (see frame()); round to keep the persisted log small
    const q = (n) => Math.round(n * 1000) / 1000;
    return { x: q((e.clientX - r.left - f.cx) / f.s), y: q((e.clientY - r.top - f.cy) / f.s), w: q(px / f.s) };
  };
  const start = (e) => {
    if (e.button && e.button !== 0) return;
    if (!acceptPointer(e)) return; // palm / stray touch — no preventDefault, no stroke
    e.preventDefault();
    if (fitRef.current) fitRef.current(); // layout may have changed since the last refit
    try { canvasRef.current.setPointerCapture(e.pointerId); } catch (err) {}
    drawing.current = true; activeId.current = e.pointerId;
    strokes.current.push({ pts: [pos(e)], dot: mayDot(e), drawnUpTo: 0, dotDrawn: false });
  };
  const move = (e) => {
    if (!drawing.current || e.pointerId !== activeId.current) return;
    if (!acceptPointer(e)) return;
    e.preventDefault();
    const evs = (e.nativeEvent && e.nativeEvent.getCoalescedEvents) ? e.nativeEvent.getCoalescedEvents() : null;
    const s = strokes.current[strokes.current.length - 1]; if (!s) return;
    if (evs && evs.length) evs.forEach((ce) => s.pts.push(pos(ce))); else s.pts.push(pos(e));
    schedule();
  };
  const end = (e) => {
    if (!drawing.current || e.pointerId !== activeId.current) return; // palm lifting mid-glyph
    drawing.current = false; activeId.current = null;
    try { canvasRef.current.releasePointerCapture(e.pointerId); } catch (err) {}
    // finish the visible stroke before any bookkeeping
    const ctx = getCtx(); const s = strokes.current[strokes.current.length - 1];
    if (ctx && s) paint(ctx, s);
    setFb(null);
    // Re-render the sheet only when this cell's controls change: its first ink
    // (the tools appear) or new ink on a saved attempt (it becomes checkable).
    // Every other stroke stays on this canvas, so writing never waits on React.
    const inked = window.ScripturaSheetSession.hasInk(strokes.current);
    if (onInk) onInk(idx, false, inked !== renderedInk.current || !!savedAttempt);
  };

  // one finger draws, two fingers scroll (see DrawCanvas.jsx for rationale)
  React.useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const onTS = (e) => {
      if (e.touches.length > 1 && drawing.current) { drawing.current = false; activeId.current = null; strokes.current.pop(); redraw(); }
    };
    const onTM = (e) => { if (e.touches.length === 1 && drawing.current) e.preventDefault(); };
    cv.addEventListener('touchstart', onTS, { passive: true });
    cv.addEventListener('touchmove', onTM, { passive: false });
    return () => { cv.removeEventListener('touchstart', onTS); cv.removeEventListener('touchmove', onTM); };
  }, [redraw]);
  const clear = (e) => { e.stopPropagation(); if (frozen) return; strokes.current.length = 0; redraw(); setFb(null); if (onInk) onInk(idx, true); };

  // --- trace feedback: score the ink against the real glyph, then self-grade ---
  const [fb, setFb] = React.useState(null);
  const Trace = window.ScripturaTrace;
  // silent=true is the Check-all path: an empty cell is skipped quietly instead
  // of showing "Write the character first" on every blank cell of the sheet.
  // Returns 'mastered' | 'learning' | null so the caller can tally the pass.
  const runCheck = (silent) => {
    if (frozen) return null;
    const cvEl = canvasRef.current;
    if (!Trace || !cvEl) return null;
    // scorer wants CSS px in a w×h box — convert out of the normalised frame
    const f = frame();
    const px = strokes.current.map((s) => ({ pts: s.pts.map((p) => toPx(p, f)) }));
    const res = Trace.score(px, item.char, font, f.w, f.h);
    if (!res) { if (!silent) setFb({ score: null, hint: 'Write the character first.', verdict: 'none' }); return null; }
    if (onScore && onScore(idx, res) === false) {
      if (!silent) setFb({ score: null, hint: 'This attempt is saved. Clear the cell or write again for a new attempt.', verdict: 'none' });
      return null;
    }
    setFb(res);
    return res.verdict === 'good' ? 'mastered' : 'learning';
  };
  const check = (e) => { e.stopPropagation(); runCheck(false); };
  // register with the sheet so Check all can reach this cell; focus-mode twins
  // register under their own key so a focus Check all scores only that row
  const runRef = React.useRef(runCheck); runRef.current = runCheck;
  React.useEffect(() => {
    if (!checkers) return;
    const key = (big ? 'f' : 'g') + idx, fn = (silent) => runRef.current(silent);
    checkers[key] = fn;
    return () => { if (checkers[key] === fn) delete checkers[key]; };
  }, [checkers, idx, big]);
  React.useEffect(() => { setFb(null); }, [rev]);

  const SRS = window.ScripturaSRS;
  const st = (SRS && SRS.STATES[status || 'new']) || { label: 'New' };
  const state = attempt || 'new';
  const attemptLabel = state === 'mastered' ? 'Correct' : state === 'learning' ? 'Try again' : 'Not checked';
  const hasInk = window.ScripturaSheetSession.hasInk(strokes.current);
  const renderedInk = React.useRef(hasInk); renderedInk.current = hasInk;
  // A blank cell shows only the sound to write; its tools appear once there is
  // ink (or a result to show), so the sheet reads as a clean worksheet.
  const showTools = hasInk || !!fb;
  const showAttempt = hasInk || state !== 'new';
  const bg = state === 'mastered' ? 'color-mix(in oklab, var(--cell-complete) 45%, #fff)'
           : state === 'learning' ? 'color-mix(in oklab, var(--cell-incorrect) 40%, #fff)'
           : 'var(--cell-empty)';

  return (
    <div ref={cellRef} className={'sheet-cell' + (big ? ' sheet-cell-focus' : '')} style={{ position: 'relative', background: bg, borderRight: '1px solid #d2d2de',
                  borderBottom: '1px solid #d2d2de', overflow: 'hidden' }}>
      {/* romanized prompt only — the character itself is hidden (no answer).
          Dark ink, not the unit accent: these cells are light/tinted paper, so
          an 11px accent-coloured label failed contrast on every tint. The
          accent lives in the left rule instead. */}
      <div style={{ position: 'absolute', top: 6, left: 8, zIndex: 3, display: 'flex', alignItems: 'center', gap: 5,
                    fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'lowercase',
                    color: '#23232f', fontFamily: 'var(--font-ui)' }}>
        <span aria-hidden="true" style={{ width: 3, height: '0.85em', borderRadius: 2, background: accent, flexShrink: 0 }} />
        <span title={`Review status: ${st.label}`}>{item.roman}</span>
      </div>
      {showGhost && (
        <div className="sheet-ghost" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: font, fontSize: big ? 'min(22vh, 9rem)' : undefined, color: 'rgba(150,150,165,0.28)', pointerEvents: 'none', userSelect: 'none' }}>{item.char}</div>
      )}
      <canvas ref={canvasRef} aria-label={`Write ${item.roman}`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'pan-x pan-y pinch-zoom', userSelect: 'none', WebkitUserSelect: 'none', zIndex: 2, pointerEvents: locked || frozen ? 'none' : 'auto' }}
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
      {/* Score badge + tools share ONE bottom-anchored flex column, so the badge
          always sits a gap above the buttons whatever height they take (26px on
          a precise pointer, 44px on touch and in focus mode). */}
      <div className="sheet-foot sheet-noprint" style={{ position: 'absolute', left: 6, right: 6, bottom: 6, zIndex: 4,
                    display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' }}>
        {fb && (
          <div onClick={(e) => e.stopPropagation()}
            style={{ alignSelf: 'stretch', padding: '5px 7px', borderRadius: 6, pointerEvents: 'auto',
                     background: 'rgba(255,255,255,0.96)', border: `1px solid ${Trace ? Trace.color(fb.score) : '#ccc'}`,
                     fontFamily: 'var(--font-ui)', textAlign: 'left' }}>
            {fb.score != null && (
              <div style={{ fontSize: 13, fontWeight: 700, color: Trace.color(fb.score), fontVariantNumeric: 'tabular-nums' }}>{fb.score}% match</div>
            )}
            <div style={{ fontSize: 10, color: '#3a3a48', lineHeight: 1.3, textWrap: 'pretty' }}>{fb.hint}</div>
          </div>
        )}
        {showTools && <div className="sheet-tools" style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
          <button type="button" onClick={clear} title="Clear handwriting and this attempt" aria-label={`Clear ${item.roman} handwriting and attempt`} className="sheet-clear" disabled={frozen}
            style={{ borderRadius: 6, cursor: 'pointer', background: 'rgba(255,255,255,0.92)', border: '1px solid #c9c9d6',
                     color: '#3a3a48', fontSize: 13, lineHeight: 1, display: 'grid', placeItems: 'center' }}>↺</button>
          <button type="button" onClick={check} title="Check my trace" className="sheet-check" disabled={!hasInk || savedAttempt || frozen}
            style={{ borderRadius: 6, cursor: 'pointer', background: 'rgba(255,255,255,0.94)', border: '1px solid #c9c9d6',
                     color: '#23232f', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-ui)',
                     display: 'grid', placeItems: 'center', opacity: !hasInk || savedAttempt ? 0.5 : 1 }}>Check</button>
          {savedAttempt && <span style={{ fontSize: 10, color: '#3a3a48' }}>Saved</span>}
        </div>}
      </div>
      {/* These are the current attempt's labels, not long-term mastery. */}
      {showAttempt && <button type="button" onClick={(e) => { e.stopPropagation(); onCycle(idx); }} title={savedAttempt ? 'This attempt has already been saved' : `${attemptLabel} — tap to set this attempt's result`} aria-label={`${item.roman} attempt: ${attemptLabel}`} disabled={savedAttempt || frozen}
        className="sheet-attempt"
        style={{ position: 'absolute', top: 6, right: 6, zIndex: 4, borderRadius: 6, cursor: 'pointer',
                 display: 'grid', placeItems: 'center', minHeight: 32, padding: '4px 6px', fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-ui)',
                 border: '1px solid #b9b9c6', color: '#23232f',
                 background: state === 'mastered' ? '#d1fae5' : state === 'learning' ? '#ffedd5' : 'rgba(255,255,255,0.9)' }}>
        {attemptLabel}
      </button>}
    </div>
  );
}

function PracticeSheet({ lang, theme, onSaved }) {
  const { Card, Toggle, Button } = window.ScripturaDesignSystem_72b484;
  const SRS = window.ScripturaSRS;
  const Session = window.ScripturaSheetSession;
  const T = theme || { color: '#f59e0b', color2: '#d97706' };
  const storeKey = `scriptura.sheet.${lang.id}`;
  const inkKey = `scriptura.ink.${lang.id}`;
  const savedInkKey = `scriptura.savedInk.${lang.id}`;
  const readObject = (key) => {
    try { const value = JSON.parse(localStorage.getItem(key) || '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
    catch (e) { return {}; }
  };
  const writeObject = (key, value) => {
    try { return Session.writeRaw(key, Object.keys(value).length ? JSON.stringify(value) : null); }
    catch (e) { return false; }
  };
  const loadInk = (key) => {
    const raw = readObject(key), out = {};
    Object.keys(raw).forEach((idx) => {
      if (!Array.isArray(raw[idx])) return;
      out[idx] = raw[idx].filter(Array.isArray).map((points) => {
        const pts = points.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
        return { pts, dot: pts.length === 1, drawnUpTo: 0, dotDrawn: false };
      });
    });
    return out;
  };
  const [showGhost, setShowGhost] = React.useState(false);
  const [focusRow, setFocusRow] = React.useState(null);
  const focusDialog = React.useRef(null);
  const [viewportWidth, setViewportWidth] = React.useState(window.innerWidth || 1200);
  const [penOn, setPenOn] = React.useState(true);
  const [saved, setSaved] = React.useState('');
  const [saveCount, setSaveCount] = React.useState(0);
  const [isSaving, setIsSaving] = React.useState(false);
  const saving = React.useRef(false);
  const saveGeneration = React.useRef(0);
  const [autoGrade, setAutoGradeRaw] = React.useState(() => { try { return localStorage.getItem('scriptura.autoGrade') !== '0'; } catch (e) { return true; } });
  const setAutoGrade = (v) => { setAutoGradeRaw(v); try { localStorage.setItem('scriptura.autoGrade', v ? '1' : '0'); } catch (e) {} };
  const inkStore = React.useRef(null);
  if (!inkStore.current) inkStore.current = loadInk(inkKey);
  const savedInk = React.useRef(readObject(savedInkKey));
  const pendingSave = React.useRef(Session.readJournal(lang.id));
  const [inkRev, setInkRev] = React.useState(0);
  const [, setInkVersion] = React.useState(0);
  const [marks, setMarks] = React.useState(() => pendingSave.current ? pendingSave.current.pass : readObject(storeKey));
  const marksRef = React.useRef(marks);
  const scores = React.useRef({});
  const [srsRev, setSrsRev] = React.useState(0);
  const [checkSum, setCheckSum] = React.useState(null);
  const checkers = React.useRef({}).current;
  const [armed, setArmed] = React.useState(null);
  const armTimer = React.useRef(0);
  React.useEffect(() => () => clearTimeout(armTimer.current), []);

  // Save at the end of each stroke. There is no delayed write to lose when the
  // learner switches screens immediately after writing. Each cell's JSON is
  // cached, so a stroke re-encodes only its own cell: re-encoding a full sheet
  // on every pen lift was most of the main-thread time between strokes. The
  // stored value is byte-for-byte what JSON.stringify of the whole map gives.
  const inkJson = React.useRef({});
  const persistInk = (changedIdx) => {
    const cache = inkJson.current, parts = [];
    if (changedIdx == null) inkJson.current = {};
    else delete cache[changedIdx];
    Object.keys(inkStore.current).forEach((idx) => {
      const strokes = inkStore.current[idx];
      if (!strokes || !strokes.length) { delete inkJson.current[idx]; return; }
      if (inkJson.current[idx] == null) inkJson.current[idx] = JSON.stringify(strokes.map((s) => s.pts));
      parts.push(JSON.stringify(String(idx)) + ':' + inkJson.current[idx]);
    });
    return Session.writeRaw(inkKey, parts.length ? '{' + parts.join(',') + '}' : null);
  };
  const updateMarks = (next) => {
    marksRef.current = next;
    setMarks(next);
    return writeObject(storeKey, next);
  };
  const savedAttempt = (idx) => savedInk.current[idx] === Session.fingerprint(inkStore.current[idx]);
  const setMark = (idx, state) => {
    const next = { ...marksRef.current };
    if (!state || state === 'new') delete next[idx]; else next[idx] = state;
    setSaved(updateMarks(next) ? '' : 'storage-error');
  };
  // visibleChange: the cell's controls differ after this stroke (see SheetCell).
  // A plain extra stroke changes nothing the sheet shows, so it skips the
  // re-render; a cleared cell or one with a result always refreshes.
  const onInk = (idx, cleared, visibleChange = true) => {
    delete scores.current[idx];
    if (cleared) { delete savedInk.current[idx]; writeObject(savedInkKey, savedInk.current); }
    if (marksRef.current[idx]) setMark(idx, null);
    setCheckSum(null);
    if (cleared || visibleChange) setInkVersion((v) => v + 1);
    // a later successful write clears an earlier storage warning (no re-render otherwise)
    if (!persistInk(idx)) setSaved('storage-error'); else setSaved((v) => (v === 'storage-error' ? '' : v));
  };
  const cycle = (idx) => {
    if (pendingSave.current || savedAttempt(idx)) return;
    const current = marksRef.current[idx];
    setMark(idx, current === 'learning' ? 'mastered' : current === 'mastered' ? null : 'learning');
  };
  const onScore = (idx, res) => {
    if (pendingSave.current || savedAttempt(idx)) return false;
    scores.current[idx] = res.score;
    if (autoGrade) setMark(idx, res.verdict === 'good' ? 'mastered' : 'learning');
    return true;
  };
  const checkAll = (scope) => {
    const prefix = scope === 'focus' ? 'f' : 'g';
    const tally = { scope, mastered: 0, learning: 0, skipped: 0 };
    Object.keys(checkers).filter((k) => k[0] === prefix).forEach((k) => {
      const result = checkers[k](true);
      if (result) tally[result]++; else tally.skipped++;
    });
    setCheckSum(tally);
  };
  const startFresh = (scope, idxs) => {
    if (pendingSave.current) return;
    if (armed !== scope) {
      setArmed(scope); clearTimeout(armTimer.current);
      armTimer.current = setTimeout(() => setArmed(null), 4000);
      return;
    }
    clearTimeout(armTimer.current); setArmed(null);
    const indices = idxs || lang.allChars.map((_, i) => i);
    const next = { ...marksRef.current };
    indices.forEach((idx) => {
      if (inkStore.current[idx]) inkStore.current[idx].length = 0;
      delete scores.current[idx]; delete savedInk.current[idx]; delete next[idx];
    });
    const retained = [updateMarks(next), writeObject(savedInkKey, savedInk.current), persistInk()].every(Boolean);
    setSaved(retained ? '' : 'storage-error'); setCheckSum(null); setInkRev((r) => r + 1);
  };

  React.useEffect(() => {
    saveGeneration.current++;
    if (SRS) SRS.migrateFrom(lang.id, window.ProgressStore.load(lang.id));
    setSrsRev((r) => r + 1);
    const fresh = loadInk(inkKey);
    inkJson.current = {}; // the cached encodings belonged to the previous script
    Object.keys(inkStore.current).forEach((idx) => { inkStore.current[idx].length = 0; });
    Object.keys(fresh).forEach((idx) => {
      if (!inkStore.current[idx]) inkStore.current[idx] = [];
      inkStore.current[idx].push(...fresh[idx]);
    });
    savedInk.current = readObject(savedInkKey);
    pendingSave.current = Session.readJournal(lang.id);
    const next = pendingSave.current ? pendingSave.current.pass : readObject(storeKey); marksRef.current = next; setMarks(next);
    scores.current = {}; setSaved(pendingSave.current ? 'save-error' : ''); setCheckSum(null); setFocusRow(null);
    setInkRev((r) => r + 1);
  }, [lang.id]);
  const srsMap = React.useMemo(() => SRS ? SRS.load(lang.id) : {}, [lang.id, srsRev]);
  const srs = React.useMemo(() => SRS ? SRS.summary(lang.id, lang.allChars.length) : null, [lang.id, srsRev]);
  const nextDue = React.useMemo(() => SRS ? SRS.nextDue(lang.id, lang.allChars.length) : null, [lang.id, srsRev]);
  const stateOf = (idx) => SRS ? SRS.mastery(srsMap[idx]) : 'new';

  const saveResults = async () => {
    if (saving.current) return;
    const pass = pendingSave.current ? pendingSave.current.pass : {};
    if (!pendingSave.current) Object.keys(marksRef.current).forEach((idx) => {
        const value = marksRef.current[idx];
        if (lang.allChars[idx] && (value === 'learning' || value === 'mastered') && !savedAttempt(idx)) pass[idx] = value;
      });
    const count = Object.keys(pass).length;
    if (!count) return;
    saving.current = true;
    setIsSaving(true);
    const generation = saveGeneration.current;
    let committed;
    try {
      if (!pendingSave.current) {
        // Retain the draft first. If storage is full or disabled, the visible
        // ratings remain editable and no progress record is changed.
        if (!persistInk() || !writeObject(storeKey, marksRef.current)) throw new Error('Draft storage unavailable');
        const fingerprints = { ...savedInk.current };
        Object.keys(pass).forEach((idx) => { fingerprints[idx] = Session.fingerprint(inkStore.current[idx]); });
        pendingSave.current = Session.prepare(lang.id, pass, scores.current, fingerprints);
      }
      committed = Session.commit(pendingSave.current);
    } catch (e) { committed = { ok: false }; }
    if (!committed.ok) {
      saving.current = false; setIsSaving(false);
      setSaved(committed.conflict ? 'save-conflict' : 'save-error');
      return;
    }
    pendingSave.current = null;
    savedInk.current = readObject(savedInkKey);
    marksRef.current = {}; setMarks({}); scores.current = {};
    if (SRS) SRS.markActive();
    setSaveCount(count); setSaved('saving'); setCheckSum(null);
    setInkRev((r) => r + 1); setSrsRev((r) => r + 1);
    const cloud = window.ScripturaCloud;
    const signedIn = !!(cloud && cloud.userId && cloud.userId());
    let synced = false;
    try {
      if (signedIn && cloud.isConfigured()) {
        const stats = window.ProgressStore.load(lang.id);
        const result = await cloud.saveStats(lang.id, stats, (i) => lang.allChars[i] && lang.allChars[i].char);
        const scheduleSaved = cloud.pushSrs ? await cloud.pushSrs(lang.id) : { ok: false };
        synced = !!(result && result.ok && scheduleSaved && scheduleSaved.ok);
      }
    } catch (e) { synced = false; }
    finally { saving.current = false; setIsSaving(false); }
    if (generation !== saveGeneration.current) return;
    setSaved(synced ? 'synced' : signedIn ? 'pending' : 'local');
    if (onSaved) onSaved(synced ? 'on' : signedIn ? 'error' : 'off');
  };

  const total = lang.allChars.length;
  const counts = { new: 0, learning: 0, mastered: 0 };
  for (let i = 0; i < total; i++) counts[stateOf(i)]++;
  const rated = pendingSave.current ? Object.keys(pendingSave.current.pass).length : Object.keys(marks).filter((idx) => lang.allChars[idx] && (marks[idx] === 'learning' || marks[idx] === 'mastered') && !savedAttempt(idx)).length;
  const hasUnsubmittedInk = !pendingSave.current && lang.allChars.some((_, idx) => Session.hasInk(inkStore.current[idx]) && !savedAttempt(idx));
  const pct = total ? Math.round((counts.mastered / total) * 100) : 0;
  let offset = 0;
  const blocks = lang.units.map((unit) => { const start = offset; offset += unit.chars.length; return { unit, start }; });
  // One square at a time on a phone; three on tablets, five on wide screens.
  const columns = viewportWidth <= 600 ? 1 : viewportWidth <= 1000 ? 3 : 5;
  const rows = [];
  blocks.forEach(({ unit, start }) => {
    const original = unit.slots || unit.chars.map((_, i) => i);
    const slots = columns === 1 ? original.filter((i) => i != null) : original;
    for (let i = 0; i < slots.length; i += columns) rows.push({ unit, start, slots: slots.slice(i, i + columns) });
  });
  React.useEffect(() => {
    const resize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  React.useEffect(() => { setFocusRow(null); setInkRev((r) => r + 1); }, [columns]);
  const inFocus = focusRow != null && rows[focusRow];
  const focusOpen = !!inFocus;
  React.useEffect(() => {
    if (!focusOpen) return;
    const previous = document.activeElement;
    if (focusDialog.current) focusDialog.current.focus();
    return () => { if (previous && previous.isConnected && previous.focus) previous.focus(); };
  }, [focusOpen]);
  const exitFocus = () => { setFocusRow(null); setInkRev((r) => r + 1); };
  const trapFocus = (event) => {
    if (event.key !== 'Tab' || !focusDialog.current) return;
    const controls = [...focusDialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex="0"]')];
    const first = controls[0], last = controls[controls.length - 1];
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && (document.activeElement === first || document.activeElement === focusDialog.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || document.activeElement === focusDialog.current)) { event.preventDefault(); first.focus(); }
  };
  const step = React.useCallback((d) => {
    setCheckSum(null);
    setFocusRow((i) => i == null ? i : Math.min(rows.length - 1, Math.max(0, i + d)));
  }, [rows.length]);
  React.useEffect(() => {
    if (focusRow == null) return;
    const onKey = (e) => {
      if (/input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === 'Escape') exitFocus();
      else if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey) setShowGhost((v) => !v);
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [focusRow, step]);

  const savedMessage = saved === 'saving' ? `Saved ${saveCount} ${saveCount === 1 ? 'result' : 'results'} on this device · syncing…`
    : saved === 'synced' ? `Saved ${saveCount} ${saveCount === 1 ? 'result' : 'results'} to your account`
    : saved === 'local' ? `Saved ${saveCount} ${saveCount === 1 ? 'result' : 'results'} on this device`
    : saved === 'pending' ? `Saved ${saveCount} ${saveCount === 1 ? 'result' : 'results'} on this device · account sync pending`
    : saved === 'save-error' ? 'Could not save your results. Your checked attempt is kept here. Keep this page open and retry save.'
    : saved === 'save-conflict' ? 'Progress changed in another session. Your checked attempt is kept; this save has not replaced newer progress.'
    : saved === 'storage-error' ? 'This browser could not keep the latest handwriting or ratings. Keep this page open to finish.' : '';
  const resultSummary = (scope) => checkSum && checkSum.scope === scope && (
    <div role="status" style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)' }}>
      {checkSum.mastered + checkSum.learning === 0 ? 'No new handwriting to check. Blank and saved attempts are skipped.'
        : `${checkSum.mastered} correct · ${checkSum.learning} to try again${autoGrade ? '' : ' · set each attempt result to save it'}`}
    </div>
  );
  const saveButton = <Button accent="practice" size="sm" style={{ minHeight: 44 }} onClick={saveResults} disabled={!rated || isSaving}>{isSaving ? 'Saving…' : saved === 'save-error' || pendingSave.current ? 'Retry save' : rated ? `Save ${rated} ${rated === 1 ? 'result' : 'results'}` : 'Save results'}</Button>;

  return (
    <Card className="practice-sheet" style={{ padding: 0, overflow: 'visible' }}>
      <style>{`
        .practice-sheet .sheet-attempt { min-height: 44px !important; }
        .practice-focus-grid .sheet-cell, .practice-focus-grid .sheet-blank { min-height: 0; aspect-ratio: 1 / 1; }
        .practice-focus-grid .sheet-clear { opacity: 1; width: 44px; height: 44px; font-size: 18px; }
        .practice-focus-grid .sheet-check { height: 44px; padding: 0 12px; font-size: 13px; }
        .practice-save-bar { bottom: 0; }
        @media (max-width: 900px) { .practice-save-bar { bottom: calc(70px + env(safe-area-inset-bottom)); } }
        @media print { .practice-sheet { overflow: hidden !important; } }
      `}</style>
      <div className="sheet-noprint" style={{ padding: 'var(--space-6)', borderRadius: 'inherit', backgroundImage: `radial-gradient(ellipse at 100% 0%, ${T.color}26 0%, transparent 60%)` }}>
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fs-lg)' }}><window.Icon name="sheet" size={20} style={{ color: T.color }} /> {lang.name} practice sheet</h2>
        <p style={{ fontSize: 'var(--fs-small)', color: 'var(--text-secondary)', margin: '8px 0 16px' }}>Write from the sound, check your attempt, then save its result. Correct attempts build review progress over time.</p>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-5)' }}>
          <Toggle checked={showGhost} onChange={setShowGhost} label="Show tracing guide" />
          <Button variant="secondary" size="sm" style={{ minHeight: 44 }} icon={<window.Icon name="focus" size={16} />} onClick={() => setFocusRow(0)}>Focus mode</Button>
          <details style={{ fontSize: 'var(--fs-small)' }}>
            <summary style={{ minHeight: 44, display: 'list-item', alignContent: 'center', cursor: 'pointer' }}>Practice options</summary>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, padding: '12px 0' }}>
              <Toggle checked={autoGrade} onChange={setAutoGrade} label="Set result when I check" />
              <Button variant="secondary" size="sm" style={{ minHeight: 44 }} icon={<window.Icon name="printer" size={16} />} onClick={() => window.print()}>Print worksheet</Button>
              <Button variant="secondary" size="sm" disabled={!!pendingSave.current} style={{ minHeight: 44, color: armed === 'grid' ? 'var(--error)' : undefined }} onClick={() => startFresh('grid')}>{armed === 'grid' ? 'Confirm start fresh' : 'Start fresh'}</Button>
              <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--fs-hint)' }}>Start fresh clears handwriting and unsaved results. Saved progress stays.</span>
            </div>
          </details>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)', marginTop: 'var(--space-5)' }}>
          <div style={{ flex: '1 1 120px', height: 8, borderRadius: 'var(--radius-full)', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${pct}%`, background: `linear-gradient(135deg, ${T.color}, ${T.color2})` }} /></div>
          <span style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)' }}>Review progress: {counts.mastered} mastered · {counts.learning} learning · {counts.new} new</span>
        </div>
        {srs && <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 'var(--fs-hint)' }}>{srs.due} due for review{nextDue ? ` · next review ${nextDue}` : ''}</div>}
        <div className="scroll-hint" style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 'var(--fs-hint)' }}>One finger writes · two fingers scroll · use Scroll mode below</div>
      </div>

      <div id="sheetPrintArea">
        {blocks.map(({ unit, start }) => {
          const accent = `var(--accent-${unit.accent})`;
          const mastered = unit.chars.filter((_, i) => stateOf(start + i) === 'mastered').length;
          return <div key={unit.id} className="sheet-unit">
            <div className="sheet-unit-head" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: '0.5rem var(--space-6)', background: `linear-gradient(90deg, ${accent}, transparent)`, color: '#fff', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: 'var(--fs-small)' }}>{unit.title}</span>
              <span style={{ fontSize: 'var(--fs-hint)', opacity: 0.9, fontFamily: unit.font }}>{unit.subtitle}</span>
              <span style={{ marginLeft: 'auto', fontSize: 'var(--fs-hint)' }}>{mastered}/{unit.chars.length} mastered</span>
            </div>
            <div className="sheet-grid" style={{ display: 'grid', background: '#fff', borderLeft: '1px solid #d2d2de' }}>
              {(unit.slots || unit.chars.map((_, i) => i)).map((ci, i) => ci == null
                ? <div key={'blank' + i} aria-hidden="true" className="sheet-blank" style={{ borderRight: '1px solid #d2d2de', borderBottom: '1px solid #d2d2de', background: '#f7f7fb' }} />
                : <SheetCell key={ci} idx={start + ci} item={unit.chars[ci]} font={lang.font} showGhost={showGhost} status={stateOf(start + ci)} attempt={marks[start + ci]} savedAttempt={!pendingSave.current && savedAttempt(start + ci)} accent={accent} onCycle={cycle} inkStore={inkStore.current} rev={inkRev} locked={!penOn} frozen={!!pendingSave.current} onScore={onScore} onInk={onInk} checkers={checkers} />)}
            </div>
          </div>;
        })}
      </div>

      <div className="practice-save-bar sheet-noprint" style={{ position: 'sticky', zIndex: 110, padding: '12px var(--space-5)', borderTop: '1px solid var(--border-color)', background: 'var(--bg-card)', boxShadow: '0 -5px 20px rgba(0,0,0,.12)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ flex: '1 1 160px', fontSize: 'var(--fs-small)' }}><b>{rated} {rated === 1 ? 'result' : 'results'} ready to save</b><div role="status" style={{ marginTop: 4, color: 'var(--text-secondary)', fontSize: 'var(--fs-hint)' }}>{savedMessage || 'Your handwriting stays after saving.'}</div>{resultSummary('grid')}</div>
        <button type="button" onClick={() => setPenOn((v) => !v)} className="touch-only" aria-pressed={!penOn} style={{ minHeight: 44, padding: '8px 12px', gap: 6, alignItems: 'center', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', background: 'var(--bg-secondary)', fontFamily: 'var(--font-ui)' }}><window.Icon name={penOn ? 'pen' : 'hand'} size={16} />{penOn ? 'Writing mode' : 'Scroll mode'}</button>
        <Button variant="secondary" size="sm" style={{ minHeight: 44 }} onClick={() => checkAll('grid')} disabled={!hasUnsubmittedInk}>Check written cells</Button>
        {saveButton}
      </div>

      {inFocus && <div ref={focusDialog} tabIndex={-1} onKeyDown={trapFocus} className="sheet-noprint" role="dialog" aria-modal="true" aria-label="Focused handwriting practice" style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <header style={{ display: 'flex', flexShrink: 0, alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '12px var(--space-5)', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ flex: '1 1 140px', minWidth: 0 }}><b>{inFocus.unit.title}</b><div style={{ fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)', marginTop: 4 }}>{columns === 1 ? 'Character' : 'Group'} {focusRow + 1} of {rows.length}</div></div>
          <Button variant="secondary" size="sm" style={{ minHeight: 44 }} onClick={exitFocus}>Back to sheet</Button>
          <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}><Toggle checked={showGhost} onChange={setShowGhost} label="Show tracing guide" />{saveButton}</div>
          {savedMessage && <div role="status" style={{ width: '100%', fontSize: 'var(--fs-hint)', color: 'var(--text-secondary)' }}>{savedMessage}</div>}
        </header>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 'var(--space-4)', display: 'grid', alignContent: 'start', justifyItems: 'center' }}>
          <div className="practice-focus-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, width: '100%', maxWidth: columns === 1 ? 440 : 1400, background: '#fff', borderLeft: '1px solid #d2d2de', borderTop: '1px solid #d2d2de', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            {inFocus.slots.map((ci, i) => ci == null
              ? <div key={'blank' + i} aria-hidden="true" className="sheet-blank" style={{ borderRight: '1px solid #d2d2de', borderBottom: '1px solid #d2d2de', background: '#f7f7fb' }} />
              : <SheetCell key={'f' + focusRow + '-' + ci} idx={inFocus.start + ci} item={inFocus.unit.chars[ci]} font={lang.font} showGhost={showGhost} status={stateOf(inFocus.start + ci)} attempt={marks[inFocus.start + ci]} savedAttempt={!pendingSave.current && savedAttempt(inFocus.start + ci)} accent={`var(--accent-${inFocus.unit.accent})`} onCycle={cycle} big inkStore={inkStore.current} rev={inkRev} frozen={!!pendingSave.current} onScore={onScore} onInk={onInk} checkers={checkers} />)}
          </div>
          <div style={{ marginTop: 12 }}>{resultSummary('focus')}</div>
        </div>
        <footer style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px var(--space-5)', borderTop: '1px solid var(--border-color)' }}>
          <Button variant="secondary" size="sm" style={{ minHeight: 44 }} onClick={() => step(-1)} disabled={focusRow === 0}>Previous</Button>
          {columns > 1 && <Button variant="secondary" size="sm" disabled={!!pendingSave.current} style={{ minHeight: 44 }} onClick={() => checkAll('focus')}>Check group</Button>}
          {focusRow === rows.length - 1 ? <Button accent="practice" size="sm" style={{ minHeight: 44 }} onClick={exitFocus}>Done</Button> : <Button accent="practice" size="sm" style={{ minHeight: 44 }} onClick={() => step(1)}>Next</Button>}
        </footer>
      </div>}
    </Card>
  );
}
window.PracticeSheet = PracticeSheet;
