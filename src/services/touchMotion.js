// Touch feedback must begin before a link can navigate and unmount its card.
const targets='.nav-item,.m07-v2-card-link,.m07-performance-card,.m07-v2-compact,.m07-score-tile,.m07-rank-panel,.m07-summary-metric,.m07-four-actions .daily-action,.m07-reward-hero,.m07-badge-ladder>div,.m07-earned-item,.m07-category-card,.reading,.m07-rating,.m07-trophy'
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const touchDevice=()=>matchMedia('(pointer: coarse), (hover: none)').matches

export function installTouchMotion(){
  const timers=new Map()
  let start=null,lastTap=null,feedback=null
  // A linked card may unmount before the next paint. Keep the expanding
  // ring outside the route and never intercept input or postpone navigation.
  function pulse(target,event){
    if(!document.body||!target.matches?.('.nav-item,.m07-trophy,.m07-performance-card,.m07-v2-compact,.m07-v2-card-link,.m07-summary-metric,.m07-four-actions .daily-action,.m07-earned-item,.m07-badge-ladder>div,.m07-rank-panel,.m07-reward-hero'))return
    if(reduced()||target.closest('[data-motion=reduce]'))return
    const ring=document.createElement('span')
    if(!ring.animate)return
    feedback?.remove()
    feedback=ring
    ring.setAttribute('aria-hidden','true')
    Object.assign(ring.style,{
      position:'fixed',pointerEvents:'none',zIndex:'9999',borderRadius:'50%',
      left:(event.clientX-24)+'px',top:(event.clientY-24)+'px',
      width:'48px',height:'48px',boxSizing:'border-box',
      border:'2px solid var(--accent,#508df7)',background:'rgba(89,155,255,.18)',
      boxShadow:'0 0 12px rgba(81,148,255,.4)'
    })
    document.body.appendChild(ring)
    const animation=ring.animate([
      {transform:'scale(.35)',opacity:1},
      {transform:'scale(1.45)',opacity:0}
    ],{duration:420,easing:'ease-out'})
    animation.onfinish=animation.oncancel=()=>{
      ring.remove()
      if(feedback===ring)feedback=null
    }
  }
  const clear=target=>{
    clearTimeout(timers.get(target))
    target.classList.remove('m07-touch-motion')
    timers.delete(target)
  }
  const find=event=>{
    const target=event.target.closest?.(targets)
    if(!target||!target.closest('.glass-app')||reduced()||target.closest('[data-motion=reduce]')||event.target.closest?.(':disabled'))return null
    return target
  }
  const play=target=>{
    clear(target)
    // Restart even when the same card is tapped twice in quick succession.
    void target.offsetWidth
    target.classList.add('m07-touch-motion')
    timers.set(target,setTimeout(()=>clear(target),1000))
  }
  function down(event){
    if(event.pointerType!=='touch'||event.isPrimary===false)return
    lastTap=null
    const target=find(event)
    if(!target)return
    start={id:event.pointerId,x:event.clientX,y:event.clientY,target}
    play(target)
  }
  function cancel(event){
    if(start?.id!==event.pointerId)return
    clear(start.target)
    start=null
  }
  function move(event){
    if(start?.id===event.pointerId&&Math.hypot(event.clientX-start.x,event.clientY-start.y)>14)cancel(event)
  }
  function up(event){
    if(start?.id!==event.pointerId)return
    move(event)
    if(!start)return
    pulse(start.target,event)
    lastTap={target:start.target,time:Date.now()}
    start=null
  }
  function click(event){
    if(event.detail===0||event.pointerType==='mouse'&&!event.sourceCapabilities?.firesTouchEvents&&!touchDevice())return
    if(event.pointerType!=='touch'&&!event.sourceCapabilities?.firesTouchEvents&&!touchDevice())return
    const target=find(event)
    if(!target||lastTap?.target===target&&Date.now()-lastTap.time<500)return
    play(target)
    pulse(target,event)
  }
  const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,click}
  for(const [name,handler] of Object.entries(handlers))document.addEventListener(name,handler,{capture:true,passive:true})
  return()=>{
    feedback?.remove()
    for(const target of timers.keys())clear(target)
    for(const [name,handler] of Object.entries(handlers))document.removeEventListener(name,handler,true)
  }
}

// Linked cards can vanish immediately. Animate the new page without delaying
// navigation or changing its layout, focus, or mounted components.
export function playTouchRouteMotion(element){
  if(!element||!touchDevice()||reduced()||element.closest('[data-motion=reduce]'))return
  element.getAnimations?.().filter(a=>a.id==='m07-route-motion').forEach(a=>a.cancel())
  const motion=element.animate?.([{opacity:.78},{opacity:1}],{duration:260,easing:'ease-out'})
  if(motion)motion.id='m07-route-motion'
}
