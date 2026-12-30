import React from 'react'
import Icon from './Icon'

export default function ThemeToggle({theme,onChange}){
  const dark=theme==='dark'
  return <button type="button" className="m07-theme-toggle round-control" aria-label={dark?'Switch to light theme':'Switch to dark theme'} aria-pressed={dark} onClick={()=>onChange(dark?'light':'dark')}><Icon name={dark?'sun':'moon'}/></button>
}
