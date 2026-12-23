const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../lib/vocabulary.js');
const KG = { id:'kg-a', email:'learner@example.test' };
const sample = (id, overrides={}) => ({
  id:String(id), english_text:'Apple', image_filename:'apple.jpg',
  topic:{ id:'fruits', is_hidden:false, icon:'🍎', image_folder:'unused' },
  translations:[{ language_code:'my', native_text:'ပန်းသီး', devanagari:'पां थी', pronunciation:{} }],
  ...overrides
});
function harness(options={}) {
  const queries = [];
  let appOwner = options.appOwner ?? 'app-a';
  const kg = options.kg || KG;
  let sessionCalls = 0;
  const client = {
    auth:{
      getSession:async () => ({ data:{ session:options.noSession || (options.switchSession && sessionCalls++ > 0) ? null : { user:kg } } }),
      getUser:async () => options.expired ? { error:{ status:401 }, data:{} } : { data:{ user:kg } }
    },
    from(table) {
      const record = { table, filters:[], range:null }; queries.push(record);
      const chain = {
        select(fields, config) { record.fields=fields; record.config=config; return this; },
        eq(field,value) { record.filters.push([field,value]); return this; },
        order() { return this; },
        range(from,to) { record.range=[from,to]; return this; },
        abortSignal(signal) { record.signal=signal; return this; },
        then(resolve,reject) {
          return Promise.resolve().then(async () => {
            if (options.beforeQuery) await options.beforeQuery(record, () => { appOwner='app-b'; });
            if (options.error) return { data:null,error:options.error };
            if (table==='kg_chart_languages') return { data:options.denied ? [] : [{ code:'my', name_english:'Burmese', is_active:!options.inactive }] };
            const rows = options.rows || [sample(1)];
            const [from,to] = record.range;
            const limit = Math.min(to+1, from+(options.rowCap || 200));
            return { data:rows.slice(from, limit), count:rows.length };
          }).then(resolve,reject);
        }
      };
      return chain;
    }
  };
  const reader = V.createReader({ client,
    getAppOwner:() => appOwner,
    getAppUser:async () => options.guest ? null : { id:appOwner,email:options.appEmail || KG.email },
    getHints:() => ({ get:(_code,_native,hint)=>hint || '' })
  });
  return { reader, queries };
}

test('reads the complete authorized catalogue across server row caps with explicit filters', async () => {
  const {reader,queries}=harness({ rows:Array.from({length:453},(_,i)=>sample(i)), rowCap:75 });
  const result=await reader.load('burmese');
  assert.equal(result.status,'ready'); assert.equal(result.words.length,453);
  assert.equal(result.ownerScope,'kg:kg-a|scriptura:app-a');
  const pages=queries.filter(q=>q.table==='kg_chart_vocabulary');
  assert.equal(pages.length,7); assert.deepEqual(pages[1].range,[75,274]);
  for(const q of pages) {
    assert.deepEqual(q.filters,[['translations.language_code','my'],['topic.is_hidden',false]]);
    assert.equal(q.config.count,'exact'); assert.ok(q.fields.includes('!inner'));
    assert.ok(!q.fields.includes('*'));
  }
});

test('requires a verified KG account and never reads catalogue under missing, expired or mismatched sessions', async () => {
  for(const options of [{noSession:true},{expired:true},{appEmail:'other@example.test'}]) {
    const {reader,queries}=harness(options); const result=await reader.load('burmese');
    assert.ok(['auth-required','account-mismatch'].includes(result.status));
    assert.deepEqual(result.words,[]); assert.equal(queries.length,0);
  }
  const {reader}=harness({guest:true,appOwner:null});
  const result=await reader.load('burmese'); assert.equal(result.status,'ready');
});

test('reports unsupported languages, inactive languages and RLS refusal without fallback data', async () => {
  const unsupported=harness();
  assert.equal((await unsupported.reader.load('hindi')).status,'unsupported');
  assert.equal(unsupported.queries.length,0);
  for(const [options,expected] of [[{inactive:true},'unsupported'],[{denied:true},'access-denied'],[{error:{code:'42501'}},'access-denied'],[{error:{message:'offline'}},'error']]) {
    const {reader}=harness(options); const result=await reader.load('burmese');
    assert.equal(result.status,expected); assert.deepEqual(result.words,[]);
  }
  assert.equal(V.languageCode('hiragana'),'ja'); assert.equal(V.languageCode('katakana'),'ja');
});

test('abort, invalidation and account switching cancel results rather than leaking an earlier catalogue', async () => {
  const controller=new AbortController(); controller.abort();
  await assert.rejects(harness().reader.load('burmese',{signal:controller.signal}),{name:'AbortError'});
  const switched=harness({beforeQuery:(_q,change)=>change()});
  await assert.rejects(switched.reader.load('burmese'),{name:'AbortError'});
  let reader;
  const invalidated=harness({beforeQuery:()=>reader.clear()}); reader=invalidated.reader;
  await assert.rejects(reader.load('burmese'),{name:'AbortError'});
  const changed=harness({switchSession:true});
  assert.equal((await changed.reader.load('burmese')).status,'auth-required');
});

