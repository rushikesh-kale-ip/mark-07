// Presentation only: trim unobserved edges, preserve elapsed dates and gaps.
export const dayMs=86400000
export function recordedDomain(rows,paths,getValue) {
  const observed=rows.filter(row=>paths.some(path=>Number.isFinite(getValue(row,path))))
  if(!observed.length)return null
  const start=Date.parse(observed[0].date),end=Date.parse(observed.at(-1).date)
  return {rows:observed,start,end}
}
export function position(date,domain,width,padding=14) {
  return domain.start===domain.end?width/2:padding+(width-2*padding)*(Date.parse(date)-domain.start)/(domain.end-domain.start)
}

// Align sleep times to the same overnight cycle without changing stored values.
export function sleepPlotHour(hour, path){
  if(!Number.isFinite(hour))return hour
  const clock=((hour%24)+24)%24
  if(path==='series.bedtime')return clock<12?clock+24:clock
  return clock
}
