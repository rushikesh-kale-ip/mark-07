import React,{useState} from 'react'
import Icon from '../common/Icon'
import Accordion from '../common/Accordion'
import {formatDate,number} from '../live/Common'
import {coreCards,traitCards} from '../dashboard/v2Metrics'
import {scoreBand} from '../dashboard/performanceModel'
import {TraitRadar} from './Impact.jsx'
import {scoreLabel,scoreText} from './presentation'

const visuals=[['life','Life','health','life'],...coreCards,...traitCards,
  ['sleep','Sleep','moon','purple'],['nutrition','Nutrition','nutrition','green'],
  ['hygiene','Personal care','hygiene','accent'],['activity','Activity','activity','pink'],
  ['energy','Energy','bolt','gold'],['strength','Strength','gym','career'],
  ['flexibility','Flexibility','lotus','spiritual'],['mobility','Mobility','activity','green'],
  ['stamina','Stamina','wind','coverage']]
const mix=[['sleep','Sleep','#8452dd'],['nutrition','Nutrition','#06a97d'],['activity','Activity','#2676e9'],['hygiene','Personal care','#e69928']]
function HealthMix({scores,weights,heading=true}){
  const [selected,setSelected]=useState(null)
  const parts=mix.map(([key])=>weights?.[key]??0)
  const total=parts.reduce((a,b)=>a+b,0)
  const active=selected??'health'
  return <section className="health-weights">
    <svg viewBox="0 0 160 160" role="img" aria-label="Weighted health contributions">
      <circle cx="80" cy="80" r="63" stroke="#edf1f7" strokeWidth="14" fill="none"/>
      {total>0&&mix.map(([key,label,color],i)=>parts[i]>0&&<circle key={key} cx="80" cy="80" r="63" stroke={color} fill="none" strokeWidth={active===key?19:14}
        strokeDasharray={parts[i]+' '+total} pathLength={total} strokeDashoffset={-parts.slice(0,i).reduce((a,b)=>a+b,0)} transform="rotate(-90 80 80)" opacity={!selected||active===key?1:.32}/>)}
      <text x="80" y="76" textAnchor="middle" fill="#4a5970" fontSize="11">{mix.find(([k])=>k===active)?.[1]||'Health'}</text>
      <text x="80" y="98" textAnchor="middle" fill="#16253d" fontSize="19" fontWeight="700">{number(scores?.[active],'%')}</text>
    </svg>
    <div>{heading&&<h3>Health breakdown</h3>}<div className="weight-options">{mix.map(([key,label,color])=><button type="button" key={key} aria-pressed={key===active} style={{'--axis':color}} onClick={()=>setSelected(key===active?null:key)}>{label} · {number(scores?.[key],'%')}</button>)}</div>
    <small>{total?'Slices show weighted contributions. Select a component to see its score.':'No weighted contributions available.'}</small></div>
  </section>
}
export function Charts({row,period}){
  return <div className="v21-charts"><HealthMix scores={row.scores} weights={row.healthMix}/><TraitRadar row={row} period={period}/></div>
}
export function DailyResults({row}){
  const scores=row.scores||{}
  const extra=Object.keys(scores).filter(k=>k!=='xp'&&!visuals.some(([id])=>k===id))
  return <div className="v21-results"><Accordion title="Daily scoreboard">
    <div className="row"><small>{formatDate(row.date)}</small><strong className="m07-xp-chip"><Icon name="bolt"/>{number(scores.xp??row.xp?.daily,' XP')}</strong></div>
    <div className="m07-score-grid v21-score-grid">{[...visuals,...extra.map(k=>[k,scoreLabel(k),'progress','accent'])].map(([k,label,icon,tone])=>{
      const n=scores[k],unit=row.scoreUnits?.[k]
      return <div key={k} className="m07-score-tile" style={{'--metric-color':'var(--'+tone+')'}}>
        <span className="m07-score-label">{label}<span className="symbol"><Icon name={icon} size={17}/></span></span>
        <strong data-performance={scoreBand(k==='workStrain'&&n!=null?100-n:n).tone}>{unit==='ratio'?scoreText(k,n,unit):number(n,'%')}</strong>
        {n==null?<small>{k==='workStrain'?(row.explanation?.workStrain?.observed!=null?row.explanation.workStrain.observed+'/5 valid days · 14-day window':'Requires 5 valid days in 14 days'):'Not scored'}</small>:k==='workStrain'?<small>Lower is better</small>:null}
      </div>
    })}</div>
    </Accordion>
    <Accordion title="Health breakdown"><div className="v21-charts"><HealthMix scores={row.scores} weights={row.healthMix} heading={false}/></div></Accordion>
    <Accordion title="Daily traits"><div className="v21-charts"><TraitRadar row={row} heading={false}/></div></Accordion>
  </div>
}
