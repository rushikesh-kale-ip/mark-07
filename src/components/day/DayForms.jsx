import VoiceJournal from '../common/VoiceJournal.jsx'
import React,{useState,useCallback,useEffect,useRef} from 'react'
import TimePicker from '../common/TimePicker.jsx'
import {Link,useSearchParams} from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {scrollToSection} from '../common/Accordion'
import {formatDate,Remote,Status} from '../live/Common'
import {useRemote,useMutation} from '../../hooks/useRemote'
import {api,v2} from '../../services/mark07Api'
import {activeSkillOptions,sectionPayload,isSaveConflict} from '../../services/v2Client'
import {toggle} from '../live/recordModel'
import {localDay} from '../dashboard/dates'
import {sections,editField,visible} from './fields'
import {useDayState} from './DayState'
import {ratingTone,hints,answered,ratingSlots,ratingText,optionText,percentField} from './presentation'
import './day.css'
import {Impact} from './Impact.jsx'
import {editable,earliestEdit} from './window.js'

function Input({field:f,value,change,skills=[],savedSkillLabel}){
  if(f.type==='rating'){
    const slots=ratingSlots(f)
    const selected=slots.find(s=>s.label&&s.value===value)
    return <div className="m07-rating" data-rating={selected?ratingTone(f,selected.button):undefined}>
    <div className="m07-rating-label"><span className="symbol"><Icon name={f.icon} size={18}/></span>
      <span className="m07-rating-copy">{f.label}<small className="day-help" id={'hint-'+f.key}>{hints[f.key]}</small>
        {value!=null&&<small className="m07-category-label" aria-live="polite">{ratingText(f,value)}</small>}<Impact field={f} value={value}/></span>
      <details className="m07-reference"><summary aria-label={f.label+' rating reference'}>ⓘ</summary>
        <table aria-label={f.label}><tbody>{slots.filter(s=>s.label).map(s=>
          <tr key={s.value}><th scope="row">{s.button}</th><td>{s.label}</td></tr>
        )}</tbody></table>
      </details>
    </div>
    <div className="m07-rating-buttons" data-scale={percentField(f)?'percent':'rating'} role="group" aria-describedby={'hint-'+f.key} aria-label={f.label}>
      {slots.map(({value:v,button,label})=><button type="button" key={button} disabled={!label}
        title={label||'Unavailable'} aria-label={[f.label,button,label||'Unavailable'].join(' ')}
        aria-pressed={!!label&&value===v} onClick={()=>change(value===v?null:v)}>{button}</button>)}
    </div>
  </div>
  }
  if(f.type==='multi'){
    const list=value||[]
    return <fieldset className="m07-fieldset"><legend>{f.label}{f.limit?' · '+list.length+'/3':''}</legend>
      <small className="day-help">{hints[f.key]}</small>
      <div className="m07-tags">{f.options.map(option=><label className="m07-check" key={option}>
        <input type="checkbox" checked={list.includes(option)} disabled={!!f.limit&&list.length>=f.limit&&!list.includes(option)} onChange={e=>change(toggle(list,option,e.target.checked))}/>{optionText(option)}
      </label>)}</div>
      {!f.limit&&<label className="m07-check"><input type="checkbox" checked={Array.isArray(value)&&!value.length} onChange={e=>change(e.target.checked?[]:null)}/>None</label>}
      <Impact field={f} value={value}/>
    </fieldset>
  }
  const select=f.type==='select'||f.type==='skill'
  const id='hint-'+f.key
  return <div className="day-field">
    <label htmlFor={'field-'+f.key}>{f.label}</label>
    <small id={id} className="day-help">{hints[f.key]}</small>
    {select?<select id={'field-'+f.key} aria-describedby={id} value={value??''} onChange={e=>change(e.target.value||null)}>
      <option value="">Choose an option</option>
      {f.type==='skill'?<>{value&&!skills.some(s=>s.key===value)&&<option value={value}>{savedSkillLabel||value} · Previously recorded</option>}{skills.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</>:f.options.map(o=><option key={o} value={o}>{optionText(o)}</option>)}
    </select>:f.type==='textarea'?<>
      <textarea id={'field-'+f.key} aria-describedby={id} rows={4} maxLength={4000} value={value??''} onChange={e=>change(e.target.value)}/>
      <VoiceJournal value={value??''} onChange={change} limit={4000} contextKey={f.key}/><small className="day-count">{value?.length||0} / 4,000</small>
    </>:f.type==='time'?<TimePicker id={'field-'+f.key} description={id} label={f.label} value={value} onChange={change}/>:<input id={'field-'+f.key} aria-describedby={id} type="number" inputMode="decimal"
      placeholder="0.00" step="0.01" min={0} value={value??''}
      onChange={e=>change(e.target.value===''?null:e.target.valueAsNumber)}/>}
    <Impact field={f} value={value}/>
  </div>
}
const money=value=>value==null?'—':Number(value).toLocaleString('en-IN',{style:'currency',currency:'INR'})
const makeId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
function FinanceSettings({profile,onChange}){
  const [opening,setOpening]=useState(String(profile?.openingBalance??''))
  const [goal,setGoal]=useState(String(profile?.savingsGoal??''))
  const mutation=useMutation(onChange)
  return <GlassCard><details open={!(profile?.savingsGoal>0)}><summary>Financial settings · Opening balance {money(profile?.openingBalance)} · Goal {money(profile?.savingsGoal)}</summary>
    <form className="daily-form" onSubmit={async e=>{
      e.preventDefault()
      await mutation.run(()=>v2.saveProfile({openingBalance:opening===''?null:Number(opening),savingsGoal:goal===''?null:Number(goal)}),'Financial settings saved.')
    }}><label>Opening balance (₹, negative for debt)<input type="number" step=".01" value={opening} onChange={e=>setOpening(e.target.value)} disabled={mutation.busy}/></label>
    <label>Savings goal (₹)<input type="number" min=".01" step=".01" value={goal} onChange={e=>setGoal(e.target.value)} disabled={mutation.busy}/></label>
    <Status {...mutation}/><button type="submit" className="daily-action" disabled={mutation.busy}>Save financial settings</button></form>
  </details></GlassCard>
}
function Form({section,date,row,skills,next,onNext,profile,onSaved,onReload,serverRow,refreshing,loadError,busy,setBusy}){
  const {drafts,setDrafts,attempts,lock}=useDayState()
  const key=date+'/'+section.id
  const draft=drafts[key]
  const values=draft?.values??row.inputs?.[section.id]??{}
  const [message,setMessage]=useState('')
  const [error,setError]=useState(null)
  const [reloadFrom,setReloadFrom]=useState(null)
  const [open,setOpen]=useState('')
  const openSummary=useRef(null)
  // Wait until React has committed the controlled accordion before scrolling.
  useEffect(()=>{
    if(!open||!openSummary.current)return
    const frame=requestAnimationFrame(()=>{
      const summary=openSummary.current
      if(!summary)return
      scrollToSection(summary)
    })
    return ()=>cancelAnimationFrame(frame)
  },[open])
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  const revisionMismatch=!!draft&&draft.baseRevision!==row.revision
  const serverConflict=isSaveConflict(error)
  const conflict=revisionMismatch||serverConflict
  // A successful GET must replace the server row before a rejected request
  // can be rebased. A failed refresh retains old data and is not confirmation.
  const refreshed=!!reloadFrom&&serverRow!==reloadFrom&&!refreshing&&!loadError
  const canRebase=conflict&&!busy&&!refreshing&&!loadError&&(!serverConflict||refreshed)
  function reloadSaved(){
    setReloadFrom(serverRow)
    onReload()
  }
  function update(k,v){
    setDrafts(old=>({...old,[key]:{baseRevision:old[key]?.baseRevision??row.revision,values:editField(section,old[key]?.values??values,k,v)}}))
    setMessage('');if(!serverConflict)setError(null)
  }
  async function save(event){
    event.preventDefault()
    if(!draft||lock.current||conflict)return
    if(section.id==='reflection'&&(!values.dayMode||!values.friction?.length)){
      setOpen(section.groups[0][0]);setMessage('Describe your day and choose one to three things that affected it.');return
    }
    const continueNext=event.nativeEvent.submitter?.value==='next'
    const signature=JSON.stringify([date,section.id,values,draft.baseRevision])
    const previous=attempts.current.get(key)
    const payload=previous?.signature===signature?previous.payload:sectionPayload(date,section.id,values,draft.baseRevision,makeId())
    attempts.current.set(key,{signature,payload})
    lock.current=true;setBusy(true);setMessage('');setError(null);setReloadFrom(null)
    try{
      const saved=await v2.saveSection(payload)
      if(saved?.date!==date||!Number.isInteger(saved.revision)||!saved.inputs||!saved.scores)throw new Error('Unexpected save response; reload this date before retrying.')
      attempts.current.delete(key)
      setDrafts(old=>{
        const remaining={...old};delete remaining[key]
        for(const id of Object.keys(remaining)){
          // Other local sections are safe to rebase only when this save advanced their known revision.
          if(id.startsWith(date+'/')&&remaining[id].baseRevision===draft.baseRevision)
            remaining[id]={...remaining[id],baseRevision:saved.revision}
        }
        return remaining
      })
      onSaved(saved);setMessage('Saved in Salesforce.')
      if(continueNext&&next&&mounted.current)onNext()
    }catch(e){setError(e)}
    finally{lock.current=false;setBusy(false)}
  }
  function rebase(){
    if(!canRebase)return
    attempts.current.delete(key)
    setDrafts(old=>({...old,[key]:{...old[key],baseRevision:row.revision}}))
    setReloadFrom(null);setError(null);setMessage('Draft kept. Review your answers before saving.')
  }
  function discard(){
    setDrafts(old=>{const remaining={...old};delete remaining[key];return remaining})
    attempts.current.delete(key);setReloadFrom(null);setError(null);setMessage('')
  }
  return <form onSubmit={save} onInvalidCapture={e=>{const group=e.target.closest(".m07-health-section");if(group)setOpen(group.querySelector("strong").textContent)}} className="m07-page" style={{'--metric-color':'var(--'+section.tone+')'}}>
    <GlassCard className="daily-form m07-day-form-surface">
      <div className="row"><h2 className="m07-icon-label"><Icon name={section.icon}/>{section.label}</h2><small>{formatDate(date)}{row.finalized?.[section.id]===true?' · Complete':''}</small></div>
      {section.id==='finance'&&<small>Opening balance {money(profile?.openingBalance)} · Goal {money(profile?.savingsGoal)}</small>}
      <small className="day-help">Tap a rating again to clear it. Select ⓘ for the full scale. Faded choices are unavailable. Blue shows intensity. Arrows compare ratings with the midpoint. Tap a hexagon for details.</small>
      <fieldset className="day-edit-fields" disabled={busy}>
      {section.groups.map(([title,icon,fields])=>{
        const shown=fields.filter(f=>visible(f,values))
        const count=shown.filter(f=>answered(values[f.key])&&(!f.limit||values[f.key]?.length)).length
        return <details key={title} className="m07-health-section" open={open===title}>
        <summary ref={open===title?openSummary:null} onClick={e=>{e.preventDefault();setOpen(open===title?'':title)}}>
          <span className="m07-section-icon"><Icon name={icon}/></span><strong>{title}</strong>
          <small className="day-count" aria-label={count+' of '+shown.length+' answered'}>{count}/{shown.length}</small>
          <span className="m07-fold-state">{open===title?'Collapse':'Expand'}<i aria-hidden="true"/></span>
        </summary>
        <div className="m07-health-content">{shown.map(f=><Input field={f} value={values[f.key]} key={f.key} change={v=>update(f.key,v)} skills={skills} savedSkillLabel={row.series?.skillLabel}/>)}</div>
      </details>})}
      </fieldset>
    </GlassCard>
    {section.id==='reflection'&&<Link to={'/time-log?date='+date}>Daily time log ↗</Link>}
    <GlassCard className="m07-save">
      <Status error={error} busy={busy}/>
      {conflict&&<div className="day-conflict">
        <p>{canRebase?'Saved revision is available. Keep and review your draft before saving again.':'Reload the saved date to resolve this conflict. Your draft is preserved.'}</p>
        <button type="button" onClick={reloadSaved} disabled={busy||refreshing}>Reload saved date</button>
        {canRebase&&<button type="button" onClick={rebase}>Keep draft over loaded revision</button>}
      </div>}
      {error&&!conflict&&draft&&<small role="status">Not saved. Your draft is preserved; retry after the reported issue is resolved.</small>}
      <button className="daily-action m07-icon-label" disabled={!draft||busy||conflict}><Icon name="save"/>Save this form</button>
      {next&&<button type="submit" className="day-continue" value="next" disabled={!draft||busy||conflict}>Save and continue →</button>}
      {draft&&<button type="button" onClick={discard} disabled={busy}>Discard draft</button>}
      <small role="status">{message||(draft?'Unsaved changes':'One shared daily record · Salesforce')}</small>
    </GlassCard>
  </form>
}
export default function DayForms({today,profile,onChange,journalOnly}){
  const [params,setParams]=useSearchParams()
  const selected=params.get('date')
  const date=localDay(selected)&&selected<=today?selected:today
  const section=sections.find(s=>s.id===params.get('section'))||sections[journalOnly?5:0]
  const {drafts}=useDayState()
  const next=sections[sections.indexOf(section)+1]
  const [busy,setBusy]=useState(false)
  const [savedRow,setSavedRow]=useState(null)
  const load=useCallback(async signal=>{
    const [row,allSkills]=await Promise.all([v2.daily(date,signal),api.skills(signal)])
    let legacy=false
    if(!row.exists&&(!profile?.v2Start||date<profile.v2Start)){
      const old=await api.daily(date,signal)
      legacy=old.exists===true
    }
    return {row,skills:activeSkillOptions(allSkills),legacy}
  },[date,profile?.v2Start])
  const resource=useRemote(load,date)
  function onSaved(row){setSavedRow(row);resource.reload();onChange?.()}
  const lockedDate=!editable(date,today,profile)
  return <div className="m07-page day-v2">
    <div className="row"><input aria-label="Record date" type="date" min={earliestEdit(today,profile)} max={today} value={date} disabled={busy} onChange={e=>{if(e.target.value)setParams({date:e.target.value,section:section.id})}}/>
      <Link to={date===today?'/today-score':'/calendar?date='+date}>{date===today?"Today’s Score":"Day history"} ↗</Link><Link to="/progress">Graphs ↗</Link></div>
    <div className="day-tabs" role="group" aria-label="Daily forms">{sections.map(s=><button type="button" key={s.id} style={{'--metric-color':'var(--'+s.tone+')'}} aria-pressed={section===s} disabled={busy} onClick={()=>setParams({date,section:s.id})}><Icon name={s.icon} size={18}/>{s.label}{drafts[date+'/'+s.id]?' •':''}</button>)}</div>
    <Remote resource={resource}>{({row,skills,legacy})=>{
      const current=savedRow?.date===date&&savedRow.revision>row.revision?savedRow:row
      if(legacy||lockedDate)return <GlassCard><p>Read only. You can edit today and the previous four days within V2 tracking.</p><Link to={date===today?'/today-score':'/calendar?date='+date}>View history ↗</Link></GlassCard>
      return <>{section.id==='finance'&&<FinanceSettings key={String(profile?.openingBalance)+'/'+String(profile?.savingsGoal)} profile={profile} onChange={()=>{resource.reload();onChange?.()}}/>}
        <Form key={date+section.id} section={section} row={current} skills={skills} date={date} profile={profile} next={next} busy={busy} setBusy={setBusy} onSaved={onSaved} serverRow={row} refreshing={resource.loading} loadError={resource.error} onReload={()=>{setSavedRow(null);resource.reload()}} onNext={()=>{
          setParams({date,section:next.id})
          document.querySelector('.day-tabs')?.scrollIntoView?.({block:'start'})
        }}/></>
    }}</Remote>
  </div>
}
