import {AiraDock} from './components/pages/Superintelligence'
import {rememberJarvis} from './services/jarvisActions'
import Notepad from './components/pages/Notepad'
import EclipseLogin from './EclipseLogin'
import Launch from './components/layout/Launch'
import React, { useState, useEffect, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import LiveDashboard, { useDashboard } from './components/dashboard/LiveDashboard'
import DayForms from './components/day/DayForms'
import TimeLog from './components/day/TimeLog.jsx'
import DayHistory from './components/day/DayHistory'
import {DayStateProvider} from './components/day/DayState'
import Tasks from './components/live/Tasks'
import { Knowledge, Phases, Profile, Skills } from './components/live/Catalog'
import {Plans,NotificationSettings} from './components/pages/Notifications'
import Rewards from './components/live/Rewards'
import Studio,{Summary} from './components/pages/Studio'
import Backup from './components/live/Backup'
import Personal,{Goals,Notes,Preferences,ConfigurationBack,readPreferences,preferenceKey} from './components/pages/Personal'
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
import './styles/glass-consistency.css'
import './styles/theme-polish.css'
import './styles/notifications.css'
import './styles/notepad.css'
import './styles/studio.css'
import {installTouchMotion} from './services/touchMotion.js'
import {getTheme,applyTheme} from './services/theme.js'
import { HashRouter, Routes, Route, Navigate } from "react-router"
import { login, handleCallback, logout, logoutBrowser, wantsResume } from "./services/authService"

const returnKey = 'mark07:returnPath'
function knownRoute(route) {
  return typeof route === 'string' && Object.hasOwn(pages, route.split('?')[0])
}

function AuthenticatedApp({onLogout,theme,onThemeChange}) {
  // Volatile draft survives route changes, never a sign-out or page reload.
  const noteDraft=React.useRef(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(installTouchMotion,[])

  const dashboard = useDashboard(now, true)
  const today = dateKey(now)
  const serverDate = dashboard.data?.date
  const dateMismatch = !!serverDate && serverDate !== today
  const [options, setOptions] = useState(readPreferences)
  useEffect(()=>{try{localStorage.setItem(preferenceKey,JSON.stringify(options))}catch{}},[options])
  useEffect(() => watchMinute(next => {
    setNow(current => Math.floor(next.getTime() / 60000) === Math.floor(current.getTime() / 60000) ? current : next)
  }), [])
  const refresh = dashboard.reload
  // Salesforce day is authoritative. Do not write to a guessed device-local date.
  const dated = component => serverDate ? component : <LiveDashboard {...dashboard} now={now} options={options} today />

  return <AppShell displayName={dashboard.data?.profile?.displayName} date={serverDate||today} motion={options.reduce ? "reduce" : "system"} phase={dashboard.data?.phase} onLogout={onLogout} theme={theme} onThemeChange={onThemeChange} overlay={<AiraDock today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh}/>}>
    <div className="reflection-page">
      {dateMismatch && <p className="m07-error" role="status">Device date {today} differs from Salesforce date {serverDate}. Records use the Salesforce date.</p>}
      <DayStateProvider>
      <Routes>
        <Route path="/dashboard" element={<LiveDashboard {...dashboard} now={now} options={options} />} />
        <Route path="/today" element={dated(<DayForms today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh}/>)} />
        <Route path="/tasks" element={dated(<ConfigurationBack><Tasks today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh}/></ConfigurationBack>)} />
        <Route path="/today-score" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile} scoresOnly/>)} />
        <Route path="/journal" element={dated(<DayForms today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh} journalOnly/>)} />
        <Route path="/progress" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile} overview={dashboard.data?.v2} graphs/>)} />
        <Route path="/calendar" element={dated(<DayHistory today={serverDate} profile={dashboard.data?.v2?.profile}/>)} />
        <Route path="/rewards" element={<Rewards dashboard={dashboard.data} />} />
        <Route path="/library" element={<ConfigurationBack><Knowledge onChange={refresh}/></ConfigurationBack>}/>
        <Route path="/notes" element={<ConfigurationBack><Notes onChange={refresh}/></ConfigurationBack>}/>
        <Route path="/time-log" element={dated(<TimeLog today={serverDate} profile={dashboard.data?.v2?.profile} onChange={refresh}/>)}/>
        <Route path="/personality" element={<Knowledge type="Personality" onChange={refresh} />} />
        <Route path="/skills" element={<ConfigurationBack><Skills dashboard={dashboard.data} onChange={refresh}/></ConfigurationBack>}/>
        <Route path="/configuration" element={dated(<Personal today={serverDate} profile={dashboard.data?.v2?.profile}/>)} />
        <Route path="/superintelligence" element={<Navigate to="/dashboard" replace state={{aira:true}}/>} />
        <Route path="/studio" element={<ConfigurationBack><Studio onChange={refresh}/></ConfigurationBack>} />
        <Route path="/ai-summary" element={dated(<ConfigurationBack><Summary today={serverDate}/></ConfigurationBack>)} />
        <Route path="/notepad" element={<ConfigurationBack><Notepad scratch={noteDraft}/></ConfigurationBack>} />
        <Route path="/plans" element={dated(<ConfigurationBack><Plans today={serverDate}/></ConfigurationBack>)} />
        <Route path="/notification-settings" element={<ConfigurationBack><NotificationSettings/></ConfigurationBack>} />
        <Route path="/profile" element={<Profile dashboard={dashboard.data} onChange={refresh} />} />
        <Route path="/phase" element={<Phases onChange={refresh} />} />
        <Route path="/goals" element={<ConfigurationBack><Goals onChange={refresh}/></ConfigurationBack>}/>
        <Route path="/backup" element={dated(<Backup onChange={refresh} profile={dashboard.data?.v2?.profile} />)} />
        <Route path="/settings" element={<Navigate to="/preferences" replace/>}/>
        <Route path="/preferences" element={<Preferences options={options} setOptions={setOptions} theme={theme} onThemeChange={onThemeChange}/>}/>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </DayStateProvider>
    </div>
  </AppShell>
}

