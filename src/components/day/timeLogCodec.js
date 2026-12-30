import {formatTime} from '../common/timeDisplay.js'
export const logHours=['06','09','12','15','18','21','00','03','06']
export const logLimit=8192
export const blockLimit=1000
export const logBlocks=logHours.slice(0,-1).map((start,i)=>({
  start,end:logHours[i+1],label:formatTime(start+':00')+' – '+formatTime(logHours[i+1]+':00')
}))
export function currentSlot(timeZone,now=new Date()){
  let hour=now.getHours()
  try{hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',hourCycle:'h23',timeZone}).format(now))}catch{}
  return String(Math.floor(hour/3)*3).padStart(2,'0')
}
const marker=h=>'&&'+h+'&&'
export function decodeLog(text=''){
  const notes={}
  let pos=0,previous=-1
  while(pos<text.length){
    const slot=logBlocks.findIndex(b=>text.startsWith(marker(b.start),pos))
    if(slot<=previous||slot<0)throw Error('Invalid saved time log')
    const b=logBlocks[slot],end=text.indexOf(marker(b.end),pos+6)
    if(end<0)throw Error('Invalid saved time log')
    const note=text.slice(pos+6,end)
    if(!note.trim()||note.length>blockLimit||/&&\d{2}&&/.test(note))throw Error('Invalid saved time log')
    notes[b.start]=note;pos=end+6;previous=slot
  }
  return notes
}
export function encodeLog(notes){
  const text=logBlocks.map(b=>{
    const note=notes[b.start]||''
    if(!note.trim())return ''
    if(note.length>blockLimit||/&&\d{2}&&/.test(note))throw Error('Maximum 1,000 characters per block; reserved hour markers are not allowed.')
    return marker(b.start)+note+marker(b.end)
  }).join('')
  if(text.length>logLimit)throw Error('Daily log exceeds 8,192 characters.')
  return text
}
