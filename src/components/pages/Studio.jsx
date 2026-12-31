import React,{useEffect,useState} from 'react'
import {Link} from 'react-router'
import GlassCard from '../common/GlassCard'
import {studio,telegramTest} from '../../services/studio'
import {v2} from '../../services/mark07Api'
const labels={summary:'Morning review',plan:'Plans due tomorrow',log:'Missing log blocks',task:'Open P1 tasks',checkin:'Evening reflection',streak:'Streak at risk',reward:'New achievements',rank:'Rank update',near:'Close to a milestone'}
const channels={off:'Off',inbox:'Inbox',push:'Inbox + PWA',telegram:'Inbox + Telegram',both:'All three'}
function defaults(data){
  return {enabled:true,coach:false,privateMode:true,firstHour:9,lastHour:21,frequency:3,dailyCap:8,retention:14,
    channels:{summary:'both',plan:'both',log:'push',reward:'both',rank:'inbox',near:'inbox',task:'inbox',streak:'push',checkin:'inbox'},
    goals:[],levelStep:data.step,streakDays:data.streak,ranks:data.ranks.map(t=>t.minXP),mastery:data.mastery.map(t=>t.minXP),badges:[0,40,60,75,90,95,98],
    ...Object.fromEntries(Object.entries(data.settings||{}).filter(([,v])=>v!=null))}
}
export function Summary({today}){
  const [day,setDay]=useState(()=>new Date(Date.parse(today)-86400000).toISOString().slice(0,10))
  const [report,setReport]=useState(null),[message,msg]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{
    const abort=new AbortController()
    setReport(null);msg('')
    if(day)v2.dayHistory(day,abort.signal).then(r=>{if(!abort.signal.aborted)setReport(r.aiSummary||'')}).catch(e=>{if(!abort.signal.aborted)msg(e.message)})
    return ()=>abort.abort()
  },[day])
  async function email(){
    setBusy(true)
    try{await studio('POST','email',{date:day});msg('Salesforce accepted the email request. Delivery is unconfirmed.')}
    catch(e){msg(e.message)}finally{setBusy(false)}
  }
  return <GlassCard className="studio"><h2>Daily review</h2><label>Recorded day<input type="date" value={day} max={today} disabled={busy} onChange={e=>setDay(e.target.value)}/></label>
    {report?<><Review text={report}/><button disabled={busy} onClick={email}>Email me this review</button></>:<p>{report===null&&!message&&day?'Loading…':'No saved review. The 9 AM coach uses yesterday’s completed sections.'}</p>}
    <small role="status">{message}</small><Link to="/studio">Coach and notification settings</Link></GlassCard>
}
export function Review({text}){
  return <div className="studio-review">{text.split('\n\n').map((line,i)=>{
    const [heading,...body]=line.split('\n')
    return <section key={i}><strong>{heading}</strong><p>{body.join('\n')}</p></section>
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
      else{await studio('PUT',null,s);msg('Settings saved. New reward rules apply on your next save.');onChange?.()}
    }catch(e){msg(e.message)}finally{wait(false)}
  }
  const goal=(i,values)=>patch({goals:s.goals.map((g,j)=>i===j?{...g,...values}:g)})
  return <form className="studio" onSubmit={e=>{e.preventDefault();run(false)}}>
    <fieldset disabled={busy}>
      <GlassCard><h2>Daily coach & reminders</h2>
        {data.settings?.enabled==null&&<p>Classic reminders are active until you save these settings.</p>}
        {toggle('coach','Review yesterday at 9 AM IST with Agentforce')}
        <small>Uses recorded scores, earlier averages and selected habit values. Skips missing days. No automatic email.</small>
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
