export function saveSection(previous,date,section,values){
  const inputs={...previous?.inputs,[section.id]:structuredClone(values)}
  return {date,inputs,version:2,source:'preview',scores:{},series:{},achievements:previous?.achievements||[],completedTasks:previous?.completedTasks||[]}
}

export function updateHistory(rows,date,section,values){
  const current=rows.find(r=>r.date===date)
  const next=saveSection(current,date,section,values)
  const changedSavings=section.id==='finance'&&current?.inputs.finance?.saved!==values.saved
  const others=rows.filter(r=>r.date!==date).map(row=>{
    if(!changedSavings)return row
    // An allocation may span earlier dates. Hide stale figures until the server responds.
    const series={...row.series},scores={...row.scores}
    delete series.balance
    delete series.allocated
    delete scores.economic
    delete scores.life
    return {...row,series,scores}
  })
  return [...others,next].sort((a,b)=>a.date.localeCompare(b.date))
}
