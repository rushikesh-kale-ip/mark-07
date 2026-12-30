import React, { useEffect, useState } from 'react'
import {formatClock} from './components/common/timeDisplay.js'
import { watchMinute } from './components/layout/clock'
import {Wordmark} from './components/layout/Brand'
import ThemeToggle from './components/common/ThemeToggle'
import BackgroundScene from './components/layout/BackgroundScene'

function Fingerprint() {
  return <div className="e7-print" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M14 13Q31 -1 50 13M7 31C8 6 51 1 57 29M8 41C13 36 9 26 18 20C31 10 51 18 51 33Q51 41 56 44"/>
      <path d="M12 48C21 39 14 30 23 24C31 18 45 23 45 33Q45 46 52 50M17 53Q25 44 25 34C25 25 38 25 38 34Q38 48 46 55M32 34Q32 49 24 57M33 50L38 59"/>
    </svg>
  </div>
}

export default function EclipseLogin({ onLogin, error, loading, theme, onThemeChange, finishingLogout }) {
  const [pending, setPending] = useState(false)
  const [now,setNow]=useState(()=>new Date())
  useEffect(()=>watchMinute(setNow),[])
  useEffect(() => {
    const reset = () => setPending(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])
  async function connect() {
    if (pending || loading) return
    setPending(true)
    try { await onLogin() } finally { setPending(false) }
  }
  return (
    <main className="glass-app entry-screen">
      <BackgroundScene />
      <div className="m07-entry-top">
        <header className="m07-welcome-clock"><span className="brand wordmark"><Wordmark/></span>{onThemeChange&&<ThemeToggle theme={theme} onChange={onThemeChange}/>}</header>
      </div>
      <div className="eclipse-copy m07-entry-heading">
        <h1>Welcome to MARK 07</h1>
        <time className="m07-entry-date" dateTime={now.toISOString()}>{now.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · {formatClock(now)}</time>
      </div>
      <div className="eclipse-art m07-entry-art" aria-hidden="true" />
      <div className="m07-entry-bottom">
      <div className="m07-welcome-motivation"><h2>One day <em>at a time.</em></h2><p>What’s one thing you can do today?</p></div>
      <div className="e7-action">
        <button type="button" onClick={connect} disabled={loading || pending}>
          <Fingerprint />
          {loading ? 'Checking session…' : pending ? 'Connecting…' : finishingLogout ? 'Finish Salesforce sign-out' : 'Verify your identity'}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
      </div>
    </main>
  )
}
