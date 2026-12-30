import test from 'node:test'
import assert from 'node:assert/strict'
import {recordedDomain,position} from '../src/components/day/plotDomain.js'
import {savingsMetric} from '../src/components/dashboard/v2Metrics.js'
import {personalPages} from '../src/config/navigation.js'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
test('recorded graph uses full available width, preserves zeros, gaps and singleton positions',()=>{
 const rows=[{date:'2026-12-01',value:null},{date:'2026-12-26',value:0},{date:'2026-12-28',value:60},{date:'2026-12-29',value:null}]
 const domain=recordedDomain(rows,['value'],(row,key)=>row[key])
 assert.equal(domain.rows.length,2)
 assert.equal(position(rows[1].date,domain,600),14)
 assert.equal(position(rows[2].date,domain,600),586)
 assert.equal(position('2026-12-27',domain,600),300)
 assert.equal(position(rows[1].date,recordedDomain([rows[1]],['value'],(row,key)=>row[key]),600),300)
 assert.equal(recordedDomain([rows[0]],['value'],(row,key)=>row[key]),null)
})
test('dashboard savings displays Apex current projection, including zero and beyond-goal figures',()=>{
 const overview={averages:{economic:12},profile:{savingsGoal:300000},currentFinance:{goal:300000,goalProgress:0,totalSaved:0}}
 assert.equal(savingsMetric(overview).value,0)
 assert.equal(savingsMetric({...overview,currentFinance:{goalProgress:123,totalSaved:369000}}).value,123)
 assert.equal(savingsMetric({averages:{economic:50}}).value,null)
})
test('profile has distinct navigation and sign out clears local session and attempts revocation',()=>{
 assert.deepEqual(Object.keys(personalPages),['/profile','/phase','/backup','/preferences'])
 const auth=read('src/services/authService.js').split('export async function logout()')[1]
 assert.match(auth,/accessToken = null/)
 assert.match(auth,/sessionStorage.removeItem/)
 assert.match(auth,/endpoints.revoke/)
 assert.match(auth,/mark07:forget/)
 assert.match(read('src/components/layout/AppHeader.jsx'),/onLogout\(\)/)
})
