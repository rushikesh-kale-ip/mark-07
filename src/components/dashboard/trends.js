import { dateKey, shift } from './dates.js'
import { mean } from './tracking.js'

export function seriesFor(records, now, metric, range, start, end) {
  const upper = range === 'custom' ? end : dateKey(now)
  const lower = range === 'custom' ? start : range === 'all' ? '' : dateKey(shift(now, 1 - Number(range)))
  return Object.keys(records).sort().filter(date => date >= lower && date <= upper).map(date => {
    const row = records[date]
    const score = metric === 'overall' ? row.score : row.metrics?.[metric]?.score
    return { date, score: Number.isFinite(score) ? score : null }
  })
}

export function lifeScore(records, now) {
  const ratios = seriesFor(records, now, 'happiness', 30).map(item => item.score).filter(Number.isFinite)
  return { value: mean(ratios), days: ratios.length }
}

export function insightsFor(records, now, categories) {
  const insights = []
  for (const { id, label } of categories) {
    const scores = seriesFor(records, now, id, 7).map(item => item.score)
    const last = scores.pop()
    const previous = mean(scores)
    if (!Number.isFinite(last) || previous === null) continue
    const delta = last - previous
    const difference = Math.abs(delta).toFixed(id === 'happiness' ? 2 : 1)
    const comparison = Number(difference) === 0 ? 'Matches' : difference +
      (id === 'happiness' ? '' : ' percentage points') + (delta < 0 ? ' below' : ' above')
    insights.push({ label, delta, text: comparison + ' the previous days’ average' })
  }
  return insights
}
