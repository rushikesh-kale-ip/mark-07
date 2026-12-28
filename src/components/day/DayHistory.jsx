import React,{useState} from 'react'
import {Link,useSearchParams} from 'react-router'
import {dateKey,localDay,monthDates} from '../dashboard/dates'
import GlassCard from '../common/GlassCard'
import {formatDate,Choice} from '../live/Common'
import {sections,fieldsFor} from './fields'
import {useDayPreview} from './Preview'
import {optionText,ratingText,scoreLabel,scoreText} from './presentation'
import {TraitRadar,HealthWeights} from './Impact.jsx'
import {sampleProfile} from './sampleHistory'

const currency=n=>n==null?'—':n.toLocaleString('en-IN',{style:'currency',currency:'INR'})
function display(field,value){
  if(Array.isArray(value))return value.map(optionText).join(', ')||'None selected'
  if(field.type==='money')return currency(value)
  if(field.type==='rating')return ratingText(field,value)
  return field.type==='select'?optionText(value):String(value)
}
function exportHistory(rows){
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:2,preview:true,profile:sampleProfile,history:rows},null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url
  link.download='MARK07-preview-history.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Day({row}){
  return <GlassCard className="m07-day-detail">
    <h2>{formatDate(row.date)}</h2>
    <TraitRadar row={row}/>
    {sections.map(section=>{
      const values=row.inputs[section.id]
      return values&&<section key={section.id} className="m07-history-section" data-section={section.id==='reflection'?'reflection':section.id==='health'?'health':'scores'}>
        <div className="row"><h3>{section.label}</h3><Link to={'/today?date='+row.date+'&section='+section.id}>Edit ↗</Link></div>
        <div className="m07-history-values">{fieldsFor(section).filter(f=>values[f.key]!=null).map(f=><div className="m07-history-value" key={f.key}><small>{f.label}</small><strong>{display(f,values[f.key])}</strong></div>)}</div>
      </section>
    })}
    <section className="m07-history-section" data-section="scores"><h3>Daily scores</h3>
      {Object.keys(row.scores).length?<div className="m07-history-values">{Object.entries(row.scores).map(([k,v])=><div key={k} className="m07-history-value"><small>{scoreLabel(k,row.scoreUnits?.[k])}</small><strong>{scoreText(k,v,row.scoreUnits?.[k])}</strong></div>)}</div>:<small>Waiting for Apex scores</small>}
    </section>
    {['achievements','completedTasks'].map(k=><section key={k} className="m07-history-section" data-section="tasks"><h3>{k==='achievements'?'Achievements unlocked':'Completed tasks'}</h3>
      {row[k].length?<ul>{row[k].map((text,i)=><li key={i}>{text}</li>)}</ul>:<small>None recorded</small>}</section>)}
  </GlassCard>
}
function Calendar({rows,today}){
  const [params,setParams]=useSearchParams()
  const selected=params.get('date')
  const date=localDay(selected)||localDay(params.get('cursor'))||localDay(today)
  const move=n=>setParams({preview:'1',cursor:dateKey(new Date(date.getFullYear(),date.getMonth()+n,1))})
  const row=rows.find(r=>r.date===selected)
  if(localDay(selected))return <>
    <button className="m07-back-calendar" onClick={()=>setParams({preview:'1',cursor:selected})}>← Back to calendar</button>
    {row?<Day row={row}/>:<GlassCard><h2>{formatDate(selected)}</h2><p>No preview record.</p>{selected<=today&&<Link to={'/today?date='+selected}>Add entry ↗</Link>}</GlassCard>}
  </>
  return <div className="calendar m07-calendar-single"><GlassCard className="m07-calendar-grid">
    <div className="row calendar-controls"><button aria-label="Previous month" onClick={()=>move(-1)}>‹</button>
      <h2>{date.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><button aria-label="Next month" onClick={()=>move(1)}>›</button>
      <button onClick={()=>setParams({preview:'1'})}>Today</button></div>
    <div className="dates">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><small key={d}>{d}</small>)}
      {monthDates(date).map((d,i)=>{
        if(!d)return <span key={i}/>
        const key=dateKey(d),recorded=rows.some(r=>r.date===key)
        return <button key={key} disabled={key>today} data-date-status={recorded?'recorded':key>today?'future':'missing'} aria-current={key===today?'date':undefined} aria-label={key+(recorded?' recorded':'')} onClick={()=>setParams({preview:'1',date:key})}>{d.getDate()}<i className={recorded?'achieved':'missing'}/></button>
      })}</div>
  </GlassCard></div>
}
const purple='#7342b9',blue='#185bb5',red='#b52e4f',green='#08734f',gold='#ab7700',black='#162131',cyan='#117d9c',pink='#ad428a'
// Each series points to a response field. No client-side score or money formulas.
const charts={
  Sleep:[['Quality','health.sleepQuality',purple],['Wake time','series.wakeTime',gold],['Bedtime','series.bedtime',blue],['Morning energy','health.morningEnergy',red],['Sleep score','scores.sleep',black]],
  Hygiene:[['Hygiene score','scores.hygiene',blue]],
  Nutrition:[['Avoiding foods I planned to limit','health.badFood',red],['Meal quality','health.goodFood',green],['Water','health.water',blue],['Nutrition score','scores.nutrition',purple]],
  Activity:[['Gym','health.gym',black],['Pranayama','health.pranayama',green],['Yoga','health.yoga',purple],['Surya Namaskar','health.surya',gold],['Cardio','health.cardio',red],['Meditation','health.meditation',cyan],['Activity score','scores.activity',pink]],
  Career:[['Office experience','career.office',blue],['Independent study','career.grind',green],['Side project','career.sideHustle',gold],['Career score','scores.career',purple]],
  Wellness:[['Creative learning','wellness.creative',pink],['Skill learning','wellness.learning',blue],['Entertainment','wellness.entertainment',gold],['Spirituality','wellness.spiritual',purple],['Habit control (MPDS)','wellness.mpds',red],['Switching','wellness.switching',green],['Time management','wellness.timeManagement',cyan],['Wellness score','scores.wellness',black]],
  Mental:[['Emotion balance','series.emotion',purple],['Emotional intensity','mental.emotionIntensity',blue],['Thought burden','series.thoughts',red],['Thought intensity','mental.thoughtIntensity',gold],['Negative behaviours','series.negative',pink],['Good feelings','mental.goodFeeling',green],['Bad feelings','mental.badFeeling',red],['Mental score','scores.mental',black]],
  Savings:[['Amount saved','finance.saved',green],['Allocated savings','series.allocated',blue],['Balance','series.balance',purple],['Economic score','scores.economic',gold]],
  Reflection:[['Effort','reflection.effort',green],['Expected result','reflection.outcome',blue],['Reaction','reflection.reaction',purple],['Life in control','scores.control',black]],
  Training:[['Strength','scores.strength',black],['Endurance','scores.endurance',green],['Stamina','scores.stamina',blue],['Flexibility','scores.flexibility',gold],['Mobility','scores.mobility',cyan],['Energy','scores.energy',pink],['Focus','scores.focus',purple],['Willpower','scores.willpower',red]],
  Behaviour:[['Happiness','scores.happiness',gold],['Consistency','scores.consistency',blue],['Self-control','scores.selfControl',purple],['Comfort zone','scores.comfortZone',cyan],['Discipline','scores.discipline',green],['Execution','scores.execution',black]],
  Overview:[['Life','scores.life',purple],['Physical health','scores.health',green],['Endurance','scores.endurance',blue],['Focus','scores.focus',red],['Intellectual practice','scores.intelligence',cyan],['Recovery support','scores.recovery',green],['Work strain','scores.workStrain',red],['Form coverage','scores.coverage',blue],['Daily XP','scores.xp',gold]]
}
const fieldsForGroup=new Map(sections.flatMap(s=>fieldsFor(s).map(f=>[s.id+'.'+f.key,f])))
function Plot({rows,definition:[label,path,color]}){
  const [group,key]=path.split('.')
  const cash=['saved','allocated','balance'].includes(key)
  const time=['bedtime','wakeTime'].includes(key)
  const score=group==='scores'
  const units=new Set(rows.filter(r=>Number.isFinite(r.scores?.[key])).map(r=>r.scoreUnits?.[key]??'score'))
  const unit=units.size===1&&units.has('ratio')?'ratio':'score'
  const pct=['effort','outcome'].includes(key)
  const field=fieldsForGroup.get(path)
  const title=score?scoreLabel(key,unit):field?.label||label
  const values=rows.map(r=>{
    const raw=(r.inputs[group]||r[group])?.[key]
    const u=r.scoreUnits?.[key]
    // When units differ across dates, scale the plot only. Keep the original unit in the tooltip.
    const value=score&&unit==='score'&&u==='ratio'&&Number.isFinite(raw)?raw*100:raw
    return {date:r.date,value,raw,unit:u,clock:r.inputs.health?.[key]}
  })
  const nums=values.map(p=>p.value).filter(Number.isFinite)
  const show=p=>time?p.clock:cash?currency(p.value):score?scoreText(key,p.raw,p.unit):
    pct?p.value+'%':field?.type==='rating'||key==='emotion'?p.value+' / 5':p.value+' pts'
  // Scale supplied values into pixels. Missing days break the line.
  const lo=cash||time?Math.min(...nums):0
  const hi=cash||time?Math.max(...nums):Math.max(score&&unit==='ratio'?1:pct||score?100:5,...nums)
  const first=Date.parse(rows[0].date),span=Date.parse(rows.at(-1).date)-first
  const x=p=>span?10+260*(Date.parse(p.date)-first)/span:140
  const y=p=>hi===lo?42:74-64*(p.value-lo)/(hi-lo)
  return <div className="day-plot"><strong style={{color}}>{title}</strong>
    {nums.length?<><svg viewBox="0 0 280 86" role="img" aria-label={title}>
      <path d="M10 10H270M10 42H270M10 74H270" stroke="#dee6f1" fill="none"/>
      {values.map((p,i)=>{
        const prev=values[i-1]
        if(!Number.isFinite(p.value))return null
        return <g key={p.date}>{Number.isFinite(prev?.value)&&Date.parse(p.date)-Date.parse(prev.date)===86400000&&<line x1={x(prev)} y1={y(prev)} x2={x(p)} y2={y(p)} stroke={color} strokeWidth="2"/>}
          <circle cx={x(p)} cy={y(p)} r="4" fill={color}><title>{formatDate(p.date)+' · '+show(p)}</title></circle></g>
      })}</svg><div className="day-values">{values.map(p=><small key={p.date}>{p.date.slice(5)}<br/>{Number.isFinite(p.value)?show(p):p.raw==='NA'?'N/A':'—'}</small>)}</div></>:<p>Awaiting data</p>}
  </div>
}
function Graphs({rows}){
  const [chart,setChart]=useState('Sleep')
  const [date,setDate]=useState('')
  const snapshot=rows.find(r=>r.date===date)||rows.filter(r=>Object.keys(r.scores).length).at(-1)||rows.at(-1)
  return <GlassCard className="daily-form">
    <Choice label="Trait chart date" value={snapshot?.date} values={rows.map(r=>[r.date,formatDate(r.date)])} onChange={setDate} blank={null}/>
    <TraitRadar row={snapshot} key={snapshot?.date}/>
    {['Sleep','Nutrition','Activity','Hygiene'].includes(chart)&&<HealthWeights/>}
    <Choice label="Daily graphs" values={Object.keys(charts)} value={chart} onChange={setChart} blank={null}/>
    <div className="day-plots">{charts[chart].map(def=><Plot rows={rows} definition={def} key={def[1]}/>)}</div>
    {chart==='Savings'&&<><h3>Money history</h3><div className="day-money"><table><thead><tr><th>Date</th><th>Saved</th><th>Allocated</th><th>Balance</th><th/></tr></thead><tbody>
      {rows.map(r=><tr key={r.date}><td>{formatDate(r.date)}</td><td>{currency(r.inputs.finance?.saved)}</td><td>{currency(r.series.allocated)}</td><td>{currency(r.series.balance)}</td><td><Link to={'/today?section=finance&date='+r.date}>Edit</Link></td></tr>)}
    </tbody></table></div><small>Allocated balances are sample values. Apex recalculation is pending.</small></>}
  </GlassCard>
}
export default function DayHistory({today,graphs}){
  const {rows}=useDayPreview()
  return <div className="m07-page day-v2">
    <div className="row"><small>Preview · Sample data only. Export includes saved edits and private notes.</small><Link to={graphs?'/progress':'/calendar'}>Live Salesforce view ↗</Link></div>
    <div className="reading-actions"><Link to="/today">Daily forms</Link><Link to={graphs?'/calendar?preview=1':'/progress?preview=1'}>{graphs?'Calendar':'Graphs'}</Link>
      <button type="button" onClick={()=>exportHistory(rows)}>Export preview history</button></div>
    {graphs?<Graphs rows={rows}/>:<Calendar rows={rows} today={today}/>}
  </div>
}
