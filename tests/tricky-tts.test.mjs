import test from 'node:test'
import assert from 'node:assert/strict'
import {ttsRequest,TtsBudget} from '../worker/tts.mjs'
import {normalizeTts,splitSpeech} from '../src/services/ttsConfig.js'
import worker from '../worker/index.mjs'
test('migrate removed provider settings; professional voice stays local',()=>{
 const p=normalizeTts({professional:{engine:'groq',browserVoice:'local'},romantic:{engine:'google',groqVoice:'hannah'}})
 assert.equal(p.professional.engine,'browser');assert.equal(p.professional.browserVoice,'local')
 assert.equal(p.companion.engine,'groq');assert.equal(p.romantic.engine,'groq');assert.equal(p.romantic.groqVoice,'hannah')
 assert.equal(normalizeTts({companion:{engine:'browser'}}).companion.engine,'browser')
 const text='Hello there '.repeat(60).trim();const chunks=splitSpeech(text,200);assert.ok(chunks.every(c=>c.length<=200));assert.equal(chunks.join(' '),text)
})
test('Orpheus WAV validation, error sanitization and provider allowlist',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let calls=0
 const wav=new Uint8Array(44);wav.set(new TextEncoder().encode('RIFF'),0);wav.set(new TextEncoder().encode('WAVE'),8)
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/audio/speech');assert.equal(init.headers.Authorization,'Bearer test');const b=JSON.parse(init.body);assert.equal(b.model,'canopylabs/orpheus-v1-english');assert.equal(b.voice,'hannah');assert.equal(b.response_format,'wav');assert.ok(b.input.length<=200);return new Response(wav)}
 const b={engine:'groq',text:'Hello',voice:'hannah',emotion:'playful'},env={GROQ_API_KEY:'test'}
 const r=await ttsRequest('/tts/speech',b,env);assert.equal(r.status,200);assert.equal((await r.json()).mime,'audio/wav');assert.equal(calls,1)
 for(const invalid of [{engine:'google'},{voice:'not-valid'},{text:'x'.repeat(201)}])assert.equal((await ttsRequest('/tts/speech',{...b,...invalid},env)).status,400)
 assert.equal(calls,1)
 for(const status of [401,403,400,404,429,500]){globalThis.fetch=async()=>new Response('secret upstream body',{status});const fail=await ttsRequest('/tts/speech',b,env);assert.equal(fail.status,status===429?429:502);assert.ok(!(await fail.text()).includes('secret upstream body'))}
 globalThis.fetch=async()=>new Response('invalid data');assert.equal((await ttsRequest('/tts/speech',b,env)).status,502)
})
test('owner authentication applies to retained voice endpoint and retired routes cannot invoke providers',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let count=0
 globalThis.fetch=async()=>{count++;throw Error('unexpected fetch')}
 const req=path=>new Request('https://worker.example'+path,{method:'POST',headers:{Origin:'https://localhost:5173','Content-Type':'application/json'},body:'{}'})
 const env={ALLOWED_ORIGINS:'https://localhost:5173'}
 assert.equal((await worker.fetch(req('/tts/speech'),env)).status,401)
 assert.equal((await worker.fetch(req('/tts/voices'),env)).status,404)
 assert.equal((await worker.fetch(req('/tts/usage'),env)).status,404)
 assert.equal(count,0)
 assert.equal((await new TtsBudget().fetch()).status,410)
})
