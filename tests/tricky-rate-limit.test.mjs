import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.mjs'
const origin='https://localhost:5173',owner='005123456789012AAA',org='00D123456789012AAA'
function env(cap){const counts=new Map();return {ALLOWED_ORIGINS:origin,SALESFORCE_ORIGIN:'https://example.my.salesforce.com',OWNER_USER_ID:owner,OWNER_ORG_ID:org,GROQ_API_KEY:'mock',CHAT_MODEL:'chat',VISION_MODEL:'vision',STT_MODEL:'whisper',AI_LIMIT:{limit:async({key})=>{const n=(counts.get(key)||0)+1;counts.set(key,n);return {success:n<=cap}}}}}
function req(path,body={},audio=false){return new Request('https://worker.example'+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer mock-owner-session','Content-Type':audio?'audio/webm':'application/json'},body:audio?body:JSON.stringify(body)})}
test('local voice has no gateway route; owner and Groq quota limits still apply',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original);let provider=0
 globalThis.fetch=async url=>{if(url.includes('salesforce'))return Response.json({user_id:owner,organization_id:org});assert.match(url,/api\.groq\.com/);provider++;return Response.json({choices:[{message:{content:'Hello'}}]})}
 const e=env(3);assert.equal((await worker.fetch(req('/speak'),e)).status,404);assert.equal(provider,0)
 for(let i=0;i<3;i++)assert.equal((await worker.fetch(req('/connect'),e)).status,200)
 assert.equal((await worker.fetch(req('/connect'),e)).status,429);assert.equal(provider,3)
})
test('Groq provider quota error is safe and distinct from retired speech provider',async t=>{
 const original=globalThis.fetch;t.after(()=>globalThis.fetch=original)
 globalThis.fetch=async url=>url.includes('salesforce')?Response.json({user_id:owner,organization_id:org}):Response.json({error:'private upstream error'},{status:429})
 const r=await worker.fetch(req('/connect'),env(60));assert.equal(r.status,429);assert.match((await r.json()).error,/Groq usage limit/)
})
