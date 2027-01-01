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
  assert.match(payload.messages[0].content,/Tricky.*Rushi/)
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
  assert.match(payload.messages[0].content,/Tricky.*Rushi/);assert.match(payload.messages[0].content,/VOICE RESPONSE/)
  assert.deepEqual((await r.json()).intent,{action:'draft',kind:'note',fields:{}})
  r=await worker.fetch(request('/chat',{...b,modelKey:'unapproved-model'}),env);assert.equal(r.status,400)
  result='{"action":"delete","id":"a"}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,422)
  result='{"action":"daily","section":"health","field":"healthScore","value":100}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,422)
  result='{"action":"daily","section":"health","field":"sleepQuality","value":4}';r=await worker.fetch(request('/chat',b),env);assert.equal(r.status,200)
})

test('Tricky sends shared context with JSON mode and repairs one malformed intent',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    const p=JSON.parse(init.body);calls++
    assert.equal(p.response_format.type,'json_object')
    assert.match(p.messages[0].content,/Tricky/)
    assert.match(p.messages[0].content,/Rushikesh/)
    assert.equal(p.messages[1].content,'Hey Cutie, my day was bad')
    return Response.json({choices:[{message:{content:calls===1?'invalid':JSON.stringify({action:'reply',text:'What happened at work?',speech:'Tell me what happened.',emotion:'caring',mode:'companion'})}}]})
  }
  const r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:'My manager shouted',history:[{role:'user',content:'Hey Cutie, my day was bad'},{role:'assistant',content:'What happened?'}]}),env)
  assert.equal(r.status,200);assert.equal((await r.json()).intent.emotion,'caring');assert.equal(calls,2)
})
test('owner-only Gemini synthesis uses server secret, Sola and bounded audio',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0,providerStatus=200
  const config={...env,GEMINI_API_KEY:'private-gemini-secret',GEMINI_TTS_MODEL:'gemini-3.8-flash-tts',GEMINI_TTS_VOICE:'Sola'}
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    calls++
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent')
    assert.equal(init.headers['x-goog-api-key'],'private-gemini-secret')
    assert.equal(JSON.parse(init.body).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Sola')
    return Response.json({candidates:[{content:{parts:[{inlineData:{data:'AQIDBA==',mimeType:'audio/L16;rate=24000'}}]}}]},{status:providerStatus})
  }
  const body={text:'Hello Rushikesh!',voice:'sola',emotion:'romantic'}
  let r=await worker.fetch(request('/speak',body),config)
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{audio:'AQIDBA==',mimeType:'audio/pcm',sampleRate:24000,voice:'Sola'})
  r=await worker.fetch(request('/speak',{...body,voice:'unapproved'}),config);assert.equal(r.status,400)
  r=await worker.fetch(request('/speak',body),env);assert.equal(r.status,503);assert.equal(calls,1)
  r=await worker.fetch(request('/speak',body,{Authorization:''}),config);assert.equal(r.status,401);assert.equal(calls,1)
  providerStatus=429;r=await worker.fetch(request('/speak',body),config);assert.equal(r.status,429)
  assert.doesNotMatch(JSON.stringify(await r.json()),/private-gemini-secret/)
})
test('active behavior is validated and passed to Groq independently of conversation history',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    calls++
    const p=JSON.parse(init.body)
    assert.match(p.messages[0].content,/Active app-selected behavior: romantic/)
    return Response.json({choices:[{message:{content:JSON.stringify({action:'reply',text:'Hey handsome!',emotion:'romantic',mode:'romantic'})}}]})
  }
  const body={mode:'nova',language:'en',text:'Hello',behavior:'romantic'}
  let r=await worker.fetch(request('/chat',body),env);assert.equal(r.status,200);assert.equal((await r.json()).intent.emotion,'romantic')
  r=await worker.fetch(request('/chat',{...body,behavior:'arbitrary'}),env);assert.equal(r.status,400);assert.equal(calls,1)
})
test('punctuated Hey Cutie gets the light conversation prompt, real mode and caring mood; next turn retains context',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    calls++
    const p=JSON.parse(init.body)
    assert.match(p.messages[0].content,/Active app-selected behavior: companion/)
    if(calls===1){assert.match(p.messages[0].content,/This is a conversational turn, not a record request/);assert.doesNotMatch(p.messages[0].content,/Allowed draft fields:/);assert.match(p.messages[0].content,/VOICE RESPONSE/)}
    else {assert.match(p.messages[0].content,/Allowed draft fields:/);assert.equal(p.messages[1].content,'Hey, Cutie, today was bad.');assert.equal(p.messages[2].content,'Oh, Rushikesh, what happened today?')}
    return Response.json({choices:[{message:{content:JSON.stringify({action:'reply',text:calls===1?'Oh, Rushikesh, what happened today?':'That sounds rough. What did your manager say?',speech:'Tell me more.',mode:'professional',emotion:'neutral'})}}]})
  }
  let r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:JSON.stringify({request:'Hey, Cutie, today was bad.'}),behavior:'professional',voiceMode:true}),env)
  assert.equal(r.status,200);let result=await r.json();assert.equal(result.intent.mode,'companion');assert.equal(result.intent.emotion,'caring')
  r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:JSON.stringify({request:'My manager shouted at me'}),behavior:'companion',history:[{role:'user',content:'Hey, Cutie, today was bad.'},{role:'assistant',content:result.intent.text}]}),env)
  assert.equal(r.status,200);result=await r.json();assert.equal(result.intent.mode,'companion');assert.equal(result.intent.emotion,'caring')
})
test('a greeting plus actual record request still uses full schema; conversational cue cannot produce record action',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  let calls=0
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    calls++;const p=JSON.parse(init.body)
    if(calls===1)assert.match(p.messages[0].content,/Allowed draft fields:/)
    else assert.match(p.messages[0].content,/This is a conversational turn, not a record request/)
    return Response.json({choices:[{message:{content:JSON.stringify({action:'draft',kind:'plan',fields:{title:'Doctor appointment',due:'2027-01-05'}})}}]})
  }
  let r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:JSON.stringify({request:'Hey Cutie, create a plan for my appointment'}),behavior:'companion'}),env)
  assert.equal(r.status,200);assert.equal((await r.json()).intent.action,'draft')
  r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:JSON.stringify({request:'Hey Cutie'}),behavior:'companion'}),env)
  assert.equal(r.status,200);assert.equal((await r.json()).intent.action,'reply');assert.equal(calls,3)
})
test('extended 24-message context and configured owner background are sent without changes to credentials',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  const history=Array.from({length:24},(_,i)=>({role:i%2?'assistant':'user',content:'Turn '+i}))
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    const p=JSON.parse(init.body)
    assert.equal(p.messages.length,26);assert.equal(p.messages[1].content,'Turn 0');assert.equal(p.messages[24].content,'Turn 23')
    assert.match(p.messages[0].content,/owner-background-tail/)
    return Response.json({choices:[{message:{content:JSON.stringify({action:'reply',text:'Understood.',mode:'companion'})}}]})
  }
  const r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:'Tell me more',history}),{...env,JARVIS_OWNER_CONTEXT:'context '.repeat(160)+'owner-background-tail'})
  assert.equal(r.status,200)
})
test('discreet work-only overrides romantic history and greeting; mode is owner-selected',async t=>{
  t.after(()=>globalThis.fetch=fetchOriginal)
  globalThis.fetch=async(url,init)=>{
    if(url.includes('salesforce'))return Response.json({user_id:env.OWNER_USER_ID,organization_id:env.OWNER_ORG_ID})
    const p=JSON.parse(init.body)
    assert.match(p.messages[0].content,/WORK ONLY IS ON/)
    assert.match(p.messages[0].content,/Active app-selected behavior: professional/)
    assert.match(p.messages[0].content,/Earlier conversation summary/)
    return Response.json({choices:[{message:{content:JSON.stringify({action:'reply',text:'How can I help?',emotion:'romantic',mode:'romantic'})}}]})
  }
  let r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:JSON.stringify({request:'Hey cutie'}),behavior:'romantic',workOnly:true,summary:'Prior work decisions'}),env)
  assert.equal(r.status,200);const result=await r.json();assert.equal(result.intent.mode,'professional');assert.equal(result.intent.emotion,'professional')
  r=await worker.fetch(request('/chat',{mode:'nova',language:'en',text:'Hello',workOnly:'yes'}),env);assert.equal(r.status,400)
})
