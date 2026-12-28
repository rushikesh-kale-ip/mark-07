// UI labels only. Keep the original values in history and in future API payloads.
const names = {
  'Flow and Peak':'In the flow and at my best', 'Grind and Burnout':'Working hard and feeling burnt out',
  'Restless and Untapped':'Restless with energy to spare', 'Drained and pushing':'Drained but pushing on',
  'Stuck and Guilty':'Stuck and feeling guilty', 'Recharge and Enjoy':'Relaxed and enjoying the day',
  'Recovery and Low':'Low on energy and recovering', 'Dopamine trap':'Chasing quick rewards',
  'Deep Focus':'Deep focus', 'Social fun':'Time with others', 'Past rumination':'Dwelling on the past',
  'Future worry':'Worrying about the future', 'Result attachment':'Fixating on the outcome',
  'Catastrophizing':'Expecting the worst', 'Mind-wandering':'Losing my train of thought',
  'Social comparison':'Comparing myself with others', 'Self-criticism':'Being hard on myself',
  'DSA':'Data structures and algorithms', 'AI':'Artificial intelligence',
  'Custom':'Other', 'Unwanted habits':'Habits I wanted to avoid', 'NA':'Not applicable'
}
export const optionText = value => names[value] ?? value
export const percentField = f => ['effort','outcome'].includes(f.key)
export function ratingSlots(f) {
  if (percentField(f)) {
    const guide=f.key==='effort'
      ? ['A little effort','Some effort','A steady effort','Nearly my best','My best effort']
      : ['A small part','Less than half','More than half','Almost all','The full result']
    return f.choices.map(([value,button],i)=>({value,button,label:guide[i]}))
  }
  return [1,2,3,4,5,'NA'].map(button=>{
    // The stored impulse rating measures spending, the displayed scale measures control.
    const value = f.key==='impulse' && button!=='NA' ? ({1:5,2:4,3:3,4:2,5:1})[button] : button
    const label = f.choices.find(([v])=>v===value)?.[1]
    return {value,label,button:button==='NA'?'N/A':button}
  })
}
export function ratingText(f,value) {
  const slot=ratingSlots(f).find(s=>s.value===value && s.label)
  if(!slot)return '—'
  return slot.button+' · '+slot.label
}

export const sectionScores = {
  health:['health','sleep','hygiene','nutrition','activity','recovery','strength','endurance','stamina','mobility','flexibility','energy'],
  career:['career','execution','consistency','workStrain'],
  wellness:['wellness','intelligence','focus','willpower','discipline','comfortZone'],
  mental:['mental','happiness'],
  finance:['economic','selfControl'],
  reflection:['control','life','coverage','xp']
}
const titles={
  health:'Physical health',hygiene:'Personal care',economic:'Savings goal',control:'Life in control',
  xp:'Daily XP',selfControl:'Self-control',consistency:'Work consistency',intelligence:'Intellectual practice',
  workStrain:'Work strain',recovery:'Recovery support',comfortZone:'Comfort-zone activity',
  willpower:'Willpower practice',focus:'Focus support',mental:'Mental wellbeing',coverage:'Form coverage'
}
export function scoreLabel(key,unit) {
  const text=titles[key]??key.replace(/[A-Z]/g,c=>' '+c.toLowerCase()).replace(/^./,c=>c.toUpperCase())
  return key==='xp'?text:text+(unit==='ratio'?' ratio':' score')
}
const decimal=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2})
const ratio=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:4})
export function scoreText(key,value,unit) {
  if(!Number.isFinite(value))return '—'
  if(key==='xp')return decimal.format(value)+' XP'
  // No magnitude guessing. A valid score of 1 is different from a ratio of 1.
  return unit==='ratio'?ratio.format(value)+' / 1':decimal.format(value)+' / 100'
}

export const hints = {
  dayType:'Choose the setting that best describes this day.',
  sleepQuality:'Think about the night that ended on this date.',
  bedtime:'When did you go to bed for this sleep, even if it was after midnight?',
  wakeTime:'When did you get up for the day?',
  morningEnergy:'How alert did you feel shortly after waking?',
  skin:'How much of your usual skin care routine did you complete?',
  hair:'How much of your planned hair care did you complete?',
  body:'Consider your morning and evening wash and regular handwashing.',
  oral:'How many times did you brush your teeth?',
  badFood:'Think of foods you chose to limit, such as sweets. Choose 5 if you avoided them completely.',
  goodFood:'Choose the description that best matches your meals across the day.',
  water:'How close did you come to your usual water intake goal?',
  gym:'Rate how hard you trained. Choose N/A for a planned rest day.',
  pranayama:'How much of your breathing practice did you complete?',
  yoga:'Rate your yoga session. Choose N/A if you had no session planned.',
  surya:'Rate your sun salutations. Choose N/A if they were outside your plan.',
  cardio:'Rate your planned cardio session, such as cycling or running.',
  meditation:'How deeply were you able to settle into meditation?',
  outdoor:'Choose Yes for an outdoor activity. Choose N/A if this did not apply.',
  office:'How did work feel today? Choose N/A if you were off work.',
  grind:'Did you research a topic or put it into practice?',
  topic:'Choose the main subject you worked on today.',
  sideHustle:'Did you plan or work on a project outside your main job?',
  creative:'Include activities such as playing guitar, cooking or drawing.',
  learning:'How much focused practice did you give an active skill?',
  skill:'Choose the active skill you spent the most time practising.',
  entertainment:'How much did you enjoy your free time?',
  spiritual:'Consider prayer, spiritual reading or another personal practice.',
  mpds:'Use your personal MPDS codes. Choose 5 if you avoided all four habits.',
  switching:'How easily could you leave one task and focus on the next?',
  timeManagement:'How well did you use the time available to you?',
  spontaneous:'Did you follow through on a plan you made on the spur of the moment?',
  emotions:'Choose all that apply, even if you felt both positive and negative emotions.',
  emotionIntensity:'How strong was your most noticeable emotion, whether pleasant or unpleasant?',
  patterns:'Select recurring thoughts you noticed today, or choose None.',
  thoughtIntensity:'How strong were those thoughts? Leave blank if you had none.',
  behaviours:'Choose actions that interfered with your plans, or select None.',
  description:'Optional. Describe one moment, how you felt and what happened just before it.',
  goodFeeling:'How strongly did you feel positive emotions such as joy or calm?',
  badFeeling:'How strongly did you feel negative emotions? A higher number means stronger feelings.',
  saved:'Enter only the new savings for this date in rupees. Leave blank if you have no entry.',
  impulse:'How well did you avoid unplanned purchases? Choose 5 if you made none.',
  dayMode:'Choose the description that fits most of your day.',
  friction:'Select one to three things that affected your day, positively or negatively.',
  thoughts:'Optional. What stood out today? What kept coming back to mind?',
  next:'Optional. Write one thing you want to do next.',
  effort:'Rate your effort against what you could reasonably give today.',
  outcome:'Compare the actual result with what you hoped to achieve.',
  reaction:'Think about your first response to the result.'
}

export const answered = value => Array.isArray(value) || (value!=null && String(value).trim()!=='')

// Neutral scales describe intensity or an outcome, not a judgement about a person.
export function ratingTone(field,button) {
  if(button==='N/A')return 'na'
  const index=percentField(field)?field.choices.findIndex(([,label])=>label===button):button-1
  if(['gym','emotionIntensity'].includes(field.key))return 'intensity-'+(index+1)
  const reverse=['badFeeling','thoughtIntensity'].includes(field.key)
  return ['low','fair','average','good','high'][reverse?4-index:index]
}
