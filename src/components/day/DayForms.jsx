import React,{useState} from 'react'
import {Link,useSearchParams} from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {formatDate} from '../live/Common'
import {toggle} from '../live/recordModel'
import {localDay} from '../dashboard/dates'
import {sections,editField,visible,updateHistory} from './fields'
import {skills,sampleProfile} from './sampleHistory'
import {useDayPreview} from './Preview'
import {ratingTone,hints,answered,ratingSlots,ratingText,optionText,percentField,sectionScores,scoreLabel,scoreText} from './presentation'
import './day.css'
import {Impact,TraitRadar,HealthWeights} from './Impact.jsx'
import {impacts} from './impact.js'

function Input({field:f,value,change}){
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
  const money=f.type==='money'
  const id='hint-'+f.key
  return <div className="day-field">
    <label htmlFor={'field-'+f.key}>{f.label}</label>
    <small id={id} className="day-help">{hints[f.key]}</small>
    {select?<select id={'field-'+f.key} aria-describedby={id} value={value??''} onChange={e=>change(e.target.value||null)}>
      <option value="">Choose an option</option>
      {(f.type==='skill'?skills:f.options).map(o=><option key={o} value={o}>{f.type==='skill'?o:optionText(o)}</option>)}
    </select>:f.type==='textarea'?<>
      <textarea id={'field-'+f.key} aria-describedby={id} rows={4} maxLength={4000} value={value??''} onChange={e=>change(e.target.value)}/>
      <small className="day-count">{value?.length||0} / 4,000</small>
    </>:<input id={'field-'+f.key} aria-describedby={id} type={money?'number':'time'} inputMode={money?'decimal':undefined}
      placeholder={money?'0.00':undefined} step={money?'0.01':60} min={money?0:undefined} value={value??''}
      onChange={e=>change(e.target.value===''?null:money?e.target.valueAsNumber:e.target.value)}/>}
    <Impact field={f} value={value}/>
  </div>
}
function Form({section,date,onNext,next}){
  const {rows,setRows,drafts,setDrafts}=useDayPreview()
  const key=date+'/'+section.id
  const row=rows.find(r=>r.date===date)
  const values=drafts[key]??row?.inputs[section.id]??{}
  const pending=Object.keys(drafts).some(id=>id.startsWith(date+'/'))
  const [message,setMessage]=useState('')
  const [open,setOpen]=useState(section.groups[0][0])
  const [last,setLast]=useState('')
  const example=rows.filter(r=>r.date<date&&r.source==='sample').at(-1)
  const chartRow=pending||!row||!Object.keys(row.scores).length?example:row
  function update(k,v){
    setLast(v==null||v==='NA'?'':k)
    setDrafts(old=>({...old,[key]:editField(section,values,k,v)}))
    setMessage('')
  }
  function save(event){
    event.preventDefault()
    if(section.id==='reflection'&&(!values.dayMode||!values.friction?.length)){
      setOpen(section.groups[0][0])
      setMessage('Describe your day and choose one to three things that affected it.')
      return
    }
    setRows(old=>updateHistory(old,date,section,values))
    setDrafts(old=>{const next={...old};delete next[key];return next})
    setMessage('Saved for this preview. Scores are pending.')
    if(event.nativeEvent.submitter?.value==='next')onNext()
  }
  return <form onSubmit={save} onInvalidCapture={e=>{const group=e.target.closest("details");if(group)setOpen(group.querySelector("strong").textContent)}} className="m07-page" style={{'--metric-color':'var(--'+section.tone+')'}}>
    <GlassCard className="daily-form">
      <div className="row"><h2 className="m07-icon-label"><Icon name={section.icon}/>{section.label}</h2><small>{formatDate(date)}</small></div>
      {section.id==='finance'&&<small>Sample opening balance ₹{sampleProfile.openingBalance.toLocaleString('en-IN')} · Goal ₹{sampleProfile.savingsGoal.toLocaleString('en-IN')}</small>}
      <small className="day-help">Tap a rating again to clear it. Select ⓘ for the full scale. Faded choices are unavailable. Blue shows intensity. Arrows compare ratings with the midpoint. Tap a hexagon for details.</small>
      {section.groups.map(([title,icon,fields])=>{
        const shown=fields.filter(f=>visible(f,values))
        const count=shown.filter(f=>answered(values[f.key])&&(!f.limit||values[f.key]?.length)).length
        return <details key={title} className="m07-health-section" open={open===title}>
        <summary onClick={e=>{e.preventDefault();setOpen(open===title?'':title)}}>
          <span className="m07-section-icon"><Icon name={icon}/></span><strong>{title}</strong>
          <small className="day-count" aria-label={count+' of '+shown.length+' answered'}>{count}/{shown.length}</small>
          <span className="m07-fold-state">{open===title?'Collapse':'Expand'}<i aria-hidden="true"/></span>
        </summary>
        <div className="m07-health-content">{shown.map(f=><Input field={f} value={values[f.key]} key={f.key} change={v=>update(f.key,v)}/>)}</div>
      </details>})}
      <details className="day-results impact-panel">
        <summary>◇ Explore daily traits{section.id==='health'?' and health weights':''}</summary>
        <TraitRadar key={last} row={chartRow} links={impacts[last]} pending={pending||chartRow!==row}/>
        {section.id==='health'&&<HealthWeights/>}
      </details>
      <details className="day-results">
        <summary>Daily results · Read only</summary>
        <small>{pending?'Results are hidden while this date has unsaved changes.':row?.source==='sample'?'Sample results for this date':'Results will appear when Apex returns them.'}</small>
        <dl>{sectionScores[section.id].map(k=>{
          const unit=row?.scoreUnits?.[k]
          return <div key={k}><dt>{scoreLabel(k,unit)}</dt><dd>{pending?'—':scoreText(k,row?.scores?.[k],unit)}</dd></div>
        })}</dl>
      </details>
    </GlassCard>
    <GlassCard className="m07-save">
      <button className="daily-action m07-icon-label" disabled={!drafts[key]}><Icon name="save"/>Save this form</button>
      {next&&<button type="submit" className="day-continue" value="next" disabled={!drafts[key]}>Save and continue →</button>}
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
  const next=sections[sections.indexOf(section)+1]
  return <div className="m07-page day-v2">
    <div className="row"><small>Preview · Sample data and edits last until reload.</small><Link to={(journalOnly?'/journal':'/today')+'?live=1'}>Open live Salesforce form ↗</Link></div>
    <div className="row"><input aria-label="Record date" type="date" max={today} value={date} onChange={e=>{if(e.target.value)setParams({date:e.target.value,section:section.id})}}/>
      <Link to={'/calendar?preview=1&date='+date}>Day history ↗</Link><Link to="/progress?preview=1">Graphs ↗</Link></div>
    <div className="day-tabs" role="group" aria-label="Daily forms">{sections.map(s=><button type="button" key={s.id} style={{'--metric-color':'var(--'+s.tone+')'}} aria-pressed={section===s} onClick={()=>setParams({date,section:s.id})}><Icon name={s.icon} size={18}/>{s.label}{drafts[date+'/'+s.id]?' •':''}</button>)}</div>
    <Form key={date+section.id} section={section} date={date} next={next} onNext={()=>{
      setParams({date,section:next.id})
      document.querySelector('.day-tabs')?.scrollIntoView?.({block:'start'})
    }}/>
  </div>
}
