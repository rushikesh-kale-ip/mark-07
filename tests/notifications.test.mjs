import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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

test('retired external notification paths are absent; inbox and plans remain',()=>{
 assert.ok(pages['/plans']);assert.equal(pages['/notification-settings'],undefined)
 const header=readFileSync(new URL('../src/components/layout/AppHeader.jsx',import.meta.url),'utf8')
 assert.match(header,/api.notificationInbox/);assert.match(header,/api.notificationReadAll/);assert.match(header,/api.notificationRead\(/)
 const sw=readFileSync(new URL('../offline.mjs',import.meta.url),'utf8')
 assert.doesNotMatch(sw,/push-events\.js/);assert.match(sw,/subscription.unsubscribe/)
})
