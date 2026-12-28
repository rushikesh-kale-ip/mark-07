// Display guide for daily-2026-12-r2. No score calculations or XP awards.
const care=['Personal care','Health']
const food=['Nutrition','Health','Recovery']
const night=['Sleep','Health','Focus','Recovery']
const journal=['Journal only · no score']
export const impacts={
  dayType:['Work eligibility','Rest credit'],
  sleepQuality:night,bedtime:night,wakeTime:night,morningEnergy:['Energy','Sleep','Health','Recovery'],
  skin:care,hair:care,body:care,oral:care,
  badFood:food,goodFood:food,water:food,
  gym:['Strength','Endurance','Health','Recovery'],
  pranayama:['Stamina','Recovery','Routine XP'],
  yoga:['Health','Mobility','Flexibility','Recovery'],
  surya:['Activity','Health','Routine XP'],
  cardio:['Stamina','Endurance','Health'],
  meditation:['Focus','Willpower','Health','Recovery'],
  outdoor:['Activity','Comfort zone','Routine XP'],
  office:['Career','Work consistency','Work strain'],
  grind:['Career','Execution','Intellectual practice','Work consistency'],
  topic:['Study history · no extra points'],
  sideHustle:['Career','Execution','Work consistency'],
  creative:['Wellness','Intellectual practice'],learning:['Wellness','Intellectual practice','Skill XP'],skill:['Assigns skill XP · no bonus'],
  entertainment:['Wellness'],spiritual:['Wellness'],
  mpds:['Wellness','Discipline','Self-control'],
  switching:['Focus','Discipline','Wellness'],timeManagement:['Focus','Discipline','Wellness'],
  spontaneous:['Comfort zone'],
  emotions:['Emotion balance','Mental wellbeing'],emotionIntensity:['Emotion balance','Mental wellbeing'],
  patterns:['Thought load','Focus','Mental wellbeing'],thoughtIntensity:['Thought load','Focus','Mental wellbeing'],
  behaviours:['Behaviour control','Mental wellbeing'],description:journal,
  goodFeeling:['Happiness','Mental wellbeing'],badFeeling:['Happiness','Mental wellbeing'],
  saved:['Savings balance','Goal progress'],impulse:['Self-control'],
  dayMode:['Journal','Work strain'],friction:['Journal','Work strain'],thoughts:journal,next:journal,
  effort:['Life in control'],outcome:['Outcome history · no score'],reaction:['Life in control']
}
export const notes={
  sleepQuality:'Focus and recovery also depend on time in bed.',
  bedtime:'Both clock times matter. Earlier is not always better.',
  wakeTime:'Sleep timing and duration depend on both clock times.',
  gym:'Hard sessions after poor sleep can lower recovery support. Extra intensity earns no bonus XP.',
  yoga:'Yoga contributes to movement and calming practice. Mobility and flexibility share one input.',
  water:'Water is one of three nutrition ratings and has a smaller role in recovery.',
  office:'Any recorded office day can count as work. Work strain uses repeated reports over 14 days.',
  patterns:'Thought load depends on the selected patterns and their intensity.',
  thoughtIntensity:'Intensity matters only when thought patterns are present.',
  emotions:'Positive and negative selections can offset one another.',
  emotionIntensity:'Intensity amplifies the direction of the emotion balance.',
  friction:'Only overcommitment and physical drain feed work strain on office days.',
  dayMode:'Feeling drained or burnt out can contribute to work strain on office days.',
  saved:'The amount is applied to your balance and compared with your savings goal.',
  impulse:'Spending control supports self-control alongside your MPDS rating.'
}
export function direction(field,value,label) {
  if(value==null||value==='NA'||field.type!=='rating')return ''
  if(['outcome','emotionIntensity','thoughtIntensity'].includes(field.key))return ''
  if(['Work consistency','Routine XP','Skill XP'].includes(label))return ''
  if(field.key==='gym'&&label==='Recovery')return value>=4?'conditional':''
  if(field.key==='office'&&label==='Work strain')return value<=2?'pressure':''
  const scale=field.key==='effort'?{20:'down',40:'down',60:'mid',80:'up',100:'up'}:
    ['badFeeling','impulse'].includes(field.key)?{1:'up',3:'mid',5:'down'}:
    {1:'down',2:'down',3:'mid',4:'up',5:'up'}
  return scale[value]||''
}
export const axes=[
  ['health','Health','#047659','Sleep, personal care, nutrition and activity'],
  ['endurance','Endurance','#1566bd','Gym and cardio practice'],
  ['stamina','Stamina','#a75512','Breathing practice and cardio'],
  ['focus','Focus','#7045be','Switching tasks, time management, sleep, thoughts and meditation'],
  ['discipline','Discipline','#b8326e','Time management, task switching and habit control'],
  ['recovery','Recovery','#037890','Sleep, energy, meals, water, calming practice and training load']
]
