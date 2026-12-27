import test from 'node:test'
import assert from 'node:assert/strict'
import {greeting} from '../src/components/dashboard/summary.js'
import {mean} from '../src/components/live/recordModel.js'
test('greeting changes at local noon and 5 pm',()=>assert.deepEqual([0,11,12,16,17,23].map(greeting),['Good morning','Good morning','Good afternoon','Good afternoon','Good evening','Good evening']))
test('historical means omit null and preserve recorded zero',()=>{assert.equal(mean([0,null,80,100]),60);assert.equal(mean([null,undefined]),null);assert.equal(mean([0]),0)})

import {badgeFor,scoreBand,seriesSummary,consistency30,categoryTitle,categories,rankTone} from '../src/components/dashboard/performanceModel.js'
test('30-day trophy boundaries and score tones use independent tiers',()=>{
  assert.deepEqual([0,40,60,75,90,95,98,100].map(v=>badgeFor(v).name),['Bronze','Silver','Gold','Platinum','Diamond','Master','Eclipse','Eclipse'])
  assert.equal(badgeFor(null),null);assert.equal(scoreBand(0).tone,'low');assert.equal(scoreBand(90).tone,'excellent');assert.equal(rankTone('Bronze I'),'bronze')
  assert.equal(categoryTitle(categories.find(c=>c.id==='mpds'),95),'Habit Destroyer')
})
test('histories include zero, exclude missing and deduplicate dates',()=>{
  assert.deepEqual(seriesSummary([{date:'2026-12-01',value:0},{date:'2026-12-02',value:null},{date:'2026-12-03',value:100},{date:'2026-12-03',value:100}]),{value:50,count:2})
  assert.deepEqual(seriesSummary([]),{value:null,count:0})
})
test('30-day consistency uses eligible dates, not an average of weekly scores',()=>{
  const from='2026-11-28',to='2026-12-27'
  assert.deepEqual(consistency30([{date:to}],from,to,to),{value:100,count:1,eligible:1})
  assert.deepEqual(consistency30([{date:to},{date:'2026-12-26'},{date:to}],from,to,'2026-12-21'),{value:28.6,count:2,eligible:7})
  assert.deepEqual(consistency30([{date:'2026-12-26'}],from,to,'2026-12-21'),{value:16.7,count:1,eligible:6})
  assert.deepEqual(consistency30([],from,to,null),{value:null,count:0,eligible:0})
})
