import React, { useCallback, useEffect, useRef, useState } from 'react'
import { getDashboard, login } from '../../services/authService'
import GlassCard from '../common/GlassCard'
import Dashboard from './Dashboard'
import Loader from '../common/Loader'
import { Status } from '../live/Common'
import {v2} from '../../services/mark07Api'
import {mergeDashboard} from '../../services/v2Client'
import { greeting } from './summary'

const errors = {
  SESSION_EXPIRED: 'Your Salesforce session expired.',
  CHECK_READ_ACCESS: 'Check Apex class, object and field access in MARK 07 Integration Access.',
  PROFILE_MISSING: 'Link an active MARK 07 profile to this Salesforce user.',
  AMBIGUOUS_PROFILE: 'More than one active profile matches this user.',
  DUPLICATE_DATA: 'Duplicate daily or progression records need review.',
  CONFIG_LIMIT: 'The dashboard configuration limit was reached.'
}

function localDate(now, timeZone) {
  return now.toLocaleDateString('sv-SE', { timeZone })
}

export function useDashboard(now, live) {
  const [started, setStarted] = useState(live)
  const [state, setState] = useState({})
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision(n => n + 1), [])
  useEffect(() => { if (live) setStarted(true) }, [live])
  useEffect(() => {
    if (!started) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), 25000)
    setState(s => ({...s, error:undefined, refreshing:true}))
    Promise.all([getDashboard(controller.signal),v2.dashboard(controller.signal)]).then(async ([legacy,overview])=>{
      const data=mergeDashboard(legacy,overview)
      if(controller.signal.aborted)return
      // Load the dashboard immediately; optional finance projection never blocks the other cards.
      clearTimeout(timer)
      setState({data:{...data,v2:{...data.v2,financeLoading:overview.profile.savingsGoal>0}}})
      if(!(overview.profile.savingsGoal>0))return
      let currentFinance=null,financeUnavailable=false
      try {
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])
        const finance=await v2.finance(data.date,data.date,signal)
        currentFinance=finance.items?.find(row=>row.date===data.date)||null
      } catch {
        financeUnavailable=true
      }
      if(!controller.signal.aborted)setState({data:{...data,v2:{...data.v2,currentFinance,financeUnavailable}}})
    }).catch(error => {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
      setState(s => ({ ...s, refreshing:false, error: error.message || 'NETWORK' }))
    }).finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [started, revision])
  // Compare successive client dates so an inaccurate device clock cannot cause a fetch loop.
  const zone = state.data?.timeZone
  const day = zone && localDate(now, zone)
  const previous = useRef(null)
  useEffect(() => {
    if (!live || !day) return
    if (previous.current && previous.current !== day) reload()
    previous.current = day
  }, [day, live])
  return { ...state, reload }
}

export default function LiveDashboard({data,error,reload,now,options,today}) {
  const [failed,setFailed]=useState(false)
  if(!data)return <GlassCard className="m-live">{!today&&<h1 id="page-title" tabIndex={-1}>Dashboard</h1>}{error?<><p role="alert">{errors[error]||'Could not load Salesforce data.'}</p>{error==='SESSION_EXPIRED'?<button onClick={()=>(sessionStorage.setItem('mark07:returnPath',location.hash.slice(1)),login().catch(()=>setFailed(true)))}>Sign in again</button>:<button onClick={reload}>Retry</button>}{failed&&<p>Unable to start sign-in.</p>}</>:<Loader/>}</GlassCard>
  const date=now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
  const clock=now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:!options.clock24})
  const title=greeting(now.getHours())+(data.profile?.displayName?', '+data.profile.displayName:'')
  return <>
    {error&&<GlassCard><Status error={error}/><button onClick={reload}>Retry</button></GlassCard>}
    <Dashboard data={data} now={now} reload={reload} title={title} date={date} clock={clock}/>
  </>
}
