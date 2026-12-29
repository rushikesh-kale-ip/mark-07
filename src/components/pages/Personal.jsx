import React from 'react'
import Modal from '../common/Modal'
import {api,keyOf} from '../../services/mark07Api'
import {useRemote,useMutation} from '../../hooks/useRemote'
import {Actions,Remote,Status,formatDate} from '../live/Common'
import {Link,useSearchParams} from 'react-router'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import {Skills} from '../live/Catalog'

export const preferenceKey='mark07:preferences'
export function readPreferences(){
  const defaults={reduce:false,clock24:false}
  try {
    const saved=JSON.parse(localStorage.getItem(preferenceKey)||'{}')
    return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,typeof saved?.[key]==='boolean'?saved[key]:value]))
  }catch{return defaults}
}
function Preferences({options,setOptions}){
  const toggle=name=>setOptions(prev=>({...prev,[name]:!prev[name]}))
  return <GlassCard className="v22-config-card">
    <h2 className="m07-icon-label"><Icon name="sun"/>Appearance &amp; accessibility</h2>
    {[[ 'reduce','Reduce motion'],['clock24','24-hour clock']].map(([key,label])=><label key={key} className="v22-toggle-row"><span>{label}</span><input type="checkbox" checked={options[key]} onChange={()=>toggle(key)}/></label>)}
    <small>Saved on this device.</small>
  </GlassCard>
}
export default function Personal({dashboard,onChange,options,setOptions}){
  const [params,setParams]=useSearchParams()
  const active=params.get('tab')==='app'?'app':'skills'
  return <div className="workspace-page v22-config">
    <div className="v22-config-tabs" role="group" aria-label="Configuration section">
      {[['skills','Skills','skills'],['app','App settings','settings']].map(([key,label,icon])=><button key={key} aria-pressed={active===key} onClick={()=>setParams({tab:key})}><Icon name={icon}/>{label}</button>)}
    </div>
    {active==='skills'?<Skills dashboard={dashboard} onChange={onChange}/>:<>
      <Preferences options={options} setOptions={setOptions}/>
      <GlassCard className="v22-config-card">
        <h2>Data &amp; account</h2>
        <Link className="v22-setting-link" to="/today?section=finance"><Icon name="cash"/>Financial settings <span>›</span></Link>
        <Link className="v22-setting-link" to="/backup"><Icon name="archive"/>Backup and restore <span>›</span></Link>
      </GlassCard>
    </>}
  </div>
}

export function Goals(){
  const resource=useRemote(api.actions)
  const [editor,setEditor]=React.useState(null)
  const mutation=useMutation(resource.reload)
  async function save(event){
    event.preventDefault()
    const data=Object.fromEntries(new FormData(event.currentTarget))
    data.Due_Date__c ||= null
    if(await mutation.run(()=>api.actionSave(keyOf(editor),data)))setEditor(null)
  }
  return <div className="m07-page">
    <GlassCard><div className="row">
      <h2>Goals, problems and learning</h2>
      <button className="daily-action" onClick={()=>setEditor({})}>+ Add entry</button>
    </div>{!editor&&<Status {...mutation}/>}</GlassCard>
    <Remote resource={resource}>{rows=><div className="reading-grid">
      {!rows.length&&<GlassCard>Use Add entry to set your first goal.</GlassCard>}
      {rows.map(row=><GlassCard key={keyOf(row)} className="reading">
        <small>{row.Type__c} · {row.Status__c}</small><h2>{row.Name}</h2>
        {row.Due_Date__c&&<small>Due {formatDate(row.Due_Date__c)}</small>}
        <p>{row.Details__c}</p>
        <Actions><button onClick={()=>setEditor(row)}>Edit</button>
          <button disabled={mutation.busy} onClick={()=>{if(window.confirm('Delete this entry?'))mutation.run(()=>api.actionDelete(keyOf(row)),'Entry removed.')}}>Delete</button>
        </Actions>
      </GlassCard>)}
    </div>}</Remote>
    {editor&&<Modal title={editor.Name?'Edit entry':'Add entry'} onClose={()=>!mutation.busy&&setEditor(null)}>
      <form className="daily-form" onSubmit={save}><fieldset className="m07-fieldset" disabled={mutation.busy}>
        <label>Type<select name="Type__c" defaultValue={editor.Type__c||'Goal'}>
          <option>Goal</option><option>Problem</option><option>Learning Implementation</option>
        </select></label>
        <label>Name<input name="Name" defaultValue={editor.Name} required maxLength={80}/></label>
        <label>Status<select name="Status__c" defaultValue={editor.Status__c||'Open'}>
          <option>Open</option><option>In Progress</option><option>Blocked</option><option>Completed</option>
        </select></label>
        <label>Due date<input type="date" name="Due_Date__c" defaultValue={editor.Due_Date__c||''}/></label>
        <label>Details<textarea name="Details__c" rows={4} maxLength={8192} defaultValue={editor.Details__c}/></label>
        <Status {...mutation}/><button className="daily-action">Save entry</button>
      </fieldset></form>
    </Modal>}
  </div>
}
