import React from 'react'
import GlassCard from '../common/GlassCard'
import { login } from '../../services/authService'
import { errorText } from '../../services/mark07Api'

export const number = (value, suffix = '') => value == null ? '—' : Number(value).toLocaleString('en-GB', { maximumFractionDigits: 2 }) + suffix
export const formatDate = value => value ? new Date(value.length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

export function Status({ error, message, busy }) {
  return <>{error && <p className="m07-error" role="alert">{errorText(error)}
    {(error?.message || error) === 'SESSION_EXPIRED' && <button type="button" className="text-link" onClick={() => {
      sessionStorage.setItem('mark07:returnPath', location.hash.slice(1))
      login().catch(() => location.reload())
    }}> Sign in again</button>}</p>}
    {message && <p className="m07-success" role="status">{message}</p>}
    {busy && <small role="status">Saving…</small>}</>
}
export function Remote({ resource, children, empty = 'Nothing recorded yet.' }) {
  if (resource.data == null) return <GlassCard>
    {resource.loading ? <p role="status">Loading from Salesforce…</p> : resource.error ? <>
      <Status error={resource.error} /><button className="daily-action" onClick={resource.reload}>Retry</button>
    </> : <p>{empty}</p>}
  </GlassCard>
  return <><Status error={resource.error} />{resource.error && <button onClick={resource.reload}>Retry</button>}
    {resource.loading && <small role="status">Refreshing…</small>}{children(resource.data)}</>
}
export function Actions({ children }) { return <div className="reading-actions m07-actions">{children}</div> }
export function Choice({ label, value, onChange, values, blank = 'Not recorded', disabled = false }) {
  return <label>{label}<select aria-label={label} value={value ?? ''} onChange={e => onChange(e.target.value)} disabled={disabled}>
    {blank !== null && <option value="">{blank}</option>}
    {values.map(item => {
      const [key, name] = Array.isArray(item) ? item : [item, item]
      return <option key={key} value={key}>{name}</option>
    })}
  </select></label>
}
export function ScoreList({ scores = {} }) {
  const labels = { LIFE: 'Life', HEALTH: 'Health', CAREER: 'Career', HAPPINESS: 'Happiness', MENTAL: 'Mental', ECONOMIC: 'Economic', CONTROL: 'Self-control', CREATIVITY: 'Creativity', PERSONALITY: 'Personality', SPIRITUALITY: 'Spirituality', EXECUTION: 'Execution', DISCIPLINE: 'Discipline', MPDS: 'Bad habit control', COVERAGE: 'Coverage' }
  return <div className="m07-score-grid">{Object.entries(labels).map(([key, label]) =>
    <div key={key}><small>{label}</small><strong data-tone={scores[key]==null?'none':scores[key]>=70?'good':scores[key]<40?'bad':'mid'}>{number(scores[key], '%')}</strong></div>)}</div>
}
