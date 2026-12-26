import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getDashboard, login } from '../../services/authService'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import Modal from '../common/Modal'
import { DailyNavigation } from '../layout/Navigation'
import Dashboard from './Dashboard'
import { greeting } from './summary'

const errors = {
  SESSION_EXPIRED: 'Your Salesforce session expired.',
  CHECK_READ_ACCESS: 'Check Apex class, object and field access in MARK 07 Integration Access.',
  PROFILE_MISSING: 'Link an active MARK 07 profile to this Salesforce user.',
  AMBIGUOUS_PROFILE: 'More than one active profile matches this user.',
  DUPLICATE_DATA: 'Duplicate daily or progression records need review.',
  CONFIG_LIMIT: 'The dashboard configuration limit was reached.'
}

function localDate(now, timeZone) {
  return now.toLocaleDateString('sv-SE', { timeZone })
}

export function useDashboard(now, live) {
  const [started, setStarted] = useState(live)
  const [state, setState] = useState({})
  const [revision, setRevision] = useState(0)
  const reload = () => setRevision(n => n + 1)
  useEffect(() => { if (live) setStarted(true) }, [live])
  useEffect(() => {
    if (!started) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), 25000)
    setState({})
    getDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ data })
    }).catch(error => {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setState({ error: error.message || 'NETWORK' })
    }).finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [started, revision])
  // Compare successive client dates so an inaccurate device clock cannot cause a fetch loop.
  const zone = state.data?.timeZone
  const day = zone && localDate(now, zone)
  const previous = useRef(null)
  useEffect(() => {
    if (!live || !day) return
    if (previous.current && previous.current !== day) reload()
    previous.current = day
  }, [day, live])
  return { ...state, reload }
}

const metrics = [
  ['happiness', 'Happiness', '%', 'Your recorded happiness score.'],
  ['anxiety', 'Anxiety', '/5', 'Your own rating from 1 to 5. Higher means more anxiety.'],
  ['economic', 'Economic', '%', 'Your economic score for the day.'],
  ['execution', 'Execution', '%', 'Your daily execution score.'],
  ['consistency', 'Consistency', '%', 'The consistency score saved with this daily record.'],
  ['dailyXP', 'Daily XP', '', 'Experience points earned today.']
]
const areas = {
  HEALTH: ['Physical health', 'health', 'green'], MENTAL: ['Mental health', 'moon', 'purple'],
  CAREER: ['Career & skills', 'career', 'accent'], CREATIVITY: ['Creativity', 'creativity', 'pink'],
  PERSONALITY: ['Personality', 'happiness', 'accent'], SPIRITUALITY: ['Spirituality', 'skills', 'green']
}
function value(n, suffix = '%') {
  return n == null ? '—' : n.toLocaleString('en-GB', { maximumFractionDigits: 2 }) + suffix
}

