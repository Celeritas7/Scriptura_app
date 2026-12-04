const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function store(){
  const values={
    'sb-scriptura-ref-auth-token':'scriptura session',
    'sb-scriptura-ref-auth-token-code-verifier':'verifier',
    'sb-ulgrfumbwjovbjzjiems-auth-token':'KG session',
    'sb-other-ref-auth-token':'other app session',
    'scriptura.stats.burmese':'stats',
    'scriptura.savedInk.burmese':'saved strokes',
    'scriptura.writing.v1.scoped.burmese.attempt':'local-only result',
    'scriptura.lesson.v1.scoped.burmese.unit':'local-only position',
    'scriptura.theme':'dusk'
  };
  const localStorage={...values};
  Object.defineProperties(localStorage,{
    getItem:{value:key=>localStorage[key]??null},
    setItem:{value:(key,value)=>{localStorage[key]=value;}},
    removeItem:{value:key=>delete localStorage[key]}
  });
  const context={window:{SCRIPTURA_SUPABASE:{url:'https://scriptura-ref.supabase.co',anonKey:'public'}},localStorage,URL};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../lib/store.js'),'utf8'),context);
  return {localStorage,cloud:context.window.ScripturaCloud};
}
test('sign-out cleanup clears only Scriptura session and shared progress, retaining other apps and scoped local-only work',()=>{
  const {localStorage,cloud}=store();cloud.clearDevice();
  for(const key of ['sb-scriptura-ref-auth-token','sb-scriptura-ref-auth-token-code-verifier','scriptura.stats.burmese','scriptura.savedInk.burmese'])assert.equal(localStorage.getItem(key),null);
  for(const key of ['sb-ulgrfumbwjovbjzjiems-auth-token','sb-other-ref-auth-token','scriptura.writing.v1.scoped.burmese.attempt','scriptura.lesson.v1.scoped.burmese.unit','scriptura.theme'])assert.ok(localStorage.getItem(key));
});
test('account-switch cleanup preserves the newly signed-in Scriptura session',()=>{
  const {localStorage,cloud}=store();cloud.clearDevice({keepSession:true});
  assert.ok(localStorage.getItem('sb-scriptura-ref-auth-token'));
  assert.equal(localStorage.getItem('scriptura.stats.burmese'),null);
});
