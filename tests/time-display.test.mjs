import test from 'node:test'
import assert from 'node:assert/strict'
import {formatTime,clockValue,timeParts,formatChartHour,formatClock} from '../src/components/common/timeDisplay.js'
import {logBlocks,encodeLog,decodeLog} from '../src/components/day/timeLogCodec.js'

test('all 1440 minutes round-trip without changing backend values',()=>{
  for(let h=0;h<24;h++)for(let m=0;m<60;m++){
    const raw=[h,m].map(n=>String(n).padStart(2,'0')).join(':')
    const {hour,minute,period}=timeParts(raw)
    assert.equal(clockValue(hour,minute,period),raw)
  }
  assert.equal(formatTime('00:00'),'12:00 AM')
  assert.equal(formatTime('12:00'),'12:00 PM')
  assert.equal(formatTime('23:59'),'11:59 PM')
  assert.equal(formatTime(null),'—')
  assert.equal(clockValue('', '00','AM'),null)
  assert.equal(clockValue(12,'60','PM'),null)
  assert.equal(timeParts('24:00'),null)
  assert.equal(formatClock(new Date(2026,11,30,23,15)),'11:15 PM')
})
test('time graph labels wrap midnight and retain fractional hours',()=>{
  assert.equal(formatChartHour(24.5),'12:30 AM')
  assert.equal(formatChartHour(23.5),'11:30 PM')
  assert.equal(formatChartHour(7.75),'7:45 AM')
  assert.equal(formatChartHour(12),'12:00 PM')
  assert.equal(formatChartHour(NaN),'—')
})
test('all daily log labels use AM/PM while archive markers stay unchanged',()=>{
  assert.equal(logBlocks.length,8)
  for(const block of logBlocks)assert.match(block.label,/^[\d:]+ [AP]M – [\d:]+ [AP]M$/)
  const notes={'06':'Morning','21':'Night','00':'Midnight'}
  assert.deepEqual(decodeLog(encodeLog(notes)),notes)
  assert.equal(encodeLog({'21':'Night'}),'&&21&&Night&&00&&')
})
