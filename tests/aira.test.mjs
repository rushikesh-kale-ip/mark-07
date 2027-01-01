import test from 'node:test'
import assert from 'node:assert/strict'
import {assistantName,ownerName,modeCommand,nextMode,replyMode,recentHistory,personalityInstructions} from '../src/services/airaPersonality.js'
import {validateIntent} from '../src/services/novaProtocol.js'
import {makeDraft,missing,valuesFor,commitCatalog,findRows} from '../src/services/airaCatalog.js'
import {prepareDaily,dailyPayload,verifyDaily} from '../src/services/novaActions.js'
import {speechConfig,speechAudio} from '../worker/gemini.mjs'

test('one personality, mode switching and bounded shared context',()=>{
  assert.equal(assistantName,'Tricky');assert.equal(ownerName,'Rushikesh')
  assert.equal(nextMode('Hey Cutiee, today was bad','professional'),'companion')
  assert.equal(nextMode('my manager shouted','companion'),'companion')
  assert.equal(nextMode("Let's start working",'companion'),'professional')
  assert.match(personalityInstructions,/Jarvis/)
  const history=recentHistory(Array.from({length:20},(_,i)=>({prompt:'User '+i,answer:'Assistant '+i})))
  assert.equal(history.length,12);assert.equal(history.at(-1).content,'Assistant 19');assert.equal(history.at(-2).content,'User 19')
})
test('natural plan intent -> prefilled draft, correction, explicit write only',async()=>{
  const intent=validateIntent({action:'draft',kind:'plan',fields:{title:"Doctor appointment",due:'2027-01-05'},speech:'Here you go!',emotion:'professional'})
  let d=makeDraft(intent.kind,intent.fields);assert.equal(missing(d),null)
  const correction=validateIntent({action:'draft',kind:'plan',fields:{due:'2027-01-29'}})
  d={...d,fields:{...d.fields,...correction.fields}}
  const values=valuesFor(d,'2027-01-01')
  assert.deepEqual(values,{Name:'Doctor appointment',Due_Date__c:'2027-01-29'})
  let writes=0
  const api={planSave:(key,v)=>{writes++;assert.equal(key,null);return {key:'real',...v}}}
  assert.equal(writes,0);assert.equal((await commitCatalog(api,{},d,'2027-01-01')).key,'real');assert.equal(writes,1)
})
test('existing selection can update only changed fields and stale selection is blocked',async()=>{
  const row={key:'existing',Name:'My plan',Due_Date__c:'2027-01-05'}
  const api={plans:async()=>[row],planSave:async(id,v)=>{assert.equal(id,'existing');assert.deepEqual(v,{Due_Date__c:'2027-01-09'});return {...row,...v}}}
  const [selected]=await findRows(api,{},'plan','my plan')
  const d=makeDraft('plan',{due:'2027-01-09'},selected)
  await commitCatalog(api,{},d,'2027-01-01')
  await assert.rejects(commitCatalog({...api,plans:async()=>[{...row,Name:'Changed'}]}, {},d,'2027-01-01'),/changed/)
  await assert.rejects(commitCatalog({...api,planSave:async()=>({key:'wrong'})},{},d,'2027-01-01'),/did not confirm/)
  assert.throws(()=>validateIntent({action:'catalog',kind:'plan',operation:'delete',query:'My plan',fields:{},id:'invented'}))
})
test('delete is an explicit existing-record operation, never an arbitrary ID from AI',async()=>{
  const row={key:'actual',Name:'My plan',Due_Date__c:'2027-01-05'}
  let stored=[row],removed=0
  const api={plans:async()=>stored,planDelete:async id=>{assert.equal(id,'actual');removed++;stored=[]}}
  const draft={...makeDraft('plan',{},row),operation:'delete'}
  assert.equal(removed,0);await commitCatalog(api,{},draft,'2027-01-01');assert.equal(removed,1)
})
test('daily extraction accepts existing editable date and validated multi-select, rejects bad values',()=>{
  const today='2027-01-01',date='2026-12-31',timeZone='Asia/Kolkata',now=new Date('2027-01-01T08:00:00Z')
  const ctx={today,timeZone,now,profile:{timeZone},requestId:'test',recordDate:date}
  const row={date,revision:3,inputs:{health:{wakeTime:'07:00'},mental:{emotions:['Peace']}}}
  const p=prepareDaily({action:'daily',section:'health',field:'bedtime',value:'10:50',date},row,ctx)
  assert.equal(p.date,date);assert.deepEqual(p.values,{wakeTime:'07:00',bedtime:'10:50'})
  const payload=dailyPayload(p,ctx);assert.equal(payload.date,date)
  const m=prepareDaily({action:'daily',section:'mental',field:'emotions',value:['Happiness','Hope']},row,ctx)
  const mp=dailyPayload(m,ctx)
  assert.equal(verifyDaily(m,mp,{date,revision:4,inputs:{mental:{emotions:['Happiness','Hope']}}}),true)
  assert.throws(()=>prepareDaily({action:'daily',section:'mental',field:'emotions',value:['Unknown']},row,ctx))
  assert.throws(()=>prepareDaily({action:'daily',section:'health',field:'bedtime',value:'25:00'},row,ctx))
})
test('romantic mode requires explicit consent and persists through natural follow-ups',()=>{
  assert.equal(nextMode('Hey Tricky, romance mode!','professional'),'romantic')
  assert.equal(nextMode('Tricky, seduce me','companion'),'romantic')
  assert.equal(nextMode('Hey Cutie, what happened today?','romantic'),'romantic')
  assert.equal(nextMode('Tell me more','romantic'),'romantic')
  assert.equal(nextMode('Do not activate romantic mode','companion'),'companion')
  assert.equal(nextMode('Explain the phrase romantic mode','professional'),'professional')
  assert.equal(modeCommand('Tricky, stop flirting'),'companion')
  assert.equal(nextMode('Back to business','romantic'),'professional')
  assert.equal(replyMode('Tell me something', 'companion',{action:'reply',mode:'romantic'}),'companion')
  assert.equal(replyMode('Tell me more', 'romantic',{action:'reply',mode:'companion'}),'romantic')
  assert.equal(replyMode('Stop flirting','companion',{action:'reply',mode:'romantic'}),'companion')
  assert.equal(replyMode('Make a plan','romantic',{action:'draft',mode:'romantic'}),'professional')
  assert.equal(validateIntent({action:'reply',text:'Hello, handsome.',emotion:'romantic',mode:'romantic'}).mode,'romantic')
})
test('Gemini speech uses configured model and Sola; preserves transcript and validates returned audio',()=>{
  const body={text:'Hey & <Rushikesh>!',voice:'sola',emotion:'romantic'}
  const a=speechConfig(body,{})
  assert.equal(a.model,'gemini-3.8-flash-tts');assert.equal(a.voice,'Sola')
  assert.equal(a.payload.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Sola')
  assert.deepEqual(a.payload.generationConfig.responseModalities,['AUDIO'])
  assert.match(a.payload.contents[0].parts[0].text,/soft and alluring, affectionate/)
  assert.match(a.payload.contents[0].parts[0].text,/## Transcript:\nHey & <Rushikesh>!/)
  assert.throws(()=>speechConfig({...body,voice:'unapproved'},{}))
  assert.throws(()=>speechConfig({...body,text:'a'.repeat(1201)},{}))
  assert.throws(()=>speechConfig(body,{GEMINI_TTS_MODEL:'../invalid'}))
  const result=mimeType=>({candidates:[{content:{parts:[{inlineData:{data:'AQIDBA==',mimeType}}]}}]})
  assert.deepEqual(speechAudio(result('audio/L16;rate=24000')),{audio:'AQIDBA==',mimeType:'audio/pcm',sampleRate:24000})
  assert.deepEqual(speechAudio(result('audio/wav')),{audio:'AQIDBA==',mimeType:'audio/wav'})
  assert.throws(()=>speechAudio(result('text/html')))
  assert.throws(()=>speechAudio(result('audio/L16;rate=999999')))
  assert.throws(()=>speechAudio({}))
})
test('AIRA affection triggers survive punctuation and speech spelling; intentional work overrides only when relevant',async()=>{
  const {greetingCue,conversationCue,replyEmotion}=await import('../src/services/airaPersonality.js')
  for(const text of ['Hey, Cutie!', 'Hello, cutiee, today was bad.', 'Hii cutey!', 'Hey QT.', 'Hey, Tricky!']){
    assert.equal(greetingCue(text),true,text)
    assert.equal(nextMode(text,'professional'),'companion',text)
    assert.equal(replyMode(text,'companion',{action:'reply',mode:'professional'}),'companion',text)
  }
  assert.equal(replyMode('My manager shouted at me','companion',{action:'reply',mode:'professional'}),'companion')
  assert.equal(nextMode("Tricky, let's start working on MARK 07",'romantic'),'professional')
  assert.equal(nextMode('Get back to biz','companion'),'professional')
  assert.equal(nextMode('Hey, Cutie, seductive mode','professional'),'romantic')
  assert.equal(conversationCue('Hey Cutie, today was bad'),true)
  assert.equal(conversationCue('Hey Cutie, create a plan for my appointment'),false)
  assert.equal(conversationCue('Hey Cutie, January 29',true),false)
  assert.equal(conversationCue('Hey Cutie',true),true)
  assert.equal(conversationCue('Hey cutie, I slept at 10:50 AM'),false)
  assert.equal(conversationCue('I said "hey cutie" yesterday'),false)
  assert.equal(replyEmotion('Hey Cutie','companion','professional'),'playful')
  assert.equal(replyEmotion('Hey cutie, today was bad','companion','neutral'),'caring')
  assert.equal(replyEmotion('Tell me more','romantic','neutral'),'romantic')
})
test('older conversation pairs are summarized in order without dropping a six-turn block',async()=>{
  const {memoryBatch}=await import('../src/services/airaPersonality.js')
  const all=Array.from({length:30},(_,i)=>({id:i+1,prompt:'User '+(i+1),answer:'Tricky '+(i+1)}))
  let backlog=all.slice(0,12)
  const first=memoryBatch(backlog)
  assert.deepEqual(first.ids,[1,2,3,4,5,6])
  backlog=[...backlog.filter(m=>!first.ids.includes(m.id)),...all.slice(12,18)]
  const second=memoryBatch(backlog)
  assert.deepEqual(second.ids,[7,8,9,10,11,12])
  backlog=[...backlog.filter(m=>!second.ids.includes(m.id)),...all.slice(18,24)]
  assert.deepEqual(memoryBatch(backlog).ids,[13,14,15,16,17,18])
  assert.equal(recentHistory(all,12000,12).length,24)
  assert.equal(recentHistory(all,12000,12)[0].content,'User 19')
  const long=all.slice(0,12).map(m=>({...m,prompt:'x'.repeat(3000),answer:'y'.repeat(3000)}))
  assert.deepEqual(memoryBatch(long).ids,[1])
})
