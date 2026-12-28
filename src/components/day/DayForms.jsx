import React,{useState} from 'react'
import {Link,useSearchParams} from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {Choice,formatDate} from '../live/Common'
import {toggle} from '../live/recordModel'
import {localDay} from '../dashboard/dates'
import {sections,editField,visible,updateHistory} from './fields'
import {skills,sampleProfile} from './sampleHistory'
import {useDayPreview} from './Preview'
import './day.css'

function Input({field:f,value,change}){
  if(f.type==='rating')return <div className="m07-rating">
    <div className="m07-rating-label"><span className="symbol"><Icon name={f.icon} size={18}/></span>
      <span className="m07-rating-copy">{f.label}<small className="m07-category-label">{f.choices.find(([v])=>v===value)?.[1]}</small></span>
      <details className="m07-reference"><summary aria-label={f.label+' rating reference'}>ⓘ</summary>
        <ul>{f.choices.map(([v,label])=><li key={v}>{v} · {label}</li>)}</ul>
      </details>
    </div>
    <div className="m07-rating-buttons" role="group" aria-label={f.label}>
      {f.choices.map(([v,label])=><button type="button" key={v} title={label} aria-label={f.label+' '+v+' '+label} aria-pressed={value===v} onClick={()=>change(value===v?null:v)}>{v==='NA'?'N/A':v}</button>)}
    </div>
  </div>
  if(f.type==='multi'){
    const list=value||[]
    return <fieldset className="m07-fieldset"><legend>{f.label}{f.limit?' · 1–3':''}</legend>
      <div className="m07-tags">{f.options.map(option=><label className="m07-check" key={option}>
        <input type="checkbox" checked={list.includes(option)} disabled={!!f.limit&&list.length>=f.limit&&!list.includes(option)} onChange={e=>change(toggle(list,option,e.target.checked))}/>{option}
      </label>)}</div>
      {!f.limit&&<label className="m07-check"><input type="checkbox" checked={Array.isArray(value)&&!value.length} onChange={e=>change(e.target.checked?[]:null)}/>None</label>}
    </fieldset>
  }
  if(f.type==='select'||f.type==='skill')return <Choice label={f.label} value={value} values={f.type==='skill'?skills:f.options.map(o=>o==='NA'?[o,'N/A']:o)} onChange={v=>change(v||null)}/>
  if(f.type==='textarea')return <label>{f.label}<textarea rows={4} maxLength={4000} value={value??''} onChange={e=>change(e.target.value)}/></label>
  return <label>{f.label}<input type={f.type==='money'?'number':'time'} step={f.type==='money'?'0.01':60} min={f.type==='money'?0:undefined} value={value??''} onChange={e=>change(e.target.value===''?null:f.type==='money'?e.target.valueAsNumber:e.target.value)}/></label>
}
function Form({section,date}){
  const {rows,setRows,drafts,setDrafts}=useDayPreview()
  const key=date+'/'+section.id
  const row=rows.find(r=>r.date===date)
  const values=drafts[key]??row?.inputs[section.id]??{}
  const [message,setMessage]=useState('')
  const [open,setOpen]=useState(section.groups[0][0])
  function update(k,v){
    setDrafts(old=>({...old,[key]:editField(section,values,k,v)}))
    setMessage('')
  }
  function save(event){
    event.preventDefault()
    if(section.id==='reflection'&&(!values.dayMode||!values.friction?.length)){
      setOpen(section.groups[0][0])
      setMessage('Choose your day mode and 1–3 friction or booster options.')
      return
    }
    setRows(old=>updateHistory(old,date,section,values))
    setDrafts(old=>{const next={...old};delete next[key];return next})
    setMessage('Saved in this preview. Updated scores will come from Apex.')
  }
  return <form onSubmit={save} onInvalidCapture={e=>{const group=e.target.closest("details");if(group)setOpen(group.querySelector("strong").textContent)}} className="m07-page" style={{'--metric-color':'var(--'+section.tone+')'}}>
    <GlassCard className="daily-form">
      <div className="row"><h2 className="m07-icon-label"><Icon name={section.icon}/>{section.label}</h2><small>{formatDate(date)}</small></div>
      {section.id==='finance'&&<small>Sample opening balance ₹{sampleProfile.openingBalance.toLocaleString('en-IN')} · Goal ₹{sampleProfile.savingsGoal.toLocaleString('en-IN')}</small>}
      {section.groups.map(([title,icon,fields])=><details key={title} className="m07-health-section" open={open===title}>
        <summary onClick={e=>{e.preventDefault();setOpen(open===title?'':title)}}>
          <span className="m07-section-icon"><Icon name={icon}/></span><strong>{title}</strong>
          <span className="m07-fold-state">{open===title?'Collapse':'Expand'}<i aria-hidden="true"/></span>
        </summary>
        <div className="m07-health-content">{fields.filter(f=>visible(f,values)).map(f=><Input field={f} value={values[f.key]} key={f.key} change={v=>update(f.key,v)}/>)}</div>
      </details>)}
    </GlassCard>
    <GlassCard className="m07-save">
      <button className="daily-action m07-icon-label" disabled={!drafts[key]}><Icon name="save"/>Save {section.label.toLowerCase()}</button>
      <small role="status">{message|| (drafts[key]?'Unsaved changes':'One shared daily record')}</small>
    </GlassCard>
  </form>
}
export default function DayForms({today,journalOnly}){
  const [params,setParams]=useSearchParams()
  const selected=params.get('date')
  const date=localDay(selected)&&selected<=today?selected:today
  const section=sections.find(s=>s.id===params.get('section'))||sections[journalOnly?5:0]
  const {drafts}=useDayPreview()
  return <div className="m07-page day-v2">
    <div className="row"><small>Preview · Sample data and edits last until reload.</small><Link to={(journalOnly?'/journal':'/today')+'?live=1'}>Open live Salesforce form ↗</Link></div>
    <div className="row"><input aria-label="Record date" type="date" max={today} value={date} onChange={e=>{if(e.target.value)setParams({date:e.target.value,section:section.id})}}/>
      <Link to={'/calendar?preview=1&date='+date}>Day history ↗</Link><Link to="/progress?preview=1">Graphs ↗</Link></div>
    <div className="day-tabs" role="group" aria-label="Daily forms">{sections.map(s=><button type="button" key={s.id} style={{'--metric-color':'var(--'+s.tone+')'}} aria-pressed={section===s} onClick={()=>setParams({date,section:s.id})}><Icon name={s.icon} size={18}/>{s.label}{drafts[date+'/'+s.id]?' •':''}</button>)}</div>
    <Form key={date+section.id} section={section} date={date}/>
  </div>
}
