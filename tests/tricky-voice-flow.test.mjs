import test from 'node:test'
import assert from 'node:assert/strict'
import {voiceStatus,speakWithFallback} from '../src/services/airaVoiceFlow.js'
import {silenceState,voiceLimits} from '../src/services/jarvisVoice.js'
test('voice indicators distinguish idle, listening, transcription, Gemini generation, buffering, speaking and pause',()=>{
  assert.equal(voiceStatus('idle').motion,'idle')
  assert.match(voiceStatus('listening',{elapsed:3}).label,/3s/)
  for(const phase of ['transcribing','thinking','synthesizing','buffering'])assert.equal(voiceStatus(phase).motion,'waiting')
  assert.match(voiceStatus('synthesizing').label,/Gemini/)
  assert.equal(voiceStatus('speaking').motion,'speaking')
  assert.equal(voiceStatus('speaking',{paused:true}).motion,'idle')
  assert.match(voiceStatus('idle',{saving:true}).label,/Saving/)
})
test('slow Gemini is cancelled and replaced by just one device reply',async()=>{
  let reason,device=0,child
  await speakWithFallback({signal:new AbortController().signal,timeoutMs:10,gemini:s=>{child=s;return new Promise(()=>{})},device:async()=>{device++},onSkip:()=>{},onFallback:v=>reason=v})
  assert.equal(reason,'timeout');assert.equal(device,1);assert.equal(child.aborted,true)
})
test('Device voice now bypasses Gemini without cancelling the conversation',async()=>{
  const parent=new AbortController();let reason,device=0,child,skip
  const task=speakWithFallback({signal:parent.signal,gemini:s=>{child=s;return new Promise(()=>{})},device:async()=>{device++},onSkip:f=>skip=f,onFallback:v=>reason=v})
  skip();await task;assert.equal(reason,'requested');assert.equal(device,1);assert.equal(child.aborted,true);assert.equal(parent.signal.aborted,false);assert.equal(skip,null)
})
test('Stop prevents both Gemini and fallback from playing',async()=>{
  const parent=new AbortController();let device=0,child
  const task=speakWithFallback({signal:parent.signal,gemini:s=>{child=s;return new Promise(()=>{})},device:async()=>device++,onSkip:()=>{},onFallback:()=>assert.fail()})
  parent.abort();await task;assert.equal(device,0);assert.equal(child.aborted,true)
})
test('successful playback cancels generation deadline; mid-playback failure does not replay',async()=>{
  let device=0
  await speakWithFallback({signal:new AbortController().signal,timeoutMs:5,gemini:async(s,started)=>{started();await new Promise(r=>setTimeout(r,15));assert.equal(s.aborted,false)},device:async()=>device++,onSkip:()=>{},onFallback:()=>assert.fail()})
  assert.equal(device,0)
  await assert.rejects(speakWithFallback({signal:new AbortController().signal,gemini:async(s,started)=>{started();throw Error('Playback error')},device:async()=>device++,onSkip:()=>{},onFallback:()=>assert.fail()}),/Playback error/)
  assert.equal(device,0)
})
test('adaptive cutoff detects quiet speech and cuts off after silence despite steady background noise',()=>{
  let s={}
  for(let t=0;t<400;t+=40)s=silenceState(s,.002,t)
  for(let t=400;t<1000;t+=40)s=silenceState(s,.013,t)
  assert.equal(s.heard,true);assert.equal(s.done,false)
  const last=s.last
  assert.equal(silenceState(s,.002,last+voiceLimits.silenceMs-1).done,false)
  assert.equal(silenceState(s,.002,last+voiceLimits.silenceMs).done,true)
  s={}
  for(let t=0;t<800;t+=40)s=silenceState(s,.025,t)
  assert.equal(s.heard,false)
  for(let t=800;t<1500;t+=40)s=silenceState(s,.09,t)
  assert.equal(s.heard,true);const speechEnd=s.last
  for(let t=1500;t<=speechEnd+voiceLimits.silenceMs;t+=40)s=silenceState(s,.025,t)
  assert.equal(silenceState(s,.025,speechEnd+voiceLimits.silenceMs).done,true)
})
test('new speech resets the silence timer; steady ambient noise alone exits without a transcription',()=>{
  let s=silenceState({},.02,0)
  for(let t=40;t<=8000;t+=40)s=silenceState(s,.02,t)
  assert.equal(s.heard,false);assert.equal(s.done,true)
  s=silenceState({},.001,0);s=silenceState(s,.05,400);s=silenceState(s,.001,1300)
  assert.equal(s.done,false)
  s=silenceState(s,.07,1600)
  assert.equal(silenceState(s,.001,2000).done,false)
  assert.equal(silenceState(s,.001,3000).done,true)
})
test('actual capture flow stops its recorder automatically and releases microphone after simulated speech and silence',{timeout:5000},async()=>{
  const {captureVoice}=await import('../src/services/jarvisVoice.js')
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  let released=0,stops=0,closed=0,frames=0
  const stream={getTracks:()=>[{stop(){released++}}]}
  class Recorder{
    static isTypeSupported(){return true}
    state='inactive';mimeType='audio/webm'
    start(){this.state='recording'}
    stop(){stops++;this.state='inactive';this.ondataavailable?.({data:new Blob(['fake audio'])});this.onstop?.()}
  }
  class AudioContext{
    state='running';resume(){return Promise.resolve()}close(){closed++;return Promise.resolve()}
    createMediaStreamSource(){return {connect(){}}}
    createAnalyser(){return {fftSize:2048,getFloatTimeDomainData(buffer){frames++;const level=frames<5?.002:frames<16?.05:.002;for(let i=0;i<buffer.length;i++)buffer[i]=i%2?level:-level}}}
  }
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>stream}}})
  globalThis.window={MediaRecorder:Recorder,AudioContext};globalThis.MediaRecorder=Recorder
  const started=performance.now()
  try{
    const blob=await captureVoice({auto:true,signal:new AbortController().signal})
    assert.ok(blob.size>0);assert.equal(stops,1);assert.equal(released,1);assert.equal(closed,1)
    assert.ok(performance.now()-started>=voiceLimits.silenceMs)
    assert.ok(performance.now()-started<4500)
  }finally{if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor);else delete globalThis.navigator;delete globalThis.window;delete globalThis.MediaRecorder}
})
test('compact review shows populated create fields and only changed existing values including cleared fields',async()=>{
  const {makeDraft,reviewEntries}=await import('../src/services/airaCatalog.js')
  const d=makeDraft('plan',{title:'Doctor appointment',due:'2027-01-05'})
  assert.deepEqual(reviewEntries(d),[{key:'due',value:'2027-01-05'}])
  const row={key:'sample',Name:'Doctor appointment',Due_Date__c:'2027-01-05'}
  const update=makeDraft('plan',{due:'2027-01-06'},row)
  assert.deepEqual(reviewEntries(update),[{key:'due',value:'2027-01-06',previous:'2027-01-05'}])
  assert.deepEqual(reviewEntries(makeDraft('plan',{},row)),[])
})
