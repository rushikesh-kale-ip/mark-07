import React,{useCallback} from 'react'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import { api } from '../../services/mark07Api'
import { useRemote } from '../../hooks/useRemote'
import { Remote,ScoreList,formatDate,number } from './Common'

export default function DailyScoreboard({date,showMeters=false,onDateChange,maxDate}){
  const load=useCallback(signal=>date?api.daily(date,signal):Promise.resolve(null),[date])
  const resource=useRemote(load,date)
  return <GlassCard className="m07-daily-scoreboard">
    <div className="row"><div className="m07-scoreboard-heading"><h2 className="m07-icon-label"><Icon name="activity"/>Daily scoreboard</h2><small>{formatDate(date)}</small></div>{onDateChange&&<input type="date" aria-label="Scoreboard date" value={date} max={maxDate} onChange={e=>e.target.value&&onDateChange(e.target.value)}/>}</div>
    {date?<Remote resource={resource}>{d=>d.exists?<><strong className="m07-xp-chip"><Icon name="bolt"/>{number(d.scores?.xp,' XP')}</strong><ScoreList scores={d.scores?.scores} showMeters={showMeters}/></>:<p>No record for this date.</p>}</Remote>:<p>Waiting for Salesforce date.</p>}
  </GlassCard>
}
