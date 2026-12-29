import test from 'node:test'
import assert from 'node:assert/strict'
import {sections,editField,fieldsFor} from '../src/components/day/fields.js'
import {updateHistory} from './fixtures/previewHistory.js'
import {sampleHistory} from './fixtures/sampleHistory.js'
const date='2026-01-01'
test('six sections upsert one date and retain the previous date',()=>{
  let rows=sampleHistory(date)
  for(const section of sections)rows=updateHistory(rows,date,section,{value:section.id})
  assert.equal(rows.length,4)
  assert.equal(rows[2].date,'2025-12-31')
  assert.equal(Object.keys(rows[3].inputs).length,6)
  assert.equal(rows[3].inputs.career.value,'career')
})
test('editing a snapshot preserves events and other sections, never invents new scores',()=>{
  const rows=sampleHistory(date),before=rows.at(-1)
  const after=updateHistory(rows,before.date,sections[0],{gym:'NA'}).at(-1)
  assert.deepEqual(after.completedTasks,before.completedTasks)
  assert.deepEqual(after.achievements,before.achievements)
  assert.equal(after.inputs.health.gym,'NA')
  assert.deepEqual(after.inputs.finance,before.inputs.finance)
  assert.deepEqual(after.scores,{})
  assert.equal(before.inputs.health.gym,3)
})
test('conditional selections clear and coarser ratings have no hidden intermediate values',()=>{
  assert.deepEqual(editField(sections[1],{topic:'AI'},'grind',1),{grind:1})
  assert.deepEqual(editField(sections[2],{skill:'English'},'learning',1),{learning:1})
  assert.deepEqual(fieldsFor(sections[0]).find(f=>f.key==='oral').choices.map(([v])=>v),[1,3,5])
  assert.equal(fieldsFor(sections[3]).length,8)
})
test('editing savings invalidates stale allocations while retaining transactions',()=>{
  const rows=sampleHistory(date)
  const next=updateHistory(rows,rows[2].date,sections[4],{saved:5000})
  assert.equal(next[2].inputs.finance.saved,5000)
  assert.ok(next.every(r=>r.series.balance===undefined))
  assert.equal(rows[2].inputs.finance.saved,30000)
})
