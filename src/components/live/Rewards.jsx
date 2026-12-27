import React from 'react'
import {metricStyle,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {api,keyOf} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {Remote,Status,formatDate,number} from './Common'
import {categories,tiers} from '../dashboard/performanceModel'
import {usePerformanceHistory} from '../dashboard/usePerformanceHistory'
import {PerformanceCard,Trophy,XPSegments} from '../dashboard/PerformanceDisplay'

const categoryNames={HEALTH:'Health',MENTAL:'Mental',CAREER:'Career',CREATIVITY:'Creativity',PERSONALITY:'Personality',SPIRITUALITY:'Spirituality'}
const achievementName=a=>String(a.Name||a.Rule_Key__c||'Achievement').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())

export default function Rewards({dashboard}){
  const earned=useRemote(api.rewards)
  const history=usePerformanceHistory(dashboard)
  const standing=dashboard?.progression
  const progress=key=>key?dashboard?.characterDevelopment?.find(row=>row.key===key):undefined
  return <div className="m07-page m07-reward-page">
    <GlassCard className="m07-reward-hero"><div className="m07-reward-top"><div className="m07-reward-hero-main"><Trophy rank={standing?.rank} size="hero"/><div><small>Lifetime rank · Salesforce</small><h2>{standing?.rank||'Rank unavailable'}</h2><p>Level {standing?.level??'—'} · {number(standing?.xp,' XP')}</p></div></div><div className="m07-reward-ladder"><h3>30-day score badge ladder</h3><div className="m07-badge-ladder">{tiers.map(t=><div key={t.name}><Trophy rank={t.name} size="small"/><strong>{t.name}</strong><small>{t.min}%+</small></div>)}</div></div></div><XPSegments standing={standing}/><div className="m07-reward-hero-stats"><div><small>Current streak</small><strong>{number(dashboard?.profile?.currentStreak,' days')}</strong></div><div><small>30-day consistency</small><strong>{number(history.summary('consistency').value,'%')}</strong></div><div><small>Achievements earned</small><strong>{earned.data?.length??'—'}</strong></div></div></GlassCard>
    <GlassCard><h2>Lifetime mastery</h2><div className="m07-mastery-grid">{dashboard?.characterDevelopment?.map(p=><div key={p.key} style={metricStyle(p.key)}><span className="m07-icon-label"><span className="symbol"><Icon name={scoreVisual(p.key).icon}/></span>{categoryNames[p.key]||p.key}</span><strong>{number(p.xp,' XP')}</strong><small>Level {p.level??'—'} · {p.mastery||'Unrated'}</small></div>)}</div>{!dashboard?.characterDevelopment?.length&&<p>No category progression available.</p>}</GlassCard>
    <Remote resource={earned}>{items=><GlassCard><div className="row"><h2>Unlocked achievements</h2><small>{items.length} earned</small></div>{items.length?<div className="m07-earned-grid">{[...items].sort((a,b)=>String(b.Unlocked_At__c||'').localeCompare(String(a.Unlocked_At__c||''))).map(a=><div className="m07-earned-item" key={keyOf(a)}><Trophy rank="Gold" size="large"/><div><strong>{achievementName(a)}</strong><small>{formatDate(a.Unlocked_At__c)}{a.Reward_XP__c>0?' · '+number(a.Reward_XP__c,' bonus XP'):''}</small></div></div>)}</div>:<p>Permanent Salesforce achievements will appear here when earned.</p>}</GlassCard>}</Remote>
    <section aria-labelledby="performance-awards"><div className="row"><h2 id="performance-awards">30-day trophies</h2><small>{history.from?formatDate(history.from)+' – '+formatDate(history.to):'Loading history'}</small></div><p className="m07-reward-note">Dynamic badges and titles reflect recorded scores, not lifetime rank or permanent achievements. They change as the 30-day window moves.</p>
    {history.loading&&<small role="status">Loading history…</small>}{history.error&&<Status error={history.error}/>} {!!history.data?.errors.length&&<p role="alert">Some history could not be loaded. Unavailable categories remain unranked.</p>}
    <div className="metrics m07-dashboard-metrics">{categories.map(category=><PerformanceCard key={category.id} category={category} summary={history.summary(category.id)} progress={progress(category.key)}/>)}</div></section>
  </div>
}
