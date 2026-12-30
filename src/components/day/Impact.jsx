import React,{useId,useState} from 'react'
import {axes,impacts,notes,direction} from './impact.js'
import {scoreText} from './presentation'
import {formatDate} from '../live/Common'
import './impact.css'

const marks={up:'↑',down:'↓',mid:'•',conditional:'↘?',pressure:'↑'}
const meanings={up:'Above midpoint',down:'Below midpoint',mid:'Midpoint',conditional:'May decrease after poor sleep',pressure:'Higher strain'}

export function Impact({field,value}){
  const [open,setOpen]=useState(false)
  const id=useId()
  const labels=impacts[field.key]
  if(!labels)return null
  if(labels.length===1&&labels[0].includes('·'))return <small className="impact-context">{labels[0]}</small>
  const excluded=value==='NA'
  return <span className="field-impact">
    <button type="button" className="impact-toggle" aria-expanded={open} aria-controls={id}
      aria-label={'Scoring guide for '+field.label} onClick={()=>setOpen(v=>!v)}>
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 1.7 21 7v10l-9 5.3L3 17V7Z"/><path d="m12 6 5 4-1 5-5 2-4-6Z" fill="currentColor" fillOpacity=".24"/>
      </svg>
    </button>
    <span className="impact-list" aria-live="polite">
      {excluded?<span>Not applicable · excluded</span>:labels.map(label=>{
        const d=direction(field,value,label)
        return <span key={label+d} data-dir={d}>{d&&<b aria-label={meanings[d]}>{marks[d]} </b>}{label}</span>
      })}
    </span>
    <span hidden={!open} id={id} className="impact-note">
      {excluded?'This choice is excluded.':notes[field.key]||'These labels show where this input is used.'}
      {' '}Arrows compare your choice with the middle rating. A dot marks the midpoint. Other effects depend on context.
    </span>
  </span>
}

const point=(i,r)=>[150+Math.sin(i*Math.PI/3)*r,119-Math.cos(i*Math.PI/3)*r]
const polygon=r=>axes.map((_,i)=>point(i,r).join(',')).join(' ')
export function TraitRadar({row,links=[],pending=false,period,heading=true}){
  const [selected,setSelected]=useState(null)
  const uid='trait'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const values=axes.map(([key])=>{
    const raw=row?.scores?.[key]
    const max=row?.scoreUnits?.[key]==='ratio'?1:100
    return Number.isFinite(raw)&&raw>=0&&raw<=max?raw/max:null
  })
  const complete=values.every(n=>n!==null)
  const active=i=>selected===null?links.includes(axes[i][1]):selected===i
  return <section className="trait-radar" aria-label="Daily traits">
    <div className="trait-head">{heading&&<strong>{period?"Development traits":"Daily traits"}</strong>}
      <small>{row?.source==='sample'?'Sample · ':''}{period|| (row?formatDate(row.date):'Awaiting scores')}</small>
    </div>
    <div className="trait-body">
      <svg viewBox="0 0 300 238" role="img" aria-label="Six scores. Values are listed beside the chart.">
        <defs><linearGradient id={uid} x2="1" y2="1"><stop stopColor="#15caaa"/><stop offset="1" stopColor="#7059ef"/></linearGradient></defs>
        {[1,.75,.5,.25].map(n=><polygon key={n} points={polygon(n*89)} fill="#edf3ff" fillOpacity=".45" stroke="#c8d7ea"/>)}
        {axes.map(([,name,color],i)=>{
          const [x,y]=point(i,89),[tx,ty]=point(i,109)
          return <g key={name}><line x1="150" y1="119" x2={x} y2={y} stroke={active(i)?color:'#c1d1e6'} strokeWidth={active(i)?2:1}/>
            <text x={tx} y={ty+4} fill={active(i)?color:'#344761'} fontSize="12" textAnchor="middle" fontWeight={active(i)?750:550}>{name}</text></g>
        })}
        {complete&&<polygon className="trait-shape" points={values.map((v,i)=>point(i,v*89).join(',')).join(' ')} fill={'url(#'+uid+')'} fillOpacity=".36" stroke="#4669ca" strokeWidth="2"/>}
        {values.map((v,i)=>{
          if(v===null)return null
          const [x,y]=point(i,v*89)
          return <circle key={i} cx={x} cy={y} r={active(i)?7:4.5} fill={axes[i][2]} stroke="white" strokeWidth="2"/>
        })}
      </svg>
      <div className="trait-buttons">{axes.map(([key,name,color],i)=>
        <button key={key} type="button" style={{'--axis':color}} data-linked={active(i)} aria-pressed={selected===i}
          onClick={()=>setSelected(selected===i?null:i)}>
          <span>{name}</span><strong>{values[i]===null?'—':scoreText(key,row.scores[key],row.scoreUnits?.[key])}</strong>
        </button>)}</div>
    </div>
    <small aria-live="polite">{selected!==null?axes[selected][1]+' · '+axes[selected][3]:pending?'Highlights follow your input. Scores are pending.':'Select a trait to see its inputs.'}</small>
  </section>
}

// Fixed weights from the scoring guide. These are not today's results.
const weights=[['Sleep',30,0,'#7351bd'],['Nutrition',30,30,'#067c61'],['Activity',30,60,'#2365be'],['Personal care',10,90,'#b05416']]
export function HealthWeights(){
  const [selected,setSelected]=useState(null)
  return <section className="health-weights">
    <svg viewBox="0 0 128 128" aria-hidden="true">
      {weights.map(([name,amount,start,color],i)=><circle key={name} cx="64" cy="64" r="52" fill="none" stroke={color}
        pathLength="100" strokeDasharray={(amount-0.6)+' 100'} strokeDashoffset={-start} transform="rotate(-90 64 64)"
        strokeWidth={i===selected?19:13} opacity={selected===null||i===selected?1:0.35}/>)}
      <text x="64" y="70" textAnchor="middle" fill="#203754" fontSize="19" fontWeight="700">{selected===null?'100':weights[selected][1]}%</text>
    </svg>
    <div><strong>Health score weights</strong>
      <div className="weight-options">{weights.map(([name,amount,,color],i)=>
        <button key={name} type="button" aria-pressed={selected===i} style={{'--axis':color}}
          onClick={()=>setSelected(selected===i?null:i)}>{name} · {amount}%</button>)}</div>
      <small>Formula weights for a complete day</small>
    </div>
  </section>
}
