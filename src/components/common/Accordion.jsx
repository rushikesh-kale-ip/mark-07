import React from 'react'

export function scrollToSection(summary) {
  if (!summary) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    summary.closest('.glass-app')?.dataset.motion === 'reduce'
  summary.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
}

export default function Accordion({title,children,section='scores',className=''}) {
  return <details className={'m07-history-section m07-accordion '+className} data-section={section}
    onToggle={event=>{
      const node=event.currentTarget
      if(node.open) requestAnimationFrame(()=>{if(node.open&&node.isConnected)scrollToSection(node.querySelector('summary'))})
    }}>
    <summary><strong>{title}</strong><span className="m07-fold-state" aria-hidden="true"><i/></span></summary>
    <div className="m07-accordion-content">{children}</div>
  </details>
}
