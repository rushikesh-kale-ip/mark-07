import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker from '../worker/index.mjs'
const config=readFileSync(new URL('../worker/wrangler.toml',import.meta.url),'utf8')
const rate=Number(config.match(/simple\s*=\s*\{\s*limit\s*=\s*(\d+)\s*,\s*period\s*=\s*60\s*\}/)?.[1])
const origin='https://localhost:5173',owner='005123456789012AAA',org='00D123456789012AAA'
function mockRate(limit){
  const counts=new Map()
  return {limit:async({key})=>{const count=(counts.get(key)||0)+1;counts.set(key,count);return {success:count<=limit}}}
}
function env(cap){return {ALLOWED_ORIGINS:origin,SALESFORCE_ORIGIN:'https://example.my.salesforce.com',OWNER_USER_ID:owner,OWNER_ORG_ID:org,GROQ_API_KEY:'mock-groq-secret',GEMINI_API_KEY:'mock-google-secret',CHAT_MODEL:'chat',VISION_MODEL:'vision',STT_MODEL:'whisper',AI_LIMIT:mockRate(cap)}}
function req(path,body,isAudio=false){return new Request('https://worker.example'+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer mock-owner-session','Content-Type':isAudio?'audio/webm':'application/json'},body:isAudio?body:JSON.stringify(body)})}
const speakBody={text:'Hello Rushikesh.',voice:'sola',emotion:'playful'}
const chatBody={mode:'nova',text:JSON.stringify({request:'Hey cutie'}),voiceMode:true,language:'en'}
const originalFetch=globalThis.fetch
test('old 12-request cap reproduces the reported 429; new 60-request cap allows the voice loop and remains bounded',async t=>{
  t.after(()=>{globalThis.fetch=originalFetch})
  let googleCalls=0
  globalThis.fetch=async url=>{
    if(url.includes('salesforce'))return Response.json({user_id:owner,organization_id:org})
    if(url.includes('generativelanguage')){googleCalls++;return Response.json({candidates:[{content:{parts:[{inlineData:{data:'AQIDBA==',mimeType:'audio/L16;rate=24000'}}]}}]})}
    if(url.endsWith('/transcriptions'))return Response.json({text:'Hey cutie'})
    return Response.json({choices:[{message:{content:JSON.stringify({action:'reply',text:'Hello Rushikesh.',speech:'Hello Rushikesh.',emotion:'playful'})}}]})
  }
  const old=env(12)
  for(let i=0;i<12;i++)assert.equal((await worker.fetch(req('/speak',speakBody),old)).status,200)
  let r=await worker.fetch(req('/speak',speakBody),old)
  assert.equal(r.status,429);assert.match((await r.json()).error,/MARK 07 gateway rate limit/)
  assert.equal(googleCalls,12,'limited request must not reach Google')
  assert.equal(rate,60)
  const updated=env(rate)
  // One connection and ten voice turns, including one background memory
  // request per turn, are well below the configured cap.
  r=await worker.fetch(req('/connect',{}),updated);assert.equal(r.status,200)
  for(let i=0;i<10;i++){
    r=await worker.fetch(req('/transcribe?lang=en',new Uint8Array([1,2,3]),true),updated);assert.equal(r.status,200)
    r=await worker.fetch(req('/chat',chatBody),updated);assert.equal(r.status,200)
    r=await worker.fetch(req('/chat',{mode:'memory',language:'en',text:'Summarize previous conversation.'}),updated);assert.equal(r.status,200)
    r=await worker.fetch(req('/speak',speakBody),updated);assert.equal(r.status,200);assert.equal((await r.json()).voice,'Sola')
  }
  for(let i=41;i<60;i++)assert.equal((await worker.fetch(req('/speak',speakBody),updated)).status,200)
  r=await worker.fetch(req('/speak',speakBody),updated);assert.equal(r.status,429)
  assert.match((await r.json()).error,/MARK 07 gateway rate limit/)
})
test('CORS preflight succeeds independently; upstream Google 429 is distinguished from Worker throttling',async t=>{
  t.after(()=>{globalThis.fetch=originalFetch})
  let googleCalls=0
  globalThis.fetch=async url=>{
    if(url.includes('salesforce'))return Response.json({user_id:owner,organization_id:org})
    googleCalls++;return Response.json({error:{message:'mock sensitive provider message'}},{status:429})
  }
  const e=env(rate)
  let r=await worker.fetch(new Request('https://worker.example/speak',{method:'OPTIONS',headers:{Origin:origin}}),e)
  assert.equal(r.status,204);assert.equal(googleCalls,0)
  r=await worker.fetch(req('/speak',speakBody),e);assert.equal(r.status,429);assert.equal(googleCalls,1)
  const result=await r.json();assert.match(result.error,/Google HTTP 429/);assert.doesNotMatch(result.error,/mock sensitive/)
})
test('Google timeout and provider errors return distinct safe diagnostics',async t=>{
  t.after(()=>{globalThis.fetch=originalFetch})
  let responseStatus=403
  globalThis.fetch=async url=>{
    if(url.includes('salesforce'))return Response.json({user_id:owner,organization_id:org})
    if(responseStatus==='timeout')throw new DOMException('mock provider timeout','TimeoutError')
    return Response.json({error:{message:'mock sensitive message'}},{status:responseStatus})
  }
  const e=env(rate)
  let r=await worker.fetch(req('/speak',speakBody),e);assert.equal(r.status,502);assert.match((await r.json()).error,/Google HTTP 403/)
  responseStatus=400;r=await worker.fetch(req('/speak',speakBody),e);assert.equal(r.status,502);assert.match((await r.json()).error,/Google HTTP 400/)
  responseStatus='timeout';r=await worker.fetch(req('/speak',speakBody),e);assert.equal(r.status,504);assert.match((await r.json()).error,/90 seconds/)
})
