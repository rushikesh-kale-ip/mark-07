// V2 uses the authenticated REST transport. Score and money values are never recomputed here.
export function createV2Client(request) {
  const read = (module, query, signal, segments=[]) => request(module,{version:2,query,signal,segments})
  const write = (module,method,body,segments=[]) => request(module,{version:2,method,body,segments})
  async function pages(module, from, to, signal, segments=[], limit=10000) {
    if(from && to && from>to)return {items:[],version:2,from,to}
    const items=[], seen=new Set()
    let cursor, meta
    const size=5
    for(let page=0;page<Math.ceil(limit/size)+1;page++){
      const result=await read(module,{from,to,cursor,limit:size},signal,segments)
      if(!Array.isArray(result?.items)||result.version!==2)throw new Error('Unexpected V2 history response')
      meta??=result
      for(const item of result.items){
        if(!/^\d{4}-\d{2}-\d{2}$/.test(item?.date)|| (items.length&&item.date<=items.at(-1).date))throw new Error('History dates are not in ascending order')
        items.push(item)
      }
      if(items.length>limit)throw new Error('History limit exceeded. Select a smaller interval.')
      if(!result.nextCursor)return {...meta,items,nextCursor:null}
      if(seen.has(result.nextCursor)||result.nextCursor!==items.at(-1)?.date)throw new Error('Invalid history cursor')
      seen.add(result.nextCursor);cursor=result.nextCursor
    }
    throw new Error('History pagination limit exceeded')
  }
  return {
    dashboard: signal=>read('dashboard',null,signal),
    period: async (days,signal)=>{
      const result=await read('dashboard',{days},signal)
      if(result?.periodDays!==days)throw new Error('Deploy the V2.1 Apex update to enable period summaries.')
      return result
    },
    rewards: signal=>read('rewards',null,signal),
    profile: signal=>read('profile',null,signal),
    saveProfile: values=>write('profile','PUT',values),
    daily: (date,signal)=>read('daily',{date},signal),
    dayHistory: (date,signal)=>read('history',{date},signal),
    saveSection: payload=>write('daily','PUT',payload),
    completeTask: key=>write('tasks','POST',undefined,[key,'complete']),
    deleteTask: key=>write('tasks','POST',undefined,[key,'delete']),
    history: (from,to,signal)=>pages('history',from,to,signal),
    calendar: (from,to,signal)=>pages('calendar',from,to,signal),
    progress: (from,to,signal)=>pages('progress',from,to,signal),
    finance: (from,to,signal)=>from>to?Promise.resolve({items:[]}):read('finance',{from,to},signal),
    exportHistory: (signal)=>pages('backup',undefined,undefined,signal,['history'])
  }
}

export function sectionPayload(date,section,values,revision,requestId) {
  if (!Number.isInteger(revision)||revision<0)throw new Error('Reload the saved date before editing.')
  return {date,section,values:structuredClone(values),expectedRevision:revision,requestId}
}

export function mergeDashboard(legacy,v2) {
  if(!legacy?.date||!v2?.profile||!v2?.progression)throw new Error('Unexpected dashboard response')
  const mastery=v2.mastery?.items||[]
  return {...legacy,v2,progression:v2.progression,
    profile:{...legacy.profile,...v2.profile,currentStreak:v2.streak?.currentStreak},
    characterDevelopment:mastery.filter(r=>r.Scope__c==='Category').map(r=>({key:r.Subject_Key__c,xp:r.Total_XP__c,level:r.Level__c,mastery:r.Mastery__c})),
    activeSkills:(legacy.activeSkills||[]).map(s=>{
      const r=mastery.find(r=>r.Scope__c==='Skill'&&r.Subject_Key__c===s.key)
      return r?{...s,xp:r.Total_XP__c,level:r.Level__c,mastery:r.Mastery__c}:s
    })
  }
}

export const activeSkillOptions = rows => (rows||[]).filter(s=>s.Active__c===true&&s.Skill_Status__c==='Active')
  .map(s=>({key:s.External_Key__c||s.key,label:s.Name||s.name})).filter(s=>s.key&&s.label)


// The Apex API also returns 409 for DML/validation errors. Only its two
// explicit concurrency messages require reloading and rebasing the draft.
export function isSaveConflict(error) {
  return error?.status === 409 && (
    error.message === 'Stale revision; reload this date' ||
    error.message === 'requestId already used with different values'
  )
}
