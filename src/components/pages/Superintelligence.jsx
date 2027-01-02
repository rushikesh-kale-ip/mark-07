import React,{useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router'
import {createPortal} from 'react-dom'
import {aiRequest,languages} from '../../services/superintelligence.js'
import {api,v2} from '../../services/mark07Api.js'
import {notes} from '../../services/notepad.js'
import {captureVoice,speechText} from '../../services/jarvisVoice.js'
import {resumeJarvis,rememberJarvis} from '../../services/jarvisActions.js'
import {analysisScopes,modelChoices,draftKinds,draftFields,dailyFieldOptions,validateIntent} from '../../services/novaProtocol.js'
import {analysisData,prepareDaily,dailyPayload,verifyDaily,readPrefs,writePrefs} from '../../services/novaActions.js'
import {assistantName,nextMode,modeCommand,conversationCue,replyEmotion,recentHistory,memoryBatch} from '../../services/airaPersonality.js'
import {catalogLabels,makeDraft,missing,reviewEntries,optionsFor,findRows,selectRow,commitCatalog,valuesFor} from '../../services/airaCatalog.js'
import {playLocal,speechErrorMessage,browserVoices} from '../../services/airaSpeech.js'
import {engines,families,voicePacks,modeVoice,familyForVoice,defaultVoice} from '../../services/ttsConfig.js'
import {voiceStatus} from '../../services/airaVoiceFlow.js'
import {readMemory,writeMemory,clearMemory,recentPairs} from '../../services/trickyMemory.js'
import {sections,fieldsFor} from '../day/fields.js'
import {dateKey,localDay,shift} from '../dashboard/dates.js'
import {editable,earliestEdit} from '../day/window.js'
import Icon from '../common/Icon.jsx'
import './superintelligence.css'

const categories={health:'Health',career:'Career',mental:'Mental',wellness:'Wellness',finance:'Economic',all:'Overall'}
const textLabels={title:'Title',details:'Description / content',due:'Date',status:'Status',type:'Type',tags:'Tags',source:'Source URL',priority:'Priority',category:'Category',obstacle:'Blocker'}
const exactConfirm=/^(?:confirm(?: and save)?|save(?: it| this| the record)?|yes,? save(?: it)?)[.!?]*$/i
const exactCancel=/^(?:cancel(?: (?:it|this|the draft))?|discard(?: (?:it|this|the draft))?)[.!?]*$/i
function RichText({text}){
  return <div className="jarvis-rich">{String(text).split('\n').map((line,i)=><p key={i}>{line.replace(/^#{1,5}\s+/,'').split(/(\*\*[^*]+\*\*)/g).map((s,j)=>s.startsWith('**')&&s.endsWith('**')?<strong key={j}>{s.slice(2,-2)}</strong>:s)}</p>)}</div>
}
function DraftFields({draft,change,disabled,today,only}){
  return <div className="nova-fields">{draftFields[draft.kind].filter(k=>!only||only===k).map(k=>{
    const opts=optionsFor(draft.kind,k),val=draft.fields[k]||''
    const label=textLabels[k]||k
    const input=opts?<select value={val} disabled={disabled} onChange={e=>change(k,e.target.value)}><option value="">Select</option>{opts.map(o=><option key={o}>{o}</option>)}</select>
      :k==='details'||k==='obstacle'?<textarea rows={3} value={val} maxLength={k==='details'?(draft.kind==='notepad'?131072:draft.kind==='note'?32768:8192):4096} disabled={disabled} onChange={e=>change(k,e.target.value)}/>
      :<input type={k==='due'?'date':k==='source'?'url':'text'} value={val} maxLength={k==='source'?255:k==='tags'?2000:80} min={k==='due'&&draft.kind==='plan'?today:undefined} disabled={disabled} onChange={e=>change(k,e.target.value)}/>
    return <label key={k}>{label}{input}</label>
  })}</div>
}
export function DraftReview({draft,today,busy,saving,change,cancel,save}){
  const [editing,setEditing]=useState(false)
  const required=draft.operation==='delete'?null:missing(draft),entries=reviewEntries(draft)
  return <div className="jarvis-confirm aira-review" aria-label="Record review">
    <h3>{draft.operation==='delete'?'Delete':draft.operation==='update'?'Review changes to':'New'} {catalogLabels[draft.kind]}</h3>
    {draft.fields.title&&<strong className="aira-review-title">{draft.operation==='update'&&draft.row&&(draft.row.Name||draft.row.title)!==draft.fields.title&&<span className="aira-before">{draft.row.Name||draft.row.title} → </span>}{draft.fields.title}</strong>}
    {draft.operation==='delete'?<small>This removes the selected record.</small>:<>
      {editing?<DraftFields draft={draft} today={today} disabled={busy} change={change}/>:<>
        {!!entries.length&&<dl className="aira-review-values">{entries.map(e=><React.Fragment key={e.key}><dt>{textLabels[e.key]||e.key}</dt><dd>{e.previous!==undefined&&<span className="aira-before">{e.previous||'Empty'} → </span>}{e.value||'Clear value'}</dd></React.Fragment>)}</dl>}
        {required&&<DraftFields draft={draft} today={today} disabled={busy} change={change} only={required}/>}
        {!required&&draft.operation==='update'&&!entries.length&&draft.fields.title===(draft.row?.Name||draft.row?.title)&&<small>No changes yet. Say what to change or choose Edit.</small>}
      </>}
      <button className="aira-review-edit" disabled={busy} onClick={()=>setEditing(v=>!v)}>{editing?'Review':'Edit'}</button>
    </>}
    <div className="jarvis-row"><button disabled={busy} onClick={cancel}>Cancel</button><button className={draft.operation==='delete'?'jarvis-danger':'jarvis-primary'} disabled={busy||!!required} onClick={save}>{saving?'Saving…':draft.operation==='delete'?'Confirm delete':'Confirm & save'}</button></div>
  </div>
}
// Mounted once inside the authenticated app, not inside individual routes.
export default function Superintelligence({today,profile,onChange,visible=true,onClose,screen='/'}){
  const [prefs,setPrefs]=useState(readPrefs),{language,model:modelKey,rate,tone}=prefs
  const [settings,setSettings]=useState(false),[workOnly,setWorkOnly]=useState(()=>{try{return localStorage.getItem('mark07:tricky-work-only')==='1'}catch{return false}}),[tab,setTab]=useState('chat'),tabRef=useRef('chat'),[voiceOpen,setVoiceOpen]=useState(false),[appResult,setAppResult]=useState(null),[dailyMenu,setDailyMenu]=useState(false)
  const [deviceVoices,setDeviceVoices]=useState(browserVoices),[googleVoices,setGoogleVoices]=useState([]),[usage,setUsage]=useState(null),[ttsInfo,setTtsInfo]=useState(''),[voiceLoading,setVoiceLoading]=useState(false),[memorySettings,setMemorySettings]=useState(false)
  const [status,setStatus]=useState('offline'),[model,setModel]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [input,setInput]=useState(''),[phase,setPhase]=useState('idle'),[elapsed,setElapsed]=useState(0),[saving,setSaving]=useState(false)
  const [behavior,setBehavior]=useState(workOnly?'professional':'companion'),[muted,setMuted]=useState(workOnly),[voiceState,setVoiceState]=useState('standby'),[enhanced,setEnhanced]=useState('')
  const [dailySelection,setDailySelectionState]=useState(null),dailySelectionRef=useRef(null)
  const setDailySelection=d=>{dailySelectionRef.current=d;setDailySelectionState(d)}
  const [draft,setDraftState]=useState(null),[proposal,setProposalState]=useState(null),[picker,setPickerState]=useState(null),[kindChoice,setKindChoiceState]=useState(null),[analysisChoice,setAnalysisChoice]=useState(false)
  const [paused,setPaused]=useState(false),[analysisDate,setAnalysisDate]=useState('')
  const mutedRef=useRef(workOnly),speechOperation=useRef(null),privateHistory=useRef([]),stagedText=useRef(''),modeChosen=useRef(false);
  const history=useRef([]),modeRef=useRef('companion'),summary=useRef(''),memoryQueue=useRef([])
  const memoryOperation=useRef(null),memoryReady=useRef(false)
  const alive=useRef(true),operation=useRef(null),stopRecording=useRef(null),audio=useRef(null),thread=useRef(null),sequence=useRef(0),voiceLoop=useRef(false),saveLock=useRef(false),latest=useRef({today,profile,screen}),draftRef=useRef(null),proposalRef=useRef(null),pickerRef=useRef(null),kindRef=useRef(null),inputRef=useRef(''),analysisRef=useRef(false)
  latest.current={today,profile,screen}
  const busy=phase!=='idle'||saving
  const setDraft=d=>{draftRef.current=d;setDraftState(d)}
  const setProposal=p=>{proposalRef.current=p;setProposalState(p)}
  const setPicker=p=>{pickerRef.current=p;setPickerState(p)}
  const setKindChoice=k=>{kindRef.current=k;setKindChoiceState(k)}
  const setAnalysis=b=>{analysisRef.current=b;setAnalysisChoice(b)}
  const changeInput=value=>{inputRef.current=value;setInput(value)}
  const changeBehavior=v=>{if(workOnly&&v!=='professional')return;if(v!==modeRef.current&&(v==='romantic'||modeRef.current==='romantic')){privateHistory.current=[];clearPending();stagedText.current='';changeInput('');setEnhanced('')}modeRef.current=v;setBehavior(v);persist()}
  const changeTab=v=>{tabRef.current=v;setTab(v);if(v==='app')setVoiceOpen(false)}
  function persist(){if(memoryReady.current)writeMemory({messages:history.current,queue:memoryQueue.current,summary:summary.current,mode:modeRef.current==='romantic'?'companion':modeRef.current})}
  const clearPending=()=>{setAppResult(null);setDailyMenu(false);setDraft(null);setProposal(null);setPicker(null);setKindChoice(null);setAnalysis(false);setDailySelection(null)}
  const live=signal=>alive.current&&!signal.aborted
  function append(prompt,answer,speech=answer,emotion='neutral'){
    const record={id:++sequence.current,prompt,answer,speech,emotion,channel:tabRef.current==='app'?'app':workOnly?'work':'chat'}
    if(modeRef.current==='romantic'){privateHistory.current=[...privateHistory.current,record].slice(-10);return record}
    const arr=[...history.current,record].slice(-36)
    history.current=arr
    if(prompt?.trim()&&answer?.trim()){
      // Keep a bounded volatile backlog independent of the 36 visible UI entries.
      memoryQueue.current=[...memoryQueue.current,record].slice(-60)
      persist();void maybeSummarize()
    }
    return record
  }
  function stop(){
    voiceLoop.current=false;operation.current?.abort();memoryOperation.current?.abort();audio.current?.pause();if(alive.current){setPaused(false)}
  }
  useEffect(()=>{
    alive.current=true
    const hidden=()=>{if(document.visibilityState==='hidden'){stop();privateHistory.current=[]}}
    document.addEventListener('visibilitychange',hidden)
    return()=>{alive.current=false;stop();document.removeEventListener('visibilitychange',hidden)}
  },[])
  useEffect(()=>{writePrefs(prefs)},[prefs])
  useEffect(()=>{const synth=globalThis.speechSynthesis;const refresh=()=>setDeviceVoices(browserVoices());synth?.addEventListener?.('voiceschanged',refresh);refresh();return ()=>synth?.removeEventListener?.('voiceschanged',refresh)},[])
  useEffect(()=>{if(!visible||!settings||status!=='online')return;const controller=new AbortController();setVoiceLoading(true);setTtsInfo('')
    Promise.allSettled([aiRequest('/tts/voices',{},controller.signal),aiRequest('/tts/usage',{},controller.signal)]).then(([v,u])=>{if(controller.signal.aborted)return;if(v.status==='fulfilled')setGoogleVoices(v.value.voices||[]);else setTtsInfo(v.reason?.message||'Google voice list unavailable.');if(u.status==='fulfilled')setUsage(u.value);else setUsage(null);setVoiceLoading(false)})
    return ()=>controller.abort()
  },[visible,settings,status])
  useEffect(()=>{if(thread.current)thread.current.scrollTop=0},[draft?.kind,proposal?.kind,picker?.kind,kindChoice,analysisChoice,dailySelection?.section,tab])
  useEffect(()=>{if(!visible)return;const original=document.body.style.overflow;document.body.style.overflow='hidden';return ()=>{document.body.style.overflow=original}},[visible])
  useEffect(()=>{if(!visible){stop();setVoiceOpen(false);setSettings(false);privateHistory.current=[]}},[visible])
  useEffect(()=>{if(visible&&resumeJarvis()&&status==='offline'&&!operation.current)connect(false)},[visible])
  async function run(fn){
    if(operation.current||saveLock.current)return
    const controller=new AbortController();operation.current=controller;setPhase('working');setError('');setNotice('')
    try{await fn(controller.signal)}
    catch(e){if(live(controller.signal)){if(e.code==='NO_SPEECH')setNotice('No speech detected. Tap the microphone to try again.');else setError(e.message||(e.status===429?'AI or speech quota reached. Wait and try again.':'Request failed.'))}}
    finally{if(operation.current===controller){operation.current=null;voiceLoop.current=false;if(alive.current){setPhase('idle');setPaused(false)}}}
  }
  function request(mode,text,signal,extras={}){
    return aiRequest('/chat',{mode,text,language,modelKey,tone,...extras,...(workOnly&&['nova','chat'].includes(mode)?{workOnly:true}: {})},signal)
  }
  function connect(greet=true){
    if(operation.current)return
    setStatus('connecting')
    run(async signal=>{
      setPhase('connecting')
      try{const result=await aiRequest('/connect',{},signal)
        if(!result.connected||!live(signal))throw Error('Connection not confirmed.')
        if(!memoryReady.current){const saved=readMemory();history.current=saved.messages;summary.current=saved.summary;memoryQueue.current=saved.queue;sequence.current=saved.sequence;modeRef.current=workOnly?'professional':modeChosen.current?modeRef.current:saved.mode==='romantic'?'companion':saved.mode;setBehavior(modeRef.current);memoryReady.current=true;void maybeSummarize()}
        setStatus('online');setModel(result.model);rememberJarvis(true)
        if(greet)setNotice('Ready when you are.')
      }catch(e){if(alive.current)setStatus('offline');throw e}
    })
  }
  function disconnect(){stop();memoryReady.current=false;clearMemory();setVoiceOpen(false);changeTab(workOnly?'app':'chat');setAppResult(null);rememberJarvis(false);setStatus('offline');setModel('');clearPending();history.current=[];summary.current='';memoryQueue.current=[];changeInput('');modeRef.current=workOnly?'professional':'companion';setBehavior(modeRef.current);privateHistory.current=[];stagedText.current='';setEnhanced('')}
  async function speak(record,signal,test=false){
    const content=speechText(record.speech||record.answer)
    if(!content||!live(signal)||mutedRef.current||workOnly)return
    const config=modeVoice(prefs,modeRef.current),voice=config.engine==='google'?config.googleVoice:config.engine==='groq'?config.groqVoice:config.browserVoice
    if(config.engine==='google'&&(!voice||voice.split('-')[0]!==language)){setNotice('Select a Google voice matching the input language in Settings.');voiceLoop.current=false;return}
    if(config.engine==='groq'&&language!=='en'){setNotice('Orpheus supports English. Select a different engine for this language.');voiceLoop.current=false;return}
    const child=new AbortController();speechOperation.current=child
    const cancel=()=>child.abort();signal.addEventListener('abort',cancel,{once:true})
    setPaused(false);setPhase('synthesizing');setVoiceState('loading')
    try{await playLocal(content,{signal:child.signal,engine:config.engine,voice,rate,language,emotion:record.emotion,onAudio:p=>audio.current=p,onReady:()=>{if(live(signal)){setVoiceState('ready');setPhase('buffering')}},onPlaying:()=>{if(live(signal))setPhase('speaking')}});if(test&&live(signal)){setNotice('Voice preview complete.');if(config.engine==='google')void aiRequest('/tts/usage',{},signal).then(u=>{if(live(signal))setUsage(u)},()=>{if(live(signal))setUsage(null)})}}
    catch(e){if(live(signal)&&!child.signal.aborted){setVoiceState('unavailable');setNotice(speechErrorMessage(e));voiceLoop.current=false}}
    finally{signal.removeEventListener('abort',cancel);if(speechOperation.current===child)speechOperation.current=null}
  }
  function previewVoice(){if(!busy&&!mutedRef.current)run(signal=>speak({speech:({en:'Hey Rushikesh. I am Tricky. How do I sound?',hi:'नमस्ते ऋषिकेश। मैं ट्रिकी हूँ। मेरी आवाज़ कैसी है?',mr:'नमस्कार ऋषिकेश. मी ट्रिकी आहे. माझा आवाज कसा वाटतो?'})[language]},signal,true))}
  function toggleMute(){const next=!mutedRef.current;mutedRef.current=next;setMuted(next);if(next)speechOperation.current?.abort()}
  async function maybeSummarize(){
    if(memoryOperation.current)return
    const batch=memoryBatch(memoryQueue.current,{keep:recentPairs,batchSize:1})
    if(!batch)return
    const controller=new AbortController()
    memoryOperation.current=controller
    let saved=false
    try{
      const data=await request('memory',JSON.stringify({previous:summary.current,conversation:batch.conversation}),controller.signal)
      if(live(controller.signal)&&typeof data.text==='string'&&data.text.trim()){
        summary.current=data.text.trim().slice(0,1800)
        const completed=new Set(batch.ids)
        memoryQueue.current=memoryQueue.current.filter(m=>!completed.has(m.id));persist();saved=true
      }
    }catch{/* Retain unsummarized pairs and retry on later turns. */}
    finally{if(memoryOperation.current===controller){memoryOperation.current=null;if(saved&&memoryReady.current&&live(controller.signal))void maybeSummarize()}}
  }
  function response(input,intent,fallback,spoken=fallback){
    if(intent.action==='reply'&&!draftRef.current&&!proposalRef.current&&(workOnly||mutedRef.current&&modeRef.current==='professional'))setAppResult({title:'Result',text:intent.message||fallback||intent.text||'Review the proposed action.'})
    return intent.action==='reply'?append(input,intent.message||fallback,intent.speech||spoken,intent.emotion||'neutral'):append(input,fallback,spoken,'professional')
  }
  async function analyse(scope,input,signal,selectedDate,focus,days=1){
    if(!latest.current.today)throw Error('Salesforce date unavailable.')
    setPhase('loading inputs')
    const date=selectedDate||latest.current.today,row=await (date===latest.current.today?v2.daily(date,signal):v2.dayHistory(date,signal))
    if(!live(signal))return
    if(row?.date!==date)throw Error('Unexpected Salesforce date.')
    let selected=analysisData(row,scope,focus)
    if(days>1){const entries=[selected];for(let i=1;i<days;i++){const prior=dateKey(shift(localDay(date),-i));try{const r=await v2.dayHistory(prior,signal);if(live(signal)&&r?.date===prior&&r.exists)entries.push(analysisData(r,scope,focus))}catch(e){if(signal.aborted)throw e}}if(!live(signal))return;selected={scope,focus,requestedDays:days,availableDays:entries.length,entries:entries.reverse()}}
    setPhase('thinking')
    const result=await request('insight',JSON.stringify(selected),signal)
    if(!live(signal))return
    const insight=validateIntent(result.intent)
    if(insight.action!=='reply')throw Error('No analysis response.')
    setAnalysis(false);setAppResult({title:'Analysis',text:insight.text})
    return append(input||('Analyze '+scope),insight.text,insight.speech||speechText(insight.text).slice(0,900),'professional')
  }
  async function openPicker(kind,operation,query,fields,signal){
    setPhase('loading records')
    const rows=await findRows(api,notes,kind,query,signal)
    if(!live(signal))return
    setPicker({kind,operation,query,fields,rows});setKindChoice(null)
    return rows.length
  }
  async function chooseRow(row,signal){
    const p=pickerRef.current
    if(!p)return
    const full=await selectRow(notes,p.kind,row)
    if(!live(signal))return
    const d=makeDraft(p.kind,p.operation==='update'?p.fields:{},full);d.operation=p.operation
    if(d.operation==='find'){const text=(row.displayTitle||d.fields.title)+'\n'+Object.entries(d.fields).filter(([k,v])=>k!=='title'&&v).map(([k,v])=>(textLabels[k]||k)+': '+v).join('\n');setAppResult({title:'Record found',text});setPicker(null);return append('Find '+(row.displayTitle||d.fields.title),text,'Here is the record you selected.','professional')}
    setPicker(null);setDraft(d)
    return append('',d.operation==='delete'?'Review the selected record before deleting it.':'I found the record. Tell me what to change, or edit the fields below.','Review the selected record.','professional')
  }
  async function loadDailySelection(section,date,signal){
    const current=latest.current
    if(!current.today||!editable(date,current.today,current.profile))throw Error('Choose a date within the editable daily-record window.')
    setPhase('loading record')
    const row=await v2.daily(date,signal)
    if(!live(signal))return
    if(row?.date!==date)throw Error('Unexpected Salesforce record date.')
    setDailySelection({section,date,row})
  }
  async function ask(raw,signal,fromVoice=false){
    const text=raw.trim(),active=draftRef.current,pending=proposalRef.current,selection=pickerRef.current
    if(!text)return
    if(text.length>8000)throw Error('Please use a shorter message (up to 8,000 characters).')
    const command=modeCommand(text)||(modeRef.current!=='romantic'&&nextMode(text,modeRef.current)!==modeRef.current?nextMode(text,modeRef.current):null)
    if(command&&!workOnly)changeBehavior(command)
    const lower=text.toLowerCase().replace(/[.!?]+$/,'').trim()
    if(/^(?:tricky[ ,]+)?(?:mute ai|mute voice)$/.test(lower)){mutedRef.current=true;setMuted(true);return null}
    if(!workOnly&&/^(?:tricky[ ,]+)?(?:unmute ai|unmute voice)$/.test(lower)){mutedRef.current=false;setMuted(false);return append(text,'Voice is back on, Rushikesh.')}
    const toneCommand={'be gentle':'gentle','be natural':'natural','take charge':'assertive'}[lower.replace(/^tricky[ ,]+/,'')]
    if(toneCommand){setPrefs(p=>({...p,tone:toneCommand}));return append(text,'Of course, Rushikesh.')}
    if(modeRef.current==='romantic'){
      setPhase('thinking')
      const data=await request('nova',JSON.stringify({request:text}),signal,{behavior:'romantic',voiceMode:true,history:recentHistory(privateHistory.current,12000,recentPairs)})
      if(!live(signal))return
      const intent=validateIntent(data.intent)
      if(intent.action!=='reply')return append(text,'Switch to Companion or Executive mode to work with MARK 07.')
      return append(text,intent.text,intent.speech||intent.text,replyEmotion(text,'romantic',intent.emotion))
    }

    if(exactCancel.test(text)&&(active||pending||selection||kindRef.current||analysisRef.current||dailySelectionRef.current)){clearPending();changeTab('app');setAppResult(null);return append(text,'Canceled. Nothing was changed.')}
    if(exactConfirm.test(text)&&(active||pending)){
      changeTab('app');return append(text,'Review the proposed change and use the visible confirmation button.')
    }
    setDailyMenu(false);const mode=workOnly?'professional':modeRef.current

    if(analysisRef.current){
      const value=text.toLowerCase().replace(/[.!?]+$/,'')
      const scope=analysisScopes.find(s=>s===value)||analysisScopes[['one','two','three','four','five','six'].indexOf(value)]||({economic:'finance',overall:'all'}[value])
      if(scope)return analyse(scope,text,signal,analysisDate)
    }
    setPhase('thinking')
    const appContext={
      request:text.slice(0,8000),...(stagedText.current?{enhancedText:stagedText.current}:{}),today:latest.current.today,screen:latest.current.screen,behavior:mode,
      activeDraft:active?{kind:active.kind,operation:active.operation,fields:Object.fromEntries(Object.entries(active.fields).map(([k,v])=>[k,String(v).slice(0,1000)]))}:null,
      activeDaily:pending?pending.kind==='daily'?{date:pending.date,section:pending.section,field:pending.field,value:pending.value}: {field:'timeLog',text:pending.data.text,slot:pending.data.slot}:dailySelectionRef.current?{date:dailySelectionRef.current.date,section:dailySelectionRef.current.section}:null,
      selection:selection?{kind:selection.kind,operation:selection.operation,query:selection.query}:null,
      awaitingKind:kindRef.current,awaitingAnalysis:analysisRef.current
    }
    const data=await request('nova',JSON.stringify(appContext),signal,{voiceMode:fromVoice,behavior:mode,summary:workOnly?"":summary.current,history:recentHistory(workOnly?history.current.filter(m=>m.channel==='work'||m.channel==='app'):history.current,12000,recentPairs)})
    if(!live(signal))return
    const intent=validateIntent(data?.intent)
    if(intent.action==='time_log'&&stagedText.current&&/\b(?:this|that|enhanced|transcript|sent text)\b/i.test(text)){if(stagedText.current.length>1000)throw Error('Daily log blocks allow 1,000 characters. Shorten the enhanced text.');intent.text=stagedText.current}
    // Mode commands are conversational only, never record actions.
    if(!workOnly&&conversationCue(text,!!(active||pending||selection||kindRef.current||analysisRef.current||dailySelectionRef.current))&&intent.action!=='reply')return append(text,mode==='romantic'?'Well, hello handsome. What’s on your mind?':mode==='professional'?'Alright, let’s get to work.':'Of course. What’s on your mind?',undefined,mode==='romantic'?'romantic':mode==='professional'?'professional':'caring')
    // Work intent never silently changes the selected interaction mode.
    if(intent.action!=='reply')changeTab('app')
    if(intent.action==='reply'){intent.emotion=workOnly?'professional':replyEmotion(text,modeRef.current,intent.emotion);return response(text,intent,intent.text)}
    if(intent.action==='choose_analysis'){if(active||pending)return response(text,{},'Finish or cancel the current draft first.');setAnalysis(true);setAnalysisDate('');return response(text,intent,intent.text)}
    if(intent.action==='analysis')return analyse(intent.scope,text,signal,analysisRef.current?analysisDate:undefined,intent.focus,intent.days||1)
    if(intent.action==='choose_kind'){
      if(active||pending)return response(text,{},'Finish or cancel the current draft first.')
      setKindChoice(intent.operation);return response(text,intent,'What would you like to '+intent.operation+'?')
    }
    if(intent.action==='catalog'){
      if(active||pending)return response(text,{},'Finish or cancel the current draft first.')
      if(intent.kind==='skill'&&intent.operation==='delete')return append(text,'Skills have no delete endpoint. I can move the skill to Future or Conquered instead.')
      const count=await openPicker(intent.kind,intent.operation,intent.query,intent.fields,signal)
      if(live(signal))return response(text,intent,count?'Choose the matching record below.':'I could not find a matching record. Try a different title.')
    }
    if(intent.action==='draft'){
      if(pending||active&&active.kind!==intent.kind||active?.operation==='delete')return response(text,{},'Finish or cancel the current draft first.')
      const next=active?{...active,fields:{...active.fields,...intent.fields}}:makeDraft(intent.kind,intent.fields)
      setDraft(next);setKindChoice(null);setPicker(null)
      const required=missing(next)
      return response(text,intent,required?'I just need '+(textLabels[required]||required)+'.':'Draft ready. You can change anything or confirm when ready.')
    }
    if(intent.action==='daily_select'){
      if(active||pending)return response(text,{},'Finish or cancel the current draft first.')
      const date=intent.date||dailySelectionRef.current?.date||latest.current.today
      await loadDailySelection(intent.section,date,signal)
      if(live(signal))return response(text,intent,'I have the daily record open. Tell me what changed.')
    }
    if(intent.action==='daily'||intent.action==='time_log'){
      if(active)return response(text,{},'Finish or cancel the current draft first.')
      const {today,profile}=latest.current
      if(!today)throw Error('Salesforce date unavailable.')
      setPhase('loading record')
      const recordDate=intent.action==='daily'?(intent.date||pending?.date||dailySelectionRef.current?.date||today):today
      if(!editable(recordDate,today,profile))throw Error('That daily record is outside the editable window.')
      const row=await v2.daily(recordDate,signal)
      if(!live(signal))return
      // A follow-up replaces the pending proposal, never writes a partial update.
      if(pending&&pending.kind==='time_log'&&intent.action!=='time_log')return append(text,'Please confirm or cancel the daily log draft first.')
      if(pending&&pending.kind==='time_log'&&intent.action==='time_log'&&intent.slot===undefined)intent.slot=pending.data.slot
      if(pending&&pending.kind==='daily'&&(intent.action!=='daily'||pending.section!==intent.section||pending.field!==intent.field||pending.date!==recordDate))return append(text,'Please confirm or cancel the existing field update before preparing a different one.')
      const next=prepareDaily(intent,row,{today,recordDate,profile,timeZone:profile?.timeZone||row.timeZone})
      setProposal(next);setKindChoice(null);setDailySelection(null)
      return response(text,intent,'I prepared the update. Review it before saving.')
    }
    throw Error('Unsupported action.')
  }
  async function savePending(){
    const p=proposalRef.current,d=draftRef.current
    if(modeRef.current==='romantic'||!p&&!d||saveLock.current)return
    saveLock.current=true;setSaving(true);setError('')
    let attempted=false
    try{
      const current=latest.current
      if(p){const payload=dailyPayload(p,{...current,requestId:crypto.randomUUID()});attempted=true;const result=await v2.saveSection(payload);verifyDaily(p,payload,result)}
      else {
        if(d.operation!=='delete')valuesFor(d,current.today)
        attempted=true;await commitCatalog(api,notes,d,current.today)
      }
      if(alive.current){clearPending();if(p?.kind==='time_log')stagedText.current='';setAppResult(null);setNotice('Salesforce confirmed the change.');const target=p?(p.kind==='daily'?p.label:p.data.label):catalogLabels[d.kind]+': '+d.fields.title;const r=append('Confirmed '+target,'Done! Salesforce confirmed the change.','All done, Rushikesh!','excited');try{onChange?.();window.dispatchEvent(new Event('mark07:aira-saved'))}catch{}return r}
    }catch(e){if(alive.current){if(attempted)clearPending();setError(attempted?'Change not confirmed. '+e.message+' Check the record before retrying.':e.message)}}
    finally{saveLock.current=false;if(alive.current)setSaving(false)}
  }
  function startVoice({greet=true}={}){
    if(busy||status!=='online')return

    changeTab('chat');setAppResult(null);setVoiceOpen(true);voiceLoop.current=true
    run(async signal=>{
      if(greet&&!mutedRef.current&&!workOnly){
        const greeting=modeRef.current==='romantic'?'Hey, little Thor. Good to hear from you, Rushi.':modeRef.current==='professional'?'Ready when you are, Rushikesh.':'Hey, Rushikesh! Good to hear from you. What is on your mind?'
        await speak({speech:greeting},signal)
      }
      for(let n=0;n<30&&voiceLoop.current&&live(signal);n++){
        setElapsed(0);setPhase('microphone')
        const blob=await captureVoice({signal,auto:true,onState:(p,s)=>{if(live(signal)){setPhase(p);setElapsed(s)}},onStop:fn=>stopRecording.current=fn})
        setPhase('transcribing');const res=await aiRequest('/transcribe',blob,signal,language)
        if(!live(signal))return
        const r=await ask(res.text||'',signal,true)
        if(r&&live(signal))await speak(r,signal)
        if(draftRef.current||proposalRef.current||dailySelectionRef.current||pickerRef.current||kindRef.current||analysisRef.current)break
        if(tabRef.current==='app')break
      }
    })
  }
  function dictate(){
    if(busy)return
    run(async signal=>{setPhase('microphone');const blob=await captureVoice({signal,auto:true,onStop:fn=>stopRecording.current=fn,onState:(p,s)=>{if(live(signal)){setPhase(p);setElapsed(s)}}})
      setPhase('transcribing');const res=await aiRequest('/transcribe',blob,signal,language)
      if(live(signal)){const next=(inputRef.current?inputRef.current+'\n':'')+res.text;if(next.length>16000)throw Error('Transcript is too long.');changeInput(next)}
    })
  }
  function enhance(){
    if(busy||!input.trim())return
    const source=input
    run(async signal=>{setPhase('enhancing');const result=await request('enhance',source,signal);if(live(signal)&&inputRef.current===source){if(!result.text?.trim()||result.text.length>16000)throw Error('Invalid enhanced transcript.');setEnhanced(result.text)}})
  }
  function startKind(kind,operation='create'){
    if(busy||draftRef.current||proposalRef.current)return
    if(operation==='create'){setDraft(makeDraft(kind));setKindChoice(null);setPicker(null);setAppResult(null)}
    else run(signal=>openPicker(kind,operation,'',{},signal))
  }
  const voiceView=voiceStatus(phase,{elapsed,paused,saving})
  const hasReview=!!(kindChoice||analysisChoice||picker||draft||dailySelection||proposal||dailyMenu)
  const reviewVisible=behavior!=='romantic'&&(hasReview||!!appResult)
  const toggleWorkOnly=()=>{stop();clearPending();changeTab('chat');const next=!workOnly;setWorkOnly(next);mutedRef.current=next;setMuted(next);modeRef.current=next?'professional':'companion';setBehavior(modeRef.current);privateHistory.current=[];stagedText.current='';try{localStorage.setItem('mark07:tricky-work-only',next?'1':'0')}catch{}}
  const updatePref=(key,value)=>setPrefs(p=>({...p,[key]:value}))
  const config=modeVoice(prefs,behavior)
  const updateTts=changes=>setPrefs(p=>({...p,tts:{...p.tts,[behavior]:{...modeVoice(p,behavior),...changes}}}))
  const googleOptions=googleVoices.filter(v=>familyForVoice(v.name)===config.family&&v.name.split('-')[0]===language)
  const localOptions=deviceVoices.filter(v=>v.lang.toLowerCase().split('-')[0]===language)
  const switchMode=value=>{modeChosen.current=true;stop();changeBehavior(value);changeTab('chat')}
  return <section className="jarvis-workspace nova-workspace aira-workspace tricky-page tricky-revamp" hidden={!visible} aria-label={assistantName+" assistant"} data-phase={phase}>
    <header className="jarvis-header"><div className="jarvis-brand"><div className="jarvis-logo"><Icon name="sparkle" size={24}/></div><div><h2>TRICKY <span>/ 07</span></h2><small>{status==='online'?'Connected':status==='connecting'?'Connecting':'Offline'}</small></div></div><div className="jarvis-head-actions"><button aria-label="Settings" aria-expanded={settings} className="tricky-settings-toggle" disabled={saving||busy&&!settings} onClick={()=>setSettings(v=>!v)}><Icon name={settings?'close':'settings'} size={20}/></button>{onClose&&<button aria-label="Close Tricky" onClick={()=>{stop();onClose()}}><Icon name="back" size={20}/></button>}<button className="tricky-work-control" aria-pressed={workOnly} disabled={saving} onClick={toggleWorkOnly}>{workOnly?'Work only · on':'Work only'}</button><button className="tricky-mute-control" aria-pressed={muted} disabled={workOnly} onClick={toggleMute}>{muted?'Unmute AI':'Mute AI'}</button></div></header>
    <TrickyTabs tab={tab==='text'?'text':'chat'} onChange={v=>{stop();setSettings(false);changeTab(v)}} busy={saving}/>
    {settings?<div className="tricky-settings-stage">
    <div className="tricky-settings-inner">
      <div className="tricky-settings-heading"><h2>Settings</h2><button onClick={()=>setSettings(false)} className="jarvis-primary">Done</button></div>
      <h3><Icon name="sparkle" size={18}/> Character</h3>
      <div className="tricky-control-grid">
      <label>Interaction mode<select disabled={saving||workOnly} value={behavior} onChange={e=>switchMode(e.target.value)}><option value="romantic">Private</option><option value="companion">Companion</option><option value="professional">Executive</option></select></label>
      <label>Character tone<select disabled={busy} value={tone} onChange={e=>updatePref('tone',e.target.value)}><option value="gentle">Gentle</option><option value="natural">Natural</option><option value="assertive">Assertive</option></select></label>
      </div>
      <h3><Icon name="brain" size={18}/> Intelligence</h3>
      <div className="tricky-control-grid"><label>Groq model<select disabled={busy} value={modelKey} onChange={e=>updatePref('model',e.target.value)}>{Object.entries(modelChoices).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
      <h3><Icon name="mic" size={18}/> Voice & TTS</h3>
      <div className="tricky-control-grid">
      <label>TTS engine<select disabled={busy} value={config.engine} onChange={e=>updateTts({engine:e.target.value})}>{Object.entries(engines).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      {config.engine==='google'&&<label>Google voice family<select value={config.family} disabled={busy} onChange={e=>{const family=e.target.value;updateTts({family,googleVoice:language==='en'?defaultVoice[family]:''})}}>{Object.entries(families).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}
      <label>Voice pack{config.engine==='google'?<select value={config.googleVoice} disabled={busy} onChange={e=>updateTts({googleVoice:e.target.value})}><option value="">Choose voice</option>{config.googleVoice&&!googleOptions.some(v=>v.name===config.googleVoice)&&<option value={config.googleVoice}>{config.googleVoice} (not verified)</option>}{googleOptions.map(v=><option key={v.name} value={v.name}>{v.name} · {v.gender}</option>)}</select>:config.engine==='groq'?<select disabled={busy} value={config.groqVoice} onChange={e=>updateTts({groqVoice:e.target.value})}>{voicePacks.map(id=><option key={id} value={id}>{id}</option>)}</select>:<select value={config.browserVoice} disabled={busy} onChange={e=>updateTts({browserVoice:e.target.value})}><option value="">Default local voice</option>{localOptions.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select>}</label>
      <label>Input language<select disabled={busy} value={language} onChange={e=>updatePref('language',e.target.value)}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Speaking speed · {rate.toFixed(2)}×<input type="range" min=".7" max="1.3" step=".05" value={rate} disabled={busy} onChange={e=>updatePref('rate',Number(e.target.value))}/></label>
      <button disabled={busy||muted||workOnly||(config.engine!=='browser'&&status!=='online')} onClick={previewVoice}><Icon name="play" size={18}/> Preview voice</button>{busy&&<button onClick={stop}>Stop preview</button>}
      </div>
      {config.engine==='google'&&<div className="tricky-quota"><small>{voiceLoading?'Loading Google voices and usage…':ttsInfo||'Voice list from Google Cloud'}</small>{usage?<><strong>Google TTS safety limits · last checked</strong><small>Today: {usage.daily?.toLocaleString()} / {usage.dailyLimit?.toLocaleString()} reserved bytes</small>{Object.entries(usage.limits||{}).map(([k,v])=><label key={k}>{({legacy:'Standard / WaveNet',neural:'Neural2 / Polyglot',chirp:'Chirp 3 HD',studio:'Studio'})[k]} · {(usage.totals?.[k]||0).toLocaleString()} / {v.toLocaleString()}<progress value={usage.totals?.[k]||0} max={v}/></label>)}</>:<small>Usage not yet available. Speech is blocked if the server cannot reserve quota.</small>}</div>}
      <h3><Icon name="archive" size={18}/> Memory</h3>
      <button disabled={busy} onClick={()=>setMemorySettings(v=>!v)}>{memorySettings?'Hide memory settings':'Memory settings'}</button>
      {memorySettings&&<div className="tricky-memory-controls"><small>Recent work and companion conversations are saved on this device. Private conversations stay in this session and are cleared on mode exit. Groq processes spoken requests.</small><button disabled={busy} onClick={disconnect}>Disconnect & clear saved conversation</button></div>}
    </div></div>:<>
    {status!=='online'?<div className="tricky-voice-stage"><VoiceGlobe phase={phase} elapsed={elapsed} paused={paused}/><button className="jarvis-primary" disabled={busy} onClick={()=>connect()}>Connect Superintelligence</button>{busy&&<button onClick={stop}>Cancel</button>}</div>:
      tab==='text'?<div className="tricky-text-stage">
        <label>Raw transcription<textarea aria-label="Raw transcription" rows={5} maxLength={16000} value={input} onChange={e=>changeInput(e.target.value)} placeholder="Speak or type your thoughts…" disabled={busy}/></label>
        <div className="jarvis-row"><button disabled={busy} onClick={dictate}><Icon name="mic" size={17}/> Dictate</button><button disabled={busy} onClick={()=>{changeInput('');setEnhanced('')}}><Icon name="trash" size={17}/> Clear</button>{phase==='listening'&&<button onClick={()=>stopRecording.current?.()}>Done speaking</button>}<button disabled={busy||!input.trim()} onClick={enhance}>Enhance</button></div>
        <label>Enhanced text<textarea aria-label="Enhanced text" rows={5} maxLength={16000} value={enhanced} onChange={e=>setEnhanced(e.target.value)} disabled={busy} placeholder="Enhanced text will appear here…"/></label>
        <div className="jarvis-row"><button disabled={!enhanced.trim()} onClick={()=>navigator.clipboard?.writeText(enhanced).catch(()=>setNotice('Copy unavailable.'))}>Copy</button><button className="jarvis-primary" disabled={busy||behavior==='romantic'||!enhanced.trim()} onClick={()=>{if(enhanced.trim().length>8000){setNotice('Keep the text to 8,000 characters before sending.');return}stagedText.current=enhanced.trim();changeTab('chat');setNotice('Text is ready for Tricky. Tell her what to update.')}}>Send to Tricky</button></div>
        {busy&&<div role="status">{voiceView.label} <button onClick={stop}>Stop</button></div>}
      </div>:<>
      <div className="tricky-central" ref={thread}>
      {reviewVisible?<div className="tricky-app">
        {kindChoice&&<div className="jarvis-confirm"><h3>{kindChoice==='create'?'Create record':'Choose record type'}</h3><div className="nova-tools">{draftKinds.filter(k=>kindChoice!=='delete'||k!=='skill').map(k=><button disabled={busy} key={k} onClick={()=>startKind(k,kindChoice)}>{catalogLabels[k]}</button>)}</div><button onClick={clearPending} disabled={busy}>Cancel</button></div>}
        {analysisChoice&&<div className="jarvis-confirm"><h3>Analyze daily inputs</h3><label>Date<input type="date" value={analysisDate||today||''} max={today||undefined} onChange={e=>setAnalysisDate(e.target.value)} disabled={busy}/></label><div className="nova-tools">{analysisScopes.map(k=><button disabled={busy} key={k} onClick={()=>run(signal=>analyse(k,'',signal,analysisDate))}>{categories[k]}</button>)}</div><button onClick={clearPending} disabled={busy}>Cancel</button></div>}
        {dailyMenu&&!dailySelection&&<div className="jarvis-confirm"><h3>Choose daily section</h3><div className="nova-tools">{sections.map(s=><button disabled={busy} key={s.id} onClick={()=>run(async signal=>{await loadDailySelection(s.id,today,signal);if(live(signal))setDailyMenu(false)})}>{s.label}</button>)}</div><button onClick={clearPending} disabled={busy}>Cancel</button></div>}
        {picker&&<div className="jarvis-confirm"><h3>{picker.operation==='find'?'Find':picker.operation==='delete'?'Select to delete':'Select to edit'} {catalogLabels[picker.kind]}</h3><form onSubmit={e=>{e.preventDefault();const q=new FormData(e.currentTarget).get('query');run(signal=>openPicker(picker.kind,picker.operation,q,picker.fields,signal))}}><label>Search<input name="query" defaultValue={picker.query} disabled={busy}/></label><button disabled={busy}>Search</button></form>{picker.rows.length?picker.rows.map((r,i)=><button key={r.key||r.External_Key__c||i} disabled={busy} onClick={()=>run(signal=>chooseRow(r,signal))}>{r.displayTitle}</button>):<small>No matches.</small>}<button disabled={busy} onClick={clearPending}>Cancel</button></div>}
        {draft&&<DraftReview key={draft.kind+'-'+draft.operation+'-'+(draft.row?.key||draft.row?.External_Key__c||'new')} draft={draft} today={today} busy={busy} saving={saving} change={(k,v)=>setDraft({...draftRef.current,fields:{...draftRef.current.fields,[k]:v}})} cancel={clearPending} save={savePending}/>}
        {dailySelection&&<DailyEdit key={dailySelection.section+dailySelection.date} selection={dailySelection} today={today} profile={profile} busy={busy} changeDate={date=>run(signal=>loadDailySelection(dailySelection.section,date,signal))} cancel={clearPending} review={(field,value)=>{try{setProposal(prepareDaily({action:'daily',date:dailySelection.date,section:dailySelection.section,field,value},dailySelection.row,{today,profile,recordDate:dailySelection.date,timeZone:profile?.timeZone||dailySelection.row.timeZone}));setDailySelection(null);setError('')}catch(e){setError(e.message)}}}/>}
        {proposal&&<div className="jarvis-confirm"><h3>Confirm daily update</h3><small>{proposal.kind==='time_log'?proposal.data.date+' · '+proposal.data.label:proposal.date+' · '+proposal.label}</small><label>Existing<div className="jarvis-existing">{String(proposal.kind==='time_log'?proposal.data.previous||'(Empty)':proposal.previous??'(Empty)')}</div></label><label>Proposed{proposal.kind==='time_log'?<textarea maxLength={1000} disabled={busy} value={proposal.data.text} onChange={e=>setProposal({...proposal,data:{...proposal.data,text:e.target.value}})}/>:<div className="jarvis-existing">{String(proposal.value)}</div>}</label><div className="jarvis-row"><button onClick={clearPending} disabled={busy}>Cancel</button><button className="jarvis-primary" disabled={busy} onClick={savePending}>Confirm & save</button></div></div>}
        {appResult&&!hasReview&&<div className="jarvis-confirm tricky-result"><h3>{appResult.title}</h3><RichText text={appResult.text}/><button onClick={()=>setAppResult(null)}>Done</button></div>}

      </div>:<div className="tricky-voice-stage"><small className="tricky-mode-label">{workOnly?'Work only':({romantic:'Private',companion:'Companion',professional:'Executive'})[behavior]} · {tone}</small><VoiceGlobe phase={phase} elapsed={elapsed} paused={paused}/>{behavior==='romantic'&&<small>Private · recreation only</small>}</div>}
      </div>
      <div className="tricky-voice-buttons">
        {!busy&&<button className="jarvis-primary" onClick={()=>startVoice({greet:!voiceOpen&&!reviewVisible})}><Icon name="mic" size={18}/>{reviewVisible?'Speak correction':'Start voice'}</button>}
        {phase==='listening'&&<button onClick={()=>stopRecording.current?.()}>Done speaking</button>}
        {phase==='speaking'&&<button onClick={()=>speechOperation.current?.abort()}>Interrupt & listen</button>}
        {busy&&!saving&&<button onClick={stop}>Stop</button>}
        {voiceOpen&&<button disabled={saving} onClick={()=>{stop();setVoiceOpen(false);if(behavior==='romantic'){privateHistory.current=[];changeInput('');setEnhanced('')}}}>End</button>}
      </div>
      </>}
    </>}
    {notice&&<p className="jarvis-notice" role="status">{notice}</p>}{error&&<p className="jarvis-error" role="alert">{error}</p>}
    <footer className="jarvis-footer"><small>{modelKey==='default'?model||'Groq':modelChoices[modelKey]}</small><small>{engines[config.engine]} · {voiceState}</small></footer>
  </section>
}
export function TrickyTabs({tab,onChange,busy}){return <nav className="tricky-tabs" aria-label="Tricky workspace">{[['chat','Voice intelligence'],['text','Text enhancement']].map(([id,label])=><button key={id} aria-pressed={tab===id} disabled={busy} onClick={()=>onChange(id)}>{label}</button>)}</nav>}
export function VoiceGlobe({phase,elapsed,paused}){const view=voiceStatus(phase,{elapsed,paused});return <div className="tricky-globe-view" data-phase={phase}><div className={'tricky-globe '+view.motion} aria-hidden="true"><i/><i/><i/></div><h2>Tricky</h2><strong role="status">{['thinking','transcribing','synthesizing','buffering','working'].includes(phase)?'Tricky is thinking…':view.label}</strong></div>}
function DailyEdit({selection,today,profile,busy,changeDate,cancel,review}){
  const fields=fieldsFor(sections.find(s=>s.id===selection.section)).filter(f=>dailyFieldOptions[selection.section].includes(f.key)&&['rating','select','time','money','textarea','multi'].includes(f.type))
  const [key,setKey]=useState(''),[value,setValue]=useState('')
  const f=fields.find(x=>x.key===key),previous=selection.row.inputs?.[selection.section]?.[key]
  const choose=k=>{const field=fields.find(x=>x.key===k);setKey(k);setValue(selection.row.inputs?.[selection.section]?.[k]??(field?.type==='multi'?[]:''))}
  return <div className="jarvis-confirm"><h3>{sections.find(s=>s.id===selection.section)?.label}</h3><label>Date<input type="date" value={selection.date} min={today?earliestEdit(today,profile):undefined} max={today||undefined} disabled={busy} onChange={e=>changeDate(e.target.value)}/></label><label>Field<select value={key} disabled={busy} onChange={e=>choose(e.target.value)}><option value="">Choose field</option>{fields.map(f=><option key={f.key} value={f.key}>{f.label}</option>)}</select></label>{f&&<><small>Existing: {String(previous??'Not recorded')}</small><label>New value{f.type==='rating'||f.type==='select'?<select value={String(value)} disabled={busy} onChange={e=>setValue(f.type==='rating'?f.choices.find(([v])=>String(v)===e.target.value)?.[0]??'':e.target.value)}><option value="">Choose value</option>{(f.choices||f.options.map(o=>[o,o])).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>:f.type==='multi'?<div className="tricky-multi">{f.options.map(o=><label key={o}><input type="checkbox" checked={Array.isArray(value)&&value.includes(o)} disabled={busy} onChange={e=>setValue(e.target.checked?[...value,o]:value.filter(v=>v!==o))}/>{o}</label>)}</div>:f.type==='textarea'?<textarea rows={4} value={value} disabled={busy} onChange={e=>setValue(e.target.value)}/>:<input type={f.type==='money'?'number':'time'} step={f.type==='money'?'.01':undefined} value={value} disabled={busy} onChange={e=>setValue(f.type==='money'&&e.target.value!==''?Number(e.target.value):e.target.value)}/>}</label></>}<div className="jarvis-row"><button disabled={busy} onClick={cancel}>Cancel</button><button className="jarvis-primary" disabled={busy||!f||value===''} onClick={()=>review(key,value)}>Review change</button></div></div>
}
export function AiraDock(props){const location=useLocation(),navigate=useNavigate();const page=<Superintelligence {...props} visible={location.pathname==='/superintelligence'} screen={location.pathname} onClose={()=>navigate('/')}/>;return typeof document==='undefined'?page:createPortal(page,document.body)}
