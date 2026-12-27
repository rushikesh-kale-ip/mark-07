import React, { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import { api, keyOf, nameOf } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Actions, Remote, Status, formatDate } from './Common'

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

export default function Tasks({ today, onChange, dateMismatch }) {
  const [params] = useSearchParams()
  const selectedDate = params.get('date')
  const filterDate = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate || '') ? selectedDate : null
  const load = useCallback(async signal => {
    const [tasks, skills, day] = await Promise.all([api.tasks(signal), api.skills(signal), api.daily(filterDate && filterDate <= today ? filterDate : today, signal)])
    return { tasks, skills, day }
  }, [today, filterDate])
  const resource = useRemote(load, today + ':' + filterDate)
  const updated = () => { resource.reload(); onChange?.() }
  const mutation = useMutation(updated)
  const [editor, setEditor] = useState(() => params.get('add')==='1' ? {} : null)
  const [confirm, setConfirm] = useState(null)
  return <Remote resource={resource}>{({ tasks, skills, day }) => <div className="m07-page">
    <GlassCard><div className="row"><h2>{filterDate ? 'Tasks · ' + formatDate(filterDate) : 'Active tasks'}</h2>
      <button className="daily-action" onClick={() => setEditor({})}>+ Add task</button></div>
      {filterDate && <Link to="/tasks">All active tasks ↗</Link>}
      <Status {...mutation} />
      {tasks.filter(t => !filterDate || t.Due_Date__c === filterDate).sort((a,b) => (a.Priority__c || '').localeCompare(b.Priority__c || '') || (a.Due_Date__c || '9999').localeCompare(b.Due_Date__c || '9999')).map(t => <div className="m07-list-row" key={keyOf(t)}>
        <div className="row"><h3 className="m07-icon-label"><Icon name="tasks"/>{nameOf(t)}</h3><small className="m07-priority" data-priority={t.Priority__c}>{t.Priority__c} · {t.Status__c}</small></div>
        <small>{t.Due_Date__c ? 'Due ' + formatDate(t.Due_Date__c) : 'No due date'}</small>
        {t.Details__c && <p>{t.Details__c}</p>}{t.Obstacle__c && <p>Difficulty · {t.Obstacle__c}</p>}
        <Actions><button disabled={mutation.busy||dateMismatch} onClick={() => setConfirm({ row:t, complete:true })}>Complete</button>
          <button disabled={mutation.busy} onClick={() => setEditor({ row:t })}>Edit / blocker</button>
          <button disabled={mutation.busy} onClick={() => setConfirm({ row:t, complete:false })}>Delete</button></Actions>
      </div>)}
      {!tasks.some(t => !filterDate || t.Due_Date__c === filterDate) && <p>No active tasks in this view.</p>}
    </GlassCard>
    <GlassCard><h2>Daily task history · {formatDate(day.date)}</h2>
      {day.completedTasks?.map(t => <div className="row daily-detail" key={t.key}><span>{t.name}</span><small>{t.completed ? 'Completed' : 'Not completed'} · {t.priority}</small></div>)}
      {!day.completedTasks?.length && <p>No task history yet.</p>}</GlassCard>
    {editor && <TaskEditor row={editor.row} skills={skills} date={filterDate || today} onClose={() => setEditor(null)} onSaved={updated} />}
    {confirm && <Modal title={confirm.complete ? 'Complete task?' : 'Delete task?'} onClose={() => !mutation.busy && setConfirm(null)}>
      <p>{nameOf(confirm.row)}</p><p>{confirm.complete ? 'This records completion for today, recalculates XP and removes the active task.' : 'This removes the active task without granting XP.'}</p>
      <Status {...mutation} /><Actions><button disabled={mutation.busy} onClick={async () => {
        if (await mutation.run(() => confirm.complete ? api.taskComplete(keyOf(confirm.row)) : api.taskDelete(keyOf(confirm.row)), confirm.complete ? 'Task completed and archived.' : 'Task deleted.')) setConfirm(null)
      }}>{confirm.complete ? 'Complete' : 'Delete'}</button><button disabled={mutation.busy} onClick={() => setConfirm(null)}>Cancel</button></Actions>
    </Modal>}
  </div>}</Remote>
}
