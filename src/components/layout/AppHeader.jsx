import React, { useEffect, useRef, useState } from 'react'
import Icon from '../common/Icon'
import {api} from '../../services/mark07Api'
import {useRemote} from '../../hooks/useRemote'
import {formatDate} from '../live/Common'
import ThemeToggle from '../common/ThemeToggle'

import { Link } from 'react-router'
import { personalPages } from '../../config/navigation'

export default function AppHeader({ title, date, displayName, onLogout, theme, onThemeChange }) {
  const [expanded, setExpanded] = useState(false)
  const [notices,setNotices]=useState(false)
  const plans=useRemote(api.plans)
  const bell=useRef(null)
  useEffect(()=>{const refresh=()=>plans.reload();window.addEventListener('focus',refresh);window.addEventListener('m07:plans-changed',refresh);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('m07:plans-changed',refresh)}},[plans.reload])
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
        <button type="button" className="round-control m07-bell" ref={bell} aria-label="Upcoming plans" aria-expanded={notices} aria-controls="m07-notifications" onClick={()=>{setExpanded(false);setNotices(v=>!v);plans.reload()}}><Icon name="bell"/>{!!plans.data?.length&&<span className="m07-bell-count">{plans.data.length}</span>}</button>
        <section className="header-panel m07-notification-panel" id="m07-notifications" hidden={!notices}>
          <h2>Upcoming plans</h2>
          {plans.error?<p>Could not load plans. <button onClick={plans.reload}>Retry</button></p>:plans.loading&&!plans.data?<p>Loading…</p>:!plans.data?.length?<p>No pending plans.</p>:<ul>{[...plans.data].sort((a,b)=>a.Due_Date__c.localeCompare(b.Due_Date__c)).map(p=><li key={p.key}><Icon name="calendar" size={17}/><span><strong>{p.Name}</strong><small>{formatDate(p.Due_Date__c)}</small></span></li>)}</ul>}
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
          <button className="v22-logout" type="button" onClick={()=>{setExpanded(false);onLogout()}}><Icon name="logout"/>Sign out</button>
        </section>
      </div>
    </header>
  )
}
