import React from 'react'
import {clockValue,timeParts} from './timeDisplay.js'

// Three native selects ensure AM/PM presentation on every device,
// including browsers that otherwise render a locale-dependent time input.
export default function TimePicker({id,description,label,value,onChange}){
  const time=timeParts(value)
  const update=(hour,minute,period)=>onChange(clockValue(hour,minute,period))
  return <div className="m07-time-picker" role="group" aria-label={label} aria-describedby={description}>
    <select id={id} aria-label={label+' hour'} value={time?.hour??''} onChange={e=>update(e.target.value,time?.minute??'00',time?.period??'AM')}>
      <option value="">Hour</option>
      {Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}
    </select>
    <select aria-label={label+' minute'} disabled={!time} value={time?.minute??'00'} onChange={e=>update(time.hour,e.target.value,time.period)}>
      {Array.from({length:60},(_,i)=>String(i).padStart(2,'0')).map(m=><option key={m} value={m}>{m}</option>)}
    </select>
    <select aria-label={label+' AM or PM'} disabled={!time} value={time?.period??'AM'} onChange={e=>update(time.hour,time.minute,e.target.value)}>
      <option>AM</option><option>PM</option>
    </select>
  </div>
}
