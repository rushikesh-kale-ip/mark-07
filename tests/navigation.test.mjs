import { notices } from '../src/mocks/api1.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyNavigation, pages, personalPages, primaryNavigation } from '../src/config/navigation.js'

test('the sidebar and dock use the approved five destinations in order', () => {
  assert.deepEqual(primaryNavigation.map(item => item.label),
    ['Home', 'Library', 'Progress', 'Calendar', 'Rewards'])
  assert.equal(primaryNavigation[0].to, '/dashboard')
})

test('daily links keep Tasks and Journal reachable without duplicating Home', () => {
  assert.deepEqual(dailyNavigation.map(item => pages[item.to]), ['Tasks', 'Journal'])
  const destinations = [...primaryNavigation, ...dailyNavigation].filter(item => item.to)
  assert.deepEqual([...destinations.map(item => item.to), ...Object.keys(personalPages), '/settings', '/notifications', '/today'].sort(), Object.keys(pages).sort())
})

test('all navigation and sample alerts use known internal pages', () => {
  for (const item of [...primaryNavigation, ...notices]) assert.ok(Object.hasOwn(pages, item.to))
  for (const path of Object.keys(pages)) assert.match(path, /^\/[a-z]+$/)
  assert.equal(Object.hasOwn(pages, '/logout'), false)
})
