import React from 'react'
import { Link } from 'react-router'
import GlassCard from '../common/GlassCard'
import ThemeToggle from '../layout/ThemeToggle'
import { useTheme } from '../../theme/ThemeProvider'

function Preferences({ settings, options, setOptions }) {
  const { theme } = useTheme()
  function toggle(name) {
    setOptions(prev => ({ ...prev, [name]: !prev[name] }))
  }
  return <>
    <GlassCard>
      <h2>Appearance</h2>
      <div className="appearance-row">{theme === 'light' ? 'Light' : 'Dark'} theme <ThemeToggle /></div>
      <label className="appearance-row">Reduce motion<input type="checkbox" checked={options.reduce} onChange={() => toggle('reduce')} /></label>
      <label className="appearance-row">24-hour clock<input type="checkbox" checked={options.clock24} onChange={() => toggle('clock24')} /></label>
      <label className="appearance-row">Show quick links<input type="checkbox" checked={options.links} onChange={() => toggle('links')} /></label>
      <p>Theme is saved on this device. Other preferences reset on refresh.</p>
    </GlassCard>
    {settings && <GlassCard>
      <h2>Application</h2>
      <label className="appearance-row">Show unread indicator<input type="checkbox" checked={options.indicator} onChange={() => toggle('indicator')} /></label>
      <Link className="notice" to="/notifications">Notifications ↗</Link>
      <Link className="notice" to="/phase">Phase of Life ↗</Link>
      <Link className="notice" to="/tasks">Tasks ↗</Link>
      <Link className="notice" to="/journal">Journal ↗</Link>
      <Link className="notice" to="/skills">Skills ↗</Link>
      <Link className="notice" to="/configuration">Record configuration ↗</Link>
      <Link className="notice" to="/backup">Backup and restore ↗</Link>
      <p>Records and journal entries are saved in Salesforce. Preferences are device-specific.</p>
    </GlassCard>}
  </>
}


export default function Personal({ path, ...props }) {
  return <div className="workspace-page"><Preferences settings={path === '/settings'} {...props} /></div>
}
