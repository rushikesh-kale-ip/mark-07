import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../common/Icon'
import {metricStyle,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import { api, keyOf, nameOf, parseJson } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Actions, Remote, Status, formatDate, number } from './Common'

const skillCategories = ['CAREER','CREATIVITY','PERSONALITY','HEALTH','SPIRITUALITY']
const skillStates = ['Active','Future','Conquered']
const knowledgeTypes = ['Learning','Personality','Philosophy','Affirmation']
const phasesStatus = ['Active','Completed','Planned']
const experiences = ['Learning','Struggling','Positive','Excellent','Negative','Recovery','Neutral','Transformation','Rebuilding','Bad']
const opts = values => values.map(v => <option key={v}>{v}</option>)
const tagList = raw => { const parsed = parseJson(raw, []); return Array.isArray(parsed) ? parsed : [] }
const label = value => value ? value[0] + value.slice(1).toLowerCase() : '—'

function SkillEditor({ row, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  const settings = parseJson(row?.Settings_JSON__c, {})
  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const targetMinutes = f.targetMinutes === '' ? null : Number(f.targetMinutes)
    const priority = Number(f.priority)
    const data = { Name: f.Name.trim(), Category__c:f.Category__c, Skill_Status__c:f.Skill_Status__c,
      Active__c:true, Settings_JSON__c:JSON.stringify({ ...settings, targetMinutes, priority }) }
    if (await mutation.run(() => api.skillSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <Modal title={row ? 'Edit skill' : 'Add skill'} onClose={() => !mutation.busy && onClose()}>
    <form onSubmit={save} className="daily-form"><fieldset disabled={mutation.busy} className="m07-fieldset">
      <label>Skill<input name="Name" required maxLength={80} defaultValue={row?.Name || ''} /></label>
      <label>Category<select name="Category__c" defaultValue={row?.Category__c || 'CAREER'}>{opts(skillCategories)}</select></label>
      <label>Status<select name="Skill_Status__c" defaultValue={row?.Skill_Status__c || 'Active'}>{opts(skillStates)}</select></label>
      <label>Target minutes per practice day<input name="targetMinutes" type="number" min="1" max="1440" step="1" defaultValue={settings.targetMinutes ?? 30} /></label>
      <label>Practice priority<input name="priority" type="number" min="1" max="5" step="1" defaultValue={settings.priority ?? 1} required /></label>
      <Status {...mutation}/><button type="submit" className="daily-action">Save skill</button>
    </fieldset></form>
  </Modal>
}

export function Skills({ dashboard, onChange }) {
  const resource = useRemote(api.skills)
  const updated = () => { resource.reload(); onChange?.() }
  const [editor, setEditor] = useState(null)
  const mutation = useMutation(updated)
  return <Remote resource={resource}>{items => <div className="m07-page">
    <GlassCard><div className="row"><h2>My skills</h2><button className="daily-action" onClick={() => setEditor({})}>+ Add skill</button></div>
      <p>Active skills appear in Today’s Day automatically.</p><Link to="/today">Record practice ↗</Link><Status {...mutation}/></GlassCard>
    {skillStates.map(status => <GlassCard key={status}><div className="row"><h2>{status}</h2><small>{items.filter(s => s.Skill_Status__c === status && s.Active__c).length} skills</small></div>
      <div className="reading-grid">{items.filter(s => s.Skill_Status__c === status && s.Active__c).map(s => {
        const live = dashboard?.activeSkills?.find(x => x.key === keyOf(s))
        return <div className="m07-list-row m07-category-card" data-skill-status={status} style={metricStyle(s.Category__c)} key={keyOf(s)}><h3 className="m07-icon-label"><span className="symbol"><Icon name={scoreVisual(s.Category__c).icon}/></span>{nameOf(s)}</h3><small>{label(s.Category__c)} · {parseJson(s.Settings_JSON__c, {}).targetMinutes ?? 'Default'} min target</small>
          {live && <p>{live.xp} XP · Level {live.level} · {live.mastery || 'No mastery yet'} · {live.practiceMinutes} min</p>}
          <Actions><button onClick={() => setEditor({row:s})}>Edit</button>{skillStates.filter(x => x !== status).map(x => <button key={x} disabled={mutation.busy} onClick={() => mutation.run(() => api.skillSave(keyOf(s), { Skill_Status__c:x }), 'Skill updated.')}>{x === 'Active' ? 'Activate' : x}</button>)}</Actions></div>
      })}</div>
      {!items.some(s => s.Skill_Status__c === status && s.Active__c) && <p>No {status.toLowerCase()} skills.</p>}
    </GlassCard>)}
    {items.some(s => !s.Active__c) && <GlassCard><h2>Disabled</h2>{items.filter(s => !s.Active__c).map(s => <div className="row daily-detail" key={keyOf(s)}>{nameOf(s)}<button disabled={mutation.busy} onClick={() => mutation.run(() => api.skillSave(keyOf(s), {Active__c:true}))}>Enable</button></div>)}</GlassCard>}
    {editor && <SkillEditor row={editor.row} onClose={() => setEditor(null)} onSaved={updated}/>}
  </div>}</Remote>
}

export function Configuration({ onChange }) {
  const resource = useRemote(api.config)
  const mutation = useMutation(() => { resource.reload(); onChange?.() })
  return <Remote resource={resource}>{items => <div className="m07-page">
    <GlassCard><div className="row"><h2 className="m07-icon-label"><Icon name="settings"/>Record configuration</h2><Link to="/skills">Manage skills ↗</Link></div>
      <p>Enable or disable seeded permanent routines, metrics and reflection tags. Scoring rules remain controlled by Salesforce.</p><Status {...mutation}/></GlassCard>
    {['Daily Task','Metric','Reflection Tag'].map(type => <GlassCard key={type}><h2>{type === 'Daily Task' ? 'Permanent daily tasks' : type + 's'}</h2>
      {items.filter(c => c.Type__c === type && !(type==='Daily Task' && (keyOf(c)==='walking'||keyOf(c)?.endsWith('-walking')))).sort((a,b) => (a.Display_Order__c || 0) - (b.Display_Order__c || 0)).map(c => <label className="row daily-detail" key={keyOf(c)}><span>{nameOf(c)}</span><input type="checkbox" checked={!!c.Active__c} disabled={mutation.busy || resource.loading} onChange={e => mutation.run(() => api.configSave(keyOf(c), {Active__c:e.target.checked}))}/></label>)}
      {!items.some(c => c.Type__c === type) && <p>No configuration records.</p>}</GlassCard>)}
  </div>}</Remote>
}

function KnowledgeEditor({ row, type, skills, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const data = { Name:f.Name.trim(), Type__c:f.Type__c, Content__c:f.Content__c, Skill_Key__c:f.Skill_Key__c || null,
      Source_URL__c:f.Source_URL__c || null, Active__c:row?.Active__c ?? true,
      Tags_JSON__c:JSON.stringify([...new Set(f.tags.split(',').map(t => t.trim()).filter(Boolean))]) }
    if (await mutation.run(() => api.knowledgeSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <Modal title={row ? 'Edit entry' : 'Add entry'} onClose={() => !mutation.busy && onClose()}>
    <form className="daily-form" onSubmit={save}><fieldset className="m07-fieldset" disabled={mutation.busy}>
      <label>Type<select name="Type__c" defaultValue={row?.Type__c || type || 'Learning'}>{opts(knowledgeTypes)}</select></label>
      <label>Title<input name="Name" required maxLength={80} defaultValue={row?.Name || ''}/></label>
      <label>Content<textarea name="Content__c" rows={6} required maxLength={32768} defaultValue={row?.Content__c || ''}/></label>
      <label>Linked skill<select name="Skill_Key__c" defaultValue={row?.Skill_Key__c || ''}><option value="">None</option>{skills.map(s => <option key={keyOf(s)} value={keyOf(s)}>{nameOf(s)}</option>)}</select></label>
      <label>Tags · comma separated<input name="tags" maxLength={2000} defaultValue={tagList(row?.Tags_JSON__c).join(', ')}/></label>
      <label>Source URL<input name="Source_URL__c" type="url" maxLength={255} defaultValue={row?.Source_URL__c || ''}/></label>
      <Status {...mutation}/><button type="submit" className="daily-action">Save entry</button>
    </fieldset></form>
  </Modal>
}
const knowledgeLoad = signal => Promise.all([api.knowledge(signal),api.skills(signal)])
export function Knowledge({ type: fixedType, onChange }) {
  const resource = useRemote(knowledgeLoad)
  const [params] = useSearchParams()
  const [type, setType] = useState(fixedType || (knowledgeTypes.includes(params.get('type')) ? params.get('type') : ''))
  const [query, setQuery] = useState('')
  const [archive, setArchive] = useState(false)
  const [editor, setEditor] = useState(() => params.get('add')==='1' ? {} : null)
  const [remove, setRemove] = useState(null)
  const updated = () => { resource.reload(); onChange?.() }
  const mutation = useMutation(updated)
  return <Remote resource={resource}>{([items,skills]) => {
    const filtered = items.filter(i => (fixedType || type ? i.Type__c === (fixedType || type) : true) && !!i.Active__c !== archive &&
      (nameOf(i) + ' ' + (i.Content__c || '') + ' ' + (i.Tags_JSON__c || '')).toLowerCase().includes(query.toLowerCase()))
    return <div className="workspace-page">
      <GlassCard><div className="library-tools">
        <input type="search" placeholder="Search library" aria-label="Search library" value={query} onChange={e => setQuery(e.target.value)}/>
        {!fixedType && <select aria-label="Entry type" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{opts(knowledgeTypes)}</select>}
        <select aria-label="Archive filter" value={archive?'archive':'active'} onChange={e => setArchive(e.target.value==='archive')}><option value="active">Active</option><option value="archive">Archived</option></select>
        <button className="daily-action" onClick={() => setEditor({})}>+ Add entry</button>
      </div><small>{filtered.length} entries · Salesforce</small><Status {...mutation}/></GlassCard>
      <div className="reading-grid">{filtered.map(i => <GlassCard className="reading m07-library-card" data-kind={i.Type__c} key={keyOf(i)}><div className="eyebrow m07-icon-label"><Icon name={i.Type__c==='Affirmation'?'quote':i.Type__c==='Personality'?'people':i.Type__c==='Philosophy'?'lotus':'library'} size={17}/>{i.Type__c}</div><h2>{nameOf(i)}</h2>
        <p>{i.Content__c}</p>{i.Skill_Key__c && <small>Skill · {nameOf(skills.find(s => keyOf(s) === i.Skill_Key__c) || {key:i.Skill_Key__c})}</small>}
        <small>{tagList(i.Tags_JSON__c).join(' · ')}</small>
        {/^https?:\/\//i.test(i.Source_URL__c || '') && <a href={i.Source_URL__c} target="_blank" rel="noreferrer">Source ↗</a>}
        <Actions><button data-action="edit" onClick={() => setEditor({row:i})}><Icon name="edit" size={16}/>Edit</button><button data-action="archive" disabled={mutation.busy} onClick={() => mutation.run(() => api.knowledgeSave(keyOf(i), {Active__c:!i.Active__c}))}><Icon name="archive" size={16}/>{i.Active__c ? 'Archive' : 'Restore'}</button>
          <button data-action="delete" disabled={mutation.busy} onClick={() => setRemove(i)}><Icon name="trash" size={16}/>Delete</button></Actions></GlassCard>)}</div>
      {!filtered.length && <GlassCard>No matching entries.</GlassCard>}
      {editor && <KnowledgeEditor row={editor.row} type={fixedType || type} skills={skills} onClose={() => setEditor(null)} onSaved={updated}/>}
      {remove && <Modal title="Delete entry?" onClose={() => !mutation.busy && setRemove(null)}><p>{nameOf(remove)}</p><Status {...mutation}/>
        <Actions><button disabled={mutation.busy} onClick={async () => {if(await mutation.run(() => api.knowledgeDelete(keyOf(remove)), 'Entry deleted.'))setRemove(null)}}>Delete entry</button><button onClick={() => setRemove(null)} disabled={mutation.busy}>Cancel</button></Actions></Modal>}
    </div>
  }}</Remote>
}
function PhaseEditor({ row, phases, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  async function save(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    const data = {...fields, End_Date__c:fields.End_Date__c || null, Month_Only__c:fields.Month_Only__c === 'on'}
    if (!row) data.parentKey ||= null
    if (await mutation.run(() => api.phaseSave(row ? keyOf(row) : null,data))) onClose()
  }
  return <Modal title={row ? 'Edit phase' : 'Add phase'} onClose={() => !mutation.busy && onClose()}>
    <form className="daily-form" onSubmit={save}><fieldset className="m07-fieldset" disabled={mutation.busy}>
      <label>Phase name<input name="Name" required maxLength={80} defaultValue={row?.Name || ''}/></label>
      <div className="m07-fields"><label>Start date<input required type="date" name="Start_Date__c" defaultValue={row?.Start_Date__c || ''}/></label>
        <label>End date<input type="date" name="End_Date__c" defaultValue={row?.End_Date__c || ''}/></label></div>
      <label>Status<select name="Status__c" defaultValue={row?.Status__c || 'Planned'}>{opts(phasesStatus)}</select></label>
      {row ? <p>Nature: {row.Experience__c || '—'} · Immutable</p> : <><label>Nature<select name="Experience__c">{opts(experiences)}</select></label>
        <label>Parent phase<select name="parentKey"><option value="">None</option>{phases.map(p => <option value={keyOf(p)} key={keyOf(p)}>{nameOf(p)}</option>)}</select></label></>}
      <label className="m07-check"><input name="Month_Only__c" type="checkbox" defaultChecked={!!row?.Month_Only__c}/>Month-level history</label>
      <label>Description<textarea name="Description__c" maxLength={32768} rows={5} defaultValue={row?.Description__c || ''}/></label>
      <label>Learning<textarea name="Learning__c" maxLength={8192} rows={4} defaultValue={row?.Learning__c || ''}/></label>
      <Status {...mutation}/><button className="daily-action">Save phase</button>
    </fieldset></form>
  </Modal>
}

export function Phases({ onChange, goals = false }) {
  const resource = useRemote(api.phases)
  const [filter,setFilter] = useState(goals ? 'Planned' : '')
  const [editor,setEditor] = useState(null)
  const updated=()=>{resource.reload();onChange?.()}
  return <Remote resource={resource}>{items => <div className="m07-page">
    <GlassCard><div className="row"><h2 className="m07-icon-label"><Icon name={goals?'target':'calendar'}/>{goals?'Planned phases & goals':'Phase of life'}</h2><button className="daily-action" onClick={()=>setEditor({})}>+ Add phase</button></div>
      <div className="library-tools"><select aria-label="Phase status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All phases</option>{opts(phasesStatus)}</select></div>
      {goals && <p>Goals are represented by planned phases; standalone goal storage is not in the current Salesforce schema.</p>}</GlassCard>
    {items.filter(p=>!filter||p.Status__c===filter).map(p=><GlassCard key={keyOf(p)}><div className="row"><h2>{nameOf(p)}</h2><small>{p.Status__c} · {p.Experience__c}</small></div>
      <p>{formatDate(p.Start_Date__c)} → {p.End_Date__c ? formatDate(p.End_Date__c) : 'Open-ended'}</p>
      {p.parentKey&&<small>Parent · {nameOf(items.find(i=>keyOf(i)===p.parentKey)||{key:p.parentKey})}</small>}
      <p>{p.Description__c}</p>{p.Learning__c&&<><h3>Learning</h3><p>{p.Learning__c}</p></>}
      <Actions><button onClick={()=>setEditor({row:p})}>Edit phase</button></Actions></GlassCard>)}
    {!items.some(p=>!filter||p.Status__c===filter)&&<GlassCard>No phases in this view.</GlassCard>}
    {editor&&<PhaseEditor row={editor.row} phases={items} onClose={()=>setEditor(null)} onSaved={updated}/>}
  </div>}</Remote>
}

export function Profile({ onChange }) {
  const resource = useRemote(api.profile)
  const mutation = useMutation(()=>{resource.reload();onChange?.()})
  return <Remote resource={resource}>{p=><div className="m07-page">
    <GlassCard><h2 className="m07-icon-label"><Icon name="people"/>{p.Display_Name__c || nameOf(p)}</h2><p>Journey since {formatDate(p.Journey_Start_Date__c)}</p>
      <div className="m07-score-grid">{[['Rank',p.Rank__c],['Level',p.Level__c],['Total XP',p.Total_XP__c],['Current streak',p.Current_Streak__c],['Longest streak',p.Longest_Streak__c]].map(([title,value])=><div key={title}><small>{title}</small><strong>{value??'—'}</strong></div>)}</div>
      <form className="daily-form" onSubmit={e=>{e.preventDefault();const value=new FormData(e.currentTarget).get('name').trim();if(value)mutation.run(()=>api.profileSave({Display_Name__c:value}))}}>
        <label>Display name<input name="name" key={p.Display_Name__c} defaultValue={p.Display_Name__c || ''} required maxLength={80}/></label>
        <Status {...mutation}/><button className="daily-action" disabled={mutation.busy}>Save profile</button>
      </form></GlassCard>
    <div className="reading-grid">{[['/personality','My Personality'],['/library?type=Philosophy','My Philosophy'],['/phase','Phase of Life'],['/skills','My Skills'],['/goals','Goals'],['/configuration','Record Configuration'],['/preferences','Preferences']].map(([to,title])=><GlassCard key={to}><h2><Link to={to}>{title} ↗</Link></h2></GlassCard>)}</div>
  </div>}</Remote>
}

export function Notifications({ onChange }) {
  const resource=useRemote(api.notifications)
  const mutation=useMutation(()=>{resource.reload();onChange?.()})
  return <Remote resource={resource}>{items=><GlassCard><div className="row"><h2>{items.length} unread</h2><button disabled={!items.length||mutation.busy} onClick={()=>mutation.run(async()=>{for(const i of items)await api.dismiss(keyOf(i))},'Notifications cleared.')}>Mark all read</button></div>
    <Status {...mutation}/>
    {items.map(i=><div className="m07-list-row" key={keyOf(i)}><small>{i.Type__c} · {formatDate(i.Occurred_At__c)}</small><h3 className="m07-icon-label"><Icon name="bell"/>{i.Title__c}</h3><p>{i.Message__c}</p><Actions><button disabled={mutation.busy} onClick={()=>mutation.run(()=>api.dismiss(keyOf(i)),'Marked as read.')}>Mark read</button></Actions></div>)}
    {!items.length&&<p>No new notifications.</p>}
  </GlassCard>}</Remote>
}
