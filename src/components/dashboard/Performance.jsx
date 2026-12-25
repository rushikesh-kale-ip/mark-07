import React, { useState } from 'react'
import { categories } from './summary'
import { seriesFor, lifeScore } from './trends'
import { mean } from './tracking'
import { dateKey, shift } from './dates'
import GlassCard from '../common/GlassCard'

const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const options = [{ id: 'overall', label: 'Overall' }, ...categories]
const ranges = [['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['90', '90 days'],
  ['180', '180 days'], ['365', '1 year'], ['all', 'All'], ['custom', 'Custom']]

function Chart({ series, label, ratio }) {
  const [active, setActive] = useState(0)
  const max = ratio ? 5 : 100
  const points = series.flatMap(({ date, score }, i) => score == null ? [] : [{
    x: series.length === 1 ? 50 : i * 100 / (series.length - 1),
    y: 100 - score / max * 100, day: new Date(date + 'T12:00:00'), score, index: i
  }])
  if (!points.length) return <p className="empty-trend" role="status">No {label.toLowerCase()} entries in this period.</p>

  function movePoint(event, index) {
    const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: points.length - 1 }
    if (!Object.hasOwn(targets, event.key)) return
    event.preventDefault()
    const next = Math.max(0, Math.min(points.length - 1, targets[event.key]))
    event.currentTarget.parentElement.querySelectorAll('.point')[next].focus()
  }

  const curves = []
  points.forEach(({ x, y, index }, i) => {
    const prev = points[i - 1]
    if (!prev || index !== prev.index + 1) {
      curves.push({ path: 'M' + x + ' ' + y, start: x, end: x })
    } else {
      const mid = (prev.x + x) / 2
      const curve = curves.at(-1)
      curve.path += ' C' + [mid, prev.y, mid, y, x, y].join(' ')
      curve.end = x
    }
  })
  return <div className="plot" role="group" aria-label={label + '. Use left and right arrows to explore dates.'}>
    {(ratio ? [0, 1, 2, 3, 4, 5] : [0, 25, 50, 75, 100]).map(n =>
      <span aria-hidden="true" className="gridline" key={n} style={{ bottom: 100 * n / max + '%' }}><span>{n}</span></span>)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="trend" x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".32" /><stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>
      {curves.map(({ path, start, end }) => <g key={start}>
        <path d={path + ' V100 H' + start + ' Z'} fill="url(#trend)" />
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </g>)}
    </svg>
    {points.map(({ x, y, score, day, index }, i) => <React.Fragment key={index}>
      <button type="button" className="point" style={{ left: x + '%', top: y + '%' }}
        aria-label={shortDate.format(day) + ' · ' + (ratio ? score.toFixed(2) : score + '%')}
        tabIndex={i === Math.min(active, points.length - 1) ? 0 : -1} onFocus={() => setActive(i)}
        onKeyDown={e => movePoint(e, i)} onClick={e => e.currentTarget.focus()} />
      {index % Math.ceil(series.length / 7) === 0 && <span aria-hidden="true" className="axis" style={{ left: x + '%' }}>
        {series.length <= 7 ? weekday.format(day) : day.getDate()}
      </span>}
    </React.Fragment>)}
  </div>
}

export default function Performance({ records, now }) {
  const [metric, setMetric] = useState('overall')
  const [range, setRange] = useState('7')
  const [start, setStart] = useState(() => dateKey(shift(now, -6)))
  const [end, setEnd] = useState(() => dateKey(now))
  const invalid = range === 'custom' && (!start || !end || start > end)
  const { label } = options.find(item => item.id === metric)
  const ratio = metric === 'happiness'
  const series = seriesFor(records, now, metric, range, start, end)
  const scores = series.map(row => row.score).filter(Number.isFinite)
  const life = lifeScore(records, now)
  const average = mean(scores)
  return <GlassCard className="performance-chart">
    <div className="row">
      <h2>Performance</h2>
      <select aria-label="Performance metric" value={metric} onChange={e => setMetric(e.target.value)}>
        {options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <select aria-label="Performance period" value={range} onChange={e => setRange(e.target.value)}>
        {ranges.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
    {range === 'custom' && <div className="date-switch">
      <label>From <input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>To <input type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
    </div>}
    {invalid ? <p role="alert">Choose both dates with the start on or before the end.</p> : <>
      <p role="status">{label} · {scores.length} recorded days
        {average != null && ' · Average ' + (ratio ? average.toFixed(2) : average.toFixed(1) + '%')}</p>
      <Chart key={[metric, range, start, end].join()} series={series} label={label} ratio={ratio} />
      {series.length > 0 && <small>{series[0].date} – {series.at(-1).date} · Available records</small>}
    </>}
    {ratio && <p>Life Score · {life.value?.toFixed(2) ?? '—'} · {life.days}/30 days</p>}
  </GlassCard>
}
