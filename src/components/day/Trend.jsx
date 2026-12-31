import {Review} from '../pages/Studio'
import React,{useState,useRef,useEffect} from 'react'
import {formatTime,formatChartHour} from '../common/timeDisplay.js'
import {formatDate,number} from '../live/Common'
import {recordedDomain,position,dayMs,sleepPlotHour} from './plotDomain'

function unit(path){
  const [group,k]=path.split('.')
  if(k==='xp'||group==='skillXP')return 'XP'
  if(['actualBalance','saved','allocated','balance'].includes(k))return '₹'
  if(['bedtime','wakeTime'].includes(k))return 'Time'
  if(group==='scores'||k==='goalProgress'||['effort','outcome'].includes(k))return '%'
  return ['thoughts','negative'].includes(k)?'Points':'Rating'
}
const value=(row,path)=>{
  const [group,k]=path.split('.')
  return (row.inputs?.[group]??row[group])?.[k]
}
function show(row,path){
  const raw=value(row,path),u=unit(path)
  if(!Number.isFinite(raw))return raw==='NA'?'N/A':'—'
  if(u==='Time'){const time=row.inputs?.health?.[path.split('.')[1]];return time?formatTime(time):formatChartHour(raw)}
  if(u==='₹')return '₹'+raw.toLocaleString('en-IN')
  return number(raw,{'Rating':' / 5','Points':' pts','XP':' XP','%':'%'}[u])
}
const shortDate=date=>new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})
function Plot({rows,domain,defs,selected,onSelect,type}){
  const ref=useRef(null)
  const [width,setWidth]=useState(600)
  const plotted=(row,path)=>type==='Time'?sleepPlotHour(value(row,path),path):value(row,path)
  const nums=rows.flatMap(r=>defs.map(d=>plotted(r,d[1]))).filter(Number.isFinite)
  useEffect(()=>{
    const el=ref.current
    if(!el)return
    const update=()=>setWidth(Math.max(160,el.clientWidth))
    update()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(update);observer.observe(el)
    return ()=>observer.disconnect()
  },[nums.length>0])
  const min=['Time','₹'].includes(type)?Math.min(...nums):Math.min(0,...nums)
  const max=Math.max(type==='%'?100:type==='Rating'?5:min,...nums)
  const h=184,top=16,bottom=148
  const x=r=>position(r.date,domain,width,12)
  const y=n=>max===min?(top+bottom)/2:type==='Time'?top+(bottom-top)*(n-min)/(max-min):bottom-(bottom-top)*(n-min)/(max-min)
  function scrub(e){
    const rect=e.currentTarget.getBoundingClientRect()
    const px=e.clientX-rect.left
    onSelect(domain.rows.reduce((a,b)=>Math.abs(x(a)-px)<Math.abs(x(b)-px)?a:b).date)
  }
  const tick=n=>type==='Time'?formatChartHour(n):type==='₹'?'₹'+n.toLocaleString('en-IN',{notation:'compact'}):number(n,type==='%'?'%':'')
  const ticks=type==='Rating'?[5,4,3,2,1,0]:max===min?[max]:[max,(min+max)/2,min]
  const tickRows=domain.rows.filter((r,i)=>i===0||i===domain.rows.length-1||(width>450&&i===Math.floor(domain.rows.length/2)&&x(r)-x(domain.rows[0])>75&&x(domain.rows.at(-1))-x(r)>75))
  return <div className="v21-plot">
    <div className="v22-plot-title"><strong>{type==='%'?'Score (%)':type==='₹'?'Amount (₹)':type==='Time'?'Time of day':type}</strong><small>{formatDate(selected.date)}</small></div>
    <div className="v21-readout">{defs.map(([name,path,color])=><span key={path} style={{'--line':color}}>{name} <b>{show(selected,path)}</b></span>)}</div>
    {!nums.length?<p className="v22-empty-plot">No recorded {type.toLowerCase()} values</p>:<div className="v22-chart-grid"><div className="v22-y-labels">{ticks.map(n=><small key={n} style={{top:y(n)}}>{tick(n)}</small>)}</div>
      <div ref={ref} className="v22-chart-canvas">
        <svg viewBox={'0 0 '+width+' '+h} role="img" aria-label={type+' over recorded dates'} onPointerMove={e=>{if(e.pointerType==='mouse')scrub(e)}} onPointerDown={scrub}>
          {ticks.map(n=><path key={n} d={'M12 '+y(n)+'H'+(width-12)} stroke="#dce5f1" strokeDasharray="4 4"/>)}
          <path d={'M'+x(selected)+' 4V'+bottom} stroke="#8594ad" strokeDasharray="3 3"/>
          {defs.map(([,path,color])=>{
            const pts=rows.filter(r=>Number.isFinite(value(r,path)))
            const d=pts.map((r,i)=>(i&&Date.parse(r.date)-Date.parse(pts[i-1].date)===dayMs?'L':'M')+x(r)+' '+y(plotted(r,path))).join(' ')
            return <g key={path}><path className="v21-trace" pathLength="1" d={d} stroke={color} strokeWidth="2.5" fill="none" vectorEffect="non-scaling-stroke"/>
              {pts.map(r=><circle key={r.date} cx={x(r)} cy={y(plotted(r,path))} r={r.date===selected.date?5:3.2} fill={color} stroke="white" strokeWidth="1.5"/>)}</g>
          })}
          {tickRows.map((r,i)=><text key={r.date} x={x(r)} y="171" textAnchor={domain.rows.length===1?'middle':i===0?'start':i===tickRows.length-1?'end':'middle'} fill="#42536d" fontSize="11">{shortDate(r.date)}</text>)}
        </svg>
      </div>
    </div>}
  </div>
}
export default function Trend({rows,definitions,from,to,focus,controls}){
  const paths=definitions.map(d=>d[1])
  const [chosen,setChosen]=useState(paths.includes('scores.'+focus)?['scores.'+focus]:paths.includes('series.'+focus)?['series.'+focus]:paths)
  const [date,setDate]=useState('')
  const active=definitions.filter(d=>chosen.includes(d[1]))
  const domain=recordedDomain(rows,active.map(d=>d[1]),value)
  const selected=domain?.rows.find(r=>r.date===date)||domain?.rows.at(-1)
  const kinds=[...new Set(active.map(d=>unit(d[1])))]
  return <div className="v22-graph-layout">
    <aside className="v22-graph-controls">
      {controls}
      <details className="v22-parameter-panel" open><summary>Chart parameters <small>{active.length}/{paths.length}</small></summary>
        <div className="v21-switches" role="group" aria-label="Visible parameters">
          {paths.length>1&&<button type="button" onClick={()=>setChosen(paths)} aria-pressed={paths.length===chosen.length}>All parameters</button>}
          {definitions.map(([name,path,color])=><button type="button" key={path} style={{'--line':color}} aria-pressed={chosen.includes(path)}
            onClick={()=>setChosen(prev=>prev.includes(path)?prev.length===1?prev:prev.filter(p=>p!==path):[...prev,path])}>{name}</button>)}
        </div>
      </details>
    </aside>
    <section className="v21-trend">
      {selected?<><div className="v21-cursor"><div><small>Inspect recorded date</small><strong>{formatDate(selected.date)}</strong></div><input aria-label="Inspect recorded date" type="range" min="0" max={domain.rows.length-1} disabled={domain.rows.length===1} value={domain.rows.indexOf(selected)} onChange={e=>setDate(domain.rows[Number(e.target.value)].date)}/></div>
        {selected.aiSummary&&<details><summary>AI summary · {formatDate(selected.date)}</summary><Review text={selected.aiSummary}/></details>}
        {kinds.map(type=><Plot key={type} rows={rows} domain={domain} type={type} defs={active.filter(d=>unit(d[1])===type)} selected={selected} onSelect={setDate}/>)}
        <small>{domain.rows.length} plotted {domain.rows.length===1?'day':'days'} · Selected period {formatDate(from)} – {formatDate(to)} · Missing days are not connected.</small>
        <details><summary>Daily values</summary><div className="day-money"><table><thead><tr><th>Date</th>{active.map(([name,path])=><th key={path}>{name}</th>)}</tr></thead><tbody>{domain.rows.map(r=><tr key={r.date}><td>{formatDate(r.date)}</td>{active.map(([,path])=><td key={path}>{show(r,path)}</td>)}</tr>)}</tbody></table></div></details>
      </>:<div className="v22-empty-plot"><h3>No recorded values</h3><p>Try another parameter or a longer period.</p></div>}
    </section>
  </div>
}
