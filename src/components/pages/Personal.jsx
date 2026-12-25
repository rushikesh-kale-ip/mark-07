import React from 'react'
import { Link } from 'react-router'
import { personalPages } from '../../config/navigation'
import { dashboardPreview, notices, profilePreview } from '../../mocks/api1'
import GlassCard from '../common/GlassCard'
import ThemeToggle from '../layout/ThemeToggle'
import { useTheme } from '../../theme/ThemeProvider'

export function Inbox({ read, setRead, compact, onClose }) {
  const unread = notices.filter(n => !read.includes(n.id))
  return <div className="inbox">
    <div className="row">
      <small role="status">{unread.length} unread · Sample</small>
      <button className="text-link" disabled={!unread.length} onClick={() => setRead(notices.map(n => n.id))}>Mark all read</button>
    </div>
    {notices.slice(0, compact ? 3 : notices.length).map(item => (
      <Link key={item.id} to={item.to} className="notice" onClick={() => {
        if (!read.includes(item.id)) setRead([...read, item.id])
        onClose?.()
      }}>
        <small>{item.type} · {read.includes(item.id) ? 'Read' : 'Unread'}</small>
        {item.title}
      </Link>
    ))}
    {compact ? <Link className="text-link" to="/notifications" onClick={onClose}>View all notifications ↗</Link>
      : <small>Read status clears on refresh.</small>}
  </div>
}

function Preferences({ settings, options, setOptions }) {
  const { theme } = useTheme()
  function toggle(name) {
    setOptions(prev => ({ ...prev, [name]: !prev[name] }))
  }
  return <>
    <GlassCard>
      <h2>Appearance</h2>
      <div className="appearance-row">{theme === 'light' ? 'Light' : 'Dark'} theme <ThemeToggle /></div>
      <label className="appearance-row">Reduce motion<input type="checkbox" checked={options.reduce} onChange={() => toggle('reduce')} /></label>
      <label className="appearance-row">24-hour clock<input type="checkbox" checked={options.clock24} onChange={() => toggle('clock24')} /></label>
      <label className="appearance-row">Show quick links<input type="checkbox" checked={options.links} onChange={() => toggle('links')} /></label>
      <p>Theme is saved on this device. Other preferences reset on refresh.</p>
    </GlassCard>
    {settings && <GlassCard>
      <h2>Application</h2>
      <label className="appearance-row">Show unread indicator<input type="checkbox" checked={options.indicator} onChange={() => toggle('indicator')} /></label>
      <Link className="notice" to="/notifications">Notifications ↗</Link>
      <Link className="notice" to="/phase">Phase of Life ↗</Link>
      <Link className="notice" to="/tasks">Tasks ↗</Link>
      <Link className="notice" to="/journal">Journal ↗</Link>
      <p>Journal notes stay on this device. Preview changes clear on refresh. Salesforce sync is unavailable for these pages.</p>
    </GlassCard>}
  </>
}

const money = value => value.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export default function Personal({ path, inbox, ...props }) {
  const { phase } = dashboardPreview
  const { traits, goals, income, expenses, savingsGoal } = profilePreview
  const savings = income - expenses
  return <div className="workspace-page">
    {path === '/notifications' ? <GlassCard><Inbox {...inbox} /></GlassCard>
      : path === '/preferences' || path === '/settings' ? <Preferences settings={path === '/settings'} {...props} />
      : <>
        <div className="row"><Link to="/profile">Rushikesh Kale</Link><small>Sample profile · Preview only</small></div>
        {path === '/profile' && <div className="reading-grid">
          {Object.entries(personalPages).slice(1).map(([to, title]) => (
            <GlassCard key={to}><h2><Link to={to}>{title} ↗</Link></h2>
              <p>{({ '/phase': phase.name, '/personality': 'Traits and practices', '/goals': 'Milestones and progress',
                '/finance': 'Monthly income and savings', '/preferences': 'Theme, clock and shortcuts' })[to]}</p>
            </GlassCard>
          ))}
        </div>}
        {path === '/personality' && traits.map(([name, practice]) =>
          <GlassCard key={name}><h2>{name}</h2><p>{practice}</p></GlassCard>)}
        {path === '/phase' && <GlassCard>
          <div className="eyebrow">Phase {phase.number}</div>
          <h2>{phase.name}</h2>
          <progress className="phase-track" aria-label="Phase progress" value={phase.day} max={phase.totalDays} />
          <p>Day {phase.day} of {phase.totalDays} · {phase.totalDays - phase.day} days remaining</p>
          <Link to="/goals">My Goals ↗</Link>
        </GlassCard>}
        {path === '/goals' && goals.map(([name, current, target]) =>
          <GlassCard key={name}>
            <div className="row"><h2>{name}</h2><small>{current} / {target}</small></div>
            <progress className="phase-track" aria-label={name} value={current} max={target} />
          </GlassCard>)}
        {path === '/finance' && <GlassCard>
          <h2>Monthly budget</h2>
          {[['Income', income], ['Expenses', expenses], ['Savings', savings]].map(([name, value]) =>
            <div className="daily-detail row" key={name}>{name}<strong>{money(value)}</strong></div>)}
          <p>Saved {money(savings)} of {money(savingsGoal)}</p>
          <progress className="phase-track" aria-label="Savings goal" value={savings} max={savingsGoal} />
        </GlassCard>}
      </>}
  </div>
}
