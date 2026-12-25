import test from 'node:test'
import assert from 'node:assert/strict'
import { dateKey, monthDates, occurs, shift } from '../src/components/dashboard/dates.js'

test('Monday-first layout includes leap day and the first of each month', () => {
  const feb = monthDates(new Date(2024, 1, 10))
  assert.equal(feb[3].getDate(), 1)
  assert.equal(feb.at(-1).getDate(), 29)
  assert.equal(monthDates(new Date(2026, 1, 1))[6].getDate(), 1)
})
test('weekly activities cross year boundaries without appearing before creation', () => {
  const day = new Date(2026, 11, 31)
  const plan = {date: dateKey(day), weekday: day.getDay(), weekly: true}
  assert.equal(dateKey(shift(day, 1)), '2027-01-01')
  for (const n of [-7, 0, 1, 7]) assert.equal(occurs(plan, shift(day, n)), n === 0 || n === 7)
  assert.equal(occurs({...plan, weekly:false}, shift(day, 7)), false)
})
