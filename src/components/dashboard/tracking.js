import { dateKey, shift } from './dates.js'

export const scales = {
  'Sleep quality': ['Did not sleep', 'Poor sleep or difficulty falling asleep', 'Still sleepy', 'Rested, irregular timing', 'Rested with regular timing'],
  'Diet quality': ['Did not eat', 'Irregular meals with added sugar', 'Protein and timely meals with added sugar', 'Protein without added sugar, irregular meals', 'Protein, timely meals and no added sugar'],
  'Water intake': ['Neglected hydration', 'Low attention', 'Moderate attention', 'Good routine', 'Consistent and appropriate hydration'],
  'Gym': ['None', 'Light', 'Medium', 'Strong', 'Hard'],
  'Meditation': ['None', 'Brief', 'Moderate', 'Focused', 'Deep'],
  'Bath': ['Skipped', 'Just freshened up', 'Good but wrong timing', 'Good', 'Excellent'],
  'Skincare': ['Skipped', 'Incomplete', 'Bare minimum', 'Proper', 'Proper and on time'],
  'Physical recovery': ['Exhausted', 'Low energy', 'Recovering', 'Almost recovered', 'Fully recovered'],
  'Mental recovery': ['Drained', 'Mentally tired', 'Recovering', 'Stable', 'Refreshed'],
  state: ['Very low', 'Low', 'Moderate', 'High', 'Very high'],
  execution: ['None', 'Started', 'Partial', 'Most', 'Complete']
}
scales.Cardio = scales.Gym
scales.Haircare = scales.Skincare

// Field labels are stable keys within each session-only form.
export const sections = {
  health: [
    { label: 'Sleep', weight: 30, ratings: ['Sleep quality', 'Morning freshness'] },
    { label: 'Diet & nutrition', weight: 30, ratings: ['Diet quality', 'Water intake'] },
    { label: 'Exercise & meditation', weight: 30, ratings: ['Gym', 'Meditation', 'Surya Namaskar', 'Pranayama', 'Yogasana', 'Cardio'], exercise: true },
    { label: 'Personal care', weight: 10, ratings: ['Bath', 'Skincare', 'Haircare'] },
    { label: 'Recovery', ratings: ['Physical recovery', 'Mental recovery'] }
  ],
  career: [
    { label: 'Professional execution', weight: 40, ratings: ['Office work quality', 'Responsibility', 'Problem solving'] },
    { label: 'Technical development', weight: 35, scheduled: true, ratings: ['DSA', 'System Design', 'Artificial Intelligence', 'Salesforce', 'New Technology'] },
    { label: 'Practical execution', weight: 20, ratings: ['Personal project', 'Implementation'] },
    { label: 'Professional presence', weight: 5, ratings: ['Networking / Portfolio'] }
  ],
  creativity: [
    { label: 'Research & ideation', weight: 20, ratings: ['Research'] },
    { label: 'Storytelling', weight: 25, ratings: ['Script writing'] },
    { label: 'Video editing', weight: 25, ratings: ['Video editing', 'Animation'] },
    { label: 'Content creation', weight: 20, ratings: ['Recording', 'Publishing'] },
    { label: 'Experimentation', weight: 10, ratings: ['Creative experiments'] }
  ],
  skills: [
    { label: 'Communication', weight: 25, ratings: ['English', 'Speaking', 'Listening', 'Vocabulary'] },
    { label: 'Voice training', weight: 15, ratings: ['Tone', 'Clarity', 'Pronunciation'] },
    { label: 'Presence', weight: 15, ratings: ['Facial expressions', 'Body language', 'Confidence'] },
    { label: 'Mental training', weight: 20, ratings: ['Focus', 'Emotional regulation', 'Metacognition'] },
    { label: 'Leadership', weight: 10, ratings: ['Diplomacy', 'Decision-making', 'Negotiation'] },
    { label: 'Spiritual learning', weight: 10, ratings: ['Gita', 'Krishna philosophy', 'Self-awareness'] },
    { label: 'Appearance', weight: 5, ratings: ['Dressing sense', 'Grooming'] }
  ],
  happiness: [
    { label: 'Energy', ratings: ['Mental energy', 'Physical energy', 'Professional energy', 'Creative energy', 'Enjoyment'] },
    { label: 'Exhaustion', ratings: ['Tiredness', 'Unwillingness to work', 'Comparison / Overthinking', 'Desire to do nothing', 'Anger / Irritation'] },
    { label: 'Emotional state', ratings: ['Stress', 'Anxiety', 'Confidence', 'Emotional stability'] }
  ]
}

const points = [null, 0, 30, 65, 85, 100]
const overallWeights = { health: 40, career: 30, creativity: 10, skills: 20 }
const round = n => Math.round(n * 100) / 100
const valid = v => Number.isInteger(v) && v >= 1 && v <= 5

export function mean(values) {
  const numbers = values.filter(Number.isFinite)
  return numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null
}

function weighted(groups) {
  let total = 0
  let weight = 0
  for (const [value, share] of groups) {
    if (!Number.isFinite(value)) continue
    total += value * share
    weight += share
  }
  return { score: weight ? round(total / weight) : null, coverage: weight }
}

export function duration(start, end) {
  if (!start || !end) return null
  const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return (minutes(end) - minutes(start) + 1440) % 1440
}

export function evaluate(id, fields) {
  if (id === 'happiness') {
    const groups = sections.happiness.slice(0, 2).map(group =>
      group.ratings.map(label => fields[label]).filter(valid))
    const [energy, exhaustion] = groups.map(values => values.length === 5 ? mean(values) : null)
    return { energy, exhaustion, coverage: groups.flat().length,
      score: energy && exhaustion ? round(energy / exhaustion) : null }
  }
  const rest = !!(fields.rest || fields.recovery)
  const result = weighted(sections[id].filter(group => group.weight).map(group => {
    if (group.exercise && rest) return [null, group.weight]
    const values = group.ratings.map(label => {
      if (group.scheduled && !fields['plan:' + label]) return null
      if (group.exercise && fields['done:' + label]) return 100
      return valid(fields[label]) ? points[fields[label]] : null
    })
    return [mean(values), group.weight]
  }))
  const estimate = result.score == null ? null : round(result.score * .5 - 10)
  return { ...result, xp: rest && estimate !== null ? Math.max(0, estimate) : estimate }
}

export function seedHistory(now, history) {
  return Object.fromEntries(history.map((row, i) => [dateKey(shift(now, i + 1 - history.length)), row]))
}

export function saveMetric(record, id, fields) {
  const result = evaluate(id, fields)
  const metric = { ...record?.metrics?.[id], ...result, fields, changePercent: null }
  const metrics = { ...record?.metrics, [id]: metric }
  const total = weighted(Object.entries(overallWeights).map(([key, weight]) => [metrics[key]?.score, weight]))
  const score = id === 'happiness' ? record?.score ?? null : total.score
  const status = metrics.health?.fields?.rest || metrics.health?.fields?.recovery
    ? 'rest' : score == null ? 'missing' : score >= 65 ? 'achieved' : 'partial'
  return { ...record, score, status, metrics }
}
