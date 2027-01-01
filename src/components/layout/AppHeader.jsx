import React, { useEffect, useRef, useState } from 'react'
import Icon from '../common/Icon'
import {api} from '../../services/mark07Api'
import {useRemote,useMutation} from '../../hooks/useRemote'
import {formatDate,Status} from '../live/Common'
import ThemeToggle from '../common/ThemeToggle'

import { Link } from 'react-router'
import {controlPanelUrl} from '../../services/superintelligence'
import { personalPages } from '../../config/navigation'

export default function AppHeader({ title, date, displayName, onLogout, theme, onThemeChange }) {
  const [expanded, setExpanded] = useState(false)
  const [notices,setNotices]=useState(false)
  const inbox=useRemote(api.notificationInbox)
  const read=useMutation(inbox.reload)
  const bell=useRef(null)
  useEffect(()=>{
    let last=Date.now()
    const refresh=()=>{if(document.visibilityState!=='hidden'&&Date.now()-last>=60000){last=Date.now();inbox.reload()}}
    const pushed=event=>{if(event.data?.type==='m07:notification'){last=0;refresh()}}
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    navigator.serviceWorker?.addEventListener('message',pushed)
    const timer=setInterval(refresh,300000)
    return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);navigator.serviceWorker?.removeEventListener('message',pushed)}
  },[inbox.reload])
  const panel=controlPanelUrl()
  const name = displayName?.trim() || 'Profile'
  const controls = useRef(null)
  const profile = useRef(null)

  useEffect(() => {
    if (!expanded && !notices) return
    function dismiss(event) {
      if (!controls.current?.contains(event.target)) {setExpanded(false);setNotices(false)}
    }
    function escape(event) {
      if (event.key !== 'Escape') return
      setExpanded(false);setNotices(false)
      ;(notices?bell:profile).current?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded,notices])

  return (
    <header className="app-header">
      {title && <div className="page-intro"><div>
        <h1 id="page-title" tabIndex={-1}>{title}</h1>
        <time dateTime={date}>{date}</time>
      </div></div>}
      <div className="header-controls" ref={controls}>
        {onThemeChange&&<ThemeToggle theme={theme} onChange={onThemeChange}/>}
        <button type="button" className="round-control m07-bell" ref={bell} aria-label="Notifications" aria-expanded={notices} aria-controls="m07-notifications" onClick={()=>{setExpanded(false);setNotices(v=>!v);inbox.reload()}}><Icon name="bell"/>{!!inbox.data?.count&&<span className="m07-bell-count">{inbox.data.count}</span>}</button>
        <section className="header-panel m07-notification-panel" id="m07-notifications" hidden={!notices}>
          <div className="m07-inbox-heading"><h2>Notifications</h2>{!!inbox.data?.count&&<button type="button" disabled={read.busy||inbox.loading} onClick={()=>read.run(api.notificationReadAll,'Notifications cleared.')}>Mark all as read</button>}</div>
          <Status {...read}/>
          {inbox.error?<p>Could not load notifications. <button onClick={inbox.reload}>Retry</button></p>:inbox.loading&&!inbox.data?<p>Loading…</p>:!inbox.data?.items?.length?<p>No unread notifications.</p>:<ul>{inbox.data.items.map(p=><li key={p.Id}><Icon name="calendar" size={17}/><span><Link onClick={()=>setNotices(false)} to={/^\/(plans|ai-summary|rewards|tasks|today|time-log\?date=\d{4}-\d{2}-\d{2}&slot=\d{2})$/.test(p.Details__c)?p.Details__c:'/plans'}>{p.Name}</Link><small>{!p.Details__c||p.Details__c==='/plans'?'Plan · ':''}{formatDate(p.Due_Date__c)}</small></span><button type="button" disabled={read.busy||inbox.loading} aria-label={'Mark '+p.Name+' as read'} onClick={()=>read.run(()=>api.notificationRead(p.Id),'Marked as read.')}>✓</button></li>)}</ul>}
          <Link to="/plans" onClick={()=>setNotices(false)}><Icon name="edit"/>Manage plans</Link>
        </section>
        <button type="button" className="round-control avatar" ref={profile} aria-label="Profile"
          aria-expanded={expanded} aria-controls="profile-menu"
          onClick={() => {setNotices(false);setExpanded(open => !open)}}><span className="m07-profile-initial" aria-hidden="true">{Array.from(name)[0].toUpperCase()}</span></button>
        <section className="header-panel" id="profile-menu" hidden={!expanded}>
          <h2>{name}</h2>
          {Object.entries(personalPages).map(([to, label]) => (
            <Link key={to} to={to} onClick={() => setExpanded(false)}><Icon name={{'/profile':'people','/phase':'calendar','/backup':'archive','/preferences':'sun'}[to]||'settings'}/><span>{label}</span></Link>
          ))}
          {panel?<a href={panel}
            rel="noopener noreferrer" aria-label="Control Panel (opens in a new tab)" onClick={()=>setExpanded(false)}>
            <Icon name="settings"/><span>Control Panel</span>
          </a>:<button type="button" disabled title="Configure the published private Experience Cloud URL"><Icon name="settings"/><span>Control Panel · not configured</span></button>}
          <button className="v22-logout" type="button" onClick={()=>{setExpanded(false);onLogout()}}><Icon name="logout"/>Sign out</button>
        </section>
      </div>
    </header>
  )
}
