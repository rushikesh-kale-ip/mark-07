import React, { useCallback, useState } from 'react'
import { Link } from 'react-router'
import GlassCard from '../common/GlassCard'
import { api, keyOf, nameOf, parseJson } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Choice, Remote, ScoreList, Status, number } from './Common'

const actionGroups = [
  ['Health & daily routine', [
    ['sleep', 'Sleep'], ['routine-bath', 'Bath'], ['routine-skincare', 'Skin care'], ['routine-haircare', 'Hair care'],
    ['routine-nutrition', 'Nutrition'], ['routine-hydration', 'Hydration'], ['walking', 'Walking'],
    ['routine-gym', 'Gym'], ['routine-cardio', 'Cardio'], ['routine-yoga', 'Yoga'],
    ['routine-pranayama', 'Pranayama'], ['routine-surya-namaskar', 'Surya namaskar']]],
  ['Career & creativity', [['office', 'Office work'], ['project', 'Personal project'], ['learning', 'Learning'], ['routine-enjoyable-activity', 'Enjoyable / creative activity']]],
  ['Spirituality & mental routine', [['routine-meditation', 'Meditation'], ['routine-spiritual-learning', 'Spiritual knowledge'], ['routine-affirmations', 'Affirmations'], ['routine-gratitude', 'Gratitude']]],
  ['Economic', [['routine-review-spending', 'Review spending']]]
]
const ratings = [
  ['happiness', 'Happiness', 'positive'], ['energy', 'Energy / activity', 'positive'],
  ['regulation', 'Emotional regulation', 'positive'], ['work', 'Work satisfaction', 'positive'],
  ['anxiety', 'Anxiety / stress', 'negative'], ['overthinking', 'Overthinking / default mode', 'negative'],
  ['switching', 'Context switching ability', 'positive'], ['comparison', 'Comparison / envy', 'negative'],
  ['mpds', 'MPDS · bad habit intensity', 'negative'], ['low-mood', 'Low mood', 'negative'],
  ['money-stress', 'Money tension', 'negative']
]
const modes = ['Normal', 'Weekend', 'Holiday', 'Recovery', 'Travel', 'Emergency', 'Custom']
function initialInput(value) {
  return { mode: 'Normal', ...value, actions: { ...value?.actions }, ratings: { ...value?.ratings }, practice: { ...value?.practice },
    scheduled: [...(value?.scheduled || [])], exempt: [...(value?.exempt || [])], tags: [...(value?.tags || [])] }
}
function mapChange(map, key, val) {
  const next = { ...map }
  if (val === '') delete next[key]
  else next[key] = Number(val)
  return next
}
function toggle(list, key, checked) { return checked ? [...new Set([...list, key])] : list.filter(k => k !== key) }
const scalarFields = ['sleepHours', 'steps', 'workMinutes', 'thoughtMinutes', 'effort', 'expected', 'response', 'feeling', 'thoughts', 'enjoyment', 'journal']
export function dailyPayload(input, journalOnly = false) {
  const names = journalOnly ? ['feeling', 'thoughts', 'thoughtMinutes', 'journal', 'tags'] :
    ['mode', ...scalarFields, 'actions', 'ratings', 'practice', 'scheduled', 'exempt', 'tags']
  return Object.fromEntries(names.filter(key => Object.hasOwn(input, key)).map(key => [key, input[key]]))
}

