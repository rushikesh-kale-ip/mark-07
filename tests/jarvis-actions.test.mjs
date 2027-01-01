import test from 'node:test'
import assert from 'node:assert/strict'
import {targetSlot,prepareAction,actionPayload,confirmSaved,briefingPreview,rememberJarvis,resumeJarvis} from '../src/services/jarvisActions.js'
import {decodeLog,encodeLog} from '../src/components/day/timeLogCodec.js'
import {captureVoice,silenceState} from '../src/services/jarvisVoice.js'
const now=new Date('2027-01-01T10:15:00Z'),today='2027-01-01',timeZone='Asia/Kolkata'
const row={date:today,exists:true,revision:9,timeZone,inputs:{timeLog:{text:encodeLog({'06':'Breakfast','15':'Old work','18':'Dinner'})},health:{sleepQuality:4,bedtime:'23:00',wakeTime:'07:30',morningEnergy:3,secret:'private'},career:{office:3,grind:2,topic:'AI'},reflection:{thoughts:'PRIVATE'}},scores:{sleep:80,career:67,xp:12},scoreUnits:{sleep:'percent'},finalized:{health:true}}
const context={today,timeZone,now,profile:{}}
test('app action preserves other blocks and sends only a revision-checked section',()=>{
  assert.equal(targetSlot(today,timeZone,now),'15')
  const p=prepareAction({action:'update_current_time_block',text:'Coding'},row,context)
  assert.equal(p.previous,'Old work');assert.equal(p.slot,'15')
  const payload=actionPayload(p,'Coding and testing',{...context,requestId:'123'})
  assert.equal(payload.expectedRevision,9);assert.equal(payload.section,'timeLog')
  assert.deepEqual(decodeLog(payload.values.text),{'06':'Breakfast','15':'Coding and testing','18':'Dinner'})
  assert.equal(confirmSaved(payload,{date:today,revision:10,inputs:{timeLog:payload.values}}),true)
  assert.throws(()=>confirmSaved(payload,{date:today,revision:9,inputs:{timeLog:payload.values}}))
  assert.throws(()=>confirmSaved(payload,{date:today,revision:10,inputs:{timeLog:{text:'bad'}}}))
})
test('rejects unsupported actions, stale dates or slots, invalid notes and no-op saves',()=>{
  const action={action:'update_current_time_block',text:'Coding'}
  assert.throws(()=>prepareAction({...action,action:'delete_record'},row,context))
  assert.throws(()=>prepareAction({...action,text:'&&15&&'},row,context))
  assert.throws(()=>prepareAction(action,{...row,revision:null},context))
  assert.throws(()=>prepareAction(action,row,{...context,today:'2027-01-02'}))
  const p=prepareAction(action,row,context)
  for(const text of ['','Old work','x'.repeat(1001)])assert.throws(()=>actionPayload(p,text,context))
  assert.throws(()=>actionPayload(p,'New',{...context,now:new Date('2027-01-01T13:00:00Z')}))
})
test('briefing is limited to scores and allowed daily input fields',()=>{
  const data=JSON.parse(briefingPreview(row))
  assert.equal(data.sleep.bedtime,'23:00');assert.equal(data.work.topic,'AI')
  assert.equal(data.scores.sleep,80);assert.equal(data.sleep.secret,undefined)
  assert.equal(data.reflection,undefined);assert.equal(data.inputs,undefined)
  assert.throws(()=>briefingPreview({exists:false}))
})
test('reconnection marker stores no chat or credential, and clears on disconnect',()=>{
  const map=new Map();globalThis.sessionStorage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)}
  rememberJarvis(true);assert.equal(resumeJarvis(),true);assert.deepEqual([...map.values()],['1'])
  rememberJarvis(false);assert.equal(resumeJarvis(),false);delete globalThis.sessionStorage
})
test('silence detection waits for speech then ends after sustained silence',()=>{
  let state=silenceState({},0,0)
  assert.equal(silenceState(state,0,7999).done,false);assert.equal(silenceState(state,0,8000).done,true)
  state=silenceState(state,.2,1000)
  assert.equal(silenceState(state,0,2399).done,false);assert.equal(silenceState(state,0,2400).done,true)
})
test('manual capture releases microphone on cancel',async()=>{
  let stopped=0
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop:()=>stopped++}]})}}})
  class Recorder{static isTypeSupported(){return true}state='inactive';mimeType='audio/webm';start(){this.state='recording'}stop(){this.state='inactive';this.onstop?.()}}
  globalThis.window={MediaRecorder:Recorder};globalThis.MediaRecorder=Recorder
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{}
  try{
    const controller=new AbortController()
    const promise=captureVoice({signal:controller.signal,onStop:fn=>{if(fn)queueMicrotask(()=>controller.abort())}})
    await assert.rejects(promise,{name:'AbortError'});assert.ok(stopped>=1)
  }finally{if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;for(const k of ['window','MediaRecorder','requestAnimationFrame','cancelAnimationFrame'])delete globalThis[k]}
})

test('speech copy removes emoji and common decoration without changing numbers or Devanagari',async()=>{
  const {speechText}=await import('../src/services/jarvisVoice.js')
  assert.equal(speechText('## Hello, Sir! 🫡\n- **Sleep:** 7.5 hours\n2. नमस्कार 🇮🇳'),'Hello, Sir!\nSleep: 7.5 hours\nनमस्कार')
  assert.equal(speechText('I worked 2 hours. 👍🏽'), 'I worked 2 hours.')
})
test('explicit 09–12 slot works independently of current slot, keeps other entries and revision',()=>{
  const p=prepareAction({action:'update_current_time_block',text:'Enhanced entry',slot:'09'},row,context)
  assert.equal(p.slot,'09');assert.equal(p.explicitSlot,true)
  const payload=actionPayload(p,'Enhanced entry',context)
  assert.equal(payload.expectedRevision,9)
  assert.equal(decodeLog(payload.values.text)['09'],'Enhanced entry')
  assert.equal(decodeLog(payload.values.text)['15'],'Old work')
  assert.throws(()=>prepareAction({action:'update_current_time_block',text:'Entry',slot:'10'},row,context))
  assert.throws(()=>actionPayload(p,'Entry',{...context,today:'2027-01-02'}))
})
