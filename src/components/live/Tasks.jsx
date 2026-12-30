import RecordEditor from '../common/RecordEditor'
import React, { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router'
import GlassCard from '../common/GlassCard'
import CountedField from '../common/CountedField'
import Modal from '../common/Modal'
import { api, v2, keyOf, nameOf } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Actions, Remote, Status, formatDate } from './Common'
import { visibleTasks } from './viewModel'
import {dateKey,localDay,shift} from '../dashboard/dates'

function TaskEditor({ initialOpen,row, skills, date, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const data = Object.fromEntries(fields)
    data.Due_Date__c ||= null; data.Skill_Key__c ||= null
    if (await mutation.run(() => api.taskSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <RecordEditor editing={!!row} initialOpen={initialOpen} title={row ? 'Edit task' : 'Add task'} onClose={() => !mutation.busy && onClose()}>
    <form className="daily-form" onSubmit={submit}><fieldset className="m07-fieldset" disabled={mutation.busy}>
      <label>Task name<CountedField as="input" name="Name" defaultValue={row?.Name || ''} required maxLength={80} /></label>
      <label>Task type<select name="Type__c" defaultValue={row?.Type__c || "Task"}><option value="Task">Daily / short-term</option><option value="Long Term Task">Long-term task</option></select></label>
      <label>Priority<select name="Priority__c" defaultValue={row?.Priority__c || 'P2'}><option>P1</option><option>P2</option></select></label>
      <label>Due date<input type="date" name="Due_Date__c" defaultValue={row?.Due_Date__c || date || ''} /></label>
      <label>Status<select name="Status__c" defaultValue={row?.Status__c || 'Open'}>{['Open','In Progress','Blocked'].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Linked skill<select name="Skill_Key__c" defaultValue={row?.Skill_Key__c || ''}><option value="">None</option>{skills.map(s => <option key={keyOf(s)} value={keyOf(s)}>{nameOf(s)}</option>)}</select></label>
      <label>Details<CountedField name="Details__c" defaultValue={row?.Details__c || ''} maxLength={8192} rows={3} /></label>
      <label>What difficulty are you facing?<CountedField name="Obstacle__c" defaultValue={row?.Obstacle__c || ''} maxLength={4096} rows={3} /></label>
      <Status {...mutation} /><button className="daily-action" type="submit">Save task</button>
    </fieldset></form>
  </RecordEditor>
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
  const [generation,reset]=React.useReducer(n=>n+1,0)
  const [query,setQuery]=useState('')
  const [priority,setPriority] = useState('All')
  const [taskType,setTaskType]=useState('All')
  const [createdYesterday,setCreatedYesterday]=useState(false)
  const yesterday=dateKey(shift(localDay(today),-1))
  const createdDate=t=>{if(!t.CreatedDate)return ''; const date=new Date(t.CreatedDate);if(!Number.isFinite(date.getTime()))return '';try{return new Intl.DateTimeFormat('sv-SE',{timeZone:profile?.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date)}catch{return dateKey(date)}}
  const [pending,setPending] = useState(null)
  const [hidden,setHidden] = useState(()=>new Set())
  async function complete(row) {
    const key=keyOf(row)
    setPending(key)
    if(await mutation.run(()=>v2.completeTask(key),'Task completed and removed from active tasks.')){
      setHidden(old=>new Set([...old,key]))
      if(keyOf(editor?.row)===key)setEditor(null)
    }
    setPending(null)
  }
  const chooseDate=date=>setParams(date?{date}:{},{replace:true})
  const check=(row,label)=><label className="m07-task-complete"><input type="checkbox" checked={pending===keyOf(row)} disabled={mutation.busy||!!pending||dateMismatch} onChange={e=>{if(e.target.checked)complete(row)}} aria-label={'Complete '+label}/><span>{label}</span></label>
  return <Remote resource={resource}>{({ tasks, skills, day }) => {
    const visible=visibleTasks(tasks,filterDate,priority,hidden,today).filter(t=>(nameOf(t)+' '+(t.Details__c||'')).toLowerCase().includes(query.toLowerCase())&&(taskType==='All'||t.Type__c===taskType)&&(!createdYesterday||createdDate(t)===yesterday))
    return <div className="record-workspace">
    <TaskEditor key={keyOf(editor?.row)||'new'+generation} initialOpen={!!editor} row={editor?.row} skills={skills} date={filterDate||today} onClose={()=>setEditor(null)} onSaved={()=>{updated();reset()}}/>
    <div className="m07-page m07-task-page">
    <GlassCard><div className="row"><h2>Active tasks</h2><small>{visible.length} shown</small></div>
      <div className="library-tools record-tools">
        <input type="search" aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Due date" value={filterDate||''} onChange={e=>chooseDate(e.target.value)}>
          <option value="">All dates</option><option value={today}>Today &amp; overdue</option><option value={tomorrow}>Tomorrow</option>
          {filterDate&&![today,tomorrow].includes(filterDate)&&<option value={filterDate}>{formatDate(filterDate)}</option>}
        </select>
        <select aria-label="Priority" value={priority} onChange={e=>setPriority(e.target.value)}><option value="All">All priorities</option><option>P1</option><option>P2</option></select>
        <select aria-label="Task type" value={taskType} onChange={e=>setTaskType(e.target.value)}><option value="All">All types</option><option value="Task">Daily / short-term</option><option value="Long Term Task">Long-term</option></select>
        <label><input type="checkbox" checked={createdYesterday} onChange={e=>setCreatedYesterday(e.target.checked)}/> Added yesterday</label>
      </div>
      <Status {...mutation} />
      {visible.map(t => <div className="m07-list-row m07-task-item" data-priority={t.Priority__c} key={keyOf(t)}>
        <div className="row"><h3>{check(t,nameOf(t))}</h3><small className="m07-priority" data-priority={t.Priority__c}>{t.Type__c==='Long Term Task'&&'Long-term · '}{t.Priority__c} · {t.Status__c}</small></div>
        <small>{t.Due_Date__c ? 'Due ' + formatDate(t.Due_Date__c) : 'No due date'}</small>
        {t.Details__c && <p>{t.Details__c}</p>}{t.Obstacle__c && <p>Difficulty · {t.Obstacle__c}</p>}
        <Actions><button disabled={mutation.busy||!!pending} onClick={() => setEditor({ row:t })}>Edit / blocker</button>
          <button disabled={mutation.busy||!!pending} data-action="delete" onClick={() => setConfirm({ row:t })}>Delete</button></Actions>
      </div>)}
      {!visible.length && <p>No active tasks in this view.</p>}
    </GlassCard>
    <GlassCard className="m07-task-history"><details><summary>Task history · {formatDate(day.date)} <small>{(day.completedTasks||[]).filter(t=>t.completed).length} completed · {(day.completedTasks||[]).filter(t=>t.deleted).length} deleted</small></summary>
      {day.completedTasks?.map(t => {
        const active=!t.completed&&day.date===today&&!hidden.has(t.key)&&tasks.find(row=>keyOf(row)===t.key)
        const visibleActive=active&&visible.some(row=>keyOf(row)===t.key)
        return <div className="row daily-detail m07-history-task" data-done={!!t.completed} data-deleted={!!t.deleted} key={t.key}>{active&&!visibleActive?check(active,t.name):<span>{t.name}</span>}<small>{t.deleted?'Deleted':t.completed?'Completed':active?'Pending':day.date===today?'Not completed · no longer active':'Not completed'} · {t.priority}</small></div>
      })}
      {!day.completedTasks?.length && <p>No task history yet.</p>}</details></GlassCard>
    </div>
    {confirm && <Modal title="Delete task?" onClose={() => !mutation.busy && setConfirm(null)}>
      <p>{nameOf(confirm.row)}</p><p>This removes the active task without granting XP.</p>
      <Status {...mutation} /><Actions><button disabled={mutation.busy} onClick={async () => {
        if (await mutation.run(() => v2.deleteTask(keyOf(confirm.row)), 'Task deleted.')) {if(keyOf(editor?.row)===keyOf(confirm.row))setEditor(null);setConfirm(null)}
      }}>Delete</button><button disabled={mutation.busy} onClick={() => setConfirm(null)}>Cancel</button></Actions>
    </Modal>}
  </div>}}</Remote>
}
