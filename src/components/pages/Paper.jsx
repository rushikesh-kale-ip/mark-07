import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'

// Only these elements and attributes survive a round trip. Never insert saved HTML.
const tags=new Set(['B','I','STRONG','EM','S','STRIKE','U','DIV','P','BR','OL','UL','LI','H3','CODE','FONT','SPAN'])
const inks={'#172440':'black','#bd2842':'red','#1657b2':'blue'}
const prefix='M07.PAPER.1\n'
const fonts=['Cascadia Code','Kalam','Comic Neue','Caveat','Handlee','Inter','Roboto','Georgia','Arial']
const sizes=['1','2','3','4','5','6','7']
const modes=['ruled','grid','numbered','sticky','blank']
const palette=[
  ['Ink','#172440'],['Gray','#64748b'],['White','#ffffff'],['Red','#bd2842'],
  ['Coral','#f87171'],['Orange','#ea580c'],['Amber','#d97706'],['Yellow','#facc15'],
  ['Lime','#84cc16'],['Green','#15803d'],['Teal','#0d9488'],['Sky','#38bdf8'],
  ['Blue','#1657b2'],['Purple','#9333ea'],['Pink','#db2777']
]
const defaultFont='Handlee'
const blockTags=new Set(['DIV','P','H3'])
function readPaper(text){
  if(text.startsWith(prefix))try{
    const nodes=JSON.parse(text.slice(prefix.length))
    if(!Array.isArray(nodes))throw Error()
    const meta=nodes[0]
    const attrs=Array.isArray(meta)&&meta[0]==='SPAN'&&Array.isArray(meta[2])&&!meta[2].length?meta[1]:null
    const hasMeta=attrs&&(modes.includes(attrs.paper)||fonts.includes(attrs.defaultFont))
    return {mode:hasMeta&&modes.includes(attrs.paper)?attrs.paper:'ruled',
      font:hasMeta&&fonts.includes(attrs.defaultFont)?attrs.defaultFont:defaultFont,
      nodes:hasMeta?nodes.slice(1):nodes}
  }catch{}
  return {mode:'ruled',font:defaultFont,nodes:null}
}
// Convert legacy generated counters into editable text, preserving inline markup.
function flattenLists(root){
  function convert(list,depth){
    const lines=document.createDocumentFragment()
    let index=1,alpha='a.'
    for(const li of [...list.children]){
      if(li.tagName!=='LI')continue
      const line=document.createElement('div')
      const marker=list.tagName==='UL'?'•':list.type==='a'?alpha:index+'.'
      const nested=[]
      for(const child of [...li.childNodes]){
        if(child.nodeType===1&&child.matches('ol,ul'))nested.push(child)
        else line.append(child)
      }
      const first=document.createTreeWalker(line,NodeFilter.SHOW_TEXT).nextNode()
      const markerText=document.createTextNode('    '.repeat(depth)+marker+' ')
      if(first){
        // Legacy markers inherited the style of the first text run.
        let target=first.parentElement,chain=[]
        while(target!==line){if(!blockTags.has(target.tagName))chain.unshift(target);target=target.parentElement}
        let parent=line
        const outer=chain[0]?.cloneNode(false)
        if(outer){
          line.prepend(outer);parent=outer
          for(const node of chain.slice(1)){const copy=node.cloneNode(false);parent.append(copy);parent=copy}
          parent.append(markerText)
        }else line.prepend(markerText)
      }else line.prepend(markerText)
      lines.append(line)
      for(const child of nested)lines.append(convert(child,depth+1))
      index++;alpha=nextMarker(alpha)
    }
    return lines
  }
  for(const list of [...root.querySelectorAll('ol,ul')]){
    if(root.contains(list)&&!list.parentElement.closest('ol,ul'))list.replaceWith(convert(list,0))
  }
}
function markerInfo(line){return /^([ \t\u00a0]*)([0-9]+\.|[a-zA-Z]{1,2}\.|[-•])([ \t\u00a0]+)/.exec(line)}
function nextMarker(marker){
  if(/^\d+\.$/.test(marker)){
    const n=Number(marker.slice(0,-1));return Number.isSafeInteger(n)&&n<Number.MAX_SAFE_INTEGER?(n+1)+'.':marker
  }
  if(/^[a-z]+\.$/i.test(marker)){
    const base=marker[0]===marker[0].toUpperCase()?65:97,letters=marker.slice(0,-1).split('')
    let carry=true
    for(let i=letters.length-1;i>=0&&carry;i--){
      const n=letters[i].charCodeAt(0)-base
      if(n===25)letters[i]=String.fromCharCode(base)
      else{letters[i]=String.fromCharCode(base+n+1);carry=false}
    }
    if(carry)letters.unshift(String.fromCharCode(base))
    return letters.join('')+'.'
  }
  return marker
}
const colorValue=value=>typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():''
function attributes(node,tag){
  const color=colorValue(node.getAttribute?.('color'))
  const face=node.getAttribute?.('face')?.replace(/^['"]|['"]$/g,'')
  const size=node.getAttribute?.('size')
  const attrs={}
  if(tag==='OL'&&node.type==='a')attrs.list='a'
  if(color)attrs.color=color
  if(fonts.includes(face))attrs.face=face
  if(sizes.includes(size))attrs.size=size
  return Object.keys(attrs).length?attrs:''
}
function pack(node,depth=0){
  if(node.nodeType===3)return node.data
  if(depth>30)return node.textContent
  const tag=tags.has(node.tagName)?node.tagName:'SPAN'
  return [tag,attributes(node,tag),Array.from(node.childNodes,n=>pack(n,depth+1))]
}
function unpack(entry,depth=0){
  if(typeof entry==='string')return document.createTextNode(entry)
  if(depth>32||!Array.isArray(entry)||!tags.has(entry[0])||!Array.isArray(entry[2]))throw Error()
  const [tag,attr,kids]=entry, el=document.createElement(tag)
  if(tag==='OL'&&(attr==='a'||attr?.list==='a'))el.type='a'
  if(tag==='FONT'){
    if(Object.values(inks).includes(attr))el.color=Object.keys(inks).find(k=>inks[k]===attr)
    if(colorValue(attr?.color))el.color=colorValue(attr.color)
    if(fonts.includes(attr?.face))el.face=attr.face
    if(sizes.includes(attr?.size))el.size=attr.size
  }
  for(const child of kids)el.append(unpack(child,depth+1))
  return el
}
export default function Paper({text,onChange,readOnly,disabled}){
  const ref=useRef(), bookmark=useRef(null), toolbar=useRef(null)
  const [kind,select]=useState('a')
  const [mode,setMode]=useState(()=>readPaper(text).mode)
  const [font,setFont]=useState(()=>readPaper(text).font)
  const [paletteOpen,setPaletteOpen]=useState(false),[ink,setInk]=useState('#1657b2')

  const [rowStart,setRowStart]=useState(0),[rowCount,setRowCount]=useState(24),[rowOffset,setRowOffset]=useState(0)
  const [activeFormats,setActiveFormats]=useState({})
  const canEdit=!disabled&&!readOnly
  function updateRows(){
    const el=ref.current;if(!el)return
    setRowStart(Math.floor(el.scrollTop/32));setRowOffset(el.scrollTop%32)
    setRowCount(Math.ceil(el.clientHeight/32)+2)
  }
  useLayoutEffect(()=>{
    const el=ref.current
    const doc=readPaper(text)
    if(doc.nodes){
      try{el.replaceChildren(...doc.nodes.map(n=>unpack(n)))}catch{el.textContent=text}
    }else el.textContent=text
    flattenLists(el)
    updateRows()
    const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(updateRows):null
    resize?.observe(el)
    return ()=>resize?.disconnect()
  },[])
  useLayoutEffect(()=>{
    const el=ref.current
    const before=e=>{if(canEdit&&e.cancelable&&!e.isComposing&&e.inputType==='insertParagraph')enter(e)}
    el.addEventListener('beforeinput',before)
    return ()=>el.removeEventListener('beforeinput',before)
  },[canEdit,kind,mode,font])
  useEffect(()=>{
    const changed=()=>{if(!toolbar.current?.contains(document.activeElement))remember()}
    document.addEventListener('selectionchange',changed)
    return ()=>document.removeEventListener('selectionchange',changed)
  },[])
  useEffect(()=>{
    if(!paletteOpen)return
    const close=e=>{if(!toolbar.current?.contains(e.target))setPaletteOpen(false)}
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[paletteOpen])
  function save(paperMode=mode,paperFont=font){
    if(!canEdit)return
    const el=ref.current
    const nodes=Array.from(el.childNodes,n=>pack(n))
    if(paperMode!=='ruled'||paperFont!==defaultFont)nodes.unshift(['SPAN',{paper:paperMode,defaultFont:paperFont},[]])
    onChange(el.children.length||paperMode!=='ruled'||paperFont!==defaultFont?prefix+JSON.stringify(nodes):el.textContent)
    remember()
  }
  function remember(){
    const s=window.getSelection(),el=ref.current
    if(s?.rangeCount&&el?.contains(s.anchorNode)&&el.contains(s.focusNode)){
      bookmark.current=s.getRangeAt(0).cloneRange()
      setActiveFormats(Object.fromEntries(['bold','italic','underline','strikeThrough'].map(k=>[k,document.queryCommandState(k)])))
    }
  }
  function selection(){
    const el=ref.current,s=window.getSelection()
    const saved=bookmark.current
    el.focus({preventScroll:true})
    if(saved&&el.contains(saved.startContainer)&&el.contains(saved.endContainer)){
      s.removeAllRanges();s.addRange(saved)
    }else if(!el.contains(s.anchorNode)){
      const range=document.createRange();range.selectNodeContents(el);range.collapse(false);s.removeAllRanges();s.addRange(range)
    }
    return s
  }
  // Map logical line offsets through styled text runs and line breaks.
  function lineContext(s){
    const root=ref.current
    if(!s?.rangeCount||!root.contains(s.anchorNode))return null
    const caret=s.getRangeAt(0)
    let block=caret.startContainer.nodeType===1?caret.startContainer:caret.startContainer.parentElement
    while(block!==root&&!blockTags.has(block.tagName))block=block.parentElement
    const positions=[]
    let value='',offset=null
    function boundary(node,i){
      if(node===caret.startContainer&&i===caret.startOffset)offset=value.length
      positions[value.length]=[node,i]
    }
    function walk(node){
      if(node.nodeType===3){
        for(let i=0;i<=node.data.length;i++){
          boundary(node,i)
          if(i<node.data.length)value+=node.data[i]
        }
      }else{
        const children=[...node.childNodes]
        for(let i=0;i<=children.length;i++){
          boundary(node,i)
          if(i===children.length)break
          const child=children[i]
          if(child.nodeType===1&&(child.tagName==='BR'||blockTags.has(child.tagName))){
            value+='\n';positions[value.length]=[node,i+1]
            if(child.tagName!=='BR'){walk(child);value+='\n';positions[value.length]=[node,i+1]}
          }else walk(child)
        }
      }
    }
    walk(block)
    if(offset===null)return null
    const start=offset===0?0:value.lastIndexOf('\n',offset-1)+1
    let end=value.indexOf('\n',offset);if(end<0)end=value.length
    return {before:value.slice(start,offset),all:value.slice(start,end),start,positions}
  }
  function selectOffsets(s,ctx,start,end){
    const range=document.createRange(),a=ctx.positions[ctx.start+start],b=ctx.positions[ctx.start+end]
    if(!a||!b)return false
    range.setStart(...a);range.setEnd(...b);s.removeAllRanges();s.addRange(range);return true
  }
  function insert(value){document.execCommand('insertText',false,value)}
  function command(name,arg=null,restore=true){
    if(!canEdit)return
    const s=restore?selection():window.getSelection()
    if(!ref.current.contains(s.anchorNode))return
    document.execCommand('styleWithCSS',false,false)
    const ctx=['list','indent','outdent'].includes(name)?lineContext(s):null,marker=ctx&&markerInfo(ctx.all)
    if(name==='list'&&ctx){
      const lead=marker?marker[1]:ctx.all.match(/^[ \t\u00a0]*/)[0]
      const label=arg==='•'?'•':arg+'.'
      if(selectOffsets(s,ctx,0,marker?marker[0].length:lead.length))insert(lead+label+' ')
    }else if(name==='indent'||name==='outdent'){
      if(ctx&&s.isCollapsed){
        const lead=ctx.all.match(/^[ \t\u00a0]*/)[0]
        const atPrefix=marker&&ctx.before.length<=marker[0].length
        if(name==='indent'&&atPrefix){
          const label=kind==='•'?'•':kind+'.'
          if(selectOffsets(s,ctx,0,marker[0].length))insert(lead+'    '+label+' ')
        }else if(name==='outdent'&&lead.length){
          const count=lead.startsWith('\t')?1:Math.min(4,lead.length)
          if(selectOffsets(s,ctx,0,count))document.execCommand('delete')
        }else if(name==='indent')insert('    ')
      }else if(name==='indent')insert('    ')
    }else document.execCommand(name,false,arg)
    save()
  }
  function enter(event){
    const s=window.getSelection()
    if(!s?.isCollapsed)return
    const ctx=lineContext(s),match=ctx&&markerInfo(ctx.before)
    if(!match)return
    event.preventDefault()
    if(!ctx.all.slice(match[0].length).trim()){
      if(selectOffsets(s,ctx,0,ctx.all.length))document.execCommand('delete')
    }else insert('\n'+match[1]+nextMarker(match[2])+' ')
    save()
  }
  const button=(label,cmd,arg=null,tip=cmd)=> <button type="button" key={cmd+String(arg)} className={'paper-command paper-'+cmd} title={tip} aria-label={tip}
    aria-pressed={Object.hasOwn(activeFormats,cmd)?activeFormats[cmd]:undefined} disabled={disabled}
    onPointerDown={e=>{remember();e.preventDefault()}} onClick={()=>command(cmd,arg)}>{label}</button>
  return <>
    {!readOnly&&<div className="pad-tools paper-tools paper-tools-modern" ref={toolbar}>
      <div className="paper-tool-group">
        <select aria-label="Default font" title="Default font for this note" value={font} disabled={disabled} onPointerDown={remember} onChange={e=>{setFont(e.target.value);save(mode,e.target.value)}}>
          {fonts.map(f=><option key={f} value={f} style={{fontFamily:f}}>Default: {f}</option>)}
        </select>
        <select aria-label="Font" value="" disabled={disabled} onPointerDown={remember} onChange={e=>{if(e.target.value)command('fontName',e.target.value)}}>
          <option value="" disabled>Font</option>{fonts.map(f=><option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
        </select>
        <select aria-label="Font size" value="" disabled={disabled} onPointerDown={remember} onChange={e=>{if(e.target.value)command('fontSize',e.target.value)}}>
          <option value="" disabled>Size</option>{sizes.map((n,i)=><option key={n} value={n}>{[12,14,16,18,24,32,48][i]}</option>)}</select>
        <div className="paper-palette-wrap">
          <button type="button" title="Text colour" aria-label="Text colour" aria-expanded={paletteOpen} disabled={disabled} onPointerDown={e=>{remember();e.preventDefault()}} onClick={()=>setPaletteOpen(!paletteOpen)}><span className="paper-ink-glyph" style={{borderBottomColor:ink}}>A</span><span aria-hidden="true">⌄</span></button>
          {paletteOpen&&<div className="paper-palette" role="group" aria-label="Text colours">
            {palette.map(([label,color])=><button type="button" key={color} title={label} aria-label={label+' ink'} aria-pressed={ink===color} style={{backgroundColor:color}} onPointerDown={e=>e.preventDefault()} onClick={()=>{setInk(color);command('foreColor',color);setPaletteOpen(false)}}/>)}
          </div>}
        </div>
      </div>
      <div className="paper-tool-group">
        {button('B','bold',null,'Bold')}{button('I','italic',null,'Italic')}{button('U','underline',null,'Underline')}{button('S','strikeThrough',null,'Strikethrough')}
        {button('H','formatBlock','h3','Heading')}{button('Tx','removeFormat',null,'Clear formatting')}
      </div>
      <div className="paper-tool-group">
        {button('1.','list','1','Numbered list')}{button('a.','list','a','Alphabetic list')}{button('•','list','•','Bulleted list')}
        {button('⇥','indent',null,'Indent')}{button('⇤','outdent',null,'Outdent')}{button('☐','insertText','☐ ','Checkbox')}
        <select aria-label="Tab list style" title="Nested list style" value={kind} onPointerDown={remember} onChange={e=>select(e.target.value)}><option value="a">Tab: a.</option><option value="•">Tab: •</option><option value="1">Tab: 1.</option></select>
      </div>
      <div className="paper-tool-group">
        {button('↶','undo',null,'Undo')}{button('↷','redo',null,'Redo')}
        <select aria-label="Paper style" value={mode} disabled={disabled} onChange={e=>{setMode(e.target.value);save(e.target.value)}}>
          <option value="ruled">Ruled</option><option value="grid">Grid</option><option value="numbered">Numbered</option><option value="sticky">Sticky note</option><option value="blank">Plain</option>
        </select>
      </div>
    </div>}
    <div className="paper-canvas" data-paper-mode={mode}>
      {mode==='numbered'&&<div className="paper-number-gutter" aria-hidden="true" style={{transform:`translateY(-${rowOffset}px)`}}>{Array.from({length:rowCount},(_,i)=><span key={i}>{rowStart+i+1}</span>)}</div>}
      <div ref={ref} className="paper" style={{fontFamily:'"'+font+'", '+(font==='Cascadia Code'?'monospace':'sans-serif')}} data-paper-mode={mode} aria-label="Note text" role="textbox" aria-multiline="true" aria-readonly={readOnly} tabIndex={0}
        contentEditable={canEdit} suppressContentEditableWarning onInput={()=>save()} onKeyUp={remember} onMouseUp={remember} onBlur={remember} onScroll={updateRows}
        onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();command('insertText',e.clipboardData.getData('text/plain'),false)}}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing||!canEdit)return
          if(e.key==='Tab'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();command(e.shiftKey?'outdent':'indent',null,false)}
          if(e.key==='Enter'&&!e.shiftKey)enter(e)
        }}/>
    </div>
  </>
}
export {prefix}
