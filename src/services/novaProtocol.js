import {emotions,modes} from './airaPersonality.js'
// Shared, closed intent contract. It grants no write access by itself.
export const draftKinds=['goal','problem','plan','note','task','skill','notepad']
export const noteTypes=['Learning','Personality','Philosophy','Affirmation','Sticky Note','Manifestation']
export const analysisFocus=['sleep','nutrition','activity','personal_care']
export const analysisScopes=['health','career','mental','wellness','finance','all']
export const modelChoices={default:'Configured model',fast:'GPT OSS 20B',advanced:'GPT OSS 120B'}
export const draftFields={goal:['title','details','due','status'],problem:['title','details','due','status'],plan:['title','due'],note:['type','title','details','tags','source'],task:['title','details','due','status','priority','type','obstacle'],skill:['title','category','status','priority'],notepad:['title','details']}
export const dailyFieldOptions={
 health:['dayType','sleepQuality','bedtime','wakeTime','morningEnergy','skin','hair','body','oral','badFood','goodFood','water','gym','pranayama','yoga','surya','cardio','meditation','outdoor'],
 career:['office','grind','topic','sideHustle'],
 wellness:['creative','learning','entertainment','spiritual','mpds','switching','timeManagement','spontaneous'],
 mental:['emotions','emotionIntensity','patterns','thoughtIntensity','behaviours','description','goodFeeling','badFeeling'],
 finance:['saved','impulse'],reflection:['thoughts','next','dayMode','friction','effort','outcome','reaction']
}
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const str=(x,max=16000)=>typeof x==='string'&&x.trim().length>0&&x.length<=max
const exact=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k))
const envelope=['speech','emotion','mode','message']
const intentKeys=(x,keys)=>exact(x,[...keys,...envelope])
export function validateIntent(x){
  if(!object(x)||typeof x.action!=='string')throw Error('Invalid assistant intent')
  const fail=()=>{throw Error('Unsupported or invalid assistant intent')}
  if(x.speech!==undefined&&!str(x.speech,1200)||x.message!==undefined&&!str(x.message,4000)||x.emotion!==undefined&&!emotions.includes(x.emotion)||x.mode!==undefined&&!modes.includes(x.mode))fail()
  switch(x.action){
    case 'reply':case 'choose_analysis':
      if(!intentKeys(x,['action','text'])||!str(x.text,4000))fail();break
    case 'analysis':
      if(!intentKeys(x,['action','scope','focus','days'])||!analysisScopes.includes(x.scope)||x.focus!==undefined&&(x.scope!=='health'||!analysisFocus.includes(x.focus))||x.days!==undefined&&(!Number.isInteger(x.days)||x.days<1||x.days>7))fail();break
    case 'draft':
      if(!intentKeys(x,['action','kind','fields'])||!draftKinds.includes(x.kind)||!exact(x.fields,draftFields[x.kind])||Object.values(x.fields).some(v=>typeof v!=='string'||v.length>8192))fail();break
    case 'choose_kind':
      if(!intentKeys(x,['action','operation'])||!['create','update','delete','find'].includes(x.operation))fail();break
    case 'catalog':
      if(!intentKeys(x,['action','kind','operation','query','fields'])||!draftKinds.includes(x.kind)||!['update','delete','find'].includes(x.operation)||typeof x.query!=='string'||x.query.length>200||!exact(x.fields,draftFields[x.kind])||Object.values(x.fields).some(v=>typeof v!=='string'||v.length>8192))fail();break
    case 'daily_select':
      if(!intentKeys(x,['action','section','date'])||!Object.hasOwn(dailyFieldOptions,x.section)||x.date!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(x.date))fail();break
    case 'daily':
      if(!intentKeys(x,['action','section','field','value','date'])||x.date!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Object.hasOwn(dailyFieldOptions,x.section)||!dailyFieldOptions[x.section].includes(x.field)||!(typeof x.value==='number'&&Number.isFinite(x.value)||str(x.value,8192)||Array.isArray(x.value)&&x.value.length<=30&&x.value.every(v=>str(v,100))))fail();break
    case 'time_log':
      if(!intentKeys(x,['action','text','slot'])||!str(x.text,1000)||x.slot!==undefined&&!['00','03','06','09','12','15','18','21'].includes(x.slot))fail();break
    default:fail()
  }
  return x
}
export function parseIntent(text){
  return validateIntent(JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')))
}
