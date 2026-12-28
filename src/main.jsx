import EclipseLogin from './EclipseLogin'
import Launch from './components/layout/Launch'
import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import LiveDashboard, { useDashboard } from './components/dashboard/LiveDashboard'
import Record from './components/live/Record'
import DayForms from './components/day/DayForms'
import DayHistory from './components/day/DayHistory'
import {DayPreviewProvider} from './components/day/Preview'
import Tasks from './components/live/Tasks'
import { Skills, Configuration, Knowledge, Phases, Profile, Notifications } from './components/live/Catalog'
import { Calendar, Progress, Rewards } from './components/live/History'
import Backup from './components/live/Backup'
import Personal from './components/pages/Personal'
import { watchMinute } from './components/layout/clock'
import AppShell from './components/layout/AppShell'
import { dateKey } from './components/dashboard/dates'
import { pages } from './config/navigation'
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
import './styles/integration.css'
import './styles/living.css'
import './styles/pearl.css'
import './styles/chroma.css'
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router"
import { login, handleCallback } from "./services/authService"

const returnKey = 'mark07:returnPath'
function knownRoute(route) {
  return typeof route === 'string' && Object.hasOwn(pages, route.split('?')[0])
}

function AuthenticatedApp() {
  const [now, setNow] = useState(() => new Date())
  const {pathname,search} = useLocation()
  const params = new URLSearchParams(search)
  const liveForm = params.get('live') === '1'
  const previewHistory = params.get('preview') === '1'
  const dashboard = useDashboard(now, true)
  const today = dateKey(now)
  const serverDate = dashboard.data?.date
  const dateMismatch = !!serverDate && serverDate !== today
  const [options, setOptions] = useState({ reduce: false, clock24: false, indicator: true })
  const header = {
    live: true, displayName: dashboard.data?.profile?.displayName,
    count: dashboard.data?.unreadCount,
    indicator: options.indicator && dashboard.data?.unreadCount > 0
  }
  useEffect(() => watchMinute(next => {
    setNow(current => Math.floor(next.getTime() / 60000) === Math.floor(current.getTime() / 60000) ? current : next)
  }), [])
  const refresh = dashboard.reload
  // Salesforce day is authoritative. Do not write to a guessed device-local date.
  const dated = component => serverDate ? component : <LiveDashboard {...dashboard} now={now} options={options} today />

  return <AppShell inbox={header} motion={options.reduce ? "reduce" : "system"} phase={dashboard.data?.phase}>
    {pathname !== '/dashboard' && <div className="page-intro">
      <div><h1 id="page-title" tabIndex={-1}>{pages[pathname]}</h1>
        {today && <small>{today}</small>}</div>

    </div>}
    <div className="reflection-page">
      {dateMismatch && <p className="m07-error" role="status">Device date {today} differs from Salesforce date {serverDate}. Align your Salesforce user timezone to save today’s data safely.</p>}
      <DayPreviewProvider today={today}>
      {['/progress','/calendar'].includes(pathname)&&!previewHistory&&<a className="text-link" href={'#'+pathname+'?preview=1'}>View sample history ↗</a>}
      {['/today','/journal'].includes(pathname)&&liveForm&&<a className="text-link" href={'#'+pathname}>Open six-form preview ↗</a>}
      <Routes>
        <Route path="/dashboard" element={<LiveDashboard {...dashboard} now={now} options={options} />} />
        <Route path="/today" element={!liveForm ? <DayForms today={today}/> : dated(<Record date={today} onChange={refresh} dateMismatch={dateMismatch} />)} />
        <Route path="/tasks" element={dated(<Tasks today={serverDate} onChange={refresh} dateMismatch={dateMismatch} />)} />
        <Route path="/journal" element={!liveForm ? <DayForms today={today} journalOnly/> : dated(<Record date={today} onChange={refresh} journalOnly dateMismatch={dateMismatch} />)} />
        <Route path="/progress" element={previewHistory ? <DayHistory today={today} graphs/> : dated(<Progress today={serverDate} />)} />
        <Route path="/calendar" element={previewHistory ? <DayHistory today={today}/> : dated(<Calendar today={serverDate} />)} />
        <Route path="/rewards" element={<Rewards dashboard={dashboard.data} />} />
        <Route path="/library" element={<Knowledge onChange={refresh} />} />
        <Route path="/personality" element={<Knowledge type="Personality" onChange={refresh} />} />
        <Route path="/skills" element={<Skills dashboard={dashboard.data} onChange={refresh} />} />
        <Route path="/configuration" element={<Configuration onChange={refresh} />} />
        <Route path="/profile" element={<Profile onChange={refresh} />} />
        <Route path="/phase" element={<Phases onChange={refresh} />} />
        <Route path="/goals" element={<Phases onChange={refresh} goals />} />
        <Route path="/notifications" element={<Notifications onChange={refresh} />} />
        <Route path="/backup" element={<Backup onChange={refresh} />} />
        {['/settings','/preferences'].map(path => <Route key={path} path={path} element={<Personal path={path} options={options} setOptions={setOptions} />} />)}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </DayPreviewProvider>
    </div>
  </AppShell>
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

          const path = knownRoute(saved)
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
            knownRoute(path) ? path : '/dashboard'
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
      sessionStorage.setItem(returnKey, knownRoute(path) ? path : '/dashboard')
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

createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline mode unavailable'))
}
