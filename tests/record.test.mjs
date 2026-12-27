import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeFeeling,decodeFeeling,dayModes,frictionOptions,actionToRating,ratingToAction,setMap,toggle,groups,buildDailyPatch} from '../src/components/live/recordModel.js'
test('DayMode and boosters round trip through existing feeling string',()=>{const mode=dayModes[0],friction=frictionOptions.slice(0,3);assert.deepEqual(decodeFeeling(encodeFeeling(mode,friction,'legacy note')),{mode,friction,legacy:'legacy note'});assert.equal(decodeFeeling('Earlier entry').legacy,'Earlier entry')})
test('only existing Apex completion values round trip',()=>{for(const v of [0,50,100])assert.equal(ratingToAction(actionToRating(v)),v);assert.equal(ratingToAction(2),undefined);assert.equal(ratingToAction(4),undefined);assert.equal(actionToRating(null),null)})
test('changing map and exemption entries preserves unrelated keys',()=>{assert.deepEqual(setMap({sleep:100,office:50},'sleep',null),{office:50});assert.deepEqual(toggle(['office'],'sleep',true),['office','sleep'])})
test('four proposed health sections total 100%',()=>assert.equal(groups.slice(0,4).reduce((n,g)=>n+parseInt(g[1]),0),100))

test('journal and health saves retain existing fields and send only supported patch keys',()=>{
  const latest={actions:{office:100,'routine-gym':50},ratings:{energy:4},journal:'existing',exempt:['routine-cardio']}
  const health=buildDailyPatch({actions:{sleep:true},sleepHours:true},{actions:{sleep:100},sleepHours:8},latest,{},false)
  assert.deepEqual(health,{actions:{office:100,'routine-gym':50,sleep:100},sleepHours:8,exempt:['routine-cardio','routine-review-spending','walking']})
  const feeling={mode:dayModes[0],friction:[frictionOptions[4]],legacy:''}
  const journal=buildDailyPatch({ratings:{happiness:true},journal:true},{ratings:{happiness:5},journal:'tomorrow'},latest,feeling,true)
  assert.deepEqual(journal,{ratings:{energy:4,happiness:5},journal:'tomorrow',feeling:'DayMode: Flow and Peak\nFriction and Booster: Deep Focus'})
  assert.throws(()=>buildDailyPatch({}, {},latest,{mode:dayModes[0],friction:[]},true),/Choose DayMode/)
})

test('daily section order and hygiene retain existing action key',()=>{assert.deepEqual(groups.map(g=>g[0]),['Sleep','Personal Care','Diet & Nutrition','Exercise & Meditation','Spirituality','Career & Creativity']);assert.deepEqual(groups[1][2][0].slice(0,2),['routine-bath','Overall hygiene']);assert.equal(groups[3][2].some(([key])=>key==='walking'),false)})


test('hidden legacy walking, steps and work minutes stay untouched; known walking is not exempted',()=>{
 const latest={actions:{walking:100},steps:3000,workMinutes:120,exempt:[]}
 const patch=buildDailyPatch({actions:{sleep:true}},{actions:{sleep:100}},latest,{},false)
 assert.deepEqual(patch.actions,{walking:100,sleep:100})
 assert.deepEqual(patch.exempt,['routine-review-spending'])
 assert.ok(!('steps' in patch)&&!('workMinutes' in patch))
})
