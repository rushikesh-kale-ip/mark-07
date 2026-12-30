import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installTouchMotion,playTouchRouteMotion} from '../src/services/touchMotion.js'

test('touch feedback starts immediately, cancels on scroll, restarts on tap, and respects motion settings',()=>{
  const listeners=new Map(),classes=new Set()
  let reduced=false,appReduced=false
  const target={
    classList:{add:key=>classes.add(key),remove:key=>classes.delete(key)},
    closest:selector=>selector==='[data-motion=reduce]'?(appReduced?target:null):selector===':disabled'?null:target,
    offsetWidth:100
  }
  const originalDocument=globalThis.document,originalMatch=globalThis.matchMedia
  globalThis.document={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name)=>listeners.delete(name)}
  globalThis.matchMedia=query=>({matches:query.includes('reduced-motion')?reduced:true})
  const emit=(name,extra={})=>listeners.get(name)({target,pointerType:'touch',pointerId:1,isPrimary:true,clientX:0,clientY:0,detail:1,...extra})
  const hasMotion=()=>classes.has('m07-touch-motion')
  const cleanup=installTouchMotion()
  try{
    emit('pointerdown')
    assert.equal(hasMotion(),true)
    emit('pointermove',{clientX:40})
    assert.equal(hasMotion(),false)
    emit('pointerdown');emit('pointerup')
    assert.equal(hasMotion(),true)
    emit('pointerdown');emit('pointercancel')
    assert.equal(hasMotion(),false)
    emit('click',{pointerType:undefined})
    assert.equal(hasMotion(),true)
    emit('pointerdown');emit('pointercancel')
    reduced=true
    emit('pointerdown')
    assert.equal(hasMotion(),false)
    reduced=false;appReduced=true
    emit('pointerdown')
    assert.equal(hasMotion(),false)
    appReduced=false
    const animation={}
    const page={closest:()=>null,getAnimations:()=>[],animate:()=>animation}
    playTouchRouteMotion(page)
    assert.equal(animation.id,'m07-route-motion')
  }finally{
    cleanup()
    globalThis.document=originalDocument
    globalThis.matchMedia=originalMatch
  }
  assert.equal(listeners.size,0)
  assert.equal(hasMotion(),false)
})

test('tap ring survives card removal, stays single on click, and clears after animation',()=>{
  const listeners=new Map(),rings=new Set()
  const prevDoc=globalThis.document,prevMedia=globalThis.matchMedia
  const animation={}
  globalThis.document={
    body:{appendChild:ring=>rings.add(ring)},
    createElement:()=>({style:{},setAttribute(){},animate:()=>animation,remove(){rings.delete(this)}}),
    addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)
  }
  globalThis.matchMedia=()=>({matches:false})
  const target={classList:{add(){},remove(){}},matches:()=>true,closest:selector=>selector.startsWith('.')?target:null}
  const send=(name,x=60)=>listeners.get(name)({target,pointerType:'touch',pointerId:2,clientX:x,clientY:40,detail:1})
  const stop=installTouchMotion()
  try{
    send('pointerdown');send('pointerup');const ring=[...rings][0]
    assert.equal(ring.style.pointerEvents,'none')
    assert.equal(ring.style.position,'fixed')
    send('click')
    assert.ok(rings.has(ring))
    target.isConnected=false
    assert.equal(rings.size,1)
    animation.onfinish()
    assert.equal(rings.size,0)
    send('pointerdown');send('pointermove',120);send('pointerup',120)
    assert.equal(rings.size,0)
  }finally{
    stop()
    globalThis.document=prevDoc
    globalThis.matchMedia=prevMedia
  }
})
