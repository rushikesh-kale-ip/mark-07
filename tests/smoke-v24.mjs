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
const row={date:today,exists:true,revision:1,inputs:{health:{sleepQuality:5,bedtime:'23:00',wakeTime:'07:00'},reflection:{thoughts:'sample journal'}},scores:{health:46.5,sleep:80,life:65,xp:45,focus:70,discipline:0,stamina:70,endurance:60,recovery:75},series:{bedtime:23,wakeTime:7},healthMix:{sleep:2400},completedTasks:[{name:'Mock task',key:'1'}]}
const overview={periodDays:30,averages:row.scores,latest:row,rolling:{consistency:50},sampleCounts:{health:1},badges:{health:'Silver'},healthMix:row.healthMix}
const data={date:today,profile:{},v2:overview,progression:{rank:'Bronze I',level:1,xp:90,nextXP:500},characterDevelopment:[{key:'HEALTH',xp:15}]}
function render(comp,path,props,queue){
 globalThis.queue=queue
 return renderToStaticMarkup(h(MemoryRouter,{initialEntries:[path]},h(DayStateProvider,{},h(comp,{today,...props}))))
}
const dashboard=render(Dashboard,'/dashboard',{data,now:new Date(),title:'Hello'},[[]])
assert.ok(dashboard.includes('Health Builder')&&dashboard.includes('15 lifetime XP')&&dashboard.includes('Today’s Score')&&!dashboard.includes('Personal development')&&dashboard.indexOf('Average life score')>dashboard.indexOf('Physical health'))
const {default:Shell}=await load('layout/AppShell')
const {Goals}=await load('pages/Personal')
const shell=render(Shell,'/rewards',{date:today,displayName:'Example',phase:null,theme:'light',onThemeChange:()=>{}},[])
assert.equal((shell.match(/id="page-title"/g)||[]).length,1)
assert.ok(shell.includes('m07-profile-initial')&&shell.includes('>E</span>')&&shell.includes('Sign out')&&!shell.includes('Notifications'))
assert.equal((shell.match(/aria-current="page"/g)||[]).length,1)
assert.ok(shell.includes('Switch to dark theme'))
assert.ok(render(Goals,'/goals',{},[[{key:'g',Name:'Read daily',Type__c:'Goal'}]]).includes('Read daily'))
row.activity={actions:[{External_Key__c:'one',Name:'Daily practice',Type__c:'Goal'}],knowledge:[{External_Key__c:'two',Name:'Private note',Type__c:'Sticky Note'}]}
const day=render(History,'/calendar?date='+today,{},[{row}])
assert.ok(day.includes('Daily practice')&&day.includes('Private note'))
assert.equal((day.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,8)
assert.equal(new Set([...day.matchAll(/<details name="([^"]+)" class="m07-history-section m07-accordion/g)].map(m=>m[1])).size,1)
assert.doesNotMatch(day,/<details[^>]* open=/)
const keys=['sample journal','Daily scoreboard','Health breakdown','Daily traits','Mock task']
assert.ok(keys.every((k,i)=>day.includes(k)&&(!i||day.indexOf(k)>day.indexOf(keys[i-1]))))
const score=render(History,'/today-score',{scoresOnly:true},[{row}])
assert.ok(score.includes('Daily scoreboard')&&!score.includes('sample journal')&&score.includes('45 XP'))
assert.equal((score.match(/<details[^>]*class="m07-history-section m07-accordion/g)||[]).length,1)
assert.doesNotMatch(score,/<details[^>]* open=/)
const graph=render(History,'/progress',{graphs:true},[overview,{items:[row]},[],{items:[]}])
assert.ok(graph.includes('Sleep score')&&graph.includes('Personal development')&&graph.includes('30-day averages')&&!graph.includes('Daily scoreboard'))
for(const id of ['health','career','mental','wellness','finance','reflection']){
 const form=render(Forms,'/today?section='+id,{},[{row,skills:[]}])
 assert.ok(!/<details[^>]*class="m07-health-section"[^>]* open/.test(form))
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
console.log('Rendered dashboard, six forms, selected history, today scores, multi-series progress and rewards successfully.')
}finally{await server.close()}
