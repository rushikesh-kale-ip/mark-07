import EclipseLogin from './EclipseLogin'
import Launch from './components/layout/Launch'
import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import LiveDashboard, { useDashboard } from './components/dashboard/LiveDashboard'
import DayForms from './components/day/DayForms'
import DayHistory from './components/day/DayHistory'
import {DayStateProvider} from './components/day/DayState'
import Tasks from './components/live/Tasks'
import { Knowledge, Phases, Profile, Notifications } from './components/live/Catalog'
import Rewards from './components/live/Rewards'
import Backup from './components/live/Backup'
import Personal,{Goals,readPreferences,preferenceKey} from './components/pages/Personal'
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
import './styles/v21.css'
import './styles/v22.css'
import { HashRouter, Routes, Route, Navigate, useLocation } from "react-router"
import { login, handleCallback, logout } from "./services/authService"

const returnKey = 'mark07:returnPath'
function knownRoute(route) {
  return typeof route === 'string' && Object.hasOwn(pages, route.split('?')[0])
}

function AuthenticatedApp({onLogout}) {
  const [now, setNow] = useState(() => new Date())
  const {pathname} = useLocation()
  const dashboard = useDashboard(now, true)
  const today = dateKey(now)
  const serverDate = dashboard.data?.date
  const dateMismatch = !!serverDate && serverDate !== today
  const [options, setOptions] = useState(readPreferences)
  useEffect(()=>{try{localStorage.setItem(preferenceKey,JSON.stringify(options))}catch{}},[options])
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

  return <AppShell inbox={header} motion={options.reduce ? "reduce" : "system"} phase={dashboard.data?.phase} onLogout={onLogout}>
    {pathname !== '/dashboard' && <div className="page-intro">
      <div><h1 id="page-title" tabIndex={-1}>{pages[pathname]}</h1>
        {(serverDate||today) && <small>{serverDate||today}</small>}</div>

    </div>}
    <div className="reflection-page">
      {dateMismatch && <p className="m07-error" role="status">Device date {today} differs from Salesforce date {serverDate}. Records use the Salesforce date.</p>}
      <DayStateProvider>
      <Routes>
        <Route path="/dashboard" element={<LiveDashboard {...dashboard} now={now} options={options} />} />
        <Route path="/today" element={dated(<DayForms today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh}/>)} />
        <Route path="/tasks" element={dated(<Tasks today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh} />)} />
        <Route path="/today-score" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile} scoresOnly/>)} />
        <Route path="/journal" element={dated(<DayForms today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh} journalOnly/>)} />
        <Route path="/progress" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile} overview={dashboard.data?.v2} graphs/>)} />
        <Route path="/calendar" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile}/>)} />
        <Route path="/rewards" element={<Rewards dashboard={dashboard.data} />} />
        <Route path="/library" element={<Knowledge onChange={refresh} />} />
        <Route path="/personality" element={<Knowledge type="Personality" onChange={refresh} />} />
        <Route path="/skills" element={<Navigate to="/configuration" replace/>}/>
        <Route path="/configuration" element={<Personal dashboard={dashboard.data} onChange={refresh} options={options} setOptions={setOptions}/>} />
        <Route path="/profile" element={<Profile dashboard={dashboard.data} onChange={refresh} />} />
        <Route path="/phase" element={<Phases onChange={refresh} />} />
        <Route path="/goals" element={<Goals/>} />
        <Route path="/notifications" element={<Notifications onChange={refresh} />} />
        <Route path="/backup" element={dated(<Backup onChange={refresh} profile={dashboard.data?.v2?.profile} />)} />
        {['/settings','/preferences'].map(path => <Route key={path} path={path} element={<Navigate to="/configuration?tab=app" replace/>} />)}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </DayStateProvider>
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

  async function signOut(){
    setAuthenticated(false)
    setError('')
    setLoading(true)
    const revoked=await logout()
    setLoading(false)
    if(!revoked)setError('Signed out of MARK 07. Salesforce token revocation could not be confirmed.')
  }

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
      ? <HashRouter><AuthenticatedApp onLogout={signOut}/></HashRouter>
      : <EclipseLogin loading={loading} onLogin={startLogin} error={error} />)}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline mode unavailable'))
}
