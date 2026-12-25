// Practice — one permanent destination for handwriting, recall and KG words.
function PracticeHub({ lang, onGo }) {
  const { Card } = window.ScripturaDesignSystem_72b484;
  const modes = [
    { screen: 'sheet', icon: 'pen', title: 'Handwriting', text: 'Trace with a guide or write characters from memory.', accent: 'sheet' },
    { screen: 'writing', icon: 'target', title: 'KG writing tests', text: 'Recall words with typed answers and word-building practice.', accent: 'quiz' },
    { screen: 'words', icon: 'map', title: 'KG word library', text: 'Browse the vocabulary available to your account and choose words to practise.', accent: 'indic' },
    { screen: 'flashcards', icon: 'cards', title: 'Free flashcards', text: 'Recall every character without changing its review schedule.', accent: 'review' },
  ];
  // Kanji are taught alongside the Japanese kana scripts.
  if (['hiragana', 'katakana'].includes(lang.id) && window.ScripturaKanjiParts) modes.push({ screen: 'kanji', icon: 'build', title: 'Build the kanji', text: 'Learn kanji from their bushu (parts), then build them in writing order.', accent: 'cjk' });
  if (lang.vowels && lang.vowels.length) modes.push({ screen: 'build', icon: 'build', title: 'Word builder', text: 'Explore how consonants and vowel signs combine.', accent: 'practice' });
  return (
    <section aria-labelledby="practice-title" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <Card>
        <h1 id="practice-title" style={{ margin: 0, fontSize: 'var(--fs-h2)' }}>{lang.name} practice</h1>
        <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0', lineHeight: 1.5 }}>Choose what you want to practise today.</p>
      </Card>
      <div className="practice-modes">
        {modes.map((mode) => (
          <button key={mode.screen} type="button" onClick={() => onGo({ screen: mode.screen })}
            style={{ display: 'flex', alignItems: 'flex-start', gap: 16, padding: 22, minHeight: 132,
              cursor: 'pointer', textAlign: 'left', color: 'var(--text-primary)', background: 'var(--bg-card)',
              border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', fontFamily: 'var(--font-ui)' }}>
            <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0,
              display: 'grid', placeItems: 'center', color: `var(--accent-${mode.accent})`, background: 'var(--bg-secondary)' }}>
              <window.Icon name={mode.icon} size={22} />
            </span>
            <span>
              <span style={{ display: 'block', fontSize: 'var(--fs-lg)', fontWeight: 700 }}>{mode.title}</span>
              <span style={{ display: 'block', marginTop: 6, fontSize: 'var(--fs-small)', lineHeight: 1.5, color: 'var(--text-secondary)' }}>{mode.text}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
window.PracticeHub = PracticeHub;
