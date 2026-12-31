export function restorePlan(file,owner){
  const history=file?.history??file,entities=file?.entities??{}
  if(!owner||file?.version!==2||history.version!==2||history.profile?.profileKey!==owner||
    (file.history&&file.profileKey!==owner)||!Array.isArray(history.items)||history.nextCursor!=null)
    throw Error('Select a complete V2 export from this profile.')
  const rows=[],keys=new Set()
  function include(kind,key,item){
    if(!key||keys.has(kind+'|'+key))throw Error('Missing or duplicate '+kind+' key')
    keys.add(kind+'|'+key);rows.push({kind,key,item})
  }
  for(const kind of ['config','phases','knowledge','actions','tasks']){
    const source=entities[kind]||[]
    if(!Array.isArray(source))throw Error('Invalid '+kind)
    const ordered=kind==='phases'?[...source].sort((a,b)=>Number(!!a.parentKey)-Number(!!b.parentKey)):source
    for(const item of ordered)include(kind,item.External_Key__c,item)
  }
  for(const item of [...history.items].sort((a,b)=>a.date.localeCompare(b.date))){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(item.date)||(item.externalKey!==owner+'-history-'+item.date&&!(owner.length>81&&/^m07-[a-f0-9]{64}$/.test(item.externalKey)))||
        !item.inputs||typeof item.inputs!=='object'||Array.isArray(item.inputs))throw Error('Invalid history day')
    include('history',item.date,item)
  }
  for(const plan of entities.plans||[])include('plan',plan.External_Key__c,plan)
  for(const n of entities.notes||[]){
    if(!/^[a-f0-9]{32}$/.test(n.key)||typeof n.title!=='string'||typeof n.text!=='string')throw Error('Invalid note')
    include('note',n.key,n)
  }
  if(!rows.length)throw Error('No restorable rows found.')
  return rows
}
