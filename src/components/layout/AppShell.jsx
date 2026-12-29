import React, { useRef, useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { pages } from '../../config/navigation'
import AppHeader from './AppHeader'
import BackgroundScene from './BackgroundScene'
import Sidebar from './Sidebar'

export default function AppShell({ children, phase, displayName, date, motion, onLogout }) {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const title = pathname === '/dashboard' ? 'Overview' : pages[pathname]

  function focusContent() {
    document.getElementById('page-title')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  useLayoutEffect(() => {
    const original = document.title
    document.title = (title || 'Dashboard') + ' | MARK 07'
    if (previousPath.current !== pathname) focusContent()
    previousPath.current = pathname
    return () => { document.title = original }
  }, [pathname, title])

  return (
    <div className="glass-app" data-motion={motion}>
      <button type="button" className="skip-navigation" onClick={focusContent}>Skip to content</button>
      <BackgroundScene />
      <div className="glass-surface app-frame">
        <Sidebar phase={phase} />
        <main className="app-main" aria-labelledby="page-title">
          <AppHeader key={pathname} title={pathname === '/dashboard' ? null : title} date={date} displayName={displayName} onLogout={onLogout}/>
          {children}
        </main>
      </div>
    </div>
  )
}
