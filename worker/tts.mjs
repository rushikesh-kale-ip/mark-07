import {voicePacks} from '../src/services/ttsConfig.js'
const json=(status,data)=>Response.json(data,{status})
// Retired namespace: retain its class name for safe deployment/rollback.
// No Google credentials, requests, or storage writes. Remove the namespace only after verification.
export class TtsBudget { async fetch(){return json(410,{error:'Legacy speech budget retired'})} }
export async function ttsRequest(path,body,env){
 if(path!=='/tts/speech')return json(404,{error:'Not found'})
 const {engine,text,voice,emotion}=body||{}
 if(engine!=='groq'||!voicePacks.includes(voice)||typeof text!=='string'||!text.trim()||text.length>200)return json(400,{error:'Invalid Orpheus voice or text (200 characters max)'})
 if(!env.GROQ_API_KEY)return json(503,{error:'Groq speech credentials missing'})
 const directions={playful:'cheerful',excited:'cheerful',soft:'whisper',romantic:'whisper',flirty:'cheerful',caring:'cheerful'}
 const direction=Object.hasOwn(directions,emotion)?directions[emotion]:null
 const prefix=direction?'['+direction+'] ':'',input=prefix.length+text.length<=200?prefix+text:text
 try{
  const r=await fetch('https://api.groq.com/openai/v1/audio/speech',{method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'canopylabs/orpheus-v1-english',input,voice,response_format:'wav'}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(40000)})
  if(!r.ok)return json(r.status===429?429:502,{error:r.status===429?'Groq speech quota reached.':r.status===401||r.status===403?'Groq speech authorization or model permission failed.':r.status===400||r.status===404?'Groq speech model or request unavailable.':'Groq speech provider unavailable.'})
  // Bound the response before decoding or forwarding.
  const reader=r.body?.getReader();if(!reader)return json(502,{error:'Empty speech audio'})
  const chunks=[];let total=0
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>8000000){await reader.cancel();return json(502,{error:'Speech audio too large'})}chunks.push(value)}}finally{reader.releaseLock()}
  const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  if(total<44||String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WAVE')return json(502,{error:'Invalid Groq WAV audio'})
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return json(200,{audio:btoa(binary),mime:'audio/wav'})
 }catch{return json(502,{error:'Groq speech connection unavailable'})}
}
