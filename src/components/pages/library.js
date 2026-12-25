export function filterReading(items, query, category, view) {
  const term = query.trim().toLowerCase()
  return items.filter(item =>
    Boolean(item.archived) === (view === 'archived') &&
    (!category || category === item.category) &&
    (view === 'all' || item[view]) &&
    [item.title, item.body, item.category].some(value => value.toLowerCase().includes(term)))
}

export function homeLines(items) {
  return items.filter(item => !item.archived && item.home).map(item => item.body)
}
