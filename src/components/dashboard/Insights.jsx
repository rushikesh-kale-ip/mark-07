import React, { useState } from 'react'
import { Link } from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { dashboardPreview, rewards } from '../../mocks/api1'
import { categories } from './summary'
import Performance from './Performance'
import { insightsFor } from './trends'

const tracks = categories.filter(category => rewards.tracks[category.id])

function Track({ category, xp = false, metrics = dashboardPreview.metrics }) {
  const { id, label, color } = category
  const metric = metrics[id] || {}
  const [current, target, next] = rewards.tracks[id]
  return <div className="development" style={{ '--metric-color': 'var(--' + color + ')' }}>
    <span className="symbol"><Icon name={id} size={18} /></span>
    <div>
      <div className="row"><span>{label} <small>{metric.title}</small></span>
        <strong>{xp ? current + ' / ' + target + ' XP' : metric.score == null ? 'No entry' : metric.score + '%'}</strong>
      </div>
      <progress className="phase-track" aria-label={label} value={xp ? current : metric.score ?? 0} max={xp ? target : 100} />
      {xp && <small>{target - current} XP to {next}</small>}
    </div>
  </div>
}

export function Insights({ records, now, metrics }) {
  return <div className="insights">
    <Performance records={records} now={now} />
    <GlassCard>
      <div className="row"><h2>Development</h2><Link to="/rewards">Rewards ↗</Link></div>
      {tracks.map(c => <Track key={c.id} category={c} metrics={metrics} />)}
    </GlassCard>
    <small>Sample data · Daily scores and development</small>
  </div>
}

export function SystemInsights({ records, now }) {
  const trends = insightsFor(records, now, categories)
  return <GlassCard className="daily-card">
    <div className="row"><h2>System insights</h2><Link to="/progress">Progress</Link></div>
    {trends.map(({ label, text }) => <p key={label}><strong>{label}</strong> {text}</p>)}
    {!trends.length && <p>More daily entries are needed to show trends.</p>}
    <small>Last 7 days including sample records. Values in pp are percentage points.</small>
  </GlassCard>
}

export function Rewards() {
  return <div className="insights">
    <GlassCard>
      <div className="row"><h2>Level {rewards.level} · {rewards.name}</h2><small>Sample data</small></div>
      <p>{rewards.xp} / {rewards.next} XP</p>
      <progress className="phase-track" aria-label="Level progress" value={rewards.xp} max={rewards.next} />
      {tracks.map(c => <Track key={c.id} category={c} xp />)}
    </GlassCard>
    <GlassCard>
      <h2>Achievements</h2>
      {['unlocked', 'locked'].map(group => <section key={group} className="badges">
        <h3 className="eyebrow">{group}</h3>
        {rewards[group].map(name => <span key={name}><Icon name="rewards" size={17} />{name}</span>)}
      </section>)}
    </GlassCard>
  </div>
}
