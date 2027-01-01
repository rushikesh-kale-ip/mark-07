// Shared, closed intent contract. It grants no write access by itself.
export const draftKinds=['goal','problem','plan','note']
export const noteTypes=['Learning','Personality','Philosophy','Affirmation','Sticky Note','Manifestation']
export const analysisScopes=['health','career','mental','wellness','finance','all']
export const modelChoices={default:'Configured model',fast:'GPT OSS 20B',advanced:'GPT OSS 120B'}
export const draftFields={goal:['title','details','due','status'],problem:['title','details','due','status'],plan:['title','due'],note:['type','title','details','tags','source']}
export const dailyFieldOptions={
 health:['dayType','sleepQuality','bedtime','wakeTime','morningEnergy','skin','hair','body','oral','badFood','goodFood','water','gym','pranayama','yoga','surya','cardio','meditation','outdoor'],
 career:['office','sideHustle'],
 wellness:['creative','entertainment','spiritual','mpds','switching','timeManagement','spontaneous'],
 mental:['emotionIntensity','thoughtIntensity','description','goodFeeling','badFeeling'],
 finance:['saved']
}
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
const str=(x,max=16000)=>typeof x==='string'&&x.trim().length>0&&x.length<=max
const exact=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k))
export function validateIntent(x){
  if(!object(x)||typeof x.action!=='string')throw Error('Invalid assistant intent')
  const fail=()=>{throw Error('Unsupported or invalid assistant intent')}
  switch(x.action){
    case 'reply':case 'choose_analysis':
      if(!exact(x,['action','text'])||!str(x.text,4000))fail();break
    case 'analysis':
      if(!exact(x,['action','scope'])||!analysisScopes.includes(x.scope))fail();break
    case 'draft':
      if(!exact(x,['action','kind','fields'])||!draftKinds.includes(x.kind)||!exact(x.fields,draftFields[x.kind])||Object.values(x.fields).some(v=>!str(v,8192)))fail();break
    case 'daily':
      if(!exact(x,['action','section','field','value'])||!Object.hasOwn(dailyFieldOptions,x.section)||!dailyFieldOptions[x.section].includes(x.field)||!(typeof x.value==='number'&&Number.isFinite(x.value)||str(x.value,8192)))fail();break
    case 'time_log':
      if(!exact(x,['action','text'])||!str(x.text,1000))fail();break
    default:fail()
  }
  return x
}
export function parseIntent(text){
  return validateIntent(JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')))
}
