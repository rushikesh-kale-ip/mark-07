import test from 'node:test'
import assert from 'node:assert/strict'
import { categories, greeting, summarize } from '../src/components/dashboard/summary.js'
import { dashboardPreview } from '../src/mocks/api1.js'

test('local greeting changes at noon, 5 pm and midnight', () => {
  assert.deepEqual([0, 11, 12, 16, 17, 23].map(greeting),
    ['Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening'])
})

test('all five dashboard cards have preview data and use the appropriate units', () => {
  assert.deepEqual(categories.map(c => c.id), ['health', 'career', 'creativity', 'happiness', 'skills'])
  for (const { id } of categories) {
    const result = summarize(id, dashboardPreview.metrics[id])
    assert.match(result.value, id === 'happiness' ? /^\d+\.\d{2}$/ : /^\d+%$/)
    assert.ok(result.title)
  }
})

test('missing entries, a recorded zero and negative trends are distinct', () => {
  for (const entry of [undefined, {}, {score: null}, {score: NaN}]) {
    assert.equal(summarize('health', entry).title, 'No entry')
  }
  assert.equal(summarize('health', {score: 0}).value, '0%')
  assert.equal(summarize('happiness', {score: 1, changePercent: -4}).caption, '-4%')
})
