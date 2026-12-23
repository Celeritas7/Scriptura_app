// Integrated app smoke with synthetic data. Every external request is fulfilled
// or blocked locally; no real account, database or audio provider is contacted.
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.jsx':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)) {res.writeHead(403);res.end();return;}
  fs.readFile(file,(error,body)=>{res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(error?'missing':body);});
});
const externalFiles={
  'https://unpkg.com/react@18.3.1/umd/react.development.js':path.join(path.dirname(require.resolve('react/package.json')),'umd/react.development.js'),
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js':path.join(path.dirname(require.resolve('react-dom/package.json')),'umd/react-dom.development.js'),
  'https://unpkg.com/@babel/standalone@7.29.0/babel.min.js':path.join(path.dirname(require.resolve('@babel/standalone')),'babel.min.js')
};
const stubSDK=`
  window.__writes=[];window.__kgApproved=false;window.__kgUser='fixture-kg-a';
  window.supabase={createClient(url){
    const kg=url.includes('ulgrfumbwjovbjzjiems');
    const user=()=>kg&&window.__kgApproved?{id:window.__kgUser,email:'fixture@example.test'}:null;
    return {auth:{
      async getSession(){return {data:{session:user()?{user:user()}:null}}},
      async getUser(){return {data:{user:user()}}},
      onAuthStateChange(cb){queueMicrotask(()=>cb('INITIAL_SESSION',user()?{user:user()}:null));return {data:{subscription:{unsubscribe(){}}}}}
    },from(table){let filters={},first=0,last=199;
      const q={select(){return q},eq(k,v){filters[k]=v;return q},order(){return q},range(a,b){first=a;last=b;return q},abortSignal(){return q},
        upsert(){window.__writes.push(table);throw Error('Unexpected database write')},insert(){window.__writes.push(table);throw Error('Unexpected database write')},
        then(resolve,reject){
          let data=[];
          if(table==='kg_chart_languages')data=[{code:filters.code,name_english:filters.code==='my'?'Burmese':'Japanese',is_active:true}];
          if(table==='kg_chart_vocabulary')data=Array.from({length:30},(_,i)=>({id:'fixture-'+i,english_text:'Sample word '+(i+1),image_filename:'emoji:🍎',
            topic:{id:i%2?'food':'fruits',is_hidden:false,icon:'🍎'},translations:[{language_code:filters['translations.language_code'],native_text:filters['translations.language_code']==='ja'?'りんご':['က','ခ','ဂ'][i%3],devanagari:'क',pronunciation:{}}]}));
          if(table==='kg_chart_sentences')data=filters.language_code==='my'?[
            {id:'sentence-1',language_code:'my',group_name:'Greetings',native_text:'ကျွန်တော် ကျောင်းသွားတယ်။',english_text:'I go to school.',sort_order:1},
            {id:'sentence-2',language_code:'my',group_name:'Greetings',native_text:'မင်္ဂလာပါ ခင်ဗျာ။',english_text:'Hello.',sort_order:2}]:[];
          const count=data.length;if(table==='kg_chart_vocabulary'||table==='kg_chart_sentences')data=data.slice(first,last+1);
          return Promise.resolve({data,count,error:null}).then(resolve,reject);
        }};return q;
    }};
  }};
`;
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.SCRIPTURA_BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const errors=[];let page;
  try{
    const context=await browser.newContext({viewport:{width:1365,height:900}});
    await context.route('**/*',async route=>{
      const url=route.request().url();
      if(url.startsWith(origin))return route.continue();
      if(externalFiles[url])return route.fulfill({body:fs.readFileSync(externalFiles[url]),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
      if(url.includes('/@supabase/supabase-js@2'))return route.fulfill({body:stubSDK,contentType:'application/javascript'});
      if(url.includes('akatsuki-broadcast'))return route.fulfill({body:'window.AkatsukiBroadcast=null;',contentType:'application/javascript'});
      if(url.includes('fonts.googleapis.com'))return route.fulfill({body:'',contentType:'text/css'});
      return route.fulfill({body:'{}',contentType:'application/json',headers:{'access-control-allow-origin':'*'}});
    });
    await context.addInitScript(()=>{localStorage.setItem('scriptura.authSkip','1');});
    page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin);
    await page.getByRole('button',{name:'Change script, current script Burmese'}).waitFor();
    await page.getByRole('button',{name:'Start lesson',exact:true}).waitFor();
    const nav=()=>page.locator('nav[aria-label="Main navigation"]:visible');
    assert.deepEqual(await nav().getByRole('button').allTextContents(),['Home','Lessons','Practice','Review','Progress']);
    const overflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'No horizontal page overflow');
    await overflow();
    await page.getByRole('button',{name:/Theme: Midnight/}).click();
    await page.getByRole('button',{name:/Change script/}).click();
    await page.getByRole('dialog').getByRole('button',{name:/Hiragana/}).click();
    await page.reload();
    await page.getByRole('button',{name:/Change script, current script Hiragana/}).waitFor();
    await page.getByRole('button',{name:/Theme: Dusk/}).waitFor();
    await page.getByRole('button',{name:/Change script/}).click();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(),0);
    assert.match(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),/Change script/);
    await page.getByRole('button',{name:/Change script/}).click();
    await page.getByRole('dialog').getByRole('button',{name:/Burmese/}).click();
    await nav().getByRole('button',{name:'Practice',exact:true}).click();
    await page.getByRole('heading',{name:'Burmese practice'}).waitFor();
    await page.getByRole('button',{name:/KG word library/}).click();
    await page.getByRole('heading',{name:'Connect your KG Chart account'}).waitFor();
    await page.evaluate(()=>{window.__kgApproved=true;window.ScripturaVocabulary.clear();});
    await page.getByText('30 of 30 words available',{exact:true}).waitFor();
    assert.equal(await page.locator('.vocab-word').count(),24);
    await page.getByRole('button',{name:'Next',exact:true}).click();
    assert.equal(await page.locator('.vocab-word').count(),6);
    await page.getByLabel('Search words').fill('Sample word 1');
    await page.getByText('11 of 30 words match your filters',{exact:true}).waitFor();
    await page.getByLabel('Topic',{exact:true}).selectOption('fruits');
    await page.getByText('6 of 30 words match your filters',{exact:true}).waitFor();
    await overflow();
    fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
    await page.screenshot({path:path.join(root,'test-results/vocabulary-desktop.png'),fullPage:true});
    await page.getByRole('button',{name:'Practise these words',exact:true}).click();
    await page.getByRole('heading',{name:/writing tests/i}).waitFor();
    assert.equal(await page.locator('header.cc-bar').count(),0);
    // Sentence mode reads KG sentences through the same read-only session.
    await page.getByRole('button',{name:/^Sentence Put the words/}).click();
    await page.getByRole('heading',{name:'Which sentences'}).waitFor();
    await page.getByText('2 sentences available',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Start sentence test',exact:true}).click();
    await page.locator('.writing-pool .writing-tile').first().waitFor();
    await page.getByRole('button',{name:'Back to setup',exact:true}).click();
    await page.getByRole('button',{name:/^Type Spell the word/}).click();
    assert.deepEqual(await page.evaluate(()=>window.__writes),[]);
    await page.getByRole('button',{name:'Back to practice',exact:true}).click();
    await page.setViewportSize({width:390,height:844});
    await overflow();
    assert.equal(await nav().getByRole('button').count(),5);
    await page.screenshot({path:path.join(root,'test-results/practice-mobile.png'),fullPage:true});
    await page.getByRole('button',{name:/Handwriting Trace/}).click();
    await page.getByRole('button',{name:'Focus mode',exact:true}).click();
    const focus=page.getByRole('dialog');
    await focus.waitFor();
    assert.equal(await focus.locator('canvas').count(),1);
    const canvas=await focus.locator('canvas').boundingBox();
    assert.ok(Math.abs(canvas.width-canvas.height)<2,'Phone focus canvas must be square');
    await page.screenshot({path:path.join(root,'test-results/handwriting-mobile.png')});
    await page.getByRole('button',{name:'Back to sheet',exact:true}).click();
    await nav().getByRole('button',{name:'Progress',exact:true}).click();
    await overflow();
    await page.locator('button[aria-label^="Practise "]').first().click();
    await page.getByRole('button',{name:'Start tracing',exact:true}).waitFor();
    await page.getByRole('button',{name:'Exit lesson',exact:true}).click();
    await page.setViewportSize({width:1024,height:768});
    assert.equal(await nav().getByRole('button').count(),5);
    await overflow();
    await page.screenshot({path:path.join(root,'test-results/lessons-tablet.png'),fullPage:true});
    assert.deepEqual(await page.evaluate(()=>window.__writes),[]);
    assert.deepEqual(errors,[]);
    console.log('Integrated UI smoke passed: desktop/tablet/phone, navigation/preferences, live-reader states/filter/paging/practice launch, focused canvas and exact character links. No database writes or external services.');
  }catch(error){
    fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
    if(page){await page.screenshot({path:path.join(root,'test-results/smoke-failure.png'),fullPage:true}).catch(()=>{});console.error('Page errors:',errors);console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,1500));}
    throw error;
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