function Affirmation({ lines, reduce, more }) {
  const [paused, pause] = useState(() => reduce || matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [index, select] = useState(() => Math.floor(Math.random() * lines.length))
  const text = lines[index]?.text
  useEffect(() => {
    if (paused || !text || lines.length < 2) return
    const timer = setTimeout(() => select((index + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length),
      Math.max(6000, text.length * 95))
    return () => clearTimeout(timer)
  }, [index, lines, paused, text])
  return <GlassCard className="affirmation">
    <div className="eyebrow">Affirmation of the day</div>
    <blockquote key={index}>{text || 'No active affirmations yet.'}</blockquote>
    {more && <small>Showing a selection</small>}
    {lines.length > 1 && <button className="next round-control" aria-label={paused ? 'Resume affirmations' : 'Pause affirmations'} onClick={() => pause(!paused)}>
      <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={paused ? 'M5 3L17 10L5 17Z' : 'M5 3H8V17H5ZM12 3H15V17H12Z'} /></svg>
    </button>}
  </GlassCard>
}

function Scores({ data }) {
  const [detail, open] = useState(null)
  const scores = data.lifeScores
  return <GlassCard>
    <div className="m-row"><h2>Life scores</h2><strong>Overall {value(scores.life)}</strong></div>
    <div className="m-metrics">{metrics.map(([key, label, unit, note]) =>
      <button key={key} onClick={() => open({ label, note, score: value(scores[key], unit) })}>
        <small>{label}</small><b>{value(scores[key], unit)}</b>
      </button>)}</div>
    {!data.hasDailyRecord && <small>No daily record yet. A dash means no entry.</small>}
    {detail && <Modal title={detail.label} onClose={() => open(null)}>
      <p>{data.date} · {detail.score === '—' ? 'No entry' : detail.score}</p><p>{detail.note}</p>
    </Modal>}
  </GlassCard>
}

function Daily({ data, today }) {
  const r = data.reflection
  const tags = new Map(data.reflectionTags.map(t => [t.key, t.label]))
  const schedule = data.tasks.filter(t => t.dueDate === data.date)
  return <>
    <div className="daily-grid">
      <GlassCard className="daily-card">
        <div className="row"><h2>Active tasks</h2><small>{data.tasks.length}{data.moreTasks && '+'} open</small></div>
        <div className="task-list">
          {!data.tasks.length && <p>No open tasks.</p>}
          {data.tasks.map(t => <div className="task-line" key={t.key}>
            <strong>{t.priority}</strong><div className="task">{t.name}<small>{t.status}</small>
              {t.dueDate && <time>{t.dueDate}</time>}</div>
            {t.obstacle && <p>Blocker · {t.obstacle}</p>}
          </div>)}
        </div>
        {data.moreTasks && <small>Showing the first {data.tasks.length} tasks.</small>}
      </GlassCard>
      <GlassCard className="daily-card">
        <div className="row"><h2>Today’s schedule</h2><Link to="/calendar">Calendar preview</Link></div>
        {!schedule.length && <p>No tasks due today{data.moreTasks ? ' in this selection' : ''}.</p>}
        {schedule.map(t => <div className="row daily-detail" key={t.key}><span>{t.name}</span><small>{t.priority}</small></div>)}
        {data.moreTasks && <small>Based on the first {data.tasks.length} active tasks.</small>}
      </GlassCard>
    </div>
    <GlassCard className="daily-card">
      <div className="row"><h2>System insights</h2><small>Last 5 days</small></div>
      {!data.insights.length && <p>No new insights.</p>}
      {data.insights.map(i => <p key={i.key}><strong>{i.subject} · {i.kind}</strong> {i.message}</p>)}
    </GlassCard>
    <div className="daily-grid">
      <GlassCard className="daily-card check-in">
        <div className="row"><h2>Daily check-in</h2>{!today && <Link to="/today">Today’s record ↗</Link>}</div>
        <div><h3>{r.feeling || 'How are you feeling?'}</h3>
          <p>{r.tags?.map(key => tags.get(key) || key).join(' · ') || 'No tags recorded.'}</p></div>
        <small>{data.hasDailyRecord ? 'Saved in Salesforce' : 'No daily record yet'}</small>
      </GlassCard>
      <GlassCard className="journal">
        <label htmlFor="live-note">What’s on your mind{data.profile.displayName && ', ' + data.profile.displayName}?</label>
        <div className="box"><textarea id="live-note" readOnly rows="6" value={r.journal || ''} placeholder="No journal entry today." />
          <small>Salesforce · Read-only</small></div>
      </GlassCard>
    </div>
  </>
}

export default function LiveDashboard({ data, error, reload, now, options, today }) {
  const [failed, setFailed] = useState(false)
  if (!data) return <GlassCard className="m-live">
    <h1 id="page-title" tabIndex={-1}>{today ? 'Today' : 'Dashboard'}</h1>
    {error ? <><p role="alert">{errors[error] || 'Couldn’t load Salesforce data. Check your connection and try again.'}</p>
      {error === 'SESSION_EXPIRED'
        ? <button onClick={() => login().catch(() => setFailed(true))}>Sign in again</button>
        : <button onClick={reload}>Retry</button>}
      {failed && <p>Unable to start sign-in. Reload this page.</p>}</>
      : <p role="status">Getting your day from Salesforce…</p>}
  </GlassCard>
  const zone = data.timeZone
  const hour = Number(now.toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }))
  const date = new Date(data.date + 'T12:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const clock = now.toLocaleTimeString('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: !options.clock24 })
  const title = greeting(hour) + (data.profile.displayName ? ', ' + data.profile.displayName : '')
  return <>
    <div className="page-intro">
      <div><h1 id="page-title" tabIndex={-1}>{today ? 'Today’s record' : title}</h1>
        <time dateTime={data.date}>{date}<span className="daily-clock">{clock}</span></time></div>
      {options.links && <DailyNavigation />}
    </div>
    {!today && <Dashboard data={data} reload={reload} affirmation={
      <Affirmation lines={data.affirmations} more={data.moreAffirmations} reduce={options.reduce} />
    } />}
    <Daily data={data} today={today} />
    <div className="m-live">
    <Scores data={data} />
    <GlassCard className="daily-card">
      <div className="row"><h2>Character development</h2><small>{data.profile.currentStreak ?? 0} day streak</small></div>
      {data.progression.nextRank && <p>{data.progression.remaining} XP to {data.progression.nextRank}</p>}
      {data.characterDevelopment.map(row => <div className="row daily-detail" key={row.key}>
        <span>{areas[row.key]?.[0] || row.key} · {value(row.score)}</span>
        <small>Lv {row.level} · {row.xp} XP{row.mastery && ' · ' + row.mastery}</small>
      </div>)}
    </GlassCard>
    <GlassCard><div className="m-row"><h2>Active skills</h2><small>{data.activeSkills.length} skills</small></div>
      {!data.activeSkills.length && <p>No active skills yet.</p>}
      <div className="m-skills">{data.activeSkills.map(s => <div key={s.key} className="m-item">
        <div className="m-row"><strong>{s.name}</strong><span>{s.xp} XP</span></div>
        <small>Lv {s.level} · {s.mastery || 'No mastery yet'} · {s.practiceMinutes} min total</small>
        {s.targetMinutes != null && <small>Target · {s.targetMinutes} min</small>}
      </div>)}</div>
    </GlassCard>
    </div>
  </>
}
