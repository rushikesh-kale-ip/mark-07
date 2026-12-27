// UI definitions for existing Apex action/rating keys. These are not mock data.
export const dayModes = ['Flow and Peak','Grind and Burnout','Restless and Untapped','Drained and pushing','Stuck and Guilty','Recharge and Enjoy','Recovery and Low']
export const frictionOptions = ['Dopamine trap','Comparison spiral','Procrastination','Overcommitted','Deep Focus','Social fun','Physically drained']
export const ratings = [
  ['energy','Energy / activity',false],['switching','Context switching ability',false],['work','Work satisfaction',false],
  ['overthinking','Overthinking / default mode',true],['mpds','MPDS · bad habit intensity',true],['regulation','Emotional regulation',false],
  ['anxiety','Anxiety / stress',true],['comparison','Comparison / envy',true],['money-stress','Money tension',true],['low-mood','Low mood',true],['happiness','Happiness',false]
]
const description = {
  sleep:['Did not sleep','Poor sleep or difficulty falling asleep','Slept but still feeling sleepy','Rested but irregular timing','Rested with proper timing'],
  diet:['No meal recorded','Irregular meals','Partially followed planned meals','Mostly followed planned meals','Followed planned meals; adequacy is separate'],
  water:['Neglected hydration','Low attention','Moderate attention','Good hydration routine','Consistent and appropriate hydration'],
  intensity:['None','Light','Medium','Strong','Hard'], meditation:['None','Brief','Moderate','Focused','Deep'],
  routine:['None','Started','Partial','Most','Complete'], hygiene:['Skipped','Minimal hygiene','Basic hygiene completed','Good overall hygiene','Complete and timely hygiene routine'],
  care:['Skipped','Incomplete','Bare minimum','Proper','Proper and on time']
}
export const groups = [
  ['Sleep','30%', [['sleep','Sleep quality',description.sleep]]],
  ['Personal Care','10%', [['routine-bath','Overall hygiene',description.hygiene],['routine-skincare','Skincare',description.care],['routine-haircare','Haircare',description.care]]],
  ['Diet & Nutrition','30%', [['routine-nutrition','Diet quality',description.diet],['routine-hydration','Water intake',description.water]]],
  ['Exercise & Meditation','30%', [['routine-gym','Gym',description.intensity],['routine-meditation','Meditation',description.meditation],['routine-surya-namaskar','Surya Namaskar',description.routine],['routine-pranayama','Pranayama',description.routine],['routine-yoga','Yogasana',description.routine],['routine-cardio','Cardio',description.intensity]]],
  ['Spirituality',null,[['routine-spiritual-learning','Spiritual knowledge',description.routine],['routine-affirmations','Affirmations',description.routine],['routine-gratitude','Gratitude',description.routine]]],
  ['Career & Creativity',null,[['office','Office work',description.routine],['project','Personal project',description.routine],['learning','Learning',description.routine],['routine-enjoyable-activity','Enjoyable / creative activity',description.routine]]]
]
// Preserve legacy free-text feelings, while using the existing feeling string for new selections.
export function decodeFeeling(value) {
  const match = /^DayMode: ([^\n]+)\nFriction and Booster: ([^\n]*)(?:\nPrevious note: ([\s\S]*))?$/.exec(value || '')
  return match && dayModes.includes(match[1]) ? { mode: match[1], friction: match[2].split(' | ').filter(v=>frictionOptions.includes(v)), legacy: match[3]||'' } : {mode:'',friction:[],legacy:value||''}
}
export function encodeFeeling(mode, friction, legacy='') {
  return `DayMode: ${mode}\nFriction and Booster: ${friction.join(' | ')}` + (legacy ? `\nPrevious note: ${legacy}` : '')
}
export const actionToRating = value => ({0:1,50:3,100:5})[value] ?? null
export const ratingToAction = value => ({1:0,3:50,5:100})[value]
export const toggle = (list,key,checked) => checked ? [...new Set([...list,key])] : list.filter(k=>k!==key)
export function setMap(map,key,value) { const next={...map}; if(value===''||value==null)delete next[key];else next[key]=Number(value);return next }
export function mean(values) {const valid=values.filter(v=>v!=null&&Number.isFinite(Number(v))).map(Number);return valid.length?Math.round(valid.reduce((a,b)=>a+b,0)/valid.length*10)/10:null}

// Merge only touched entries into the latest Salesforce snapshot. Apex patches
// top-level keys, so replacing an entire stale map would lose other section edits.
export function buildDailyPatch(changed,input,latest,feeling,journalOnly) {
  const patch={}
  for(const [k,keys] of Object.entries(changed)){
    if(['actions','ratings','practice'].includes(k)){
      const merged={...latest[k]}
      for(const key of Object.keys(keys)){
        if(Object.hasOwn(input[k],key))merged[key]=input[k][key]
        else delete merged[key]
      }
      patch[k]=merged
    } else if(['scheduled','exempt'].includes(k)){
      let merged=[...(latest[k]||[])]
      for(const key of Object.keys(keys))merged=toggle(merged,key,input[k].includes(key))
      patch[k]=merged
    } else patch[k]=input[k]
  }
  if(journalOnly){
    if(!dayModes.includes(feeling.mode)||feeling.friction.length<1||feeling.friction.length>3||feeling.friction.some(v=>!frictionOptions.includes(v)))throw new Error('Choose DayMode and 1–3 Friction and Booster options.')
    patch.feeling=encodeFeeling(feeling.mode,feeling.friction,feeling.legacy)
  } else {
    // Removed inputs must not make a planned rest day incomplete. Retain past
    // recorded walking and leave its historical score contribution intact.
    for(const key of ['routine-review-spending','walking']){
      if(latest.actions?.[key]==null && !(patch.exempt||latest.exempt||[]).includes(key))
        patch.exempt=toggle(patch.exempt||latest.exempt||[],key,true)
    }
  }
  return patch
}
