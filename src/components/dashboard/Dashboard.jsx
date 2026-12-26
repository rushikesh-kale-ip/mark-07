import React, { useState } from 'react'
import Modal from '../common/Modal'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { Link } from 'react-router'

const categories = [
  { id:'health', label:'Health', color:'green' }, { id:'career', label:'Career', color:'accent' },
  { id:'happiness', label:'Happiness', color:'pink' }, { id:'mental', label:'Mental', color:'purple', icon:'moon' },
  { id:'economic', label:'Economic', color:'gold', icon:'career' }, { id:'control', label:'Self-Control', color:'accent', icon:'skills' }
]

function SummaryCard({ category, metric, onOpen }) {
  const { id, label, color } = category
  const value = metric?.score == null ? '—' : metric.score + '%'
  const title = metric?.mastery || (metric?.score == null ? 'No entry' : 'Today')
  const caption = metric?.xp == null ? '' : metric.xp + ' XP'
  return (
    <GlassCard as="button" type="button" className={'metric metric-' + id}
      style={{ '--metric-color': 'var(--' + color + ')' }} aria-haspopup="dialog" onClick={onOpen}>
      <span className="metric-name"><span className="symbol"><Icon name={category.icon || id} size={18} /></span>{label}</span>
      <strong className="metric-value">{value}</strong>
      <small>{title}</small>
      <span className="metric-caption">{caption}</span>
      <span className="metric-update">Details</span>
    </GlassCard>
  )
}

export default function Dashboard({ data, affirmation, reload }) {
  const [selected, setSelected] = useState(null)
  const { phase, progression, lifeScores } = data
  const areas = Object.fromEntries(data.characterDevelopment.map(row => [row.key, row]))
  const metrics = {
    health: areas.HEALTH, career: areas.CAREER, mental: areas.MENTAL,
    happiness: { score: lifeScores.happiness }, economic:{score:lifeScores.economic}, control:{score:lifeScores.selfControl}
  }
  const metric = selected && metrics[selected.id]
  const elapsed = start => 1 + (Date.parse(data.date) - Date.parse(start)) / 86400000
  const day = phase?.startDate && elapsed(phase.startDate)
  const duration = phase?.endDate && day - elapsed(phase.endDate) + 1

  return (
    <>
      <section className="daily-phase" aria-label="Phase of Life">
        <div className="row">
          <span>{phase?.name || 'No active phase'}</span>
          <small>{progression.rank} · Lv {progression.level} · {progression.xp}{progression.nextXP > 0 ? ' / ' + progression.nextXP : ''} XP</small>
          {day > 0 && <span>Day {day}{duration > 0 && ' of ' + duration}</span>}
        </div>
        {progression.nextXP > 0 && <progress className="phase-track" aria-label="Total XP toward next rank" value={Math.min(progression.xp,progression.nextXP)} max={progression.nextXP} />}
      </section>
      {affirmation}
      <section className="performance" aria-labelledby="performance-title">
        <div className="row">
          <h2 id="performance-title">Today’s performance</h2>
          <button className="live-refresh" onClick={reload} aria-label="Refresh Salesforce dashboard">
            <small>Salesforce</small><Icon name="refresh" size={15} />
          </button>
        </div>
        <div className="metrics m07-dashboard-metrics">
          {categories.map(category => (
            <SummaryCard key={category.id} category={category} metric={metrics[category.id]}
              onOpen={() => setSelected(category)} />
          ))}
        </div>
      </section>
      <GlassCard className="m07-dashboard-stats"><div className="m07-score-grid">
        {[['Today Score',lifeScores.life,'%'],['Consistency',lifeScores.consistency,'%'],['Daily XP',lifeScores.dailyXP,'']].map(([name,value,suffix])=>
          <div key={name}><small>{name}</small><strong>{value==null?'—':value+suffix}</strong></div>)}
      </div></GlassCard>
      <div className="m07-quick-actions">
        <Link className="daily-action" to="/today">Today’s Record</Link>
        <Link className="daily-action" to="/tasks?add=1">+ Task</Link>
        <Link className="daily-action" to="/library?type=Learning&add=1">+ Learning</Link>
      </div>
      {selected && <Modal title={selected.label} onClose={() => setSelected(null)}>
        <p>{data.date} · {metric?.score == null ? 'No score recorded' : metric.score + '%'}</p>
        {metric?.level != null && <p>Level {metric.level} · {metric.xp} XP · {metric.mastery || 'No mastery yet'}</p>}
        <Link to="/progress">View progress ↗</Link>
      </Modal>}
    </>
  )
}
