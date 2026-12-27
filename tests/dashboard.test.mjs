import test from 'node:test'
import assert from 'node:assert/strict'
import {greeting} from '../src/components/dashboard/summary.js'
import {mean} from '../src/components/live/recordModel.js'
test('greeting changes at local noon and 5 pm',()=>assert.deepEqual([0,11,12,16,17,23].map(greeting),['Good morning','Good morning','Good afternoon','Good afternoon','Good evening','Good evening']))
test('historical means omit null and preserve recorded zero',()=>{assert.equal(mean([0,null,80,100]),60);assert.equal(mean([null,undefined]),null);assert.equal(mean([0]),0)})
