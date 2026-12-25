import React, { useState } from 'react'
import Modal from '../common/Modal'
import { duration, evaluate, scales, sections } from './tracking'

const foods = ['Fruits', 'Green vegetables', 'Dry fruits', 'Seeds', 'Amla / occasional food',
  'Protein', 'Carbohydrates', 'Fibre', 'Healthy fats', 'Vitamins']
const notes = {
  career: ['What did you learn today?', 'Skills earned'],
  creativity: ['New ideas'],
  skills: ['What did I practise?', 'What did I improve?', 'New skill earned']
}
const moods = ['😞', '😟', '😐', '🙂', '😄']

function Rating({ label, value, onChange, subjective, optional, mood }) {
  const guide = scales[label] || (subjective ? scales.state : scales.execution)
  const options = optional ? [1, 2, 3, 4, 5, 'N/A'] : [1, 2, 3, 4, 5]
  if (label === 'Diet quality') options.push('Other')
  return <div className="rating">
    <details>
      <summary>{label} <span aria-label="Rating guide">ⓘ</span></summary>
      <ol>{guide.map((text, i) => <li key={i}>{text}</li>)}</ol>
    </details>
    <div role="group" aria-label={label} className={mood ? 'mood-scale' : ''}>
      {options.map(n => <button key={n} type="button" aria-pressed={value === n}
        aria-label={label + ' ' + n} title={guide[n - 1] || n}
        onClick={() => onChange(value === n ? null : n)}>{mood ? moods[n - 1] : n}</button>)}
    </div>
  </div>
}

export default function TrackingForm({ category, metric, day, onSave, onClose }) {
  const { id, label } = category
  const [fields, setFields] = useState(metric?.fields || {})
  const result = evaluate(id, fields)
  const minutes = duration(fields['Sleep at'], fields['Wake up at'])
  const update = (name, value) => setFields(old => ({ ...old, [name]: value }))
  const title = id === 'skills' ? 'Skills' : label
  const happy = id === 'happiness'
  const answered = Object.values(fields).some(v => typeof v === 'string' ? v.trim() : !!v)
  const check = (name, text = name) => <label key={name} className="tick-field">
    <input type="checkbox" checked={!!fields[name]} onChange={e => update(name, e.target.checked)} />{text}
  </label>
  const input = (name, type = 'text', max, step = 1) => <label key={name}>{name}
    <input type={type} value={fields[name] ?? ''} min={type === 'number' ? 0 : undefined}
      max={max} step={type === 'number' ? step : undefined} maxLength={250} onChange={e => update(name, e.target.value)} />
  </label>
  const rating = (name, props) => <Rating label={name} value={fields[name]} onChange={v => update(name, v)} {...props} />

  return <Modal title={label} onClose={onClose} className="tracking-modal">
    <form className="tracking-form" onSubmit={event => {
      event.preventDefault()
      if (answered) onSave(id, fields)
    }}>
      <small>{day} · Preview changes clear on refresh</small>
      {happy && rating('How are you feeling today?', { mood: true, subjective: true })}
      {sections[id].map((group, index) => <details className="rating-section" key={group.label} open={index === 0}>
        <summary>{group.label} {group.weight && <small>{group.weight}%</small>}</summary>
        {group.label === 'Sleep' && <>
          <div className="field-grid">{input('Sleep at', 'time')}{input('Wake up at', 'time')}</div>
          <small aria-live="polite">Sleep duration · {minutes == null ? 'Enter both times' : Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min'}</small>
          {input('Sleep interruptions', 'number')}
        </>}
        {group.exercise && <>
          {check('rest', 'Planned rest day')}{check('recovery', 'Recovery mode')}
          <small>Rate intensity separately. Completing the plan gives full credit, even for a light session. Rest excludes this group.</small>
        </>}
        {group.scheduled && <small>Only scheduled topics count toward your score.</small>}
        {group.ratings.map(name => <div key={name}>
          {group.scheduled && check('plan:' + name, 'Scheduled · ' + name)}
          {rating(name, { subjective: happy || !group.weight || name === 'Morning freshness',
            optional: group.exercise || group.scheduled || id === 'creativity' })}
          {group.exercise && check('done:' + name, name + ' plan completed')}
        </div>)}
        {group.label === 'Diet & nutrition' && <>
          <div className="field-grid">{input('Water consumed (litres)', 'number', undefined, .01)}
            {['Protein', 'Carbohydrates', 'Fibre'].map(n => input(n + ' (g)', 'number', undefined, .1))}</div>
          <h3>Nutrition checklist</h3>
          <div className="field-grid">{foods.map(food => check(food))}</div>
          <div className="field-grid">{['Breakfast', 'Lunch', 'Dinner'].map(n => input(n))}</div>
        </>}
        {group.exercise && <>
          <div className="field-grid">{['Exercise minutes', 'Meditation minutes'].map(n => input(n, 'number', 1440))}</div>
          <details><summary>+ Add exercise details</summary>{input('Exercise details')}</details>
        </>}
        {id === 'career' && index === 0 && <div className="field-grid">
          {['Planned work hours', 'Actual work hours', 'Focused work hours'].map(n => input(n, 'number', 24, .01))}
        </div>}
      </details>)}
      {id === 'creativity' && <div className="field-grid">
        {input('Creative hours', 'number', 24, .01)}
        {['Ideas generated', 'Scripts completed', 'Videos published'].map(n => input(n, 'number'))}
      </div>}
      {notes[id]?.map(name => <label key={name}>{name}
        <textarea rows={2} maxLength={1500} value={fields[name] || ''} onChange={e => update(name, e.target.value)} />
      </label>)}
      <div className="tracking-result">
        <div role="status">
          {happy ? <>
            <strong>Happiness Index · {result.score?.toFixed(2) ?? '—'}</strong>
            <small>Energy {result.energy?.toFixed(2) ?? '—'} · Exhaustion {result.exhaustion?.toFixed(2) ?? '—'} · {result.coverage}/10 ratings</small>
          </> : <>
            <strong>{result.score == null ? 'No score yet' : result.score + '% provisional'}</strong>
            <small>{result.coverage}% group weight rated · Estimated XP {result.xp ?? '—'}</small>
          </>}
        </div>
        <button className="daily-action" disabled={!answered}>Save {title}</button>
      </div>
    </form>
  </Modal>
}
