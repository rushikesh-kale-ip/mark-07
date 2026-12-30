import React,{useState} from 'react'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import CountedField from '../common/CountedField'
import {api,keyOf} from '../../services/mark07Api'
import {useRemote,useMutation} from '../../hooks/useRemote'
import {Remote,Status,Actions,formatDate} from '../live/Common'
import {configured,supported,enablePush,disablePush,currentDeviceStatus} from '../../services/pushService'
import {dateKey,localDay,shift} from '../dashboard/dates'
export function Plans({today}){
  const rows=useRemote(api.plans)
  const [editing,setEditing]=useState(null)
  const [generation,reset]=React.useReducer(n=>n+1,0)
  const mutation=useMutation(rows.reload)
  const min=dateKey(shift(localDay(today),1))
  async function save(e){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget));data.Name=data.Name.trim()
    if(!data.Name)return
    if(await mutation.run(()=>api.planSave(keyOf(editing),data))){setEditing(null);reset()}
  }
  return <div className="m07-page m07-plans">
    <GlassCard>
      <h2 className="m07-icon-label"><Icon name="calendar"/>{editing?'Edit plan':'Add plan'}</h2>
      <form className="daily-form" key={keyOf(editing)||generation} onSubmit={save}>
        <label>Name<CountedField as="input" name="Name" required maxLength={80} defaultValue={editing?.Name||''}/></label>
        <label>Plan date<input name="Due_Date__c" type="date" min={min} defaultValue={editing?.Due_Date__c||min} required/></label>
        <Status {...mutation}/><Actions><button className="daily-action" disabled={mutation.busy}>Save plan</button>{editing&&<button type="button" disabled={mutation.busy} onClick={()=>{setEditing(null);reset()}}>Cancel</button>}</Actions>
      </form>
      <small>Reminders begin at 9 AM the day before. A plan disappears once both channels accept the reminder.</small>
    </GlassCard>
    <Remote resource={rows}>{items=><GlassCard><h2>Pending plans</h2>{!items.length?<p>No pending plans.</p>:<div className="m07-plan-list">{[...items].sort((a,b)=>String(a.Due_Date__c||'').localeCompare(String(b.Due_Date__c||''))).map(row=><article key={keyOf(row)}><span><strong>{row.Name}</strong><small>{formatDate(row.Due_Date__c)}</small></span><Actions><button type="button" disabled={mutation.busy} onClick={()=>setEditing(row)}><Icon name="edit"/>Edit</button><button type="button" data-action="delete" disabled={mutation.busy} onClick={async()=>{if(window.confirm('Delete this plan?')&&await mutation.run(()=>api.planDelete(keyOf(row)))){if(keyOf(editing)===keyOf(row)){setEditing(null);reset()}}}}><Icon name="trash"/>Delete</button></Actions></article>)}</div>}</GlassCard>}</Remote>
  </div>
}
export function NotificationSettings(){
  const resource=useRemote(currentDeviceStatus)
  const mutation=useMutation(resource.reload)
  return <div className="m07-page"><Remote resource={resource}>{data=><GlassCard className="m07-notification-settings">
    <h2 className="m07-icon-label"><Icon name="bell"/>PWA notifications</h2>
    <p>{data.current?'✓ This device is registered.':data.checkFailed?'A device is registered, but this device could not be verified.':data.enabled?'Another device or an older registration is active.':'No device registered.'}</p>
    <p>Daily Log reminders from 9 AM to 9 PM, plus upcoming plans. One registered device per profile.</p>
    {!configured&&<p role="status">Firebase configuration required before enabling notifications.</p>}
    {!supported()&&<p role="status">This browser does not support push notifications.</p>}
    <Status {...mutation}/>
    <Actions><button className="daily-action" disabled={mutation.busy||resource.loading||data.current||!configured||!supported()} onClick={()=>mutation.run(enablePush,'Device registered.')}>{data.current?'Device registered':data.enabled?'Register this device':'Enable notifications'}</button>
      <button disabled={mutation.busy||resource.loading||!data.current} onClick={()=>mutation.run(api.notificationTest,'Firebase accepted the test. Check your device notifications.')}>Send test</button>
      <button disabled={mutation.busy||resource.loading||!data.enabled} onClick={()=>mutation.run(disablePush,'Notifications disabled.')}>Disable</button></Actions>
    <small>Sound and lock-screen visibility depend on your device settings. Registering a new device replaces the previous one.</small>
  </GlassCard>}</Remote></div>
}
