import React,{useState} from 'react'
import {formatDate,number} from '../live/Common'

function unit(path){
  const [group,k]=path.split('.')
  if(k==='xp')return 'XP'
  if(['actualBalance','saved','allocated','balance'].includes(k))return '₹'
  if(['bedtime','wakeTime'].includes(k))return 'Time'
  if(group==='scores'||['effort','outcome'].includes(k))return '%'
  return ['thoughts','negative'].includes(k)?'Points':'Rating'
}
function value(row,path){
  const [group,k]=path.split('.')
  return (row.inputs?.[group]??row[group])?.[k]
}
function show(row,path){
  const raw=value(row,path),u=unit(path)
  if(!Number.isFinite(raw))return raw==='NA'?'N/A':'—'
  if(u==='Time')return row.inputs.health[path.split('.')[1]]
  if(u==='₹')return '₹'+raw.toLocaleString('en-IN')
  return number(raw,{'Rating':' / 5','Points':' pts','XP':' XP','%':'%'}[u])
}
const day=86400000
// Separate axes for incompatible units. All panels share one date cursor.
function Plot({rows,defs,selected,onSelect,from,to,type}){
  const nums=rows.flatMap(r=>defs.map(d=>value(r,d[1]))).filter(Number.isFinite)
  if(!nums.length)return <small>{type} · No recorded values</small>
  const fixed={'%':100,Rating:5}
  const min=['Time','₹'].includes(type)?Math.min(...nums):0
  const max=fixed[type]??Math.max(...nums)
  const start=Date.parse(from),span=Date.parse(to)-start
  const x=r=>12+576*(Date.parse(r.date)-start)/(span||1)
  const y=n=>max===min?80:148-132*(n-min)/(max-min)
  function scrub(e){
    const rect=e.currentTarget.getBoundingClientRect()
    const px=(e.clientX-rect.left)*600/rect.width
    onSelect(rows.reduce((a,b)=>Math.abs(x(a)-px)<Math.abs(x(b)-px)?a:b).date)
  }
  const tick=n=>type==='Time'?String(Math.floor(n)%24).padStart(2,'0')+':'+String(Math.floor(n*60+.001)%60).padStart(2,'0'):type==='₹'?'₹'+n.toLocaleString('en-IN',{notation:'compact'}):number(n,type==='%'?'%':'')
  return <div className="v21-plot">
    <div className="v21-readout">{defs.map(([name,path,color])=><span key={path} style={{color}}>{name} <b>{show(selected,path)}</b></span>)}</div>
    <div className="v21-axis"><div>{max!==min&&<small>{tick(max)}</small>}<small>{tick((min+max)/2)}</small>{max!==min&&<small>{tick(min)}</small>}</div>
    <svg viewBox="0 0 600 164" preserveAspectRatio="none" role="img" aria-label={type+' over time'} onPointerMove={scrub} onPointerDown={scrub}>
      {[16,82,148].map(n=><path key={n} d={'M12 '+n+'H588'} stroke="#dce5f1" strokeDasharray="4 4"/>)}
      <path d={'M'+x(selected)+' 4V159'} stroke="#8594ad" strokeDasharray="3 3"/>
      {defs.map(([,path,color])=>{
        const pts=rows.filter(r=>Number.isFinite(value(r,path)))
        const d=pts.map((r,i)=>(i&&Date.parse(r.date)-Date.parse(pts[i-1].date)===day?'L':'M')+x(r)+' '+y(value(r,path))).join(' ')
        return <g key={path}><path className="v21-trace" pathLength="1" d={d} stroke={color} strokeWidth="2.6" fill="none" vectorEffect="non-scaling-stroke"/>
        {pts.map(r=><circle key={r.date} cx={x(r)} cy={y(value(r,path))} r={r===selected?5:2.8} fill={color} stroke="white" strokeWidth="1"/>)}</g>
      })}
    </svg></div>
  </div>
}
export default function Trend({rows,definitions,from,to,focus}){
  const paths=definitions.map(d=>d[1])
  const [chosen,setChosen]=useState(paths.includes('scores.'+focus)?['scores.'+focus]:paths)
  const [date,setDate]=useState('')
  const selected=rows.find(r=>r.date===date)||rows.at(-1)
  const active=definitions.filter(d=>chosen.includes(d[1]))
  const kinds=[...new Set(active.map(d=>unit(d[1])))]
  return <section className="v21-trend">
    <div className="v21-switches" role="group" aria-label="Visible parameters">
      {paths.length>1&&<button type="button" onClick={()=>setChosen(paths)} aria-pressed={paths.length===chosen.length}>All</button>}
      {definitions.map(([name,path,color])=><button type="button" key={path} style={{'--line':color}} aria-pressed={chosen.includes(path)}
        onClick={()=>setChosen(prev=>prev.includes(path)?prev.length===1?prev:prev.filter(p=>p!==path):[...prev,path])}>{name}</button>)}
    </div>
    {selected?<><div className="v21-cursor"><strong>{formatDate(selected.date)}</strong><input aria-label="Inspect recorded date" type="range" min="0" max={rows.length-1} disabled={rows.length===1} value={rows.indexOf(selected)} onChange={e=>setDate(rows[e.target.value].date)}/></div>
      {kinds.map(type=><Plot key={type} rows={rows} type={type} defs={active.filter(d=>unit(d[1])===type)} selected={selected} onSelect={setDate} from={from} to={to}/>)}
      <div className="row"><small>{formatDate(from)}</small><small>{formatDate(to)}</small></div>
      <details><summary>Daily values</summary><div className="day-money"><table><thead><tr><th>Date</th>{active.map(([name,path])=><th key={path}>{name}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.date}><td>{formatDate(r.date)}</td>{active.map(([,path])=><td key={path}>{show(r,path)}</td>)}</tr>)}</tbody></table></div></details>
    </>:<p>No records in this period.</p>}
  </section>
}
