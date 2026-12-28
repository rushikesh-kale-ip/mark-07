import test from 'node:test'
import assert from 'node:assert/strict'
import {sections,fieldsFor} from '../src/components/day/fields.js'
import {impacts,direction,axes} from '../src/components/day/impact.js'
import {sampleHistory} from '../src/components/day/sampleHistory.js'
const fields=sections.flatMap(fieldsFor)
const arrow=(key,value,label)=>direction(fields.find(f=>f.key===key),value,label)
test('all 49 inputs have a purpose and six traits have sample scores',()=>{
  assert.equal(fields.length,49)
  assert.equal(axes.length,6)
  for(const f of fields)assert.ok(impacts[f.key]?.length,f.key)
  for(const row of sampleHistory('2026-12-29'))for(const [key] of axes)assert.ok(Number.isFinite(row.scores[key]))
})
test('show direction only where defined, including inverse scales and conditional recovery',()=>{
  assert.equal(arrow('sleepQuality',5,'Focus'),'up')
  assert.equal(arrow('yoga','NA','Health'),'')
  assert.equal(arrow('gym',5,'Recovery'),'conditional')
  assert.equal(arrow('impulse',1,'Self-control'),'up')
  assert.equal(arrow('badFeeling',5,'Happiness'),'down')
  assert.equal(arrow('thoughtIntensity',5,'Focus'),'')
  assert.equal(arrow('emotionIntensity',5,'Mental wellbeing'),'')
  assert.equal(arrow('outcome',100,'Outcome'),'')
  assert.equal(arrow('office',1,'Work strain'),'pressure')
  assert.equal(arrow('effort',60,'Life in control'),'mid')
})
