import RecordEditor from '../common/RecordEditor'
import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Icon from '../common/Icon'
import {metricStyle,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import CountedField from '../common/CountedField'
import Modal from '../common/Modal'
import { api, keyOf, nameOf, parseJson } from '../../services/mark07Api'
import { useRemote, useMutation } from '../../hooks/useRemote'
import { Actions, Remote, Status, formatDate, number } from './Common'

const skillCategories = ['CAREER','CREATIVITY','PERSONALITY','HEALTH','SPIRITUALITY']
const skillStates = ['Active','Future','Conquered']
const knowledgeTypes = ['Learning','Personality','Philosophy','Affirmation','Sticky Note','Manifestation']
const phasesStatus = ['Active','Completed','Planned']
const experiences = ['Learning','Struggling','Positive','Excellent','Negative','Recovery','Neutral','Transformation','Rebuilding','Bad']
const opts = values => values.map(v => <option key={v}>{v}</option>)
const tagList = raw => { const parsed = parseJson(raw, []); return Array.isArray(parsed) ? parsed : [] }
const label = value => value ? value[0] + value.slice(1).toLowerCase() : '—'

function SkillEditor({ initialOpen,row, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  const settings = parseJson(row?.Settings_JSON__c, {})
  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const priority = Number(f.priority)
    const data = { Name: f.Name.trim(), Category__c:f.Category__c, Skill_Status__c:f.Skill_Status__c,
      Active__c:true, Settings_JSON__c:JSON.stringify({ ...settings, priority }) }
    if (await mutation.run(() => api.skillSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <RecordEditor editing={!!row} initialOpen={initialOpen} title={row ? 'Edit skill' : 'Add skill'} onClose={() => !mutation.busy && onClose()}>
    <form onSubmit={save} className="daily-form"><fieldset disabled={mutation.busy} className="m07-fieldset">
      <label>Skill<CountedField as="input" name="Name" required maxLength={80} defaultValue={row?.Name || ''} /></label>
      <label>Category<select name="Category__c" defaultValue={row?.Category__c || 'CAREER'}>{opts(skillCategories)}</select></label>
      <label>Status<select name="Skill_Status__c" defaultValue={row?.Skill_Status__c || 'Active'}>{opts(skillStates)}</select></label>
      <label>Practice priority<input name="priority" type="number" min="1" max="5" step="1" defaultValue={settings.priority ?? 1} required /></label>
      <Status {...mutation}/><button type="submit" className="daily-action">Save skill</button>
    </fieldset></form>
  </RecordEditor>
}

export function Skills({ dashboard, onChange }) {
  const resource = useRemote(api.skills)
  const updated = () => { resource.reload(); onChange?.() }
  const [editor, setEditor] = useState(null)
  const [filter,setFilter]=useState('Active')
  const [query,setQuery]=useState('')
  const [generation,reset]=React.useReducer(n=>n+1,0)
  const mutation = useMutation(updated)
  return <Remote resource={resource}>{all => {
    const items=all.filter(s=>nameOf(s).toLowerCase().includes(query.toLowerCase()))
    return <div className="record-workspace">
    <SkillEditor key={keyOf(editor?.row)||'new'+generation} row={editor?.row} onClose={()=>setEditor(null)} onSaved={()=>{updated();reset()}}/>
    <div className="m07-page">
    <GlassCard><div className="library-tools record-tools">
      <input type="search" placeholder="Search skills" aria-label="Search skills" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Skill status" value={filter} onChange={e=>setFilter(e.target.value)}>{opts([...skillStates,'Configure'])}</select>
    </div><Link to="/today">Record practice ↗</Link><Status {...mutation}/></GlassCard>
    {skillStates.filter(status=>filter==='Configure'||status===filter).map(status => <GlassCard key={status}><div className="row"><h2>{status}</h2><small>{items.filter(s => s.Skill_Status__c === status && s.Active__c).length} skills</small></div>
      <div className="skill-shelf">{items.filter(s => s.Skill_Status__c === status && s.Active__c).map(s => {
        const live = dashboard?.activeSkills?.find(x => x.key === keyOf(s))
        return <article className="skill-tile" data-skill-status={status} style={metricStyle(s.Category__c)} key={keyOf(s)}>
          <div className="skill-heading">
            <span className="skill-emblem"><Icon name={scoreVisual(s.Category__c).icon} size={22}/></span>
            <div><h3>{nameOf(s)}</h3><small>{label(s.Category__c)}</small></div>
            <button type="button" className="skill-edit" aria-label={'Edit '+nameOf(s)} title="Edit skill" disabled={mutation.busy} onClick={()=>setEditor({row:s})}><Icon name="edit" size={18}/></button>
          </div>
          {live&&(live.xp!=null||live.level!=null||live.mastery)&&<div className="skill-stats">
            {live.xp!=null&&<strong><Icon name="bolt" size={16}/>{number(live.xp,' XP')}</strong>}
            {live.level!=null&&<span>Level {live.level}</span>}
            {live.mastery&&<span>{live.mastery}</span>}
          </div>}
          <div className="skill-moves">{skillStates.filter(x=>x!==status).map(x=>
            <button key={x} type="button" data-target={x} disabled={mutation.busy}
              onClick={()=>mutation.run(()=>api.skillSave(keyOf(s),{Skill_Status__c:x}),'Skill updated.')}>
              <Icon name={x==='Active'?'bolt':x==='Future'?'clock':'rewards'} size={16}/>
              {x==='Active'?'Activate':x==='Future'?'Move to future':'Conquered'}
            </button>)}</div>
        </article>
      })}</div>
      {!items.some(s => s.Skill_Status__c === status && s.Active__c) && <p>No {status.toLowerCase()} skills.</p>}
    </GlassCard>)}
    {filter==='Configure'&&items.some(s => !s.Active__c) && <GlassCard><h2>Disabled</h2>{items.filter(s => !s.Active__c).map(s => <div className="row daily-detail" key={keyOf(s)}>{nameOf(s)}<button disabled={mutation.busy} onClick={() => mutation.run(() => api.skillSave(keyOf(s), {Active__c:true}))}>Enable</button></div>)}</GlassCard>}
    </div></div>}}</Remote>
}

function KnowledgeEditor({ initialOpen,row, type, skills, onClose, onSaved }) {
  const mutation = useMutation(onSaved)
  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    const data = { Name:f.Name.trim(), Type__c:f.Type__c, Content__c:f.Content__c, Skill_Key__c:f.Skill_Key__c || null,
      Source_URL__c:f.Source_URL__c || null, Active__c:row?.Active__c ?? true,
      Tags_JSON__c:JSON.stringify([...new Set(f.tags.split(',').map(t => t.trim()).filter(Boolean))]) }
    if (await mutation.run(() => api.knowledgeSave(row ? keyOf(row) : null, data))) onClose()
  }
  return <RecordEditor editing={!!row} initialOpen={initialOpen} title={row ? 'Edit entry' : 'Add entry'} onClose={() => !mutation.busy && onClose()}>
    <form className="daily-form" onSubmit={save}><fieldset className="m07-fieldset" disabled={mutation.busy}>
      <label>Type<select name="Type__c" defaultValue={row?.Type__c || type || 'Learning'}>{opts(knowledgeTypes)}</select></label>
      <label>Title<CountedField as="input" name="Name" required maxLength={80} defaultValue={row?.Name || ''}/></label>
      <label>Content<CountedField name="Content__c" rows={6} required maxLength={32768} defaultValue={row?.Content__c || ''}/></label>
      <label>Linked skill<select name="Skill_Key__c" defaultValue={row?.Skill_Key__c || ''}><option value="">None</option>{skills.map(s => <option key={keyOf(s)} value={keyOf(s)}>{nameOf(s)}</option>)}</select></label>
      <label>Tags · comma separated<CountedField as="input" name="tags" maxLength={2000} defaultValue={tagList(row?.Tags_JSON__c).join(', ')}/></label>
      <label>Source URL<CountedField as="input" name="Source_URL__c" type="url" maxLength={255} defaultValue={row?.Source_URL__c || ''}/></label>
      <Status {...mutation}/><button type="submit" className="daily-action">Save entry</button>
    </fieldset></form>
  </RecordEditor>
}
const knowledgeLoad = signal => Promise.all([api.knowledge(signal),api.skills(signal)])
export function Knowledge({ type: fixedType, onChange }) {
  const resource = useRemote(knowledgeLoad)
  const [params] = useSearchParams()
  const [type, setType] = useState(fixedType || (knowledgeTypes.includes(params.get('type')) ? params.get('type') : ''))
  const [query, setQuery] = useState('')
  const [archive, setArchive] = useState(false)
  const [editor, setEditor] = useState(() => params.get('add')==='1' ? {} : null)
  const [generation,reset]=React.useReducer(n=>n+1,0)
  const [remove, setRemove] = useState(null)
  const updated = () => { resource.reload(); onChange?.() }
  const mutation = useMutation(updated)
  return <Remote resource={resource}>{([items,skills]) => {
    const filtered = items.filter(i => (fixedType || type ? i.Type__c === (fixedType || type) : true) && !!i.Active__c !== archive &&
      (nameOf(i) + ' ' + (i.Content__c || '') + ' ' + (i.Tags_JSON__c || '')).toLowerCase().includes(query.toLowerCase()))
    return <div className="record-workspace">
      <KnowledgeEditor key={keyOf(editor?.row)||'new'+generation} initialOpen={!!editor} row={editor?.row} type={fixedType||type||'Sticky Note'} skills={skills} onClose={()=>setEditor(null)} onSaved={()=>{updated();reset()}}/>
      <div className="workspace-page">
      <GlassCard><div className="library-tools">
        <input type="search" placeholder="Search notes" aria-label="Search notes" value={query} onChange={e => setQuery(e.target.value)}/>
        {!fixedType && <select aria-label="Entry type" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{opts(knowledgeTypes)}</select>}
        <select aria-label="Archive filter" value={archive?'archive':'active'} onChange={e => setArchive(e.target.value==='archive')}><option value="active">Active</option><option value="archive">Archived</option></select>

      </div><small>{filtered.length} entries · Salesforce</small><Status {...mutation}/></GlassCard>
      <div className="reading-grid">{filtered.map(i => <GlassCard className="reading m07-library-card" data-kind={i.Type__c} key={keyOf(i)}><div className="eyebrow m07-icon-label"><Icon name={({'Affirmation':'quote','Personality':'people','Philosophy':'lotus','Sticky Note':'journal','Manifestation':'sparkle','Learning':'skills'})[i.Type__c]||'library'} size={17}/>{i.Type__c}</div><h2>{nameOf(i)}</h2>
        <p>{i.Content__c}</p>{i.Skill_Key__c && <small>Skill · {nameOf(skills.find(s => keyOf(s) === i.Skill_Key__c) || {key:i.Skill_Key__c})}</small>}
        <small>{tagList(i.Tags_JSON__c).join(' · ')}</small>
        {/^https?:\/\//i.test(i.Source_URL__c || '') && <a href={i.Source_URL__c} target="_blank" rel="noreferrer">Source ↗</a>}
        <Actions><button data-action="edit" onClick={() => setEditor({row:i})}><Icon name="edit" size={16}/>Edit</button><button data-action="archive" disabled={mutation.busy} onClick={() => mutation.run(() => api.knowledgeSave(keyOf(i), {Active__c:!i.Active__c}))}><Icon name="archive" size={16}/>{i.Active__c ? 'Archive' : 'Unarchive'}</button>
          <button data-action="delete" disabled={mutation.busy} onClick={() => setRemove(i)}><Icon name="trash" size={16}/>Delete</button></Actions></GlassCard>)}</div>
      {!filtered.length && <GlassCard>No matching entries.</GlassCard>}
      </div>
      {remove && <Modal title="Delete entry?" onClose={() => !mutation.busy && setRemove(null)}><p>{nameOf(remove)}</p><Status {...mutation}/>
        <Actions><button disabled={mutation.busy} onClick={async () => {if(await mutation.run(() => api.knowledgeDelete(keyOf(remove)), 'Entry deleted.')){if(keyOf(editor?.row)===keyOf(remove))setEditor(null);setRemove(null)}}}>Delete entry</button><button onClick={() => setRemove(null)} disabled={mutation.busy}>Cancel</button></Actions></Modal>}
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
      <label>Phase name<CountedField as="input" name="Name" required maxLength={80} defaultValue={row?.Name || ''}/></label>
      <div className="m07-fields"><label>Start date<input required type="date" name="Start_Date__c" defaultValue={row?.Start_Date__c || ''}/></label>
        <label>End date<input type="date" name="End_Date__c" defaultValue={row?.End_Date__c || ''}/></label></div>
      <label>Status<select name="Status__c" defaultValue={row?.Status__c || 'Planned'}>{opts(phasesStatus)}</select></label>
      {row ? <p>Nature: {row.Experience__c || '—'} · Immutable</p> : <><label>Nature<select name="Experience__c">{opts(experiences)}</select></label>
        <label>Parent phase<select name="parentKey"><option value="">None</option>{phases.map(p => <option value={keyOf(p)} key={keyOf(p)}>{nameOf(p)}</option>)}</select></label></>}
      <label className="m07-check"><input name="Month_Only__c" type="checkbox" defaultChecked={!!row?.Month_Only__c}/>Month-level history</label>
      <label>Description<CountedField name="Description__c" maxLength={32768} rows={5} defaultValue={row?.Description__c || ''}/></label>
      <label>Learning<CountedField name="Learning__c" maxLength={8192} rows={4} defaultValue={row?.Learning__c || ''}/></label>
      <Status {...mutation}/><button className="daily-action">Save phase</button>
    </fieldset></form>
  </Modal>
}

export function Phases({ onChange }) {
  const resource = useRemote(api.phases)
  const [filter,setFilter] = useState('')
  const [editor,setEditor] = useState(null)
  const updated=()=>{resource.reload();onChange?.()}
  return <Remote resource={resource}>{items => <div className="m07-page">
    <GlassCard><div className="row"><h2 className="m07-icon-label"><Icon name='calendar'/>Phase of life</h2><button className="daily-action" onClick={()=>setEditor({})}>+ Add phase</button></div>
      <div className="library-tools"><select aria-label="Phase status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All phases</option>{opts(phasesStatus)}</select></div>
      </GlassCard>
    <div className="m07-phase-grid">
      {items.filter(p=>!filter||p.Status__c===filter).map(p=><GlassCard as="article" className="m07-phase-card" data-phase-status={p.Status__c} key={keyOf(p)}>
        <div className="phase-card-heading">
          <span className="phase-card-icon"><Icon name={p.Status__c==='Completed'?'check':p.Status__c==='Active'?'bolt':'calendar'}/></span>
          <div><h2>{nameOf(p)}</h2>{p.Experience__c&&<small>{p.Experience__c}</small>}</div>
          <span className="phase-card-status">{p.Status__c}</span>
        </div>
        <div className="phase-card-period"><Icon name="calendar" size={17}/><span>{formatDate(p.Start_Date__c)} – {p.End_Date__c?formatDate(p.End_Date__c):'Open-ended'}</span></div>
        {p.parentKey&&<small>Parent · {nameOf(items.find(i=>keyOf(i)===p.parentKey)||{key:p.parentKey})}</small>}
        {p.Description__c&&<p className="phase-card-copy">{p.Description__c}</p>}
        {p.Learning__c&&<div className="phase-card-learning"><h3 className="m07-icon-label"><Icon name="skills" size={17}/>Learning</h3><p className="phase-card-copy">{p.Learning__c}</p></div>}
        <Actions><button type="button" onClick={()=>setEditor({row:p})}><Icon name="edit" size={16}/>Edit phase</button></Actions>
      </GlassCard>)}
    </div>
    {!items.some(p=>!filter||p.Status__c===filter)&&<GlassCard>No phases in this view.</GlassCard>}
    {editor&&<PhaseEditor row={editor.row} phases={items} onClose={()=>setEditor(null)} onSaved={updated}/>}
  </div>}</Remote>
}

export function Profile({ dashboard, onChange }) {
  const resource = useRemote(api.profile)
  const mutation = useMutation(()=>{resource.reload();onChange?.()})
  const phase=dashboard?.phase
  const standing=dashboard?.progression
  const streak=dashboard?.v2?.streak
  return <Remote resource={resource}>{p=><div className="m07-page v22-profile">
    <GlassCard className="v22-profile-card"><div className="v22-profile-hero"><span className="v22-profile-avatar"><Icon name="people" size={32}/></span><h2>{p.Display_Name__c || nameOf(p)}</h2></div><p>Journey since {formatDate(p.Journey_Start_Date__c)}</p>
      <div className="m07-profile-summary">
        <Link className="m07-profile-phase" to="/phase"><span className="m07-profile-stat-icon"><Icon name="calendar"/></span><div><small>Current phase</small><strong>{phase?.name|| (dashboard?'No active phase':'—')}</strong>{phase?.startDate&&<small>Since {formatDate(phase.startDate)}</small>}</div><span aria-hidden="true">›</span></Link>
        <div className="m07-profile-stat" data-tone="amber"><span className="m07-profile-stat-icon"><Icon name="bolt"/></span><small>Current streak</small><strong>{number(streak?.currentStreak??p.Current_Streak__c,' days')}</strong></div>
        <div className="m07-profile-stat" data-tone="emerald"><span className="m07-profile-stat-icon"><Icon name="target"/></span><small>Longest streak</small><strong>{number(streak?.longestStreak??p.Longest_Streak__c,' days')}</strong></div>
        <Link className="m07-profile-stat" data-tone="violet" to="/rewards"><span className="m07-profile-stat-icon"><Icon name="rewards"/></span><small>Lifetime rank</small><strong>{standing?.rank||'—'}</strong></Link>
        <div className="m07-profile-stat" data-tone="blue"><span className="m07-profile-stat-icon"><Icon name="progress"/></span><small>Lifetime XP</small><strong>{number(standing?.xp,' XP')}</strong></div>
      </div>

      <form className="daily-form" onSubmit={e=>{e.preventDefault();const value=new FormData(e.currentTarget).get('name').trim();if(value)mutation.run(()=>api.profileSave({Display_Name__c:value}))}}>
        <label>Display name<CountedField as="input" name="name" key={p.Display_Name__c} defaultValue={p.Display_Name__c || ''} required maxLength={80}/></label>
        <Status {...mutation}/><button className="daily-action" disabled={mutation.busy}>Save profile</button>
      </form></GlassCard>
  </div>}</Remote>
}
