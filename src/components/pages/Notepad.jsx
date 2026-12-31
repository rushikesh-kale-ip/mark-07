import React,{useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import '@fontsource/cascadia-code/latin-400.css'
import '@fontsource/caveat/latin-400.css'
import '@fontsource/handlee/latin-400.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/comic-neue/latin-400.css'
import '@fontsource/comic-neue/latin-700.css'
import '@fontsource/comic-neue/latin-400-italic.css'
import {notes} from '../../services/notepad'

const blank={title:'',text:''}
import Paper,{prefix} from './Paper'
import Icon from '../common/Icon'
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
  const [tabs,setTabs]=useState(()=>scratch.current?.tabs||[])
  const [active,activate]=useState(()=>scratch.current?.active||'')
  const [wide,expand]=useState(false)
  const [files,setFiles]=useState(false)
  const [findOpen,setFindOpen]=useState(false),[findText,setFindText]=useState(''),[match,setMatch]=useState(0),[matches,setMatches]=useState(0)
  const editor=useRef(null), ranges=useRef([]), searchInput=useRef(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const tab=tabs.find(t=>t.id===active),draft=tab?.draft
  const changed=t=>t.draft.title!==t.saved.title||t.draft.text!==t.saved.text
  const dirty=tabs.some(changed)
  function change(patch){setTabs(prev=>prev.map(t=>t.id===active?{...t,...patch}:t));setStatus('')}
  function update(patch){change({draft:{...draft,...patch}})}
  function switchTo(id){activate(id);setError('');setStatus('');expand(!!id);setFiles(false);setFindOpen(false);setFindText('');setMatch(0)}
  function close(t,force=false){
    if(!force&&changed(t)&&!window.confirm('Discard unsaved changes to this note?'))return
    const left=tabs.filter(v=>v!==t);setTabs(left)
    if(t===tab)switchTo(left.at(-1)?.id||'')
  }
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
          const result=await notes.page(query.trim(),cursor,signal,true)
          if(signal.aborted)return
          for(const item of result.items)found.set(item.key,item)
          setRows([...found.values()].slice(0,query.trim()?undefined:30))
          cursor=result.cursor
        }while(cursor && (query.trim() || found.size<30))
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
  useEffect(()=>{scratch.current={tabs,active}},[tabs,active,scratch])
  useEffect(()=>{
    const root=editor.current?.querySelector('.paper')
    const found=[]
    if(root&&findOpen&&findText){
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
      let node
      while((node=walker.nextNode())&&found.length<2000){
        const hay=node.data.toLowerCase(), needle=findText.toLowerCase()
        let pos=0
        while((pos=hay.indexOf(needle,pos))!==-1&&found.length<2000){
          const range=document.createRange();range.setStart(node,pos);if(pos+needle.length>node.length)break;range.setEnd(node,pos+needle.length);found.push(range);pos+=needle.length
        }
      }
    }
    ranges.current=found;setMatches(found.length);setMatch(0)
    if(globalThis.CSS?.highlights&&globalThis.Highlight){CSS.highlights.set('m07-find',new Highlight(...found));if(found.length)CSS.highlights.set('m07-current',new Highlight(found[0]))}
    return ()=>{globalThis.CSS?.highlights?.delete('m07-find');globalThis.CSS?.highlights?.delete('m07-current')}
  },[findOpen,findText,draft?.text,tab?.editing,active,wide])
  function goMatch(n){
    if(!ranges.current.length)return
    const next=(n+ranges.current.length)%ranges.current.length
    setMatch(next)
    const range=ranges.current[next]
    if(globalThis.CSS?.highlights&&globalThis.Highlight)CSS.highlights.set('m07-current',new Highlight(range))
    else{const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)}
    const parent=range.startContainer.parentElement
    parent?.scrollIntoView({block:'center',inline:'nearest'})
    const paper=editor.current?.querySelector('.paper')
    if(paper){const rect=range.getBoundingClientRect();paper.scrollTop+=rect.top-paper.getBoundingClientRect().top-paper.clientHeight/2}
  }
  useEffect(()=>{if(findOpen)searchInput.current?.focus()},[findOpen])
  async function choose(item){
    if(busy)return
    const existing=item&&tabs.find(t=>t.draft.key===item.key)
    if(existing){switchTo(existing.id);return}
    if(tabs.length>=8){setError('Close an open tab to make room for another note.');return}
    setBusy(true)
    try{
      const note=item?await notes.open(item.key):blank
      const id=crypto.randomUUID()
      setTabs(list=>[...list,{id,draft:note,saved:note,editing:!item}]);switchTo(id)
    }catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  async function save(){
    if(!changed(tab)||!draft.title.trim()||busy||draft.text.length>131072)return
    setBusy(true);setError('')
    try{
      const next={...draft,...await notes.save(draft),text:draft.text}
      change({draft:next,saved:next,editing:false});setStatus('Saved · backup queued');refresh()
    }catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  async function remove(){
    if(busy||!window.confirm('Delete this note, unsaved edits and its backup?'))return
    setBusy(true)
    try{await notes.remove(draft);close(tab,true);refresh()}catch(e){setError(failure(e))}finally{setBusy(false)}
  }
  const view=<section className={wide&&draft?"pad pad-wide pad-focus":"pad"} data-editing={!!draft}>
    {!draft&&<header><h2>Notepad</h2><button className="pad-primary" disabled={busy} onClick={()=>choose()}>＋ New note</button></header>}
    {draft&&<div className="pad-top">
      <button title="Back to notes" aria-label="Back to notes" onClick={()=>switchTo('')} disabled={busy}><Icon name="back"/></button>
      <button aria-expanded={files} onClick={()=>setFiles(!files)}><Icon name="folder"/> Files ▾</button>
      <span className="pad-top-spacer" aria-hidden="true"/>
      <button title="New note" aria-label="New note" disabled={busy} onClick={()=>choose()}><Icon name="plus"/></button>
      <button title="Find in note" aria-label="Find in note" aria-pressed={findOpen} onClick={()=>setFindOpen(!findOpen)}><Icon name="search"/> <span>Search</span></button>
      <button title={tab.editing?'Preview':'Edit'} aria-label={tab.editing?'Preview':'Edit'} aria-pressed={tab.editing} disabled={busy} onClick={()=>change({editing:!tab.editing})}><Icon name={tab.editing?'eye':'edit'}/> <span>{tab.editing?'Preview':'Edit'}</span></button>
      <button title={wide?'Exit full screen':'Full screen'} aria-label={wide?'Exit full screen':'Full screen'} onClick={()=>expand(!wide)}><Icon name={wide?'minimize':'maximize'}/></button>
      {draft.key&&<button className="pad-remove" title="Delete note" aria-label="Delete note" disabled={busy} onClick={remove}><Icon name="trash"/></button>}
      {changed(tab)&&<button className="pad-primary" title="Save note" aria-label="Save note" disabled={busy||draft.text.length>131072||!draft.title.trim()} onClick={save}><Icon name="save"/></button>}
    </div>}
    <div className="paper-tabs">{tabs.map(t=><span key={t.id}><button disabled={busy} aria-pressed={t===tab} onClick={()=>switchTo(t.id)}>{changed(t)?'• ':''}{t.draft.title||'Untitled'}</button><button disabled={busy} aria-label={'Close '+t.draft.title} onClick={()=>close(t)}>×</button></span>)}</div>
    {error && <p role="alert">{error}</p>}
    <div className="pad-grid">
      <aside aria-label="Saved notes" hidden={!!draft&&!files} className={draft?"pad-files":""}>
        <input type="search" aria-label="Search notes" placeholder="Search file names…" value={query} maxLength={128} onChange={e=>setQuery(e.target.value)}/>
        <div className="pad-line"><strong>{query.trim()?'Matches · '+rows.length:'Recent notes'}</strong><button onClick={refresh} disabled={loading}>Refresh</button></div>
        <div className="pad-list">{rows.map(item=><button key={item.key} aria-pressed={draft?.key===item.key} disabled={busy} onClick={()=>choose(item)}>
          <strong>{item.title}</strong><small>{item.source==='Archive'?'Archive':item.pending?'Backup pending':'Saved'}</small>
        </button>)}</div>
        {loading?<p role="status">Searching…</p>:listError?<p role="alert">{listError}</p>:!rows.length && <p>{query?'No matches.':'No saved notes yet.'}</p>}
      </aside>
      {draft?<article ref={editor} key={tab.id} onKeyDown={e=>{
        if(e.key==='Escape'){if(findOpen)setFindOpen(false);else if(files)setFiles(false);else expand(false)}
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();setFindOpen(true);searchInput.current?.focus()}
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save()}
      }}>
        {findOpen&&<div className="pad-find">
          <input ref={searchInput} type="search" placeholder="Find in this note…" aria-label="Find text" value={findText} onChange={e=>setFindText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();goMatch(match+(e.shiftKey?-1:1))}}}/>
          <small>{matches?match+1:0}/{matches}</small>
          <button aria-label="Previous match" disabled={!matches} onClick={()=>goMatch(match-1)}>↑</button>
          <button aria-label="Next match" disabled={!matches} onClick={()=>goMatch(match+1)}>↓</button>
          <button aria-label="Close search" onClick={()=>setFindOpen(false)}><Icon name="close"/></button>
        </div>}
        {tab.editing?<label><input aria-label="Note title" placeholder="Note title" maxLength={80} readOnly={busy} value={draft.title} onChange={e=>update({title:e.target.value})}/><small>{draft.title.length}/80</small></label>:<h2>{draft.title}</h2>}
        {!tab.editing&&!draft.text.startsWith(prefix)?<div className="paper"><Preview text={draft.text}/></div>:
          <Paper key={String(tab.editing)} text={draft.text} readOnly={!tab.editing} disabled={busy} onChange={text=>update({text})}/>}
        <div className="pad-line"><small>{draft.text.length.toLocaleString()} / 131,072 stored</small><small role="status">{busy?'Working…':draft.text.length>131072?'Over limit — shorten your note':changed(tab)?'Unsaved':status||draft.source}</small>

        </div>
      </article>:<div className="pad-empty"><h3>Open a note or start writing</h3><p>Search includes archived notes.</p></div>}
    </div>
  </section>
  return wide&&draft&&document.querySelector('.glass-app')?createPortal(view,document.querySelector('.glass-app')):view
}
