import React, { useEffect, useRef, useState } from 'react'
import Icon from '../common/Icon'
import ThemeToggle from './ThemeToggle'

import { Link } from 'react-router'
import { personalPages } from '../../config/navigation'
import { Inbox } from '../pages/Personal'

export default function AppHeader({ title, inbox }) {
  const [expanded, setExpanded] = useState(null)
  const name = inbox.live ? inbox.displayName || 'Profile' : 'Rushikesh Kale'
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
  const controls = useRef(null)
  const profile = useRef(null)
  const bell = useRef(null)

  useEffect(() => {
    if (!expanded) return
    function dismiss(event) {
      if (!controls.current?.contains(event.target)) setExpanded(null)
    }
    function escape(event) {
      if (event.key !== 'Escape') return
      setExpanded(null)
      const trigger = expanded === 'profile' ? profile : bell
      trigger.current?.focus()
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

  function toggle(name) {
    setExpanded(expanded === name ? null : name)
  }

  return (
    <header className="app-header">
      <div className="section-title">{title}</div>
      <div className="header-controls" ref={controls}>
        <button type="button" className="round-control" ref={bell} aria-label={inbox.indicator ? "Notifications, unread items" : "Notifications"}
          aria-expanded={expanded === 'notifications'} aria-controls="notifications"
          onClick={() => toggle('notifications')}>
          <Icon name="bell" />
          {inbox.indicator && <span className="unread-dot" aria-hidden="true" />}
        </button>
        <section className="header-panel" id="notifications" hidden={expanded !== 'notifications'}>
          <h2>Notifications</h2>
          {inbox.live
            ? <p>{inbox.count == null ? 'Count unavailable' : inbox.count + ' unread'}</p>
            : <Inbox {...inbox} compact onClose={() => setExpanded(null)} />}
        </section>
        <ThemeToggle />
        <span className="control-divider" aria-hidden="true" />
        <button type="button" className="round-control avatar" ref={profile} aria-label="Profile"
          aria-expanded={expanded === 'profile'} aria-controls="profile-menu"
          onClick={() => toggle('profile')}>{initials}</button>
        <section className="header-panel" id="profile-menu" hidden={expanded !== 'profile'}>
          <h2>{name}</h2>
          {Object.entries(personalPages).map(([to, label]) => (
            <Link key={to} to={to} onClick={() => setExpanded(null)}>{label}</Link>
          ))}
          <Link className="compact-settings" to="/settings" onClick={() => setExpanded(null)}>Settings</Link>
          <button type="button" disabled>Logout <small>Unavailable</small></button>
        </section>
      </div>
    </header>
  )
}
