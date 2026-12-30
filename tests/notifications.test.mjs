import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {sleepPlotHour} from '../src/components/day/plotDomain.js'
import {pages} from '../src/config/navigation.js'

test('sleep plot places morning above night and normalizes next-day bedtime',()=>{
  assert.equal(sleepPlotHour(7,'series.wakeTime'),7)
  assert.equal(sleepPlotHour(23,'series.bedtime'),23)
  assert.equal(sleepPlotHour(25,'series.bedtime'),25)
  assert.equal(sleepPlotHour(1,'series.bedtime'),25)
  assert.equal(sleepPlotHour(9,'series.wakeTime'),9)
  assert.equal(sleepPlotHour(null,'series.bedtime'),null)
})

test('push worker displays data-only messages and navigates only to approved app routes',async()=>{
  const events={},notifications=[],navigations=[],messages=[]
  const scope='https://example.test/mark-07/'
  const client={url:scope+'#/dashboard',focus:async()=>{},navigate:async url=>navigations.push(url),postMessage:m=>messages.push(m.type)}
  const sibling={...client,url:'https://example.test/another-project/'}
  const otherOrigin={...client,url:'https://other.test/mark-07/'}
  const self={registration:{scope,showNotification:async (...args)=>notifications.push(args)},clients:{matchAll:async()=>[sibling,otherOrigin,client],openWindow:async url=>navigations.push(url)},addEventListener:(name,fn)=>events[name]=fn}
  runInNewContext(readFileSync(new URL('../public/push-events.js',import.meta.url),'utf8'),{self,URL})
  async function push(data){let promise;events.push({data:{json:()=>data},waitUntil:p=>promise=p});await promise}
  async function click(data){let promise;events.notificationclick({notification:{data,close(){}},waitUntil:p=>promise=p});await promise}
  const route='/time-log?date=2026-12-30&slot=09'
  await push({data:{title:'Daily Log',body:'Update',route,tag:'log-test'}})
  assert.equal(notifications.length,1)
  assert.deepEqual(messages,['m07:notification'])
  assert.equal(notifications[0][1].data.route,route)
  await click(notifications[0][1].data)
  assert.equal(navigations.at(-1),scope+'#'+route)
  await push({data:{title:'Test',body:'Test',route:'https://evil.example/'}})
  assert.equal(notifications.at(-1)[1].data.route,'/dashboard')
  await click({route:'https://evil.example/'})
  assert.equal(navigations.at(-1),scope+'#/dashboard')
  await push({unrecognized:true});assert.equal(notifications.length,2)
  assert.ok(pages['/plans']&&pages['/notification-settings'])
})
