import test from 'node:test'
import assert from 'node:assert/strict'
import {restorePlan} from '../src/services/restorePlan.js'
import {lifetimeRankPath} from '../src/components/dashboard/performanceModel.js'
const day=date=>({date,externalKey:'me-history-'+date,inputs:{}})
const history={version:2,profile:{profileKey:'me'},items:[day('2026-11-02'),day('2026-11-01')]}
test('restore validates owner, duplicates and incomplete history',()=>{
  assert.throws(()=>restorePlan(history,'you'))
  assert.throws(()=>restorePlan({...history,nextCursor:'x'},'me'))
  assert.throws(()=>restorePlan({...history,items:[history.items[0],history.items[0]]},'me'))
  assert.throws(()=>restorePlan({...history,items:[{...history.items[0],externalKey:'bad'}]},'me'))
})
test('restore orders sources then days, ignores derived XP',()=>{
  const entities={rewards:[{}],progress:[{}],config:[{External_Key__c:'skill'}],notes:[{key:'0'.repeat(32),title:'Hello',text:'World'}]}
  const rows=restorePlan({version:2,profileKey:'me',history,entities},'me')
  assert.deepEqual(rows.map(r=>r.key),['skill','2026-11-01','2026-11-02','0'.repeat(32)])
})
test('dashboard uses server tiers without configuration fetch',()=>{
  assert.deepEqual(lifetimeRankPath(null,{rank:'Begin',nextRank:'Grow'},null,[{name:'Begin',minXP:0},{name:'Grow',minXP:100}]).map(t=>t.state),['current','future'])
})
