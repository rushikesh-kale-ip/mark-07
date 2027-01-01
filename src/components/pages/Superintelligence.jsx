import React,{useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router'
import {aiRequest,languages,matchingVoice} from '../../services/superintelligence.js'
import {api,v2} from '../../services/mark07Api.js'
import {notes} from '../../services/notepad.js'
import {captureVoice,speechText} from '../../services/jarvisVoice.js'
import {resumeJarvis,rememberJarvis} from '../../services/jarvisActions.js'
import {analysisScopes,modelChoices,draftKinds,draftFields,dailyFieldOptions,validateIntent} from '../../services/novaProtocol.js'
import {analysisData,prepareDaily,dailyPayload,verifyDaily,readPrefs,writePrefs} from '../../services/novaActions.js'
import {assistantName,modeCommand,nextMode,replyMode,recentHistory} from '../../services/airaPersonality.js'
import {catalogLabels,makeDraft,missing,reviewEntries,optionsFor,findRows,selectRow,commitCatalog,valuesFor} from '../../services/airaCatalog.js'
import {geminiVoices,playGemini} from '../../services/airaSpeech.js'
import {voiceStatus,speakWithFallback} from '../../services/airaVoiceFlow.js'
import {sections,fieldsFor} from '../day/fields.js'
import {dateKey,localDay,shift} from '../dashboard/dates.js'
import {editable,earliestEdit} from '../day/window.js'
import Icon from '../common/Icon.jsx'
import './superintelligence.css'

const categories={health:'Health',career:'Career',mental:'Mental',wellness:'Wellness',finance:'Economic',all:'Overall'}
const defaultVoice='sola'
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
    {draft.fields.title&&<strong className="aira-review-title">{draft.fields.title}</strong>}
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
function loadVoice(){try{const v=localStorage.getItem('mark07:aira-voice');return Object.hasOwn(geminiVoices,v)?v:defaultVoice}catch{return defaultVoice}}
function localSpeak(text,{signal,language,rate,pitch,onPlaying}){
  return new Promise((resolve,reject)=>{
    const synth=window.speechSynthesis,voices=synth?.getVoices()||[],voice=language==='en'?voices.find(v=>v.localService&&v.lang.toLowerCase()==='en-in')||matchingVoice(voices,language):matchingVoice(voices,language)
    if(!synth||!window.SpeechSynthesisUtterance||(!voice&&voices.length))return reject(Error('No matching device voice.'))
    if(signal.aborted)return reject(new DOMException('Cancelled','AbortError'))
    const utterance=new SpeechSynthesisUtterance(speechText(text));if(voice)utterance.voice=voice;utterance.lang=voice?.lang||({en:'en-IN',hi:'hi-IN',mr:'mr-IN'}[language]);utterance.rate=rate;utterance.pitch=pitch
    let done=false,timer
    const end=e=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);e?reject(e):resolve()}
    const abort=()=>{synth.cancel();end(new DOMException('Cancelled','AbortError'))}
    signal.addEventListener('abort',abort,{once:true});utterance.onend=()=>end();utterance.onerror=()=>end(Error('Device speech interrupted.'));timer=setTimeout(()=>{synth.cancel();end(Error('Speech timed out.'))},90000)
    utterance.onstart=()=>onPlaying?.();synth.cancel();synth.speak(utterance)
  })
}
// Mounted once inside the authenticated app, not inside individual routes.
export default function Superintelligence({today,profile,onChange,visible=true,onClose,screen='/'}){
  const [prefs,setPrefs]=useState(readPrefs),{language,model:modelKey,rate,pitch}=prefs
  const [voice,setVoice]=useState(loadVoice),[settings,setSettings]=useState(false)
  const [status,setStatus]=useState('offline'),[model,setModel]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [messages,setMessages]=useState([]),[input,setInput]=useState(''),[phase,setPhase]=useState('idle'),[elapsed,setElapsed]=useState(0),[saving,setSaving]=useState(false)
  const [behavior,setBehavior]=useState('companion'),[autoSpeak,setAutoSpeak]=useState(false)
  const [dailySelection,setDailySelectionState]=useState(null),dailySelectionRef=useRef(null)
  const setDailySelection=d=>{dailySelectionRef.current=d;setDailySelectionState(d)}
  const [draft,setDraftState]=useState(null),[proposal,setProposalState]=useState(null),[picker,setPickerState]=useState(null),[kindChoice,setKindChoiceState]=useState(null),[analysisChoice,setAnalysisChoice]=useState(false)
  const [image,setImage]=useState(null),imageInput=useRef(null)
  const [original,setOriginal]=useState(''),[paused,setPaused]=useState(false),[analysisDate,setAnalysisDate]=useState(''),[canSkip,setCanSkip]=useState(false),[showActions,setShowActions]=useState(false)
  const history=useRef([]),modeRef=useRef('companion'),summary=useRef(''),lastSummarized=useRef(0),turns=useRef(0)
  const memoryOperation=useRef(null),skipSpeech=useRef(null)
  const alive=useRef(true),operation=useRef(null),stopRecording=useRef(null),audio=useRef(null),thread=useRef(null),sequence=useRef(0),voiceLoop=useRef(false),saveLock=useRef(false),latest=useRef({today,profile,screen}),draftRef=useRef(null),proposalRef=useRef(null),pickerRef=useRef(null),kindRef=useRef(null),inputRef=useRef(''),analysisRef=useRef(false)
  latest.current={today,profile,screen}
  const busy=phase!=='idle'||saving
  const setDraft=d=>{draftRef.current=d;setDraftState(d)}
  const setProposal=p=>{proposalRef.current=p;setProposalState(p)}
  const setPicker=p=>{pickerRef.current=p;setPickerState(p)}
  const setKindChoice=k=>{kindRef.current=k;setKindChoiceState(k)}
  const setAnalysis=b=>{analysisRef.current=b;setAnalysisChoice(b)}
  const changeInput=value=>{inputRef.current=value;setInput(value)}
  const changeBehavior=v=>{modeRef.current=v;setBehavior(v)}
  const clearPending=()=>{setShowActions(false);setDraft(null);setProposal(null);setPicker(null);setKindChoice(null);setAnalysis(false);setDailySelection(null)}
  const live=signal=>alive.current&&!signal.aborted
  function append(prompt,answer,speech=answer,emotion='neutral'){
    const record={id:++sequence.current,prompt,answer,speech,emotion}
    const arr=[...history.current,record].slice(-36)
    history.current=arr;setMessages(arr)
    return record
  }
  function stop(){
    voiceLoop.current=false;operation.current?.abort();memoryOperation.current?.abort();audio.current?.pause();window.speechSynthesis?.cancel();if(alive.current){setPaused(false);setCanSkip(false)}
  }
  useEffect(()=>{
    alive.current=true
    const hidden=()=>{if(document.visibilityState==='hidden')stop()}
    document.addEventListener('visibilitychange',hidden)
    return()=>{alive.current=false;stop();document.removeEventListener('visibilitychange',hidden)}
  },[])
  useEffect(()=>{writePrefs(prefs)},[prefs])
  useEffect(()=>{try{localStorage.setItem('mark07:aira-voice',voice)}catch{}},[voice])
  // One scroll region: keep new replies and review cards reachable without moving the controls.
  useEffect(()=>{if(visible&&!settings&&thread.current)thread.current.scrollTop=thread.current.scrollHeight},[messages,visible,draft,proposal,picker,kindChoice,analysisChoice,dailySelection,settings,notice,error,showActions])
  useEffect(()=>{if(settings&&visible&&thread.current)thread.current.scrollTop=0},[settings,visible])
  useEffect(()=>{if(!visible)stop()},[visible])
  useEffect(()=>{if(visible&&resumeJarvis()&&status==='offline'&&!operation.current)connect(false)},[visible])
  async function run(fn){
    if(operation.current||saveLock.current)return
    const controller=new AbortController();operation.current=controller;setPhase('working');setError('');setNotice('')
    try{await fn(controller.signal)}
    catch(e){if(live(controller.signal)){if(e.code==='NO_SPEECH')setNotice('No speech detected. Tap the microphone to try again.');else setError(e.status===429?'AI or speech quota reached. Wait and try again.':e.message||'Request failed.')}}
    finally{if(operation.current===controller){operation.current=null;voiceLoop.current=false;if(alive.current){setPhase('idle');setPaused(false);setCanSkip(false)}}}
  }
  function request(mode,text,signal,extras={}){
    return aiRequest('/chat',{mode,text,language,modelKey,...extras},signal)
  }
  function connect(greet=true){
    if(operation.current)return
    setStatus('connecting')
    run(async signal=>{
      setPhase('connecting')
      try{const result=await aiRequest('/connect',{},signal)
        if(!result.connected||!live(signal))throw Error('Connection not confirmed.')
        setStatus('online');setModel(result.model);rememberJarvis(true)
        if(greet)setNotice('Ready when you are.')
      }catch(e){if(alive.current)setStatus('offline');throw e}
    })
  }
  function disconnect(){stop();rememberJarvis(false);setStatus('offline');setModel('');clearPending();history.current=[];summary.current='';turns.current=0;lastSummarized.current=0;setMessages([]);changeInput('');setImage(null);setOriginal('');changeBehavior('companion')}
  async function speak(record,signal){
    const content=speechText(record.speech||record.answer)
    if(!content||!live(signal))return
    setPaused(false)
    const setSkip=fn=>{skipSpeech.current=fn;if(live(signal))setCanSkip(!!fn)}
    const device=()=>{if(!live(signal))return;setPhase('buffering');return localSpeak(content,{signal,language,rate,pitch,onPlaying:()=>{if(live(signal))setPhase('speaking')}})}
    const gemini=voice==='device'||language!=='en'?null:(child,started)=>{
      setPhase('synthesizing')
      return playGemini(content,{signal:child,emotion:record.emotion,rate,onAudio:p=>audio.current=p,onReady:()=>{if(live(signal))setPhase('buffering')},onPlaying:()=>{started();if(live(signal))setPhase('speaking')}})
    }
    try{await speakWithFallback({signal,gemini,device,onSkip:setSkip,onFallback:reason=>{if(live(signal))setNotice(reason==='requested'?'Using device voice for this reply.':reason==='timeout'?'Gemini took too long. Using device voice.':'Gemini voice unavailable. Using device voice.')}})}
    catch(e){if(live(signal)){setNotice('Reply is ready. Voice unavailable: '+e.message);voiceLoop.current=false}}
  }
  async function maybeSummarize(){
    if(memoryOperation.current||turns.current-lastSummarized.current<12)return
    const snapshot=recentHistory(history.current.slice(-24,-6))
    if(!snapshot.length)return
    const controller=new AbortController(),turn=turns.current
    memoryOperation.current=controller
    try{
      const data=await request('memory',JSON.stringify({previous:summary.current,conversation:snapshot}),controller.signal)
      if(live(controller.signal)&&typeof data.text==='string'){summary.current=data.text.slice(0,1800);lastSummarized.current=turn}
    }catch{/* Recent history remains usable even if summary is unavailable. */}
    finally{if(memoryOperation.current===controller)memoryOperation.current=null}
  }
  function response(input,intent,fallback,spoken=fallback){
    return intent.action==='reply'?append(input,intent.message||fallback,intent.speech||spoken,intent.emotion||'neutral'):append(input,fallback,spoken,'professional')
  }
  async function analyse(scope,input,signal,selectedDate,focus,days=1){
    changeBehavior('professional')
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
    setAnalysis(false)
    return append(input,insight.text,insight.speech||speechText(insight.text).slice(0,900),'professional')
  }
  async function openPicker(kind,operation,query,fields,signal){
    changeBehavior('professional')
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
    if(d.operation==='find')return append('',(row.displayTitle||d.fields.title)+'\n'+Object.entries(d.fields).filter(([k,v])=>k!=='title'&&v).map(([k,v])=>(textLabels[k]||k)+': '+v).join('\n'),'Here is the record you selected.','professional')
    setPicker(null);setDraft(d)
    return append('',d.operation==='delete'?'Review the selected record before deleting it.':'I found the record. Tell me what to change, or edit the fields below.','Review the selected record.','professional')
  }
  async function loadDailySelection(section,date,signal){
    changeBehavior('professional')
    const current=latest.current
    if(!current.today||!editable(date,current.today,current.profile))throw Error('Choose a date within the editable daily-record window.')
    setPhase('loading record')
    const row=await v2.daily(date,signal)
    if(!live(signal))return
    if(row?.date!==date)throw Error('Unexpected Salesforce record date.')
    setDailySelection({section,date,row})
  }
  async function ask(raw,signal,attachment){
    const text=raw.trim(),active=draftRef.current,pending=proposalRef.current,selection=pickerRef.current
    if(!text)return
    if(text.length>8000)throw Error('Please use a shorter message (up to 8,000 characters).')
    if(exactCancel.test(text)&&(active||pending||selection||kindRef.current||analysisRef.current||dailySelectionRef.current)){clearPending();return append(text,'Canceled. Nothing was changed.')}
    if(exactConfirm.test(text)&&(active||pending)){
      if(active?.operation==='delete')return append(text,'For deletion, use the visible Confirm delete button.')
      // Exact owner command, not a confirmation generated by the AI.
      return savePending()
    }
    setShowActions(false);const mode=nextMode(text,modeRef.current);changeBehavior(mode)
    if(attachment){setPhase('thinking');const res=await request('chat',text,signal,{history:recentHistory(history.current),image:attachment.data,behavior:mode});if(live(signal)&&res.text?.trim())return append(text,res.text,speechText(res.text).slice(0,800),'neutral');return}
    if(analysisRef.current){
      const value=text.toLowerCase().replace(/[.!?]+$/,'')
      const scope=analysisScopes.find(s=>s===value)||analysisScopes[['one','two','three','four','five','six'].indexOf(value)]||({economic:'finance',overall:'all'}[value])
      if(scope)return analyse(scope,text,signal,analysisDate)
    }
    setPhase('thinking')
    const appContext={
      request:text.slice(0,8000),today:latest.current.today,screen:latest.current.screen,behavior:mode,summary:summary.current,
      activeDraft:active?{kind:active.kind,operation:active.operation,fields:Object.fromEntries(Object.entries(active.fields).map(([k,v])=>[k,String(v).slice(0,1000)]))}:null,
      activeDaily:pending?pending.kind==='daily'?{date:pending.date,section:pending.section,field:pending.field,value:pending.value}: {field:'timeLog',text:pending.data.text}:dailySelectionRef.current?{date:dailySelectionRef.current.date,section:dailySelectionRef.current.section}:null,
      selection:selection?{kind:selection.kind,operation:selection.operation,query:selection.query}:null,
      awaitingKind:kindRef.current,awaitingAnalysis:analysisRef.current
    }
    const data=await request('nova',JSON.stringify(appContext),signal,{voiceMode:false,behavior:mode,history:recentHistory(history.current)})
    if(!live(signal))return
    const intent=validateIntent(data?.intent)
    // Mode commands are conversational only, never record actions.
    if(modeCommand(text)&&intent.action!=='reply')return append(text,mode==='romantic'?'Well, hello handsome. What’s on your mind?':mode==='professional'?'Alright, let’s get to work.':'Of course. What’s on your mind?',undefined,mode==='romantic'?'romantic':mode==='professional'?'professional':'caring')
    changeBehavior(replyMode(text,mode,intent))
    if(intent.emotion==='romantic'&&modeRef.current!=='romantic')intent.emotion=modeRef.current==='professional'?'professional':'playful'
    turns.current++
    if(intent.action==='reply'){const r=response(text,intent,intent.text);void maybeSummarize();return r}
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
      if(pending&&pending.kind==='daily'&&(intent.action!=='daily'||pending.section!==intent.section||pending.field!==intent.field||pending.date!==recordDate))return append(text,'Please confirm or cancel the existing field update before preparing a different one.')
      const next=prepareDaily(intent,row,{today,recordDate,profile,timeZone:profile?.timeZone||row.timeZone})
      setProposal(next);setKindChoice(null);setDailySelection(null)
      return response(text,intent,'I prepared the update. Review it before saving.')
    }
    throw Error('Unsupported action.')
  }
  async function savePending(){
    const p=proposalRef.current,d=draftRef.current
    if(!p&&!d||saveLock.current)return
    saveLock.current=true;setSaving(true);setError('')
    let attempted=false
    try{
      const current=latest.current
      if(p){const payload=dailyPayload(p,{...current,requestId:crypto.randomUUID()});attempted=true;const result=await v2.saveSection(payload);verifyDaily(p,payload,result)}
      else {
        if(d.operation!=='delete')valuesFor(d,current.today)
        attempted=true;await commitCatalog(api,notes,d,current.today)
      }
      if(alive.current){clearPending();setNotice('Salesforce confirmed the change.');const target=p?(p.kind==='daily'?p.label:p.data.label):catalogLabels[d.kind]+': '+d.fields.title;const r=append('Confirmed '+target,'Done! Salesforce confirmed the change.','All done, Rushikesh!','excited');try{onChange?.();window.dispatchEvent(new Event('mark07:aira-saved'))}catch{}return r}
    }catch(e){if(alive.current){if(attempted)clearPending();setError(attempted?'Change not confirmed. '+e.message+' Check the record before retrying.':e.message)}}
    finally{saveLock.current=false;if(alive.current)setSaving(false)}
  }
  function submit(e){
    e.preventDefault();if(busy||!input.trim()||status!=='online')return
    const value=input.trim(),attachment=image;changeInput('')
    run(async signal=>{try{const r=await ask(value,signal,attachment);if(r&&live(signal))setImage(null);if(!r&&signal.aborted&&alive.current&&!inputRef.current)changeInput(value);if(r&&autoSpeak&&live(signal))await speak(r,signal)}catch(e){if(alive.current&&!inputRef.current)changeInput(value);throw e}})
  }
  function startVoice(){
    if(busy||status!=='online')return
    voiceLoop.current=true
    run(async signal=>{
      for(let n=0;n<20&&voiceLoop.current&&live(signal);n++){
        setElapsed(0);setPhase('microphone')
        const blob=await captureVoice({signal,auto:true,onState:(p,s)=>{if(live(signal)){setPhase(p);setElapsed(s)}},onStop:fn=>stopRecording.current=fn})
        setPhase('transcribing');const res=await aiRequest('/transcribe',blob,signal,language)
        if(!live(signal))return
        const r=await ask(res.text||'',signal);if(r&&live(signal))await speak(r,signal)
        if(!r||pickerRef.current||kindRef.current||analysisRef.current)break
        // After a draft, pause for review; the microphone remains available for corrections.
        if(draftRef.current||proposalRef.current||dailySelectionRef.current)break
      }
    })
  }
  function dictate(){
    if(busy)return
    run(async signal=>{setPhase('microphone');const blob=await captureVoice({signal,onStop:fn=>stopRecording.current=fn,onState:(p,s)=>{if(live(signal)){setPhase(p);setElapsed(s)}}})
      setPhase('transcribing');const res=await aiRequest('/transcribe',blob,signal,language)
      if(live(signal)){const next=(inputRef.current?inputRef.current+'\n':'')+res.text;if(next.length>16000)throw Error('Transcript is too long.');changeInput(next);setOriginal(next)}
    })
  }
  function attachImage(e){
    const file=e.target.files?.[0];e.target.value=''
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){setError('Choose JPEG, PNG or WebP up to 2 MB.');return}
    const reader=new FileReader();reader.onload=()=>{if(alive.current)setImage({name:file.name,data:reader.result})};reader.onerror=()=>setError('Image could not be read.');reader.readAsDataURL(file)
  }
  function enhance(){
    if(busy||!input.trim())return
    const source=input
    run(async signal=>{setPhase('enhancing');const result=await request('enhance',source,signal);if(live(signal)&&inputRef.current===source){if(!result.text?.trim()||result.text.length>16000)throw Error('Invalid enhanced transcript.');setOriginal(source);changeInput(result.text)}})
  }
  function startKind(kind,operation='create'){
    if(busy||draftRef.current||proposalRef.current)return
    changeBehavior('professional')
    if(operation==='create'){setDraft(makeDraft(kind));setKindChoice(null);setPicker(null);append('','Tell me what to record, or fill in the fields.')}
    else run(signal=>openPicker(kind,operation,'',{},signal))
  }
  async function togglePause(){
    if(phase!=='speaking')return
    try{if(audio.current){if(paused)await audio.current.play();else audio.current.pause()}else if(paused)window.speechSynthesis?.resume();else window.speechSynthesis?.pause();if(alive.current)setPaused(!paused)}
    catch{setNotice('Could not resume audio. Tap Stop and try again.')}
  }
  const voiceView=voiceStatus(phase,{elapsed,paused,saving})

  return <section className="jarvis-workspace nova-workspace aira-workspace" hidden={!visible} aria-label={assistantName+" assistant"}>
    <header className="jarvis-header"><div className="jarvis-brand"><div className="jarvis-logo"><Icon name="sparkle" size={26}/></div><div><h2>{assistantName}<span> / 07</span></h2><small>{({companion:'Companion',romantic:'Romantic',professional:'Professional'}[behavior])} · {status==='online'?'Connected':status==='connecting'?'Connecting':'Offline'}</small></div></div><div className="jarvis-head-actions"><button aria-label="Voice and model settings" onClick={()=>setSettings(!settings)}><Icon name="settings"/></button>{onClose&&<button aria-label="Close assistant" onClick={()=>{stop();onClose()}}><Icon name="close"/></button>}</div></header>
    {status==='online'&&<div className="aira-voice-row" data-phase={phase}>
      <div className={'aira-mic-orb '+voiceView.motion} aria-hidden="true"><div className="jarvis-wave">{Array.from({length:9},(_,i)=><i key={i} style={{'--i':i}}/>)}</div></div>
      <div className="aira-voice-info"><strong role="status">{voiceView.label}</strong><small>{phase==='synthesizing'?'Gemini is generating the audio.':phase==='idle'?'Voice & chat share one conversation.':phase==='listening'?'Speak naturally.':' '}</small></div>
      <div className="aira-voice-controls">
        {!busy&&<button className="jarvis-primary" onClick={startVoice}>🎙 Talk to {assistantName}</button>}
        {phase==='listening'&&<button className="jarvis-primary" onClick={()=>stopRecording.current?.()}>Done speaking</button>}
        {canSkip&&<button onClick={()=>skipSpeech.current?.()}>Device voice now</button>}
        {phase==='speaking'&&<button onClick={togglePause}>{paused?'Resume':'Pause'}</button>}
        {busy&&!saving&&<button className="aira-stop" onClick={stop}>Stop</button>}
      </div>
    </div>}
    <div className="aira-scroll" ref={thread}>
    {settings&&<div className="jarvis-options nova-settings">
      <label>Language<select disabled={busy} value={language} onChange={e=>setPrefs({...prefs,language:e.target.value})}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Voice<select disabled={busy} value={voice} onChange={e=>setVoice(e.target.value)}>{Object.entries(geminiVoices).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>AI model<select disabled={busy} value={modelKey} onChange={e=>setPrefs({...prefs,model:e.target.value})}>{Object.entries(modelChoices).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Speed<input type="range" min=".7" max="1.3" step=".05" value={rate} disabled={busy} onChange={e=>setPrefs({...prefs,rate:Number(e.target.value)})}/></label>
      <label>Device pitch<input type="range" min=".7" max="1.4" step=".05" value={pitch} disabled={busy} onChange={e=>setPrefs({...prefs,pitch:Number(e.target.value)})}/></label>
      <label><input type="checkbox" checked={autoSpeak} onChange={e=>setAutoSpeak(e.target.checked)}/> Speak typed replies</label>
      {status==='online'&&<button disabled={busy} onClick={disconnect}>Disconnect & clear conversation</button>}
      <small>Groq processes messages and microphone audio. Gemini speaks English using Sola; Hindi and Marathi use installed device voices. If Gemini fails, English falls back to a device voice. Conversation context is held in this signed-in app session.</small>
    </div>}
    {status!=='online'?<div className="jarvis-intro"><div className={'jarvis-orb '+(status==='connecting'?'active':'')}><span>07</span></div><h2>{status==='connecting'?'Connecting…':'Hey, Rushikesh.'}</h2><p>{status==='connecting'?'Verifying your owner session.':'Talk naturally, review record changes, or ask for analysis.'}</p>{status==='connecting'?<button onClick={()=>{stop();setStatus('offline');rememberJarvis(false)}}>Cancel</button>:<button className="jarvis-primary" disabled={busy} onClick={()=>connect()}>Connect Superintelligence</button>}</div>:<>
      <div className="jarvis-thread" role="log" aria-label="Conversation" aria-live="polite">{!messages.length?<div className="jarvis-empty"><Icon name="sparkle" size={28}/><h3>What's on your mind?</h3></div>:messages.map(m=><article className="jarvis-message" key={m.id}>{m.prompt&&<div className="jarvis-user">{m.prompt}</div>}<div className="jarvis-answer"><div className="jarvis-answer-title"><Icon name="sparkle" size={15}/><strong>{assistantName}</strong></div><RichText text={m.answer}/><div className="jarvis-message-actions"><button disabled={busy} onClick={()=>run(signal=>speak(m,signal))}>▷ Speak</button><button onClick={()=>navigator.clipboard?.writeText(m.answer).catch(()=>setNotice('Copy unavailable.'))}>Copy</button></div></div></article>)}</div>
      {kindChoice&&<div className="jarvis-confirm"><h3>{kindChoice==='create'?'Create record':'Choose record type'}</h3><div className="nova-tools">{draftKinds.filter(k=>kindChoice!=='delete'||k!=='skill').map(k=><button disabled={busy} key={k} onClick={()=>startKind(k,kindChoice)}>{catalogLabels[k]}</button>)}</div><button onClick={clearPending} disabled={busy}>Cancel</button></div>}
      {analysisChoice&&<div className="jarvis-confirm"><h3>Analyze daily inputs</h3><label>Date<input type="date" value={analysisDate||today||''} max={today||undefined} onChange={e=>setAnalysisDate(e.target.value)} disabled={busy}/></label><div className="nova-tools">{analysisScopes.map(k=><button disabled={busy} key={k} onClick={()=>run(async signal=>{const r=await analyse(k,'',signal,analysisDate);if(r&&autoSpeak)await speak(r,signal)})}>{categories[k]}</button>)}</div><button onClick={clearPending} disabled={busy}>Cancel</button></div>}
      {picker&&<div className="jarvis-confirm"><h3>{picker.operation==='find'?'Find':picker.operation==='delete'?'Select to delete':'Select to edit'} {catalogLabels[picker.kind]}</h3><form onSubmit={e=>{e.preventDefault();const q=new FormData(e.currentTarget).get('query');run(signal=>openPicker(picker.kind,picker.operation,q,picker.fields,signal))}}><label>Search<input name="query" defaultValue={picker.query} disabled={busy}/></label><button disabled={busy}>Search</button></form>{picker.rows.length?picker.rows.map((r,i)=><button key={r.key||r.External_Key__c||i} disabled={busy} onClick={()=>run(signal=>chooseRow(r,signal))}>{r.displayTitle}</button>):<small>No matches.</small>}<button disabled={busy} onClick={clearPending}>Cancel</button></div>}
      {draft&&<DraftReview key={draft.kind+'-'+draft.operation+'-'+(draft.row?.key||draft.row?.External_Key__c||'new')} draft={draft} today={today} busy={busy} saving={saving} change={(k,v)=>setDraft({...draftRef.current,fields:{...draftRef.current.fields,[k]:v}})} cancel={clearPending} save={savePending}/>}
      {dailySelection&&<div className="jarvis-confirm"><h3>Existing daily record · {sections.find(s=>s.id===dailySelection.section)?.label}</h3><label>Date<input type="date" value={dailySelection.date} min={today?earliestEdit(today,profile):undefined} max={today||undefined} disabled={busy} onChange={e=>run(signal=>loadDailySelection(dailySelection.section,e.target.value,signal))}/></label><small>Tell {assistantName} the changed value, for example, “I slept at ten fifty AM.”</small><div className="aira-daily-values">{fieldsFor(sections.find(s=>s.id===dailySelection.section)).filter(f=>dailyFieldOptions[dailySelection.section].includes(f.key)).map(f=><div key={f.key}><small>{f.label}</small><span>{String(dailySelection.row.inputs?.[dailySelection.section]?.[f.key]??'Not recorded')}</span></div>)}</div><button disabled={busy} onClick={clearPending}>Cancel</button></div>}
      {proposal&&<div className="jarvis-confirm"><h3>Confirm daily update</h3><small>{proposal.kind==='time_log'?proposal.data.date+' · '+proposal.data.label:proposal.date+' · '+proposal.label}</small><label>Existing<div className="jarvis-existing">{String(proposal.kind==='time_log'?proposal.data.previous||'(Empty)':proposal.previous??'(Empty)')}</div></label><label>Proposed{proposal.kind==='time_log'?<textarea maxLength={1000} disabled={busy} value={proposal.data.text} onChange={e=>setProposal({...proposal,data:{...proposal.data,text:e.target.value}})}/>:<div className="jarvis-existing">{String(proposal.value)}</div>}</label><small>Speak a correction or confirm the displayed update.</small><div className="jarvis-row"><button onClick={clearPending} disabled={busy}>Cancel</button><button className="jarvis-primary" disabled={busy} onClick={savePending}>Confirm & save</button></div></div>}
      {showActions&&!draft&&!proposal&&!picker&&!kindChoice&&!analysisChoice&&!dailySelection&&<div className="nova-tools"><button disabled={busy} onClick={()=>{setShowActions(false);setKindChoice('create')}}>＋ Create</button><button disabled={busy} onClick={()=>{setShowActions(false);setKindChoice('update')}}>Edit record</button><button disabled={busy||!today} onClick={()=>{setShowActions(false);run(signal=>loadDailySelection('health',today,signal))}}>Daily record</button><button disabled={busy} onClick={()=>{setShowActions(false);setKindChoice('find')}}>Find record</button><button disabled={busy} onClick={()=>{setShowActions(false);setKindChoice('delete')}}>Delete</button><button disabled={busy} onClick={()=>{setShowActions(false);setAnalysisDate('');setAnalysis(true)}}>Analyze</button></div>}
    </>}
    {notice&&<p className="jarvis-notice" role="status">{notice}</p>}{error&&<p className="jarvis-error" role="alert">{error}</p>}
    </div>
    {status==='online'&&<>
      <form className="jarvis-composer" onSubmit={submit}><label htmlFor="aira-input">Message or correction</label><textarea id="aira-input" rows={2} maxLength={16000} value={input} onChange={e=>changeInput(e.target.value)} placeholder="Speak naturally or type…" disabled={saving}/>{image&&<div className="jarvis-attachment"><img alt="Selected image" src={image.data}/><span>{image.name}</span><button type="button" disabled={busy} onClick={()=>setImage(null)}>Remove</button></div>}<div className="jarvis-compose-actions"><input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp" className="jarvis-file-input" onChange={attachImage}/>{!draft&&!proposal&&!picker&&!kindChoice&&!analysisChoice&&!dailySelection&&<button type="button" disabled={busy} aria-expanded={showActions} onClick={()=>setShowActions(v=>!v)}>Actions</button>}<button type="button" disabled={busy} onClick={()=>imageInput.current?.click()}>Image</button><button type="button" disabled={busy} onClick={dictate}>🎙 Dictate</button><button type="button" disabled={busy||!input.trim()} onClick={enhance}>✨ Enhance</button>{original&&<button type="button" disabled={busy} onClick={()=>{changeInput(original);setOriginal('')}}>Original</button>}<button className="jarvis-primary" disabled={busy||!input.trim()}>Send ↑</button></div></form>
      <footer className="jarvis-footer"><small>{modelKey==='default'?model:modelChoices[modelKey]} · {language==='en'?geminiVoices[voice]:'Device voice'}</small><small>Shared session context</small></footer>
    </>}
  </section>
}
export function AiraDock(props){
  const location=useLocation(),navigate=useNavigate(),[open,setOpen]=useState(false)
  useEffect(()=>{if(location.state?.aira)setOpen(true)},[location.key])
  const dedicated=location.pathname==='/superintelligence',visible=open||dedicated
  const dockRef=useRef(null)
  useEffect(()=>{
    const viewport=window.visualViewport
    if(!viewport||!visible)return
    const update=()=>dockRef.current?.style.setProperty('--aira-keyboard',Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px')
    update();viewport.addEventListener('resize',update);viewport.addEventListener('scroll',update)
    return()=>{viewport.removeEventListener('resize',update);viewport.removeEventListener('scroll',update)}
  },[visible])
  return <><button className="aira-launcher" data-open={visible} aria-label={visible?'Close '+assistantName:'Open '+assistantName+' microphone'} aria-expanded={visible} onClick={()=>{if(dedicated){navigate('/dashboard');setOpen(false)}else setOpen(o=>!o)}}>{visible?<Icon name="close" size={23}/>:<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>}<span>{visible?'Close':assistantName}</span></button>
    <aside ref={dockRef} className="aira-dock" hidden={!visible}><Superintelligence {...props} visible={visible} screen={location.pathname} onClose={()=>{setOpen(false);if(dedicated)navigate('/dashboard')}}/></aside></>
}
