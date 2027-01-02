import {billingPools,poolLimits,dailyLimit,familyForVoice,voicePacks} from '../src/services/ttsConfig.js'
const json=(status,data)=>Response.json(data,{status})
const encoder=new TextEncoder()
const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
let cachedToken
async function googleHeaders(env){
 // Optional service-account authentication, selected only when explicitly configured.
 if(env.GOOGLE_TTS_SERVICE_ACCOUNT){
  const sa=JSON.parse(env.GOOGLE_TTS_SERVICE_ACCOUNT)
  if(!sa.client_email||!sa.private_key||!sa.project_id)throw Error('Invalid service account')
  const now=Math.floor(Date.now()/1000)
  if(!cachedToken||cachedToken.email!==sa.client_email||cachedToken.exp<=now+60){
   const header=b64url(encoder.encode(JSON.stringify({alg:'RS256',typ:'JWT'})))
   const payload=b64url(encoder.encode(JSON.stringify({iss:sa.client_email,scope:'https://www.googleapis.com/auth/cloud-platform',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})))
   const pk=Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0))
   const key=await crypto.subtle.importKey('pkcs8',pk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
   const signature=b64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(header+'.'+payload))))
   const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:header+'.'+payload+'.'+signature}),redirect:'error',signal:AbortSignal.timeout(15000)})
   if(!r.ok)throw Error('Google service account authentication failed')
   const d=await r.json();if(!d.access_token)throw Error('No access token');cachedToken={email:sa.client_email,token:d.access_token,exp:now+Math.min(3600,Number(d.expires_in)||300)}
  }
  return {Authorization:'Bearer '+cachedToken.token,'x-goog-user-project':sa.project_id}
 }
 if(!env.GOOGLE_TTS_API_KEY)throw Error('Google TTS credentials missing')
 return {'x-goog-api-key':env.GOOGLE_TTS_API_KEY}
}
function calendar(now=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]))
 return {month:p.year+'-'+p.month,day:p.year+'-'+p.month+'-'+p.day}
}
export function quotaDecision(previous,pool,bytes,now=new Date()){
 const {month,day}=calendar(now)
 if(!Object.hasOwn(poolLimits,pool)||!Number.isSafeInteger(bytes)||bytes<1||bytes>5000)throw Error('Invalid reservation')
 // Never reset an already advanced billing period if the clock moves backwards.
 if(previous&&(previous.month>month||previous.day>day))throw Error('Clock moved backwards')
 const minute=Math.floor(now.getTime()/60000)
 if(previous?.minute>minute)throw Error('Clock moved backwards')
 const state={month,day,minute,requests:previous?.minute===minute?previous.requests:0,totals:previous?.month===month?{...previous.totals}:{},daily:previous?.day===day?previous.daily:0}
 if(!Number.isSafeInteger(state.daily)||state.daily<0||Object.values(state.totals).some(v=>!Number.isSafeInteger(v)||v<0))throw Error('Invalid stored quota')
 if(state.requests>=10||(state.totals[pool]||0)+bytes>poolLimits[pool]||state.daily+bytes>dailyLimit)return {allowed:false,state}
 state.totals[pool]=(state.totals[pool]||0)+bytes;state.daily+=bytes;state.requests++
 return {allowed:true,state}
}
// A single strongly consistent Durable Object reserves quota before every Google request.
export class TtsBudget{
 constructor(ctx){this.storage=ctx.storage}
 async fetch(request){
  try{
   const body=await request.json()
   if(body.status){const stored=await this.storage.get('usage'),{month,day}=calendar();return json(200,{month,day,totals:stored?.month===month?stored.totals:{},daily:stored?.day===day?stored.daily:0,limits:poolLimits,dailyLimit})}
   const result=await this.storage.transaction(async txn=>{
    const prior=await txn.get('usage'),decision=quotaDecision(prior,body.pool,body.bytes)
    if(decision.allowed)await txn.put('usage',decision.state)
    return decision
   })
   return json(result.allowed?200:429,{allowed:result.allowed,...result.state})
  }catch{return json(503,{error:'Google speech budget unavailable; no speech request sent.'})}
 }
}
async function budget(env,body){
 if(!env.TTS_BUDGET)throw Error('Missing budget binding')
 const stub=env.TTS_BUDGET.get(env.TTS_BUDGET.idFromName('mark07-google-tts-budget-v1'))
 return stub.fetch('https://budget.internal/reserve',{method:'POST',body:JSON.stringify(body)})
}
const upstream=(url,init)=>fetch(url,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(40000)})
export async function ttsRequest(path,body,env){
 try{
  if(path==='/tts/usage'){
   const r=await budget(env,{status:true});return r.ok?json(200,await r.json()):json(503,{error:'Google speech budget unavailable'})
  }
  if(path==='/tts/voices'){
   const r=await upstream('https://texttospeech.googleapis.com/v1/voices',{headers:await googleHeaders(env)})
   if(!r.ok)return json(r.status===429?429:502,{error:'Google voice list unavailable; check API key, API enablement and billing.'})
   const d=await r.json();return json(200,{voices:(d.voices||[]).filter(v=>familyForVoice(v.name)).map(v=>({name:v.name,gender:v.ssmlGender,languages:v.languageCodes}))})
  }
  const {engine,text,voice}=body||{}
  if(typeof text!=='string'||!text.trim()||text.length>1200)return json(400,{error:'Invalid speech text'})
  if(engine==='groq'){
   if(!voicePacks.includes(voice)||text.length>200)return json(400,{error:'Invalid Orpheus voice or text (200 characters max)'})
   const directions={playful:'cheerful',excited:'cheerful',dramatic:'dramatically',soft:'softly',romantic:'softly',flirty:'playfully',caring:'gently'}
   const direction=directions[body.emotion],prefix=direction?'['+direction+'] ':'',input=prefix.length+text.length<=200?prefix+text:text
   const r=await upstream('https://api.groq.com/openai/v1/audio/speech',{method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'canopylabs/orpheus-v1-english',input,voice,response_format:'wav'})})
   if(!r.ok)return json(r.status===429?429:502,{error:r.status===429?'Groq Orpheus speech quota reached. Select another engine manually.':'Groq Orpheus unavailable; check model access and credentials.'})
   const bytes=new Uint8Array(await r.arrayBuffer());if(!bytes.length||bytes.length>8000000)return json(502,{error:'Invalid Groq speech audio'})
   let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
   return json(200,{audio:btoa(binary),mime:'audio/wav'})
  }
  const family=familyForVoice(voice)
  if(engine!=='google'||!family)return json(400,{error:'Unknown or unsupported Google voice family'})
  const headers=await googleHeaders(env)
  const bytes=encoder.encode(text).length
  // Charge conservatively by UTF-8 bytes; never refund an uncertain upstream request.
  const reservation=await budget(env,{pool:billingPools[family],bytes})
  if(!reservation.ok)return json(reservation.status===429?429:503,{error:reservation.status===429?'Google speech safety limit reached. Select another engine manually.':'Google speech budget unavailable; request blocked.'})
  const r=await upstream('https://texttospeech.googleapis.com/v1/text:synthesize',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({input:{text},voice:{name:voice,languageCode:voice.split('-').slice(0,2).join('-')},audioConfig:{audioEncoding:'MP3'}})})
  if(!r.ok)return json(r.status===429?429:502,{error:r.status===429?'Google speech provider quota reached.':r.status===401||r.status===403?'Google TTS authentication/access failed. Check API key, API enablement and billing; OAuth service account may be required.':'Google speech failed; check selected voice and Google Cloud billing.'})
  const d=await r.json();if(typeof d.audioContent!=='string'||!d.audioContent||d.audioContent.length>10000000)return json(502,{error:'Invalid Google speech audio'})
  return json(200,{audio:d.audioContent,mime:'audio/mpeg'})
 }catch{return json(503,{error:'Speech service or quota check unavailable. No automatic fallback.'})}
}
