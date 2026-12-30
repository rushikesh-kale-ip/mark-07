import React, { useEffect, useRef, useState } from 'react'
import Icon from '../common/Icon'
import ThemeToggle from '../common/ThemeToggle'

import { Link } from 'react-router'
import { personalPages } from '../../config/navigation'

export default function AppHeader({ title, date, displayName, onLogout, theme, onThemeChange }) {
  const [expanded, setExpanded] = useState(false)
  const name = displayName?.trim() || 'Profile'
  const controls = useRef(null)
  const profile = useRef(null)

  useEffect(() => {
    if (!expanded) return
    function dismiss(event) {
      if (!controls.current?.contains(event.target)) setExpanded(false)
    }
    function escape(event) {
      if (event.key !== 'Escape') return
      setExpanded(false)
      profile.current?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])

  return (
    <header className="app-header">
      {title && <div className="page-intro"><div>
        <h1 id="page-title" tabIndex={-1}>{title}</h1>
        <time dateTime={date}>{date}</time>
      </div></div>}
      <div className="header-controls" ref={controls}>
        {onThemeChange&&<ThemeToggle theme={theme} onChange={onThemeChange}/>}
        <button type="button" className="round-control avatar" ref={profile} aria-label="Profile"
          aria-expanded={expanded} aria-controls="profile-menu"
          onClick={() => setExpanded(open => !open)}><span className="m07-profile-initial" aria-hidden="true">{Array.from(name)[0].toUpperCase()}</span></button>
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
