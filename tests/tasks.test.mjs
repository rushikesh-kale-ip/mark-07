import test from 'node:test'
import assert from 'node:assert/strict'
import { tasksFor, toggleTask } from '../src/components/dashboard/tasks.js'
import { shift, dateKey } from '../src/components/dashboard/dates.js'

const today = new Date(2026, 11, 26)
const task = { date: dateKey(today), type: 'Task', time: '10:00' }

test('today lists calendar tasks in time order without changing the planner', () => {
  const plans = [task, { ...task, type: 'Rest' }, { ...task, time: '08:30' }]
  assert.deepEqual(tasksFor(plans, today), [plans[2], task])
  assert.equal(plans[0], task)
  assert.deepEqual(tasksFor(plans, shift(today, 1)), [])
})

test('checking and reopening one occurrence preserves other weeks', () => {
  const weekly = { ...task, weekly: true, weekday: today.getDay() }
  const next = shift(today, 7)
  const first = toggleTask(weekly, today)
  assert.deepEqual(tasksFor([first], next), [first])
  const both = toggleTask(first, next)
  assert.deepEqual(toggleTask(both, today).completed, [dateKey(next)])
  assert.deepEqual(first.completed, [dateKey(today)])
})
