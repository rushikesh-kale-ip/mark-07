import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {activeSkillsOnly,visibleTasks} from '../src/components/live/viewModel.js'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')

test('only enabled Active skills appear in progress',()=>{
 const rows=[{Active__c:true,Skill_Status__c:'Active'},{Active__c:true,Skill_Status__c:'Future'},{Active__c:true,Skill_Status__c:'Mastered'},{Active__c:false,Skill_Status__c:'Active'}]
 assert.deepEqual(activeSkillsOnly(rows),[rows[0]])
 assert.deepEqual(activeSkillsOnly(undefined),[])
 assert.match(read('src/components/day/DayHistory.jsx'),/available\.map/)
})
test('priority and date filters work together and completed tasks are excluded',()=>{
 const tasks=[{key:'1',Priority__c:'P2',Due_Date__c:'2026-12-28'},{key:'2',Priority__c:'P1',Due_Date__c:'2026-12-28'},{key:'3',Priority__c:'P1',Due_Date__c:'2026-12-27'}]
 assert.deepEqual(visibleTasks(tasks,'2026-12-28','All').map(t=>t.key),['2','1'])
 assert.deepEqual(visibleTasks(tasks,'2026-12-28','P1').map(t=>t.key),['2'])
 assert.deepEqual(visibleTasks(tasks,'2026-12-28','P2').map(t=>t.key),['1'])
 assert.deepEqual(visibleTasks(tasks,'2026-12-28','All',new Set(['2'])).map(t=>t.key),['1'])
 const ui=read('src/components/live/Tasks.jsx')
 assert.match(ui,/mutation\.run\(\(\)=>v2\.completeTask\(key\)/)
 assert.match(ui,/if\(await mutation\.run[\s\S]*?setHidden/)
})
test('scoreboard belongs to daily history and Today’s Score, with badge ladder in Rewards hero',()=>{
 const rewards=read('src/components/live/Rewards.jsx')
 const order=['m07-reward-hero','30-day score badge ladder','Unlocked achievements','Lifetime mastery','30-day trophies'].map(k=>rewards.indexOf(k))
 assert.ok(order.every((v,i)=>v>=0&&(!i||v>order[i-1])))
 assert.doesNotMatch(rewards,/<DailyScoreboard/)
 assert.doesNotMatch(read('src/components/day/DayForms.jsx'),/ScoreList|field\('steps'|field\('workMinutes'/)
 const history=read('src/components/live/History.jsx')
 assert.match(read('src/components/day/DayHistory.jsx'),/<DailyResults/ )
 assert.match(read('src/components/day/ScoreViews.jsx'),/<Accordion title="Daily scoreboard"/)
 assert.match(history,/title="Reflection"[\s\S]*title="Health & daily activities"[\s\S]*title="Daily scores"/)
 assert.doesNotMatch(history,/Work min|\['Steps'/)
})
test('keyboard focus stays on accessible controls and hover respects reduced motion',()=>{
 const css=read('src/styles/pearl.css')
 assert.match(css,/\[tabindex="-1"\]:focus/)
 assert.match(css,/prefers-reduced-motion:no-preference/)
 assert.match(css,/not\(\[data-motion=reduce\]\)/)
 assert.match(css,/animation:pearl-pulse/)
 assert.match(css,/m07-rank-panel[\s\S]*?#fff/)
})
