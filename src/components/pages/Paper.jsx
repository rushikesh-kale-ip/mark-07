import React,{useLayoutEffect,useRef,useState} from 'react'

// Only these elements and attributes survive a round trip. Never insert saved HTML.
const tags=new Set(['B','I','STRONG','EM','S','STRIKE','U','DIV','P','BR','OL','UL','LI','H3','CODE','FONT','SPAN'])
const inks={'#172440':'black','#bd2842':'red','#1657b2':'blue'}
const prefix='M07.PAPER.1\n'
function pack(node,depth=0){
  if(node.nodeType===3)return node.data
  if(depth>30)return node.textContent
  const tag=tags.has(node.tagName)?node.tagName:'SPAN'
  const color=inks[node.getAttribute?.('color')]||''
  const style=tag==='OL'&&node.type==='a'?'a':color
  return [tag,style,Array.from(node.childNodes,n=>pack(n,depth+1))]
}
function unpack(entry,depth=0){
  if(typeof entry==='string')return document.createTextNode(entry)
  if(depth>32||!Array.isArray(entry)||!tags.has(entry[0])||!Array.isArray(entry[2]))throw Error()
  const [tag,attr,kids]=entry, el=document.createElement(tag)
  if(tag==='OL'&&attr==='a')el.type='a'
  if(tag==='FONT'&&Object.values(inks).includes(attr))el.color=Object.keys(inks).find(k=>inks[k]===attr)
  for(const child of kids)el.append(unpack(child,depth+1))
  return el
}
export default function Paper({text,onChange,readOnly,disabled}){
  const ref=useRef(), bookmark=useRef(null)
  const [kind,select]=useState('a')
  useLayoutEffect(()=>{
    const el=ref.current
    // Mobile keyboards can emit beforeinput without a physical Enter key.
    const before=e=>{if(!readOnly&&!disabled&&e.cancelable&&!e.isComposing&&e.inputType==='insertParagraph')enter(e)}
    el.addEventListener('beforeinput',before)
    return ()=>el.removeEventListener('beforeinput',before)
  },[disabled,readOnly,kind])
  useLayoutEffect(()=>{
    const el=ref.current
    if(text.startsWith(prefix)){
      try{el.replaceChildren(...JSON.parse(text.slice(prefix.length)).map(n=>unpack(n)));return}catch{}
    }
    el.textContent=text
  },[])
  function save(){
    if(disabled||readOnly)return
    const el=ref.current
    const value=el.children.length?prefix+JSON.stringify(Array.from(el.childNodes,n=>pack(n))):el.textContent
    onChange(value)
    remember()
  }
  function remember(){
    const s=window.getSelection()
    if(s.rangeCount&&ref.current.contains(s.anchorNode))bookmark.current=s.getRangeAt(0).cloneRange()
  }
  function command(name,arg=null){
    if(disabled||readOnly)return
    const el=ref.current,s=window.getSelection()
    if(!el.contains(s.anchorNode)){
      el.focus()
      if(bookmark.current&&el.contains(bookmark.current.startContainer)){
        s.removeAllRanges();s.addRange(bookmark.current)
      }
    }
    const current=()=>s.anchorNode?.parentElement?.closest('li')||s.anchorNode?.closest?.('li')
    const list=type=>{
      let parent=current()?.parentElement
      if(parent?.tagName!==(type==='•'?'UL':'OL'))document.execCommand(type==='•'?'insertUnorderedList':'insertOrderedList')
      parent=current()?.parentElement
      if(parent?.tagName==='OL')parent.type=type==='a'?'a':'1'
    }
    document.execCommand('styleWithCSS',false,false)
    if(name==='list')list(arg)
    else if(name==='indent'){
      if(current()){
        const before=current()
        document.execCommand('indent')
        if(current()&&before!==current()?.parentElement&&current().parentElement.parentElement.closest('li,ul,ol'))list(kind)
      }else document.execCommand('insertText',false,'    ')
    }else document.execCommand(name,false,arg)
    save()
  }
  function enter(event){
    const s=window.getSelection()
    if(!ref.current.contains(s.anchorNode)||!s.isCollapsed||s.anchorNode?.nodeType!==3||s.anchorNode.parentElement.closest('li'))return
    const before=s.anchorNode.data.slice(0,s.anchorOffset)
    const match=/(?:^|\n)(1\.|a\.|[-•])\s+([^\n]+)$/.exec(before)
    if(!match)return
    event.preventDefault()
    const start=before.lastIndexOf('\n')+1
    s.setBaseAndExtent(s.anchorNode,start,s.anchorNode,s.anchorOffset-match[2].length)
    document.execCommand('delete')
    command('list',match[1][0]==='-'?'•':match[1][0])
    const li=s.anchorNode.parentElement?.closest('li')||ref.current.querySelector('li:last-child')
    if(li)s.collapse(li,li.childNodes.length)
    document.execCommand('insertParagraph')
    save()
  }
  const buttons=[['B','bold'],['I','italic'],['U','underline'],['S̶','strikeThrough'],['1.','list','1'],['a.','list','a'],['•','list','•'],['→','indent'],['←','outdent'],['↶','undo'],['↷','redo'],['H','formatBlock','h3'],['☐','insertText','☐ '],['Code','insertText','`code`']]
  return <>
    {!readOnly&&<div className="pad-tools paper-tools">
      {buttons.map(([label,cmd,arg])=><button type="button" key={label} title={cmd+' '+(arg||'')} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd,arg)}>{label}</button>)}
      {Object.entries(inks).map(([color,label])=><button key={color} aria-label={label+' ink'} className={'ink-'+label} onMouseDown={e=>e.preventDefault()} onClick={()=>command('foreColor',color)}>●</button>)}
      <label>Tab style <select value={kind} onChange={e=>select(e.target.value)}><option>a</option><option>•</option><option>1</option></select></label>
    </div>}
    <div ref={ref} className="paper" aria-label="Note text" role="textbox" aria-multiline="true" aria-readonly={readOnly} tabIndex={0}
      contentEditable={!readOnly&&!disabled} suppressContentEditableWarning onInput={save} onKeyUp={remember} onMouseUp={remember} onBlur={remember}
      onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();command('insertText',e.clipboardData.getData('text/plain'))}}

      onKeyDown={e=>{
        if(e.nativeEvent.isComposing||readOnly||disabled)return
        if(e.key==='Tab'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();command(e.shiftKey?'outdent':'indent')}
        if(e.key==='Enter'&&!e.shiftKey)enter(e)
      }}/>
  </>
}
export {prefix}
