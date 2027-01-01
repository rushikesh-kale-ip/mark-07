export const personalPages = {
  '/profile': 'My Profile',
  '/phase': 'Phase of Life',
  '/backup': 'Data & account backup',
  '/preferences': 'Appearance & accessibility'
}

// Only these existing hash routes can be restored after sign-in.
export const pages = {
  '/dashboard': 'Dashboard',
  '/today': 'Today’s Day',
  '/tasks': 'Tasks',
  '/journal': 'Journal',
  '/today-score': 'Today’s Score',
  '/progress': 'Progress',
  '/calendar': 'Calendar',
  '/rewards': 'Rewards',
  '/library': 'Notes & mindset',
  '/configuration': 'Configuration',
  '/studio': 'Reminders & rewards',
  '/superintelligence': 'Superintelligence',
  '/ai-summary': 'AI summary',
  '/notepad': 'Notepad',
  '/plans': 'Plans',
  '/notification-settings': 'PWA Notifications',
  '/notes': 'Notes & mindset',
  '/time-log': 'Daily Log',
  '/settings': 'Settings',
  '/skills': 'Skills',
  '/personality': 'My Personality',
  '/phase': 'Phase of Life',
  '/goals': 'Goals & challenges',
  '/preferences': 'Preferences',
  '/backup': 'Backup',
  ...personalPages
}

export const primaryNavigation = [
  { label: 'Home', icon: 'home', to: '/dashboard' },
  { label: 'Configuration', icon: 'settings', to: '/configuration' },
  { label: 'Progress', icon: 'progress', to: '/progress' },
  { label: 'Calendar', icon: 'calendar', to: '/calendar' },
  { label: 'Rewards', icon: 'rewards', to: '/rewards' }
]
