import React, { useRef, useLayoutEffect } from 'react'
import { useLocation } from 'react-router'
import { pages } from '../../config/navigation'
import AppHeader from './AppHeader'
import BackgroundScene from './BackgroundScene'
import Sidebar from './Sidebar'
import {playTouchRouteMotion} from '../../services/touchMotion.js'

export default function AppShell({ children, overlay, phase, displayName, date, motion, onLogout, theme, onThemeChange }) {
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
    if (previousPath.current !== pathname) {
      focusContent()
      playTouchRouteMotion(document.querySelector('.reflection-page'))
    }
    previousPath.current = pathname
    return () => { document.title = original }
  }, [pathname, title])

  function touchFeedback(event){
    if(event.pointerType!=='touch'||motion==='reduce'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    if(event.target.closest?.('.m07-touch-motion'))return
    const target=event.target.closest?.('button:not(:disabled),a,summary')
    target?.animate?.([{opacity:.68},{opacity:1}],{duration:340,easing:'ease-out'})
  }

  return (
    <div className="glass-app" data-motion={motion} onPointerUp={touchFeedback}>
      <button type="button" className="skip-navigation" onClick={focusContent}>Skip to content</button>
      <BackgroundScene />
      <div className="glass-surface app-frame">
        <Sidebar phase={phase} />
        <main className="app-main" aria-labelledby="page-title">
          <AppHeader key={pathname} title={pathname === '/dashboard' ? null : title} date={date} displayName={displayName} onLogout={onLogout} theme={theme} onThemeChange={onThemeChange}/>
          {children}
        </main>
      </div>
      {overlay}
    </div>
  )
}
