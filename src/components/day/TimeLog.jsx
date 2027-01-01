import VoiceJournal from '../common/VoiceJournal.jsx'
import React,{useCallback,useRef,useState} from 'react'
import {useSearchParams,Link} from 'react-router'
import {v2} from '../../services/mark07Api'
import {sectionPayload,isSaveConflict} from '../../services/v2Client'
import {useRemote} from '../../hooks/useRemote'
import {Remote,Status,formatDate} from '../live/Common'
import {editable} from './window'
import GlassCard from '../common/GlassCard'
import {logBlocks,decodeLog,encodeLog,blockLimit,currentSlot} from './timeLogCodec.js'

function readNotes(row){
  try{return {notes:decodeLog(row.inputs?.timeLog?.text||'')}}catch(error){return {error}}
}
export function TimeLogHistory({row}){
  const {notes,error}=readNotes(row)
  if(error)return <p role="alert">Unable to read the saved time log.</p>
  return <div className="m07-time-history">{logBlocks.filter(b=>notes[b.start]).map(b=><div key={b.start}><small>{b.label}</small><p>{notes[b.start]}</p></div>)}{!Object.keys(notes).length&&<small>No time updates recorded.</small>}</div>
}
function Editor({row,resource,onChange,canEdit,timeZone,initialSlot}){
  const [current,setCurrent]=useState(null)
  const saved=current?.revision>row.revision?current:row
  const {notes,error:decodeError}=readNotes(saved)
  const [slot,setSlot]=useState(()=>logBlocks.some(b=>b.start===initialSlot)?initialSlot:currentSlot(timeZone))
  const [drafts,setDrafts]=useState({})
  const draft=drafts[slot]
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(null)
  const [message,setMessage]=useState('')
  const attempt=useRef(null)
  const lock=useRef(false)
  if(decodeError)return <Status error={decodeError}/>
  const original=notes[slot]||''
  const value=draft?.text??original
  const conflict=draft&&draft.base!==original
  function update(text){
    setDrafts(prev=>({...prev,[slot]:{text,base:original}}))
    setError(null);setMessage('')
  }
  async function submit(e){
    e.preventDefault()
    if(lock.current||!draft||conflict||!canEdit||resource.loading||value===original)return
    if(!value.trim()&&original&&!window.confirm('Clear this saved time slot?'))return
    lock.current=true;setBusy(true);setError(null);setMessage('')
    try{
      const text=encodeLog({...notes,[slot]:value})
      const signature=JSON.stringify([saved.date,saved.revision,text])
      if(attempt.current?.signature!==signature){
        const id=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
        attempt.current={signature,payload:sectionPayload(saved.date,'timeLog',{text},saved.revision,id)}
      }
      const result=await v2.saveSection(attempt.current.payload)
      if(result?.date!==saved.date||!Number.isInteger(result.revision)||result.revision<=saved.revision||
          result.inputs?.timeLog?.text!==text)throw Error('Salesforce did not confirm this time log. Reload to check the saved entry.')
      setCurrent(result)
      setDrafts(prev=>{const next={...prev};delete next[slot];return next})
      attempt.current=null
      setMessage('Saved '+logBlocks.find(b=>b.start===slot).label+'.')
      onChange?.()
    }catch(e){
      if(isSaveConflict(e)){resource.reload();attempt.current=null}
      const hints={
        'Unknown section':'This Salesforce API does not recognise timeLog. Check the v2.4.7 Apex deployment.',
        'Time log field permission required':'Check read and edit access to Mark07_Daily__c.Time_Log__c for the signed-in Salesforce user.'
      }
      setError(Object.hasOwn(hints,e.message)?new Error(hints[e.message]):e)
    }finally{lock.current=false;setBusy(false)}
  }
  return <GlassCard className="m07-time-log">
    <div className="row"><h2>{formatDate(saved.date)}</h2><small>{Object.keys(notes).length}/8 recorded</small></div>
    <form className="daily-form" onSubmit={submit}>
      <label>Time slot<select value={slot} disabled={busy} onChange={e=>{setSlot(e.target.value);setMessage('');setError(null)}}>
        {logBlocks.map(b=><option key={b.start} value={b.start}>{b.label}{drafts[b.start]&&drafts[b.start].text!==(notes[b.start]||'')?' · Unsaved':notes[b.start]?' · Saved':''}</option>)}
      </select></label>
      <label>What happened during this time?
        <textarea rows={5} maxLength={blockLimit} value={value} readOnly={!canEdit||!!conflict} disabled={busy}
          onChange={e=>update(e.target.value)} placeholder="Activities, thoughts or experiences"/>
      </label>
      <VoiceJournal value={value} onChange={update} limit={blockLimit} contextKey={saved.date+slot} disabled={!canEdit||!!conflict||busy||resource.loading}/><small className="m07-char-count">{value.length} / 1,000</small>
      {conflict&&<div role="alert">This slot changed elsewhere. Saved text:
        <p className="m07-time-existing">{original||'Empty'}</p>
        <button type="button" onClick={()=>update(value)}>Keep my draft</button>
        <button type="button" onClick={()=>update(original)}>Use saved text</button></div>}
      <Status error={error} message={message} busy={busy}/>
      {error&&<button type="button" disabled={busy||resource.loading} onClick={resource.reload}>Reload saved record</button>}
      {canEdit?<button type="submit" className="daily-action" disabled={busy||conflict||resource.loading||value===original||(!original&&!value.trim())}>Save</button>:<small>Read only</small>}
    </form>
  </GlassCard>
}
export default function TimeLog({today,profile,onChange}){
  const [params]=useSearchParams()
  const date=params.get('date')||today
  const load=useCallback(signal=>v2.daily(date,signal),[date])
  const resource=useRemote(load,date)
  return <div className="m07-page"><Link to="/configuration">← Configuration</Link><Remote resource={resource}>{row=><Editor timeZone={profile?.timeZone||row.timeZone} key={date+'-'+(params.get('slot')||'')} initialSlot={params.get('slot')} row={row} resource={resource} onChange={onChange} canEdit={editable(date,today,profile)}/>}</Remote></div>
}
