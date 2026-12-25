import React, {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import lines from './affirmations'
import './style.css'
import { login, handleCallback } from './services/authService';

const prefix = 'mark07:reflection:'
function stored(key) {
  try { return localStorage.getItem(prefix+key) } catch { return null }
}
function choose(previous) {
  const choices = lines.filter(line => line !== previous)
  const line = choices[Math.floor(Math.random()*choices.length)] || lines[0]
  try { localStorage.setItem(prefix+'last',line) } catch {}
  return line
}
const initial = choose(stored('last'))
const dateFormat = new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})

function Landscape(){
  return <div className="scene" aria-hidden="true">
    <div className="sun"/>
    <svg viewBox="0 0 1000 240" preserveAspectRatio="none">
      <path fill="#ed9971" d="M0 35L125 65 155 61 310 103 365 94 445 115 535 87 582 92 665 61 714 68 829 16 990 35 1000 35V240H0Z"/>
      <path fill="#c07661" d="M0 14L72 35 175 30 330 98 380 101 550 145 703 115 885 70 1000 54V240H0Z"/>
      <path fill="#805b60" d="M0 114L188 99 380 143 480 153 690 100 774 90 950 28 1000 20V240H0Z"/>
      <path fill="#424958" d="M0 55Q120 70 212 115T420 163L660 193 1000 102V240H0Z"/>
      <path fill="#253b4b" d="M0 165L210 180 410 194Q660 165 790 120L1000 65V240H0Z"/>
      <path fill="#102b39" d="M0 110Q95 125 200 162T530 202Q795 185 1000 127V240H0Z"/>
    </svg>
    <svg className="birds" viewBox="0 0 90 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M5 30q7 -1 11 5q2 -7 10 -9M33 10q10 0 14 6q4 -8 14 -9M64 32q6 0 9 4q3 -6 10 -6"/>
    </svg>
  </div>
}

function Journal({day}){
  const [saved,setSaved]=useState(()=>stored(day))
  const [value,setValue]=useState(saved || '')
  const [error,setError]=useState('')
  function save(text){
    try {
      if(text) localStorage.setItem(prefix+day,text)
      else localStorage.removeItem(prefix+day)
      setSaved(text || null)
      setValue(text)
      setError('')
    } catch {setError('Unable to save. Check browser storage.')}
  }
  return <section>
    <label htmlFor="note">What’s on your mind, Rushi?</label>
    <div className="box">
      <textarea id="note" rows="2" placeholder="One thought for today…" value={value} onChange={e=>setValue(e.target.value)}/>
      <div className="row"><small role="status">{error || (saved && saved===value ? 'Saved on this device' : 'Only on this device')}</small>
      {saved && saved===value ? <button className="remove" onClick={()=>save('')}>Delete</button> :
        <button disabled={!value.trim()} onClick={()=>save(value.trim())}>Save thought</button>}</div>
    </div>
  </section>
}

function Dashboard(){
  const [day,setDay]=useState(()=>dateFormat.format(new Date()))
  const [line,setLine]=useState(initial)
  useEffect(()=>{
    const update=()=>setDay(dateFormat.format(new Date()))
    const timer=setInterval(update,15000)
    document.addEventListener('visibilitychange',update)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
  },[])
  return <main>
    <header>
      <nav><strong>MARK <b>07</b></strong><time>{day}</time></nav>
      <h1>Welcome, Rushikesh<span>to Mark 07</span></h1>
      <Landscape/>
    </header>
    <div className="inner">
      <div className="eyebrow">Daily affirmation</div>
      <blockquote key={line} aria-live="polite">{line}</blockquote>
      <button className="next" onClick={()=>setLine(choose(line))}><span aria-hidden="true">↻</span> Another affirmation</button>
      <Journal key={day} day={day}/>
    </div>
  </main>
}
function App() {

    const [authenticated, setAuthenticated] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {

        async function initializeAuth() {
            try {
                const success = await handleCallback();
                setAuthenticated(success);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        initializeAuth();

    }, []);

    if (loading) {
        return <p>Loading MARK 07...</p>;
    }

    if (authenticated) {
        return <Dashboard />;
    }

    return (
        <main>
            <header>
                <h1>
                    Welcome, Rushikesh
                    <span>to Mark 07</span>
                </h1>

                <Landscape />
            </header>

            <div className="inner">
                <h2>Every day is a fresh start.</h2>

                <button onClick={() => login().catch(
                    err => setError(err.message)
                )}>
                    Login with Salesforce
                </button>

                {error && <p role="alert">{error}</p>}
            </div>
        </main>
    );
}
createRoot(document.getElementById('root')).render(<App/>)
if(import.meta.env.PROD && 'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline mode unavailable'))
}
