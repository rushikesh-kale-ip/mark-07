import React,{useEffect,useRef,useState} from 'react'
import {aiRequest,languages,matchingVoice} from '../../services/superintelligence'
import {v2} from '../../services/mark07Api'
import './superintelligence.css'

export default function Superintelligence({today}){
    const [status,setStatus]=useState('offline'),[model,setModel]=useState(''),[error,setError]=useState('')
    const [language,setLanguage]=useState('en'),[mode,setMode]=useState('chat'),[text,setText]=useState('')
    const [messages,setMessages]=useState([]),[image,setImage]=useState(null),[date,setDate]=useState(today||'')
    const [busy,setBusy]=useState(false),[recording,setRecording]=useState(false),[voice,setVoice]=useState(null)
    const [autoSpeak,setAutoSpeak]=useState(false)
    const alive=useRef(true),operation=useRef(null),recorder=useRef(null),stream=useRef(null),recordTimer=useRef(null),sequence=useRef(0)
    const fileInput=useRef(null)
    useEffect(()=>{if(today)setDate(prev=>prev||today)},[today])
    useEffect(()=>{alive.current=true;return()=>{alive.current=false;operation.current?.abort();clearTimeout(recordTimer.current);if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());window.speechSynthesis?.cancel()}},[])
    useEffect(()=>{
        const synth=window.speechSynthesis
        const update=()=>setVoice(matchingVoice(synth?.getVoices()||[],language)||null)
        update();synth?.addEventListener('voiceschanged',update)
        return()=>synth?.removeEventListener('voiceschanged',update)
    },[language])
    async function run(fn){
        if(operation.current)return
        const ctrl=new AbortController();operation.current=ctrl;setBusy(true);setError('')
        try{await fn(ctrl.signal)}catch(e){if(alive.current&&!ctrl.signal.aborted)setError(e.message||'Request failed')}
        finally{if(operation.current===ctrl)operation.current=null;if(alive.current)setBusy(false)}
    }
    function connect(){
        setStatus('connecting')
        run(async signal=>{
            try{
                const result=await aiRequest('/connect',{},signal)
                if(!result.connected)throw Error('Connection not confirmed')
                setModel(result.model);setStatus('online')
            }catch(e){if(alive.current)setStatus('offline');throw e}
        })
    }
    function speak(value,voiceLanguage=language){
        const synth=window.speechSynthesis,v=matchingVoice(synth?.getVoices()||[],voiceLanguage)
        if(!v||!window.SpeechSynthesisUtterance){setError('No installed local voice for '+languages[voiceLanguage]+'. Text is available.');return}
        synth.cancel();const u=new SpeechSynthesisUtterance(value);u.voice=v;u.lang=v.lang
        u.onerror=()=>{if(alive.current)setError('Speech output was interrupted or unavailable.')}
        synth.speak(u)
    }
    function send(e){
        e.preventDefault()
        if(status!=='online'||!text.trim()||busy||recording)return
        const input=text.trim(),attachment=mode==='chat'?image:null
        const history=mode==='chat'?messages.filter(m=>m.mode==='chat').flatMap(m=>[{role:'user',content:m.prompt},{role:'assistant',content:m.answer}]).slice(-12):[]
        while(history.reduce((n,m)=>n+m.content.length,0)>32000)history.splice(0,2)
        run(async signal=>{
            const data=await aiRequest('/chat',{mode,language,text:input,history,image:attachment?.data},signal)
            if(!data.text)throw Error('No AI response')
            if(!alive.current||signal.aborted)return
            setMessages(prev=>[...prev,{id:++sequence.current,mode,language,prompt:input,answer:data.text,attachment:attachment?.name}])
            setText('');setImage(null);if(fileInput.current)fileInput.current.value=''
            if(autoSpeak&&voice)speak(data.text,language)
        })
    }
    async function chooseImage(e){
        const file=e.target.files?.[0]
        if(!file)return
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){setError('Choose a JPEG, PNG or WebP up to 2 MB.');e.target.value='';return}
        const reader=new FileReader()
        reader.onload=()=>{if(alive.current)setImage({data:reader.result,name:file.name})}
        reader.onerror=()=>setError('Could not read image')
        reader.readAsDataURL(file)
    }
    function loadDaily(){
        if(!date)return
        run(async signal=>{
            const result=await v2.dayHistory(date,signal)
            if(!result?.exists||result.date!==date)throw Error('No daily record returned for this date.')
            // Preview only relevant fields. Never transmit the whole account or any record IDs automatically.
            const preview=JSON.stringify({date:result.date,inputs:result.inputs,scores:result.scores,finalized:result.finalized},null,2)
            if(preview.length>16000)throw Error('Record is too long. Paste the relevant excerpt manually.')
            if(alive.current&&!signal.aborted)setText(preview)
        })
    }
    async function startRecording(){
        if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setError('Recording is unavailable in this browser.');return}
        setError('');setRecording(true)
        try{
            const mic=await navigator.mediaDevices.getUserMedia({audio:true})
            if(!alive.current){mic.getTracks().forEach(t=>t.stop());return}
            stream.current=mic
            const type=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))
            const rec=new MediaRecorder(mic,type?{mimeType:type}:undefined);recorder.current=rec
            const chunks=[];let size=0
            rec.ondataavailable=e=>{size+=e.data.size;if(size<=4*1024*1024)chunks.push(e.data);else if(rec.state==='recording')rec.stop()}
            rec.onerror=()=>{if(alive.current)setError('Microphone recording failed');if(rec.state==='recording')rec.stop()}
            rec.onstop=()=>{
                clearTimeout(recordTimer.current);mic.getTracks().forEach(t=>t.stop());stream.current=null;recorder.current=null
                if(!alive.current)return
                setRecording(false)
                if(size>4*1024*1024){setError('Recording exceeds 4 MB. Try a shorter recording.');return}
                const audio=new Blob(chunks,{type:(rec.mimeType||chunks[0]?.type||'').split(';')[0]})
                if(!audio.size){setError('No audio recorded');return}
                run(async signal=>{const result=await aiRequest('/transcribe',audio,signal,language);if(alive.current&&!signal.aborted)setText(prev=>(prev?prev+'\n':'')+result.text)})
            }
            rec.start(500);recordTimer.current=setTimeout(()=>{if(rec.state==='recording')rec.stop()},60000)
        }catch(e){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(alive.current){setRecording(false);setError('Microphone could not be opened. Check permissions.')}}
    }
    const locked=busy||recording
    return <section className="super-workspace">
      {status==='connecting'&&<div className="super-overlay" role="status"><div className="super-orb spinning"><span>07</span></div><h2>Connecting Superintelligence</h2><p>Verifying owner session and Groq response…</p><button onClick={()=>{operation.current?.abort();setStatus('offline')}}>Cancel</button></div>}
      <header className="super-header"><div className="super-orb"><span>07</span></div><div><h2>Superintelligence</h2><p>Private testing workspace</p></div><span className={'super-status '+status}>{status==='online'?'Connected':status==='connecting'?'Connecting':'Offline'}</span></header>
      {status!=='online'?<div className="super-intro"><h3>Connect when you are ready.</h3><p>Your selected text, images and audio are sent to Groq only when you submit or record. No conversation is saved to Salesforce or browser storage.</p><button className="super-primary" disabled={busy} onClick={connect}>Connect Superintelligence</button></div>:<>
      <div className="super-controls"><label>Mode<select disabled={locked} value={mode} onChange={e=>{setMode(e.target.value);setImage(null);setText('')}}><option value="chat">Chat</option><option value="grammar">Grammar & rewrite</option><option value="daily">Daily record review</option></select></label><label>Language<select disabled={locked} value={language} onChange={e=>setLanguage(e.target.value)}>{Object.entries(languages).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="super-checkbox"><input type="checkbox" disabled={!voice||locked} checked={autoSpeak&&!!voice} onChange={e=>setAutoSpeak(e.target.checked)}/> Speak replies</label><button disabled={locked} onClick={()=>{setMessages([]);setText('');setImage(null);setStatus('offline');setModel('');window.speechSynthesis?.cancel()}}>Disconnect</button></div>
      <p className="super-muted">{model} · {voice?'Local speech voice available':'No local speech voice for '+languages[language]+'; text replies still work.'}</p>
      <div className="super-thread" aria-live="polite">{messages.length===0?<p className="super-muted">Start a conversation, upload a picture, or test a rewrite.</p>:messages.map(m=><article key={m.id}><div className="super-user"><small>{m.mode==='grammar'?'Rewrite':m.mode==='daily'?'Daily review':'You'}{m.attachment?' · '+m.attachment:''}</small><p>{m.prompt}</p></div><div className="super-reply"><small>MARK 07</small><p>{m.answer}</p><button onClick={()=>speak(m.answer,m.language)}>Speak</button> <button onClick={()=>navigator.clipboard?.writeText(m.answer).catch(()=>setError('Clipboard access denied'))}>Copy</button></div></article>)}{busy&&<div className="super-thinking" role="status"><i/><i/><i/> Processing…</div>}</div>
      <form className="super-composer" onSubmit={send}>
        {mode==='daily'&&<div className="super-date"><label>Record date<input type="date" value={date} max={today||undefined} disabled={locked} onChange={e=>setDate(e.target.value)}/></label><button type="button" disabled={locked||!date} onClick={loadDaily}>Load preview</button><small>Review or remove private details before sending. Does not save anything.</small></div>}
        <label>{mode==='grammar'?'Text to rewrite':mode==='daily'?'Record preview':'Message'}<textarea rows={5} maxLength={16000} disabled={locked} value={text} onChange={e=>setText(e.target.value)} placeholder="Type or dictate here…"/></label>
        {image&&mode==='chat'&&<div className="super-attachment"><img src={image.data} alt="Selected attachment"/><span>{image.name}</span><button type="button" disabled={locked} onClick={()=>{setImage(null);fileInput.current.value=''}}>Remove</button></div>}
        <div className="super-actions">{mode==='chat'&&<label className="super-file">Image<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" disabled={locked} onChange={chooseImage}/></label>}
        <button type="button" disabled={busy||(recording&&!recorder.current)} onClick={()=>recording?recorder.current?.stop():startRecording()}>{recording?'Stop & transcribe':'Record voice'}</button><button type="button" disabled={!busy} onClick={()=>operation.current?.abort()}>Cancel</button><button type="submit" className="super-primary" disabled={locked||!text.trim()}>Send</button></div>
        <small className="super-muted">Recording is sent to Groq on stop; edit the transcript before sending. Text and attached image are sent together.</small>
      </form></>}
      {error&&<p role="alert" className="super-error">{error}</p>}
    </section>
}
