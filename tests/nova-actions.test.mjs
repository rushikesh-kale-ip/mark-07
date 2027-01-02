import test from 'node:test'
import assert from 'node:assert/strict'
import {validateIntent,parseIntent} from '../src/services/novaProtocol.js'
import {normalizeTts} from '../src/services/ttsConfig.js'
import {analysisData,catalogPayload,createDraft,dailyPayload,mergeDraft,missingField,normalizePrefs,prepareDaily,saveCatalog,verifyDaily,yesNo} from '../src/services/novaActions.js'
const today='2027-01-01',now=new Date('2027-01-01T10:00:00Z'),timeZone='Asia/Kolkata'
const context={today,timeZone,now,profile:{timeZone},requestId:'test-request'}
const row={date:today,exists:true,revision:6,timeZone,inputs:{health:{sleepQuality:3,bedtime:'23:00',wakeTime:'07:00'},career:{office:3},reflection:{thoughts:'secret journal'},finance:{saved:100}},scores:{health:83,career:60,economic:2,life:70},scoreUnits:{health:'score',career:'score',economic:'score'},finalized:{health:true,career:true}}
test('NOVA intent parser rejects deletes, IDs, injected fields and unsupported types',()=>{
  for(const x of [
    {action:'delete',id:'123'}, {action:'draft',kind:'note',fields:{title:'x',id:'123'}},
    {action:'daily',section:'health',field:'healthScore',value:99}, {action:'analysis',scope:'profile'},
    {action:'draft',kind:'plan',fields:{title:'x',due:123}}, {action:'reply',text:'ok',url:'https://example.com'}
  ])assert.throws(()=>validateIntent(x))
  assert.deepEqual(parseIntent('```json\n{"action":"analysis","scope":"health"}\n```'),{action:'analysis',scope:'health'})
})
test('note requires type, name and content; goal and problem preserve explicit data; plan requires future date',()=>{
  let d=createDraft('note')
  assert.equal(missingField(d),'type')
  d=mergeDraft(d,{action:'draft',kind:'note',fields:{type:'Sticky Note',title:'Idea',details:'Original thought'}})
  assert.equal(missingField(d),null)
  assert.deepEqual(catalogPayload(d,today),{module:'knowledge',values:{Name:'Idea',Type__c:'Sticky Note',Content__c:'Original thought',Tags_JSON__c:'[]',Source_URL__c:null,Active__c:true}})
  assert.throws(()=>mergeDraft(d,{action:'draft',kind:'goal',fields:{title:'Other'}}))
  for(const kind of ['goal','problem']){
    const p=catalogPayload(createDraft(kind,{title:'Do work',details:'Practice',due:'2027-02-01'}),today)
    assert.equal(p.values.Type__c,kind==='goal'?'Goal':'Problem');assert.equal(p.values.Status__c,'Open')
  }
  assert.throws(()=>catalogPayload(createDraft('plan',{title:'Trip',due:today}),today))
  assert.deepEqual(catalogPayload(createDraft('plan',{title:'Trip',due:'2027-01-02'}),today),{module:'plans',values:{Name:'Trip',Due_Date__c:'2027-01-02'}})
})
test('only catalog creation methods are called, and unconfirmed responses fail',async()=>{
  const payload=catalogPayload(createDraft('goal',{title:'Goal',details:'Details'}),today)
  let calls=0
  const api={actionSave:(key,values)=>{calls++;assert.equal(key,null);assert.deepEqual(values,payload.values);return {key:'new-key',...values}}}
  assert.equal((await saveCatalog(api,payload)).key,'new-key');assert.equal(calls,1)
  await assert.rejects(saveCatalog({actionSave:()=>({key:'key',Name:'Wrong'})},payload))
  await assert.rejects(saveCatalog(api,{module:'delete',values:{}}));assert.equal(calls,1)
})
test('daily update preserves other fields, validates choice and uses revision, date and response checks',()=>{
  const intent={action:'daily',section:'health',field:'sleepQuality',value:4}
  const p=prepareDaily(intent,row,context)
  assert.equal(p.previous,3)
  const payload=dailyPayload(p,context)
  assert.deepEqual(payload.values,{sleepQuality:4,bedtime:'23:00',wakeTime:'07:00'})
  assert.equal(payload.expectedRevision,6)
  assert.equal(verifyDaily(p,payload,{date:today,revision:7,inputs:{health:payload.values}}),true)
  assert.throws(()=>verifyDaily(p,payload,{date:today,revision:6,inputs:{health:payload.values}}))
  assert.throws(()=>prepareDaily({...intent,value:6},row,context))
  assert.throws(()=>prepareDaily({...intent,value:3},row,context))
  assert.throws(()=>prepareDaily({...intent,field:'bedtime',value:'25:00'},row,context))
  assert.throws(()=>dailyPayload(p,{...context,now:new Date('2027-01-02T10:00:00Z')}))
})
test('analysis uses underlying relevant inputs, not computed scores or unrelated private reflection',()=>{
  const data=analysisData(row,'health')
  assert.equal(data.inputs.health.bedtime,'23:00')
  assert.equal(data.inputs.health.estimatedTimeInBedHours,8)
  assert.equal(data.inputs.health.sleepQualityRating,3)
  assert.ok(!JSON.stringify(data).includes('secret journal'))
  assert.equal(data.metrics,undefined)
  assert.equal(data.inputs.finance,undefined)
  assert.equal(analysisData(row,'finance').inputs.finance.saved,100)
  assert.throws(()=>analysisData(row,'mental'))
  assert.throws(()=>analysisData({exists:false},'all'))
})
test('preference bounds and explicit yes/no recognition',()=>{
  assert.deepEqual(normalizePrefs({language:'x',model:'evil',pitch:99,rate:-1}),{language:'en',model:'default',tts:normalizeTts(),tone:'natural',rate:.7,pitch:1.4})
  assert.equal(yesNo('Yes please.'),true);assert.equal(yesNo('नको'),false);assert.equal(yesNo('do anything'),null)
})
