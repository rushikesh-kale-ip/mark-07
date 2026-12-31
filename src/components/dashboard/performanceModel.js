import {scoreVisual} from '../common/visualLanguage.js'

// Display-only performance tiers. Salesforce remains authoritative for lifetime XP and rewards.
export const tiers = [
  {name:'Bronze', min:0, tone:'bronze'}, {name:'Silver', min:40, tone:'silver'},
  {name:'Gold', min:60, tone:'gold'}, {name:'Platinum', min:75, tone:'platinum'},
  {name:'Diamond', min:90, tone:'diamond'}, {name:'Master', min:95, tone:'master'},
  {name:'Eclipse', min:98, tone:'eclipse'}
]
export const categories = [
  {id:'health',...scoreVisual('HEALTH'),label:'Health',key:'HEALTH',titles:['Healing','Health Builder','Healer','Health Guardian','Health Champion']},
  {id:'mental',...scoreVisual('MENTAL'),label:'Mental',key:'MENTAL',titles:['Rebuilding','Recovery Focus','Steady Mind','Mind Guardian','Mind Master']},
  {id:'happiness',...scoreVisual('HAPPINESS'),label:'Happiness',titles:['Low Period','Finding Balance','Growing Joy','Joyful','Radiant']},
  {id:'creativity',...scoreVisual('CREATIVITY'),label:'Creativity',key:'CREATIVITY',titles:['Untapped','Explorer','Creator','Innovator','Visionary']},
  {id:'control',...scoreVisual('CONTROL'),label:'Self-Control',titles:['Restarting','Rebuilding','Steady','Disciplined','Unshakable']},
  {id:'mpds',...scoreVisual('MPDS'),label:'Bad Habit Control',titles:['Restarting','Rebuilding Habits','Resilient','Habit Guardian','Habit Destroyer']},
  {id:'consistency',...scoreVisual('CONSISTENCY'),label:'Consistency',titles:['Restarting','Building Rhythm','Persistent','Consistent','Unstoppable']},
  {id:'execution',...scoreVisual('EXECUTION'),label:'Work & execution',titles:['Getting Started','Regrouping','Focused','Hardworker','Master Executor']}
]
export const validScore = n => typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100
export function scoreBand(value) {
  if(!validScore(value))return {tone:'none',label:'No score',level:-1}
  if(value>=90)return {tone:'excellent',label:'Excellent',level:4}
  if(value>=75)return {tone:'strong',label:'Good',level:3}
  if(value>=60)return {tone:'moderate',label:'Moderate',level:2}
  if(value>=40)return {tone:'attention',label:'Needs attention',level:1}
  return {tone:'low',label:'Low',level:0}
}
export function badgeFor(value){return validScore(value)?tiers.findLast(t=>value>=t.min):null}
export function rankTone(rank){return tiers.find(t=>String(rank||'').toLowerCase().startsWith(t.name.toLowerCase()))?.tone||'silver'}
export function seriesSummary(points){
  const unique=new Map()
  for(const p of points||[])if(validScore(p.value)&&typeof p.date==='string')unique.set(p.date,p.value)
  const values=[...unique.values()]
  return {value:values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10:null,count:values.length}
}
// Exclude dates before the profile journey start and an unfinished unrecorded today.
// Never assume the first recorded day is the start of tracking.
export function consistency30(days,from,to,start){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||start>to)return {value:null,count:0,eligible:0}
  const first=start>from?start:from
  const recorded=new Set((days||[]).map(d=>d.date).filter(d=>d>=first&&d<=to))
  const eligible=Math.round((Date.parse(to)-Date.parse(first))/86400000)+(recorded.has(to)?1:0)
  return {value:eligible>0?Math.round(recorded.size/eligible*1000)/10:null,count:recorded.size,eligible:Math.max(eligible,0)}
}
export function categoryTitle(category,value){const band=scoreBand(value);return band.level<0?'Not recorded':category.titles[band.level]}

export function lifetimeRankPath(config, standing, source, serverTiers) {
  if(!standing?.rank)return []
  const enabled=(config||[]).filter(c=>c.Active__c===true)
  const parse=c=>{try{return JSON.parse(c?.Settings_JSON__c||'null')}catch{return null}}
  const override=enabled.find(c=>c.Type__c==='Rank Threshold' && /(?:^|-)ranks$/.test(c.External_Key__c||c.key||''))
  const engine=enabled.find(c=>/(?:^|-)engine-v2$/.test(c.External_Key__c||c.key||''))
  const configured=serverTiers??(override?parse(override)?.tiers:parse(engine)?.ranks)
  const valid=Array.isArray(configured)&&configured.length>0&&configured.every((t,i)=>typeof t.name==='string'&&Number.isInteger(t.minXP)&&t.minXP>=0&&(!i||t.minXP>configured[i-1].minXP))
  let names=valid?configured.map(t=>t.name):[]
  // Packaged-v2 display labels mirror its fixed Apex defaults; no XP thresholds are inferred.
  if(!names.length&&Array.isArray(config)&&!override&&!engine&&source==='Packaged v2')names=tiers.map(t=>t.name==='Bronze'?'Bronze I':t.name)
  const at=names.indexOf(standing.rank)
  if(at<0 || (names[at+1]||null)!==(standing.nextRank||null))names=[standing.rank,...(standing.nextRank?[standing.nextRank]:[])]
  const current=names.indexOf(standing.rank)
  return names.map((name,i)=>({name,state:i<current?'earned':i===current?'current':'future'}))
}
