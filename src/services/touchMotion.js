// A short touch release animation survives the instant :active stops matching.
export function installTouchMotion(){
  const targets='.m07-performance-card,.m07-score-tile,.m07-four-actions .daily-action,.m07-reward-hero,.m07-badge-ladder>div,.m07-earned-item,.m07-category-card,.reading,.m07-rating,.nav-item'
  let active=null,timer=0,frame=0,start=null
  const clear=()=>{clearTimeout(timer);cancelAnimationFrame(frame);active?.classList.remove('m07-touch-motion');active=null}
  function down(event){start=event.pointerType==='touch'?{id:event.pointerId,x:event.clientX,y:event.clientY}:null}
  function up(event){
    if(event.pointerType!=='touch'||!start||start.id!==event.pointerId)return
    const isTap=Math.hypot(event.clientX-start.x,event.clientY-start.y)<12
    start=null
    if(!isTap||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const target=event.target.closest?.(targets)
    if(!target||target.closest('[data-motion=reduce]')||target.closest(':disabled'))return
    clear();active=target
    frame=requestAnimationFrame(()=>{active?.classList.add('m07-touch-motion');timer=setTimeout(clear,1000)})
  }
  const cancel=()=>{start=null}
  document.addEventListener('pointerdown',down,{passive:true})
  document.addEventListener('pointerup',up,{passive:true})
  document.addEventListener('pointercancel',cancel,{passive:true})
  return()=>{clear();document.removeEventListener('pointerdown',down);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancel)}
}
