import {dateKey,localDay,shift} from '../../src/components/dashboard/dates.js'

// Example server responses. Only dates are positioned relative to the demo day.
// No derived scores, XP, balances or event rules run in this client.
export const skills=['Communication','English fluency','Diplomacy','Salesforce','AI','Video editing','Script writing']
export const sampleProfile={openingBalance:-200000,savingsGoal:300000}
const base={
  health:{dayType:'Normal',sleepQuality:4,bedtime:'23:00',wakeTime:'07:00',morningEnergy:4,skin:3,hair:5,body:3,oral:5,badFood:3,goodFood:4,water:5,gym:3,pranayama:5,yoga:'NA',surya:'NA',cardio:3,meditation:3,outdoor:'Yes'},
  career:{office:4,grind:5,topic:'DSA',sideHustle:3},
  wellness:{creative:3,learning:5,skill:'Communication',entertainment:4,spiritual:3,mpds:5,switching:3,timeManagement:5,spontaneous:'No'},
  mental:{emotions:['Peace','Satisfaction'],emotionIntensity:3,patterns:['Future worry'],thoughtIntensity:2,behaviours:[],description:'I felt calmer after my walk.',goodFeeling:5,badFeeling:1},
  finance:{impulse:1},
  reflection:{dayMode:'Flow and Peak',friction:['Deep Focus'],thoughts:'Finished a tough practice problem.',next:'Record a short voice-over.',effort:80,outcome:80,reaction:5}
}
function example(date,overrides,scores,series,achievements,completedTasks){
  const inputs=structuredClone(base)
  for(const [section,values] of Object.entries(overrides))Object.assign(inputs[section],values)
  return {date,version:2,source:'sample',inputs,scores,series,achievements,completedTasks}
}
export function sampleHistory(today){
  const day=n=>dateKey(shift(localDay(today),n))
  return [
    example(day(-3),{
      health:{sleepQuality:3,bedtime:'00:30',wakeTime:'07:30',morningEnergy:2,gym:'NA',cardio:5,meditation:1,water:3,goodFood:3},
      career:{office:2,grind:3,sideHustle:1},wellness:{creative:1,learning:3,entertainment:2,spiritual:2,mpds:3,switching:1,timeManagement:3},
      mental:{emotions:['Anxiety'],emotionIntensity:4,patterns:['Future worry','Overthinking'],thoughtIntensity:4,behaviours:['Procrastination'],goodFeeling:1,badFeeling:3},
      reflection:{dayMode:'Drained and pushing',effort:60,outcome:40,reaction:3,thoughts:'Switched between too many tasks.'}
    },{sleep:30,hygiene:80,nutrition:60,activity:73,health:57,career:40,wellness:43,mental:41,life:48,intelligence:42.5,recovery:52,coverage:100,focus:20,endurance:100,strength:40,stamina:76,flexibility:60,mobility:60,energy:48,willpower:42,happiness:35,consistency:45,selfControl:64,comfortZone:50,discipline:43,execution:58,control:54,xp:35},
    {emotion:1,thoughts:6,negative:3,bedtime:24.5,wakeTime:7.5,balance:-190000,allocated:10000},['First check-in'],['Review practice plan']),
    example(day(-2),{
      health:{morningEnergy:3,bedtime:'23:30',wakeTime:'07:30',gym:4,cardio:'NA',skin:5,pranayama:3,yoga:3},
      career:{office:3,grind:3,topic:'AI'},wellness:{creative:5,mpds:4,timeManagement:3},
      mental:{emotions:['Anxiety','Hope'],behaviours:['Excessive scrolling'],goodFeeling:3,badFeeling:3},
      reflection:{effort:80,outcome:60,reaction:3}
    },{sleep:65,hygiene:90,nutrition:80,activity:65,health:72,career:60,wellness:74,mental:66,life:69,intelligence:80,recovery:68,coverage:100,focus:60,endurance:80,strength:80,stamina:60,flexibility:60,mobility:60,energy:64,willpower:68,happiness:55,consistency:57,selfControl:80,comfortZone:50,discipline:71,execution:65,control:72,xp:56},
    {emotion:3,thoughts:3,negative:3,bedtime:23.5,wakeTime:7.5,balance:-180000,allocated:10000},[],['Review AI notes','Prepare a demo']),
    example(day(-1),{finance:{saved:30000}},
    {sleep:80,hygiene:80,nutrition:80,activity:70,health:77,career:80,wellness:80,mental:88,economic:10,life:79,intelligence:87.5,recovery:83,coverage:100,focus:60,endurance:60,strength:60,stamina:80,energy:83,willpower:87,happiness:90,consistency:70,selfControl:94,comfortZone:50,discipline:86,execution:85,control:92,xp:73},
    {emotion:5,thoughts:3,negative:0,bedtime:23,wakeTime:7,balance:-170000,allocated:10000},['Balanced life'],['Complete DSA practice'])
  ]
}
