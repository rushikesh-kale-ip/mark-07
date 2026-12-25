import { dateKey, occurs } from './dates.js'

export function tasksFor(plans, date) {
  return plans.filter(p => p.type === 'Task' && occurs(p, date))
    .sort((a, b) => a.time.localeCompare(b.time))
}

export function toggleTask(task, date) {
  const key = dateKey(date)
  const completed = task.completed || []
  return { ...task, completed: completed.includes(key)
    ? completed.filter(day => day !== key)
    : [...completed, key] }
}
