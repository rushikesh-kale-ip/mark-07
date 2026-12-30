// Display helpers only. Keep API inputs in HH:mm and chart values numeric.
const two=n=>String(n).padStart(2,'0')
export function timeParts(value){
  if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null
  const [hour,minute]=value.split(':').map(Number)
  return {hour:hour%12||12,minute:two(minute),period:hour<12?'AM':'PM'}
}
export function clockValue(hour,minute,period){
  if(!Number.isInteger(Number(hour))||Number(hour)<1||Number(hour)>12||
    !/^\d{2}$/.test(String(minute))||Number(minute)>59||!['AM','PM'].includes(period))return null
  return two(Number(hour)%12+(period==='PM'?12:0))+':'+minute
}
export function formatTime(value){
  const time=timeParts(value)
  return time?time.hour+':'+time.minute+' '+time.period:'—'
}
export function formatChartHour(value){
  if(!Number.isFinite(value))return '—'
  const minutes=((Math.round(value*60)%1440)+1440)%1440
  return formatTime(two(Math.floor(minutes/60))+':'+two(minutes%60))
}
export const formatClock=now=>now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true})
