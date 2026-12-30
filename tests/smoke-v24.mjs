import {createServer} from 'vite'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import assert from 'node:assert/strict'
globalThis.window={addEventListener(){}}
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom',plugins:[{name:'fixture',enforce:'pre',transform(code,id){
 if(id.endsWith('/hooks/useRemote.js'))return 'export const useRemote=()=>({data:globalThis.queue.shift()}); export const useMutation=()=>({})'
}}]})
try {
const load=async name=>await server.ssrLoadModule('/src/components/'+name+'.jsx')
const {default:Dashboard}=await load('dashboard/Dashboard')
const {default:History}=await load('day/DayHistory')
const {default:Forms}=await load('day/DayForms')
const {DayStateProvider}=await load('day/DayState')
const {default:Rewards}=await load('live/Rewards')
const h=React.createElement,today='2026-12-29'
const {default:Login}=await server.ssrLoadModule('/src/EclipseLogin.jsx')
const entry=renderToStaticMarkup(h(Login,{loading:false,theme:'light',onThemeChange:()=>{},onLogin:()=>{}}))
assert.match(entry,/Verify your identity/)
assert.match(entry,/Welcome to MARK 07/)
assert.match(entry,/m07-entry-date[^>]*>[^<]*[AP]M/)
assert.ok(entry.indexOf('Welcome to MARK 07')<entry.indexOf('m07-entry-date')&&entry.indexOf('m07-entry-date')<entry.indexOf('m07-entry-art')&&entry.indexOf('m07-entry-art')<entry.indexOf('One day')&&entry.indexOf('One day')<entry.indexOf('Verify your identity'))
const row={date:today,exists:true,revision:1,inputs:{health:{sleepQuality:5,bedtime:'23:00',wakeTime:'07:00'},reflection:{thoughts:'sample journal'}},scores:{health:46.5,sleep:80,life:65,xp:45,focus:70,discipline:0,stamina:70,endurance:60,recovery:75},series:{bedtime:23,wakeTime:7},healthMix:{sleep:2400},completedTasks:[{name:'Mock task',key:'1'}]}
const overview={periodDays:30,averages:row.scores,latest:row,rolling:{consistency:50},sampleCounts:{health:1},badges:{health:'Silver'},healthMix:row.healthMix}
const data={date:today,profile:{},v2:overview,progression:{rank:'Bronze I',level:1,xp:90,nextXP:500},characterDevelopment:[{key:'HEALTH',xp:15}]}
function render(comp,path,props,queue){
 globalThis.queue=queue
 return renderToStaticMarkup(h(MemoryRouter,{initialEntries:[path]},h(DayStateProvider,{},h(comp,{today,...props}))))
}
const dashboard=render(Dashboard,'/dashboard',{data,now:new Date(),title:'Hello'},[[]])
assert.ok(dashboard.includes('Health Builder')&&dashboard.includes('15 lifetime XP')&&dashboard.includes('Today’s Score')&&!dashboard.includes('Personal development')&&dashboard.indexOf('Average life score')>dashboard.indexOf('Physical health'))
assert.match(dashboard,/href="\/time-log"[^>]*>.*?Daily Log/)
assert.doesNotMatch(dashboard,/href="\/configuration"/)
const {default:Shell}=await load('layout/AppShell')
const {Goals,default:Configuration,Preferences}=await load('pages/Personal')
const {default:TimeLog}=await load('day/TimeLog')
const shell=render(Shell,'/rewards',{date:today,displayName:'Example',phase:null,theme:'light',onThemeChange:()=>{}},[])
assert.equal((shell.match(/id="page-title"/g)||[]).length,1)
assert.ok(shell.includes('m07-profile-initial')&&shell.includes('>E</span>')&&shell.includes('Sign out')&&shell.includes('aria-label="Notifications"'))
assert.equal((shell.match(/aria-current="page"/g)||[]).length,1)
assert.ok(shell.includes('Switch to dark theme'))
assert.ok(render(Goals,'/goals',{},[[{key:'g',Name:'Read daily',Type__c:'Goal'}]]).includes('Read daily'))
row.inputs.timeLog={text:'&&06&&Morning log&&09&&'}
row.activity={actions:[{External_Key__c:'one',Name:'Daily practice',Type__c:'Goal'}],knowledge:[{External_Key__c:'two',Name:'Private note',Type__c:'Sticky Note'}]}
const day=render(History,'/calendar?date='+today,{},[{row}])
assert.ok(day.includes('Daily practice')&&day.includes('Private note')&&day.includes('Morning log'))
assert.equal((day.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,9)
assert.equal(new Set([...day.matchAll(/<details name="([^"]+)" class="m07-history-section m07-accordion/g)].map(m=>m[1])).size,1)
assert.doesNotMatch(day,/<details[^>]* open=/)
const keys=['Daily Log','sample journal','Daily scoreboard','Health breakdown','Daily traits','Mock task']
assert.ok(keys.every((k,i)=>day.includes(k)&&(!i||day.indexOf(k)>day.indexOf(keys[i-1]))))
assert.ok(day.includes('11:00 PM')&&day.includes('7:00 AM'))
const score=render(History,'/today-score',{scoresOnly:true},[{row}])
assert.ok(score.includes('Daily scoreboard')&&!score.includes('sample journal')&&score.includes('45 XP'))
assert.equal((score.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,2)
assert.ok(score.includes("Morning log"))
assert.doesNotMatch(score,/<details[^>]* open=/)
const graph=render(History,'/progress',{graphs:true},[overview,{items:[row]},[],{items:[]}])
assert.ok(graph.includes('Sleep score')&&graph.includes('Personal development')&&graph.includes('30-day averages')&&!graph.includes('Daily scoreboard'))
const {default:Trend}=await load('day/Trend')
const timeChart=renderToStaticMarkup(h(Trend,{rows:[row],definitions:[['Bedtime','series.bedtime','#224488'],['Wake time','series.wakeTime','#aa7711']]}))
assert.ok(timeChart.includes('11:00 PM')&&timeChart.includes('7:00 AM'))
for(const id of ['health','career','mental','wellness','finance','reflection']){
 const form=render(Forms,'/today?section='+id,{},[{row,skills:[]}])
 assert.ok(!/<details[^>]*class="m07-health-section"[^>]* open/.test(form))
 if(id==='health')assert.match(form,/aria-label="[^"]*AM or PM"/)
 assert.ok(form.includes('Save this form')&&!form.includes('Daily results')&&!form.includes('Daily traits'))
}
const rewards=render(Rewards,'/rewards',{dashboard:data},[[]])
assert.ok(rewards.includes('Lifetime mastery'))
assert.equal((rewards.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,3)
assert.equal((rewards.match(/<details[^>]*\sopen(?:=|\s|>)/g)||[]).length,0)
assert.equal((graph.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,2)
for (const markup of [graph,rewards]) {
 const groups=[...markup.matchAll(/<details name="([^"]+)" class="m07-history-section m07-accordion/g)].map(m=>m[1])
 assert.ok(groups.length>=2&&new Set(groups).size===1)
}
const config=render(Configuration,'/configuration',{},[{tasks:[{Name:'P1 task',Type__c:'Task',Priority__c:'P1'}],day:row}])
for(const label of ['Tasks','Goals','Notes &amp; mindset','Skills','Daily Log','P1 task','Completed today','Added yesterday'])assert.ok(config.includes(label),label)
assert.ok(config.indexOf('Daily Log')<config.indexOf('Tasks'))
const log=render(TimeLog,'/time-log',{},[row])
assert.equal((log.match(/<option/g)||[]).length,8)
assert.ok(log.includes('6:00 AM – 9:00 AM · Saved')&&log.includes('>Save</button>'))
const {default:Tasks}=await load('live/Tasks')
const {Skills,Knowledge,Profile,Phases}=await load('live/Catalog')
for(const [component,path,data,heading] of [
 [Tasks,'/tasks',{tasks:[],skills:[],day:row},'Add task'],
 [Goals,'/goals',[],'Learning Implementation'],
 [Skills,'/skills',[],'Add skill'],
 [Knowledge,'/notes',[[],[]],'Sticky Note']
]){
 const page=render(component,path,{},[data])
 assert.ok(page.includes('record-editor')&&page.includes('type="search"')&&page.includes(heading),path)
}
const phase=render(Phases,'/phases',{},[[{key:'phase',Name:'Reactivation',Status__c:'Active',Start_Date__c:today,Description__c:'Build steadily',Learning__c:'Lesson one'}]])
assert.match(phase,/m07-phase-card[^>]*data-phase-status="Active"/)
for(const label of ['Reactivation','Build steadily','Lesson one','Edit phase','Add phase'])assert.ok(phase.includes(label))
const profile=render(Profile,'/profile',{dashboard:{...data,phase:{name:'Reactivation',startDate:today},v2:{...overview,streak:{currentStreak:0,longestStreak:12}}}},[{Name:'User'}])
for(const label of ['Reactivation','Current streak','0 days','Longest streak','12 days','Bronze I','90 XP','Save profile'])assert.ok(profile.includes(label),label)
const ratingChart=renderToStaticMarkup(h(Trend,{rows:[row],definitions:[['Quality','health.sleepQuality','#8855cc']]}))
assert.deepEqual([...ratingChart.matchAll(/<small style="top:([^"]+)">([0-5])<\/small>/g)].map(m=>[Math.round(Number.parseFloat(m[1])*10)/10,Number(m[2])]),[[16,5],[42.4,4],[68.8,3],[95.2,2],[121.6,1],[148,0]])
const preferences=render(Preferences,'/preferences',{options:{reduce:false},theme:'dark',onThemeChange:()=>{}},[])
assert.ok(preferences.includes('Dark theme')&&preferences.includes('checked'))
console.log('Rendered dashboard, six forms, selected history, today scores, multi-series progress and rewards successfully.')
}finally{await server.close()}
