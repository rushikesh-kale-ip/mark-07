import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import React from 'react'
import {renderToString} from 'react-dom/server'
test('testing workspace renders manual connect; validates community URL and local language voice',async t=>{
  globalThis.window={addEventListener(){}}
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'})
  t.after(()=>server.close())
  const {controlPanelUrl,matchingVoice}=await server.ssrLoadModule('/src/services/superintelligence.js')
  assert.equal(controlPanelUrl('https://example.my.site.com/control/s/panel'),'https://example.my.site.com/control/s/panel')
  assert.equal(controlPanelUrl('https://example.lightning.force.com/lightning/n/panel'),null)
  assert.equal(controlPanelUrl('https://example.my.site.com/control?sid=secret'),null)
  assert.equal(controlPanelUrl('http://example.my.site.com'),null)
  const voices=[{lang:'hi-IN',localService:false},{lang:'mr-IN',localService:true}]
  assert.equal(matchingVoice(voices,'hi'),undefined)
  assert.equal(matchingVoice(voices,'mr'),voices[1])
  const {pcmWave}=await server.ssrLoadModule('/src/services/airaSpeech.js')
  const wav=pcmWave(new Uint8Array([1,2,3,4]),24000),header=new DataView(wav.buffer)
  assert.equal(new TextDecoder().decode(wav.slice(0,4)),'RIFF')
  assert.equal(header.getUint32(24,true),24000)
  assert.equal(header.getUint32(40,true),4)
  assert.deepEqual([...wav.slice(44)],[1,2,3,4])
  assert.throws(()=>pcmWave(new Uint8Array([1]),24000))
  const {default:Page,DraftReview,TrickyTabs,VoiceGlobe}=await server.ssrLoadModule('/src/components/pages/Superintelligence.jsx')
  const html=renderToString(React.createElement(Page,{today:'2027-01-01'}))
  assert.match(html,/Tricky/)
  assert.match(html,/Rushikesh/)
  assert.match(html,/Connect Superintelligence/)
  assert.match(html,/Offline/)
  assert.match(html,/Work only \/ mute/)
  assert.match(html,/tricky-page/)
  assert.doesNotMatch(html,/aira-launcher|aira-dock|Device voice now/)
  const tabs=renderToString(React.createElement(TrickyTabs,{tab:'chat'}));assert.match(tabs,/Chat/);assert.match(tabs,/App/)
  const globe=renderToString(React.createElement(VoiceGlobe,{phase:'synthesizing'}));assert.match(globe,/Tricky is thinking/);assert.match(globe,/tricky-globe waiting/)
  assert.doesNotMatch(globe,/Speaking…/)
  assert.doesNotMatch(html,/Connected<\/span>/)
  const review=renderToString(React.createElement(DraftReview,{draft:{kind:'plan',operation:'create',fields:{title:'Doctor appointment',due:'2027-01-05'}},today:'2027-01-01',busy:false}))
  assert.match(review,/Doctor appointment/)
  assert.match(review,/2027-01-05/)
  assert.match(review,/Confirm &amp; save/)
  assert.doesNotMatch(review,/<input|<textarea|<select/)

})
