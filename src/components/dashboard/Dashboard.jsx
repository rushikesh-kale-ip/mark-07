import React,{useEffect,useState} from 'react'
import {metricStyle} from '../common/visualLanguage'
import {coreCards,metricValue} from './v2Metrics'
import {V2MetricCard} from './V2MetricCard'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { Link } from 'react-router'
import {number,formatDate} from '../live/Common'
import {dateKey,shift} from './dates'
import {Trophy,XPSegments,LifetimeRankPath} from './PerformanceDisplay'

function ActiveAffirmation({items}){
  const lines=(items||[]).filter(item=>typeof item?.text==='string'&&item.text.trim())
  const [index,setIndex]=useState(0)
  const [paused,setPaused]=useState(false)
  const current=lines[index%Math.max(1,lines.length)]
  const text=current?.text
  useEffect(()=>{
    if(paused||lines.length<2||!text)return
    const timer=setTimeout(()=>setIndex(i=>(i+1+Math.floor(Math.random()*(lines.length-1)))%lines.length),Math.max(6500,text.length*95))
    return ()=>clearTimeout(timer)
  },[text,index,paused,lines.length])
  if(!text)return null
  return <div className="m07-inline-affirmation"><Icon name="quote" size={17}/><span key={current.key||text}>{text}</span>{lines.length>1&&<button type="button" aria-label={paused?'Resume affirmations':'Pause affirmations'} onClick={()=>setPaused(p=>!p)}><Icon name={paused?'play':'pause'} size={17}/></button>}</div>
}

export default function Dashboard({data,now,reload,title,date,clock}){
  const {phase,progression,v2:overview}=data
  const day=phase?.startDate?1+(Date.parse(data.date)-Date.parse(phase.startDate))/86400000:null
  const life=metricValue(overview,'life').value
  const consistency=metricValue(overview,'consistency').value
  const averageXP=metricValue(overview,'xp').value
  return <>
    <GlassCard className="m07-rank-panel"><div className="m07-rank-intro"><h1 id="page-title" tabIndex={-1}>{title}</h1><time dateTime={now.toISOString()}>{date}<span className="daily-clock">{clock}</span></time></div><div className="m07-rank-core"><div className="m07-rank-heading"><Trophy rank={progression.rank} size="large"/><div><small>{phase?.name||'No active phase'}{day>0?' · Day '+day:''}</small><h2>{progression.rank} <small>Level {progression.level}</small></h2></div></div><div className="m07-rank-charge"><strong className="m07-xp-chip"><Icon name="bolt" size={17}/>{number(progression.xp,' XP')}{progression.nextXP>0&&<small> / {number(progression.nextXP)}</small>}</strong><XPSegments standing={progression}/><LifetimeRankPath tiers={data.rankTiers} standing={progression} source={data.rulesSource}/></div></div><ActiveAffirmation items={data.affirmations}/></GlassCard>
    <div className="m07-quick-actions m07-four-actions"><Link className="daily-action" to="/today"><Icon name="calendar"/>Today’s Day</Link><Link className="daily-action" to="/today-score"><Icon name="progress"/>Today’s Score</Link><Link className="daily-action" to={'/tasks?date='+dateKey(shift(new Date(data.date+'T12:00:00'),1))}><Icon name="tasks"/>Tomorrow’s tasks</Link><Link className="daily-action" to="/time-log"><Icon name="clock"/>Daily Log</Link></div>
    <section className="performance" aria-labelledby="performance-title"><div className="row"><h2 id="performance-title">Overall progress</h2><button className="live-refresh" onClick={reload}><small>30 days</small><Icon name="refresh" size={15}/></button></div>
      {!overview.latest&&<p>No V2 records yet. Start with Today’s Day.</p>}
      {overview.latest&&<small>Last recorded {formatDate(overview.latest.date)} · Salesforce V2</small>}
      <div className="metrics m07-dashboard-metrics m07-v2-core">{coreCards.map(definition=><V2MetricCard key={definition[0]} definition={definition} overview={overview} mastery={data.characterDevelopment} currentSavings/>)}</div>
    </section>
    <GlassCard className="m07-dashboard-stats"><div className="m07-score-grid">{[['Average life score',life,'%','LIFE','activity','Overview'],['Work consistency',consistency,'%','CONSISTENCY','rewards','Behaviour'],['Average daily XP',averageXP,' XP','XP','bolt','Overview']].map(([label,value,suffix,key,icon,chart])=><Link key={label} to={'/progress?chart='+chart+'&metric='+key.toLowerCase()} className="m07-summary-metric" style={metricStyle(key)}><small className="m07-icon-label"><Icon name={icon} size={18}/> {label}</small><strong>{number(value,suffix)}</strong><small>{key==='CONSISTENCY'?'Rolling 30 days':'Recorded dates only'}</small></Link>)}</div></GlassCard>
    <Link className="text-link m07-reward-link" to="/rewards">View trophies & achievements ↗</Link>
  </>
}
