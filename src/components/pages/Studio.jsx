import React,{useEffect,useState} from 'react'
import {Link} from 'react-router'
import GlassCard from '../common/GlassCard'
import Icon from '../common/Icon'
import {studio,telegramTest} from '../../services/studio'
import {v2} from '../../services/mark07Api'
const labels={plan:'Plans due tomorrow',log:'Missing log blocks',task:'Open P1 tasks',checkin:'Evening reflection',streak:'Streak at risk',reward:'New achievements',rank:'Rank update',near:'Close to a milestone'}
const channels={off:'Off',inbox:'Inbox',push:'Inbox + PWA',telegram:'Inbox + Telegram',both:'All three'}
function defaults(data){
  return {enabled:true,coach:false,privateMode:true,firstHour:9,lastHour:21,frequency:3,dailyCap:8,retention:14,
    channels:{plan:'both',log:'push',reward:'both',rank:'inbox',near:'inbox',task:'inbox',streak:'push',checkin:'inbox'},
    goals:[],levelStep:data.step,streakDays:data.streak,ranks:data.ranks.map(t=>t.minXP),mastery:data.mastery.map(t=>t.minXP),badges:[0,40,60,75,90,95,98],
    ...Object.fromEntries(Object.entries(data.settings||{}).filter(([,v])=>v!=null))}
}
export function Summary({today}){
  const [day,setDay]=useState(()=>new Date(Date.parse(today)-86400000).toISOString().slice(0,10))
  const [report,setReport]=useState(null),[message,msg]=useState(''),[busy,setBusy]=useState(false),[phase,setPhase]=useState(0),[retry,setRetry]=useState(0)
  useEffect(()=>{
    const abort=new AbortController()
    setReport(null);msg('')
    if(day)v2.dayHistory(day,abort.signal).then(r=>{if(!abort.signal.aborted)setReport(r.aiSummary||'')}).catch(e=>{if(!abort.signal.aborted)msg(e.message)})
    return ()=>abort.abort()
  },[day,retry])
  useEffect(()=>{
    if(!busy)return
    setPhase(0)
    const interval=setInterval(()=>setPhase(v=>(v+1)%3),2800)
    return ()=>clearInterval(interval)
  },[busy])
  async function generate(){
    if(busy||!day||report!=='' )return
    setBusy(true);msg('')
    try{const result=await studio('POST','generate',{date:day});if(typeof result!=='string'||!result)throw new Error('No review saved.');setReport(result)}
    catch(e){msg(e.message==='CHECK_READ_ACCESS'?'Assign the MARK 07 Coach permission.':e.message)}
    finally{setBusy(false)}
  }
  return <section className="studio ai-review-page">
    <div className="ai-review-top"><div><h2>Daily intelligence</h2><p>Reflect on your recorded day.</p></div><label>Recorded day<input type="date" value={day} max={today} disabled={busy} onChange={e=>setDay(e.target.value)}/></label></div>
    {busy?<div className="ai-stage" role="status" aria-live="polite"><div className="ai-orb is-working"><Icon name="sparkle" size={42}/></div><h3>Building your review</h3><p>{['Working with your recorded scores…','Agentforce is preparing your reflection…','Waiting for your saved review…'][phase]}</p><div className="ai-progress"><i/></div></div>:
      report?<Review text={report}/>:<div className="ai-stage"><div className="ai-orb"><Icon name="sparkle" size={42}/></div><h3>{report===null?'Daily review':'See the bigger picture'}</h3><p>{report===null?(message?'Unable to load the saved review.':'Checking for a saved review…'):'Generate a personal reflection based on your finalized scores.'}</p>
      {report===''&&<button className="ai-generate" onClick={generate}><Icon name="sparkle"/> Generate AI Summary</button>}
      {report===null&&message&&<button onClick={()=>setRetry(v=>v+1)}>Retry</button>}</div>}
    {message&&<small role="alert">{message}</small>}
    <Link to="/studio">Notification settings</Link>
  </section>
}
export function Review({text}){
  const symbols=['check','brain','target','moon','tasks']
  return <div className="studio-review">{text.split('\n\n').map((line,i)=>{
    const [heading,...body]=line.split('\n')
    return <section key={i}><span className="ai-review-icon"><Icon name={symbols[i]||'journal'}/></span><div><strong>{heading}</strong><p>{body.join('\n')}</p></div></section>
  })}</div>
}
export default function Studio({onChange}){
  const [data,load]=useState(),[s,set]=useState(),[message,msg]=useState(''),[busy,wait]=useState(false)
  useEffect(()=>{
    const abort=new AbortController()
    studio('GET',null,undefined,abort.signal).then(d=>{if(!abort.signal.aborted){load(d);set(defaults(d))}}).catch(e=>{if(!abort.signal.aborted)msg(e.message)})
    return ()=>abort.abort()
  },[])
  if(!s)return <p role="status">{message||'Loading settings…'}</p>
  const patch=values=>{set({...s,...values});msg('Unsaved changes')}
  function toggle(key,label){return <label><input type="checkbox" checked={s[key]} onChange={e=>patch({[key]:e.target.checked})}/>{label}</label>}
  function number(key,label,min,max){return <label>{label}<input type="number" required min={min} max={max} value={s[key]} onChange={e=>patch({[key]:+e.target.value})}/></label>}
  async function run(test){
    wait(true);msg('')
    try{
      if(test){await telegramTest();msg('Telegram accepted the test.')}
      else{const {summary,...delivery}=s.channels;await studio('PUT',null,{...s,coach:false,channels:delivery});msg('Settings saved. New reward rules apply on your next save.');onChange?.()}
    }catch(e){msg(e.message)}finally{wait(false)}
  }
  const goal=(i,values)=>patch({goals:s.goals.map((g,j)=>i===j?{...g,...values}:g)})
  return <form className="studio" onSubmit={e=>{e.preventDefault();run(false)}}>
    <fieldset disabled={busy}>
      <GlassCard><h2>Reminders</h2>
        {data.settings?.enabled==null&&<p>Classic reminders are active until you save these settings.</p>}
        <small>AI reviews are generated on demand from the AI Summary page.</small>
        {toggle('enabled','Enable scheduled notifications')}
        {toggle('privateMode','Hide details on mobile and Telegram')}
        <div className="studio-grid">{number('firstHour','Start hour · IST',9,21)}{number('lastHour','End hour · IST',s.firstHour,21)}
        <label>Log frequency<select value={s.frequency} onChange={e=>patch({frequency:+e.target.value})}>{[3,6,12].map(n=><option key={n} value={n}>Every {n} hours</option>)}</select></label>
        {number('dailyCap','Events per day',1,10)}{number('retention','Keep for days',1,30)}</div>
        <small>Log reminders use the 9 AM schedule. Each event can reach both channels. Successful plan reminders remove the plan, including inbox-only reminders.</small>
        {Object.entries(labels).map(([key,title])=><label className="studio-channel" key={key}>{title}
          <select value={s.channels[key]||'off'} onChange={e=>patch({channels:{...s.channels,[key]:e.target.value}})}>{Object.entries(channels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>)}
        <div className="reading-actions"><Link to="/notification-settings">Device & PWA test</Link><button type="button" onClick={()=>run(true)}>Test Telegram</button></div>
        <details><summary>Recent delivery attempts</summary>{JSON.parse(data.log||'[]').map(r=><p key={r.key}>{r.day} · {labels[r.kind]} · {r.attempts}×<br/>{r.push&&'PWA '+r.push} {r.telegram&&'Telegram '+r.telegram}{!r.push&&!r.telegram&&'Inbox only'}</p>)}</details>
      </GlassCard>
      <GlassCard><h2>Rewards & achievements</h2><p>Set one-time milestones. Earned rewards stay unlocked. Keep the same code to avoid a second award.</p>
        {s.goals.map((g,i)=>{
          const earned=data.earned.includes('GOAL_'+g.code),value=g.metric==='xp'?data.xp:g.metric==='streak'?data.currentStreak:data.recentScores?.[g.metric]
          return <div className="studio-goal" key={i}><div className="studio-grid">
            <label>Code<input required disabled={earned} pattern="[A-Z][A-Z0-9_]{1,29}" value={g.code} maxLength={30} onChange={e=>goal(i,{code:e.target.value.toUpperCase().replace(/ /g,'_')})}/></label>
            <label>Measure<select disabled={earned} value={g.metric} onChange={e=>goal(i,{metric:e.target.value})}>{['health','career','wellness','mental','life','streak','days','xp'].map(k=><option key={k}>{k}</option>)}</select></label>
            {['target','bonus'].map(k=><label key={k}>{k==='target'?'Target':'Bonus XP'}<input type="number" disabled={earned} required min={k==='target'?1:0} max={k==='bonus'?100:g.metric==='xp'?10000000:['days','streak'].includes(g.metric)?10000:100} value={g[k]} onChange={e=>goal(i,{[k]:+e.target.value})}/></label>)}
          </div>{earned?<strong>Earned</strong>:value!=null?<p>{['xp','streak'].includes(g.metric)?'Current':'Last logged'} · {value} / {g.target} <progress max={g.target||1} value={value}/></p>:null}
          <button type="button" onClick={()=>patch({goals:s.goals.filter((_,j)=>i!==j)})}>Remove rule</button></div>
        })}
        <button type="button" disabled={s.goals.length>=12} onClick={()=>patch({goals:[...s.goals,{code:'',metric:'health',target:90,bonus:0}]})}>+ Milestone</button>
        <details><summary>Rank, mastery and badge thresholds</summary>
          <div className="studio-grid">{number('levelStep','XP per level',1,100000)}{number('streakDays','Streak award days',2,3650)}</div>
          {['ranks','mastery','badges'].map(k=><section key={k}><h3>{k==='badges'?'30-day badge score':k==='ranks'?'Rank XP':'Mastery XP'}</h3>
            <div className="studio-grid">{s[k].map((n,i)=><label key={i}>{k==='badges'?['Bronze','Silver','Gold','Platinum','Diamond','Master','Eclipse'][i]:data[k][i].name}<input type="number" required disabled={!i} min={i?s[k][i-1]+1:0} max={k==='badges'?100:10000000} value={n} onChange={e=>patch({[k]:s[k].map((v,j)=>j===i?+e.target.value:v)})}/></label>)}</div></section>)}
        </details>
      </GlassCard>
    </fieldset>
    <div className="studio-save"><span role="status">{message}</span><button className="daily-action" disabled={busy}>Save settings</button></div>
  </form>
}
