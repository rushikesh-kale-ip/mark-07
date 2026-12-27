import React, {useCallback,useState} from 'react'
import { Link } from 'react-router'
import Icon from '../common/Icon'
import {activityVisual,groupVisuals,metricStyle,scoreVisual} from '../common/visualLanguage'
import GlassCard from '../common/GlassCard'
import { api,keyOf,nameOf,parseJson } from '../../services/mark07Api'
import { useRemote,useMutation } from '../../hooks/useRemote'
import { Choice,Remote,Status,number,formatDate } from './Common'
import { dayModes,frictionOptions,ratings,groups,decodeFeeling,buildDailyPatch,actionToRating,ratingToAction,toggle,setMap } from './recordModel'

function Rating({label,value,onChange,negative=false,reference,coarse=false,na=false,visual}) {
  return <div className="m07-rating" style={{'--metric-color':'var(--'+(visual?.color||'sub')+')'}}><div className="m07-rating-label"><span className="symbol"><Icon name={visual?.icon||'tasks'} size={18}/></span><span className="m07-rating-copy"><span>{label}</span>{visual?.label&&<small className="m07-category-label">{visual.label}</small>}</span>{reference&&<details className="m07-reference"><summary aria-label={label+' rating reference'}>ⓘ</summary><ol>{reference.map(v=><li key={v}>{v}</li>)}</ol></details>}</div>
    <div className="m07-rating-buttons" role="group" aria-label={label}>{[1,2,3,4,5].map(n=><button type="button" key={n} disabled={coarse&&(n===2||n===4)} aria-label={label+' '+n} aria-pressed={value===n} data-tone={(negative?6-n:n)>=4?'good':(negative?6-n:n)<=2?'bad':'mid'} onClick={()=>onChange(value===n?null:n)}>{n}</button>)}{na&&<button type="button" aria-pressed={value==='rest'} onClick={()=>onChange(value==='rest'?null:'rest')}>N/A</button>}</div>
  </div>
}
function RecordForm({date,bundle,onChange,journalOnly,dateMismatch}) {
  const original=bundle.daily.inputs||{}
  const [input,setInput]=useState(()=>({...original, actions:{...original.actions},ratings:{...original.ratings},practice:{...original.practice},scheduled:[...(original.scheduled||[])],exempt:[...(original.exempt||[])],tags:[...(original.tags||[])]}))
  const [feeling,setFeeling]=useState(()=>decodeFeeling(original.feeling))
  const [result,setResult]=useState(bundle.daily.scores)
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
  async function save(e){e.preventDefault();if(dateMismatch)return;
    await mutation.run(async()=>{
      if(journalOnly&&(!feeling.mode||feeling.friction.length<1||feeling.friction.length>3))throw new Error('Choose DayMode and 1–3 Friction and Booster options.')
      const latest=(await api.daily(date)).inputs||{}
      const patch=buildDailyPatch(changed,input,latest,feeling,journalOnly)
      if(!Object.keys(patch).length)throw new Error('Nothing to save.')
      const response=await api.saveDaily(date,patch);setResult(response.daily);setChanged({})
    },journalOnly?'Journal saved. Salesforce recalculated your scores.':'Today’s Day saved. Salesforce recalculated your scores.')
  }
  const positiveReference=['Very low','Low','Moderate','Good','Excellent'], negativeReference=['Very low intensity','Low intensity','Moderate intensity','High intensity','Very high intensity']
  return <form className={'m07-page '+(journalOnly?'m07-journal-page':'m07-today-page')} onSubmit={save}><fieldset disabled={mutation.busy||dateMismatch} className="m07-fieldset">
    {journalOnly?<>
      <GlassCard className="daily-form journal-reflection"><h2 className="m07-icon-label"><Icon name="journal"/>Daily reflection</h2><small>{formatDate(date)}</small>
        <Choice label="How was your day? · DayMode" value={feeling.mode} values={dayModes} onChange={mode=>setFeeling(f=>({...f,mode}))}/>
        <div><h3>Friction and Booster</h3><small>Select 1–3 · {feeling.friction.length}/3</small><div className="m07-tags">{frictionOptions.map(v=><label className="m07-check" key={v}><input type="checkbox" checked={feeling.friction.includes(v)} disabled={!feeling.friction.includes(v)&&feeling.friction.length>=3} onChange={e=>setFeeling(f=>({...f,friction:toggle(f.friction,v,e.target.checked)}))}/>{v}</label>)}</div></div>
        {feeling.legacy&&<small>Previous feeling note is retained: {feeling.legacy}</small>}
        {text('thoughts','How was the day? What were you thinking?',4000)}{field('thoughtMinutes','Time stuck in thoughts (min)',1440)}
        {tags.length>0&&<div className="m07-tags">{tags.map(t=><label className="m07-check" key={keyOf(t)}><input type="checkbox" checked={input.tags.includes(keyOf(t))} onChange={e=>set('tags',toggle(input.tags,keyOf(t),e.target.checked))}/>{nameOf(t)}</label>)}</div>}
        {text('journal','What’s next?',16384)}
      </GlassCard>
      <GlassCard className="daily-form journal-control"><h2 className="m07-icon-label" style={metricStyle('CONTROL')}><Icon name="shield"/>Life in control</h2>
        <Choice label="Did you give your full effort?" value={input.effort} onChange={v=>set('effort',v||null)} values={['Yes','Partly','No','Not applicable']}/>
        <Choice label="Did the expected result happen?" value={input.expected} onChange={v=>set('expected',v||null)} values={['Yes','No','Uncertain','Not applicable']}/>
        <Choice label="How did you respond?" value={input.response} onChange={v=>set('response',v||null)} values={['Accepted it','Affected but recovered','Still affected','Not applicable']}/>
      </GlassCard>
      <GlassCard className="daily-form journal-emotions"><h2 className="m07-icon-label"><Icon name="brain"/>Emotions, habits & work</h2>{ratings.map(([k,label,negative])=><Rating key={k} visual={activityVisual(k,'rating')} label={label} value={input.ratings[k]} negative={negative} reference={negative?negativeReference:positiveReference} onChange={v=>setRating(k,v)}/>)}</GlassCard>
    </>:<>
      <GlassCard className="daily-form"><div className="row"><h2>Today’s Day</h2><strong className="m07-health-value m07-icon-label" style={metricStyle('HEALTH')}><Icon name="health"/>{number(result?.scores?.HEALTH,'%')}</strong></div><small>{formatDate(date)} · Saved Salesforce health score</small>
        <p className="m07-contract-note">Existing API supports completion values 1, 3 and 5 (missed, partial, complete). 2 and 4, new recovery fields and revised section weights require an Apex update. Intensity alone does not determine completion.</p>
        <Choice label="Day type / recovery" value={input.mode||'Normal'} values={['Normal','Weekend','Holiday','Recovery','Travel','Emergency','Custom']} onChange={v=>set('mode',v)} blank={null}/>
        {groups.map(([title,weight,items])=><details className="m07-health-section" data-group={title} style={metricStyle(groupVisuals[title]?.[0])} key={title} open={title==='Sleep'?true:undefined}><summary><span className="m07-section-icon"><Icon name={groupVisuals[title]?.[1]||'tasks'} size={23}/></span><strong>{title}</strong>{weight&&<small>{weight} proposed</small>}<span className="m07-fold-state"><span className="fold-open">Collapse</span><span className="fold-closed">Expand</span><i aria-hidden="true"/></span></summary><div className="m07-health-content">
          {title==='Sleep'&&field('sleepHours','Sleep duration (hours)',24,.01)}
          {items.filter(([k])=>routine(k)?.Active__c!==false).map(([k,label,ref])=><Rating key={k} visual={activityVisual(k)} label={label} reference={ref} value={input.exempt.includes(k)?'rest':actionToRating(input.actions[k])} coarse na={['Exercise & Meditation','Spirituality','Career & Creativity'].includes(title)} onChange={v=>action(k,v)}/>)}
          {title==='Career & Creativity'&&<>{text('enjoyment','What did you enjoy or create?',2000)}
            <div className="row"><h3>Active skill practice</h3><Link to="/skills">Skill configuration ↗</Link></div>
            {!activeSkills.length&&<small>No active skills.</small>}{activeSkills.map(s=>{const k=keyOf(s),target=parseJson(s.Settings_JSON__c,{}).targetMinutes;return <div className="m07-skill-row" style={metricStyle(s.Category__c)} key={k}><label><span className="m07-icon-label"><Icon name={scoreVisual(s.Category__c).icon} size={18}/>{nameOf(s)}</span> {target!=null&&<small>· {target} min target</small>}<input type="number" min="0" max="1440" value={input.practice[k]??''} onChange={e=>{const v=e.target.value;setInput(old=>({...old,practice:setMap(old.practice,k,v),scheduled:toggle(old.scheduled,k,v!==''||old.scheduled.includes(k))}));mark('practice',k);mark('scheduled',k)}}/></label><label className="m07-check"><input type="checkbox" checked={input.scheduled.includes(k)} onChange={e=>{setInput(old=>({...old,scheduled:toggle(old.scheduled,k,e.target.checked)}));mark('scheduled',k)}}/>Planned</label><label className="m07-check"><input type="checkbox" checked={input.exempt.includes(k)} onChange={e=>{setInput(old=>({...old,exempt:toggle(old.exempt,k,e.target.checked)}));mark('exempt',k)}}/>Rest</label></div>})}
          </>}
        </div></details>)}
        <details><summary>Additional health fields · backend pending</summary><p>Morning freshness, sleep interruptions, physical recovery and mental recovery cannot be saved by the current API. These are not recorded or scored yet.</p></details>
        <div className="row"><span>Saved Health XP</span><strong>{number(result?.categoryXP?.HEALTH,' XP')}</strong></div>
      </GlassCard>
    </>}
    <GlassCard className="m07-save"><Status {...mutation}/><button className="daily-action m07-icon-label" type="submit"><Icon name="save" size={18}/>{mutation.busy?'Saving…':journalOnly?'Save Journal':'Save day'}</button><small>Updates the same Salesforce daily record without replacing other sections.</small></GlassCard>
  </fieldset>{dateMismatch&&<p role="alert" className="m07-error">Device and Salesforce dates differ. Align the Salesforce user timezone before saving today’s record.</p>}
  <Link className="m07-scoreboard-link" to="/progress">View saved scores in Progress ↗</Link></form>
}
export default function Record({date,onChange,journalOnly=false,dateMismatch=false}){
  const load=useCallback(async signal=>{const [daily,config,skills]=await Promise.all([api.daily(date,signal),api.config(signal),journalOnly?Promise.resolve([]):api.skills(signal)]);return {daily,config,skills}},[date,journalOnly]);const resource=useRemote(load,date+':'+journalOnly)
  return <Remote resource={resource}>{bundle=><RecordForm key={date+':'+journalOnly} date={date} bundle={bundle} onChange={onChange} journalOnly={journalOnly} dateMismatch={dateMismatch}/>}</Remote>
}
