export const personalPages = {
  '/profile': 'My Profile',
  '/personality': 'My Personality',
  '/phase': 'Phase of Life',
  '/goals': 'My Goals',
  '/finance': 'Financial Overview',
  '/preferences': 'Preferences'
}

// Only these existing hash routes can be restored after sign-in.
export const pages = {
  '/dashboard': 'Dashboard',
  '/today': 'Today',
  '/tasks': 'Tasks',
  '/journal': 'Journal',
  '/progress': 'Progress',
  '/calendar': 'Calendar',
  '/rewards': 'Rewards',
  '/library': 'Library',
  '/settings': 'Settings',
  '/skills': 'Skills',
  '/configuration': 'Record configuration',
  '/backup': 'Backup',
  '/notifications': 'Notifications',
  ...personalPages
}

export const primaryNavigation = [
  { label: 'Home', icon: 'home', to: '/dashboard' },
  { label: 'Library', icon: 'library', to: '/library' },
  { label: 'Progress', icon: 'progress', to: '/progress' },
  { label: 'Calendar', icon: 'calendar', to: '/calendar' },
  { label: 'Rewards', icon: 'rewards', to: '/rewards' }
]

export const dailyNavigation = [
  { to: '/tasks', icon: 'tasks' },
  { to: '/journal', icon: 'journal' }
]
