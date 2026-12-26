import React, { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { api, keyOf, nameOf } from '../../services/mark07Api'
import { useRemote } from '../../hooks/useRemote'
import { Remote, ScoreList, number, formatDate } from './Common'
import { dateKey, localDay, monthDates, shift } from '../dashboard/dates'

const metricNames = { life:'Life',health:'Health',career:'Career',happiness:'Happiness',mental:'Mental',creativity:'Creativity',execution:'Execution',consistency:'Consistency',xp:'XP' }
const canonical = { ECONOMIC:'Economic',CONTROL:'Self-control',PERSONALITY:'Personality',SPIRITUALITY:'Spirituality',MPDS:'Bad habit control',DISCIPLINE:'Discipline',COVERAGE:'Coverage' }

function DayDetails({ day, today }) {
  const load=useCallback(signal=>api.daily(day,signal),[day])
  const resource=useRemote(load,day)
  return <Remote resource={resource}>{d=><GlassCard className="m07-day-detail">
    <div className="row"><h2>{formatDate(day)}</h2>{day===today&&<Link to="/today">Edit today ↗</Link>}</div>
    {!d.exists?<p>No record on this date.</p>:<>
      <p>{d.inputs?.mode||'Normal'} · {number(d.scores?.xp)} XP</p><ScoreList scores={d.scores?.scores}/>
      <h3>Health & activity</h3>
      <div className="m07-score-grid">{[['Sleep hours',d.inputs?.sleepHours],['Steps',d.inputs?.steps],['Work min',d.inputs?.workMinutes],['Thought min',d.inputs?.thoughtMinutes]].map(([title,v])=><div key={title}><small>{title}</small><strong>{number(v)}</strong></div>)}</div>
      <details><summary>Daily actions & ratings</summary>{Object.entries(d.inputs?.actions||{}).map(([k,v])=><div className="row daily-detail" key={k}>{k.replace(/^routine-/,'').replaceAll('-',' ')}<strong>{number(v,'%')}</strong></div>)}
        {Object.entries(d.inputs?.ratings||{}).map(([k,v])=><div className="row daily-detail" key={k}>{k.replaceAll('-',' ')}<strong>{v}/5</strong></div>)}</details>
      <h3>Skill practice</h3>{Object.entries(d.inputs?.practice||{}).map(([key,v])=><div key={key} className="row daily-detail"><span>{d.configuration?.items?.find(c=>keyOf(c)===key)?.Name||key}</span><strong>{v} min</strong></div>)}
      {!Object.keys(d.inputs?.practice||{}).length&&<small>No practice logged.</small>}
      <h3>Tasks on the day</h3>{d.completedTasks?.map(t=><div className="row daily-detail" key={t.key}><span>{t.name}</span><small>{t.completed?'Completed':'Not completed'}</small></div>)}
      {!d.completedTasks?.length&&<small>No task history.</small>}
      <h3>Reflection</h3><strong>{d.inputs?.feeling||'No feeling recorded'}</strong>
      <p>{d.inputs?.thoughts}</p><p>{d.inputs?.journal||'No journal entry.'}</p>
      <small>{d.inputs?.tags?.map(k=>d.configuration?.items?.find(c=>keyOf(c)===k)?.Name||k).join(' · ')}</small>
    </>}
    <Link to={'/tasks?date='+day}>Tasks for this day ↗</Link>
  </GlassCard>}</Remote>
}

export function Calendar({ today }) {
  const [params,setParams]=useSearchParams()
  const now=localDay(today,new Date())
  const date=localDay(params.get('date'),now)
  const [view,setView]=useState('Month')
  const selected=dateKey(date)
  const first=new Date(date.getFullYear(),date.getMonth(),1), last=new Date(date.getFullYear(),date.getMonth()+1,0)
  const monday=shift(date,-((date.getDay()+6)%7))
  const days=view==='Month'?monthDates(date):Array.from({length:7},(_,i)=>shift(monday,i))
  const from=dateKey(view==='Month'?first:monday)
  const end=dateKey(view==='Month'?last:shift(monday,6))
  const to=end>today?today:end
  const load=useCallback(signal=>from>to?Promise.resolve({days:[]}):api.calendar(from,to,signal),[from,to])
  const resource=useRemote(load,from+':'+to)
  const select=d=>setParams({date:dateKey(d)},{replace:true})
  const move=delta=>select(view==='Month'?new Date(date.getFullYear(),date.getMonth()+delta,1):shift(date,delta*(view==='Week'?7:1)))
  return <div className="insights calendar">
    <GlassCard><div className="row calendar-controls"><button aria-label="Previous period" onClick={()=>move(-1)}>‹</button>
      <h2>{date.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><button aria-label="Next period" onClick={()=>move(1)}>›</button>
      <button onClick={()=>select(now)}>Today</button><select value={view} aria-label="Calendar view" onChange={e=>setView(e.target.value)}>{['Month','Week','Day'].map(v=><option key={v}>{v}</option>)}</select></div>
      <Remote resource={resource}>{data=><>{view!=='Day'&&<div className="dates">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><small key={d}>{d}</small>)}
        {days.map((d,i)=>{if(!d)return <span key={'empty'+i}/>;const k=dateKey(d),row=data.days.find(x=>x.date===k)
          return <button key={k} aria-pressed={k===selected} aria-current={k===today?'date':undefined} onClick={()=>select(d)}
            aria-label={k+(row?' recorded':' no record')}>{d.getDate()}<i className={row?'achieved':'missing'}/></button>})}
      </div>}<div className="legend"><small><i className="achieved"/> Recorded</small><small><i className="missing"/> No data</small></div></>}</Remote>
    </GlassCard>
    {selected<=today?<DayDetails day={selected} today={today}/>:<GlassCard><h2>{formatDate(selected)}</h2><p>Future date. Daily records can only be saved for today or past dates.</p><Link to={'/tasks?date='+selected}>Plan a task ↗</Link></GlassCard>}
  </div>
}

