import React,{useCallback} from 'react'
import {formatTime} from '../common/timeDisplay.js'
import {Link,useSearchParams} from 'react-router'
import {dateKey,localDay,monthDates,shift} from '../dashboard/dates'
import GlassCard from '../common/GlassCard'
import Loader from '../common/Loader'
import Accordion,{AccordionGroup} from '../common/Accordion'
import {formatDate,Choice,Remote,Status} from '../live/Common'
import {RecordedDay} from '../live/History'
import {api,v2} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {activeSkillOptions} from '../../services/v2Client'
import {sections,fieldsFor} from './fields'
import {optionText,ratingText,scoreLabel} from './presentation'
import {TimeLogHistory} from './TimeLog.jsx'
import {DailyResults,Charts} from './ScoreViews'
import {editable} from './window.js'
import {charts} from './chartDefs.js'
import Trend from './Trend'
import {traitCards} from '../dashboard/v2Metrics'
import {V2MetricCard} from '../dashboard/V2MetricCard'

const currency=n=>n==null?'—':n.toLocaleString('en-IN',{style:'currency',currency:'INR'})
function display(field,value,row){
  if(Array.isArray(value))return value.map(optionText).join(', ')||'None selected'
  if(field.type==='skill')return row.series?.skillLabel||value
  if(field.type==='time')return formatTime(value)
  if(field.type==='money')return currency(value)
  if(field.type==='rating')return ratingText(field,value)
  return field.type==='select'?optionText(value):String(value)
}
function Journal({row,canEdit}){
  return <Accordion title="Daily Log" icon="clock" tone="career">
    <TimeLogHistory row={row}/>
    {canEdit&&<Link to={'/time-log?date='+row.date}>Edit time log ↗</Link>}
  </Accordion>
}
function Day({row,canEdit}){
  const ordered=[sections[5],...sections.slice(0,5)]
  return <GlassCard className="m07-day-detail m07-v2-day-detail">
    <div className="row"><h2>{formatDate(row.date)}</h2><small>Salesforce V2 · {row.calculationVersion}</small></div>
    <AccordionGroup>
    <Journal row={row} canEdit={canEdit}/>
    {ordered.map(section=>{
      const values=row.inputs?.[section.id]||{}
      return <Accordion key={section.id} title={section.label} icon={section.icon} tone={section.tone} section={section.id==='reflection'?'reflection':section.id==='health'?'health':'scores'}>
        {canEdit&&<div className="row"><Link to={'/today?date='+row.date+'&section='+section.id}>Edit ↗</Link></div>}
        {!fieldsFor(section).some(f=>values[f.key]!=null)&&<small>No data recorded</small>}
        <div className="m07-history-values">{fieldsFor(section).filter(f=>values[f.key]!=null).map(f=><div className="m07-history-value" key={f.key}><small>{f.label}</small><strong>{display(f,values[f.key],row)}</strong></div>)}</div>
      </Accordion>
    })}
    <DailyResults row={row}/>
    <Accordion title="Other daily activity" icon="tasks" tone="execution"><section className="m07-activity-detail"><h3>Completed tasks</h3>{row.completedTasks?.length?<ul>{row.completedTasks.map(t=><li key={t.key}><strong>{t.name}</strong> · {t.priority}{t.deleted?' · Deleted':t.completed?' · Completed':' · Not completed'}{t.obstacle&&<p>Difficulty: {t.obstacle}</p>}</li>)}</ul>:<small>None recorded</small>}</section>
    <section className="m07-activity-detail"><h3>Achievements unlocked</h3>{row.achievements?.length?<ul>{row.achievements.map(a=><li key={a.key}>{a.label||a.key}</li>)}</ul>:<small>None recorded</small>}</section>
    {!!Object.keys(row.rollingBadges||{}).length&&<section className="m07-activity-detail"><h3>30-day badges on this date</h3><div className="m07-history-values">{Object.entries(row.rollingBadges).map(([id,b])=><div key={id} className="m07-history-value"><small>{scoreLabel(id)}</small><strong>{b.rank} · {b.mean}%</strong><small>{b.observations} observations</small></div>)}</div></section>}
    {['actions','knowledge'].map(group=>row.activity?.[group]?.length>0&&
      <section className="m07-activity-detail" key={group}><h3>{(group==='actions'?'Tasks, goals and skills':'Library')+' · '+row.activity[group].length}</h3>
        <div className="m07-history-values">{row.activity[group].map(item=>
          <div className="m07-history-value" key={item.External_Key__c}>
            <small>{item.Type__c} {item.Skill_Status__c||item.Status__c}</small>
            <strong>{item.Name}</strong><p>{item.Content__c||item.Details__c}</p>
            {item.Due_Date__c&&<small>Due {formatDate(item.Due_Date__c)}</small>}
          </div>)}</div>
      </section>)}
    {row.financial&&<section className="m07-activity-detail"><h3>Financial snapshot</h3><div className="m07-history-values">{[['Saved',row.financial.entry],['Actual balance',row.financial.actualBalance],['Smoothed balance',row.financial.smoothedBalance],['Allocation',row.financial.allocated]].map(([label,value])=><div key={label} className="m07-history-value"><small>{label}</small><strong>{currency(value)}</strong></div>)}</div></section>}
    </Accordion>
    </AccordionGroup>
  </GlassCard>
}
function SelectedDay({date,today,profile,scoresOnly}){
  const load=useCallback(async signal=>{
    const row=await v2.dayHistory(date,signal)
    if(row.exists||profile?.v2Start&&date>=profile.v2Start)return {row}
    const legacy=await api.daily(date,signal)
    return {row,legacy:legacy.exists?legacy:null}
  },[date,profile?.v2Start])
  const resource=useRemote(load,date)
  return <Remote resource={resource}>{({row,legacy})=>row.exists?(scoresOnly?<GlassCard className="m07-today-results"><AccordionGroup key={date}><DailyResults row={row}/><Journal row={row} canEdit={editable(date,today,profile)}/></AccordionGroup></GlassCard>:<Day key={date} row={row} canEdit={editable(date,today,profile)}/>):legacy?<GlassCard className="m07-day-detail"><h2>{formatDate(date)}</h2>{scoresOnly?<Link to={'/calendar?date='+date}>View entry ↗</Link>:<RecordedDay d={legacy}/>}</GlassCard>:<GlassCard><h2>{formatDate(date)}</h2><p>No record on this date.</p>{editable(date,today,profile)&&<Link to={'/today?date='+date}>Add entry ↗</Link>}</GlassCard>}</Remote>
}
function CalendarGrid({date,today,profile,setParams}){
  const from=dateKey(new Date(date.getFullYear(),date.getMonth(),1))
  const last=dateKey(new Date(date.getFullYear(),date.getMonth()+1,0))
  const to=last>today?today:last
  const legacyTo=profile?.v2Start&&to>=profile.v2Start?dateKey(shift(localDay(profile.v2Start),-1)):to
  const load=useCallback(async signal=>{
    if(from>to)return {items:[],legacy:[]}
    const [page,old]=await Promise.all([v2.calendar(from,to,signal),from<=legacyTo?api.calendar(from,legacyTo,signal):Promise.resolve({days:[]})])
    return {items:page.items,legacy:old.days||[]}
  },[from,to,legacyTo])
  const resource=useRemote(load,from+':'+to+':'+legacyTo)
  const move=n=>setParams({cursor:dateKey(new Date(date.getFullYear(),date.getMonth()+n,1))})
  return <GlassCard className="m07-calendar-grid">
    <div className="row calendar-controls"><button aria-label="Previous month" onClick={()=>move(-1)}>‹</button>
      <h2>{date.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><button aria-label="Next month" onClick={()=>move(1)}>›</button>
      <button onClick={()=>setParams({})}>Today</button></div>
    <Remote resource={resource}>{({items,legacy})=><><div className="dates">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><small key={d}>{d}</small>)}
      {monthDates(date).map((d,i)=>{
        if(!d)return <span key={i}/>
        const key=dateKey(d),recorded=items.some(r=>r.date===key),old=legacy.some(r=>r.date===key)
        return <button key={key} disabled={key>today} data-date-status={recorded||old?'recorded':key>today?'future':'missing'} aria-current={key===today?'date':undefined} aria-label={key+(recorded||old?' recorded':' no data')} onClick={()=>setParams({date:key})}>{d.getDate()}<i className={recorded||old?'achieved':'missing'}/></button>
      })}</div><div className="legend"><small>● Recorded</small><small>○ No data</small></div></>}</Remote>
  </GlassCard>
}
function Calendar({today,profile}){
  const [params,setParams]=useSearchParams()
  const selected=params.get('date')
  const date=localDay(selected)||localDay(params.get('cursor'))||localDay(today)
  if(localDay(selected))return <><button className="m07-back-calendar" onClick={()=>setParams({cursor:selected})}>← Back to calendar</button>
    {selected<=today?<SelectedDay date={selected} today={today} profile={profile}/>:<GlassCard><h2>{formatDate(selected)}</h2><p>Future date</p></GlassCard>}</>
  return <div className="calendar m07-calendar-single"><CalendarGrid date={date} today={today} profile={profile} setParams={setParams}/></div>
}
function Graphs({today,profile,overview}){
  const [params,setParams]=useSearchParams()
  React.useEffect(()=>{
    if(params.get('metric'))document.querySelector('.v21-progress')?.scrollIntoView({block:'start'})
  },[params])
  const chart=params.get('chart')==='Skill XP'||Object.hasOwn(charts,params.get('chart'))?params.get('chart'):'Sleep'
  const range=[7,30,90].includes(Number(params.get('days')))?Number(params.get('days')):30
  const setRange=days=>setParams({...Object.fromEntries(params),days})
  const loadSummary=useCallback(signal=>range===30&&overview?Promise.resolve(overview):v2.period(range,signal),[range,overview])
  const summary=useRemote(loadSummary,String(range))
  const skill=chart==='Skill XP'?params.get('skill')||'':''
  const setSkill=value=>setParams({chart,days:range,skill:value})
  const from=dateKey(shift(localDay(today),1-range))
  const load=useCallback(signal=>v2.progress(from,today,signal),[from,today])
  const resource=useRemote(load,from+':'+today)
  const skills=useRemote(api.skills)
  const available=activeSkillOptions(skills.data)
  const financeLoad=useCallback(signal=>chart==='Savings'?v2.finance(from,today,signal):Promise.resolve({items:[]}),[from,today,chart])
  const finance=useRemote(financeLoad,from+':'+today+':'+chart)
  return <GlassCard className="daily-form v21-progress">
    <div className="row"><h2>Progress over time</h2><small>{range} days</small></div>
    <Remote resource={resource}>{data=>{
      const rows=data.items||[]

      const selected=chart==='Skill XP'?(available.find(s=>s.key===skill)||available[0]):null
      const focusMetric=params.get('metric')
      const definitions=[...(charts[chart]||[])].sort((a,b)=>Number(b[1]==='scores.'+focusMetric)-Number(a[1]==='scores.'+focusMetric))
      const series=chart==='Savings'? (finance.data?.items||[]).map(f=>{
        const row=rows.find(r=>r.date===f.date)
        return {...(row||{date:f.date,inputs:{},scores:{}}),inputs:{...row?.inputs,finance:{...row?.inputs?.finance,saved:f.entry}},series:{...row?.series,balance:f.smoothedBalance,actualBalance:f.actualBalance,allocated:f.allocated,goalProgress:f.goalProgress}}
      }):rows
      return <>
        {chart==='Savings'&&<><Status error={finance.error}/>{finance.error&&<button onClick={finance.reload}>Retry money history</button>}</>}
        {chart==='Savings'&&finance.loading&&<Loader compact label="Loading money history"/>}
        <Trend key={chart+range+(selected?.key||'')+focusMetric} rows={selected?rows.map(r=>({...r,scores:{xp:r.xp?.skillXP?.[selected.key]??null}})):chart==='Skill XP'?[]:series}
          definitions={selected?[[selected.label+' XP','scores.xp','#2869ca']]:definitions} from={from} to={today} focus={selected?null:focusMetric} controls={<>
          <Choice label="Period" value={String(range)} values={[['7','7 days'],['30','30 days'],['90','90 days']]} blank={null} onChange={n=>setRange(Number(n))}/>
          <Choice label="Graph category" values={[...Object.keys(charts),'Skill XP']} value={chart} onChange={v=>setParams({chart:v,days:range})} blank={null}/>
          {chart==='Skill XP'&&<><Choice label="Skill" values={available.map(s=>[s.key,s.label])} value={selected?.key||''} onChange={setSkill} blank={available.length?null:'No active skills'}/><Status error={skills.error}/></>}
        </>}/>
        {chart==='Savings'&&!selected&&<><h3>Money history</h3><div className="day-money"><table><thead><tr><th>Date</th><th>Saved</th><th>Allocated</th><th>Actual balance</th><th>Smoothed balance</th><th/></tr></thead><tbody>
          {(finance.data?.items||[]).map(f=><tr key={f.date}><td>{formatDate(f.date)}</td><td>{currency(f.entry)}</td><td>{currency(f.allocated)}</td><td>{currency(f.actualBalance)}</td><td>{currency(f.smoothedBalance)}</td><td>{editable(f.date,today,profile)&&<Link to={'/today?section=finance&date='+f.date}>Edit</Link>}</td></tr>)}
        </tbody></table></div><small>Actual and smoothed balances are returned by Apex. Allocation is not an additional deposit.</small></>}
      </>
    }}</Remote>
    <Remote resource={summary}>{data=><AccordionGroup>
      <Accordion title="Personal development" icon="target" tone="purple" meta={range+' days'}>
      <small>{formatDate(from)} – {formatDate(today)}</small>
      <div className="m07-v2-trait-grid">{traitCards.map(definition=><V2MetricCard compact key={definition[0]} definition={definition} overview={data} period={range}/>)}</div>
      </Accordion>
      <Accordion title="Health breakdown" icon="health" tone="green" meta={range+' days'}>{data.latest?<Charts key={range} period={range+'-day averages'} row={{scores:data.averages,healthMix:data.healthMix}}/>:<p>No scored data.</p>}</Accordion>
    </AccordionGroup>}</Remote>
  </GlassCard>
}
export default function DayHistory({today,graphs,profile,overview,scoresOnly}){
  return <div className="m07-page day-v2">
    {scoresOnly?<SelectedDay date={today} today={today} profile={profile} scoresOnly/>:graphs?<Graphs today={today} profile={profile} overview={overview}/>:<Calendar today={today} profile={profile}/>}
  </div>
}
