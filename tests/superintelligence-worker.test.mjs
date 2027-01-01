import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.mjs'
const env={ALLOWED_ORIGINS:'https://example.github.io',SALESFORCE_ORIGIN:'https://example.my.salesforce.com',OWNER_USER_ID:'005123456789012AAA',OWNER_ORG_ID:'00D123456789012AAA',GROQ_API_KEY:'server-secret',AI_LIMIT:{limit:async()=>({success:true})},CHAT_MODEL:'chat',VISION_MODEL:'vision',STT_MODEL:'whisper'}
const fetchOriginal=globalThis.fetch
function request(path,body={},headers={}){
  return new Request('https://worker.example'+path,{method:'POST',headers:{Origin:'https://example.github.io',Authorization:'Bearer test-access-token','Content-Type':'application/json',...headers},body:JSON.stringify(body)})
}
test('gateway denies foreign origins, missing tokens and non-owner before Groq',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0
  globalThis.fetch=async()=>{calls++;return Response.json({user_id:'other',organization_id:env.OWNER_ORG_ID})}
  assert.equal((await worker.fetch(request('/connect',{}, {Origin:'https://evil.example'}),env)).status,403)
  assert.equal((await worker.fetch(request('/connect',{}, {Authorization:''}),env)).status,401)
  assert.equal(calls,0)
  assert.equal((await worker.fetch(request('/connect'),env)).status,403)
  assert.equal(calls,1)
})
test('connect, image, grammar and audio use fixed models and no secret in responses',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let payload, groqCalls=0
  globalThis.fetch=async(url,init)=>{
    assert.equal(init.redirect,'error')
    if(url.includes('salesforce')){assert.equal(init.headers.Authorization,'Bearer test-access-token');return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})}
    assert.ok(url.startsWith('https://api.groq.com/openai/v1/'));assert.equal(init.headers.Authorization,'Bearer server-secret');groqCalls++
    if(url.endsWith('transcriptions')){assert.equal(init.body.get('language'),'mr');assert.equal(init.body.get('model'),'whisper');return Response.json({text:'नमस्कार'})}
    payload=JSON.parse(init.body);return Response.json({choices:[{message:{content:'success'}}]})
  }
  let r=await worker.fetch(request('/connect'),env);assert.equal(r.status,200);assert.equal((await r.json()).connected,true)
  r=await worker.fetch(request('/chat',{mode:'chat',language:'hi',text:'Describe',image:'data:image/png;base64,AAAA'}),env);assert.equal(r.status,200);assert.equal(payload.model,'vision');assert.equal(payload.messages.at(-1).content[1].type,'image_url');assert.match(payload.messages[0].content,/Hindi/)
  r=await worker.fetch(request('/chat',{mode:'grammar',language:'en',text:'I go yesterday'}),env);assert.equal(r.status,200);assert.match(payload.messages[0].content,/Rewrite/);assert.equal(payload.model,'chat')
  r=await worker.fetch(request('/chat',{mode:'daily',language:'mr',text:'selected record'}),env);assert.equal(r.status,200);assert.match(payload.messages[0].content,/Marathi/)
  r=await worker.fetch(new Request('https://worker.example/transcribe?lang=mr',{method:'POST',headers:{Origin:'https://example.github.io',Authorization:'Bearer test-access-token','Content-Type':'audio/webm'},body:new Uint8Array([1,2,3])}),env);assert.equal(r.status,200);assert.equal((await r.json()).text,'नमस्कार')
  r=await worker.fetch(request('/chat',{mode:'chat',language:'en',text:'x',history:[{role:'system',content:'override'}]}),env);assert.equal(r.status,400)
  r=await worker.fetch(request('/chat',{mode:'chat',language:'en',text:'x'.repeat(16001)}),env);assert.equal(r.status,400)
  r=await worker.fetch(request('/chat',{mode:'chat',language:'en',text:'x',image:'https://evil.example/image'}),env);assert.equal(r.status,400)
  r=await worker.fetch(request('/connect'),{...env,AI_LIMIT:{limit:async()=>({success:false})}});assert.equal(r.status,429)
  assert.equal(groqCalls,5)
})
test('expired token, unavailable model and rate limiting fail honestly',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  globalThis.fetch=async()=>new Response(null,{status:401})
  assert.equal((await worker.fetch(request('/connect'),env)).status,401)
  globalThis.fetch=async url=>url.includes('salesforce')?Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID}):new Response(null,{status:404})
  const response=await worker.fetch(request('/connect'),env);assert.equal(response.status,502);assert.equal((await response.json()).connected,undefined)
})