// Gaps remain gaps; no invented zero values for missing dates.
export function TrendChart({ points, from, to, label, unit, ceiling }) {
  const days=Math.max(1,Math.round((Date.parse(to)-Date.parse(from))/86400000))
  const clean=points.filter(p=>p.value!=null&&Number.isFinite(Number(p.value)))
  const max=Math.max(ceiling||1,...clean.map(p=>Number(p.value)))
  const x=date=>25+((Date.parse(date)-Date.parse(from))/86400000/days)*650
  const y=v=>170-Number(v)/max*145
  const lines=[]
  for(let i=1;i<clean.length;i++)if(Date.parse(clean[i].date)-Date.parse(clean[i-1].date)===86400000)lines.push([clean[i-1],clean[i]])
  return <div className="m07-chart"><h3>{label}</h3>
    {!clean.length?<p>No scored entries for this period.</p>:<>
      <svg viewBox="0 0 700 205" role="img" aria-label={label+' trend'} preserveAspectRatio="none">
        {[0,.25,.5,.75,1].map(n=><g key={n}><line x1="25" x2="675" y1={170-n*145} y2={170-n*145} stroke="var(--rule)"/><text x="3" y={174-n*145} fill="var(--sub)" fontSize="10">{Math.round(max*n)}</text></g>)}
        {lines.map(([a,b])=><line key={b.date} x1={x(a.date)} y1={y(a.value)} x2={x(b.date)} y2={y(b.value)} stroke="var(--accent)" strokeWidth="3" strokeLinecap="round"/>)}
        {clean.map(p=><circle key={p.date} cx={x(p.date)} cy={y(p.value)} r="4" fill="var(--accent)"><title>{p.date} · {p.value}{unit}</title></circle>)}
      </svg>
      <div className="row"><small>{formatDate(from)}</small><small>{formatDate(to)}</small></div>
      <div className="row daily-detail"><span>Last recorded · {formatDate(clean.at(-1).date)}</span><strong>{number(clean.at(-1).value,unit)}</strong></div>
      <details><summary>Daily values</summary>{clean.map(p=><div className="row daily-detail" key={p.date}>{formatDate(p.date)}<strong>{number(p.value,unit)}</strong></div>)}</details>
    </>}
  </div>
}

