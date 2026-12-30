import React,{createContext,useContext,useId} from 'react'
import Icon from './Icon'

const Group=createContext(null)
export function AccordionGroup({children}){
  const name=useId()
  return <Group.Provider value={name}><div className="m07-accordion-group">{children}</div></Group.Provider>
}

export function scrollToSection(summary) {
  if (!summary) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    summary.closest('.glass-app')?.dataset.motion === 'reduce'
  summary.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
}

export default function Accordion({title,children,section='scores',className='',icon='progress',tone='accent',meta}) {
  const group=useContext(Group)
  return <details name={group||undefined} className={'m07-history-section m07-accordion '+className} data-section={section}
    style={{'--accordion-accent':'var(--'+tone+')'}}
    onToggle={event=>{
      const node=event.currentTarget
      if(!node.open)return
      // Fallback for older WebViews without native exclusive details support.
      if(group)for(const other of node.closest('.m07-accordion-group').querySelectorAll('details[open]')){
        if(other!==node&&other.getAttribute('name')===group)other.open=false
      }
      requestAnimationFrame(()=>{if(node.open&&node.isConnected)scrollToSection(node.querySelector('summary'))})
    }}>
    <summary><span className="m07-accordion-title"><span className="m07-accordion-icon"><Icon name={icon}/></span><strong>{title}</strong></span>{meta!=null&&<small className="m07-accordion-meta">{meta}</small>}<span className="m07-fold-state" aria-hidden="true"><i/></span></summary>
    <div className="m07-accordion-content">{children}</div>
  </details>
}
