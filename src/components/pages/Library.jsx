import React, { useState } from 'react'
import { collections } from '../../mocks/api1'
import GlassCard from '../common/GlassCard'
import Modal from '../common/Modal'
import { filterReading } from './library.js'

const views = { all: 'All entries', bookmark: 'Bookmarks', daily: 'Daily reading', home: 'Home affirmations', archived: 'Archive' }

export default function Library({ items, onChange }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [view, setView] = useState('all')
  const [editor, setEditor] = useState(null)
  const results = filterReading(items, query, category, view)

  function reset() {
    setCategory('')
    setQuery('')
    setView('all')
  }

  function save(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const entry = { ...editor, title: data.get('title').trim(), body: data.get('body').trim(), category: data.get('category') }
    if (!entry.title || !entry.body) return
    onChange(entry.id == null ? [{ ...entry, id: items.length }, ...items] : items.map(i => i.id === entry.id ? entry : i))
    setEditor(null)
    reset()
  }

  return <div className="workspace-page">
    <GlassCard>
      <div className="library-tools">
        <input type="search" aria-label="Search library" placeholder="Search library" value={query} onChange={e => setQuery(e.target.value)} />
        <select aria-label="Collection" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">All collections</option>
          {collections.map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Reading list" value={view} onChange={e => setView(e.target.value)}>
          {Object.entries(views).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button className="daily-action" onClick={() => setEditor({ category: category || collections[0] })}>+ Add entry</button>
      </div>
      <small role="status">{results.length} entries · Sample library · Changes clear on refresh</small>
    </GlassCard>
    {!results.length && <GlassCard>No entries found. <button className="text-link" onClick={reset}>Show all</button></GlassCard>}
    <div className="reading-grid">
      {results.map(item => {
        function toggle(flag) {
          onChange(items.map(i => i === item ? { ...i, [flag]: !i[flag] } : i))
        }
        return <GlassCard key={item.id} className="reading">
          <div className="eyebrow">{item.category}</div>
          <h2>{item.title}</h2>
          <p>{item.body}</p>
          <div className="reading-actions">
            {!item.archived && <>
              <button onClick={() => setEditor(item)}>Edit</button>
              {['bookmark', 'daily', 'home'].map(flag => <button key={flag} aria-pressed={!!item[flag]}
                onClick={() => toggle(flag)}>{flag === 'bookmark' ? 'Bookmark' : flag === 'home' ? 'Use on Home' : views[flag]}</button>)}
            </>}
            <button onClick={() => toggle('archived')}>{item.archived ? 'Restore' : 'Archive'}</button>
          </div>
        </GlassCard>
      })}
    </div>
    {editor && <Modal title={editor.id == null ? 'Add entry' : 'Edit entry'} onClose={() => setEditor(null)}>
      <form className="daily-form" onSubmit={save}>
        <label>Collection<select name="category" defaultValue={editor.category}>
          {collections.map(c => <option key={c}>{c}</option>)}
        </select></label>
        <label>Title<input name="title" defaultValue={editor.title} required pattern=".*\S.*" maxLength={80} /></label>
        <label>Content<textarea name="body" defaultValue={editor.body} rows={5} required maxLength={1500}
          onChange={e => e.target.setCustomValidity(e.target.value.trim() ? '' : 'Enter some text.')} /></label>
        <small>Preview only · Changes clear on refresh</small>
        <button className="daily-action">Save entry</button>
      </form>
    </Modal>}
  </div>
}
