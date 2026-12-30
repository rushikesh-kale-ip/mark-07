import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'

test('startup shell has self-contained layout and an explicit cache-bypass retry',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
 assert.match(html,/#m07-bootstrap\s*\{[^}]*place-items:center/)
 assert.match(html,/setTimeout\(showRecovery,12000\)/)
 assert.match(html,/url\.searchParams\.set\('m07_retry'/)
 assert.match(html,/location\.replace\(url\.href\)/)
})

test('worker updates shell online, keeps coherent offline fallback, never intercepts Salesforce',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'mark07-pwa-'))
 try {
  mkdirSync(join(dir,'dist','assets'),{recursive:true})
  writeFileSync(join(dir,'dist','index.html'),'cached html')
  for(const icon of ['mark07-logo.png','mark07-app-v24-192.png','512.png','mark07-app-v24-512.png','mark07-dark-logo.png']){
   writeFileSync(join(dir,'dist',icon),'fixture')
  }
  writeFileSync(join(dir,'dist','assets','app-new.js'),'new js')
  execFileSync(process.execPath,[fileURLToPath(new URL('../offline.mjs',import.meta.url))],{cwd:dir})
  const root='https://example.test/mark07/'
  const prefix='mark07:'+root+':'
  const stores=new Map([[prefix+'older',new Map()],[prefix+'previous',new Map([[root+'assets/app-old.js','old js']])]])
  const events={}
  let skip=0,claim=0,online=true,failInstall=false
  const caches={
   keys:async()=>[...stores.keys()],
   delete:async k=>stores.delete(k),
   open:async k=>{
    if(!stores.has(k))stores.set(k,new Map())
    const contents=stores.get(k)
    return {addAll:async files=>{if(failInstall)throw Error('missing asset');for(const f of files)contents.set(f,f.endsWith('index.html')?'cached html':'new js')},match:async r=>contents.get(typeof r==='string'?r:r.url)}
   }
  }
  runInNewContext(readFileSync(join(dir,'dist','sw.js'),'utf8'),{
   self:{registration:{scope:root},clients:{claim:async()=>{claim++}},skipWaiting:async()=>{skip++},addEventListener:(name,fn)=>events[name]=fn},
   caches, URL, Response, AbortController,setTimeout,clearTimeout,importScripts:()=>{},
   fetch:async(r,options)=>{if(!online)throw Error('offline');if(r.mode==='navigate')assert.equal(options.cache,'no-store');return new Response('online html')}
  })
  const lifecycle=name=>{let work;events[name]({waitUntil:p=>work=p});return work}
  failInstall=true;await assert.rejects(lifecycle('install'),/missing asset/);assert.equal(skip,0)
  failInstall=false;await lifecycle('install');assert.equal(skip,1)
  await lifecycle('activate');assert.equal(claim,1);assert.ok(!stores.has(prefix+'older'));assert.ok(stores.has(prefix+'previous'))
  function request(url,mode='navigate',method='GET'){
   let result;events.fetch({request:{url,mode,method},respondWith:p=>result=p});return result
  }
  assert.equal(await (await request(root+'?code=temporary&state=test')).text(),'online html')
  online=false
  assert.equal(await request(root+'?m07_retry=1'),'cached html')
  assert.equal(await request(root+'assets/app-new.js','cors'),'new js')
  assert.equal(await request(root+'assets/app-old.js','cors'),'old js')
  assert.equal(request('https://salesforce.example/services/data','cors'),undefined)
  assert.equal(request(root+'api','cors','POST'),undefined)
  for(const icon of ['mark07-logo.png','mark07-app-v24-192.png'])assert.equal(await request(root+icon,'cors'),'new js')
  for(const icon of ['512.png','mark07-app-v24-512.png','mark07-dark-logo.png'])assert.equal(request(root+icon,'cors'),undefined)
 } finally {rmSync(dir,{recursive:true,force:true})}
})
