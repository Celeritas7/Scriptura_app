// WordBuilder — pick a consonant and a vowel sign; see them combine into a
// live syllable with its romanization. A playful, exploratory mode.
// A vowel may carry `pre`: the part written to the LEFT of the consonant
// (Thai เ แ โ ไ, stored before the consonant in Unicode).
function WordBuilder({ lang }) {
  const { Card, Button } = window.ScripturaDesignSystem_72b484;
  // Only consonants take vowel signs: skip independent vowels, āytam, and pre-composed ligatures.
  const consonants = (lang.allChars || []).filter((c) => !c.noVowelSign);
  const [ci, setCi] = React.useState(0);
  const [vi, setVi] = React.useState(0);
  const [, updateVoice] = React.useState(0);
  const speech = window.ScripturaSpeech;
  React.useEffect(() => {
    if (!speech) return;
    speech.ensure(lang.id);
    const unsubscribe = speech.subscribe(() => updateVoice((n) => n + 1));
    return () => { unsubscribe(); speech.stop(); };
  }, [lang.id]);

  if (!lang.vowels || !lang.vowels.length || !consonants.length) {
    return (
      <window.EmptyState icon="build" title={`Word builder isn't set up for ${lang.name} yet`}
        body="Vowel-sign combining is available for scripts that attach vowels to consonants. Pick one of those, or keep practising letters here." />
    );
  }

  const c = consonants[Math.min(ci, consonants.length - 1)];
  const v = lang.vowels[Math.min(vi, lang.vowels.length - 1)];
  const pre = v.pre || '';
  const syllable = pre + c.char + v.sign;
  // strip the inherent vowel of the letter's reading (Burmese/Tamil 'ka', Thai 'ko')
  const roman = c.roman.replace(/[ao]$/, '') + v.label;
  const SF = lang.font;

  const Chip = ({ active, accent, onClick, character }) => (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={`${character.char}, ${character.roman}`}
      style={{ minWidth: 62, minHeight: 76, padding: '8px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5,
               borderRadius: 'var(--radius-lg)', cursor: 'pointer', fontFamily: 'var(--font-ui)',
               background: active ? 'var(--bg-elevated)' : 'var(--bg-secondary)',
               color: 'var(--text-primary)',
               border: `2px solid ${active ? `var(--accent-${accent})` : 'var(--border-color)'}`,
               boxShadow: active ? `var(--glow-${accent})` : 'none', transition: 'all var(--dur-fast) var(--ease)' }}>
      <span style={{ fontFamily: SF, fontSize: '1.6rem' }}>{character.char}</span>
      <span style={{ fontSize: 'var(--fs-hint)' }}>{character.roman}</span>
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 'var(--fs-h2)' }}>{lang.name} word builder</h1>
        <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Choose a consonant and a vowel sign to see how they combine.</p>
      </div>
      {/* live result */}
      <Card style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-7)', flexWrap: 'wrap',
                     backgroundImage: 'var(--aurora)' }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--space-4)', fontFamily: SF, color: 'var(--text-secondary)' }}>
          <span style={{ fontSize: 'clamp(2.5rem, 9vw, 3.5rem)', color: 'var(--text-primary)' }}>{c.char}</span>
          <span style={{ fontSize: '2rem' }}>+</span>
          <span style={{ fontSize: 'clamp(2.5rem, 9vw, 3.5rem)', color: 'var(--text-primary)' }}>{pre}◌{v.sign}</span>
          <span style={{ fontSize: '2rem' }}>=</span>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div aria-live="polite" aria-atomic="true">
            <div style={{ fontFamily: SF, fontSize: 'clamp(3.5rem, 12vw, 5.5rem)', lineHeight: 1.25, color: 'var(--accent-sheet)' }}>{syllable}</div>
            <div style={{ fontSize: 'var(--fs-lg)', color: 'var(--text-secondary)', marginTop: 4 }}>“{roman}”</div>
          </div>
          {speech && speech.has(lang.id, syllable) && <Button variant="secondary" onClick={() => speech.speak(syllable, lang.id)} style={{ marginTop: 12 }}>Hear syllable</Button>}
        </div>
      </Card>

      <Card>
        <h2 id="consonant-title" style={{ fontSize: 'var(--fs-body)', margin: '0 0 var(--space-4)' }}>1. Choose a consonant</h2>
        <div role="group" aria-labelledby="consonant-title" style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          {consonants.map((cc, idx) => (
            <Chip key={idx} active={idx === ci} accent={cc.accent || 'practice'} onClick={() => setCi(idx)} character={cc} />
          ))}
        </div>
      </Card>

      <Card>
        <h2 id="vowel-title" style={{ fontSize: 'var(--fs-body)', margin: '0 0 var(--space-4)' }}>2. Choose a vowel sign</h2>
        <div role="group" aria-labelledby="vowel-title" style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          {lang.vowels.map((vv, idx) => (
            <button key={idx} type="button" onClick={() => setVi(idx)} aria-pressed={idx === vi} aria-label={`Vowel ${vv.label}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 62, minHeight: 76, padding: '0.5rem 0.8rem', fontFamily: 'var(--font-ui)',
                       borderRadius: 'var(--radius-lg)', cursor: 'pointer',
                       background: idx === vi ? 'var(--bg-elevated)' : 'var(--bg-secondary)',
                       color: 'var(--text-primary)',
                       border: `2px solid ${idx === vi ? 'var(--accent-sheet)' : 'var(--border-color)'}`,
                       boxShadow: idx === vi ? 'var(--glow-sheet)' : 'none', transition: 'all var(--dur-fast) var(--ease)' }}>
              <span style={{ fontFamily: SF, fontSize: '1.5rem' }}>{vv.pre || ''}◌{vv.sign}</span>
              <span style={{ fontSize: 'var(--fs-hint)' }}>{vv.label}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
window.WordBuilder = WordBuilder;
