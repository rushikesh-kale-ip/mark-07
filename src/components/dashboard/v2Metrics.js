// Display metadata only; numerical values, ranks and averages are returned by Apex.
export const coreCards=[
  ['health','Physical health','health','green','Overview'],
  ['career','Career & work','career','career','Career'],
  ['wellness','Wellness','lotus','pink','Wellness'],
  ['mental','Mental wellbeing','brain','purple','Mental'],
  ['happiness','Happiness','happiness','gold','Behaviour'],
  ['economic','Savings goal','cash','money','Savings']
]
export const traitCards=[
  ['selfControl','Self-control','shield','accent','Behaviour'],
  ['willpower','Willpower practice','target','spiritual','Training'],
  ['intelligence','Intellectual practice','skills','career','Overview'],
  ['focus','Focus support','target','purple','Training'],
  ['comfortZone','Comfort-zone activity','activity','pink','Behaviour'],
  ['recovery','Recovery support','moon','green','Overview'],
  ['endurance','Endurance','gym','green','Training'],
  ['consistency','Work consistency','calendar','accent','Behaviour'],
  ['workStrain','Work strain','activity','brown','Overview'],
  ['execution','Execution','bolt','execution','Behaviour'],
  ['discipline','Discipline','clock','discipline','Behaviour'],
  ['control','Life in control','shield','accent','Reflection'],
  ['coverage','Form coverage','check','coverage','Overview'],
  ['checkinConsistency','Check-in consistency','calendar','accent','Behaviour']
]
export const badgeCards=traitCards.filter(([key])=>['discipline','selfControl','willpower','intelligence','execution','comfortZone'].includes(key))
export function metricValue(overview,key) {
  const rolling=['consistency','checkinConsistency','workStrain'].includes(key)
  const value=rolling?overview?.rolling?.[key]:overview?.averages?.[key]
  return {value:typeof value==='number'&&Number.isFinite(value)?value:null,
    count:rolling?null:overview?.sampleCounts?.[key]??null,
    badge:overview?.badges?.[key]??null,rolling}
}


// Current goal progress is supplied by Apex finance; historical averages remain separate.
export function savingsMetric(overview) {
  const finance=overview?.currentFinance
  const progress=finance?.goalProgress
  return {value:Number.isFinite(progress)?progress:null,
    goal:finance?.goal??overview?.profile?.savingsGoal??null,
    unavailable:overview?.financeUnavailable===true,loading:overview?.financeLoading===true,
    totalSaved:finance?.totalSaved??null}
}
