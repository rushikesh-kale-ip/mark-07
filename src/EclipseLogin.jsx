import React, { useEffect, useState } from 'react'
import { Wordmark } from './components/layout/Brand'
import ThemeToggle from './components/layout/ThemeToggle'
import BackgroundScene from './components/layout/BackgroundScene'
import greetings from './greetings.json'

function pickGreeting() {
  let last
  try { last = localStorage.getItem('mark07:greeting') } catch {}
  const choices = greetings.filter(text => text !== last)
  return choices[Math.floor(Math.random() * choices.length)] || greetings[0] || 'One day at a time.'
}

function Fingerprint() {
  return <div className="e7-print" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M14 13Q31 -1 50 13M7 31C8 6 51 1 57 29M8 41C13 36 9 26 18 20C31 10 51 18 51 33Q51 41 56 44"/>
      <path d="M12 48C21 39 14 30 23 24C31 18 45 23 45 33Q45 46 52 50M17 53Q25 44 25 34C25 25 38 25 38 34Q38 48 46 55M32 34Q32 49 24 57M33 50L38 59"/>
    </svg>
  </div>
}

export default function EclipseLogin({ onLogin, error, loading }) {
  const [greeting] = useState(pickGreeting)
  useEffect(() => {
    if (!loading) {
      try { localStorage.setItem('mark07:greeting', greeting) } catch {}
    }
  }, [greeting, loading])
  const [pending, setPending] = useState(false)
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
      <header className="entry-header">
        <div className="wordmark"><Wordmark /></div>
        <ThemeToggle />
      </header>
      <section className="glass-card sign-in">
        <h1>Welcome, Rushikesh</h1>
        <p>{greeting}</p>
        <div className="e7-action">
          <button type="button" onClick={connect} disabled={loading || pending} aria-describedby="e7-hint">
            <Fingerprint />
            {loading ? 'Checking session\u2026' : pending ? 'Connecting\u2026' : 'Continue with Salesforce'}
          </button>
          <small id="e7-hint">Tap the fingerprint to sign in</small>
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    </main>
  )
}
