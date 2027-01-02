import test from 'node:test'
import assert from 'node:assert/strict'
import {quotaDecision,ttsRequest,TtsBudget} from '../worker/tts.mjs'
import {normalizeTts,splitSpeech,familyForVoice,billingPools,poolLimits} from '../src/services/ttsConfig.js'
import worker from '../worker/index.mjs'
const now=new Date('2027-01-02T12:00:00Z')
test('per-mode voice settings preserve defaults, selected engine and voice family',()=>{
 const p=normalizeTts({professional:{engine:'groq',groqVoice:'diana'},romantic:{engine:'google',family:'neural2',googleVoice:'en-IN-Neural2-A'}})
 assert.equal(p.professional.engine,'groq');assert.equal(p.companion.engine,'google');assert.equal(p.romantic.googleVoice,'en-IN-Neural2-A')
 assert.equal(normalizeTts().professional.engine,'browser');assert.equal(normalizeTts({companion:{engine:'evil'}}).companion.engine,'google')
 assert.equal(familyForVoice('en-IN-Chirp3-HD-Aoede'),'chirp');assert.equal(familyForVoice('en-US-Gemini-TTS-A'),null)
 assert.equal(billingPools.standard,billingPools.wavenet);assert.equal(billingPools.neural2,billingPools.polyglot)
 const text='Hello there '.repeat(60).trim();const chunks=splitSpeech(text,180);assert.ok(chunks.every(c=>c.length<=180));assert.equal(chunks.join(' '),text)
})
test('quota denies crossing monthly, daily and minute limits; resets only by server calendar',()=>{
 let s=quotaDecision(null,'chirp',200,now).state
 assert.equal(s.daily,200);assert.equal(s.totals.chirp,200)
 s.totals.chirp=poolLimits.chirp-1
 assert.equal(quotaDecision(s,'chirp',2,now).allowed,false)
 s.totals.chirp=0;s.daily=29999
 assert.equal(quotaDecision(s,'studio',2,now).allowed,false)
 s.daily=0;s.requests=10
 assert.equal(quotaDecision(s,'legacy',1,now).allowed,false)
 const next=quotaDecision(s,'chirp',12,new Date('2027-02-02T12:00:00Z'))
 assert.equal(next.allowed,true);assert.equal(next.state.daily,12);assert.equal(next.state.totals.chirp,12)
})
test('Google TTS never calls provider for disallowed voice, failed reservation, or missing budget; reserved before synthesis',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let calls=0,reserved=false
 globalThis.fetch=async(url,init)=>{calls++;assert.ok(reserved);assert.equal(url,'https://texttospeech.googleapis.com/v1/text:synthesize');assert.equal(init.headers['x-goog-api-key'],'fake');assert.equal(JSON.parse(init.body).voice.name,'en-IN-Chirp3-HD-Aoede');return Response.json({audioContent:'YWJj'})}
 const b={engine:'google',text:'Hello',voice:'en-IN-Chirp3-HD-Aoede'},env={GOOGLE_TTS_API_KEY:'fake'}
 assert.equal((await ttsRequest('/tts/speech',b,env)).status,503);assert.equal(calls,0)
 env.TTS_BUDGET={idFromName:()=>1,get:()=>({fetch:async(url,init)=>{assert.equal(JSON.parse(init.body).pool,'chirp');assert.equal(JSON.parse(init.body).bytes,5);return Response.json({}, {status:429})}})}
 assert.equal((await ttsRequest('/tts/speech',b,env)).status,429);assert.equal(calls,0)
 env.TTS_BUDGET.get=()=>({fetch:async()=>{reserved=true;return Response.json({allowed:true})}})
 const result=await ttsRequest('/tts/speech',b,env);assert.equal(result.status,200);assert.equal((await result.json()).mime,'audio/mpeg')
 assert.equal((await ttsRequest('/tts/speech',{...b,voice:'en-US-Gemini-TTS-A'},env)).status,400);assert.equal(calls,1)
})
test('Orpheus uses existing key and returns audio; no provider fallback',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let count=0
 globalThis.fetch=async(url,init)=>{count++;assert.match(url,/api\.groq\.com/);assert.equal(init.headers.Authorization,'Bearer test');assert.equal(JSON.parse(init.body).voice,'hannah');return new Response(new Uint8Array([1,2,3]))}
 const r=await ttsRequest('/tts/speech',{engine:'groq',text:'Hello',voice:'hannah',emotion:'playful'},{GROQ_API_KEY:'test'})
 assert.equal(r.status,200);assert.equal((await r.json()).mime,'audio/wav');assert.equal(count,1)
 globalThis.fetch=async()=>{count++;return new Response('',{status:429})}
 assert.equal((await ttsRequest('/tts/speech',{engine:'groq',text:'Hello',voice:'hannah'},{GROQ_API_KEY:'test'})).status,429);assert.equal(count,2)
})
test('owner authentication also applies to voice endpoint',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let count=0
 globalThis.fetch=async()=>{count++;throw Error('unexpected fetch')}
 const r=await worker.fetch(new Request('https://worker.example/tts/speech',{method:'POST',headers:{Origin:'https://localhost:5173','Content-Type':'application/json'},body:'{}'}),{ALLOWED_ORIGINS:'https://localhost:5173'})
 assert.equal(r.status,401);assert.equal(count,0)
})
test('durable reservation persists transactionally; usage is read-only and failure blocks',async()=>{
 const m=new Map(),ctx={storage:{get:k=>m.get(k),transaction:async cb=>cb({get:k=>m.get(k),put:(k,v)=>m.set(k,v)})}},obj=new TtsBudget(ctx)
 const req=body=>new Request('https://budget.internal/reserve',{method:'POST',body:JSON.stringify(body)})
 assert.equal((await obj.fetch(req({pool:'legacy',bytes:120}))).status,200)
 assert.equal((await obj.fetch(req({status:true}))).status,200);assert.equal(m.get('usage').totals.legacy,120)
 ctx.storage.transaction=async()=>{throw Error('offline')}
 assert.equal((await obj.fetch(req({pool:'legacy',bytes:30}))).status,503)
})
