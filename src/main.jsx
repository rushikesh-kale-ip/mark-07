import EclipseLogin from './EclipseLogin'
import Launch from './components/layout/Launch'
import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Insights, Rewards } from './components/dashboard/Insights'
import Calendar from './components/dashboard/Calendar'
import LiveDashboard, { useDashboard } from './components/dashboard/LiveDashboard'
import { Tasks, CheckIn } from './components/dashboard/Daily'
import { seedHistory } from './components/dashboard/tracking'
import { dateKey } from './components/dashboard/dates'
import { dashboardPreview, dailyHistory, sampleTasks, notices, reading } from './mocks/api1'
import Personal from './components/pages/Personal'
import Library from './components/pages/Library.jsx'
import ThemeProvider from './theme/ThemeProvider'
import { watchMinute } from './components/layout/clock'
import AppShell from './components/layout/AppShell'
import { DailyNavigation } from './components/layout/Navigation'
import { pages, personalPages } from './config/navigation'
import GlassCard from './components/common/GlassCard'
import './styles/tokens.css'
import './styles/typography.css'
import './styles/background.css'
import './styles/glass.css'
import './style.css'
import './styles/layout.css'
import './styles/dashboard.css'
import './styles/insights.css'
import './styles/daily.css'
import './styles/pages.css'
import './eclipse-login.css'
import './styles/tracking.css'
import './styles/live.css'
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router"
import { login, handleCallback } from "./services/authService"

const prefix = 'mark07:reflection:'
function stored(key) {
  try { return localStorage.getItem(prefix + key) } catch { return null }
}
const dateFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function Journal({ day }) {
  const [saved, setSaved] = useState(() => stored(day))
  const [value, setValue] = useState(saved || '')
  const [error, setError] = useState('')
  function save(text) {
    try {
      if (text) localStorage.setItem(prefix + day, text)
      else localStorage.removeItem(prefix + day)
      setSaved(text || null)
      setValue(text)
      setError('')
    } catch { setError('Unable to save. Check browser storage.') }
  }
  return <GlassCard className="journal">
    <label htmlFor="note">What’s on your mind, Rushi?</label>
    <div className="box">
      <textarea id="note" rows="6" placeholder="One thought for today…" value={value} onChange={e => setValue(e.target.value)} />
      <div className="row"><small role="status">{error || (saved && saved === value ? 'Saved on this device' : 'Only on this device')}</small>
        {saved && saved === value ? <button className="remove" onClick={() => save('')}>Delete</button> :
          <button disabled={!value.trim()} onClick={() => save(value.trim())}>Save thought</button>}</div>
    </div>
  </GlassCard>
}

const returnKey = 'mark07:returnPath'

function AuthenticatedApp() {
  const [now, setNow] = useState(() => new Date())
  const day = dateFormat.format(now)
  const [plans, setPlans] = useState(() => sampleTasks(dateKey(now)))
  const [checkIn, setCheckIn] = useState(null)
  const [records, setRecords] = useState(() => seedHistory(now, dailyHistory))
  const today = dateKey(now)
  const data = { ...dashboardPreview, metrics: records[today]?.metrics || {} }
  const taskProps = { now, plans, setPlans }
  const checkProps = {
    entry: checkIn?.day === day ? checkIn : null,
    onSave: entry => setCheckIn({ day, ...entry })
  }
  const pathname = useLocation().pathname
  const live = pathname === '/dashboard' || pathname === '/today'
  const dashboard = useDashboard(now, live)
  const [items, setItems] = useState(reading)
  const [options, setOptions] = useState({ reduce: false, clock24: false, indicator: true, links: true })
  const [read, setRead] = useState([])
  const inbox = { read, setRead, indicator: options.indicator && read.length < notices.length }

  const header = live ? {
    live: true, displayName: dashboard.data?.profile.displayName,
    count: dashboard.data?.unreadCount,
    indicator: options.indicator && dashboard.data?.unreadCount > 0
  } : inbox

  useEffect(() => watchMinute(next => {
    setNow(current => Math.floor(next.getTime() / 60000) === Math.floor(current.getTime() / 60000) ? current : next)
  }), [])

  return (
      <AppShell inbox={header} motion={options.reduce ? "reduce" : "system"} phase={live ? dashboard.data?.phase : dashboardPreview.phase}>
        {!live && <div className="page-intro">
          <div>
            <h1 id="page-title" tabIndex={-1}>{pages[pathname]}</h1>
            <small>Preview · Changes here won’t sync to Salesforce</small>
          </div>
          {options.links && <DailyNavigation />}
        </div>}
        <div className="reflection-page">
          <Routes>
            {['/dashboard', '/today'].map(path => <Route key={path} path={path} element={
              <LiveDashboard {...dashboard} now={now} options={options} today={path === '/today'} />
            } />)}
            <Route path="/tasks" element={<Tasks key={day} {...taskProps} />} />
            <Route path="/journal" element={<>
              <CheckIn key={day} {...checkProps} />
              <Journal key={day + "-note"} day={day} />
            </>} />
            <Route path="/progress" element={<Insights now={now} records={records} metrics={data.metrics} />} />
            <Route path="/rewards" element={<Rewards />} />
            <Route path="/calendar" element={<Calendar records={records} now={now} plans={plans} setPlans={setPlans} />} />
            <Route path="/library" element={<Library items={items} onChange={setItems} />} />
            {[...Object.keys(personalPages), '/settings', '/notifications'].map(path =>
              <Route key={path} path={path} element={<Personal path={path} inbox={inbox} options={options} setOptions={setOptions} />} />
            )}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>
      </AppShell>
  )
}

// Keep OAuth on the registered callback URL. Restore only a known internal
// route after authService has validated the callback and exchanged the code.
function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function initializeAuth() {
      const key = 'mark07_logged_in';

      try {
        const resume = sessionStorage.getItem(key) === 'true';

        sessionStorage.removeItem(key);

        if (await handleCallback()) {

          const saved = location.hash.slice(1) ||
            sessionStorage.getItem(returnKey)

          sessionStorage.removeItem(returnKey);

          const path = Object.hasOwn(pages, saved)
            ? saved
            : '/dashboard';

          window.history.replaceState(
            null,
            '',
            location.pathname + '#' + path
          );

          sessionStorage.setItem(key, 'true');

          setAuthenticated(true);

        } else if (resume) {

          const path = location.hash.slice(1);

          sessionStorage.setItem(
            returnKey,
            Object.hasOwn(pages, path) ? path : '/dashboard'
          );

          await login();
          return;
        }

      } catch (err) {
        setError(err.message);
      }

      setLoading(false);
    }
    initializeAuth()
  }, [])

  async function startLogin() {
    try {
      setError('')
      const path = window.location.hash.slice(1)
      sessionStorage.setItem(returnKey, Object.hasOwn(pages, path) ? path : '/dashboard')
      await login()
    } catch (err) {
      setError(err.message)
    }
  }

  return <>
    <Launch loading={loading} />
    {!loading && (authenticated
      ? <HashRouter><AuthenticatedApp /></HashRouter>
      : <EclipseLogin loading={loading} onLogin={startLogin} error={error} />)}
  </>
}

createRoot(document.getElementById('root')).render(<ThemeProvider><App /></ThemeProvider>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline mode unavailable'))
}
