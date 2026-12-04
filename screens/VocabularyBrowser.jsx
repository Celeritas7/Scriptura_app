// Live, read-only catalogue. A fresh authorized read is required before practice.
const VOCABULARY_STYLES = `
  .vocab-view { display:grid; gap:24px; min-width:0; }
  .vocab-view h1,.vocab-view h2,.vocab-view p { margin:0; }
  .vocab-heading { display:flex; flex-wrap:wrap; gap:18px; align-items:start; justify-content:space-between; }
  .vocab-heading h1 { font-size:var(--fs-h2); }
  .vocab-note { color:var(--text-secondary); line-height:1.6; font-size:var(--fs-small); }
  .vocab-filters { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:16px; }
  .vocab-field { display:grid; gap:8px; font-weight:600; }
  .vocab-field input,.vocab-field select { width:100%; min-height:48px; padding:12px; color:var(--text-primary); background:var(--bg-secondary); border:1px solid var(--border-color); border-radius:var(--radius-md); }
  .vocab-actions { display:flex; flex-wrap:wrap; align-items:center; gap:12px; justify-content:space-between; }
  .vocab-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
  .vocab-word { display:grid; grid-template-columns:76px minmax(0,1fr); gap:16px; padding:20px; border:1px solid var(--border-color); border-radius:var(--radius-xl); background:var(--bg-card); min-width:0; }
  .vocab-art { height:76px; width:76px; display:grid; place-items:center; border-radius:var(--radius-lg); background:var(--bg-secondary); font-size:2.7rem; overflow:hidden; }
  .vocab-art img { width:100%; height:100%; object-fit:contain; }
  .vocab-native { font-size:1.8rem; line-height:1.6; font-weight:500; overflow-wrap:anywhere; user-select:text; }
  .vocab-meaning { font-weight:700; line-height:1.5; overflow-wrap:anywhere; user-select:text; }
  .vocab-hint { font-family:var(--font-devanagari); line-height:1.7; color:var(--text-secondary); font-size:1.05rem; overflow-wrap:anywhere; user-select:text; }
  .vocab-topic { margin-top:8px!important; color:var(--text-secondary); font-size:var(--fs-hint); text-transform:capitalize; }
  .vocab-word-actions { grid-column:1/-1; display:flex; justify-content:flex-end; }
  .vocab-source { padding-top:16px; border-top:1px solid var(--border-color); overflow-wrap:anywhere; }
  .vocab-link { display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:12px 18px; border-radius:var(--radius-md); color:var(--text-primary); border:1px solid var(--border-color); text-decoration:none; background:var(--bg-elevated); font-weight:600; }
  .vocab-pagination { display:flex; align-items:center; justify-content:center; gap:18px; flex-wrap:wrap; }
  @media(max-width:650px) { .vocab-filters,.vocab-grid { grid-template-columns:minmax(0,1fr); } .vocab-word { padding:16px; grid-template-columns:60px minmax(0,1fr); gap:12px; } .vocab-art { width:60px; height:60px; } .vocab-actions > button { width:100%; } }
`;

function VocabularyArt({ word }) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => setFailed(false), [word.id, word.imageUrl]);
  return <div className="vocab-art" aria-hidden="true">
    {word.colorCode ? <span style={{ width:'100%', height:'100%', background:word.colorCode }} />
      : word.emoji ? word.emoji
      : word.imageUrl && !failed ? <img src={word.imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      : word.topicEmoji || <window.Icon name="cards" size={30} />}
  </div>;
}

