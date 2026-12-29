import React, { useCallback, useState, useEffect, useId } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../common/Icon'
import {activityVisual,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import { api, keyOf, nameOf } from '../../services/mark07Api'
import { useRemote } from '../../hooks/useRemote'
import { Remote, ScoreList, number, formatDate } from './Common'
import { groups, ratings, decodeFeeling } from './recordModel'
import DailyScoreboard from './DailyScoreboard'
import { activeSkillsOnly,readableConfigName,trendModel } from './viewModel'
import { dateKey, localDay, monthDates, shift } from '../dashboard/dates'

const metricNames = { life:'Life',health:'Health',career:'Career',happiness:'Happiness',mental:'Mental',creativity:'Creativity',execution:'Execution',consistency:'Consistency',xp:'XP' }
const canonical = { ECONOMIC:'Economic',CONTROL:'Self-control',PERSONALITY:'Personality',SPIRITUALITY:'Spirituality',MPDS:'Bad habit control',DISCIPLINE:'Discipline',COVERAGE:'Coverage' }

function HistorySection({title,icon,tone,children}){
  return <section className="m07-history-section" data-section={tone}><h3 className="m07-icon-label"><span className="symbol"><Icon name={icon}/></span>{title}</h3>{children}</section>
}
function HistoryValues({items}){
  return <div className="m07-history-values">{items.map(([label,value,icon,tone],i)=><div key={label+'-'+i} className="m07-history-value"><span className="m07-icon-label">{icon&&<Icon name={icon} size={17}/>} {label}</span><strong data-tone={tone}>{value}</strong></div>)}</div>
}
export function RecordedDay({d}){
  const inputs=d.inputs||{}
  const feeling=decodeFeeling(inputs.feeling)
  const ratingItems=ratings.filter(([k])=>inputs.ratings?.[k]!=null).map(([k,label,negative])=>{
    const value=inputs.ratings[k],quality=negative?6-value:value
    return [label,value+'/5',activityVisual(k,'rating').icon,quality>=4?'good':quality<=2?'bad':'mid']
  })
  return <>
    <HistorySection title="Reflection" icon="journal" tone="reflection">
      <div className="m07-history-mode"><strong>{feeling.mode||'No day mode recorded'}</strong>{feeling.friction.map(v=><span key={v}>{v}</span>)}</div>
      {feeling.legacy&&<p>{feeling.legacy}</p>}
      <div className="m07-history-notes"><div><h4>How was the day?</h4><p>{inputs.thoughts||'No thoughts recorded.'}</p></div><div><h4>What’s next?</h4><p>{inputs.journal||'No journal entry.'}</p></div></div>
      {!!inputs.tags?.length&&<div className="m07-history-mode">{inputs.tags.map(k=><span key={k}>{readableConfigName(k,d.configuration?.items)}</span>)}</div>}
      <details><summary>Life in control & emotional ratings</summary><HistoryValues items={[[ 'Full effort',inputs.effort||'—','shield'],['Expected result',inputs.expected||'—','target'],['Response',inputs.response||'—','brain'],['Time in thoughts',number(inputs.thoughtMinutes,' min'),'clock'],...ratingItems]}/></details>
    </HistorySection>
    <HistorySection title="Health & daily activities" icon="health" tone="health">
      <HistoryValues items={[[ 'Sleep duration',number(inputs.sleepHours,' h'),'moon']]}/>
      <div className="m07-history-groups">{groups.map(([title,,items])=><details key={title}><summary>{title}</summary><HistoryValues items={items.map(([k,label])=>[label,inputs.exempt?.includes(k)?'N/A':number(inputs.actions?.[k],'%'),activityVisual(k).icon,inputs.actions?.[k]===100?'good':inputs.actions?.[k]===0?'bad':inputs.actions?.[k]===50?'mid':undefined])}/></details>)}</div>
      {!!Object.keys(inputs.practice||{}).length&&<details><summary>Skill practice</summary><HistoryValues items={Object.entries(inputs.practice).map(([key,v])=>[readableConfigName(key,d.configuration?.items),number(v,' min'),'skills'])}/></details>}
    </HistorySection>
    <HistorySection title="Daily scores" icon="rewards" tone="scores"><strong className="m07-xp-chip"><Icon name="bolt"/>{number(d.scores?.xp,' XP')}</strong><ScoreList scores={d.scores?.scores} showMeters={false}/></HistorySection>
    {!!d.completedTasks?.length&&<HistorySection title="Tasks on the day" icon="tasks" tone="tasks"><HistoryValues items={d.completedTasks.map(t=>[t.name,t.completed?'Completed':'Not completed','tasks',t.completed?'good':'mid'])}/></HistorySection>}
  </>
}
function DayDetails({ day, today }) {
  const load=useCallback(async signal=>{
    const d=await api.daily(day,signal)
    const items=d.configuration?.items||[]
    const keys=[...(d.inputs?.tags||[]),...Object.keys(d.inputs?.practice||{})]
    if(!keys.some(k=>!items.some(c=>keyOf(c)===k)))return d
    try {return {...d,configuration:{...d.configuration,items:await api.config(signal)}}}
    catch(error){if(signal.aborted)throw error;return d}
  },[day])
  const resource=useRemote(load,day)
  return <Remote resource={resource}>{d=><GlassCard className="m07-day-detail">
    <div className="row m07-selected-date"><div><small>Selected date</small><h2>{formatDate(day)}</h2></div>{day===today&&<Link to="/today">Edit today’s day ↗</Link>}</div>
    {d.exists?<RecordedDay d={d}/>:<p>No record on this date.</p>}
  </GlassCard>}</Remote>
}

export function Calendar({today}) {
  const [params,setParams]=useSearchParams()
  const now=localDay(today,new Date())
  const detail=params.get('date')
  const date=localDay(params.get('cursor')||detail,now)
  const selected=detail&&dateKey(localDay(detail,now))===detail?detail:null
  const [view,setView]=useState('Month')
  const browse=d=>setParams({cursor:dateKey(d)},{replace:true})
  const open=d=>setParams({cursor:dateKey(d),date:dateKey(d)})
  const back=()=>setParams({cursor:selected||dateKey(date)},{replace:true})
  return <div className="insights calendar m07-calendar-single">
    {selected?<><button className="m07-back-calendar" onClick={back}>← Back to calendar</button>{selected<=today?<DayDetails day={selected} today={today}/>:<GlassCard><h2>{formatDate(selected)}</h2><p>Future date. Daily records can only be saved for today or past dates.</p><Link to={'/tasks?date='+selected}>Plan a task ↗</Link></GlassCard>}</>:<CalendarGrid today={today} date={date} now={now} view={view} setView={setView} browse={browse} open={open}/>}
  </div>
}
function CalendarGrid({today,date,now,view,setView,browse,open}){
  const first=new Date(date.getFullYear(),date.getMonth(),1),last=new Date(date.getFullYear(),date.getMonth()+1,0)
  const monday=shift(date,-((date.getDay()+6)%7))
  const days=view==='Month'?monthDates(date):view==='Week'?Array.from({length:7},(_,i)=>shift(monday,i)):[date]
  const from=dateKey(view==='Month'?first:view==='Week'?monday:date)
  const end=dateKey(view==='Month'?last:view==='Week'?shift(monday,6):date)
  const to=end>today?today:end
  const load=useCallback(signal=>from>to?Promise.resolve({days:[]}):api.calendar(from,to,signal),[from,to])
  const resource=useRemote(load,from+':'+to)
  const move=delta=>browse(view==='Month'?new Date(date.getFullYear(),date.getMonth()+delta,1):shift(date,delta*(view==='Week'?7:1)))
  return <GlassCard className="m07-calendar-grid"><div className="row calendar-controls"><button aria-label="Previous period" onClick={()=>move(-1)}>‹</button>
    <h2>{view==='Day'?formatDate(dateKey(date)):date.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><button aria-label="Next period" onClick={()=>move(1)}>›</button>
    <button onClick={()=>browse(now)}>Today</button><select value={view} aria-label="Calendar view" onChange={e=>setView(e.target.value)}>{['Month','Week','Day'].map(v=><option key={v}>{v}</option>)}</select></div>
    <Remote resource={resource}>{data=><><div className={'dates'+(view==='Day'?' m07-calendar-day':'')}>
      {view!=='Day'&&['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><small key={d}>{d}</small>)}
      {days.map((d,i)=>{if(!d)return <span key={'empty'+i}/>;const k=dateKey(d),row=data.days.find(x=>x.date===k),status=k>today?'future':row?'recorded':'missing'
        return <button key={k} data-date-status={status} aria-current={k===today?'date':undefined} onClick={()=>open(d)} aria-label={k+' '+status}>{view==='Day'?formatDate(k):d.getDate()}<i className={row?'achieved':status==='future'?'future':'missing'}/><small className="m07-date-caption">{status==='recorded'?'Recorded':status==='future'?'Future':'No data'}</small></button>})}
      </div><div className="legend"><small><i className="achieved"/> Recorded</small><small><i className="missing"/> No data</small><small><i className="future"/> Future</small></div></>}</Remote>
  </GlassCard>
}

// Gaps remain gaps; no invented zero values for missing dates.
export function TrendChart({points,from,to,label,unit,ceiling,color}){
  const uid=useId()
  const [hover,setHover]=useState(null)
  const {clean,segments,average,change}=trendModel(points,from,to)
  const first=clean[0],last=clean.at(-1)
  const max=Math.max(ceiling||1,...clean.map(p=>p.value))
  const span=first&&last?Math.max(1,Date.parse(last.date)-Date.parse(first.date)):1
  const x=date=>clean.length===1?300:12+((Date.parse(date)-Date.parse(first.date))/span)*576
  const y=v=>158-v/max*140
  // Lines only join consecutive recorded dates; straight segments are faithful to actual measurements.
  const path=group=>group.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' ')
  const focus=clean.find(p=>p.date===hover)||last
  const delta=change==null?'—':(change>0?'+':'')+number(change,unit==='%'?' pp':unit)
  return <div className="m07-chart" style={{'--metric-color':'var(--'+(color||'accent')+')'}}>
    <h3 className="m07-trend-title">{label}</h3>
    {!first?<p>No scored entries for this period.</p>:<>
      <div className="m07-trend-stats"><div><small>Latest</small><strong>{number(last.value,unit)}</strong></div><div><small>Recorded average</small><strong>{number(average,unit)}</strong></div><div><small>Change since first record</small><strong>{delta}</strong></div></div>
      <div className="m07-trend-readout" aria-live="polite"><span>{formatDate(focus.date)}</span><strong>{number(focus.value,unit)}</strong></div>
      <div className="m07-trend-frame"><div className="m07-trend-axis" aria-hidden="true">{[1,.5,0].map(n=><small key={n}>{number(max*n)}</small>)}</div>
      <svg className="m07-trend-plot" viewBox="0 0 600 174" role="group" aria-label={label+' trend: recorded dates only'} preserveAspectRatio="none" onPointerLeave={()=>setHover(null)}>
        <defs><linearGradient id={uid} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--metric-color)" stopOpacity=".24"/><stop offset="100%" stopColor="var(--metric-color)" stopOpacity=".025"/></linearGradient></defs>
        {segments.filter(g=>g.length>1).map(g=><g key={g[0].date}><path d={path(g)+' L'+x(g.at(-1).date)+' 158 L'+x(g[0].date)+' 158 Z'} fill={'url(#'+uid+')'}/><path d={path(g)} fill="none" stroke="var(--metric-color)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></g>)}
        {clean.map(p=><g key={p.date}><circle cx={x(p.date)} cy={y(p.value)} r={focus.date===p.date?5:3.5} fill="var(--metric-color)" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none"/><circle cx={x(p.date)} cy={y(p.value)} r="11" fill="transparent" tabIndex={0} role="img" aria-label={formatDate(p.date)+' · '+number(p.value,unit)} onPointerEnter={()=>setHover(p.date)} onFocus={()=>setHover(p.date)} onBlur={()=>setHover(null)}><title>{formatDate(p.date)} · {number(p.value,unit)}</title></circle></g>)}
      </svg></div>
      <div className="row m07-trend-dates"><small>{formatDate(first.date)}</small>{first.date!==last.date&&<small>{formatDate(last.date)}</small>}</div>
      <small className="m07-trend-period">{clean.length} recorded {clean.length===1?'day':'days'} · {formatDate(from)} – {formatDate(to)} · gaps are not filled</small>
      <details><summary>Daily values</summary>{clean.map(p=><div className="row daily-detail" key={p.date}>{formatDate(p.date)}<strong>{number(p.value,unit)}</strong></div>)}</details>
    </>}
  </div>
}

function ProgressView({today, finance=false}) {
  const [range,setRange]=useState(30)
  const [metric,setMetric]=useState(finance?'ECONOMIC':'life')
  const [skill,setSkill]=useState('')
  const [kind,setKind]=useState('minutes')
  const [scoreDate,setScoreDate]=useState(today)
  const subject=skill|| (Object.hasOwn(canonical,metric)?metric:null)
  const actualRange=subject?Math.min(range,31):range
  const from=dateKey(shift(localDay(today,new Date()),-(actualRange-1)))
  const load=useCallback(signal=>api.progress(from,today,subject,signal),[from,today,subject])
  const resource=useRemote(load,from+':'+today+':'+subject)
  const skills=useRemote(api.skills)
  const activeSkills=activeSkillsOnly(skills.data)
  useEffect(()=>{if(skills.data&&skill&&!activeSkills.some(s=>keyOf(s)===skill))setSkill('')},[skills.data,skill])
  return <div className="m07-page">
    <GlassCard><div className="row"><h2>{finance?'Economic tracking':'Progress over time'}</h2><select aria-label="Period" value={range} onChange={e=>setRange(Number(e.target.value))}>{[7,30,90,365].map(n=><option value={n} key={n}>{n} days</option>)}</select></div>
      {finance?<p>Economic score and daily habits from Salesforce. No separate income, spending or account balance is stored.</p>:<div className="library-tools">
        <select aria-label="Score" value={metric} onChange={e=>{setMetric(e.target.value);setSkill('')}}>{Object.entries({...metricNames,...canonical}).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>
        <select aria-label="Individual skill" value={skill} onChange={e=>setSkill(e.target.value)}><option value="">Character score</option>{activeSkills.map(s=><option value={keyOf(s)} key={keyOf(s)}>{nameOf(s)}</option>)}</select>
        {skill&&<select aria-label="Skill measure" value={kind} onChange={e=>setKind(e.target.value)}><option value="minutes">Practice minutes</option><option value="skillXP">Skill XP</option></select>}
      </div>}
      {subject&&range>31&&<small>Individual series use a maximum of 31 days.</small>}
      <Remote resource={resource}>{data=><TrendChart from={data.from} to={data.to} points={(subject?data.series||[]:data.days||[]).map(p=>({date:p.date,value:subject?(skill?p[kind]:p.score):p[metric]}))} label={skill?nameOf(activeSkills.find(s=>keyOf(s)===skill)||{key:skill}) : canonical[metric]||metricNames[metric]} unit={skill?(kind==='minutes'?' min':' XP'):metric==='xp'?' XP':'%'} ceiling={skill||metric==='xp'?1:100} color={scoreVisual(skill?activeSkills.find(s=>keyOf(s)===skill)?.Category__c:metric).color}/>}</Remote>
    </GlassCard>
    {!finance&&<DailyScoreboard date={scoreDate} onDateChange={setScoreDate} maxDate={today}/>}
  </div>
}

export const Progress=props=><ProgressView {...props}/>
export const Finance=props=><ProgressView {...props} finance/>

export { default as Rewards } from './Rewards'