test('normalization rejects malformed rows, hidden topics and unrelated translations', () => {
  assert.equal(V.normalizeWord(sample(1,{topic:{is_hidden:false}}),'my'),null);
  assert.equal(V.normalizeWord(sample(1,{topic:{id:'hidden',is_hidden:true}}),'my'),null);
  assert.equal(V.normalizeWord(sample(1,{translations:[{language_code:'ja',native_text:'りんご'}]}),'my'),null);
  assert.equal(V.normalizeWord(sample(1,{translations:[{language_code:'my',native_text:' '}]}),'my'),null);
  assert.equal(V.normalizeWord(null,'my'),null);
});

test('word imagery uses KG topic paths, safe public assets and actual emoji/color metadata', () => {
  const word=V.normalizeWord(sample(1),'my');
  assert.match(word.imageUrl,/vocabulary-assets\/fruits\/apple.jpg$/);
  assert.equal(word.emoji,''); assert.equal(word.topicEmoji,'🍎');
  assert.equal(V.normalizeWord(sample(2,{image_filename:'emoji:🍎'}),'my').emoji,'🍎');
  assert.equal(V.normalizeWord(sample(2,{image_filename:'emoji:🍎'}),'my').imageUrl,'');
  assert.equal(V.normalizeWord(sample(3,{extra_data:{colorCode:'#ff0000'}}),'my').colorCode,'#ff0000');
  assert.equal(V.normalizeWord(sample(4,{extra_data:{colorCode:'url(https://evil.test)'}}),'my').colorCode,'');
  for(const filename of ['../private.png','/file.png','https://tracker.test/a.jpg'])
    assert.equal(V.normalizeWord(sample(5,{image_filename:filename}),'my').imageUrl,'');
  const tr={language_code:'my',native_text:'word',audio_url:'https://tracker.test/listen'};
  assert.equal(V.normalizeWord(sample(6,{translations:[tr]}),'my').audioUrl,'');
});

test('Japanese kana variants accept arbitrary KG pronunciation keys but exclude romaji', () => {
  const row=sample(1,{translations:[{language_code:'ja',native_text:'水',pronunciation:{custom:'みず',romaji:'mizu',readings:['ミズ']}}]});
  const word=V.normalizeWord(row,'ja'); assert.deepEqual(word.readings,['みず','ミズ']);
  assert.equal(word.reading,'mizu');
});

test('duplicate IDs are not rendered or practised twice and an empty authorized list is explicit', async () => {
  assert.equal((await harness({rows:[sample(1),sample(1)]}).reader.load('burmese')).words.length,1);
  assert.equal((await harness({rows:[]}).reader.load('burmese')).status,'empty');
});

const sentenceRow = (id, overrides={}) => ({ id:String(id), language_code:'my', group_name:'Greetings',
  native_text:'မင်္ဂလာပါ ခင်ဗျာ။', english_text:'Hello.', sort_order:id, ...overrides });

test('reads KG sentences read-only with the same session, account match and exact paging', async () => {
  const rows = [...Array.from({length:230},(_,i)=>sentenceRow('s'+i)), sentenceRow('blank',{native_text:'  '}),
    sentenceRow('no-meaning',{english_text:''}), sentenceRow('other-language',{language_code:'th'}), sentenceRow('s1')];
  const {reader,queries}=harness({ rows, rowCap:100 });
  const result=await reader.loadSentences('burmese');
  assert.equal(result.status,'ready'); assert.equal(result.sentences.length,230);
  assert.deepEqual(result.groups,['Greetings']); assert.equal(result.ownerScope,'kg:kg-a|scriptura:app-a');
  assert.deepEqual(Object.keys(result.sentences[0]).sort(),['group','id','kind','languageCode','meaning','native','source','sourceId']);
  const pages=queries.filter(q=>q.table==='kg_chart_sentences');
  assert.equal(pages.length,3);
  for(const q of pages) {
    assert.deepEqual(q.filters,[['language_code','my']]); assert.equal(q.config.count,'exact');
    assert.ok(!q.fields.includes('*')); assert.ok(!/upsert|insert|update|delete/.test(q.fields));
  }
});

test('sentence reads fail closed for missing sessions, mismatched accounts, denial and unsupported scripts', async () => {
  for(const options of [{noSession:true},{appEmail:'other@example.test'}]) {
    const {reader,queries}=harness(options); const result=await reader.loadSentences('burmese');
    assert.ok(['auth-required','account-mismatch'].includes(result.status)); assert.deepEqual(result.sentences,[]); assert.equal(queries.length,0);
  }
  const denied=await harness({ error:{ code:'42501' } }).reader.loadSentences('burmese');
  assert.equal(denied.status,'access-denied'); assert.deepEqual(denied.sentences,[]);
  assert.equal((await harness({ denied:true }).reader.loadSentences('burmese')).status,'access-denied');
  assert.equal((await harness({ inactive:true }).reader.loadSentences('burmese')).status,'unsupported');
  assert.equal((await harness().reader.loadSentences('hindi')).status,'unsupported');
  assert.equal((await harness({ rows:[] }).reader.loadSentences('burmese')).status,'empty');
});
