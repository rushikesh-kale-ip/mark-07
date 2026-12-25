// Preview of the dashboard response. Scores and titles will come from Salesforce.
export const dashboardPreview = {
  phase: { number: '2.1', name: 'Building momentum', day: 36, totalDays: 120 },
  metrics: {
    health: { score: 84, title: 'Guardian', xp: 31, detail: 'Sleep, nutrition, movement and recovery' },
    career: { score: 72, title: 'Developer', xp: 24, detail: 'Professional learning and work' },
    creativity: { score: 68, title: 'Creator', xp: 23, detail: 'Creative practice and projects' },
    happiness: { score: 1.75, title: 'Stable', changePercent: 8, detail: 'Energy relative to exhaustion' },
    skills: { score: 78, title: 'Practitioner', xp: 28, detail: 'Communication, confidence and personal development' }
  }
}

export const history = [62, 34, 78, 66, 73, 80, 69, 75, 29, 76, 86, 81, 90, 78]
export const statuses = ['achieved', 'partial', 'rest', 'achieved', 'achieved', 'missed', 'achieved']
export const rewards = {
  level: 5, name: 'Builder', xp: 4160, next: 5000,
  tracks: {
    health: [1300, 2000, 'Warrior'],
    career: [1200, 2000, 'Specialist'],
    creativity: [660, 1000, 'Innovator'],
    skills: [1000, 2000, 'Mentor']
  },
  unlocked: ['First step', 'Steady practice', 'Guardian'],
  locked: ['Warrior', 'Mentor', 'Innovator']
}

export const dailyHistory = history.map((score, i) => {
  const offset = history.length - 1 - i
  const metrics = offset === 0 ? dashboardPreview.metrics : {
    health: { score: score + 4 },
    career: { score: score - 3 },
    creativity: { score: score - 5 },
    happiness: { score: [1.4, 1.6, 1.9][i % 3] },
    skills: { score: score + 2 }
  }
  return { score, status: statuses[offset % statuses.length], metrics }
})

export function sampleTasks(date) {
  return [
    { name: 'Plan the day', time: '08:30', completed: [date] },
    { name: 'Practice a skill', time: '17:30' },
    { name: 'Evening reflection', time: '21:00' }
  ].map(task => ({ ...task, date, type: 'Task' }))
}

export const collections = [
  'Current Lifestyle', 'Prayer', 'Affirmations & Manifestation', 'Mental Architecture',
  'Recovery Protocols', 'Health Knowledge', 'Personal Development', 'Professional Knowledge', 'Personal Archive'
]

export const reading = [
  ['Daily routine', 'Choose one priority before opening the inbox. Leave a little time between meetings.'],
  ['Gratitude', 'Recall one kindness from today. Who made it possible?'],
  ['What I can control', 'I can choose the next small step, even when the outcome is uncertain.'],
  ['Context switching', 'Before switching tasks, write down the next action so it is easy to return.'],
  ['Low-energy days', 'Choose a smaller task or plan a rest day. Leave the rest for tomorrow.'],
  ['Sleep journal', 'Record when you went to bed and how rested you felt the next morning.'],
  ['Listening', 'Summarize what you heard and check your understanding before responding.'],
  ['Learning roadmap', 'Pick a topic, build a small example and explain one decision in your own words.'],
  ['Life lessons', 'Keep a note about a choice that worked well and what made it possible.']
].map(([title, body], id) => ({ id, title, body, category: collections[id] }))

export const notices = [
  { id: 'focus', title: 'Review your daily focus', type: 'Reminder', to: '/tasks' },
  { id: 'badge', title: 'Guardian badge unlocked', type: 'Achievement', to: '/rewards' },
  { id: 'week', title: 'Your weekly trend is ready', type: 'Progress', to: '/progress' },
  { id: 'reflection', title: 'Take a moment to reflect', type: 'Reminder', to: '/journal' }
]
export const profilePreview = {
  goals: [['Practice communication', 8, 12], ['Complete learning sessions', 6, 10], ['Write reflections', 14, 20]],
  traits: [['Curiosity', 'Explore one new idea each week.'], ['Communication', 'Practise a short explanation and ask for feedback.'], ['Focus', 'Reserve time for one task without interruptions.']],
  income: 60000, expenses: 37000, savingsGoal: 30000
}
