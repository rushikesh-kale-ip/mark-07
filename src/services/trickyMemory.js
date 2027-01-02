// Single-owner gateway: restore only after the worker has verified the Salesforce owner.
// Device-local, bounded conversational memory. Never store auth tokens, attachments or drafts.
import {modes,emotions} from './airaPersonality.js'
export const memoryKey='mark07:tricky-memory:v1'
export const recentPairs=10
// Best-effort redaction; never deliberately persist pasted provider keys or bearer tokens.
export function redactMemoryText(v){
 return typeof v==='string'?v.replace(/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----[\s\S]*?(?:-----END [^-]+-----|$)/g,'[redacted key]').replace(/AIza[A-Za-z0-9_-]{35}|gsk_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}|00D[A-Za-z0-9]{12,15}![A-Za-z0-9._-]{30,}|\b[0-9]{7,12}:[A-Za-z0-9_-]{30,}\b|eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/g,'[redacted credential]').replace(/\bBearer\s+[^\s]{10,}/gi,'Bearer [redacted]'):''
}
const bounded=(v,n)=>redactMemoryText(v).slice(0,n)
function clean(entries,max){
  if(!Array.isArray(entries))return []
  return entries.filter(m=>m&&Number.isSafeInteger(m.id)&&m.id>0&&typeof m.prompt==='string'&&m.prompt.trim()&&typeof m.answer==='string'&&m.answer.trim()).slice(-max).map(m=>({id:m.id,prompt:bounded(m.prompt,3000),answer:bounded(m.answer,3000),speech:bounded(m.speech,1200),emotion:emotions.includes(m.emotion)?m.emotion:'neutral',channel:['app','work'].includes(m.channel)?m.channel:'chat'}))
}
export function normalizeMemory(value={}){
  const messages=clean(value?.messages,recentPairs),queue=clean(value?.queue,60)
  return {messages,queue,summary:bounded(value?.summary,1800),mode:modes.includes(value?.mode)?value.mode:'companion',sequence:Math.max(0,...messages.map(m=>m.id),...queue.map(m=>m.id))}
}
export function readMemory(storage=globalThis.localStorage){try{return normalizeMemory(JSON.parse(storage.getItem(memoryKey)||'{}'))}catch{return normalizeMemory()}}
export function writeMemory(value,storage=globalThis.localStorage){try{storage.setItem(memoryKey,JSON.stringify(normalizeMemory(value)));return true}catch{return false}}
export function clearMemory(storage=globalThis.localStorage){try{storage.removeItem(memoryKey)}catch{}}
