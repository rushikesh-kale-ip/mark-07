import {dateKey,localDay,shift} from '../dashboard/dates.js'

export function earliestEdit(today,profile){
  return [dateKey(shift(localDay(today),-4)),profile?.trackingStart,profile?.v2Start]
    .filter(Boolean).sort().at(-1)
}
export const editable=(date,today,profile)=>!!localDay(date)&&date<=today&&date>=earliestEdit(today,profile)
