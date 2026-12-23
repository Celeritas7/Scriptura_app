// Read-only KG Chart catalogue. Technical and General_apps are separate auth
// projects. Only the existing Technical session can authorize these reads.
// No vocabulary snapshots, credentials, or results are persisted by this module.
(function (root) {
  'use strict';
  const CONFIG = Object.freeze({
    url: 'https://ulgrfumbwjovbjzjiems.supabase.co',
    publishableKey: 'sb_publishable_Iky8z5S52QMCU30lk1ZeCg_cZHyksJ_',
    signInUrl: 'https://celeritas7.github.io/KG_chart_new/',
    storageKey: 'sb-ulgrfumbwjovbjzjiems-auth-token'
  });
  const LANGUAGES = Object.freeze({
    burmese: 'my', hiragana: 'ja', katakana: 'ja', chinese: 'zh', sinhala: 'si',
    korean: 'ko', tamil: 'ta', thai: 'th', telugu: 'te', kannada: 'kn'
  });
  const PAGE_SIZE = 200;
  const MAX_WORDS = 10000;
  const cleanText = (value, max = 600) => typeof value === 'string' ? value.trim().slice(0, max) : '';

  function safeAsset(value) {
    if (typeof value !== 'string' || !value) return '';
    try {
      const u = new URL(value);
      return u.origin === CONFIG.url && u.pathname.startsWith('/storage/v1/object/public/vocabulary-assets/')
        && !u.username && !u.password ? u.href : '';
    } catch (_) { return ''; }
  }

  function imageFor(row, topic) {
    const filename = cleanText(row.image_filename, 240);
    const folder = cleanText(topic.id, 120);
    if (!filename || filename.startsWith('emoji:') || !folder || /[\\/]|\.\./.test(filename) || /[\\/]|\.\./.test(folder)) return '';
    return `${CONFIG.url}/storage/v1/object/public/vocabulary-assets/${encodeURIComponent(folder)}/${encodeURIComponent(filename)}`;
  }

  function normalizeWord(row, code, hints) {
    if (!row || typeof row.id !== 'string') return null;
    const topic = Array.isArray(row.topic) ? row.topic[0] : row.topic;
    const tr = (Array.isArray(row.translations) ? row.translations : []).find(t => t && t.language_code === code);
    // Defense in depth: don't accept an unexpected language, hidden topic, or
    // missing translation even if a server response or test fixture is malformed.
    if (!topic || typeof topic.id !== 'string' || !topic.id.trim() || topic.is_hidden !== false || !tr) return null;
    const native = cleanText(tr.native_text);
    if (!native) return null;
    const pronunciation = tr.pronunciation && typeof tr.pronunciation === 'object' ? tr.pronunciation : {};
    const readings = [];
    if (code === 'ja') {
      const candidates = [...Object.values(pronunciation).filter(value => typeof value === 'string'),
        ...(Array.isArray(pronunciation.readings) ? pronunciation.readings : [])];
      for (const value of candidates) {
        const reading = cleanText(value);
        if (reading && /^[\u3040-\u30ff\u31f0-\u31ff\sー]+$/u.test(reading) && !readings.includes(reading)) readings.push(reading);
      }
    }
    const filename = cleanText(row.image_filename, 240);
    const color = row.extra_data && typeof row.extra_data === 'object' ? row.extra_data.colorCode : '';
    return {
      id: row.id, sourceId: row.id, source: 'KG Chart', languageCode: code,
      topicId: cleanText(topic.id, 120), topicLabel: cleanText(topic.label || topic.id.replace(/_/g, ' '), 160),
      native, meaning: cleanText(row.english_text),
      hint: hints ? cleanText(hints.get(code, native, tr.devanagari)) : cleanText(tr.devanagari),
      reading: cleanText(tr.pinyin || pronunciation.pinyin || pronunciation.romaji || pronunciation.roman),
      readings, emoji: filename.startsWith('emoji:') ? cleanText(filename.slice(6), 32) : '',
      topicEmoji: cleanText(topic.icon, 16), colorCode: typeof color === 'string' && /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(color) ? color : '',
      imageUrl: imageFor(row, topic), audioUrl: safeAsset(tr.audio_url)
    };
  }

  function normalizeSentence(row, code) {
    if (!row || typeof row.id !== 'string' || row.language_code !== code) return null;
    const native = cleanText(row.native_text, 1000), meaning = cleanText(row.english_text, 1000);
    if (!native || !meaning) return null;
    return { id: row.id, sourceId: row.id, source: 'KG Chart', kind: 'sentence', languageCode: code,
      native, meaning, group: cleanText(row.group_name, 250) };
  }

  function createReader(deps = {}) {
    const listeners = new Set();
    let client = null, epoch = 0, authOwner;
    const notify = () => listeners.forEach(fn => { try { fn(); } catch (_) {} });
    const clear = () => { epoch++; notify(); };
    const getAppUser = deps.getAppUser || (() => root.ScripturaCloud ? root.ScripturaCloud.currentUser() : Promise.resolve(null));
    const getAppOwner = deps.getAppOwner || (() => root.ScripturaCloud ? root.ScripturaCloud.userId() : null);
    const getHints = deps.getHints || (() => root.ScripturaKGHints);

    async function getClient() {
      if (client) return client;
      if (deps.client) { client = deps.client; return client; }
      // Scriptura's existing SDK loader supplies supabase-js. This does not send
      // a General_apps token to Technical or start a new authentication flow.
      if (!root.supabase && root.ScripturaCloud) await root.ScripturaCloud.init();
      if (!root.supabase) throw new Error('The account connection is still loading. Please retry.');
      client = root.supabase.createClient(CONFIG.url, CONFIG.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CONFIG.storageKey }
      });
      client.auth.onAuthStateChange((event, session) => {
        const nextOwner = session && session.user ? session.user.id : null;
        if ((authOwner !== undefined && authOwner !== nextOwner) || event === 'SIGNED_OUT' || event === 'USER_UPDATED') clear();
        authOwner = nextOwner;
      });
      return client;
    }

    function result(status, message, extra = {}) {
      return { status, message, words: [], topics: [], sentences: [], groups: [], source: 'KG Chart · Technical', signInUrl: CONFIG.signInUrl, ...extra };
    }

    // Shared by words and sentences: the same KG session, the same account
    // match, and the same exact-count paging. Every read is a SELECT that KG's
    // own row policies authorize for this learner; nothing is written.
    async function readCatalogue(languageId, options, noun, readRows) {
      const code = LANGUAGES[languageId];
      if (!code) return result('unsupported', `KG Chart has no ${noun} catalogue for this script. Character lessons and handwriting remain available.`);
      const ticket = epoch, appOwner = getAppOwner();
      const assertCurrent = () => {
        if (options.signal && options.signal.aborted || ticket !== epoch || getAppOwner() !== appOwner) {
          const error = new Error('The account or request changed. Reload the word list.'); error.name = 'AbortError'; throw error;
        }
      };
      const run = async (query, metadata = false) => {
        assertCurrent();
        if (options.signal && typeof query.abortSignal === 'function') query = query.abortSignal(options.signal);
        const response = await query;
        assertCurrent();
        if (response.error) throw response.error;
        return metadata ? response : response.data;
      };
      const readAll = async build => {
        const rows = [];
        let complete = false, total = null;
        for (let from = 0; from < MAX_WORDS;) {
          const response = await run(build().range(from, Math.min(MAX_WORDS - 1, from + PAGE_SIZE - 1)), true);
          const page = response.data;
          if (!Array.isArray(page)) throw new Error('KG Chart returned an invalid catalogue. Please retry.');
          if (!Number.isInteger(response.count) || response.count < 0 || response.count > MAX_WORDS) throw new Error('The catalogue size could not be verified.');
          if (total !== null && response.count !== total) throw new Error('The catalogue changed while loading. Please retry.');
          total = response.count;
          rows.push(...page);
          from += page.length;
          if (from >= total) { complete = true; break; }
          if (!page.length) throw new Error('KG Chart returned an incomplete catalogue. Please retry.');
        }
        if (!complete) throw new Error('The catalogue is larger than this view supports. No partial word list was used.');
        return rows;
      };
      try {
        const cl = await getClient();
        assertCurrent();
        const sessionResult = await cl.auth.getSession();
        assertCurrent();
        if (sessionResult.error || !sessionResult.data || !sessionResult.data.session) {
          return result('auth-required', `Sign in to KG Chart with your approved account, then return here and reload. Scriptura uses that existing session to read ${noun}s.`);
        }
        const verified = await cl.auth.getUser();
        assertCurrent();
        const kgUser = verified.data && verified.data.user;
        if (verified.error || !kgUser) return result('auth-required', 'Your KG Chart session has expired. Sign in to KG Chart again, then reload.');
        const appUser = await getAppUser();
        assertCurrent();
        if (appUser && (!appUser.email || !kgUser.email || appUser.email.toLowerCase() !== kgUser.email.toLowerCase())) {
          return result('account-mismatch', 'Scriptura and KG Chart are signed in with different accounts. Use the same account in both apps, then reload.');
        }
        const languages = await run(cl.from('kg_chart_languages').select('code,name_english,is_active').eq('code', code));
        const language = (languages || []).find(item => item.code === code);
        if (!language) return result('access-denied', `KG Chart did not grant access to this ${noun} catalogue. Ask the KG Chart administrator to check your access.`);
        if (language.is_active !== true) return result('unsupported', 'This language is currently inactive in KG Chart. Character practice is still available.');
        const rows = await readRows(cl, code, readAll);
        const after = await cl.auth.getSession();
        assertCurrent();
        if (after.error || !after.data || !after.data.session || after.data.session.user.id !== kgUser.id) {
          return result('auth-required', `Your KG Chart account changed while loading. Reload the ${noun} list.`);
        }
        return { rows, code, language, extra: {
          languageCode: code, languageName: language.name_english,
          ownerScope: `kg:${kgUser.id}|scriptura:${appOwner || 'guest'}`,
          accountLabel: cleanText(kgUser.email, 200), loadedAt: new Date().toISOString()
        } };
      } catch (error) {
        assertCurrent();
        if (error && error.name === 'AbortError') throw error;
        if (ticket !== epoch || getAppOwner() !== appOwner) { const stale = new Error('The account changed.'); stale.name = 'AbortError'; throw stale; }
        const denied = error && (['42501', 'PGRST301', 'PGRST302'].includes(error.code) || [401, 403].includes(error.status));
        return result(denied ? 'access-denied' : 'error', denied
          ? 'KG Chart did not authorize this read. Check your KG Chart sign-in and access, then reload.'
          : `Could not load KG Chart ${noun}s. Check your connection and reload. No saved copy is being shown.`);
      }
    }

    async function load(languageId, options = {}) {
      const read = await readCatalogue(languageId, options, 'word', (cl, code, readAll) => readAll(() => cl.from('kg_chart_vocabulary').select(
        'id,topic_id,english_text,image_filename,extra_data,sort_order,translations:kg_chart_vocabulary_translations!inner(language_code,native_text,devanagari,pronunciation,pinyin,audio_url),topic:kg_chart_topics!inner(id,icon,image_folder,is_hidden,sort_order)', { count:'exact' }
      ).eq('translations.language_code', code).eq('topic.is_hidden', false)
        .order('sort_order', { ascending: true, nullsFirst: false }).order('id')));
      if (!read.rows) return read;
      const seen = new Set(), words = [];
      for (const row of read.rows) {
        const word = normalizeWord(row, read.code, getHints());
        if (word && !seen.has(word.id)) { seen.add(word.id); words.push(word); }
      }
      const topics = Array.from(new Map(words.map(word => [word.topicId, { id: word.topicId, label: word.topicLabel }])).values());
      return result(words.length ? 'ready' : 'empty', words.length ? 'Live KG Chart words. Changes to this catalogue are managed in KG Chart.' : 'No visible translated words are available for this language.', {
        words, topics, ...read.extra
      });
    }

    // KG's sentence table has no picture column; the meaning is the prompt.
    // KG's row policies already limit rows to this learner's languages and
    // sentence groups (including private lessons), so no client filter can
    // widen access. Rows without a native sentence or meaning are skipped.
    async function loadSentences(languageId, options = {}) {
      const read = await readCatalogue(languageId, options, 'sentence', (cl, code, readAll) => readAll(() => cl.from('kg_chart_sentences')
        .select('id,language_code,group_name,native_text,english_text,sort_order', { count: 'exact' })
        .eq('language_code', code).order('sort_order', { ascending: true, nullsFirst: false }).order('id')));
      if (!read.rows) return { ...read, sentences: [], groups: [] };
      const seen = new Set(), sentences = [];
      for (const row of read.rows) {
        const sentence = normalizeSentence(row, read.code);
        if (sentence && !seen.has(sentence.id)) { seen.add(sentence.id); sentences.push(sentence); }
      }
      const groups = Array.from(new Set(sentences.map(s => s.group).filter(Boolean)));
      return result(sentences.length ? 'ready' : 'empty', sentences.length ? 'Live KG Chart sentences.' : 'KG Chart has no sentences you can practise in this language yet.', {
        sentences, groups, ...read.extra
      });
    }
    return { load, loadSentences, clear, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
  }
  const api = createReader();
  api.createReader = createReader; // dependency injection for isolated tests
  api.normalizeWord = normalizeWord;
  api.normalizeSentence = normalizeSentence;
  api.languageCode = id => LANGUAGES[id] || null;
  root.ScripturaVocabulary = api;
  if (root.addEventListener) root.addEventListener('storage', event => {
    if (event.key === null) { api.clear(); return; }
    if (event.key !== CONFIG.storageKey) return;
    // Token refresh in another KG tab is normal. Only identity changes should
    // invalidate an in-progress exercise; malformed sessions fail closed.
    const owner = value => { try { return JSON.parse(value)?.user?.id || null; } catch (_) { return null; } };
    const before = owner(event.oldValue), after = owner(event.newValue);
    if (!before || !after || before !== after) api.clear();
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