function RecordForm({ date, bundle, reload, onChange, journalOnly }) {
  const [input, setInput] = useState(() => initialInput(bundle.daily.inputs))
  const [result, setResult] = useState(bundle.daily.scores)
  const mutation = useMutation(onChange)
  const set = (key, value) => setInput(i => ({ ...i, [key]: value }))
  const settings = bundle.config
  const activeSkills = bundle.skills.filter(s => s.Active__c && s.Skill_Status__c === 'Active')
  const activeKeys = new Set(activeSkills.map(keyOf))
  // Keep saved practice from skills that were later archived; the server stores historical context.
  const retiredSkills = bundle.skills.filter(s => !activeKeys.has(keyOf(s)) && (Object.hasOwn(input.practice, keyOf(s)) || input.scheduled.includes(keyOf(s))))
  const tags = settings.filter(c => c.Type__c === 'Reflection Tag' && (c.Active__c || input.tags.includes(keyOf(c))))
  const routines = settings.filter(c => c.Type__c === 'Daily Task')
  const routine = key => routines.find(c => keyOf(c) === key || keyOf(c).endsWith('-' + key))
  const enabled = key => routine(key)?.Active__c !== false
  function changeAction(key, value) {
    setInput(i => ({ ...i, actions: mapChange(i.actions, key, value === 'rest' ? '' : value),
      exempt: toggle(i.exempt, key, value === 'rest') }))
  }
  function field(key, label, max, step = 1) {
    return <label key={key}>{label}<input type="number" min="0" max={max} step={step} value={input[key] ?? ''}
      onChange={e => set(key, e.target.value === '' ? null : Number(e.target.value))} /></label>
  }
  const text = (key, label, maxLength, multiline = false) => <label key={key}>{label}
    {multiline ? <textarea rows={4} maxLength={maxLength} value={input[key] ?? ''} onChange={e => set(key, e.target.value)} /> :
      <input maxLength={maxLength} value={input[key] ?? ''} onChange={e => set(key, e.target.value)} />}</label>
  async function save(event) {
    event.preventDefault()
    await mutation.run(async () => {
      const response = await api.saveDaily(date, dailyPayload(input, journalOnly))
      setResult(response.daily)
    }, 'Daily record saved. Your XP and scores were recalculated in Salesforce.')
  }
  return <form className="m07-page" onSubmit={save}>
    <fieldset disabled={mutation.busy} className="m07-fieldset">
      {!journalOnly && <>
        <GlassCard className="daily-form">
          <div className="row"><h2>Daily record</h2><small>{bundle.daily.exists || result ? 'Existing record' : 'New record'}</small></div>
          <Choice label="Day type" value={input.mode} onChange={v => set('mode', v)} values={modes} blank={null} />
          <div className="m07-fields">{field('sleepHours', 'Sleep hours', 24, .25)}{field('steps', 'Steps', 100000)}{field('workMinutes', 'Work minutes', 1440)}{field('thoughtMinutes', 'Time stuck in thoughts (min)', 1440)}</div>
        </GlassCard>
        <GlassCard>
          <div className="row"><h2>Temporary tasks</h2><Link to="/tasks">Manage tasks ↗</Link></div>
          {bundle.tasks.filter(t => !t.Due_Date__c || t.Due_Date__c <= date).map(t => <div className="daily-detail row" key={keyOf(t)}><span>{nameOf(t)}</span><small>{t.Priority__c} · {t.Status__c}</small></div>)}
          {(bundle.daily.completedTasks || []).filter(t => t.completed).map(t => <div className="daily-detail row" key={t.key}><span>✓ {t.name}</span><small>Completed</small></div>)}
          {!bundle.tasks.length && !bundle.daily.completedTasks?.length && <p>No tasks yet.</p>}
        </GlassCard>
        {actionGroups.map(([title, actions]) => <GlassCard className="daily-form" key={title}>
          <h2>{title}</h2>
          <div className="m07-fields">{actions.filter(([key]) => enabled(key)).map(([key, label]) =>
            <Choice key={key} label={routine(key) ? nameOf(routine(key)) : label}
              value={input.exempt.includes(key) ? 'rest' : input.actions[key]} onChange={v => changeAction(key, v)}
              values={[[100, 'Completed'], [50, 'Partial'], [0, 'Not completed'], ['rest', 'Rest / not applicable']]} />)}</div>
          {title.startsWith('Health') && <Link to="/configuration">Configure permanent tasks ↗</Link>}
          {title.startsWith('Career') && text('enjoyment', 'What did you enjoy or create?', 2000, true)}
        </GlassCard>)}
        <GlassCard className="daily-form"><div className="row"><h2>Skill practice</h2><Link to="/skills">Manage skills ↗</Link></div>
          {!activeSkills.length && <p>No active skills. Activate a skill to start tracking it.</p>}
          {activeSkills.map(s => {
            const key = keyOf(s), target = parseJson(s.Settings_JSON__c, {}).targetMinutes
            return <div className="m07-skill-row" key={key}><label>{nameOf(s)} {target != null && <small>· {target} min target</small>}
              <input type="number" min="0" max="1440" step="1" placeholder="Minutes" value={input.practice[key] ?? ''} onChange={e => {
                const value = e.target.value
                setInput(i => ({ ...i, practice: mapChange(i.practice, key, value), scheduled: toggle(i.scheduled, key, value !== '' || i.scheduled.includes(key)) }))
              }} /></label>
              <label className="m07-check"><input type="checkbox" checked={input.scheduled.includes(key)} onChange={e => set('scheduled', toggle(input.scheduled, key, e.target.checked))} /> Planned</label>
              <label className="m07-check"><input type="checkbox" checked={input.exempt.includes(key)} onChange={e => set('exempt', toggle(input.exempt, key, e.target.checked))} /> Rest</label>
            </div>
          })}
          {retiredSkills.map(s => <small key={keyOf(s)}>{nameOf(s)} · Saved historical practice: {input.practice[keyOf(s)] ?? '—'} min</small>)}
          <small>Enter zero only for a confirmed miss. Blank is unrecorded.</small>
        </GlassCard>
        <GlassCard className="daily-form"><h2>Emotions, habits & work</h2>
          <div className="m07-fields">{ratings.map(([key, label, type]) => <Choice key={key} label={label} value={input.ratings[key]} onChange={v => set('ratings', mapChange(input.ratings, key, v))}
            values={Array.from({ length: 5 }, (_, n) => [n + 1, n === 0 ? '1 · ' + (type === 'negative' ? 'Low' : 'Very low') : n === 4 ? '5 · ' + (type === 'negative' ? 'High' : 'Very high') : String(n + 1)])} />)}</div>
        </GlassCard>
        <GlassCard className="daily-form"><h2>Life in control</h2>
          <Choice label="Did you give your full effort?" value={input.effort} onChange={v => set('effort', v || null)} values={['Yes','Partly','No','Not applicable']} />
          <Choice label="Did the expected result happen?" value={input.expected} onChange={v => set('expected', v || null)} values={['Yes','No','Uncertain','Not applicable']} />
          <Choice label="How did you respond?" value={input.response} onChange={v => set('response', v || null)} values={['Accepted it','Affected but recovered','Still affected','Not applicable']} />
        </GlassCard>
      </>}
      <GlassCard className="daily-form"><h2>Daily reflection</h2>
        {text('feeling', 'How are you feeling?', 2000)}
        {journalOnly && field('thoughtMinutes', 'Time stuck in thoughts (min)', 1440)}
        {text('thoughts', 'What were you thinking about?', 4000, true)}
        <div className="m07-tags">{tags.map(t => <label className="m07-check" key={keyOf(t)}>
          <input type="checkbox" checked={input.tags.includes(keyOf(t))} onChange={e => set('tags', toggle(input.tags, keyOf(t), e.target.checked))} />{nameOf(t)}</label>)}</div>
        {text('journal', 'What’s on your mind, Rushi?', 16384, true)}
      </GlassCard>
      <GlassCard className="m07-save"><Status {...mutation} />
        <button className="daily-action" type="submit">{mutation.busy ? 'Saving…' : journalOnly ? 'Save reflection' : 'Save record'}</button>
        <small>Saved to the same Salesforce daily record. Unanswered fields are not assumed complete.</small>
      </GlassCard>
    </fieldset>
    {result && <GlassCard><div className="row"><h2>Saved scores</h2><strong>{number(result.xp)} XP</strong></div><ScoreList scores={result.scores} />
      {result.pending?.length > 0 && <details><summary>{result.pending.length} pending inputs</summary><p>{result.pending.join(' · ')}</p></details>}
    </GlassCard>}
  </form>
}

export default function Record({ date, onChange, journalOnly = false }) {
  const load = useCallback(async signal => {
    const [daily, config, skills, tasks] = await Promise.all([api.daily(date, signal), api.config(signal), api.skills(signal), api.tasks(signal)])
    return { daily, config, skills, tasks }
  }, [date])
  const resource = useRemote(load, date)
  return <Remote resource={resource}>{bundle => <RecordForm key={date + ':' + journalOnly} date={date} bundle={bundle} onChange={onChange} reload={resource.reload} journalOnly={journalOnly} />}</Remote>
}
