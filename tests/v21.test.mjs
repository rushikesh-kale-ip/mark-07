import test from 'node:test'
import assert from 'node:assert/strict'
import {editable,earliestEdit} from '../src/components/day/window.js'
import {createV2Client} from '../src/services/v2Client.js'
import {charts} from '../src/components/day/chartDefs.js'
import {coreCards,traitCards} from '../src/components/dashboard/v2Metrics.js'

test('five Salesforce calendar dates, including today, across year boundary',()=>{
  const today='2027-01-03'
  assert.equal(earliestEdit(today),'2026-12-30')
  for(const d of ['2026-12-30','2026-12-31','2027-01-01','2027-01-02',today])assert.ok(editable(d,today))
  for(const d of ['2026-12-29','2027-01-04','invalid'])assert.ok(!editable(d,today))
  assert.ok(!editable('2026-12-31',today,{v2Start:'2027-01-01'}))
  assert.equal(earliestEdit('2028-03-04'),'2028-02-29')
})
test('every dashboard and development card links to a valid graph series',()=>{
  for(const [id,,,,group] of [...coreCards,...traitCards])assert.ok(charts[group].some(([,path])=>path==='scores.'+id),id)
})
test('period summaries must match the requested period',async()=>{
  const client=createV2Client(async(name,{query,version})=>{
    assert.equal(name,'dashboard')
    assert.equal(version,2)
    return {periodDays:query.days,averages:{health:0}}
  })
  for(const days of [7,30,90])assert.equal((await client.period(days)).averages.health,0)
  await assert.rejects(createV2Client(async()=>({averages:{}})).period(7),/Apex/)
})
