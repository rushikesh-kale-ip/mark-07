import React,{useState} from 'react'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import Icon from '../common/Icon'
import { Link } from 'react-router'
import {Status,number} from '../live/Common'
import {TrendChart} from '../live/History'
import {dateKey,shift} from './dates'
import {categories,scoreBand} from './performanceModel'
import {usePerformanceHistory} from './usePerformanceHistory'
import {PerformanceCard,Trophy,XPSegments} from './PerformanceDisplay'

export default function Dashboard({data,now,reload}){
  const [selected,setSelected]=useState(null)
  const {phase,progression}=data
  const history=usePerformanceHistory(data)
  const {from,to}=history
  const average=id=>history.summary(id).value
  const xpFor=key=>key?data.characterDevelopment?.find(item=>item.key===key):undefined
  const day=phase?.startDate?1+(Date.parse(dateKey(now))-Date.parse(phase.startDate))/86400000:null
  return <>
    <GlassCard className="m07-rank-panel"><div className="m07-rank-heading"><Trophy rank={progression.rank} size="large"/><div><small>{phase?.name||'No active phase'}{day>0?' · Day '+day:''}</small><h2>{progression.rank} <small>Level {progression.level}</small></h2></div><strong>{number(progression.xp,' XP')}{progression.nextXP>0&&<small> / {number(progression.nextXP)}</small>}</strong></div><XPSegments standing={progression}/></GlassCard>
    <div className="m07-quick-actions m07-four-actions"><Link className="daily-action" to="/today"><Icon name="health"/>Health</Link><Link className="daily-action" to="/journal"><Icon name="journal"/>Journal</Link><Link className="daily-action" to={'/tasks?date='+dateKey(shift(now,1))}><Icon name="tasks"/>Tomorrow’s tasks</Link><Link className="daily-action" to="/skills"><Icon name="settings"/>Skill configuration</Link></div>
    <section className="performance" aria-labelledby="performance-title"><div className="row"><h2 id="performance-title">Overall progress</h2><button className="live-refresh" onClick={reload}><small>30 days</small><Icon name="refresh" size={15}/></button></div>
      {history.loading&&<small role="status">Loading historical scores…</small>}{history.error&&<Status error={history.error}/>} {!!history.data?.errors.length&&<p role="alert">Some history could not be loaded. Missing scores are not counted.</p>}
      <div className="metrics m07-dashboard-metrics">{categories.slice(0,6).map(category=><PerformanceCard key={category.id} category={category} summary={history.summary(category.id)} progress={xpFor(category.key)} onOpen={()=>setSelected(category)}/>)}</div>
    </section>
    <GlassCard className="m07-dashboard-stats"><div className="m07-score-grid">{[['Average life score',average('life'),'%'],['30-day consistency',average('consistency'),'%'],['Average daily XP',history.averageXP,' XP']].map(([label,value,suffix])=><div key={label}><small>{label==='30-day consistency'&&<Icon name="rewards" size={16}/>} {label}</small><strong data-performance={suffix==='%'?scoreBand(value).tone:'none'}>{number(value,suffix)}</strong>{label==='30-day consistency'&&<small>{history.summary('consistency').count}/{history.summary('consistency').eligible||'—'} eligible days</small>}</div>)}</div></GlassCard>
    <Link className="text-link m07-reward-link" to="/rewards">View trophies & achievements ↗</Link>
    {selected&&<Modal title={selected.label} onClose={()=>setSelected(null)}><TrendChart points={history.points(selected.id)} from={from} to={to} label={selected.label+' · 30-day progress'} unit="%" ceiling={100}/><div className="row"><span>Average</span><strong>{number(average(selected.id),'%')}</strong></div><Link to={selected.id==='health'?'/today':'/journal'}>{selected.id==='health'?'Record health':'Record journal'} ↗</Link><Link to="/progress">All progress ↗</Link></Modal>}
  </>
}
