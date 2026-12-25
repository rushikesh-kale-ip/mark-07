import React from 'react'

export default function GlassCard({ as: Surface = 'section', className = '', children, ...props }) {
  return (
    <Surface className={`glass-card ${className}`.trim()} {...props}>
      {children}
    </Surface>
  )
}
