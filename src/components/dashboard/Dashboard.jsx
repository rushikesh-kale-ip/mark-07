import React,{useCallback,useState} from 'react'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import Icon from '../common/Icon'
import { Link } from 'react-router'
import { api } from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {Status,number} from '../live/Common'
import {TrendChart} from '../live/History'
import {dateKey,localDay,shift} from './dates'
import {mean} from '../live/recordModel'

const categories=[
  {id:'health',label:'Health',color:'green',icon:'health',trophy:true},
  {id:'mental',label:'Mental',color:'purple',icon:'moon'},
  {id:'happiness',label:'Happiness',color:'gold',icon:'happiness'},
  {id:'creativity',label:'Creativity',color:'pink',icon:'creativity'},
  {id:'control',label:'Self-Control',color:'brown',icon:'skills'},
  {id:'mpds',label:'Bad Habit Control',color:'green',icon:'skills'}
]
function Card({category,value,onOpen}){
  const tone=value==null?'none':value>=70?'good':value<40?'bad':'mid'
  return <GlassCard as="button" type="button" className={'metric metric-'+category.id+' m07-color-card'} style={{'--metric-color':`var(--${category.color})`}} onClick={onOpen} aria-haspopup="dialog">
    <span className="metric-name"><span className="symbol"><Icon name={category.icon} size={18}/></span>{category.label}{category.trophy&&<Icon name="rewards" size={17}/>}</span>
    <strong className="metric-value" data-tone={tone}>{number(value,'%')}</strong>
    <progress className="m07-metric-track" aria-label={category.label+' average'} value={value??0} max={100} data-tone={tone}/>
    <small>{value==null?'No recorded score':'30-day average'}</small>
  </GlassCard>
}
export default function Dashboard({data,now,reload}){
  const [selected,setSelected]=useState(null)
  const {phase,progression}=data
  const to=data.date,from=dateKey(shift(localDay(to,now),-29))
  const load=useCallback(async signal=>{const [base,control,mpds]=await Promise.allSettled([api.calendar(from,to,signal),api.scoreSeries(from,to,'CONTROL',signal),api.scoreSeries(from,to,'MPDS',signal)]);return {days:base.status==='fulfilled'?base.value.days:[],control:control.status==='fulfilled'?control.value:[],mpds:mpds.status==='fulfilled'?mpds.value:[],errors:[base,control,mpds].filter(r=>r.status==='rejected').map(r=>r.reason)}},[from,to,data])
  const history=useRemote(load,from+':'+to)
  const points=id=>id==='control'||id==='mpds'?(history.data?.[id]||[]).map(p=>({date:p.date,value:p.score})):(history.data?.days||[]).map(p=>({date:p.date,value:p[id]}))
  const average=id=>mean(points(id).map(p=>p.value))
  const day=phase?.startDate?1+(Date.parse(dateKey(now))-Date.parse(phase.startDate))/86400000:null
  return <>
    <section className="daily-phase" aria-label="Phase of Life"><div className="row"><span>{phase?.name||'No active phase'}</span><small>{progression.rank} · Lv {progression.level} · {progression.xp}{progression.nextXP>0?' / '+progression.nextXP:''} XP</small>{day>0&&<span>Day {day}</span>}</div>{progression.nextXP>0&&<progress className="phase-track" aria-label="Total XP toward next rank" value={Math.min(progression.xp,progression.nextXP)} max={progression.nextXP}/>}</section>
    <div className="m07-quick-actions m07-four-actions"><Link className="daily-action" to="/today"><Icon name="health"/>Health</Link><Link className="daily-action" to="/journal"><Icon name="journal"/>Journal</Link><Link className="daily-action" to={'/tasks?date='+dateKey(shift(now,1))}><Icon name="tasks"/>Tomorrow’s tasks</Link><Link className="daily-action" to="/skills"><Icon name="settings"/>Skill configuration</Link></div>
    <section className="performance" aria-labelledby="performance-title"><div className="row"><h2 id="performance-title">Overall progress</h2><button className="live-refresh" onClick={()=>{reload();history.reload()}}><small>30 days</small><Icon name="refresh" size={15}/></button></div>
      {history.loading&&<small role="status">Loading historical scores…</small>}{history.error&&<Status error={history.error}/>} {!!history.data?.errors.length&&<p role="alert">Some history could not be loaded. Missing scores are not counted.</p>}
      <div className="metrics m07-dashboard-metrics">{categories.map(category=><Card key={category.id} category={category} value={average(category.id)} onOpen={()=>setSelected(category)}/>)}</div>
    </section>
    <GlassCard className="m07-dashboard-stats"><div className="m07-score-grid">{[['Average life score','life','%'],['Average consistency','consistency','%'],['Average daily XP','xp',' XP']].map(([label,key,suffix])=><div key={key}><small>{key==='consistency'&&<Icon name="rewards" size={16}/>} {label}</small><strong data-tone={key==='xp'?'none':average(key)==null?'none':average(key)>=70?'good':average(key)<40?'bad':'mid'}>{number(average(key),suffix)}</strong></div>)}</div></GlassCard>
    {selected&&<Modal title={selected.label} onClose={()=>setSelected(null)}><TrendChart points={points(selected.id)} from={from} to={to} label={selected.label+' · 30-day progress'} unit="%" ceiling={100}/><div className="row"><span>Average</span><strong>{number(average(selected.id),'%')}</strong></div><Link to={selected.id==='health'?'/today':'/journal'}>{selected.id==='health'?'Record health':'Record journal'} ↗</Link><Link to="/progress">All progress ↗</Link></Modal>}
  </>
}
