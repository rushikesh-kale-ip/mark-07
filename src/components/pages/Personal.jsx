import React,{useCallback} from 'react'
import CountedField from '../common/CountedField'
import {dateKey,localDay,shift} from '../dashboard/dates'
import RecordEditor from '../common/RecordEditor'
import {api,v2,keyOf} from '../../services/mark07Api'
import {useRemote,useMutation} from '../../hooks/useRemote'
import {Actions,Remote,Status,formatDate} from '../live/Common'
import {Link} from 'react-router'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import {Knowledge} from '../live/Catalog'

export const preferenceKey='mark07:preferences'
export function readPreferences(){
  const defaults={reduce:false}
  try {
    const saved=JSON.parse(localStorage.getItem(preferenceKey)||'{}')
    return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,typeof saved?.[key]==='boolean'?saved[key]:value]))
  }catch{return defaults}
}
export function Preferences({options,setOptions,theme,onThemeChange}){
  const toggle=name=>setOptions(prev=>({...prev,[name]:!prev[name]}))
  return <GlassCard className="v22-config-card">
    <h2 className="m07-icon-label"><Icon name="sun"/>Appearance &amp; accessibility</h2>
    <label className="v22-toggle-row"><span>Reduce motion</span><input type="checkbox" checked={options.reduce} onChange={()=>toggle('reduce')}/></label>
    <label className="v22-toggle-row"><span>Dark theme</span><input type="checkbox" checked={theme==='dark'} onChange={e=>onThemeChange(e.target.checked?'dark':'light')}/></label><small>Saved on this device.</small>
  </GlassCard>
}
export const configurationLinks=[
  ['/superintelligence','Superintelligence','bolt','career'],
  ['/time-log','Daily Log','clock','life'],
  ['/ai-summary','AI summary','journal','career'],
  ['/studio','Reminders & rewards','target','purple'],
  ['/notepad','Notepad','journal','purple'],
  ['/plans','Plans','calendar','career'],
  ['/notification-settings','PWA Notifications','bell','purple'],
  ['/tasks','Tasks','tasks','execution'],['/goals','Goals & challenges','target','career'],
  ['/notes','Notes & mindset','journal','purple'],['/skills','Skills','skills','green'],
]
export function ConfigurationBack({children}){
  return <div className="m07-page"><Link className="m07-config-back" to="/configuration">← Configuration</Link>{children}</div>
}
export default function Personal({today,profile}){
  const load=useCallback(async signal=>{
    const [tasks,day]=await Promise.all([api.tasks(signal),v2.dayHistory(today,signal)])
    return {tasks,day}
  },[today])
  const resource=useRemote(load,today)
  const yesterday=dateKey(shift(localDay(today),-1))
  const created=t=>{try{return new Intl.DateTimeFormat('sv-SE',{timeZone:profile?.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t.CreatedDate))}catch{return ''}}
  return <div className="workspace-page v22-config">
    <div className="m07-configuration-links">{configurationLinks.map(([to,title,icon,tone])=><Link className="v22-profile-link" key={to} to={to} style={{'--config-tone':'var(--'+tone+')'}}><span className="v22-feature-icon"><Icon name={icon}/></span><strong>{title}</strong><span>›</span></Link>)}</div>
    <Remote resource={resource}>{({tasks,day})=><div className="m07-config-overview">
      {[
        ['Completed today',(day.completedTasks||[]).filter(t=>t.completed).map(t=>t.name),'tasks','green'],
        ['Added yesterday',[...new Map([...tasks,...(day.completedTasks||[]).map(t=>t.task).filter(Boolean)].filter(t=>created(t)===yesterday).map(t=>[keyOf(t),t.Name])).values()],'clock','career'],
        ['P1 short-term',tasks.filter(t=>t.Priority__c==='P1'&&t.Type__c==='Task').map(t=>t.Name),'bolt','execution']
      ].map(([title,items,icon,tone])=><GlassCard key={title} className="m07-config-summary" style={{'--config-tone':'var(--'+tone+')'}}><h3 className="m07-icon-label"><Icon name={icon}/>{title}</h3>{items.length?<ul>{items.map((name,i)=><li key={i}>{name}</li>)}</ul>:<small className="summary-empty">No tasks</small>}</GlassCard>)}
    </div>}</Remote>
  </div>
}
export function Notes({onChange}){
  return <Knowledge onChange={onChange}/>
}

