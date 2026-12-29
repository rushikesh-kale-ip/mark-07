import React from 'react'
import {metricStyle,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {api,keyOf} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {Remote,formatDate,number} from './Common'
import {tiers} from '../dashboard/performanceModel'
import {badgeCards,metricValue} from '../dashboard/v2Metrics'
import {V2MetricCard} from '../dashboard/V2MetricCard'
import {Trophy,XPSegments} from '../dashboard/PerformanceDisplay'

const categoryNames={HEALTH:'Health',MENTAL:'Mental',CAREER:'Career',CREATIVITY:'Creativity',PERSONALITY:'Personality',SPIRITUALITY:'Spirituality',WELLNESS:'Wellness',REFLECTION:'Reflection',TASKS:'Tasks'}
const achievementName=a=>String(a.Name||a.Rule_Key__c||'Achievement').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())

function AchievementCollection({items}){
  const [expanded,setExpanded]=React.useState(false)
  const sorted=[...items].sort((a,b)=>String(b.Unlocked_At__c||'').localeCompare(String(a.Unlocked_At__c||'')))
  const visible=expanded?sorted:sorted.slice(0,6)
  return <><div className="m07-earned-grid">{visible.map(a=><div className="m07-earned-item" key={keyOf(a)}><Trophy rank="Gold" size="large"/><div><strong>{achievementName(a)}</strong><small>{formatDate(a.Unlocked_At__c)}{a.Reward_XP__c>0?' · '+number(a.Reward_XP__c,' bonus XP'):''}</small></div></div>)}</div>{sorted.length>6&&<button className="v22-show-more" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show recent achievements':'Show all '+sorted.length+' achievements'}</button>}</>
}

export default function Rewards({dashboard}){
  const earned=useRemote(api.rewards)
  const overview=dashboard?.v2
  const standing=dashboard?.progression
  return <div className="m07-page m07-reward-page">
    <GlassCard className="m07-reward-hero"><div className="m07-reward-top"><div className="m07-reward-hero-main"><Trophy rank={standing?.rank} size="hero"/><div><small>Lifetime XP &amp; rank</small><h2>{standing?.rank||'Rank unavailable'}</h2><p>Level {standing?.level??'—'} · {number(standing?.xp,' XP')}</p></div></div><div className="m07-reward-ladder"><h3>30-day score badge ladder</h3><div className="m07-badge-ladder">{tiers.map(t=><div key={t.name}><Trophy rank={t.name} size="small"/><strong>{t.name}</strong><small>{t.min}%+</small></div>)}</div></div></div><XPSegments standing={standing}/><div className="m07-reward-hero-stats"><div><small>Current streak</small><strong>{number(dashboard?.profile?.currentStreak,' days')}</strong></div><div><small>30-day work consistency</small><strong>{number(metricValue(overview,'consistency').value,'%')}</strong></div><div><small>Achievements earned</small><strong>{earned.data?.length??'—'}</strong></div></div></GlassCard>
    <Remote resource={earned}>{items=><GlassCard className="v22-reward-section"><details open><summary><span className="m07-icon-label"><Icon name="rewards"/>Unlocked achievements</span><small>{items.length} earned</small></summary>
      {items.length?<AchievementCollection items={items}/>:<p>Permanent Salesforce achievements will appear here when earned.</p>}
    </details></GlassCard>}</Remote>
    <GlassCard className="v22-reward-section"><details open><summary><span className="m07-icon-label"><Icon name="bolt"/>Lifetime mastery</span><small>{dashboard?.characterDevelopment?.length??0} categories</small></summary><div className="m07-mastery-grid">{dashboard?.characterDevelopment?.map(p=><div key={p.key} style={metricStyle(p.key==='WELLNESS'?'CREATIVITY':p.key==='REFLECTION'?'SPIRITUALITY':p.key==='TASKS'?'EXECUTION':p.key)}><span className="m07-icon-label"><span className="symbol"><Icon name={scoreVisual(p.key).icon}/></span>{categoryNames[p.key]||p.key}</span><strong>{number(p.xp,' XP')}</strong><small>Level {p.level??'—'} · {p.mastery||'Unrated'}</small></div>)}</div>{!dashboard?.characterDevelopment?.length&&<p>No category progression available.</p>}</details></GlassCard>
    <GlassCard className="v22-reward-section"><details open><summary><span className="m07-icon-label"><Icon name="rewards"/>30-day trophies</span><small>Last 30 days</small></summary><p className="m07-reward-note">These trophies reflect your last 30 days. Lifetime XP and unlocked achievements stay above.</p>
    {!overview?.latest&&<p>No V2 scores recorded yet.</p>}
    <div className="metrics m07-dashboard-metrics">{badgeCards.map(definition=><V2MetricCard key={definition[0]} definition={definition} overview={overview}/>)}</div></details></GlassCard>
  </div>
}
