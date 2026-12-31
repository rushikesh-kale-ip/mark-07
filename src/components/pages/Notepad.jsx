import React,{useEffect,useRef,useState} from 'react'
import {notes} from '../../services/notepad'

const blank={title:'',text:''}
const formats=[
  ['Bold','**','**','bold'],['Italic','_','_','italic'],['Heading','## ','','Heading'],
  ['List','- ','','Item'],['Checklist','- [ ] ','','Task'],['Code','`','`','code']
]

// Text nodes only. Never render stored HTML, external images or executable links.
function inline(text){
  return text.split(/(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`)/g).map((part,i)=>{
    if(i%2===0)return part
    if(part.startsWith('**'))return <strong key={i}>{part.slice(2,-2)}</strong>
    if(part.startsWith('_'))return <em key={i}>{part.slice(1,-1)}</em>
    return <code key={i}>{part.slice(1,-1)}</code>
  })
}
function Preview({text}){
  // Avoid building tens of thousands of DOM nodes for pasted logs.
  if(text.length>32000 && text.split('\n',2001).length>2000)
    return <div className="pad-preview" tabIndex={0}>{text}</div>
  return <div className="pad-preview" tabIndex={0}>{text.split('\n').map((line,i)=>{
    if(line.startsWith('## '))return <h3 key={i}>{inline(line.slice(3))}</h3>
    return <div key={i}>{inline(line.replace(/^- \[ \] /,'☐ ').replace(/^- \[x\] /i,'☑ ').replace(/^- /,'• '))}<br/></div>
  })}</div>
}
function failure(e){
  if(e.status===409)return 'A newer version exists. Copy your edits before reopening this note.'
  if(e.status===400)return e.message
  if(e.status===403)return 'Your Salesforce user needs MARK 07 Notepad access.'
  if(e.message==='SESSION_EXPIRED')return 'Session expired. Copy unsaved text before signing in again.'
  return 'Could not confirm the request. Check your connection and refresh the list before retrying.'
}

export default function Notepad({scratch}){
  const [query,setQuery]=useState('')
  const [page,reload]=useState(0)
  const [rows,setRows]=useState([])
  const [loading,setLoading]=useState(true)
  const [listError,setListError]=useState('')
  const [draft,setDraft]=useState(()=>scratch.current?.draft||null)
  const [saved,setSaved]=useState(()=>scratch.current?.saved||blank)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const [preview,setPreview]=useState(false)
  const area=useRef(null), titleInput=useRef(null)
  const dirty=!!draft && (draft.title!==saved.title || draft.text!==saved.text)
  const refresh=()=>reload(v=>v+1)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    setLoading(true);setListError('');setRows([])
    const timer=setTimeout(async()=>{
      let cursor=null
      const found=new Map(), seen=new Set()
      try{
        do{
          if(seen.has(cursor))throw new Error('Repeated cursor')
          seen.add(cursor)
          const result=await notes.page(query.trim(),cursor,signal)
          if(signal.aborted)return
          for(const item of result.items)found.set(item.key,item)
          setRows([...found.values()].slice(0,query.trim()?undefined:5))
          cursor=result.cursor
        }while(cursor && (query.trim() || found.size<5))
      }catch(e){if(!signal.aborted)setListError(failure(e))}
      finally{if(!signal.aborted)setLoading(false)}
    },query?380:0)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[query,page])

  useEffect(()=>{
    if(!dirty && !busy)return
    const warn=e=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty,busy])
  useEffect(()=>{
    scratch.current=dirty?{draft,saved}:null
  },[scratch,draft,saved,dirty])

  function show(note){
    setSaved(note||blank);setDraft(note);setPreview(false);setError('');setStatus('')
  }
  async function choose(item){
    if(busy || (dirty && !window.confirm('Discard unsaved changes?')))return
    if(!item){
      show(item===null?null:blank)
      requestAnimationFrame(()=>titleInput.current?.focus({preventScroll:true}))
      return
    }
    setBusy(true);setError('')
    try{
      show(await notes.open(item.key))
      if(window.matchMedia('(max-width:740px)').matches)window.scrollTo(0,0)
    }catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  async function save(){
    if(!dirty || !draft.title.trim() || busy)return
    setBusy(true);setError('')
    try{
      const item=await notes.save(draft)
      const next={...item,text:draft.text}
      if(scratch.current?.draft===draft)scratch.current=null
      setSaved(next);setDraft(next);setStatus('Saved · backup queued');refresh()
    }catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  async function remove(){
    if(busy || !window.confirm('Delete “'+draft.title+'” and its backup? This cannot be undone.'))return
    setBusy(true)
    try{await notes.remove(draft);if(scratch.current?.draft===draft)scratch.current=null;show(null);setStatus('Removed · archive deletion queued');refresh()}
    catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  function format([,left,right,hint]){
    const input=area.current
    const start=input.selectionStart,end=input.selectionEnd
    const selected=draft.text.slice(start,end)||hint
    const prefix=(!right && start && draft.text[start-1]!=='\n'?'\n':'')+left
    const text=draft.text.slice(0,start)+prefix+selected+right+draft.text.slice(end)
    if(text.length>131072){setError('Formatting would exceed the character limit.');return}
    setDraft({...draft,text})
    requestAnimationFrame(()=>{input.focus();input.setSelectionRange(start+prefix.length,start+prefix.length+selected.length)})
  }
  return <section className="pad" data-editing={!!draft}>
    <header><h2>Notepad</h2><button className="pad-primary" disabled={busy} onClick={()=>choose()}>＋ New note</button></header>
    {error && <p role="alert">{error}</p>}
    <div className="pad-grid">
      <aside aria-label="Saved notes">
        <input type="search" aria-label="Search notes" placeholder="Search title or text…" value={query} maxLength={128} onChange={e=>setQuery(e.target.value)}/>
        <div className="pad-line"><strong>{query.trim()?'Matches · '+rows.length:'Recent notes'}</strong><button onClick={refresh} disabled={loading}>Refresh</button></div>
        <div className="pad-list">{rows.map(item=><button key={item.key} aria-pressed={draft?.key===item.key} disabled={busy} onClick={()=>choose(item)}>
          <strong>{item.title}</strong><small>{item.source==='Archive'?'Archive':item.pending?'Backup pending':'Saved'}</small>
        </button>)}</div>
        {loading?<p role="status">Searching…</p>:listError?<p role="alert">{listError}</p>:!rows.length && <p>{query?'No matches.':'No saved notes yet.'}</p>}
      </aside>
      {draft?<article onKeyDown={e=>{
        if(!e.ctrlKey && !e.metaKey)return
        const key=e.key.toLowerCase()
        if(key==='s'){e.preventDefault();save()}
        if(!busy && e.target===area.current && ['b','i'].includes(key)){e.preventDefault();format(formats[key==='b'?0:1])}
      }}>
        <div className="pad-line"><button disabled={busy} onClick={()=>choose(null)}>← Notes</button>
          <small>{draft.title.length}/80</small>
          {draft.key && <button className="pad-remove" disabled={busy} onClick={remove}>Delete</button>}
        </div>
        <input ref={titleInput} aria-label="Note title" placeholder="Note title" maxLength={80} readOnly={busy} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/>
        <div className="pad-tools">
          {!preview && formats.map(f=><button key={f[0]} disabled={busy} onMouseDown={e=>e.preventDefault()} onClick={()=>format(f)}>{f[0]}</button>)}
          <button aria-pressed={preview} onClick={()=>setPreview(v=>!v)}>{preview?'Edit text':'Preview'}</button>
        </div>
        {preview?<Preview text={draft.text}/>:<textarea ref={area} placeholder="Start writing…" aria-label="Note text" readOnly={busy} maxLength={131072} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})}/>}
        <div className="pad-line"><small>{draft.text.length.toLocaleString()} / 131,072</small><small role="status">{busy?'Working…':dirty?'Unsaved':status||draft.source}</small>
          <button className="pad-primary" disabled={busy||!dirty||!draft.title.trim()} onClick={save}>Save</button>
        </div>
      </article>:<div className="pad-empty"><h3>Pick a note or start a new one</h3><p>Search includes archived notes. Use Preview to see formatting.</p></div>}
    </div>
    {!draft && status && <p role="status">{status}</p>}
  </section>
}
