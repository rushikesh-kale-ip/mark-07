import React from 'react'
import Icon from '../common/Icon'
import Loader from '../common/Loader'
import {metricStyle,scoreVisuals} from '../common/visualLanguage'
import {scoreBand,validScore} from '../dashboard/performanceModel'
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
    {busy && <Loader compact label="Saving…"/>}</>
}
export function Remote({ resource, children, empty = 'Nothing recorded yet.' }) {
  if (resource.data == null) return <GlassCard>
    {resource.loading ? <Loader/> : resource.error ? <>
      <Status error={resource.error} /><button className="daily-action" onClick={resource.reload}>Retry</button>
    </> : <p>{empty}</p>}
  </GlassCard>
  return <><Status error={resource.error} />{resource.error && <button onClick={resource.reload}>Retry</button>}
    {resource.loading && <Loader compact label="Refreshing from Salesforce"/>}{children(resource.data)}</>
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
export function ScoreList({ scores = {}, showMeters = true }) {
  return <div className="m07-score-grid m07-saved-scores">{Object.entries(scoreVisuals).filter(([key])=>!['CONSISTENCY','XP'].includes(key)).map(([key, visual])=>{
    const value=scores?.[key], valid=validScore(value)
    return <div key={key} className="m07-score-tile" style={metricStyle(key)}>
      <span className="m07-score-label"><span>{visual.label}</span><span className="symbol"><Icon name={visual.icon} size={17}/></span></span>
      <strong data-performance={scoreBand(value).tone}>{number(valid?value:null,'%')}</strong>
      {valid&&showMeters?<div className="m07-mini-meter" role="progressbar" aria-label={visual.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span data-filled={value>0} style={{'--meter':value+'%'}}/></div>:!valid?<small>Not scored</small>:null}
    </div>
  })}</div>
}
