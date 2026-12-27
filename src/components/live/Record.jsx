import React, {useCallback,useState} from 'react'
import { Link } from 'react-router'
import GlassCard from '../common/GlassCard'
import { api,keyOf,nameOf,parseJson } from '../../services/mark07Api'
import { useRemote,useMutation } from '../../hooks/useRemote'
import { Choice,Remote,ScoreList,Status,number,formatDate } from './Common'
import { dayModes,frictionOptions,ratings,groups,decodeFeeling,buildDailyPatch,actionToRating,ratingToAction,toggle,setMap } from './recordModel'

function Rating({label,value,onChange,negative=false,reference,coarse=false,na=false}) {
  return <div className="m07-rating"><div className="m07-rating-label"><span>{label}</span>{reference&&<details className="m07-reference"><summary aria-label={label+' rating reference'}>ⓘ</summary><ol>{reference.map(v=><li key={v}>{v}</li>)}</ol></details>}</div>
    <div className="m07-rating-buttons" role="group" aria-label={label}>{[1,2,3,4,5].map(n=><button type="button" key={n} disabled={coarse&&(n===2||n===4)} aria-label={label+' '+n} aria-pressed={value===n} data-tone={(negative?6-n:n)>=4?'good':(negative?6-n:n)<=2?'bad':'mid'} onClick={()=>onChange(value===n?null:n)}>{n}</button>)}{na&&<button type="button" aria-pressed={value==='rest'} onClick={()=>onChange(value==='rest'?null:'rest')}>N/A</button>}</div>
  </div>
}
function RecordForm({date,bundle,onChange,journalOnly,dateMismatch}) {
  const original=bundle.daily.inputs||{}
  const [input,setInput]=useState(()=>({...original, actions:{...original.actions},ratings:{...original.ratings},practice:{...original.practice},scheduled:[...(original.scheduled||[])],exempt:[...(original.exempt||[])],tags:[...(original.tags||[])]}))
  const [feeling,setFeeling]=useState(()=>decodeFeeling(original.feeling))
  const [result,setResult]=useState(bundle.daily.scores)
  const [sleepAt,setSleepAt]=useState(''),[wakeAt,setWakeAt]=useState('')
  const [changed,setChanged]=useState({})
  const mutation=useMutation(onChange)
  const set=(k,v)=>{setInput(i=>({...i,[k]:v}));setChanged(c=>({...c,[k]:true}))}
  const mark=(k,key)=>setChanged(c=>({...c,[k]:{...c[k],[key]:true}}))
  const setRating=(k,v)=>{setInput(i=>({...i,ratings:setMap(i.ratings,k,v)}));mark('ratings',k)}
  const action=(k,v)=>{setInput(i=>({...i,actions:setMap(i.actions,k,v==='rest'?null:ratingToAction(v)),exempt:toggle(i.exempt,k,v==='rest')}));mark('actions',k);mark('exempt',k)}
  const activeSkills=bundle.skills.filter(s=>s.Active__c&&s.Skill_Status__c==='Active')
  const routines=bundle.config.filter(c=>c.Type__c==='Daily Task')
  const routine=k=>routines.find(c=>keyOf(c)===k||keyOf(c)?.endsWith('-'+k))
  const tags=bundle.config.filter(c=>c.Type__c==='Reflection Tag'&&(c.Active__c||input.tags.includes(keyOf(c))))
  const field=(k,label,max,step=1)=><label>{label}<input type="number" min="0" max={max} step={step} value={input[k]??''} onChange={e=>set(k,e.target.value===''?null:Number(e.target.value))}/></label>
  const text=(k,label,max)=><label>{label}<textarea rows={4} maxLength={max} value={input[k]??''} onChange={e=>set(k,e.target.value)}/></label>
  function sleepTimes(start,end){setSleepAt(start);setWakeAt(end);if(start&&end){const min=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};set('sleepHours',Math.round(((min(end)-min(start)+1440)%1440)/60*100)/100)}}
  async function save(e){e.preventDefault();if(dateMismatch)return;
    await mutation.run(async()=>{
      if(journalOnly&&(!feeling.mode||feeling.friction.length<1||feeling.friction.length>3))throw new Error('Choose DayMode and 1–3 Friction and Booster options.')
      const latest=(await api.daily(date)).inputs||{}
      const patch=buildDailyPatch(changed,input,latest,feeling,journalOnly)
      if(!Object.keys(patch).length)throw new Error('Nothing to save.')
      const response=await api.saveDaily(date,patch);setResult(response.daily);setChanged({})
    },journalOnly?'Journal saved. Salesforce recalculated your scores.':'Health record saved. Salesforce recalculated your scores.')
  }
  const positiveReference=['Very low','Low','Moderate','Good','Excellent'], negativeReference=['Very low intensity','Low intensity','Moderate intensity','High intensity','Very high intensity']
  return <form className="m07-page" onSubmit={save}><fieldset disabled={mutation.busy||dateMismatch} className="m07-fieldset">
    {journalOnly?<>
      <GlassCard className="daily-form"><h2>Daily reflection</h2><small>{formatDate(date)}</small>
        <Choice label="How was your day? · DayMode" value={feeling.mode} values={dayModes} onChange={mode=>setFeeling(f=>({...f,mode}))}/>
        <div><h3>Friction and Booster</h3><small>Select 1–3 · {feeling.friction.length}/3</small><div className="m07-tags">{frictionOptions.map(v=><label className="m07-check" key={v}><input type="checkbox" checked={feeling.friction.includes(v)} disabled={!feeling.friction.includes(v)&&feeling.friction.length>=3} onChange={e=>setFeeling(f=>({...f,friction:toggle(f.friction,v,e.target.checked)}))}/>{v}</label>)}</div></div>
        {feeling.legacy&&<small>Previous feeling note is retained: {feeling.legacy}</small>}
        {text('thoughts','How was the day? What were you thinking?',4000)}{field('thoughtMinutes','Time stuck in thoughts (min)',1440)}
        {tags.length>0&&<div className="m07-tags">{tags.map(t=><label className="m07-check" key={keyOf(t)}><input type="checkbox" checked={input.tags.includes(keyOf(t))} onChange={e=>set('tags',toggle(input.tags,keyOf(t),e.target.checked))}/>{nameOf(t)}</label>)}</div>}
        {text('journal','What’s next?',16384)}
      </GlassCard>
      <GlassCard className="daily-form"><h2>Life in control</h2>
        <Choice label="Did you give your full effort?" value={input.effort} onChange={v=>set('effort',v||null)} values={['Yes','Partly','No','Not applicable']}/>
        <Choice label="Did the expected result happen?" value={input.expected} onChange={v=>set('expected',v||null)} values={['Yes','No','Uncertain','Not applicable']}/>
        <Choice label="How did you respond?" value={input.response} onChange={v=>set('response',v||null)} values={['Accepted it','Affected but recovered','Still affected','Not applicable']}/>
      </GlassCard>
      <GlassCard className="daily-form"><h2>Emotions, habits & work</h2>{ratings.map(([k,label,negative])=><Rating key={k} label={label} value={input.ratings[k]} negative={negative} reference={negative?negativeReference:positiveReference} onChange={v=>setRating(k,v)}/>)}</GlassCard>
    </>:<>
      <GlassCard className="daily-form"><div className="row"><h2>Health</h2><strong className="m07-health-value">{number(result?.scores?.HEALTH,'%')}</strong></div><small>{formatDate(date)} · Saved Salesforce health score</small>
        <p className="m07-contract-note">Existing API supports completion values 1, 3 and 5 (missed, partial, complete). 2 and 4, new recovery fields and revised section weights require an Apex update. Intensity alone does not determine completion.</p>
        {groups.map(([title,weight,items],i)=><details className="m07-health-section" key={title} open={i===0?true:undefined}><summary><strong>{title}</strong>{weight&&<small>{weight} proposed</small>}</summary><div className="m07-health-content">
          {i===0&&<><div className="m07-fields"><label>Sleep at (duration helper)<input type="time" value={sleepAt} onChange={e=>sleepTimes(e.target.value,wakeAt)}/></label><label>Wake up at (duration helper)<input type="time" value={wakeAt} onChange={e=>sleepTimes(sleepAt,e.target.value)}/></label>{field('sleepHours','Sleep duration (hours)',24,.01)}</div><small>Only duration is saved. Start and wake times are calculation helpers.</small></>}
          {items.filter(([k])=>routine(k)?.Active__c!==false).map(([k,label,ref])=><Rating key={k} label={label} reference={ref} value={input.exempt.includes(k)?'rest':actionToRating(input.actions[k])} coarse na={i===2||i>=4} onChange={v=>action(k,v)}/>)}
          {i===2&&field('steps','Steps',100000)}
          {i===4&&<>{field('workMinutes','Work minutes',1440)}{text('enjoyment','What did you enjoy or create?',2000)}
            <div className="row"><h3>Active skill practice</h3><Link to="/skills">Skill configuration ↗</Link></div>
            {!activeSkills.length&&<small>No active skills.</small>}{activeSkills.map(s=>{const k=keyOf(s),target=parseJson(s.Settings_JSON__c,{}).targetMinutes;return <div className="m07-skill-row" key={k}><label>{nameOf(s)} {target!=null&&<small>· {target} min target</small>}<input type="number" min="0" max="1440" value={input.practice[k]??''} onChange={e=>{const v=e.target.value;setInput(old=>({...old,practice:setMap(old.practice,k,v),scheduled:toggle(old.scheduled,k,v!==''||old.scheduled.includes(k))}));mark('practice',k);mark('scheduled',k)}}/></label><label className="m07-check"><input type="checkbox" checked={input.scheduled.includes(k)} onChange={e=>{setInput(old=>({...old,scheduled:toggle(old.scheduled,k,e.target.checked)}));mark('scheduled',k)}}/>Planned</label><label className="m07-check"><input type="checkbox" checked={input.exempt.includes(k)} onChange={e=>{setInput(old=>({...old,exempt:toggle(old.exempt,k,e.target.checked)}));mark('exempt',k)}}/>Rest</label></div>})}
          </>}
        </div></details>)}
        <Choice label="Day type / recovery" value={input.mode||'Normal'} values={['Normal','Weekend','Holiday','Recovery','Travel','Emergency','Custom']} onChange={v=>set('mode',v)} blank={null}/>
        <details><summary>Additional health fields · backend pending</summary><p>Morning freshness, sleep interruptions, physical recovery and mental recovery cannot be saved by the current API. These are not recorded or scored yet.</p></details>
        <div className="row"><span>Saved Health XP</span><strong>{number(result?.categoryXP?.HEALTH,' XP')}</strong></div>
      </GlassCard>
    </>}
    <GlassCard className="m07-save"><Status {...mutation}/><button className="daily-action" type="submit">{mutation.busy?'Saving…':journalOnly?'Save Journal':'Save Health'}</button><small>Updates the same Salesforce daily record without replacing other sections.</small></GlassCard>
  </fieldset>{dateMismatch&&<p role="alert" className="m07-error">Device and Salesforce dates differ. Align the Salesforce user timezone before saving today’s record.</p>}
  {result&&<GlassCard><div className="row"><h2>Saved scores</h2><strong>{number(result.xp,' XP')}</strong></div><ScoreList scores={result.scores}/></GlassCard>}</form>
}
export default function Record({date,onChange,journalOnly=false,dateMismatch=false}){
  const load=useCallback(async signal=>{const [daily,config,skills]=await Promise.all([api.daily(date,signal),api.config(signal),journalOnly?Promise.resolve([]):api.skills(signal)]);return {daily,config,skills}},[date,journalOnly]);const resource=useRemote(load,date+':'+journalOnly)
  return <Remote resource={resource}>{bundle=><RecordForm key={date+':'+journalOnly} date={date} bundle={bundle} onChange={onChange} journalOnly={journalOnly} dateMismatch={dateMismatch}/>}</Remote>
}