function VocabularyBrowser({ lang, user, onGo }) {
  const { Card, Button } = window.ScripturaDesignSystem_72b484;
  const [catalog, setCatalog] = React.useState({ status:'loading', words:[], topics:[] });
  const [reload, setReload] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [topic, setTopic] = React.useState('all');
  const [page, setPage] = React.useState(0);
  const request = React.useRef(null);
  const scope = lang.id + ':' + (user?.id || 'guest');
  const activeScope = React.useRef(scope);
  activeScope.current = scope;
  const invalidate = React.useCallback(() => {
    request.current?.abort();
    setCatalog({ status:'loading', words:[], topics:[] });
    setReload(value => value + 1);
  }, []);
  React.useEffect(() => {
    const controller = new AbortController(); request.current = controller;
    let current = true;
    setCatalog({ status:'loading', words:[], topics:[] });
    const reader = window.ScripturaVocabulary;
    if (!reader?.load) {
      setCatalog({ status:'error', words:[], topics:[], message:'The word connection is unavailable. Reload this page to try again.' });
      return () => { current = false; controller.abort(); };
    }
    reader.load(lang.id, { signal:controller.signal }).then(result => {
      if (current && activeScope.current === scope) setCatalog({ ...result, scope });
    }).catch(error => {
      if (current && error.name !== 'AbortError') setCatalog({ status:'error', words:[], topics:[], message:'Words could not be loaded. Please reload.', scope });
    });
    return () => { current = false; controller.abort(); };
  }, [scope, reload]);
  React.useEffect(() => {
    setSearch(''); setTopic('all'); setPage(0);
  }, [scope]);
  React.useEffect(() => {
    const off = window.ScripturaVocabulary?.subscribe?.(invalidate);
    window.addEventListener('focus', invalidate);
    window.addEventListener('online', invalidate);
    return () => { off?.(); window.removeEventListener('focus', invalidate); window.removeEventListener('online', invalidate); };
  }, [invalidate]);
  const ready = catalog.status === 'ready' && catalog.scope === scope;
  const query = search.normalize('NFC').trim().toLocaleLowerCase();
  const filtered = ready ? catalog.words.filter(word =>
    (topic === 'all' || word.topicId === topic) && (!query ||
      [word.native,word.meaning,word.hint,word.reading,...(word.readings || [])].some(value => (value || '').normalize('NFC').toLocaleLowerCase().includes(query)))) : [];
  const pageSize = 24, pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const needsSignIn = ['auth-required','access-denied','account-mismatch'].includes(catalog.status);
  const loading = catalog.status === 'loading' || (catalog.scope && catalog.scope !== scope);
  return <section className="vocab-view" aria-labelledby="vocab-title">
    <style>{VOCABULARY_STYLES}</style>
    <Card>
      <div className="vocab-heading">
        <div><h1 id="vocab-title">KG word library</h1><p className="vocab-note" style={{ marginTop:8 }}>Explore {lang.name} words, then choose a set to practise.</p></div>
        <Button variant="secondary" size="sm" onClick={invalidate} disabled={loading}>Reload words</Button>
      </div>
      <p className="vocab-note" style={{ marginTop:16 }}>These words come directly from KG Chart. Catalogue changes are managed there.</p>
      {(lang.id === 'hiragana' || lang.id === 'katakana') && <p className="vocab-note" style={{ marginTop:8 }}>Both Japanese scripts use KG Chart’s Japanese vocabulary, which may also include kanji.</p>}
    </Card>
    {loading ? <Card><p role="status" aria-live="polite">Loading KG Chart words…</p></Card> : !ready ? <Card>
      <h2 style={{ fontSize:'var(--fs-title)', marginBottom:12 }}>{catalog.status === 'empty' ? 'No words available yet' : catalog.status === 'unsupported' ? 'Vocabulary is not available for this script' : needsSignIn ? 'Connect your KG Chart account' : 'Words could not be loaded'}</h2>
      <p className="vocab-note" role={catalog.status === 'error' ? 'alert' : 'status'}>{catalog.message}</p>
      {needsSignIn && <div style={{ marginTop:18, display:'flex', gap:12, flexWrap:'wrap' }}>
        <a className="vocab-link" href={catalog.signInUrl || 'https://celeritas7.github.io/KG_chart_new/'} target="_blank" rel="noopener noreferrer">Open KG Chart</a>
        <Button variant="secondary" onClick={invalidate}>I’ve signed in — reload</Button>
      </div>}
      {needsSignIn && <p className="vocab-note" style={{ marginTop:12 }}>Use the same browser and account for both apps. Opening KG Chart does not change your words or practice results.</p>}
      {catalog.status === 'unsupported' && <div style={{ marginTop:18 }}><Button variant="secondary" onClick={() => onGo({ screen:'practice' })}>Other practice options</Button></div>}
    </Card> : <>
      <div className="vocab-filters">
        <label className="vocab-field">Search words<input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="Meaning, native word or pronunciation" autoComplete="off" /></label>
        <label className="vocab-field">Topic<select aria-label="Topic" value={topic} onChange={event => { setTopic(event.target.value); setPage(0); }}><option value="all">All topics</option>{catalog.topics.map(item => <option key={item.id} value={item.id}>{item.label.replace(/_/g,' ')}</option>)}</select></label>
      </div>
      <div className="vocab-actions">
        <p className="vocab-note" role="status">{filtered.length} of {catalog.words.length} words{topic !== 'all' || search ? ' match your filters' : ' available'}</p>
        <Button variant="primary" disabled={!filtered.length} onClick={() => onGo({ screen:'writing', words:filtered })}>Practise these words</Button>
      </div>
      {filtered.length ? <div className="vocab-grid">{visible.map(word => <article key={word.id} className="vocab-word">
        <VocabularyArt word={word} />
        <div><h2 className="vocab-native" lang={catalog.languageCode} style={{ fontFamily:lang.font }}>{word.native}</h2><p className="vocab-meaning">{word.meaning}</p>
          {word.hint && <p className="vocab-hint" lang="hi">{word.hint}</p>}
          {word.reading && <p className="vocab-note">{word.reading}</p>}
          <p className="vocab-topic">{word.topicLabel}</p>
        </div>
        <div className="vocab-word-actions"><Button variant="secondary" size="sm" onClick={() => onGo({ screen:'writing', words:[word] })} aria-label={`Practise ${word.meaning || word.native}`}>Practise word</Button></div>
      </article>)}</div> : <Card><p>No words match your search.</p><div style={{ marginTop:16 }}><Button variant="secondary" onClick={() => { setSearch(''); setTopic('all'); setPage(0); }}>Clear filters</Button></div></Card>}
      {pages > 1 && <nav className="vocab-pagination" aria-label="Word pages"><Button variant="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</Button><span aria-live="polite">Page {currentPage + 1} of {pages}</span><Button variant="secondary" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Next</Button></nav>}
      <p className="vocab-note vocab-source">Source: KG Chart · {catalog.languageName || lang.name}{catalog.accountLabel ? ` · ${catalog.accountLabel}` : ''}. Live catalogue loaded at {new Date(catalog.loadedAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}. Test attempts are saved separately on this device.</p>
    </>}
  </section>;
}
window.VocabularyBrowser = VocabularyBrowser;
