import React,{useEffect,useRef,useState} from 'react'
import {captureVoice} from '../../services/jarvisVoice.js'
import {aiRequest} from '../../services/superintelligence.js'
import {readPrefs} from '../../services/novaActions.js'
// This component edits the existing native form only. Saving remains that form's responsibility.
export default function VoiceJournal({value='',onChange,limit=1000,disabled=false,contextKey=''}){
  const [phase,setPhase]=useState(''),[error,setError]=useState(''),[original,setOriginal]=useState(null)
  const active=useRef(null),stop=useRef(null),latest=useRef({value,onChange,contextKey})
  latest.current={value,onChange,contextKey}
  useEffect(()=>{setOriginal(null);return()=>active.current?.abort()},[contextKey])
  async function run(fn){
    if(disabled||active.current)return
    const controller=new AbortController();active.current=controller;setError('')
    const start=latest.current
    try{await fn(controller.signal,start)}
    catch(e){if(!controller.signal.aborted)setError(e.message||'Voice processing failed.')}
    finally{if(active.current===controller){active.current=null;setPhase('')}}
  }
  function apply(next,start,signal,originalText){
    if(signal.aborted)return
    if(latest.current.contextKey!==start.contextKey||latest.current.value!==start.value)throw Error('The form changed while processing. Try again.')
    if(typeof next!=='string'||!next.trim()||next.length>limit)throw Error('Transcript exceeds the field limit of '+limit+' characters. Try a shorter entry.')
    if(originalText!==undefined)setOriginal(originalText)
    latest.current.onChange(next)
  }
  function dictate(){run(async(signal,start)=>{
    setPhase('Recording')
    const blob=await captureVoice({signal,onStop:fn=>stop.current=fn})
    setPhase('Transcribing')
    const res=await aiRequest('/transcribe',blob,signal,readPrefs().language)
    const combined=[start.value,res.text].filter(Boolean).join('\n')
    apply(combined,start,signal,combined)
  })}
  function enhance(){run(async(signal,start)=>{
    setPhase('Enhancing')
    const prefs=readPrefs(),res=await aiRequest('/chat',{mode:'enhance',language:prefs.language,modelKey:prefs.model,text:start.value},signal)
    apply(res.text,start,signal,start.value)
  })}
  return <div className="aira-journal-controls">
    <button type="button" disabled={disabled||!!phase} onClick={dictate}>🎙 Dictate</button>
    {phase==='Recording'&&<button type="button" onClick={()=>stop.current?.()}>Done speaking</button>}
    <button type="button" disabled={disabled||!!phase||!value.trim()} onClick={enhance}>✨ Enhance</button>
    {original!==null&&value!==original&&<button type="button" disabled={disabled||!!phase} onClick={()=>{onChange(original);setOriginal(null)}}>Restore transcript</button>}
    {phase&&<><button type="button" onClick={()=>active.current?.abort()}>Cancel</button><small role="status">{phase}…</small></>}
    {error&&<small role="alert">{error}</small>}
  </div>
}
