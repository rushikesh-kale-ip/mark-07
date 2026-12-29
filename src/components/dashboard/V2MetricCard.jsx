import React from 'react'
import {Link} from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {number} from '../live/Common'
import {Ring,Trophy} from './PerformanceDisplay'
import {categories,scoreBand,rankTone} from './performanceModel'
import {metricValue,savingsMetric} from './v2Metrics'

const titles={
  career:['Getting started','Building momentum','Steady growth','Career builder','Career champion'],
  wellness:['Resetting','Finding balance','Steady habits','Thriving','Wellness champion'],
  economic:['Starting out','Building savings','Making progress','Goal in sight','On target']
}
export function V2MetricCard({definition,overview,compact=false,mastery,period=30,currentSavings=false}){
  const [id,label,icon,color,chart]=definition
  const metric=metricValue(overview,id)
  const savings=currentSavings&&id==='economic'?savingsMetric(overview):null
  const {count,badge,rolling}=metric
  const value=savings?savings.value:metric.value
  const caption=savings?(savings.goal>0?(savings.loading?'Loading current savings…':savings.unavailable?'Could not load current savings':'Current savings goal'):'Set a savings goal'):rolling?(id==='workStrain'?'14 days · lower is better':period+'-day measure'):count!=null?count+' recorded '+(count===1?'day':'days')+(count<3?' · Early result':''):'No scored data'
  const tint={'--metric-color':'var(--'+color+')','--metric-lumen':'var(--lumen-'+color+',var(--metric-color))'}
  const band=scoreBand(id==='workStrain'&&value!=null?100-value:savings&&value!=null?Math.min(100,value):value)
  const title=(titles[id]||categories.find(c=>c.id===id)?.titles)?.[band.level]||label
  const xp=mastery?.find(item=>item.key===id.toUpperCase())?.xp
  const status=id==='workStrain'&&value==null?'Needs 5 valid days in the last 14':caption
  const destination=savings&&!(savings.goal>0)?'/today?section=finance':'/progress?chart='+encodeURIComponent(chart)+'&metric='+(savings?'goalProgress':id)+'&days='+period
  return <Link to={destination} className={'m07-v2-card-link'+(compact?' compact':'')}>
    <GlassCard className={compact?'metric m07-v2-metric m07-v2-compact':'metric m07-performance-card'} style={tint}>
      <div className="metric-name"><span className="symbol"><Icon name={icon} size={19}/></span><span>{label}</span>{badge&&<Trophy rank={badge}/>}</div>
      {compact?<><div className="m07-v2-trait-value"><strong>{number(value,'%')}</strong></div><small>{badge?badge+' · ':''}{status}</small></>:<>
        <div className="m07-performance-body"><Ring label={label} value={value}/><div className="m07-performance-meta">
          <strong>{value==null?(savings&&!(savings.goal>0)?'Set savings goal':savings?.loading?'Loading…':'Not scored'):title}</strong>
          <small className="m07-rank-caption" data-rank={badge?rankTone(badge):'locked'}>{badge?badge+' · ':''}{badge&&savings?'30-day badge':band.label}</small><small>{status}</small>
        </div></div>
        <div className="m07-performance-foot"><small className="m07-icon-label"><Icon name={xp!=null?'bolt':'progress'} size={16}/>{savings?(savings.goal>0?'Savings history':'Configure finances'):xp!=null?number(xp,' lifetime XP'):'30-day average'}</small><span aria-hidden="true">↗</span></div>
      </>}
    </GlassCard>
  </Link>
}
