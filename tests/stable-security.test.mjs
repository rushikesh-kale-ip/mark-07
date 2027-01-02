import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {redactMemoryText,normalizeMemory} from '../src/services/trickyMemory.js'
import {readFileSync} from 'node:fs'

test('credential-shaped text is removed from persisted memory without changing ordinary journal text',()=>{
 const fakeKey='gsk_'+'a'.repeat(32),text='Normal journal '+fakeKey
 assert.equal(redactMemoryText('Normal journal'),'Normal journal')
 assert.equal(redactMemoryText(text),'Normal journal [redacted credential]')
 const item={id:1,prompt:text,answer:'ok',speech:'ok'}
 assert.ok(!JSON.stringify(normalizeMemory({messages:[item],summary:text})).includes(fakeKey))
})
test('service-worker handoff has no dependency on retired push script',()=>{
 const bridge=readFileSync(new URL('../public/session-bridge.js',import.meta.url),'utf8')
 assert.doesNotMatch(bridge,/push-events/)
 assert.match(bridge,/mark07:resume/)
})
test('failed Groq synthesis before playback falls back once to device TTS',async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom',plugins:[{name:'mock-gateway',enforce:'pre',transform(code,id){if(id.endsWith('/src/services/superintelligence.js'))return 'export const matchingVoice=(voices,lang)=>voices.find(v=>v.localService&&v.lang.startsWith(lang));export async function aiRequest(){globalThis.mockCalls++;throw Error("provider unavailable")}'}}]})
 const original={speechSynthesis:globalThis.speechSynthesis,SpeechSynthesisUtterance:globalThis.SpeechSynthesisUtterance}
 globalThis.mockCalls=0;let spoken='',fallback=0
 globalThis.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
 globalThis.speechSynthesis={getVoices:()=>[{voiceURI:'local',lang:'en-IN',localService:true}],speak:u=>{spoken=u.text;u.onstart?.();u.onend?.()},cancel(){}}
 try{
  const {playLocal}=await server.ssrLoadModule('/src/services/airaSpeech.js')
  await playLocal('Hello Rushikesh.',{engine:'groq',voice:'hannah',localVoice:'local',language:'en',onFallback:()=>fallback++})
  assert.equal(globalThis.mockCalls,1);assert.equal(fallback,1);assert.equal(spoken,'Hello Rushikesh.')
  await playLocal('Professional voice.',{engine:'browser',voice:'local',language:'en'})
  assert.equal(globalThis.mockCalls,1);assert.equal(spoken,'Professional voice.')
 }finally{
  await server.close();delete globalThis.mockCalls
  for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}
 }
})
