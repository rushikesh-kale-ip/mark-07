import {currentSlot,decodeLog,encodeLog,logBlocks,blockLimit} from '../components/day/timeLogCodec.js'
import {editable} from '../components/day/window.js'
import {sectionPayload} from './v2Client.js'
export const reconnectKey='mark07:jarvis-connected'
export function rememberJarvis(yes){try{if(yes)sessionStorage.setItem(reconnectKey,'1');else sessionStorage.removeItem(reconnectKey)}catch{}}
export function resumeJarvis(){try{return sessionStorage.getItem(reconnectKey)==='1'}catch{return false}}
export function targetSlot(today,timeZone,now=new Date()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(today||'')||!timeZone)throw Error('Salesforce date or time zone is not available.')
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
  const val=k=>parts.find(x=>x.type===k)?.value
  if([val('year'),val('month'),val('day')].join('-')!==today)throw Error('Salesforce date changed. Refresh and prepare the action again.')
  return currentSlot(timeZone,now)
}
export function prepareAction(action,row,{today,timeZone,profile,now=new Date()}){
  if(action?.action!=='update_current_time_block'||typeof action.text!=='string'||!action.text.trim()||action.text.length>blockLimit)throw Error('Only a non-empty current time block update is supported.')
  if(row?.date!==today||!editable(today,today,profile)||!Number.isInteger(row.revision)||row.revision<0)throw Error('Current day is not editable.')
  const current=targetSlot(today,timeZone,now)
  const slot=action.slot??current
  if(!logBlocks.some(b=>b.start===slot))throw Error('Choose a valid three-hour block.')
  const notes=decodeLog(row.inputs?.timeLog?.text||'')
  // Validate new content and preserve the original snapshot for compare-and-save.
  encodeLog({...notes,[slot]:action.text})
  return {date:today,timeZone,slot,...(action.slot!==undefined?{explicitSlot:true}:{}),label:logBlocks.find(b=>b.start===slot).label,previous:notes[slot]||'',text:action.text,revision:row.revision,notes}
}
export function actionPayload(proposal,text,{today,profile,now=new Date(),requestId}){
  if(!proposal||proposal.date!==today||!editable(today,today,profile)||(!proposal.explicitSlot&&targetSlot(today,proposal.timeZone,now)!==proposal.slot)||!logBlocks.some(b=>b.start===proposal.slot))throw Error('The current time block changed. Prepare a new action.')
  targetSlot(today,proposal.timeZone,now)
  if(typeof text!=='string'||!text.trim()||text===proposal.previous||text.length>blockLimit)throw Error('Enter a changed, non-empty entry (up to 1,000 characters).')
  return sectionPayload(proposal.date,'timeLog',{text:encodeLog({...proposal.notes,[proposal.slot]:text})},proposal.revision,requestId)
}
export function confirmSaved(payload,result){
  if(result?.date!==payload.date||!Number.isInteger(result.revision)||result.revision<=payload.expectedRevision||result.inputs?.timeLog?.text!==payload.values.text)throw Error('Salesforce did not confirm this update. Open Daily Log to verify before retrying.')
  return true
}
// Explicit, limited daily context; no journal prose, notes, tasks, IDs or entire profile.
export function briefingPreview(row){
  if(!row?.exists)throw Error('No saved daily record for this date.')
  const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!=null).map(k=>[k,obj[k]]))
  return JSON.stringify({date:row.date,ratingsGuide:'Ratings are recorded choices, not percentages. Sleep quality and morning energy use 1–5 (higher is better); office is a work-experience rating or NA; study and side project use 1, 3, 5 for absent, partial, completed practice. Compare sleep timing only with an explicitly configured target schedule.',scores:row.scores||{},scoreUnits:row.scoreUnits||{},finalized:row.finalized||{},sleep:pick(row.inputs?.health,['bedtime','wakeTime','sleepQuality','morningEnergy']),work:pick(row.inputs?.career,['office','grind','topic','sideHustle']),wellness:pick(row.inputs?.wellness,['timeManagement','switching'])},null,2)
}