// Keep OAuth on the registered callback URL. Restore only a known internal
// route after authService has validated the callback and exchanged the code.
function App() {
  const [theme,setTheme]=useState(getTheme)
  useLayoutEffect(()=>applyTheme(theme),[theme])
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [needsBrowserLogout,setNeedsBrowserLogout]=useState(false)

  useEffect(() => {
    async function initializeAuth() {
      try {
        sessionStorage.removeItem('mark07_logged_in');
        const callback = new URLSearchParams(location.search);
        const returning = callback.has('code') || callback.has('error');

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

          setAuthenticated(true);
        } else if (!returning && wantsResume() && navigator.onLine) {
          const path=location.hash.slice(1);
          sessionStorage.setItem(returnKey, knownRoute(path)?path:'/dashboard');
          await login(true);
          return;
        }
      } catch (err) {
        setError(err.message);
      }

      setLoading(false);
    }
    initializeAuth()
  }, [])

  useEffect(()=>{
    const end=()=>{rememberJarvis(false);setAuthenticated(false);setLoading(false)}
    window.addEventListener("mark07:session-ended",end);return()=>window.removeEventListener("mark07:session-ended",end)
  },[])

  async function signOut(){
    rememberJarvis(false)
    setAuthenticated(false)
    setNeedsBrowserLogout(false)
    setError('')
    setLoading(true)
    let revoked=false
    try { revoked=await logout() }
    finally {
      setLoading(false)
      if(!revoked){setNeedsBrowserLogout(true);setError('Signed out locally. Salesforce token revocation could not be confirmed. Finish Salesforce sign-out before signing in again.')}
      else logoutBrowser()
    }
  }

  async function startLogin() {
    if(needsBrowserLogout){logoutBrowser();return}
    try {
      setError('')
      const path = window.location.hash.slice(1)
      if(wantsResume() && await handleCallback()){
        window.history.replaceState(null,'',location.pathname+'#'+(knownRoute(path)?path:'/dashboard'))
        setAuthenticated(true);return
      }
      sessionStorage.setItem(returnKey, knownRoute(path) ? path : '/dashboard')
      await login()
    } catch (err) {
      setError(err.message)
    }
  }

  return <>
    <Launch loading={loading} />
    {!loading && (authenticated
      ? <HashRouter><AuthenticatedApp onLogout={signOut} theme={theme} onThemeChange={setTheme}/></HashRouter>
      : <EclipseLogin loading={loading} onLogin={startLogin} finishingLogout={needsBrowserLogout} error={error} theme={theme} onThemeChange={setTheme} />)}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(() => console.warn('Offline mode unavailable'))
}
