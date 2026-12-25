export function shift(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}

export function monthDates(date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1)
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return [...Array((first.getDay() + 6) % 7).fill(null), ...Array.from({ length: count }, (_, i) => shift(first, i))]
}

export function occurs(plan, date) {
  const key = dateKey(date)
  return plan.date === key || (plan.weekly && key > plan.date && date.getDay() === plan.weekday)
}

export function localDay(value, fallback) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback
  const date = new Date(value + 'T12:00:00')
  return dateKey(date) === value ? date : fallback
}
