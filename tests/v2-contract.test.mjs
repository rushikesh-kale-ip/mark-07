import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sections,fieldsFor,editField} from '../src/components/day/fields.js'
import {createV2Client,sectionPayload,mergeDashboard,activeSkillOptions} from '../src/services/v2Client.js'
import {metricValue} from '../src/components/dashboard/v2Metrics.js'

test('six forms exactly match the deployed f9d2aed Apex schema',()=>{
  const expected=JSON.parse(readFileSync(new URL('./fixtures/v2-apex-schema.json',import.meta.url)))
  const actual=Object.fromEntries(sections.map(s=>[s.id,Object.fromEntries(fieldsFor(s).map(f=>[f.key,{
    type:f.type,
    ...(f.choices?{choices:f.choices.map(([value])=>value)}:{}),
    ...(f.options!==undefined?{options:f.options}:{}),
    ...(f.parent?{parent:f.parent}:{}),
    ...(f.limit?{limit:f.limit}:{})
  }]))]))
  assert.deepEqual(actual,expected)
})
test('all six form saves use the deployed same-day revision contract',async()=>{
  const calls=[]
  const client=createV2Client(async (module,options)=>{calls.push({module,...options});return {date:options.body.date,revision:options.body.expectedRevision+1}})
  const date='2027-01-01'
  for(let revision=0;revision<sections.length;revision++){
    const s=sections[revision],f=fieldsFor(s)[0]
    const value=f.choices?.[0][0]??(f.type==='multi'?[]:f.options?.[0]??0)
    const payload=sectionPayload(date,s.id,{[f.key]:value},revision,'request-'+revision)
    const result=await client.saveSection(payload)
    assert.equal(result.revision,revision+1)
    assert.deepEqual(calls.at(-1),{module:'daily',version:2,method:'PUT',segments:[],body:payload})
  }
  const original={gym:'NA',skin:null,emotions:['Peace']}
  const body=sectionPayload(date,'health',original,2,'request-x')
  original.emotions.push('Hope')
  assert.deepEqual(body.values,{gym:'NA',skin:null,emotions:['Peace']})
  assert.throws(()=>sectionPayload(date,'health',{},-1,'x'))
})
test('dependent choices clear when the parent is no longer applicable',()=>{
  const career=sections.find(s=>s.id==='career')
  assert.deepEqual(editField(career,{grind:5,topic:'AI'},'grind',1),{grind:1})
})
test('V2 history, calendar, progress and backup traverse cursor pages without dropping records',async()=>{
  for(const module of ['history','calendar','progress','backup']){
    const calls=[]
    const client=createV2Client(async(name,opts)=>{
      calls.push({name,opts})
      return opts.query.cursor?{version:2,items:[{date:'2027-01-06',scores:{life:0}}]}:{version:2,profile:{profileKey:'test'},items:[1,2,3,4,5].map(n=>({date:'2027-01-0'+n})),nextCursor:'2027-01-05'}
    })
    const data=module==='backup'?await client.exportHistory():await client[module]('2027-01-01','2027-01-06')
    assert.equal(data.items.length,6)
    assert.equal(data.items[5].scores.life,0)
    assert.equal(data.profile.profileKey,'test')
    assert.deepEqual(calls.map(c=>c.name),[module,module])
    assert.equal(calls[1].opts.query.cursor,'2027-01-05')
    assert.equal(calls[0].opts.version,2)
    assert.equal(calls[0].opts.query.limit,5)
    assert.deepEqual(calls[0].opts.segments,module==='backup'?['history']:[])
  }
})
test('malformed pages fail instead of silently omitting history',async()=>{
  const client=createV2Client(async()=>({version:2,items:[{date:'2027-01-01'}],nextCursor:'2027-01-01'}))
  await assert.rejects(client.history('2027-01-01','2027-01-02'),/ascending order/)
})
test('V2 GET/PUT and task completion route shape',async()=>{
  const calls=[]
  const client=createV2Client(async(module,opts)=>{calls.push([module,opts]);return {}})
  const date='2027-01-01'
  await client.daily(date);await client.dayHistory(date);await client.dashboard();await client.finance(date,date)
  await client.saveProfile({openingBalance:-200000,savingsGoal:300000});await client.completeTask('test-task')
  assert.deepEqual(calls.map(([name,opts])=>[name,opts.version,opts.method||'GET',opts.segments,opts.query,opts.body]),[
    ['daily',2,'GET',[],{date},undefined],['history',2,'GET',[],{date},undefined],
    ['dashboard',2,'GET',[],null,undefined],['finance',2,'GET',[],{from:date,to:date},undefined],
    ['profile',2,'PUT',[],undefined,{openingBalance:-200000,savingsGoal:300000}],
    ['tasks',2,'POST',['test-task','complete'],undefined,undefined]
  ])
})
test('dashboard uses Apex averages, rolling values, badges, rank and mastery, including zero and null',()=>{
  const overview={profile:{profileKey:'p'},progression:{xp:0,rank:'Bronze I'},streak:{currentStreak:1},averages:{health:0,consistency:100},sampleCounts:{health:2},rolling:{consistency:14.3},badges:{health:'Silver'},mastery:{items:[{Scope__c:'Category',Subject_Key__c:'HEALTH',Total_XP__c:5,Level__c:1,Mastery__c:'Beginner'}]}}
  const data=mergeDashboard({date:'2027-01-01',progression:{xp:999},profile:{displayName:'Test'},activeSkills:[]},overview)
  assert.equal(data.progression.xp,0)
  assert.equal(data.profile.currentStreak,1)
  assert.equal(data.characterDevelopment[0].xp,5)
  assert.deepEqual(metricValue(data.v2,'health'),{value:0,count:2,badge:'Silver',rolling:false})
  assert.equal(metricValue(data.v2,'consistency').value,14.3)
  assert.equal(metricValue(data.v2,'career').value,null)
})
test('only active configured Salesforce skill keys are offered',()=>{
  assert.deepEqual(activeSkillOptions([
    {External_Key__c:'a',Name:'AI',Skill_Status__c:'Active',Active__c:true},
    {External_Key__c:'b',Name:'Future',Skill_Status__c:'Future',Active__c:true},
    {External_Key__c:'c',Name:'Disabled',Skill_Status__c:'Active',Active__c:false}
  ]),[{key:'a',label:'AI'}])
})

test('only explicit Apex concurrency errors require the draft to be rebased', async () => {
  const {isSaveConflict} = await import('../src/services/v2Client.js')
  const rejected = (status,message) => Object.assign(new Error(message),{status})
  assert.equal(isSaveConflict(rejected(409,'Stale revision; reload this date')),true)
  assert.equal(isSaveConflict(rejected(409,'requestId already used with different values')),true)
  assert.equal(isSaveConflict(rejected(409,'Write rejected; check permissions and validation')),false)
  assert.equal(isSaveConflict(rejected(409,'Write rejected; unable to save form')),false)
  assert.equal(isSaveConflict(rejected(500,'MARK 07 request failed')),false)
  assert.equal(isSaveConflict(rejected(400,'Stale revision; reload this date')),false)
  assert.equal(isSaveConflict(null),false)
})
