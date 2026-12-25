import test from 'node:test'
import assert from 'node:assert/strict'
import { filterReading, homeLines } from '../src/components/pages/library.js'
import { reading, collections } from '../src/mocks/api1.js'

test('every library collection is searchable by name and content', () => {
  assert.equal(collections.length, 9)
  for (const category of collections) {
    const results = filterReading(reading, category.toUpperCase(), category, 'all')
    assert.ok(results.length)
    assert.ok(filterReading(reading, results[0].body, category, 'all').length)
  }
  assert.deepEqual(filterReading(reading, 'zzz-no-match', '', 'all'), [])
})

test('archive excludes entries from active lists and Home until restored', () => {
  const item = { ...reading[0], bookmark: true, daily: true, home: true }
  const archived = { ...item, archived: true }
  for (const view of ['bookmark', 'daily', 'home', 'all']) {
    assert.deepEqual(filterReading([item, archived], '', '', view), [item])
  }
  assert.deepEqual(filterReading([archived], '', '', 'archived'), [archived])
  assert.deepEqual(homeLines([archived]), [])
  assert.deepEqual(homeLines([item]), [item.body])
})
