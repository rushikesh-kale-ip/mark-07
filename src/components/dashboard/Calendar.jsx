import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import GlassCard from '../common/GlassCard'
import { dateKey, shift, monthDates, occurs, localDay } from './dates'
import { categories, summarize } from './summary'

const labels = { achieved: 'Achieved', partial: 'Partial', rest: 'Rest', missed: 'Confirmed miss', missing: 'No data' }
const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })
const fullDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' })

export default function Calendar({ now, plans, setPlans, records }) {
  const [params, setParams] = useSearchParams()
  const date = localDay(params.get('date'), now)
  const setDate = value => setParams(dateKey(value) === dateKey(now) ? {} : { date: dateKey(value) }, { replace: true })
  const [view, setView] = useState('Month')
  const key = dateKey(date)
  const today = dateKey(now)
  const monday = shift(date, -(date.getDay() + 6) % 7)
  const days = view === 'Month' ? monthDates(date) : Array.from({ length: 7 }, (_, i) => shift(monday, i))
  const record = records[key]
  const schedule = plans.filter(p => occurs(p, date)).sort((a, b) => a.time.localeCompare(b.time))

  function move(direction) {
    setDate(view === 'Month' ? new Date(date.getFullYear(), date.getMonth() + direction, 1)
      : shift(date, direction * (view === 'Week' ? 7 : 1)))
  }

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const name = fields.get('name').trim()
    if (!name) return
    const plan = { name, date: key, weekday: date.getDay(), weekly: fields.has('weekly'),
      time: fields.get('time'), type: fields.get('type') }
    setPlans(current => [...current, plan])
    form.reset()
  }

  return <div className="insights calendar">
    <GlassCard>
      <div className="row calendar-controls">
        <button aria-label="Previous period" onClick={() => move(-1)}>‹</button>
        <h2>{monthLabel.format(date)}</h2>
        <button aria-label="Next period" onClick={() => move(1)}>›</button>
        <button onClick={() => setDate(now)}>Today</button>
        <select aria-label="Calendar view" value={view} onChange={e => setView(e.target.value)}>
          {['Month', 'Week', 'Day'].map(v => <option key={v}>{v}</option>)}
        </select>
      </div>
      {view !== 'Day' && <>
        <div className="dates">
          {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <small key={d}>{d}</small>)}
          {days.map((day, i) => {
            if (!day) return <span key={i} />
            const id = dateKey(day)
            const status = records[id]?.status || 'missing'
            const planned = plans.some(p => occurs(p, day))
            return <button key={id} aria-pressed={id === key} aria-current={id === today ? 'date' : undefined}
              aria-label={dateLabel.format(day) + ', ' + labels[status] + (planned ? ', planned' : '')}
              onClick={() => setDate(day)}>
              {day.getDate()}{planned && '•'}<i className={status} />
            </button>
          })}
        </div>
        <div className="legend">{Object.entries(labels).map(([status, label]) =>
          <small key={status}><i className={status} /> {label}</small>)}</div>
      </>}
      <small>Sample history · Plans clear on refresh</small>
    </GlassCard>
    <GlassCard>
      <h2 aria-live="polite">{fullDate.format(date)}</h2>
      {key <= today && <p>{labels[record?.status || 'missing']}
        {Number.isFinite(record?.score) && ' · ' + record.score + '% overall'}</p>}
      {record?.metrics && categories.map(c => <div key={c.id} className="row daily-detail">
        {c.label}<strong>{summarize(c.id, record.metrics[c.id]).value}</strong>
      </div>)}
      <div className="row"><h3 className="eyebrow">Schedule</h3>
        <Link to={'/tasks?date=' + key}>Tasks for this day</Link>
      </div>
      {!schedule.length && <small>No activities recorded</small>}
      {view !== 'Day' && schedule.map(plan => <div className="row daily-detail" key={plans.indexOf(plan)}>
        <span>{plan.time} · {plan.type} · {plan.name}{plan.completed?.includes(key) && ' (completed)'}{plan.weekly && ' · Weekly'}</span>
        <button aria-label={(plan.weekly ? "Remove series " : "Remove ") + plan.name} onClick={() => setPlans(items => items.filter(p => p !== plan))}>{plan.weekly ? 'Remove series' : 'Remove'}</button>
      </div>)}
      {key >= today && <form key={key} onSubmit={add}>
        <input name="name" aria-label="Activity" placeholder="Plan an activity" required pattern=".*\S.*" maxLength={100} />
        <input name="time" aria-label="Start time" type="time" required defaultValue="09:00" />
        <select name="type" aria-label="Plan type">{['Task','Activity','Work','Reminder','Rest'].map(t => <option key={t}>{t}</option>)}</select>
        <label><input name="weekly" type="checkbox" /> Repeat weekly</label>
        <button type="submit">Add plan</button>
        <small>Reminders appear here only.</small>
      </form>}
      {view === 'Day' && <div className="timeline">
        {Array.from({ length: 24 }, (_, hour) => {
          const current = today === key && now.getHours() === hour
          return <div key={hour} className="hour" aria-current={current ? 'time' : undefined}>
            <time>{String(hour).padStart(2, '0')}:00</time>
            <div>
              {current && <strong>Now · {now.toTimeString().slice(0, 5)}</strong>}
              {schedule.filter(plan => Number(plan.time.slice(0, 2)) === hour).map(plan =>
                <div key={plans.indexOf(plan)} className="row">
                  <span>{plan.time} · {plan.name}{plan.completed?.includes(key) && ' (completed)'}</span>
                  <button aria-label={'Remove ' + plan.name} onClick={() => setPlans(items => items.filter(p => p !== plan))}>
                    {plan.weekly ? 'Remove series' : 'Remove'}
                  </button>
                </div>)}
            </div>
          </div>
        })}
      </div>}
    </GlassCard>
  </div>
}
