export const categories = [
  { id: 'health', label: 'Health', color: 'green' },
  { id: 'career', label: 'Career', color: 'accent' },
  { id: 'creativity', label: 'Creativity', color: 'purple' },
  { id: 'happiness', label: 'Happiness', color: 'pink' },
  { id: 'skills', label: 'Personal Skills', color: 'gold' }
]

export function greeting(hour) {
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export function summarize(id, metric) {
  if (!Number.isFinite(metric?.score)) return { value: '—', title: metric?.fields ? 'Unscored' : 'No entry', caption: '' }
  const happiness = id === 'happiness'
  const amount = happiness ? metric.changePercent : metric.xp
  return {
    value: happiness ? metric.score.toFixed(2) : metric.score + '%',
    title: metric.title || 'Preview',
    caption: Number.isFinite(amount)
      ? (amount > 0 ? '+' : '') + amount + (happiness ? '%' : ' XP')
      : ''
  }
}
