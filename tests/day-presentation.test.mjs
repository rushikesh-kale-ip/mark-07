import test from 'node:test'
import assert from 'node:assert/strict'
import {sections,fieldsFor} from '../src/components/day/fields.js'
import {ratingTone,hints,ratingSlots,ratingText,scoreLabel,scoreText,percentField,sectionScores,answered} from '../src/components/day/presentation.js'
import {sampleHistory} from '../src/components/day/sampleHistory.js'
const fields=sections.flatMap(fieldsFor)
const field=k=>fields.find(f=>f.key===k)

test('all 49 fields have prompts and every rating maps back to its original options',()=>{
  assert.equal(fields.length,49)
  for(const f of fields){
    assert.ok(hints[f.key]?.length>10,f.key)
    if(f.type!=='rating')continue
    const slots=ratingSlots(f)
    assert.deepEqual(slots.map(s=>s.button),percentField(f)?['20%','40%','60%','80%','100%']:[1,2,3,4,5,'N/A'])
    assert.deepEqual(new Set(slots.filter(s=>s.label).map(s=>s.value)),new Set(f.choices.map(([v])=>v)))
    for(const [v] of f.choices)assert.notEqual(ratingText(f,v),'—')
  }
})
test('selected meanings distinguish avoidance, spending control, no habit and non-applicability',()=>{
  assert.equal(ratingText(field('badFood'),5),'5 · Completely avoided')
  assert.equal(ratingText(field('impulse'),1),'5 · Avoided impulse purchases')
  assert.equal(ratingText(field('mpds'),5),'5 · Avoided all four habits')
  assert.equal(ratingText(field('gym'),'NA'),'N/A · Not applicable')
  assert.equal(ratingText(field('oral'),2),'—')
  assert.deepEqual([0,[],null,'  ','NA'].map(answered),[true,true,false,false,true])
})
test('units do not depend on magnitude and every sample score is labelled',()=>{
  assert.equal(scoreText('sleep',1),'1 / 100')
  assert.equal(scoreText('sleep',0),'0 / 100')
  assert.equal(scoreText('sleep',null),'—')
  assert.equal(scoreText('xp',35),'35 XP')
  assert.equal(scoreText('coverage',0.75,'ratio'),'0.75 / 1')
  assert.equal(scoreLabel('coverage','ratio'),'Form coverage ratio')
  for(const row of sampleHistory('2026-12-29'))for(const k of Object.keys(row.scores)){
    assert.ok(Object.values(sectionScores).flat().includes(k),k)
    assert.ok(k==='xp'||scoreLabel(k).endsWith(' score'))
  }
})
test('selected tones follow meaning, preserve neutral N/A and distinguish intensity',()=>{
  const tones=k=>ratingSlots(field(k)).map(s=>ratingTone(field(k),s.button))
  assert.deepEqual(tones('sleepQuality'),['low','fair','average','good','high','na'])
  assert.deepEqual(tones('thoughtIntensity'),['high','good','average','fair','low','na'])
  assert.equal(tones('impulse')[4],'high')
  assert.equal(tones('effort')[4],'high')
  assert.equal(tones('badFeeling')[4],'low')
  assert.equal(tones('gym')[4],'intensity-5')
  assert.equal(tones('emotionIntensity')[2],'intensity-3')
})
