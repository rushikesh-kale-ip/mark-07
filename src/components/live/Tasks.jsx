import React, { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import { api, v2, keyOf, nameOf } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Actions, Remote, Status, formatDate } from './Common'
import { visibleTasks } from './viewModel'
import {dateKey,localDay,shift} from '../dashboard/dates'

function TaskEditor({ row, skills, date, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const data = Object.fromEntries(fields)
    data.Due_Date__c ||= null; data.Skill_Key__c ||= null
    if (await mutation.run(() => api.taskSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <Modal title={row ? 'Edit task' : 'Add task'} onClose={() => !mutation.busy && onClose()}>
    <form className="daily-form" onSubmit={submit}><fieldset className="m07-fieldset" disabled={mutation.busy}>
      <label>Task name<input name="Name" defaultValue={row?.Name || ''} required maxLength={80} /></label>
      <label>Task type<select name="Type__c" defaultValue={row?.Type__c || "Task"}><option value="Task">Daily task</option><option value="Long Term Task">Long-term task</option></select></label>
      <label>Priority<select name="Priority__c" defaultValue={row?.Priority__c || 'P2'}><option>P1</option><option>P2</option></select></label>
      <label>Due date<input type="date" name="Due_Date__c" defaultValue={row?.Due_Date__c || date || ''} /></label>
      <label>Status<select name="Status__c" defaultValue={row?.Status__c || 'Open'}>{['Open','In Progress','Blocked'].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Linked skill<select name="Skill_Key__c" defaultValue={row?.Skill_Key__c || ''}><option value="">None</option>{skills.map(s => <option key={keyOf(s)} value={keyOf(s)}>{nameOf(s)}</option>)}</select></label>
      <label>Details<textarea name="Details__c" defaultValue={row?.Details__c || ''} maxLength={8192} rows={3} /></label>
      <label>What difficulty are you facing?<textarea name="Obstacle__c" defaultValue={row?.Obstacle__c || ''} maxLength={4096} rows={3} /></label>
      <Status {...mutation} /><button className="daily-action" type="submit">Save task</button>
    </fieldset></form>
  </Modal>
}

export default function Tasks({ today, profile, onChange, dateMismatch }) {
  const [params,setParams] = useSearchParams()
  const tomorrow=dateKey(shift(localDay(today,new Date()),1))
  const selectedDate = params.get('date')
  const filterDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate || '') ? selectedDate : null
  const load = useCallback(async signal => {
    const historyDate=filterDate && filterDate <= today ? filterDate : today
    const [tasks, skills, snapshot] = await Promise.all([api.tasks(signal), api.skills(signal), v2.daily(historyDate, signal)])
    const day=!snapshot.exists&&(!profile?.v2Start||historyDate<profile.v2Start)?await api.daily(historyDate,signal):snapshot
    return { tasks, skills, day }
  }, [today, filterDate, profile?.v2Start])
  const resource = useRemote(load, today + ':' + filterDate)
  const updated = () => { resource.reload(); onChange?.() }
  const mutation = useMutation(updated)
  const [editor, setEditor] = useState(() => params.get('add')==='1' ? {} : null)
  const [confirm, setConfirm] = useState(null)
  const [priority,setPriority] = useState('All')
  const [pending,setPending] = useState(null)
  const [hidden,setHidden] = useState(()=>new Set())
  async function complete(row) {
    const key=keyOf(row)
    setPending(key)
    if(await mutation.run(()=>v2.completeTask(key),'Task completed and removed from active tasks.'))setHidden(old=>new Set([...old,key]))
    setPending(null)
  }
  const chooseDate=date=>setParams(date?{date}:{},{replace:true})
  const check=(row,label)=><label className="m07-task-complete"><input type="checkbox" checked={pending===keyOf(row)} disabled={mutation.busy||!!pending||dateMismatch} onChange={e=>{if(e.target.checked)complete(row)}} aria-label={'Complete '+label}/><span>{label}</span></label>
  return <Remote resource={resource}>{({ tasks, skills, day }) => {
    const visible=visibleTasks(tasks,filterDate,priority,hidden,today)
    return <div className="m07-page m07-task-page">
    <GlassCard><div className="row"><h2>{filterDate ? 'Tasks · ' + formatDate(filterDate) : 'Active tasks'}</h2>
      <button className="daily-action" onClick={() => setEditor({})}>+ Add task</button></div>
      <div className="m07-task-date-filter" role="group" aria-label="Task dates">{[[today,'Today'],[tomorrow,'Tomorrow'],[null,'All active']].map(([date,label])=><button type="button" key={label} aria-pressed={filterDate===date} onClick={()=>chooseDate(date)}>{label}</button>)}{filterDate&&![today,tomorrow].includes(filterDate)&&<span>{formatDate(filterDate)}</span>}</div>
      <small>Check a task to record completion for today and remove it from active tasks.</small>
      <div className="m07-task-filter" role="group" aria-label="Filter priority">{['All','P1','P2'].map(p=><button type="button" key={p} data-priority={p} aria-pressed={priority===p} onClick={()=>setPriority(p)}>{p}</button>)}</div>
      <Status {...mutation} />
      {visible.map(t => <div className="m07-list-row m07-task-item" data-priority={t.Priority__c} key={keyOf(t)}>
        <div className="row"><h3>{check(t,nameOf(t))}</h3><small className="m07-priority" data-priority={t.Priority__c}>{t.Type__c==='Long Term Task'&&'Long-term · '}{t.Priority__c} · {t.Status__c}</small></div>
        <small>{t.Due_Date__c ? 'Due ' + formatDate(t.Due_Date__c) : 'No due date'}</small>
        {t.Details__c && <p>{t.Details__c}</p>}{t.Obstacle__c && <p>Difficulty · {t.Obstacle__c}</p>}
        <Actions><button disabled={mutation.busy||!!pending} onClick={() => setEditor({ row:t })}>Edit / blocker</button>
          <button disabled={mutation.busy||!!pending} onClick={() => setConfirm({ row:t })}>Delete</button></Actions>
      </div>)}
      {!visible.length && <p>No active tasks in this view.</p>}
    </GlassCard>
    <GlassCard className="m07-task-history"><h2>Daily task history · {formatDate(day.date)}</h2>
      {day.completedTasks?.map(t => {
        const active=!t.completed&&day.date===today&&!hidden.has(t.key)&&tasks.find(row=>keyOf(row)===t.key)
        const visibleActive=active&&visible.some(row=>keyOf(row)===t.key)
        return <div className="row daily-detail m07-history-task" data-done={!!t.completed} key={t.key}>{active&&!visibleActive?check(active,t.name):<span>{t.name}</span>}<small>{t.completed?'Completed':active?'Pending':day.date===today?'Not completed · no longer active':'Not completed'} · {t.priority}</small></div>
      })}
      {!day.completedTasks?.length && <p>No task history yet.</p>}</GlassCard>
    {editor && <TaskEditor row={editor.row} skills={skills} date={filterDate || today} onClose={() => setEditor(null)} onSaved={updated} />}
    {confirm && <Modal title="Delete task?" onClose={() => !mutation.busy && setConfirm(null)}>
      <p>{nameOf(confirm.row)}</p><p>This removes the active task without granting XP.</p>
      <Status {...mutation} /><Actions><button disabled={mutation.busy} onClick={async () => {
        if (await mutation.run(() => api.taskDelete(keyOf(confirm.row)), 'Task deleted.')) setConfirm(null)
      }}>Delete</button><button disabled={mutation.busy} onClick={() => setConfirm(null)}>Cancel</button></Actions>
    </Modal>}
  </div>}}</Remote>
}
