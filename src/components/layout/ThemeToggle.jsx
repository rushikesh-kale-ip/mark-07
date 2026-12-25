import React from 'react'
import { useTheme } from '../../theme/ThemeProvider'
import Icon from '../common/Icon'

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const light = theme === 'light'
  const label = light ? 'Use dark theme' : 'Use light theme'

  return (
    <button type="button" className="round-control theme-toggle" aria-label={label} title={label} onClick={toggleTheme}>
      <Icon key={theme} name={light ? 'moon' : 'sun'} />
    </button>
  )
}