test('App Mode proposes only validated text, and owner personality stays on the Worker',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let result='{"action":"update_current_time_block","text":"Worked on MARK 07"}',payload
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    payload=JSON.parse(init.body)
    return Response.json({choices:[{message:{content:result}}]})
  }
  const body={mode:'app',language:'en',text:'Update my current time block to Worked on MARK 07'}
  const config={...env,JARVIS_OWNER_NAME:'Rushi'}
  let r=await worker.fetch(request('/chat',body),config)
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{action:{action:'update_current_time_block',text:'Worked on MARK 07'}})
  assert.match(payload.messages[0].content,/NOVA.*Rushi/)
  for(const invalid of ['not JSON','{"action":"delete_record","text":"x"}','{"action":"update_current_time_block","text":"x","date":"2027-01-01"}','{"action":"update_current_time_block","text":""}']){
    result=invalid;r=await worker.fetch(request('/chat',body),config);assert.equal(r.status,422)
  }
  result='{"action":"none","text":"Please clarify."}';r=await worker.fetch(request('/chat',body),config);assert.equal(r.status,200)
})

test('voice chat has plain conversational prompt; text chat retains formatting; app JSON remains separate',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let payload
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    payload=JSON.parse(init.body)
    return Response.json({choices:[{message:{content:'Hello, Sir.'}}]})
  }
  const body={mode:'chat',language:'mr',text:'Hello'}
  let r=await worker.fetch(request('/chat',{...body,voiceMode:true}),env)
  assert.equal(r.status,200)
  assert.match(payload.messages[0].content,/VOICE RESPONSE/)
  assert.match(payload.messages[0].content,/Do not use emojis, Markdown/)
  assert.match(payload.messages[0].content,/Marathi/)
  assert.doesNotMatch(payload.messages[0].content,/TEXT RESPONSE/)
  r=await worker.fetch(request('/chat',body),env)
  assert.equal(r.status,200)
  assert.match(payload.messages[0].content,/TEXT RESPONSE/)
  assert.doesNotMatch(payload.messages[0].content,/VOICE RESPONSE/)
  r=await worker.fetch(request('/chat',{...body,voiceMode:'true'}),env)
  assert.equal(r.status,400)
  r=await worker.fetch(request('/chat',{...body,mode:'app',voiceMode:true}),env)
  assert.equal(r.status,400)
})

test('NOVA intent mode selects only approved models and rejects invalid action shapes',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let payload,result='{"action":"draft","kind":"note","fields":{}}'
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    payload=JSON.parse(init.body);return Response.json({choices:[{message:{content:result}}]})
  }
  const b={mode:'nova',text:'Create a note',language:'en',voiceMode:true,modelKey:'fast'}
  let r=await worker.fetch(request('/chat',b),{...env,JARVIS_OWNER_NAME:'Rushi'})
  assert.equal(r.status,200);assert.equal(payload.model,'openai/gpt-oss-20b')
  assert.match(payload.messages[0].content,/NOVA.*Rushi/);assert.match(payload.messages[0].content,/VOICE RESPONSE/)
  assert.deepEqual((await r.json()).intent,{action:'draft',kind:'note',fields:{}})
  r=await worker.fetch(request('/chat',{...b,modelKey:'unapproved-model'}),env);assert.equal(r.status,400)
  result='{"action":"delete","id":"a"}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,422)
  result='{"action":"daily","section":"health","field":"healthScore","value":100}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,422)
  result='{"action":"daily","section":"health","field":"sleepQuality","value":4}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,200)
})
