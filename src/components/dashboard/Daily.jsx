import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import { dateKey, shift, occurs, localDay } from './dates'
import { tasksFor, toggleTask } from './tasks'

export function Tasks({ now, plans, setPlans, compact = false }) {
  const [adding, setAdding] = useState(false)
  const [params, setParams] = useSearchParams()
  const chosen = params.get('date')
  const date = compact ? now : localDay(chosen, now)
  const dayKey = dateKey(date)
  const isCurrent = dayKey === dateKey(now)
  const tasks = tasksFor(plans, date)
  const select = value => setParams(value && value !== dateKey(now) ? { date: value } : {}, { replace: true })
  const done = task => !!task.completed?.includes(dayKey)

  function add(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = fields.get('name').trim()
    if (!name) return
    const task = { type: 'Task', name, time: fields.get('time'), date: dayKey }
    setPlans(items => [...items, task])
    setAdding(false)
  }

  return <GlassCard className="daily-card">
    {!compact && <div className="date-switch">
      <button aria-label="Previous day" onClick={() => select(dateKey(shift(date, -1)))}>‹</button>
      <input aria-label="Task date" type="date" value={dayKey} onChange={e => select(e.target.value)} />
      <button aria-label="Next day" onClick={() => select(dateKey(shift(date, 1)))}>›</button>
      <button onClick={() => select('')}>Today</button>
    </div>}
    <div className="row">
      <h2>{isCurrent ? 'Today’s tasks' : date.toLocaleDateString('en-GB', { dateStyle: 'medium' })}</h2>
      <small role="status">{tasks.filter(done).length} / {tasks.length} complete</small>
      <button className="daily-action" onClick={() => setAdding(true)}>+ Add task</button>
    </div>
    <div className="task-list">
      {!tasks.length && <p>No tasks planned for this day.</p>}
      {tasks.slice(0, compact ? 4 : tasks.length).map(task => (
        <div className="task-line" key={plans.indexOf(task)}>
          <button className="task" aria-pressed={done(task)} onClick={() =>
            setPlans(items => items.map(p => p === task ? toggleTask(p, date) : p))}>
            <span className="task-check" aria-hidden="true">{done(task) && '✓'}</span>
            <span>{task.name}{task.weekly && ' · Weekly'}</span>
            <time>{task.time}</time>
          </button>
          {!compact && !task.weekly && <button className="remove" aria-label={'Remove ' + task.name}
            onClick={() => setPlans(items => items.filter(p => p !== task))}>Remove</button>}
        </div>
      ))}
    </div>
    <div className="row">
      <small>Sample tasks · Changes clear on refresh</small>
      {compact ? <Link to="/tasks">All tasks ↗</Link> : <Link to={'/calendar?date=' + dayKey}>Calendar ↗</Link>}
    </div>
    {adding && <Modal title="Add a task" onClose={() => setAdding(false)}>
      <form className="daily-form" onSubmit={add}>
        <label>Task<input name="name" required pattern=".*\S.*" maxLength={70} autoFocus /></label>
        <label>Time on {dayKey}<input type="time" name="time" required /></label>
        <button className="daily-action">Add task</button>
      </form>
    </Modal>}
  </GlassCard>
}

export function CheckIn({ entry, onSave, compact = false }) {
  const [open, setOpen] = useState(false)
  function save(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    onSave({ mood: fields.get('mood'), skills: fields.get('skills').trim() })
    setOpen(false)
  }

  return <GlassCard className="daily-card check-in">
    <div className="row">
      <h2>Daily check-in</h2>
      {compact && <Link to="/journal">Journal ↗</Link>}
    </div>
    <div role="status">
      <h3>{entry ? 'Feeling ' + entry.mood.toLowerCase() : 'What’s on your mind, Rushi?'}</h3>
      <p>{entry?.skills ? 'Skills practiced · ' + entry.skills : 'Take a moment to notice how you feel.'}</p>
    </div>
    <div className="row">
      <button className="daily-action" onClick={() => setOpen(true)}>{entry ? 'Edit check-in' : 'Check in'}</button>
      <small>Clears on refresh</small>
    </div>
    {open && <Modal title="Check in" onClose={() => setOpen(false)}>
      <form className="daily-form" onSubmit={save}>
        <label>How are you feeling dayKey?
          <select name="mood" defaultValue={entry?.mood || ''} required>
            <option value="" disabled>Choose a mood</option>
            {['Calm', 'Energized', 'Okay', 'Low', 'Tired'].map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label>Skills practiced (optional)
          <input name="skills" defaultValue={entry?.skills} maxLength={120} placeholder="Communication, Apex" />
        </label>
        <small>Mood and skills clear on refresh. Journal notes save separately.</small>
        <button className="daily-action">Record check-in</button>
      </form>
    </Modal>}
  </GlassCard>
}

export function Schedule({ now, plans }) {
  const items = plans.filter(plan => occurs(plan, now)).sort((a, b) => a.time.localeCompare(b.time))
  return <GlassCard className="daily-card">
    <div className="row"><h2>Today’s schedule</h2><Link to="/calendar">View calendar</Link></div>
    {!items.length && <p>No activities scheduled.</p>}
    {items.map((item, i) => <div className="row daily-detail" key={i}><time>{item.time}</time><span>{item.name}</span></div>)}
  </GlassCard>
}
