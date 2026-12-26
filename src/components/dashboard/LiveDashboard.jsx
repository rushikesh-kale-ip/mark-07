import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getDashboard, login } from '../../services/authService'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import Modal from '../common/Modal'
import { DailyNavigation } from '../layout/Navigation'
import Dashboard from './Dashboard'
import { api } from '../../services/mark07Api'
import { useMutation } from '../../hooks/useRemote'
import { Status } from '../live/Common'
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
  const reload = useCallback(() => setRevision(n => n + 1), [])
  useEffect(() => { if (live) setStarted(true) }, [live])
  useEffect(() => {
    if (!started) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), 25000)
    setState(s => ({...s, error:undefined, refreshing:true}))
    getDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ data })
    }).catch(error => {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setState(s => ({ ...s, refreshing:false, error: error.message || 'NETWORK' }))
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

function Daily({ data, reload }) {
  const mutation = useMutation(reload)
  const [confirm, setConfirm] = useState(null)
  const tasks = data.tasks || []
  return <>
    <GlassCard className="daily-card">
      <div className="row"><h2>Today’s tasks</h2><Link to="/tasks">Manage tasks ↗</Link></div>
      <Status {...mutation} />
      {data.permanentTasks?.map(t => <div className="row daily-detail" key={t.key}><span>{t.name}</span><Link to="/today">Record ↗</Link></div>)}
      {tasks.map(t => <div className="task-line" key={t.key}>
        <button className="task-check" aria-label={'Complete ' + t.name} disabled={mutation.busy} onClick={() => setConfirm(t)} />
        <strong>{t.priority}</strong><div className="task">{t.name}<small>{t.status}</small>{t.dueDate && <time>{t.dueDate}</time>}</div>
        {t.obstacle && <p>Blocker · {t.obstacle}</p>}
      </div>)}
      {!data.permanentTasks?.length && !tasks.length && <p>No open tasks.</p>}
      {data.moreTasks && <small>See all tasks on the Tasks page.</small>}
    </GlassCard>
    <div className="daily-grid">
      <GlassCard className="daily-card"><div className="row"><h2>Recent achievement</h2><Link to="/rewards">Rewards ↗</Link></div>
        <p>{data.recentAchievement?.name || 'No achievement yet.'}</p></GlassCard>
      <GlassCard className="daily-card"><div className="row"><h2>Recent notification</h2><Link to="/notifications">Notifications ↗</Link></div>
        <p>{data.recentNotification?.title || 'No notification yet.'}</p>{data.recentNotification?.message && <small>{data.recentNotification.message}</small>}</GlassCard>
    </div>
    <GlassCard className="daily-card"><div className="row"><h2>System insights</h2><small>Last 5 days</small></div>
      {!data.insights?.length && <p>No new insights.</p>}
      {data.insights?.map(i => <p key={i.key}><strong>{i.subject} · {i.kind}</strong> {i.message}</p>)}
    </GlassCard>
    <GlassCard className="daily-card"><div className="row"><h2>Daily reflection</h2><Link to="/journal">Edit reflection ↗</Link></div>
      <p>{data.reflection?.feeling || 'How are you feeling?'}</p><p>{data.reflection?.journal || 'No journal entry today.'}</p>
    </GlassCard>
    {confirm && <Modal title="Complete task?" onClose={() => !mutation.busy && setConfirm(null)}>
      <p>{confirm.name}</p><p>Completion is saved today and the active task is removed.</p><Status {...mutation}/>
      <button className="daily-action" disabled={mutation.busy} onClick={async()=>{if(await mutation.run(()=>api.taskComplete(confirm.key),'Task completed.'))setConfirm(null)}}>Complete</button>
    </Modal>}
  </>
}

export default function LiveDashboard({ data, error, reload, now, options, today }) {
  const [failed, setFailed] = useState(false)
  if (!data) return <GlassCard className="m-live">
    <h1 id="page-title" tabIndex={-1}>{today ? 'Today' : 'Dashboard'}</h1>
    {error ? <><p role="alert">{errors[error] || 'Couldn’t load Salesforce data. Check your connection and try again.'}</p>
      {error === 'SESSION_EXPIRED'
        ? <button onClick={() => (sessionStorage.setItem('mark07:returnPath', location.hash.slice(1)), login().catch(() => setFailed(true)))}>Sign in again</button>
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
      <Affirmation lines={data.affirmations || []} more={data.moreAffirmations} reduce={options.reduce} />
    } />}
    {error && <GlassCard><Status error={error}/><button onClick={reload}>Retry</button></GlassCard>}
    <Daily data={data} reload={reload} />
    <div className="m-live">

    <GlassCard className="daily-card">
      <div className="row"><h2>Character development</h2><small>{data.profile.currentStreak ?? 0} day streak</small></div>
      {data.progression.nextRank && <p>{data.progression.remaining} XP to {data.progression.nextRank}</p>}
      {data.characterDevelopment.map(row => <div className="row daily-detail" key={row.key}>
        <span>{areas[row.key]?.[0] || row.key} · {value(row.score)}</span>
        <small>Lv {row.level} · {row.xp} XP{row.mastery && ' · ' + row.mastery}</small>
      </div>)}
    </GlassCard>
    <GlassCard><div className="m-row"><h2>Active skills</h2><Link to="/skills">Manage skills ↗</Link></div>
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
