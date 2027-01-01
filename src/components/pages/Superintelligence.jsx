import React,{useEffect,useRef,useState} from 'react'
import {aiRequest,languages,matchingVoice} from '../../services/superintelligence'
import {api,v2} from '../../services/mark07Api'
import {briefingPreview,rememberJarvis,resumeJarvis} from '../../services/jarvisActions'
import {captureVoice,speechText} from '../../services/jarvisVoice'
import {analysisScopes,modelChoices,noteTypes,validateIntent} from '../../services/novaProtocol'
import {analysisData,catalogPayload,createDraft,dailyPayload,draftQuestion,labels,mergeDraft,missingField,prepareDaily,readPrefs,saveCatalog,statuses,verifyDaily,writePrefs,yesNo} from '../../services/novaActions'
import Icon from '../common/Icon'
import './superintelligence.css'

const mainModes={chat:'Chat',voice:'Voice',app:'App'}
const categories={health:'Health',career:'Career',mental:'Mental',wellness:'Wellness',finance:'Economic',all:'Overall'}
const greetings={en:'MARK 07 systems online. Hey, Rushi. What shall we do today?',hi:'मार्क शून्य सात तैयार है। नमस्ते ऋषि, आज क्या करें?',mr:'मार्क शून्य सात तयार आहे. नमस्कार ऋषी, आज काय करूया?'}
const voiceMatch=(voices,lang)=>voices.filter(v=>v.localService&&v.lang.toLowerCase().split(/[-_]/)[0]===lang)
const local={en:{analysis:'What shall we analyse, Rushi? Say one for health, two for career, three for mental, four for wellness, five for economic, or six for overall.',review:'I have prepared it, Rushi. Please review the preview and confirm.',saved:'Done, Rushi. Happy to help you!',daily:'Tell me which daily input to change and its value, Rushi.',enhance:'Would you like me to enhance the wording before you review it, Rushi?',cancel:'No changes were made.',yesNo:'Please say yes to enhance, or no to keep your original wording.'},hi:{analysis:'ऋषि, स्वास्थ्य, करियर, मानसिक स्थिति, वेलनेस, आर्थिक स्थिति या सभी में से क्या देखें?',review:'ऋषि, मैंने इसे तैयार किया है। कृपया देखकर पुष्टि करें।',saved:'हो गया ऋषि। आपकी मदद करके खुशी हुई।',daily:'ऋषि, बताइए कौन सी दैनिक जानकारी और उसका कितना मान बदलना है।',enhance:'ऋषि, क्या मैं आपकी लिखाई सुधार दूँ?',cancel:'कुछ भी नहीं बदला गया।',yesNo:'कृपया हाँ या नहीं कहें।'},mr:{analysis:'ऋषी, आरोग्य, करिअर, मानसिक स्थिती, वेलनेस, आर्थिक स्थिती की सर्व पाहूया?',review:'ऋषी, तयार आहे. तपासून पुष्टी करा.',saved:'झाले ऋषी. मदत करून आनंद झाला.',daily:'ऋषी, कोणती दैनिक माहिती आणि तिचे मूल्य बदलायचे ते सांगा.',enhance:'ऋषी, मजकूर थोडा सुधारून देऊ का?',cancel:'काहीही बदलले नाही.',yesNo:'कृपया हो किंवा नाही सांगा.'}}
const speakPrompt=(lang,key)=>local[lang]?.[key]||local.en[key]
function question(d,lang){
  const field=missingField(d)
  if(!field)return speakPrompt(lang,'enhance')
  if(lang==='en')return draftQuestion(d)
  const map=lang==='hi'?{type:'ऋषि, किस प्रकार का नोट बनाना है?',title:'ऋषि, इसका शीर्षक क्या रखें?',due:'ऋषि, योजना की भविष्य की तारीख बताइए।',details:'ऋषि, इसके बारे में विस्तार से बताइए।'}:{type:'ऋषी, कोणत्या प्रकारची नोट तयार करायची?',title:'ऋषी, याचे शीर्षक काय ठेवायचे?',due:'ऋषी, योजनेची पुढील तारीख सांगा.',details:'ऋषी, याबद्दल सविस्तर सांगा.'}
  return map[field]||draftQuestion(d)
}
function RichText({text}){
  return <div className="jarvis-rich">{String(text).split('\n').map((line,i)=><p key={i}>{line.replace(/^#{1,5}\s+/,'').split(/(\*\*[^*]+\*\*)/g).map((s,j)=>s.startsWith('**')&&s.endsWith('**')?<strong key={j}>{s.slice(2,-2)}</strong>:s)}</p>)}</div>
}
function DraftFields({draft,change,disabled,today}){
  const f=draft.fields
  const field=(k,label,type='text',max=80)=><label>{label}<input type={type} value={f[k]||''} disabled={disabled} maxLength={max} min={draft.kind==='plan'?today:undefined} onChange={e=>change(k,e.target.value)}/></label>
  return <div className="nova-fields">
    {draft.kind==='note'&&<label>Note type<select value={f.type||''} disabled={disabled} onChange={e=>change('type',e.target.value)}><option value="">Select type</option>{noteTypes.map(t=><option key={t}>{t}</option>)}</select></label>}
    {field('title','Title')}
    {draft.kind!=='plan'&&<label>Details<textarea rows={4} maxLength={draft.kind==='note'?32768:8192} value={f.details||''} disabled={disabled} onChange={e=>change('details',e.target.value)}/></label>}
    {draft.kind!=='note'&&field('due',draft.kind==='plan'?'Plan date':'Due date (optional)','date')}
    {['goal','problem'].includes(draft.kind)&&<label>Status<select value={f.status||'Open'} disabled={disabled} onChange={e=>change('status',e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>}
    {draft.kind==='note'&&<>{field('tags','Tags (optional)','text',2000)}{field('source','Source URL (optional)','url',255)}</>}
  </div>
}
export default function Superintelligence({today,profile,onChange}){
  const [prefs,setPrefs]=useState(readPrefs),{language,voiceName,model: modelKey,rate,pitch}=prefs
  const [status,setStatus]=useState('offline'),[model,setModel]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [mode,setMode]=useState('chat'),[text,setText]=useState(''),[image,setImage]=useState(null),[messages,setMessages]=useState([])
  const [date,setDate]=useState(today||''),[phase,setPhase]=useState('idle'),[elapsed,setElapsed]=useState(0)
  const [voices,setVoices]=useState([]),[autoSpeak,setAutoSpeak]=useState(false),[voiceActive,setVoiceActive]=useState(false),[paused,setPaused]=useState(false)
  const [workflow,setWorkflowState]=useState(null),[proposal,setProposalState]=useState(null),[analysisChoice,setAnalysisChoice]=useState(false),[saving,setSaving]=useState(false)
  const [settings,setSettings]=useState(false)
  const alive=useRef(true),operation=useRef(null),stopRecording=useRef(null),thread=useRef(null),fileInput=useRef(null),sequence=useRef(0)
  const historyRef=useRef([]),draftRef=useRef(''),saveLock=useRef(false),fileEpoch=useRef(0),latest=useRef({today,profile}),voiceRef=useRef(false),connectStarted=useRef(false)
  const workflowRef=useRef(null),proposalRef=useRef(null),analysisRef=useRef(false),dailyRef=useRef(false)
  latest.current={today,profile}
  const available=voiceMatch(voices,language),voice=available.find(v=>v.name===voiceName)||(language==='en'?available.find(v=>v.lang.toLowerCase()==='en-in'):undefined)||matchingVoice(voices,language)
  const visibleMessages=messages.filter(m=>m.mode!=='voice')
  const busy=phase!=='idle'||saving
  const setPref=(key,value)=>setPrefs(old=>({...old,[key]:value,...(key==='language'?{voiceName:''}:{})}))
  useEffect(()=>writePrefs(prefs),[prefs])
  const setDraft=value=>{draftRef.current=value;setText(value)}
  const setWorkflow=value=>{workflowRef.current=value;setWorkflowState(value)}
  const setProposal=value=>{proposalRef.current=value;setProposalState(value)}
  const setAnalysis=value=>{analysisRef.current=value;setAnalysisChoice(value)}
  const append=entry=>{if(!alive.current)return;const next=[...historyRef.current,{id:++sequence.current,...entry}];historyRef.current=next;setMessages(next)}
  const setImageSafe=value=>{fileEpoch.current++;setImage(value);if(!value&&fileInput.current)fileInput.current.value=''}
  function halt(){voiceRef.current=false;setVoiceActive(false);operation.current?.abort();window.speechSynthesis?.cancel();setPaused(false)}
  useEffect(()=>{
    alive.current=true
    const hidden=()=>{if(document.visibilityState==='hidden'&&operation.current)halt()}
    document.addEventListener('visibilitychange',hidden)
    return()=>{alive.current=false;voiceRef.current=false;operation.current?.abort();window.speechSynthesis?.cancel();document.removeEventListener('visibilitychange',hidden)}
  },[])
  useEffect(()=>{if(today)setDate(prev=>prev||today)},[today])
  useEffect(()=>{thread.current?.scrollTo?.({top:thread.current.scrollHeight,behavior:'smooth'})},[messages,phase,proposal,mode])
  useEffect(()=>{
    const synth=window.speechSynthesis,update=()=>setVoices(synth?.getVoices()||[])
    update();synth?.addEventListener('voiceschanged',update);return()=>synth?.removeEventListener('voiceschanged',update)
  },[])
  useEffect(()=>{if(!connectStarted.current&&resumeJarvis()){connectStarted.current=true;connect(false)}},[])
  async function run(fn){
    if(operation.current||saveLock.current)return
    const ctrl=new AbortController();operation.current=ctrl;setError('');setNotice('')
    try{await fn(ctrl.signal)}
    catch(e){if(alive.current&&!ctrl.signal.aborted)setError(e.status===429?'AI quota reached. Voice stopped. Try again after the rate limit resets.':e.message||'Request failed')}
    finally{if(operation.current===ctrl){operation.current=null;if(alive.current){setPhase('idle');voiceRef.current=false;setVoiceActive(false)}}}
  }
  function request(mode,text,signal,options={}){
    return aiRequest('/chat',{mode,text,language,modelKey, ...options},signal)
  }
  function connect(greet=true){
    if(operation.current)return
    setStatus('connecting')
    run(async signal=>{
      try{
        setPhase('connecting');const result=await aiRequest('/connect',{},signal)
        if(!result.connected)throw Error('Connection not confirmed')
        if(signal.aborted||!alive.current){if(alive.current)setStatus('offline');return}
        rememberJarvis(true);setModel(result.model);setStatus('online')
        if(greet){append({mode:'chat',language,prompt:'',answer:greetings[language],greeting:true});if(voice)try{await speakText(greetings[language],language,signal,voice)}catch{if(!signal.aborted)setNotice('Greeting ready in chat. Select Speak to play it.')}}
      }catch(e){if(alive.current)setStatus('offline');throw e}
    })
  }
  function clearPending(){setWorkflow(null);setProposal(null);setAnalysis(false);dailyRef.current=false}
  function disconnect(){
    rememberJarvis(false);halt();historyRef.current=[];setMessages([]);setDraft('');setImageSafe(null);clearPending();setStatus('offline');setModel('');setError('');setNotice('')
  }
  function speakText(value,lang,signal,selected){
    return new Promise((resolve,reject)=>{
      const synth=window.speechSynthesis,v=selected||matchingVoice(synth?.getVoices()||[],lang)
      if(!synth||!v||!window.SpeechSynthesisUtterance)return reject(Error('No installed local '+languages[lang]+' voice.'))
      if(signal.aborted)return reject(new DOMException('Cancelled','AbortError'))
      const spoken=speechText(value);if(!spoken)return resolve()
      setPhase('speaking');setPaused(false);synth.cancel()
      const u=new SpeechSynthesisUtterance(spoken);u.voice=v;u.lang=v.lang;u.rate=rate;u.pitch=pitch
      let done=false,timer
      const finish=e=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);if(alive.current)setPaused(false);e?reject(e):resolve()}
      const abort=()=>{synth.cancel();finish(new DOMException('Cancelled','AbortError'))}
      signal.addEventListener('abort',abort,{once:true})
      u.onend=()=>finish();u.onerror=()=>finish(Error('Speech output was interrupted or unavailable.'))
      timer=setTimeout(()=>{synth.cancel();finish(Error('Speech output timed out.'))},Math.min(180000,Math.max(15000,spoken.length*150)))
      try{synth.speak(u)}catch(e){finish(e)}
    })
  }
  function speakMessage(message){if(!operation.current)run(signal=>speakText(message.answer,message.language,signal,message.language===language?voice:undefined))}
  function pauseSpeech(){const synth=window.speechSynthesis;if(paused)synth.resume();else synth.pause();setPaused(!paused)}
  function chatHistory(){
    const history=historyRef.current.filter(m=>['chat','voice','app'].includes(m.mode)&&!m.greeting&&m.prompt&&m.answer&&!m.privateAction).flatMap(m=>[{role:'user',content:m.prompt},{role:'assistant',content:m.answer.slice(0,16000)}]).slice(-12)
    while(history.reduce((n,m)=>n+m.content.length,0)>32000)history.splice(0,2)
    return history
  }
  const live=signal=>!signal.aborted&&alive.current
  function reply(input,answer,targetMode,lang,privateAction=false){
    append({mode:targetMode,language:lang,prompt:input,answer,privateAction});return answer
  }
  async function analyse(scope,signal,targetMode,lang,input=''){
    const current=latest.current.today
    if(!current)throw Error('Today’s Salesforce date is unavailable.')
    setPhase('loading scores')
    const row=await v2.daily(current,signal)
    if(!live(signal))return ''
    if(row?.date!==current)throw Error('Unexpected Salesforce date.')
    const selected=analysisData(row,scope)
    setPhase('thinking')
    const data=await request('daily',JSON.stringify(selected),signal,{voiceMode:targetMode==='voice'})
    if(!live(signal))return ''
    if(typeof data?.text!=='string'||!data.text.trim())throw Error('No analysis response.')
    setAnalysis(false)
    // Exact main metric is rendered/spoken directly from Salesforce, independent of the AI.
    const first=selected.metrics[0]
    const figure=first.label+': '+first.value+(first.unit==='ratio'?' out of one':['percent','score'].includes(first.unit)?' out of one hundred':first.unit==='points'?' points':'')+'. '
    return reply(input,figure+data.text,targetMode,lang,true)
  }
  async function enhanceWorkflow(yes,signal,targetMode,lang,input=''){
    const draft=workflowRef.current
    if(!draft||draft.stage!=='enhance')return ''
    let next={...draft,fields:{...draft.fields},stage:'review'}
    if(yes){
      setPhase('enhancing')
      const field=draft.kind==='plan'?'title':'details'
      const data=await request('enhance',draft.fields[field],signal)
      if(!live(signal))return ''
      if(typeof data?.text!=='string'||!data.text.trim()||data.text.length>(field==='title'?80:draft.kind==='note'?32768:8192))throw Error('Enhanced text is outside the field limit. Choose Keep original or edit the draft.')
      next.fields[field]=data.text
    }
    setWorkflow(next)
    return reply(input,speakPrompt(lang,'review'),targetMode,lang,true)
  }
  async function ask(input,targetMode,lang,signal,attachment){
    setPhase('thinking')
    const draft=workflowRef.current
    if(draft?.stage==='enhance'){
      const yes=yesNo(input)
      if(yes===null)return reply(input,speakPrompt(lang,'yesNo'),targetMode,lang,true)
      return enhanceWorkflow(yes,signal,targetMode,lang,input)
    }
    if(proposalRef.current||draft?.stage==='review')return reply(input,speakPrompt(lang,'review'),targetMode,lang,true)
    if(targetMode==='voice'||targetMode==='app'){
      if(analysisRef.current){
        const exact=input.trim().toLowerCase().replace(/[.!?।]+$/u,'')
        const normalized=exact==='economic'?'finance':exact==='overall'?'all':exact
        const words=['one','two','three','four','five','six'];const scope=analysisScopes[Number(exact)-1]||analysisScopes[words.indexOf(exact)]||analysisScopes.find(k=>k===normalized)
        if(scope)return analyse(scope,signal,targetMode,lang,input)
      }
      const current=latest.current
      const command=JSON.stringify({request:input,today:current.today||null,activeDraft:draft?{kind:draft.kind,fields:draft.fields,missing:missingField(draft)}:null,awaitingAnalysis:analysisRef.current,activeDaily:dailyRef.current})
      const data=await request('nova',command,signal,{voiceMode:targetMode==='voice',history:draft||analysisRef.current?[]:chatHistory()})
      if(!live(signal))return ''
      const intent=validateIntent(data?.intent)
      if(draft&&(intent.action!=='draft'||intent.kind!==draft.kind))return reply(input,question(draft,lang),targetMode,lang,true)
      if(intent.action==='reply')return reply(input,intent.text,targetMode,lang)
      if(intent.action==='choose_analysis'){dailyRef.current=false;setAnalysis(true);return reply(input,speakPrompt(lang,'analysis'),targetMode,lang,true)}
      if(intent.action==='analysis')return analyse(intent.scope,signal,targetMode,lang,input)
      setAnalysis(false);dailyRef.current=false
      if(intent.action==='draft'){
        const next=mergeDraft(draft,intent)
        if(!missingField(next))next.stage='enhance'
        setWorkflow(next)
        return reply(input,question(next,lang),targetMode,lang,true)
      }
      if(intent.action==='daily'||intent.action==='time_log'){
        if(!current.today)throw Error('Today’s Salesforce date is unavailable.')
        setPhase('loading record')
        const row=await v2.daily(current.today,signal)
        if(!live(signal))return ''
        setProposal(prepareDaily(intent,row,{today:current.today,timeZone:current.profile?.timeZone||row.timeZone,profile:current.profile}))
        return reply(input,speakPrompt(lang,'review'),targetMode,lang,true)
      }
      throw Error('Unsupported action.')
    }
    const apiMode=targetMode==='daily'?'daily':targetMode==='grammar'?'grammar':'chat'
    const data=await request(apiMode,input,signal,{history:apiMode==='chat'?chatHistory():[],image:attachment?.data})
    if(!live(signal))return ''
    if(typeof data?.text!=='string'||!data.text.trim())throw Error('No AI response.')
    append({mode:targetMode,language:lang,prompt:input,answer:data.text,attachment:attachment?.name,privateAction:targetMode==='daily'})
    return data.text
  }
  function send(e){
    e.preventDefault()
    if(status!=='online'||!draftRef.current.trim()||operation.current||proposalRef.current||workflowRef.current?.stage==='review'||saving)return
    const original=draftRef.current,input=original.trim(),attachment=mode==='chat'?image:null,imageEpoch=fileEpoch.current
    run(async signal=>{const answer=await ask(input,mode,language,signal,attachment);if(!live(signal))return
      if(draftRef.current===original)setDraft('');if(fileEpoch.current===imageEpoch)setImageSafe(null)
      if(autoSpeak&&voice&&answer)try{await speakText(answer,language,signal,voice)}catch(e){if(!signal.aborted)setNotice('Text reply ready. '+e.message)}
    })
  }
  function enhanceText(){
    if(operation.current||!draftRef.current.trim())return
    const original=draftRef.current
    run(async signal=>{setPhase('enhancing');const res=await request('enhance',original,signal)
      if(live(signal)&&draftRef.current===original){if(!res?.text?.trim()||res.text.length>16000)throw Error('Invalid enhanced text.');setDraft(res.text);setNotice('Enhanced text ready. Review before sending or saving.')}
      else if(live(signal))setNotice('Draft changed; enhancement was not applied.')
    })
  }
  function loadDaily(){
    if(!date||operation.current)return
    run(async signal=>{setPhase('loading record');const row=await (date===today?v2.daily(date,signal):v2.dayHistory(date,signal));if(live(signal)){if(row?.date!==date)throw Error('Unexpected Salesforce date.');setDraft(briefingPreview(row));setNotice('Review the selected scores and inputs before sending them to Groq.')}})
  }
  function dictate(){
    if(operation.current)return
    run(async signal=>{setPhase('microphone');setElapsed(0)
      const blob=await captureVoice({signal,onState:(p,sec)=>{if(alive.current){setPhase(p);setElapsed(sec)}},onStop:fn=>stopRecording.current=fn})
      setPhase('transcribing');const data=await aiRequest('/transcribe',blob,signal,language)
      if(live(signal)){const next=(draftRef.current?draftRef.current+'\n':'')+data.text;if(next.length>16000)throw Error('Dictation exceeds the message limit.');setDraft(next)}
    })
  }
  function startVoice(){
    if(!voice||operation.current||proposalRef.current||workflowRef.current?.stage==='review')return
    voiceRef.current=true;setVoiceActive(true)
    run(async signal=>{
      const lang=language
      for(let turn=0;turn<20&&!signal.aborted&&voiceRef.current;turn++){
        setPhase('microphone');setElapsed(0)
        const blob=await captureVoice({signal,auto:true,onState:(p,sec)=>{if(alive.current){setPhase(p);setElapsed(sec)}},onStop:fn=>stopRecording.current=fn})
        setPhase('transcribing');const data=await aiRequest('/transcribe',blob,signal,lang)
        if(!live(signal))break
        const input=data.text?.trim();if(!input)throw Error('No speech detected.')
        const answer=await ask(input,'voice',lang,signal)
        if(!answer||signal.aborted)break
        await speakText(answer,lang,signal,voice)
        // Never listen for a spoken save confirmation. Pause and require the visible button.
        if(proposalRef.current||workflowRef.current?.stage==='review'){setNotice('Review the proposed change. Tap Confirm to save.');break}
      }
    })
  }
  function changeMode(next){
    if(saving||next===mode)return
    if(operation.current)halt()
    if((workflowRef.current||proposalRef.current)&&!['voice','app'].includes(next)){setError('Complete or cancel the current action first.');return}
    setMode(next);setDraft('');setImageSafe(null);setError('');setNotice('')
  }
  function narrate(message){
    reply('',message,mode,language,true)
    if(voice&&(mode==='voice'||autoSpeak))run(signal=>speakText(message,language,signal,voice))
  }
  function begin(kind){
    if(busy||workflowRef.current||proposalRef.current)return
    setAnalysis(false);dailyRef.current=false
    if(kind==='analysis'){setAnalysis(true);narrate(speakPrompt(language,'analysis'));return}
    if(kind==='daily'){dailyRef.current=true;narrate(speakPrompt(language,'daily'));return}
    const draft=createDraft(kind);setWorkflow(draft);narrate(question(draft,language))
  }
  function chooseScope(scope){
    if(busy||workflowRef.current||proposalRef.current)return
    run(async signal=>{const a=await analyse(scope,signal,mode,language);if(a&&voice&&(mode==='voice'||autoSpeak)&&live(signal))await speakText(a,language,signal,voice)})
  }
  function chooseEnhance(yes){
    if(busy)return
    run(async signal=>{const a=await enhanceWorkflow(yes,signal,mode,language);if(a&&voice&&(mode==='voice'||autoSpeak)&&live(signal))await speakText(a,language,signal,voice)})
  }
  function changeField(k,v){
    const d=workflowRef.current;if(!d||busy)return
    const fields={...d.fields};if(v)fields[k]=v;else delete fields[k]
    setWorkflow({...d,fields,stage:missingField({...d,fields})?'collect':d.stage})
  }
  function reviewDraft(){
    if(busy||!workflowRef.current||missingField(workflowRef.current))return
    const next={...workflowRef.current,stage:'enhance'};setWorkflow(next);narrate(speakPrompt(language,'enhance'))
  }
  function cancelAction(){
    if(saving)return
    if(operation.current)halt()
    clearPending();setNotice(speakPrompt(language,'cancel'))
  }
  function chooseImage(e){
    const file=e.target.files?.[0];if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){setError('Choose JPEG, PNG or WebP up to 2 MB.');e.target.value='';return}
    const id=++fileEpoch.current,reader=new FileReader()
    reader.onload=()=>{if(alive.current&&id===fileEpoch.current)setImage({data:reader.result,name:file.name})};reader.onerror=()=>setError('Could not read image');reader.readAsDataURL(file)
  }
  async function confirm(){
    const p=proposalRef.current,d=workflowRef.current
    if(!p&&d?.stage!=='review'||saveLock.current||operation.current)return
    saveLock.current=true;setSaving(true);setError('');let success=false,attempted=false
    try{
      const current=latest.current
      if(p){const payload=dailyPayload(p,{...current,requestId:crypto.randomUUID()});attempted=true;const result=await v2.saveSection(payload);verifyDaily(p,payload,result)}
      else {const payload=catalogPayload(d,current.today);attempted=true;await saveCatalog(api,payload)}
      if(alive.current){clearPending();success=true;setNotice('Saved in Salesforce.');reply('',speakPrompt(language,'saved'),mode,language,true)}
    }catch(e){if(alive.current){if(attempted)clearPending();setError(attempted?'Save not confirmed. '+e.message+' Check the record before retrying.':e.message)}}
    finally{saveLock.current=false;if(alive.current)setSaving(false)}
    if(success&&alive.current){try{onChange?.()}catch{setNotice('Saved in Salesforce. Refresh the dashboard to see the change.')}if(voice&&(mode==='voice'||autoSpeak))run(signal=>speakText(speakPrompt(language,'saved'),language,signal,voice))}
  }
  const review=workflow?.stage==='review'||!!proposal
  const modelName=modelKey==='default'?model:modelChoices[modelKey]
  const showActions=mode==='app'||mode==='voice'
  return <section className="jarvis-workspace nova-workspace" data-mode={mode}>
    <header className="jarvis-header"><div className="jarvis-brand"><div className="jarvis-logo"><Icon name="sparkle" size={26}/></div><div><h2>NOVA<span> / 07</span></h2><small>Superintelligence</small></div></div><div className="jarvis-head-actions"><span className={'jarvis-status '+status}><i/>{status==='online'?'Connected':status==='connecting'?'Connecting':'Offline'}</span><button type="button" aria-label="Voice and model settings" aria-expanded={settings} onClick={()=>setSettings(!settings)}><Icon name="settings" size={19}/></button>{status==='online'&&<button type="button" onClick={disconnect} disabled={saving}>Disconnect</button>}</div></header>
    {settings&&<div className="jarvis-options nova-settings">
      <label>Language<select disabled={busy} value={language} onChange={e=>setPref('language',e.target.value)}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Voice<select disabled={busy} value={voice?.name||''} onChange={e=>setPref('voiceName',e.target.value)}>{!available.length&&<option value="">Not installed</option>}{available.map(v=><option key={v.name}>{v.name}</option>)}</select></label>
      <label>AI model<select disabled={busy} value={modelKey} onChange={e=>setPref('model',e.target.value)}>{Object.entries(modelChoices).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Speed {rate.toFixed(2)}<input type="range" min=".7" max="1.3" step=".05" value={rate} disabled={busy} onChange={e=>setPref('rate',Number(e.target.value))}/></label>
      <label>Pitch {pitch.toFixed(2)}<input type="range" min=".7" max="1.4" step=".05" value={pitch} disabled={busy} onChange={e=>setPref('pitch',Number(e.target.value))}/></label>
      {mode!=='voice'&&<label className="jarvis-toggle"><input type="checkbox" disabled={!voice} checked={autoSpeak&&!!voice} onChange={e=>setAutoSpeak(e.target.checked)}/> Speak replies</label>}
      <small>Device voices only. Model availability depends on your Groq account; image requests use the configured vision model.</small>
    </div>}
    {status!=='online'?<div className="jarvis-intro"><div className={'jarvis-orb '+(status==='connecting'?'active':'')}><span>07</span></div><h2>{status==='connecting'?'Connecting…':'Ready when you are, Rushi.'}</h2><p>{status==='connecting'?'Verifying your owner session and AI response.':'Selected messages, records, images and audio are processed by Groq. Conversations are not stored in Salesforce.'}</p>{status==='connecting'?<button onClick={()=>{halt();setStatus('offline');rememberJarvis(false)}}>Cancel</button>:<button className="jarvis-primary" onClick={()=>connect()} disabled={!!operation.current}>Connect Superintelligence</button>}</div>:<>
      <nav className="jarvis-modes" aria-label="NOVA mode">{Object.entries(mainModes).map(([id,label])=><button key={id} type="button" aria-pressed={mode===id||(mode==='daily'&&id==='app')||(mode==='grammar'&&id==='chat')} disabled={saving} onClick={()=>changeMode(id)}><Icon name={{chat:'journal',voice:'activity',app:'bolt'}[id]} size={17}/>{label}</button>)}</nav>
      <div className="nova-meta"><button type="button" onClick={()=>setSettings(!settings)}>{languages[language]} · {voice?.name||'No local voice'} · {modelName||'Default model'} <span>⌄</span></button></div>
      {showActions&&<div className="nova-tools">{['daily','goal','problem','plan','note','analysis'].map(k=><button key={k} disabled={busy||!!workflow||!!proposal} onClick={()=>begin(k)}>{labels[k]}</button>)}{mode==='app'&&<button disabled={busy||!!workflow||!!proposal} onClick={()=>changeMode('daily')}>Briefing by date</button>}</div>}
      {mode==='voice'&&<div className="jarvis-voice"><div className={'jarvis-orb '+(voiceActive||phase==='speaking'?'active':'')}><div className="jarvis-wave">{[0,1,2,3,4,5,6,7,8].map(i=><i key={i} style={{'--i':i}}/>)}</div></div><strong role="status">{voiceActive?phase==='listening'?'Listening… '+elapsed+'s':phase==='speaking'?'Speaking…':phase==='transcribing'?'Transcribing…':phase==='thinking'?'Thinking…':phase==='enhancing'?'Enhancing…':'Working…':phase==='speaking'?'Speaking…':review?'Waiting for confirmation':'Ready to listen'}</strong><p>{voice?'Speak naturally, Rushi. I’ll listen again after replying.':'Install a local voice for this language or use Chat / Dictate.'}</p>
        <div className="jarvis-row">{voiceActive?<><button className="jarvis-danger" onClick={halt}>■ Stop</button>{phase==='listening'&&<button onClick={()=>stopRecording.current?.()}>Done speaking</button>}</>:<button disabled={busy||!voice||review} className="jarvis-primary" onClick={startVoice}>🎙 Start voice</button>}</div></div>}
      {mode!=='voice'&&<div className="jarvis-thread" ref={thread} aria-label="Conversation" aria-live="polite">{visibleMessages.length===0?<div className="jarvis-empty"><Icon name="sparkle" size={30}/><h3>Hey, Rushi.</h3><p>What’s on your mind?</p></div>:visibleMessages.map(m=><article key={m.id} className="jarvis-message">
        {m.prompt&&<div className="jarvis-user"><small>{m.mode==='app'?'App':m.mode==='daily'?'Briefing':m.mode==='voice'?'Voice':'You'}{m.attachment?' · '+m.attachment:''}</small><div>{m.prompt}</div></div>}
        <div className="jarvis-answer"><div className="jarvis-answer-title"><span className="jarvis-mini"><Icon name="sparkle" size={16}/></span><strong>NOVA</strong></div><RichText text={m.answer}/><div className="jarvis-message-actions"><button disabled={busy} type="button" onClick={()=>speakMessage(m)}>▷ Speak</button><button type="button" onClick={()=>navigator.clipboard?.writeText(m.answer).then(()=>setNotice('Copied.')).catch(()=>setError('Clipboard access denied'))}>Copy</button></div></div></article>)}
        {phase!=='idle'&&phase!=='speaking'&&phase!=='listening'&&<div className="jarvis-thinking" role="status"><i/><i/><i/>{phase}…</div>}
      </div>}
      {phase==='speaking'&&<div className="jarvis-playbar" role="status"><span>🔊 {paused?'Paused':'Speaking'}</span><button type="button" onClick={pauseSpeech}>{paused?'Resume':'Pause'}</button><button type="button" onClick={halt}>Stop</button></div>}
      {analysisChoice&&<div className="jarvis-confirm"><h3>Analyse today</h3><div className="nova-tools">{analysisScopes.map((s,i)=><button key={s} disabled={busy} onClick={()=>chooseScope(s)}>{i+1}. {categories[s]}</button>)}</div><button disabled={saving} onClick={cancelAction}>Cancel</button><small>Selected scores are sent to Groq for interpretation.</small></div>}
      {workflow&&<div className="jarvis-confirm"><h3>{workflow.stage==='review'?'Confirm new':'Prepare'} {labels[workflow.kind]}</h3>
        <DraftFields draft={workflow} disabled={busy} today={today} change={changeField}/>
        {workflow.stage==='collect'&&<small>{question(workflow,language)}</small>}
        {workflow.stage==='enhance'&&<><small>Enhance wording before review?</small><div className="jarvis-row"><button disabled={busy} onClick={()=>chooseEnhance(true)}>Yes, enhance</button><button disabled={busy} onClick={()=>chooseEnhance(false)}>Keep original</button></div></>}
        <div className="jarvis-row"><button disabled={saving} onClick={cancelAction}>Cancel</button>{workflow.stage==='collect'&&<button disabled={busy||!!missingField(workflow)} onClick={reviewDraft}>Continue</button>}{workflow.stage==='review'&&<button disabled={busy||!!missingField(workflow)} className="jarvis-primary" onClick={confirm}>{saving?'Saving…':'Confirm & create'}</button>}</div>
      </div>}
      {proposal&&<div className="jarvis-confirm"><h3>Confirm daily update</h3><small>{proposal.kind==='time_log'?proposal.data.date+' · '+proposal.data.label:proposal.date+' · '+proposal.label}</small><label>Existing value<div className="jarvis-existing">{String(proposal.kind==='time_log'?proposal.data.previous||'(Empty)':proposal.previous??'(Empty)')}</div></label><label>Proposed value{proposal.kind==='time_log'?<textarea rows={4} maxLength={1000} disabled={busy} value={proposal.data.text} onChange={e=>setProposal({...proposal,data:{...proposal.data,text:e.target.value}})}/>:<div className="jarvis-existing">{String(proposal.value)}</div>}</label><div className="jarvis-row"><button disabled={saving} onClick={cancelAction}>Cancel</button><button disabled={busy} className="jarvis-primary" onClick={confirm}>{saving?'Saving…':'Confirm & save'}</button></div><small>Only the displayed update is authorized. Salesforce recalculates scores.</small></div>}
      {mode!=='voice'&&<form className="jarvis-composer" onSubmit={send}>
        {mode==='daily'&&<div className="jarvis-briefing"><label>Date <input type="date" value={date} max={today||undefined} onChange={e=>setDate(e.target.value)}/></label><button type="button" disabled={busy||!date} onClick={loadDaily}>Load score preview</button><small>Review selected scores and sleep/work context before sending.</small></div>}
        {image&&mode==='chat'&&<div className="jarvis-attachment"><img src={image.data} alt="Selected attachment"/><span>{image.name}</span><button type="button" onClick={()=>setImageSafe(null)} aria-label="Remove image"><Icon name="close"/></button></div>}
        <label className="jarvis-input-label" htmlFor="nova-text">{mode==='daily'?'Daily data preview':mode==='app'?'App command':'Message'}</label><textarea id="nova-text" rows={mode==='daily'?5:3} maxLength={16000} value={text} disabled={review} onChange={e=>setDraft(e.target.value)} placeholder={mode==='app'?'Create a note, record sleep, analyse my day…':'Talk to NOVA…'}/>
        <div className="jarvis-compose-actions">{mode==='chat'&&<><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="jarvis-file-input" onChange={chooseImage}/><button type="button" onClick={()=>fileInput.current?.click()} disabled={busy} title="Attach image"><Icon name="plus"/> Image</button></>}
          <button type="button" disabled={review||(busy&&phase!=='listening')} onClick={()=>phase==='listening'?stopRecording.current?.():dictate()}>{phase==='listening'?'■ Stop recording':'🎙 Dictate'}</button><button type="button" disabled={busy||review||!text.trim()} onClick={enhanceText}>✨ Enhance</button>{busy&&!saving&&<button type="button" onClick={halt}>Cancel</button>}<button disabled={busy||!text.trim()||review} className="jarvis-primary" type="submit">Send ↑</button></div>
      </form>}
      <footer className="jarvis-footer"><small>{modelName||'Default'} · Local TTS</small><small>Conversation not saved</small></footer>
    </>}
    {notice&&<p className="jarvis-notice" role="status">{notice}</p>}{error&&<p className="jarvis-error" role="alert">{error}</p>}
  </section>
}
