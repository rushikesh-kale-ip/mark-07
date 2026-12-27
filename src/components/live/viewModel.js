// Presentation filters; do not change Salesforce records or scoring.
export const activeSkillsOnly = skills => (skills || []).filter(s => s.Active__c === true && s.Skill_Status__c === 'Active')
export function visibleTasks(tasks, date, priority, hidden = new Set(), today = null) {
  return (tasks || []).filter(t => !hidden.has(t.key || t.External_Key__c) && (!date || (date===today ? !t.Due_Date__c || t.Due_Date__c<=today : t.Due_Date__c === date)) && (priority === 'All' || t.Priority__c === priority))
    .sort((a,b) => (a.Priority__c || '').localeCompare(b.Priority__c || '') || (a.Due_Date__c || '9999').localeCompare(b.Due_Date__c || '9999'))
}

// Friendly fallback for legacy external keys when configuration is no longer available.
export function readableConfigName(key, rows=[]) {
  const item=rows.find(x=>(x.key||x.External_Key__c)===key)
  if(item?.Name||item?.name||item?.label)return item.Name||item.name||item.label
  const suffix=String(key||'').replace(/^.*-(?:tag|skill)-/i,'').replace(/[-_]+/g,' ').trim()
  return suffix?suffix[0].toUpperCase()+suffix.slice(1):'Unnamed'
}
// Preserve zero, de-duplicate dates and do not interpolate unrecorded days.
export function trendModel(points,from,to) {
  const unique=new Map()
  for(const p of points||[])if(/^\d{4}-\d{2}-\d{2}$/.test(p.date||'') && Number.isFinite(Date.parse(p.date)) && (!from||p.date>=from) && (!to||p.date<=to) && typeof p.value==='number' && Number.isFinite(p.value) && p.value>=0)unique.set(p.date,p.value)
  const clean=[...unique].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}))
  const segments=[]
  for(const p of clean){
    const group=segments.at(-1)
    if(group&&Date.parse(p.date)-Date.parse(group.at(-1).date)===86400000)group.push(p)
    else segments.push([p])
  }
  return {clean,segments,average:clean.length?clean.reduce((n,p)=>n+p.value,0)/clean.length:null,change:clean.length>1?clean.at(-1).value-clean[0].value:null}
}
