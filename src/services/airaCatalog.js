import {draftKinds,draftFields,noteTypes} from './novaProtocol.js'
import {localDay} from '../components/dashboard/dates.js'
const defs={
  plan:{module:'plans',read:'plans',save:'planSave',remove:'planDelete',map:{title:'Name',due:'Due_Date__c'}},
  goal:{module:'actions',read:'actions',save:'actionSave',remove:'actionDelete',type:'Goal',map:{title:'Name',details:'Details__c',due:'Due_Date__c',status:'Status__c'}},
  problem:{module:'actions',read:'actions',save:'actionSave',remove:'actionDelete',type:'Problem',map:{title:'Name',details:'Details__c',due:'Due_Date__c',status:'Status__c'}},
  task:{module:'tasks',read:'tasks',save:'taskSave',remove:'taskDelete',map:{title:'Name',details:'Details__c',due:'Due_Date__c',status:'Status__c',priority:'Priority__c',type:'Type__c',obstacle:'Obstacle__c'}},
  skill:{module:'skills',read:'skills',save:'skillSave',map:{title:'Name',category:'Category__c',status:'Skill_Status__c'}},
  note:{module:'knowledge',read:'knowledge',save:'knowledgeSave',remove:'knowledgeDelete',map:{title:'Name',details:'Content__c',type:'Type__c',source:'Source_URL__c'}},
  notepad:{module:'notepad',map:{title:'title',details:'text'}}
}
export const catalogLabels={goal:'Goal',problem:'Problem',plan:'Plan',note:'Knowledge note',task:'Task',skill:'Skill',notepad:'Notepad'}
export const choices={status:['Open','In Progress','Blocked','Completed'],priority:['P1','P2'],category:['CAREER','CREATIVITY','PERSONALITY','HEALTH','SPIRITUALITY'],skillStatus:['Active','Future','Conquered'],skillPriority:['1','2','3','4','5'],taskType:['Task','Long Term Task'],noteType:noteTypes}
const key=r=>r?.key||r?.External_Key__c
const title=r=>r?.Name||r?.title||r?.name||''
export function optionsFor(kind,field){
  if(field==='status')return kind==='skill'?choices.skillStatus:kind==='task'?choices.status.slice(0,3):choices.status
  if(field==='priority')return kind==='skill'?choices.skillPriority:choices.priority
  if(field==='type')return kind==='task'?choices.taskType:choices.noteType
  if(field==='category')return choices.category
  return null
}
const defaults={goal:{status:'Open'},problem:{status:'Open'},task:{status:'Open',priority:'P2',type:'Task'},skill:{category:'CAREER',status:'Active',priority:'1'},note:{type:'Sticky Note'}}
export function makeDraft(kind,fields={},row=null){
  if(!draftKinds.includes(kind))throw Error('Unsupported record type.')
  return {kind,fields:{...(row?fieldsFrom(kind,row):defaults[kind]),...fields},row,operation:row?'update':'create'}
}
function json(s,fallback){try{return JSON.parse(s)||fallback}catch{return fallback}}
function fieldsFrom(kind,row){
  const f=Object.fromEntries(Object.entries(defs[kind].map).map(([k,v])=>[k,String(row[v]??defaults[kind]?.[k]??'')]))
  if(kind==='note')f.tags=json(row.Tags_JSON__c,[]).join(', ')
  if(kind==='skill')f.priority=String(json(row.Settings_JSON__c,{}).priority??1)
  return f
}
// Show exactly the proposed create values or changed update values, including explicit clears.
export function reviewEntries(d){
  const original=d.row&&d.operation==='update'?fieldsFrom(d.kind,d.row):null
  return draftFields[d.kind].filter(k=>k!=='title'&&(original?(d.fields[k]??'')!==(original[k]??''):String(d.fields[k]??'').trim())).map(k=>({key:k,value:String(d.fields[k]??''),...(original?{previous:String(original[k]??'')}:{})}))
}
export function missing(d){
  if(!d.fields.title?.trim())return 'title'
  if(d.kind==='skill'&&(!d.fields.category||!d.fields.status||!d.fields.priority))return !d.fields.category?'category':!d.fields.status?'status':'priority'
  if(d.kind==='task'&&(!d.fields.type||!d.fields.priority||!d.fields.status))return !d.fields.type?'type':!d.fields.priority?'priority':'status'
  if(d.kind==='note'&&!d.fields.type)return 'type'
  if(d.kind==='plan'&&!d.fields.due)return 'due'
  if(d.kind==='note'&&!d.fields.details?.trim())return 'details'
  return null
}
export function valuesFor(d,today){
  const f=d.fields,def=defs[d.kind]
  if(!def||missing(d))throw Error('Complete the required fields.')
  for(const [k,v] of Object.entries(f)){
    const options=optionsFor(d.kind,k)
    const max=k==='title'?80:k==='source'?255:k==='tags'?2000:k==='obstacle'?4096:k==='details'?(d.kind==='notepad'?131072:d.kind==='note'?32768:8192):80
    if(!draftFields[d.kind].includes(k)||typeof v!=='string'||v.length>max||options&&v&&!options.includes(v))throw Error('Invalid '+k+'.')
  }
  if(f.due&&(!localDay(f.due)||d.kind==='plan'&&(!today||f.due<=today)))throw Error('Plans need a valid future date.')
  if(f.source){let u;try{u=new URL(f.source)}catch{}if(!u||!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Invalid source URL.')}
  if(d.kind==='notepad')return {title:f.title.trim(),text:f.details||''}
  const v={}
  for(const [k,apiField] of Object.entries(def.map))if(Object.hasOwn(f,k))v[apiField]=k==='title'?f[k].trim():f[k]||null
  if(!d.row){if(def.type)v.Type__c=def.type;if(['goal','problem','note','skill'].includes(d.kind))v.Active__c=true}
  if(d.kind==='note'&&Object.hasOwn(f,'tags'))v.Tags_JSON__c=JSON.stringify([...new Set(f.tags.split(',').map(s=>s.trim()).filter(Boolean))])
  if(d.kind==='skill')v.Settings_JSON__c=JSON.stringify({...json(d.row?.Settings_JSON__c,{}),priority:Number(f.priority||1)})
  return v
}
export async function findRows(api,notes,kind,query='',signal){
  if(!defs[kind])throw Error('Unsupported record.')
  if(kind==='notepad'){
    const result=await notes.page(query,null,signal,true)
    return (result.items||[]).slice(0,30).map(r=>({...r,displayTitle:title(r)}))
  }
  const def=defs[kind],rows=await api[def.read](signal)
  return rows.filter(r=>key(r)&&(!def.type||r.Type__c===def.type)&&(!query||title(r).toLowerCase().includes(query.toLowerCase()))).slice(0,50).map(r=>({...r,displayTitle:title(r)}))
}
export async function selectRow(notes,kind,row){return kind==='notepad'?notes.open(key(row)):row}
export async function commitCatalog(api,notes,d,today){
  const def=defs[d.kind],id=key(d.row)
  if(!def||d.row&&!id)throw Error('Choose an existing record first.')
  if(d.operation==='delete'&&!id)throw Error('Choose a record to delete.')
  if(d.kind==='notepad'){
    if(d.operation==='delete'){await notes.remove({key:id,revision:d.row.revision});return}
    const v=valuesFor(d,today),out=await notes.save({...v,key:id,revision:d.row?.revision})
    if(!key(out)||!Number.isInteger(out.revision)||d.row&&out.revision<=d.row.revision)throw Error('Notepad did not confirm the save.')
    return out
  }
  // Re-read the target to reject stale drafts. No model-generated IDs are accepted.
  if(id){
    const current=(await api[def.read]()).find(r=>key(r)===id)
    if(!current||JSON.stringify(fieldsFrom(d.kind,current))!==JSON.stringify(fieldsFrom(d.kind,d.row))||current.Active__c!==d.row.Active__c)throw Error('Record changed. Reopen it before saving.')
  }
  if(d.operation==='delete'){
    if(!def.remove)throw Error('Skill deletion is not supported; change its status in Skills.')
    await api[def.remove](id)
    if((await api[def.read]()).some(r=>key(r)===id&&r.Active__c!==false))throw Error('Deletion not confirmed. Check the list.')
    return
  }
  let v=valuesFor(d,today)
  if(id){const before=valuesFor({...d,fields:fieldsFrom(d.kind,d.row)},d.kind==='plan'?'1900-01-01':today);v=Object.fromEntries(Object.entries(v).filter(([k,val])=>val!==before[k]));if(!Object.keys(v).length)throw Error('No changes to save.')}
  const out=await api[def.save](id||null,v)
  if(!key(out)||id&&key(out)!==id||Object.entries(v).some(([k,val])=>(out[k]??null)!==(val??null)))throw Error('Salesforce did not confirm the requested values. Check the list before retrying.')
  return out
}