function ProgressView({today, finance=false}) {
  const [range,setRange]=useState(30)
  const [metric,setMetric]=useState(finance?'ECONOMIC':'life')
  const [skill,setSkill]=useState('')
  const [kind,setKind]=useState('minutes')
  const subject=skill|| (Object.hasOwn(canonical,metric)?metric:null)
  const actualRange=subject?Math.min(range,31):range
  const from=dateKey(shift(localDay(today,new Date()),-(actualRange-1)))
  const load=useCallback(signal=>api.progress(from,today,subject,signal),[from,today,subject])
  const resource=useRemote(load,from+':'+today+':'+subject)
  const skills=useRemote(api.skills)
  return <div className="m07-page">
    <GlassCard><div className="row"><h2>{finance?'Economic tracking':'Progress over time'}</h2><select aria-label="Period" value={range} onChange={e=>setRange(Number(e.target.value))}>{[7,30,90,365].map(n=><option value={n} key={n}>{n} days</option>)}</select></div>
      {finance?<p>Economic score and daily habits from Salesforce. No separate income, spending or account balance is stored.</p>:<div className="library-tools">
        <select aria-label="Score" value={metric} onChange={e=>{setMetric(e.target.value);setSkill('')}}>{Object.entries({...metricNames,...canonical}).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select>
        <select aria-label="Individual skill" value={skill} onChange={e=>setSkill(e.target.value)}><option value="">Character score</option>{skills.data?.map(s=><option value={keyOf(s)} key={keyOf(s)}>{nameOf(s)}</option>)}</select>
        {skill&&<select aria-label="Skill measure" value={kind} onChange={e=>setKind(e.target.value)}><option value="minutes">Practice minutes</option><option value="skillXP">Skill XP</option></select>}
      </div>}
      {subject&&range>31&&<small>Individual series use a maximum of 31 days.</small>}
      <Remote resource={resource}>{data=><TrendChart from={data.from} to={data.to} points={(subject?data.series||[]:data.days||[]).map(p=>({date:p.date,value:subject?(skill?p[kind]:p.score):p[metric]}))} label={skill?nameOf(skills.data?.find(s=>keyOf(s)===skill)||{key:skill}) : canonical[metric]||metricNames[metric]} unit={skill?(kind==='minutes'?' min':' XP'):metric==='xp'?' XP':'%'} ceiling={skill||metric==='xp'?1:100}/>}</Remote>
    </GlassCard>
    {!finance&&<Remote resource={resource}>{data=><GlassCard><div className="row"><h2>Development & mastery</h2><Link to="/skills">Skills ↗</Link></div>
      {data.progression?.map(p=><div key={keyOf(p)} className="m07-list-row"><div className="row"><strong>{p.Scope__c==='Skill'?nameOf(skills.data?.find(s=>keyOf(s)===p.Subject_Key__c)||{key:p.Subject_Key__c}):p.Subject_Key__c}</strong><small>{number(p.Total_XP__c)} XP</small></div>
      <small>Level {p.Level__c??'—'} · {p.Mastery__c||'No mastery yet'}{p.Scope__c==='Skill'?' · '+number(p.Practice_Minutes__c,' min'):''}</small></div>)}
      {!data.progression?.length&&<p>No progression yet.</p>}</GlassCard>}</Remote>}
  </div>
}

export const Progress=props=><ProgressView {...props}/>
export const Finance=props=><ProgressView {...props} finance/>

export function Rewards({ dashboard }) {
  const resource=useRemote(api.rewards)
  const standing=dashboard?.progression
  return <div className="m07-page">
    <GlassCard><h2>{standing?.rank||'Rank'} · Level {standing?.level??'—'}</h2>
      <p>{number(standing?.xp,' XP')}{standing?.nextXP!=null?' / '+standing.nextXP+' XP':''}</p>
      {standing?.nextXP>0&&<progress className="phase-track" value={Math.min(standing.xp,standing.nextXP)} max={standing.nextXP} aria-label="Rank progress"/>}
      {standing?.nextRank&&<small>{standing.remaining} XP to {standing.nextRank}</small>}
      <div className="m07-score-grid">{dashboard?.characterDevelopment?.map(p=><div key={p.key}><small>{p.key}</small><strong>{number(p.xp,' XP')}</strong><small>{p.mastery||'—'}</small></div>)}</div>
    </GlassCard>
    <Remote resource={resource}>{items=><GlassCard><h2>Unlocked achievements</h2><div className="reading-grid">{items.map(a=><div className="m07-list-row" key={keyOf(a)}><Icon name="rewards"/><strong>{a.Name||a.Rule_Key__c}</strong><small>{formatDate(a.Unlocked_At__c)} · {number(a.Reward_XP__c,' bonus XP')}</small></div>)}</div>
      {!items.length&&<p>Your achievements will appear here as you earn them.</p>}</GlassCard>}</Remote>
  </div>
}
