import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {currentSlot,encodeLog,decodeLog} from '../src/components/day/timeLogCodec.js'
import {sectionPayload,createV2Client} from '../src/services/v2Client.js'

test('slot selection follows the Salesforce time zone at midnight and 3-hour boundaries',()=>{
  for(const [time,expected] of [['18:30','00'],['21:30','03'],['00:30','06'],['03:30','09'],['18:29','21']])
    assert.equal(currentSlot('Asia/Kolkata',new Date('2026-12-30T'+time+':00Z')),expected)
})

test('time log updates preserve other blocks, task delete reaches V2, logout revokes and clears access',async t=>{
  const store=new Map(),persistent=new Map()
  globalThis.localStorage={getItem:k=>persistent.get(k),setItem:(k,v)=>persistent.set(k,v),removeItem:k=>persistent.delete(k)}
  globalThis.sessionStorage={getItem:k=>store.get(k),removeItem:k=>store.delete(k),setItem:(k,v)=>store.set(k,v)}
  globalThis.window={location:{pathname:'/',search:'?code=sample&state=check'},history:{replaceState(){}},addEventListener(){}}
  globalThis.document={title:'MARK 07'}
  const server=await createServer({configFile:false,envDir:false,server:{middlewareMode:true,hmr:false},appType:'custom',plugins:[{
    name:'mock-domain',enforce:'pre',transform(code,id){
      if(id.endsWith('/salesforce.config.js'))return code.replace('import.meta.env.VITE_SF_DOMAIN',"'https://example.invalid'")
    }
  }]})
  t.after(()=>server.close())
  const {handleCallback,requestMark07,logout,wantsResume,login}=await server.ssrLoadModule('/src/services/authService.js')
  const client=createV2Client(requestMark07)
  const calls=[]
  let saved, revoked=false
  globalThis.fetch=async(url,init)=>{
    const path=new URL(url).pathname
    calls.push(path)
    if(path.endsWith('/token')){
      assert.equal(init.redirect,'error')
      assert.equal(init.credentials,'omit')
      assert.equal(init.cache,'no-store')
      assert.equal(init.body.get('code_verifier'),'mock')
      return Response.json({access_token:'mock'})
    }
    if(path.endsWith('/revoke')){
      assert.equal(init.body.get('token'),'mock')
      revoked=true
      return new Response(null,{status:200})
    }
    assert.equal(init.headers.Authorization,'Bearer mock')
    if(revoked && path.startsWith('/services/data/'))return new Response(null,{status:401})
    if(init.method==='PUT'){
      const body=JSON.parse(init.body)
      assert.equal(body.section,'timeLog')
      assert.equal(body.expectedRevision,0)
      saved={date:body.date,inputs:{timeLog:body.values},revision:1}
    }
    return Response.json({ok:true,data:saved})
  }
  store.set('mark07_oauth_state','check')
  store.set('mark07_code_verifier','mock')
  assert.equal(await handleCallback(),true)
  assert.equal(wantsResume(),true)
  assert.deepEqual([...persistent.entries()],[['mark07:resume-preference','1']])
  const date='2026-12-30'
  const notes={'06':'First','09':'Edited','00':'Last'}
  await client.saveSection(sectionPayload(date,'timeLog',{text:encodeLog(notes)},0,'mock-request'))
  assert.deepEqual(decodeLog((await client.dayHistory(date)).inputs.timeLog.text),notes)
  await client.deleteTask('sample')
  assert.ok(calls.includes('/services/apexrest/mark07/v2/tasks/sample/delete'))
  store.set('mark07_logged_in','true')
  store.set('mark07:returnPath','/today')
  assert.equal(await logout(),true)
  assert.equal(store.size,0)
  assert.equal(wantsResume(),false)
  assert.equal(persistent.size,0)
  assert.ok(calls.includes('/services/apexrest/mark07/v1/logout/'))
  assert.ok(calls.includes('/services/oauth2/revoke'))
  assert.ok(calls.at(-1).startsWith('/services/data/'))
  await assert.rejects(client.daily(date),/SESSION_EXPIRED/)
  persistent.set('mark07:resume-preference','1')
  let authUrl
  window.location.assign=url=>authUrl=new URL(url)
  await login(true)
  assert.equal(authUrl.searchParams.get('prompt'),'none')
  assert.equal(authUrl.searchParams.get('code_challenge_method'),'S256')
  assert.equal(wantsResume(),false)
  window.location.search='?error=login_required&state='+store.get('mark07_oauth_state')
  assert.equal(await handleCallback(),false)
  assert.equal(wantsResume(),false)
})
