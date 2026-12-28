import {dayModes,frictionOptions} from '../live/recordModel.js'

const rating=(key,label,labels,icon,na=false)=>{
  const values=labels.length===3?[1,3,5]:[1,2,3,4,5]
  const choices=values.map((v,i)=>[v,labels[i]])
  if(na) choices.push(['NA','Not applicable'])
  return {key,label,choices,icon,type:'rating'}
}
const field=(key,label,type,options,extra={})=>({key,label,type,options,...extra})
const training=['Not done','A little','Dedicated practice']
const intensity=['Very low','Low','Moderate','High','Very high']
const feeling=['None','A little','A lot']
const effort=[20,40,60,80,100].map(v=>[v,v+'%'])
const health=[
  ['Sleep','moon',[
    field('dayType','Day type / recovery','select',['Normal','Weekend','Holiday','Recovery','Travel','Emergency','Custom']),
    rating('sleepQuality','Sleep quality',['No sleep','Very disturbed sleep','Too little sleep','Good sleep','Deep, restful sleep'],'moon'),
    field('bedtime','Bedtime','time'),field('wakeTime','Wake-up time','time'),
    rating('morningEnergy','Morning energy',['Very tired','Very sleepy','Good','Fresh','Very fresh and energetic'],'sun')
  ]],
  ['Personal care','hygiene',[
    rating('skin','Skincare',['None','Average','More'],'sparkle'),
    rating('hair','Haircare',['None','Average','More'],'hygiene'),
    rating('body','Body care',['None','Morning routine on time','Morning and 5 pm routine with frequent handwashing'],'hygiene'),
    rating('oral','Oral care',['None','Once','Twice'],'hygiene')
  ]],
  ['Nutrition','nutrition',[
    rating('badFood','Foods I wanted to limit',['A lot','Moderate portion','None'],'nutrition'),
    rating('goodFood','Meal quality',['No meals','Oily or outside food','Usual meals','Usual meals with fruit','Best for my routine'],'nutrition'),
    rating('water','Water intake',['Low','Moderate','Good'],'water')
  ]],
  ['Activity','activity',[
    rating('gym','Gym',['None','Light','Average','Heavy','Pushed hard'],'gym',true),
    rating('pranayama','Pranayama',training,'wind'),
    rating('yoga','Yogasana',training,'lotus',true),
    rating('surya','Surya Namaskar',training,'sun',true),
    rating('cardio','Cardio',training,'activity',true),
    rating('meditation','Meditation',['None','A little','Deep'],'lotus'),
    field('outdoor','Outdoor activity','select',['Yes','NA'])
  ]]
]
export const sections=[
  {id:'health',label:'Health',icon:'health',tone:'green',groups:health},
  {id:'career',label:'Career & work',icon:'career',tone:'career',groups:[
    ['Work and learning','career',[
      rating('office','Office experience',['Abusive environment','Overloaded or stressed','Work-life balance','Lighter work, more learning','Challenging and educational'],'career',true),
      rating('grind','Personal grind',['None','Research only','Hands-on work'],'code'),
      field('topic','Focus area','select',['DSA','System design','Technical learning','AI'],{parent:'grind'}),
      rating('sideHustle','Side hustle',['None','Planning','Active work'],'target')
    ]]
  ]},
  {id:'wellness',label:'Wellness',icon:'creativity',tone:'pink',groups:[
    ['Creativity and skills','creativity',[
      rating('creative','Creative learning',['None','Tried something','Focused practice'],'creativity'),
      rating('learning','Skill learning',['Not applicable','Tried something','Focused practice'],'skills'),
      field('skill','Active skill','skill',null,{parent:'learning'}),
      rating('entertainment','Entertainment',['None','A little','Moderate','Enjoyable','Very enjoyable'],'happiness'),
      rating('spiritual','Spiritual practice',['None','A little','Moderate','Good','Deep'],'lotus')
    ]],
    ['Habits and planning','clock',[
      rating('mpds','MPDS',['MPDS','MPD','MP','M','N/A'],'shield'),
      rating('switching','Context switching',['Difficult','Average','Seamless'],'refresh'),
      rating('timeManagement','Time management',['Poor','Good','Best'],'clock'),
      field('spontaneous','Spontaneous plan done','select',['Yes','No'])
    ]]
  ]},
  {id:'mental',label:'Emotional & mental',icon:'brain',tone:'purple',groups:[
    ['Emotions and thoughts','brain',[
      field('emotions','Emotions','multi',['Happiness','Excitement','Peace','Satisfaction','Gratitude','Confidence','Hope','Anxiety','Fear','Sadness','Anger','Envy','Jealousy','Frustration','Guilt','Shame','Loneliness','Boredom','Numbness']),
      rating('emotionIntensity','Emotional intensity',intensity,'activity'),
      field('patterns','Thought patterns','multi',['Past rumination','Future worry','Result attachment','Social comparison','Overthinking','Catastrophizing','Self-criticism','Mind-wandering']),
      rating('thoughtIntensity','Thought intensity',intensity,'brain'),
      field('behaviours','Negative behaviours','multi',['Excessive scrolling','Procrastination','Impulsive spending','Unwanted habits','Avoidance']),
      field('description','Describe what I feel','textarea'),
      rating('goodFeeling','Good feelings',feeling,'happiness'),
      rating('badFeeling','Bad feelings',feeling,'activity')
    ]]
  ]},
  {id:'finance',label:'Financial management',icon:'cash',tone:'money',groups:[
    ['Savings and spending','cash',[
      field('saved','Amount saved today (₹)','money'),
      rating('impulse','Impulsive spending',['None','Needed, but could wait','Emotional or unnecessary purchase'],'cash')
    ]]
  ]},
  {id:'reflection',label:'Daily reflection',icon:'journal',tone:'accent',groups:[
    ['My day','journal',[
      field('dayMode','How was your day?','select',dayModes),
      field('friction','Friction and boosters','multi',frictionOptions,{limit:3}),
      field('thoughts','How was the day? What were you thinking?','textarea'),
      field('next','What’s next?','textarea')
    ]],
    ['Life in control','shield',[
      {key:'effort',label:'I did my best',type:'rating',choices:effort,icon:'target'},
      {key:'outcome',label:'I got the expected result',type:'rating',choices:effort,icon:'target'},
      rating('reaction','How did you react?',['Panic','Normal','Happy'],'shield')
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
