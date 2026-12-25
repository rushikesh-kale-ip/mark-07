import assert from 'node:assert/strict'
import test from 'node:test'
import { watchMinute } from '../src/components/layout/clock.js'

test('clock aligns to minutes, stops while hidden and resyncs on return', () => {
  const page = new EventTarget()
  let time = 45000
  let update
  const clock = {
    Date: { now: () => time },
    setTimeout: (fn, delay) => { update = { fn, delay } },
    clearTimeout: () => { update = null }
  }
  const ticks = []
  const stop = watchMinute(date => ticks.push(date.getTime()), page, clock)
  assert.equal(update.delay, 15000)
  time = 60004
  update.fn()
  assert.equal(update.delay, 59996)
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(update, null)
  time = 86401000
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(ticks, [45000, 60004, 86401000])
  assert.equal(update.delay, 59000)
  stop()
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(update, null)
})
