import React from 'react'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {number} from '../live/Common'
import {api} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {badgeFor,categoryTitle,rankTone,scoreBand,lifetimeRankPath} from './performanceModel'

export function Trophy({rank,size='small'}){
  return <span className={'m07-trophy m07-trophy-'+size} data-rank={rank?rankTone(rank):'locked'} aria-label={rank?rank+' trophy':'Not ranked'} role="img"><Icon name="rewards" size={size==='hero'?48:size==='large'?30:19}/></span>
}
export function Ring({value,label}){
  const band=scoreBand(value==null?value:Math.max(0,Math.min(100,value)))
  return <div className="m07-score-ring" data-performance={band.tone} data-filled={band.level>=0&&value>0} style={{'--ring-value':(band.level<0?0:Math.max(0,Math.min(100,value)))+'%'}} role="img" aria-label={label+': '+number(value,'%')}><div className="m07-ring-inner"><strong>{number(value,'%')}</strong></div></div>
}
export function XPSegments({standing}){
  const {xp,nextXP,nextRank,remaining}=standing||{}
  if(!(nextXP>0)||typeof xp!=='number')return null
  const ratio=Math.max(0,Math.min(1,xp/nextXP))
  return <div className="m07-xp-wrap"><div className="m07-xp-orbit" role="progressbar" aria-label="Lifetime XP toward next rank" aria-valuemin={0} aria-valuemax={nextXP} aria-valuenow={Math.min(nextXP,Math.max(0,xp))}>{Array.from({length:24},(_,i)=><span key={i} data-charged={ratio*24>i} style={{'--charge':Math.min(1,Math.max(0,ratio*24-i))*100+'%','--charge-delay':i*18+'ms'}}/>)}</div><small>{remaining!=null?number(remaining,' XP to ')+(nextRank||'next rank'):number(xp,' XP')}</small></div>
}
export function PerformanceCard({category,summary,progress,onOpen}){
  const {value,count,eligible}=summary
  const band=scoreBand(value),badge=badgeFor(value),title=categoryTitle(category,value)
  const element=onOpen?'button':'section'
  return <GlassCard as={element} {...(onOpen?{type:'button',onClick:onOpen,'aria-haspopup':'dialog'}:{})} className="metric m07-performance-card" style={{'--metric-color':`var(--${category.color})`,'--metric-lumen':`var(--lumen-${category.color},var(--metric-color))`}}>
    <span className="metric-name"><span className="symbol"><Icon name={category.icon} size={18}/></span><span>{category.label}</span><Trophy rank={badge?.name}/></span>
    <div className="m07-performance-body"><Ring value={value} label={category.label}/><div className="m07-performance-meta"><strong>{title}</strong><small className="m07-rank-caption" data-rank={badge?.tone||'locked'}>{badge?`${badge.name} · ${band.label}`:'Unranked'}</small><small>{eligible!=null?`${count}/${eligible} eligible days`:`${count} recorded days`}{badge&&(eligible??count)<3?' · Early result':''}</small></div></div>
    <div className="m07-performance-foot"><small className="m07-icon-label"><Icon name={progress?.xp!=null?'bolt':'rewards'} size={15}/>{progress?.xp!=null?number(progress.xp,' lifetime XP'):'30-day badge'}</small>{onOpen&&<span aria-hidden="true">↗</span>}</div>
  </GlassCard>
}

export function LifetimeRankPath({standing,source}){
  const resource=useRemote(api.config)
  const path=lifetimeRankPath(resource.data,standing,source)
  return path.length>0&&<div className="m07-lifetime-path" aria-label="Lifetime XP rank journey">{path.map(rank=><div key={rank.name} data-state={rank.state} aria-current={rank.state==='current'?'step':undefined}><Trophy rank={rank.name}/><small>{rank.name}</small></div>)}</div>
}
