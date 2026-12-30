import React,{useEffect,useRef} from 'react'
import GlassCard from './GlassCard'
import Icon from './Icon'

export default function RecordEditor({title,editing,onClose,children,initialOpen=false}){
  const panel=useRef(null)
  useEffect(()=>{
    const node=panel.current
    node.open=editing||initialOpen||window.matchMedia('(min-width: 901px)').matches
    if(editing)node.scrollIntoView({block:'nearest'})
  },[editing,initialOpen])
  return <GlassCard className="record-editor">
    <details ref={panel} open={editing||initialOpen}>
      <summary><Icon name={editing?'edit':'plus'}/>{title}</summary>
      {children}
      {editing&&<button type="button" className="text-link" onClick={onClose}>Cancel edit</button>}
    </details>
  </GlassCard>
}
