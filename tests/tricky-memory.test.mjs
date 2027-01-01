import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeMemory,readMemory,writeMemory,clearMemory,memoryKey,recentPairs} from '../src/services/trickyMemory.js'
import {memoryBatch,recentHistory,modeCommand,nextMode} from '../src/services/airaPersonality.js'
const turns=Array.from({length:16},(_,i)=>({id:i+1,prompt:'Question '+i,answer:'Reply '+i,speech:'Reply '+i,emotion:'caring',channel:i%3===0?'app':i%3===1?'work':'chat',image:'private-image',draft:{secret:'private draft'},token:'private-token'}))
test('one saved conversation preserves last ten completed pairs, mode, summary and unsummarized backlog',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  assert.equal(writeMemory({messages:turns,queue:turns,summary:'Earlier decisions',mode:'romantic'},storage),true)
  const restored=readMemory(storage)
  assert.equal(restored.messages.length,recentPairs);assert.equal(restored.messages[0].id,7);assert.equal(restored.sequence,16)
  assert.equal(restored.summary,'Earlier decisions');assert.equal(restored.mode,'romantic')
  assert.equal(restored.queue.length,16)
  assert.equal(recentHistory(restored.messages,12000,recentPairs).length,20)
  assert.equal(restored.messages.some(m=>m.channel==='work'),true)
  assert.doesNotMatch(map.get(memoryKey),/private-image|private-token|private draft/)
  const next=memoryBatch(restored.queue,{keep:recentPairs,batchSize:1})
  assert.deepEqual(next.ids,[1])
  clearMemory(storage);assert.equal(readMemory(storage).messages.length,0)
})
test('malformed or oversized stored data cannot create fake modes or unbounded memory',()=>{
  assert.deepEqual(normalizeMemory({mode:'arbitrary',messages:[{id:0,prompt:'test',answer:'ok'}]}).messages,[])
  assert.equal(normalizeMemory({mode:'arbitrary'}).mode,'companion')
  assert.equal(normalizeMemory({summary:'x'.repeat(2000)}).summary.length,1800)
  assert.equal(readMemory({getItem:()=>'{broken'}).messages.length,0)
})
test('explicit seductive mode, friendly greeting and business command maintain intended modes',()=>{
  assert.equal(modeCommand('Hey, Cutie, seductive mode'),'romantic')
  assert.equal(nextMode('Tell me about your day','romantic'),'romantic')
  assert.equal(nextMode('Hey Cutie','professional'),'companion')
  assert.equal(nextMode('Let’s get back to business','romantic'),'professional')
})
