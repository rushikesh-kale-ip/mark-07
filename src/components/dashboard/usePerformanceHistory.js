import {useCallback} from 'react'
import {api} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {dateKey,localDay,shift} from './dates'
import {consistency30,seriesSummary} from './performanceModel'

export function usePerformanceHistory(dashboard){
  const to=dashboard?.date,from=to?dateKey(shift(localDay(to,new Date()),-29)):null
  const load=useCallback(async signal=>{
    if(!to)return null
    const [base,control,mpds,profile]=await Promise.allSettled([api.calendar(from,to,signal),api.scoreSeries(from,to,'CONTROL',signal),api.scoreSeries(from,to,'MPDS',signal),api.profile(signal)])
    return {days:base.status==='fulfilled'?base.value.days||[]:[],control:control.status==='fulfilled'?control.value:[],mpds:mpds.status==='fulfilled'?mpds.value:[],start:profile.status==='fulfilled'?profile.value.Journey_Start_Date__c:null,calendarOk:base.status==='fulfilled',errors:[base,control,mpds,profile].filter(r=>r.status==='rejected').map(r=>r.reason)}
  },[from,to,dashboard])
  const resource=useRemote(load,from+':'+to)
  const data=resource.data
  const points=id=>id==='control'||id==='mpds'?(data?.[id]||[]).map(p=>({date:p.date,value:p.score})):(data?.days||[]).map(p=>({date:p.date,value:p[id]}))
  const summary=id=>id==='consistency'?(data?.calendarOk?consistency30(data.days,from,to,data.start):{value:null,count:0,eligible:0}):seriesSummary(points(id))
  const xp= (data?.days||[]).map(d=>d.xp).filter(v=>typeof v==='number'&&Number.isFinite(v))
  return {...resource,from,to,points,summary,averageXP:xp.length?Math.round(xp.reduce((a,b)=>a+b,0)/xp.length*10)/10:null}
}
