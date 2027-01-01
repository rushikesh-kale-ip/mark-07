import {sections,fieldsFor,editField} from '../components/day/fields.js'
import {sectionScores,scoreLabel} from '../components/day/presentation.js'
import {localDay} from '../components/dashboard/dates.js'
import {editable} from '../components/day/window.js'
import {sectionPayload} from './v2Client.js'
import {prepareAction,actionPayload,confirmSaved,targetSlot} from './jarvisActions.js'
import {draftKinds,draftFields,noteTypes,dailyFieldOptions,analysisScopes,validateIntent,modelChoices} from './novaProtocol.js'
export const labels={goal:'Goal',problem:'Problem',plan:'Plan',note:'Note',daily:'Daily record',analysis:'Analysis'}
export const statuses=['Open','In Progress','Blocked','Completed']
export const prefsKey='mark07:nova-settings'
export function normalizePrefs(p={}){
  return {language:['en','hi','mr'].includes(p.language)?p.language:'en',model:Object.hasOwn(modelChoices,p.model)?p.model:'default',voiceName:typeof p.voiceName==='string'?p.voiceName.slice(0,200):'',rate:Number.isFinite(p.rate)?Math.max(.7,Math.min(1.3,p.rate)):1,pitch:Number.isFinite(p.pitch)?Math.max(.7,Math.min(1.4,p.pitch)):1.05}
}
export function readPrefs(){try{return normalizePrefs(JSON.parse(localStorage.getItem(prefsKey))||{})}catch{return normalizePrefs()}}
export function writePrefs(p){try{localStorage.setItem(prefsKey,JSON.stringify(normalizePrefs(p)))}catch{}}
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max
export function createDraft(kind,fields={}){
  if(!draftKinds.includes(kind))throw Error('Unsupported record type.')
  return {kind,fields:{...fields},stage:'collect'}
}
export function mergeDraft(draft,intent){
  validateIntent(intent)
  if(intent.action!=='draft'||draft&&draft.kind!==intent.kind)throw Error('Please finish or cancel the current draft first.')
  return createDraft(intent.kind,{...draft?.fields,...intent.fields})
}
// Every required field must be supplied. Optional values remain absent until confirmed.
export function missingField(draft){
  const f=draft.fields
  if(draft.kind==='note'&&!noteTypes.includes(f.type))return 'type'
  if(!text(f.title,80))return 'title'
  if(draft.kind==='plan'&&!localDay(f.due))return 'due'
  if(draft.kind==='note'&&!text(f.details,32768))return 'details'
  if(['goal','problem'].includes(draft.kind)&&!text(f.details,8192))return 'details'
  return null
}
export function draftQuestion(draft){
  const missing=missingField(draft)
  if(missing==='type')return 'Rushi, what type of note would you like? Learning, Personality, Philosophy, Affirmation, Sticky Note or Manifestation?'
  if(missing==='title')return 'What title should I give this '+labels[draft.kind].toLowerCase()+', Rushi?'
  if(missing==='due')return 'What future date should I schedule this plan for, Rushi?'
  if(missing==='details')return 'Tell me the details, Rushi. I am listening.'
  return 'Would you like me to enhance the wording before you review it, Rushi?'
}
export function catalogPayload(draft,today){
  if(!draft||!draftKinds.includes(draft.kind)||missingField(draft))throw Error('Complete the required record fields.')
  const f=draft.fields
  if(Object.keys(f).some(k=>!draftFields[draft.kind].includes(k)))throw Error('Unsupported record field.')
  const name=f.title.trim()
  if(f.due&&(!localDay(f.due)||draft.kind==='plan'&&(!localDay(today)||f.due<=today)))throw Error('Choose a valid date; plans must be in the future.')
  if(draft.kind==='plan')return {module:'plans',values:{Name:name,Due_Date__c:f.due}}
  if(draft.kind==='note'){
    if(f.tags&&(!text(f.tags,2000)))throw Error('Tags are too long.')
    if(f.source){let url;try{url=new URL(f.source)}catch{}if(!url||!['http:','https:'].includes(url.protocol)||url.username||url.password||f.source.length>255)throw Error('Use a valid web source URL.')}
    return {module:'knowledge',values:{Name:name,Type__c:f.type,Content__c:f.details,Tags_JSON__c:JSON.stringify([...new Set((f.tags||'').split(',').map(s=>s.trim()).filter(Boolean))]),Source_URL__c:f.source||null,Active__c:true}}
  }
  if(f.status&&!statuses.includes(f.status))throw Error('Invalid status.')
  return {module:'actions',values:{Name:name,Type__c:labels[draft.kind],Status__c:f.status||'Open',Due_Date__c:f.due||null,Details__c:f.details,Active__c:true}}
}
export async function saveCatalog(api,payload){
  const writes={plans:api.planSave,knowledge:api.knowledgeSave,actions:api.actionSave}
  if(!Object.hasOwn(writes,payload.module))throw Error('Unsupported endpoint.')
  const result=await writes[payload.module](null,payload.values)
  if(!(typeof (result?.key||result?.External_Key__c)==='string'&&(result.key||result.External_Key__c))||result.Name!==payload.values.Name||Object.entries(payload.values).some(([k,v])=>(result[k]??null)!==(v??null)))throw Error('Salesforce did not confirm creation. Check the record list before retrying.')
  return result
}
export function prepareDaily(intent,row,context){
  validateIntent(intent)
  if(intent.action==='time_log')return {kind:'time_log',data:prepareAction({action:'update_current_time_block',text:intent.text},row,context)}
  if(intent.action!=='daily'||row?.date!==context.today||!editable(context.today,context.today,context.profile)||!Number.isInteger(row.revision)||row.revision<0)throw Error('Daily record unavailable or not editable.')
  const section=sections.find(s=>s.id===intent.section),field=fieldsFor(section).find(f=>f.key===intent.field)
  if(!field||!dailyFieldOptions[section.id].includes(field.key))throw Error('Unsupported field.')
  const timeZone=context.timeZone||row.timeZone||context.profile?.timeZone
  targetSlot(context.today,timeZone,context.now)
  const value=intent.value
  if(field.type==='rating'&&!field.choices.some(([v])=>v===value)||field.type==='select'&&!field.options.includes(value)||field.type==='time'&&!(typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value))||field.type==='money'&&!(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100000000&&Math.abs(value*100-Math.round(value*100))<0.00001)||field.type==='textarea'&&!text(value,8192)||!['rating','select','time','money','textarea'].includes(field.type))throw Error('Invalid value for '+field.label+'. Choose a supported input.')
  const previous=row.inputs?.[section.id]||{},values=editField(section,previous,field.key,value)
  if(Object.is(previous[field.key],value))throw Error('That value is already saved.')
  return {kind:'daily',date:row.date,timeZone,section:section.id,field:field.key,label:field.label,previous:previous[field.key]??null,value,values,revision:row.revision}
}
export function dailyPayload(proposal,context){
  if(proposal.kind==='time_log')return actionPayload(proposal.data,proposal.data.text,context)
  if(proposal.kind!=='daily'||proposal.date!==context.today||!editable(context.today,context.today,context.profile))throw Error('Date changed; prepare the update again.')
  targetSlot(context.today,proposal.timeZone,context.now)
  return sectionPayload(proposal.date,proposal.section,proposal.values,proposal.revision,context.requestId)
}
export function verifyDaily(proposal,payload,result){
  if(proposal.kind==='time_log')return confirmSaved(payload,result)
  if(result?.date!==payload.date||!Number.isInteger(result.revision)||result.revision<=payload.expectedRevision||!Object.is(result.inputs?.[proposal.section]?.[proposal.field],proposal.value))throw Error('Save not confirmed. Check Daily Record before retrying.')
  return true
}
export function analysisData(row,scope){
  if(!analysisScopes.includes(scope)||!row?.exists)throw Error('No saved scores are available for today.')
  const keys=scope==='all'?Object.values(sectionScores).flat():sectionScores[scope]
  const metrics=keys.filter(k=>Number.isFinite(row.scores?.[k])).map(k=>({key:k,label:scoreLabel(k,row.scoreUnits?.[k]),value:row.scores[k],unit:row.scoreUnits?.[k]||'unknown'}))
  if(!metrics.length)throw Error('No scores are available for that category yet.')
  const data={date:row.date,scope,metrics,finalized:scope==='all'?row.finalized||{}:{[scope]:row.finalized?.[scope]??null}}
  if(scope==='health'||scope==='all')data.sleep=Object.fromEntries(['bedtime','wakeTime','sleepQuality','morningEnergy'].filter(k=>row.inputs?.health?.[k]!=null).map(k=>[k,row.inputs.health[k]]))
  return data
}
export function yesNo(input){
  const t=input.trim().toLowerCase().replace(/[.!?।]+$/u,'')
  if(/^(yes|yes please|sure|enhance|हो|हाँ|हां|होय|जी हाँ|करो|करा)$/.test(t))return true
  if(/^(no|no thanks|keep original|नहीं|नही|नको|नाही)$/.test(t))return false
  return null
}