const types=['Goal','Problem','Learning Implementation']
export function Goals({onChange}){
  const resource=useRemote(api.actions)
  const [editor,setEditor]=React.useState(null)
  const [generation,reset]=React.useReducer(n=>n+1,0)
  const [archive,setArchive]=React.useState(false)
  const [status,setStatus]=React.useState('All')
  const [type,setType]=React.useState('')
  const [query,setQuery]=React.useState('')
  const mutation=useMutation(()=>{resource.reload();onChange?.()})
  async function save(event){
    event.preventDefault()
    const data=Object.fromEntries(new FormData(event.currentTarget))
    data.Due_Date__c ||= null
    if(!editor)data.Active__c=true
    if(await mutation.run(()=>api.actionSave(keyOf(editor),data))){
      setType(data.Type__c);setStatus('All');setQuery('');setArchive(editor?.Active__c===false)
      setEditor(null);reset()
    }
  }
  const options=types.map(t=><option key={t}>{t}</option>)
  return <div className="record-workspace">
    <RecordEditor key={keyOf(editor)||generation} title={editor?'Edit entry':'Add entry'} editing={!!editor} onClose={()=>!mutation.busy&&setEditor(null)}>
      <form className="daily-form" onSubmit={save}><fieldset className="m07-fieldset" disabled={mutation.busy}>
        <label>Type<select name="Type__c" defaultValue={editor?.Type__c||type||'Goal'}>{options}</select></label>
        <label>Name<CountedField as="input" name="Name" defaultValue={editor?.Name} required maxLength={80}/></label>
        <label>Status<select name="Status__c" defaultValue={editor?.Status__c||'Open'}>
          <option>Open</option><option>In Progress</option><option>Blocked</option><option>Completed</option>
        </select></label>
        <label>Due date<input type="date" name="Due_Date__c" defaultValue={editor?.Due_Date__c||''}/></label>
        <label>Details<CountedField name="Details__c" rows={4} maxLength={8192} defaultValue={editor?.Details__c}/></label>
        <button className="daily-action">Save entry</button>
      </fieldset></form>
    </RecordEditor>
    <div className="m07-page">
      <Status {...mutation}/>
      <GlassCard><div className="library-tools record-tools">
        <input type="search" aria-label="Search entries" placeholder="Search entries" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Entry type" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{options}</select>
        <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}>{['All','Open','In Progress','Blocked','Completed'].map(s=><option key={s} value={s}>{s==='All'?'All statuses':s}</option>)}</select>
        <select aria-label="Archive filter" value={archive?'archived':'active'} onChange={e=>setArchive(e.target.value==='archived')}><option value="active">Active</option><option value="archived">Archived</option></select>
      </div></GlassCard>
      <Remote resource={resource}>{all=>{
        const rows=all.filter(r=>(!type||r.Type__c===type)&&(r.Active__c!==false)!==archive&&(status==='All'||r.Status__c===status)&&
          (r.Name+' '+(r.Details__c||'')).toLowerCase().includes(query.toLowerCase()))
        return <div className="reading-grid">
          {!rows.length&&<GlassCard>No matching entries.</GlassCard>}
          {rows.map(row=><GlassCard key={keyOf(row)} className="reading">
            <small className="m07-icon-label"><Icon name={row.Type__c==='Goal'?'target':row.Type__c==='Problem'?'shield':'skills'}/>{row.Type__c} · {row.Status__c}</small>
            <h2>{row.Name}</h2>{row.Due_Date__c&&<small>Due {formatDate(row.Due_Date__c)}</small>}<p>{row.Details__c}</p>
            <Actions><button disabled={mutation.busy} onClick={()=>setEditor(row)}>Edit</button>
              <button disabled={mutation.busy} onClick={()=>mutation.run(()=>api.actionSave(keyOf(row),{Active__c:row.Active__c===false}))}>{row.Active__c===false?'Unarchive':'Archive'}</button>
              <button data-action="delete" disabled={mutation.busy} onClick={async()=>{
                if(window.confirm('Delete this entry?')&&await mutation.run(()=>api.actionDelete(keyOf(row)),'Entry removed.')&&keyOf(row)===keyOf(editor))setEditor(null)
              }}>Delete</button></Actions>
          </GlassCard>)}
        </div>
      }}</Remote>
    </div>
  </div>
}
