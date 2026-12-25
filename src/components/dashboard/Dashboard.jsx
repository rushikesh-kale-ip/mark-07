import React, { useState } from 'react'
import TrackingForm from './TrackingForm'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { categories, summarize } from './summary'

function SummaryCard({ category, metric, onOpen }) {
  const { id, label, color } = category
  const { value, title, caption } = summarize(id, metric)
  return (
    <GlassCard as="button" type="button" className={'metric metric-' + id}
      style={{ '--metric-color': 'var(--' + color + ')' }} aria-haspopup="dialog" onClick={onOpen}>
      <span className="metric-name"><span className="symbol"><Icon name={id} size={18} /></span>{label}</span>
      <strong className="metric-value">{value}</strong>
      <small>{title}</small>
      <span className="metric-caption">{caption}</span>
      <span className="metric-update">Update</span>
    </GlassCard>
  )
}

export default function Dashboard({ data, line, onRefresh, day, onSave }) {
  const [selected, setSelected] = useState(null)
  const phase = data.phase
  const metric = selected && data.metrics?.[selected.id]
  const [saved, setSaved] = useState('')

  return (
    <>
      <section className="daily-phase" aria-label="Phase of Life">
        <div className="row">
          <span>{phase ? 'Phase ' + phase.number + ' · ' + phase.name : 'No phase data yet'}</span>
          <small>Sample data</small>
          {phase && <span>Day {phase.day} of {phase.totalDays}</span>}
        </div>
        {phase && <progress className="phase-track" aria-label="Phase progress" value={phase.day} max={phase.totalDays} />}
      </section>
      <GlassCard className="affirmation">
        <div className="eyebrow">Affirmation of the day</div>
        <blockquote key={line} aria-live="polite">{line}</blockquote>
        <button type="button" className="next round-control" aria-label="Another affirmation"
          title="Another affirmation" onClick={onRefresh}><Icon name="refresh" size={18} /></button>
      </GlassCard>
      <section className="performance" aria-labelledby="performance-title">
        <div className="row">
          <h2 id="performance-title">Today’s performance</h2>
          <small>Sample data</small>
        </div>
        <div className="metrics">
          {categories.map(category => (
            <SummaryCard key={category.id} category={category} metric={data.metrics?.[category.id]}
              onOpen={() => setSelected(category)} />
          ))}
        </div>
      </section>
      {saved && <small role="status">{saved} saved for this session</small>}
      {selected && <TrackingForm category={selected} day={day} metric={metric}
        onClose={() => setSelected(null)} onSave={(id, fields) => {
          onSave(id, fields)
          setSaved(selected.label)
          setSelected(null)
        }} />}
    </>
  )
}
