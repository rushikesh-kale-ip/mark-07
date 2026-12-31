import React,{useRef,useState} from 'react'
import GlassCard from '../common/GlassCard'
import {notes} from '../../services/notepad'
import {studio} from '../../services/studio'
import {restorePlan} from '../../services/restorePlan'
import {requestMark07} from '../../services/authService'
export async function exportNotes(){
  const seen=new Set(),items=new Map()
  let cursor=null
  do{
    if(seen.has(cursor))throw Error('Note export stalled. Refresh and retry.')
    seen.add(cursor)
    const page=await notes.page('',cursor)
    for(const n of page.items)if(!items.has(n.key))items.set(n.key,await notes.open(n.key))
    cursor=page.cursor
  }while(cursor)
  return [...items.values()]
}
export default function Restore({profile,onChange}){
  const [rows,set]=useState([]),[replace,toggle]=useState(false),[message,msg]=useState(''),[busy,wait]=useState(false)
  const [mode,choose]=useState('all'),stop=useRef(false)
  const owner=profile?.profileKey
  const batch=rows.filter(r=>mode==='all'||mode===r.kind)
  async function select(e){
    set([]);msg('');choose('all');toggle(false)
    const file=e.target.files?.[0]
    if(!file)return
    wait(true)
    try{
      if(file.size>32*1024*1024)throw Error('Maximum file size is 32 MB')
      set(restorePlan(JSON.parse(await file.text()),owner))
    }catch(e){msg(e.message)}finally{wait(false)}
  }
  async function run(){
    if(!window.confirm('Restore '+batch.length+' source rows for '+owner+'? Each successful row commits separately.'+(replace?' Recent matching revisions will be replaced.':'')))return
    stop.current=false;wait(true)
    let saved=0,skipped=0,index=0
    try{
      for(const {kind,key,item} of batch){
        if(stop.current)break
        msg('Processing '+kind+' · '+(index+1)+' / '+batch.length)
        const result=kind==='history'?await studio('POST','restore',{version:2,profileKey:owner,item,replace}):
          kind==='plan'?await studio('POST','plan',{key,profileKey:owner,name:item.Name,date:item.Due_Date__c}):
          kind==='note'?await requestMark07('notepad',{method:'POST',segments:['restore'],query:{owner,key},body:{title:item.title,text:item.text}}):
          await studio('POST','source',{version:1,profileKey:owner,entity:kind,records:[item]})
        if(result==='skipped'||result==='archived'||result?.skipped)skipped++
        else saved++
        index++
      }
      msg((stop.current?'Stopped':'Finished')+' · '+saved+' restored · '+skipped+' skipped')
    }catch(e){msg('Stopped at '+batch[index]?.kind+' '+batch[index]?.key+' · '+saved+' restored · '+skipped+' skipped. '+e.message)}
    finally{wait(false);if(saved)onChange()}
  }
  return <GlassCard className="studio"><h2>Restore V2</h2>
    <p>Use your private history or full backup for {owner}. Export a safety copy first. Scores and progress are recalculated. Profile, totals, legacy Daily rows and existing archives stay protected.</p>
    <input type="file" aria-label="V2 backup" accept=".json,application/json" disabled={busy} onChange={select}/>
    {!!rows.length&&<><label>Preview<select disabled={busy} value={mode} onChange={e=>choose(e.target.value)}><option value="all">All sources ({rows.length})</option>
      {[...new Set(rows.map(r=>r.kind))].map(k=><option key={k} value={k}>{k} ({rows.filter(r=>r.kind===k).length})</option>)}</select></label>
      <details><summary>First ten records</summary>{batch.slice(0,10).map(r=><p key={r.kind+r.key}>{r.kind} · {r.item.Name||r.item.title||r.key}</p>)}</details>
      {batch.some(r=>r.kind==='history')&&<label><input type="checkbox" disabled={busy} checked={replace} onChange={e=>toggle(e.target.checked)}/>Replace recent days with matching revisions (last five days)</label>}
      <small>Existing notes and protected days are skipped. A conflicting source row stops the import. Re-run with replacement off to resume.</small>
      {busy?<button onClick={()=>{stop.current=true}}>Stop after current row</button>:<button onClick={run}>Restore {batch.length} records</button>}</>}
    <p role="status">{message}</p></GlassCard>
}
