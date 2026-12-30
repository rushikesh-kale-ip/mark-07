import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {trendModel,visibleTasks,readableConfigName} from '../src/components/live/viewModel.js'
import {lifetimeRankPath} from '../src/components/dashboard/performanceModel.js'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('trend keeps zero, uses actual dates, deduplicates and does not bridge gaps',()=>{
 const result=trendModel([{date:'2026-12-26',value:40},{date:'2026-12-22',value:0},{date:'2026-12-23',value:10},{date:'2026-12-23',value:20},{date:'2026-12-24',value:null},{date:'2026-12-21',value:99}], '2026-12-22','2026-12-27')
 assert.deepEqual(result.clean.map(p=>p.value),[0,20,40])
 assert.deepEqual(result.segments.map(g=>g.length),[2,1])
 assert.equal(result.average,20)
 assert.equal(result.change,40)
 assert.equal(trendModel([]).average,null)
})
test('today filter includes overdue and undated active tasks, tomorrow stays exact',()=>{
 const rows=[{key:'a',Due_Date__c:'2026-12-26',Priority__c:'P1'},{key:'b',Priority__c:'P2'},{key:'c',Due_Date__c:'2026-12-28',Priority__c:'P2'}]
 assert.deepEqual(visibleTasks(rows,'2026-12-27','All',new Set(),'2026-12-27').map(t=>t.key),['a','b'])
 assert.deepEqual(visibleTasks(rows,'2026-12-28','All',new Set(),'2026-12-27').map(t=>t.key),['c'])
 assert.deepEqual(visibleTasks(rows,null,'P2',new Set(['b']),'2026-12-27').map(t=>t.key),['c'])
})
test('rank path follows active Salesforce configuration and never invents unknown ranks',()=>{
 const config=[{Active__c:true,Type__c:'Rank Threshold',External_Key__c:'p-ranks',Settings_JSON__c:JSON.stringify({tiers:[{name:'Start',minXP:0},{name:'Rise',minXP:500},{name:'Peak',minXP:1000}]})}]
 assert.deepEqual(lifetimeRankPath(config,{rank:'Rise',nextRank:'Peak'},'Configured').map(r=>r.state),['earned','current','future'])
 assert.deepEqual(lifetimeRankPath(config,{rank:'Unknown',nextRank:'Next'},'Configured').map(r=>r.name),['Unknown','Next'])
 assert.equal(lifetimeRankPath([],{rank:'Bronze I',nextRank:'Silver'},'Packaged v2').length,7)
 assert.equal(lifetimeRankPath(undefined,{rank:'Bronze I',nextRank:'Silver'},'Packaged v2').length,2)
})
test('history tag uses configured label and a human-readable legacy fallback',()=>{
 assert.equal(readableConfigName('m07-founder-01-tag-comparison',[{key:'m07-founder-01-tag-comparison',Name:'Social comparison'}]),'Social comparison')
 assert.equal(readableConfigName('m07-founder-01-tag-comparison'),'Comparison')
})
function luminance(hex){
 const parts=hex.match(/[a-f0-9]{2}/gi).map(n=>parseInt(n,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 return .2126*parts[0]+.7152*parts[1]+.0722*parts[2]
}
function contrast(a,b){const [max,min]=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (max+.05)/(min+.05)}
test('seven semantic color families meet 4.5:1 for foreground/tint and white/button endpoints',()=>{
 const css=read('src/styles/chroma.css')
 for(const color of ['emerald','violet','amber','blue','coral','indigo','cyan']){
  const token=kind=>css.match(new RegExp('--'+color+'-'+kind+':(#[a-f0-9]{6})'))[1]
  assert.ok(contrast(token('ink'),token('tint'))>=4.5,color+' tint')
  assert.ok(contrast('#ffffff',token('fill'))>=4.5,color+' fill')
  assert.ok(contrast('#ffffff',token('ink'))>=4.5,color+' gradient endpoint')
 }
})
test('plots are scoped, calendar and detail exclusive, hover respects reduced motion',()=>{
 for(const file of ['integration','living','pearl','chroma'])assert.doesNotMatch(read('src/styles/'+file+'.css'),/\.m07-chart\s+svg\b/)
 const history=read('src/components/day/DayHistory.jsx')
 assert.match(history,/if\(localDay\(selected\)\)return <[\s\S]*?Back to calendar/)
 assert.match(read('src/components/day/Trend.jsx'),/<svg viewBox=/)
 assert.match(history,/<CalendarGrid date=/)
 const css=read('src/styles/chroma.css')
 assert.match(css,/prefers-reduced-motion:no-preference/)
 assert.match(css,/not\(\[data-motion=reduce\]\)/)
 assert.match(css,/\.m07-summary-metric[^\n]*:hover/)
})
