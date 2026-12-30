import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeLog,decodeLog,logBlocks,blockLimit} from '../src/components/day/timeLogCodec.js'
test('eight unique three-hour blocks including midnight; preserve line breaks',()=>{
  assert.equal(logBlocks.length,8)
  const notes={'06':'Morning\nreflection','09':'A && B','21':'Evening','00':'Midnight','03':'Final'}
  const text=encodeLog(notes)
  assert.match(text,/^&&06&&Morning\nreflection&&09&&&&09&&A && B&&12&&/)
  assert.deepEqual(decodeLog(text),notes)
  assert.deepEqual(decodeLog(encodeLog({...notes,'09':'Edited','21':''})),{'06':notes['06'],'09':'Edited','00':'Midnight','03':'Final'})
})
test('reject invalid or duplicate blocks and reserved markers; enforce limit',()=>{
  for(const text of ['&&07&&bad&&09&&','&&06&&bad&&12&&','&&06&&a&&09&&&&06&&b&&09&&','&&06&&&&09&&'])assert.throws(()=>decodeLog(text))
  assert.throws(()=>encodeLog({'06':'x'.repeat(blockLimit+1)}))
  assert.throws(()=>encodeLog({'06':'text &&09&&'}))
  assert.equal(encodeLog(Object.fromEntries(logBlocks.map(b=>[b.start,'x'.repeat(blockLimit)]))).length,8096)
})
