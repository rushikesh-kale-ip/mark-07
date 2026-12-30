import React from 'react'
import Icon from '../common/Icon'
import Accordion,{AccordionGroup} from '../common/Accordion'
import {activityVisual} from '../common/visualLanguage'
import {ScoreList, number} from './Common'
import {groups, ratings, decodeFeeling} from './recordModel'
import {readableConfigName} from './viewModel'

// Retain read-only access to pre-V2 records, but not superseded routes.
function HistorySection({title,icon,tone,children}){
  return <Accordion title={title} section={tone} icon={icon} tone={{reflection:'purple',health:'green',scores:'life',tasks:'execution'}[tone]||'accent'}>{children}</Accordion>
}
function HistoryValues({items}){
  return <div className="m07-history-values">{items.map(([label,value,icon,tone],i)=><div key={label+'-'+i} className="m07-history-value"><span className="m07-icon-label">{icon&&<Icon name={icon} size={17}/>} {label}</span><strong data-tone={tone}>{value}</strong></div>)}</div>
}
export function RecordedDay({d}){
  const inputs=d.inputs||{}
  const feeling=decodeFeeling(inputs.feeling)
  const ratingItems=ratings.filter(([k])=>inputs.ratings?.[k]!=null).map(([k,label,negative])=>{
    const value=inputs.ratings[k],quality=negative?6-value:value
    return [label,value+'/5',activityVisual(k,'rating').icon,quality>=4?'good':quality<=2?'bad':'mid']
  })
  return <AccordionGroup>
    <HistorySection title="Reflection" icon="journal" tone="reflection">
      <div className="m07-history-mode"><strong>{feeling.mode||'No day mode recorded'}</strong>{feeling.friction.map(v=><span key={v}>{v}</span>)}</div>
      {feeling.legacy&&<p>{feeling.legacy}</p>}
      <div className="m07-history-notes"><div><h4>How was the day?</h4><p>{inputs.thoughts||'No thoughts recorded.'}</p></div><div><h4>What’s next?</h4><p>{inputs.journal||'No journal entry.'}</p></div></div>
      {!!inputs.tags?.length&&<div className="m07-history-mode">{inputs.tags.map(k=><span key={k}>{readableConfigName(k,d.configuration?.items)}</span>)}</div>}
      <details><summary>Life in control & emotional ratings</summary><HistoryValues items={[[ 'Full effort',inputs.effort||'—','shield'],['Expected result',inputs.expected||'—','target'],['Response',inputs.response||'—','brain'],['Time in thoughts',number(inputs.thoughtMinutes,' min'),'clock'],...ratingItems]}/></details>
    </HistorySection>
    <HistorySection title="Health & daily activities" icon="health" tone="health">
      <HistoryValues items={[[ 'Sleep duration',number(inputs.sleepHours,' h'),'moon']]}/>
      <div className="m07-history-groups">{groups.map(([title,,items])=><details key={title}><summary>{title}</summary><HistoryValues items={items.map(([k,label])=>[label,inputs.exempt?.includes(k)?'N/A':number(inputs.actions?.[k],'%'),activityVisual(k).icon,inputs.actions?.[k]===100?'good':inputs.actions?.[k]===0?'bad':inputs.actions?.[k]===50?'mid':undefined])}/></details>)}</div>
      {!!Object.keys(inputs.practice||{}).length&&<details><summary>Skill practice</summary><HistoryValues items={Object.entries(inputs.practice).map(([key,v])=>[readableConfigName(key,d.configuration?.items),number(v,' min'),'skills'])}/></details>}
    </HistorySection>
    <HistorySection title="Daily scores" icon="rewards" tone="scores"><strong className="m07-xp-chip"><Icon name="bolt"/>{number(d.scores?.xp,' XP')}</strong><ScoreList scores={d.scores?.scores} showMeters={false}/></HistorySection>
    {!!d.completedTasks?.length&&<HistorySection title="Tasks on the day" icon="tasks" tone="tasks"><HistoryValues items={d.completedTasks.map(t=>[t.name,t.completed?'Completed':'Not completed','tasks',t.completed?'good':'mid'])}/></HistorySection>}
  </AccordionGroup>
}
