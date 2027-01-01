import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
// Exercise the actual encrypted vault and transport using a small IndexedDB transaction double.
test('refresh token survives reload, rotates on 401, coalesces requests and clears on logout',async t=>{
  const persistent=new Map(),session=new Map(),dbStore=new Map()
  globalThis.localStorage={getItem:k=>persistent.get(k),setItem:(k,v)=>persistent.set(k,v),removeItem:k=>persistent.delete(k)}
  globalThis.sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)}
  globalThis.window={location:{pathname:'/',search:'?code=x&state=y'},history:{replaceState(){}},addEventListener(){}}
  globalThis.document={title:'MARK 07'}
  let chain=Promise.resolve()
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_name,fn)=>{const p=chain.then(fn);chain=p.catch(()=>{});return p}}})
  globalThis.indexedDB={open(){const req={result:{close(){},createObjectStore(){},transaction(){const tx={objectStore:()=>({
    get(k){return action(()=>dbStore.get(k))},put(v,k){return action(()=>{dbStore.set(k,v);return k})},delete(k){return action(()=>dbStore.delete(k))}
  })};function action(fn){const r={result:fn()};queueMicrotask(()=>tx.oncomplete());return r}return tx}}};queueMicrotask(()=>req.onsuccess());return req}}
  const makeServer=()=>createServer({configFile:false,envDir:false,server:{middlewareMode:true,hmr:false},appType:'custom',plugins:[{name:'mock-domain',enforce:'pre',transform(code,id){if(id.endsWith('/salesforce.config.js'))return code.replace('import.meta.env.VITE_SF_DOMAIN',"'https://example.invalid'").replace('import.meta.env.VITE_SF_CLIENT_ID',"'client'")}}]})
  let renewals=0,revoked=[],expire=false,transient=false,invalid=false
  globalThis.fetch=async(url,init)=>{
    const path=new URL(url).pathname
    if(path.endsWith('/token')){
      if(init.body.get('grant_type')==='authorization_code')return Response.json({access_token:'a0',refresh_token:'r0'})
      assert.equal(init.body.get('refresh_token'),'r'+renewals);
      if(transient)return new Response(null,{status:503})
      if(invalid)return Response.json({error:'invalid_grant'},{status:400})
      renewals++
      return Response.json({access_token:'a'+renewals,refresh_token:'r'+renewals})
    }
    if(path.endsWith('/revoke')){revoked.push(init.body.get('token'));return new Response(null,{status:200})}
    if(path.startsWith('/services/data/'))return new Response(null,{status:401})
    if(expire&&init.headers.Authorization==='Bearer a1')return new Response(null,{status:401})
    return Response.json({ok:true,data:{}})
  }
  let a=await makeServer();t.after(()=>a.close())
  let auth=await a.ssrLoadModule('/src/services/authService.js')
  session.set('mark07_oauth_state','y');session.set('mark07_code_verifier','verifier')
  assert.equal(await auth.handleCallback(),true)
  assert.equal(dbStore.get('refresh').key.extractable,false)
  assert.ok(dbStore.get('refresh').cipher instanceof ArrayBuffer)
  assert.equal(JSON.stringify([...persistent]),'[["mark07:resume-preference","1"]]')
  await a.close()
  window.location.search=''
  const b=await makeServer();t.after(()=>b.close())
  auth=await b.ssrLoadModule('/src/services/authService.js')
  assert.equal(await auth.handleCallback(),true);assert.equal(renewals,1)
  expire=true;transient=true
  await assert.rejects(auth.requestMark07('dashboard'),/renewal unavailable/)
  assert.equal(dbStore.size,1);assert.equal(auth.wantsResume(),true)
  transient=false
  await Promise.all([auth.requestMark07('dashboard'),auth.requestMark07('dashboard')])
  assert.equal(renewals,2)
  assert.equal(await auth.logout(),true);assert.ok(revoked.includes('r2'));assert.equal(dbStore.size,0)
  await assert.rejects(auth.requestMark07('dashboard'),/SESSION_EXPIRED/)
  // Sign in again, then simulate a revoked refresh grant on a fresh app instance.
  renewals=0;expire=false
  window.location.search='?code=x&state=y';session.set('mark07_oauth_state','y');session.set('mark07_code_verifier','verifier')
  assert.equal(await auth.handleCallback(),true)
  const c=await makeServer();t.after(()=>c.close());window.location.search='';invalid=true
  const fresh=await c.ssrLoadModule('/src/services/authService.js')
  assert.equal(await fresh.handleCallback(),false);assert.equal(dbStore.size,0);assert.equal(fresh.wantsResume(),false)
})
