import React from 'react'
import {Link,useSearchParams} from 'react-router'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import {Skills} from '../live/Catalog'

export const preferenceKey='mark07:preferences'
export function readPreferences(){
  const defaults={reduce:false,clock24:false,indicator:true}
  try {
    const saved=JSON.parse(localStorage.getItem(preferenceKey)||'{}')
    return Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,typeof saved?.[key]==='boolean'?saved[key]:value]))
  }catch{return defaults}
}
function Preferences({options,setOptions}){
  const toggle=name=>setOptions(prev=>({...prev,[name]:!prev[name]}))
  return <GlassCard className="v22-config-card">
    <h2 className="m07-icon-label"><Icon name="sun"/>Appearance &amp; accessibility</h2>
    {[[ 'reduce','Reduce motion'],['clock24','24-hour clock'],['indicator','Show unread indicator']].map(([key,label])=><label key={key} className="v22-toggle-row"><span>{label}</span><input type="checkbox" checked={options[key]} onChange={()=>toggle(key)}/></label>)}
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
  return <GlassCard className="v22-empty-state"><span className="v22-feature-icon"><Icon name="target" size={30}/></span><h2>My Goals</h2><p>Goal planning will be available after the goals backend is connected.</p><Link to="/phase">View life phases</Link></GlassCard>
}
