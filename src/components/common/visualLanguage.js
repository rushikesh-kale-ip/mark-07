// Presentation only. The Apex score engine remains the source of truth.
export const scoreVisuals = {
  LIFE:{label:'Life',color:'life',icon:'health'},
  HEALTH:{label:'Health',color:'green',icon:'health'},
  CAREER:{label:'Career',color:'career',icon:'career'},
  HAPPINESS:{label:'Happiness',color:'gold',icon:'happiness'},
  MENTAL:{label:'Mental',color:'purple',icon:'brain'},
  ECONOMIC:{label:'Economic',color:'money',icon:'cash'},
  CONTROL:{label:'Self-control',color:'accent',icon:'shield'},
  CREATIVITY:{label:'Creativity',color:'pink',icon:'creativity'},
  PERSONALITY:{label:'Personality',color:'personality',icon:'people'},
  SPIRITUALITY:{label:'Spirituality',color:'spiritual',icon:'lotus'},
  EXECUTION:{label:'Execution',color:'execution',icon:'bolt'},
  DISCIPLINE:{label:'Discipline',color:'discipline',icon:'clock'},
  MPDS:{label:'Bad habit control',color:'brown',icon:'shield'},
  COVERAGE:{label:'Coverage',color:'coverage',icon:'target'},
  CONSISTENCY:{label:'Consistency',color:'accent',icon:'calendar'},
  XP:{label:'XP',color:'gold',icon:'bolt'}
}
export const scoreVisual = key => scoreVisuals[String(key||'').toUpperCase()] || {label:'',color:'sub',icon:'progress'}
export const metricStyle = key => ({'--metric-color':'var(--'+scoreVisual(key).color+')'})

// Direct inputs used by M07Score.compute(). Context-only observations are intentionally
// not described as contributors (e.g. money tension and low mood aren't ECONOMIC scores).
const actions = {
  sleep:['HEALTH','moon'],
  'routine-nutrition':['HEALTH','nutrition'],
  'routine-hydration':['HEALTH','water'],
  'routine-gym':['HEALTH','gym'],
  'routine-cardio':['HEALTH','activity'],
  walking:['HEALTH','footsteps'],
  'routine-bath':['HEALTH','hygiene'],
  'routine-skincare':['HEALTH','sparkle'],
  'routine-haircare':['HEALTH','hygiene'],
  'routine-yoga':['HEALTH','lotus'],
  'routine-pranayama':['HEALTH','wind'],
  'routine-surya-namaskar':['HEALTH','sun'],
  'routine-meditation':['SPIRITUALITY','lotus'],
  'routine-spiritual-learning':['SPIRITUALITY','library'],
  'routine-affirmations':['SPIRITUALITY','quote'],
  'routine-gratitude':['SPIRITUALITY','health'],
  office:['CAREER','career'], project:['CAREER','code'], learning:['CAREER','library'],
  'routine-enjoyable-activity':['CREATIVITY','creativity'],
  'routine-review-spending':['ECONOMIC','cash']
}
const ratings = {
  energy:['MENTAL','bolt'], switching:['MENTAL','refresh'], work:['CAREER','career'],
  overthinking:['MENTAL','brain'], mpds:['MPDS','shield'], regulation:['MENTAL','brain'],
  anxiety:['MENTAL','wind'], comparison:['MENTAL','people'], happiness:['HAPPINESS','happiness'],
  'money-stress':[null,'cash','money'], 'low-mood':[null,'moon','purple']
}
export function activityVisual(key,kind='action') {
  const [score,icon,color] = (kind==='rating'?ratings:actions)[key] || [null,'tasks','sub']
  return {score,icon,color:color||scoreVisual(score).color,label:score?scoreVisual(score).label:null}
}
export const groupVisuals = {
  Sleep:['HEALTH','moon'], 'Personal Care':['HEALTH','hygiene'],
  'Diet & Nutrition':['HEALTH','nutrition'], 'Exercise & Meditation':['HEALTH','activity'],
  Spirituality:['SPIRITUALITY','lotus'], 'Career & Creativity':['CAREER','career']
}
