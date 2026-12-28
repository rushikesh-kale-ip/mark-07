import {dayModes,frictionOptions} from '../live/recordModel.js'

const rating=(key,label,labels,icon,na=false)=>{
  const values=labels.length===3?[1,3,5]:[1,2,3,4,5]
  const choices=values.map((v,i)=>[v,labels[i]])
  if(na) choices.push(['NA','Not applicable'])
  return {key,label,choices,icon,type:'rating'}
}
const field=(key,label,type,options,extra={})=>({key,label,type,options,...extra})
const training=['Skipped practice','Practised briefly','Completed a focused session']
const intensity=['Very mild','Mild','Moderate','Strong','Very strong']
const effort=[20,40,60,80,100].map(v=>[v,v+'%'])
const health=[
  ['Sleep','moon',[
    field('dayType','Type of day','select',['Normal','Weekend','Holiday','Recovery','Travel','Emergency','Custom']),
    rating('sleepQuality','Sleep quality',['Did not sleep', 'Slept poorly with frequent interruptions', 'Slept less than needed', 'Slept well', 'Slept deeply and felt rested'],'moon'),
    field('bedtime','Bedtime','time'),field('wakeTime','Wake-up time','time'),
    rating('morningEnergy','Energy on waking',['Exhausted', 'Sleepy', 'Alert', 'Refreshed', 'Fully energised'],'sun')
  ]],
  ['Personal care','hygiene',[
    rating('skin','Skin care',['Skipped my routine', 'Completed part of my routine', 'Completed my full routine'],'sparkle'),
    rating('hair','Hair care',['Skipped my routine', 'Completed part of my routine', 'Completed my full routine'],'hygiene'),
    rating('body','Body care',['Skipped my routine', 'Completed my morning routine', 'Completed both routines and washed my hands regularly'],'hygiene'),
    rating('oral','Toothbrushing',['Did not brush', 'Brushed once', 'Brushed twice'],'hygiene')
  ]],
  ['Nutrition','nutrition',[
    rating('badFood','Avoiding foods I planned to limit',['Ate a large amount', 'Ate a small or moderate amount', 'Completely avoided'],'nutrition'),
    rating('goodFood','Meal quality',['Skipped meals', 'Mostly ate oily food or takeaway', 'Ate my usual meals', 'Included fruit with my usual meals', 'Followed my meal plan fully'],'nutrition'),
    rating('water','Water intake',['Well below my target', 'Partly met my target', 'Met my target'],'water')
  ]],
  ['Activity','activity',[
    rating('gym','Gym workout intensity',['Did not train', 'Light session', 'Moderate session', 'Hard session', 'Very hard session'],'gym',true),
    rating('pranayama','Breathing practice (pranayama)',training,'wind'),
    rating('yoga','Yoga practice',training,'lotus',true),
    rating('surya','Surya Namaskar',training,'sun',true),
    rating('cardio','Cardio exercise',training,'activity',true),
    rating('meditation','Meditation',['Did not meditate', 'Meditated briefly', 'Meditated deeply'],'lotus'),
    field('outdoor','Outdoor activity','select',['Yes','NA'])
  ]]
]
export const sections=[
  {id:'health',label:'Health',icon:'health',tone:'green',groups:health},
  {id:'career',label:'Career & work',icon:'career',tone:'career',groups:[
    ['Work and learning','career',[
      rating('office','Work environment',['Experienced mistreatment', 'Felt overloaded or stressed', 'Balanced work and personal time', 'Had more time to learn', 'Felt challenged and learned new things'],'career',true),
      rating('grind','Independent study',['Did not study', 'Researched a topic', 'Applied what I learned'],'code'),
      field('topic','Study topic','select',['DSA','System design','Technical learning','AI'],{parent:'grind'}),
      rating('sideHustle','Side project',['Did not work on it', 'Made a plan', 'Worked on the project'],'target')
    ]]
  ]},
  {id:'wellness',label:'Wellness',icon:'creativity',tone:'pink',groups:[
    ['Creativity and skills','creativity',[
      rating('creative','Creative practice',['Did not practise', 'Tried a creative activity', 'Practised with focus'],'creativity'),
      rating('learning','Skill practice',['Did not practise', 'Practised briefly', 'Practised with focus'],'skills'),
      field('skill','Skill practised','skill',null,{parent:'learning'}),
      rating('entertainment','Enjoyment of leisure time',['Took no leisure time', 'Enjoyed it a little', 'Enjoyed it moderately', 'Enjoyed it a lot', 'Enjoyed it very much'],'happiness'),
      rating('spiritual','Spiritual practice',['Skipped practice', 'Brief practice', 'Moderate practice', 'Focused practice', 'Deep practice'],'lotus')
    ]],
    ['Habits and planning','clock',[
      rating('mpds','Habit control (MPDS)',['All four habits (MPDS)', 'Three habits (MPD)', 'Two habits (MP)', 'One habit (M)', 'Avoided all four habits'],'shield'),
      rating('switching','Ease of switching tasks',['Found it difficult', 'Managed with some effort', 'Switched smoothly'],'refresh'),
      rating('timeManagement','Time management',['Struggled to manage my time', 'Managed my time fairly well', 'Managed my time very well'],'clock'),
      field('spontaneous','Did you do something spontaneous?','select',['Yes','No'])
    ]]
  ]},
  {id:'mental',label:'Emotional & mental',icon:'brain',tone:'purple',groups:[
    ['Emotions and thoughts','brain',[
      field('emotions','Which emotions did you feel?','multi',['Happiness','Excitement','Peace','Satisfaction','Gratitude','Confidence','Hope','Anxiety','Fear','Sadness','Anger','Envy','Jealousy','Frustration','Guilt','Shame','Loneliness','Boredom','Numbness']),
      rating('emotionIntensity','Emotional intensity',intensity,'activity'),
      field('patterns','Which thought patterns did you notice?','multi',['Past rumination','Future worry','Result attachment','Social comparison','Overthinking','Catastrophizing','Self-criticism','Mind-wandering']),
      rating('thoughtIntensity','Thought intensity',intensity,'brain'),
      field('behaviours','Which behaviours got in your way?','multi',['Excessive scrolling','Procrastination','Impulsive spending','Unwanted habits','Avoidance']),
      field('description','What did you feel, and what triggered it?','textarea'),
      rating('goodFeeling','Positive feelings',['Felt no positive emotions', 'Felt some positive emotions', 'Felt strong positive emotions'],'happiness'),
      rating('badFeeling','Negative feelings',['Felt no negative emotions', 'Felt some negative emotions', 'Felt strong negative emotions'],'activity')
    ]]
  ]},
  {id:'finance',label:'Financial management',icon:'cash',tone:'money',groups:[
    ['Savings and spending','cash',[
      field('saved','Amount saved today (₹)','money'),
      rating('impulse','Spending control',['Avoided impulse purchases', 'Bought something I needed earlier than planned', 'Made an unnecessary impulse purchase'],'cash')
    ]]
  ]},
  {id:'reflection',label:'Daily reflection',icon:'journal',tone:'accent',groups:[
    ['My day','journal',[
      field('dayMode','How would you describe your day?','select',dayModes),
      field('friction','What helped or held you back?','multi',frictionOptions,{limit:3}),
      field('thoughts','How did your day go? What was on your mind?','textarea'),
      field('next','What’s next?','textarea')
    ]],
    ['Life in control','shield',[
      {key:'effort',label:'How much effort did you give?',type:'rating',choices:effort,icon:'target'},
      {key:'outcome',label:'How close did you come to your expected result?',type:'rating',choices:effort,icon:'target'},
      rating('reaction','How did you react?',['I panicked', 'I stayed calm', 'I felt happy'],'shield')
    ]]
  ]}
]
export const fieldsFor=section=>section.groups.flatMap(group=>group[2])
export const visible=(field,values)=>!field.parent||[3,5].includes(values[field.parent])
export function editField(section,values,key,value){
  const result={...values,[key]:value}
  for(const f of fieldsFor(section)) if(!visible(f,result))delete result[f.key]
  return result
}
export function saveSection(previous,date,section,values){
  const inputs={...previous?.inputs,[section.id]:structuredClone(values)}
  return {date,inputs,version:2,source:'preview',scores:{},series:{},achievements:previous?.achievements||[],completedTasks:previous?.completedTasks||[]}
}

export function updateHistory(rows,date,section,values){
  const current=rows.find(r=>r.date===date)
  const next=saveSection(current,date,section,values)
  const changedSavings=section.id==='finance'&&current?.inputs.finance?.saved!==values.saved
  const others=rows.filter(r=>r.date!==date).map(row=>{
    if(!changedSavings)return row
    // An allocation may span earlier dates. Hide stale figures until the server responds.
    const series={...row.series},scores={...row.scores}
    delete series.balance
    delete series.allocated
    delete scores.economic
    delete scores.life
    return {...row,series,scores}
  })
  return [...others,next].sort((a,b)=>a.date.localeCompare(b.date))
}
