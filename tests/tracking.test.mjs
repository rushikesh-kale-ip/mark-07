import assert from 'node:assert/strict'
import test from 'node:test'
import { duration, evaluate, saveMetric, seedHistory, sections } from '../src/components/dashboard/tracking.js'
import { lifeScore, seriesFor } from '../src/components/dashboard/trends.js'
import { localDay, dateKey } from '../src/components/dashboard/dates.js'
import { dailyHistory } from '../src/mocks/api1.js'

const now = new Date(2026, 11, 26, 22)
test('local dates and overnight sleep work at day boundaries', () => {
  assert.equal(duration('23:00', '07:00'), 480)
  assert.equal(duration('11:45', '12:10'), 25)
  assert.equal(duration('23:00', ''), null)
  assert.equal(localDay('2026-02-29', now), now)
  assert.equal(dateKey(localDay('2028-02-29', now)), '2028-02-29')
})

test('weighted execution, N/A, rest, recovery and light exercise completion', () => {
  const health = { 'Sleep quality': 4, 'Diet quality': 4, Gym: 3, Bath: 5 }
  assert.equal(evaluate('health', health).score, 80.5)
  assert.equal(evaluate('health', { Gym: 2, 'done:Gym': true }).score, 100)
  assert.equal(evaluate('health', { Gym: 5, rest: true, Bath: 1 }).score, 0)
  assert.equal(evaluate('health', { recovery: true, Bath: 1 }).xp, 0)
  assert.equal(evaluate('health', { 'Mental recovery': 5 }).score, null)
  assert.equal(evaluate('creativity', { Research: 'N/A' }).score, null)
  assert.equal(evaluate('skills', { Tone: 5 }).xp, 40)
  assert.equal(evaluate('career', { DSA: 5 }).score, null)
  assert.equal(evaluate('career', { DSA: 5, 'plan:DSA': true, Salesforce: 1 }).score, 100)
})

test('happiness requires all ten ratings and excludes the separate mood', () => {
  const fields = {}
  sections.happiness.slice(0, 2).forEach((g, i) => g.ratings.forEach(key => { fields[key] = i ? 2 : 4 }))
  assert.equal(evaluate('happiness', fields).score, 2)
  assert.equal(evaluate('happiness', { ...fields, 'How are you feeling today?': 1 }).score, 2)
  assert.equal(evaluate('happiness', { ...fields, Tiredness: 0 }).score, null)
  assert.equal(evaluate('happiness', { ...fields, Enjoyment: null }).score, null)
})

test('a saved score changes only its date and category in the chart history', () => {
  const records = seedHistory(now, dailyHistory)
  const key = dateKey(now)
  const original = records[key]
  records[key] = saveMetric(original, 'health', { Bath: 5 })
  assert.equal(records[key].metrics.health.score, 100)
  assert.equal(records[key].metrics.career, original.metrics.career)
  assert.equal(records[key].score, 84)
  assert.equal(seriesFor(records, now, 'health', 7).length, 7)
  assert.equal(seriesFor(records, now, 'health', 'custom', key, key)[0].score, 100)
  assert.equal(seriesFor(records, now, 'health', 'custom', '2025-01-01', '2025-01-31').length, 0)
  assert.equal(lifeScore(records, now).days, 14)
  records[key] = saveMetric(records[key], 'happiness', { Enjoyment: 3 })
  assert.equal(lifeScore(records, now).days, 13)
  assert.equal(records[key].metrics.health.score, 100)
})
