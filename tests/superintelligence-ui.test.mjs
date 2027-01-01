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
  const {default:Page}=await server.ssrLoadModule('/src/components/pages/Superintelligence.jsx')
  const html=renderToString(React.createElement(Page,{today:'2027-01-01'}))
  assert.match(html,/NOVA/)
  assert.match(html,/Connect Superintelligence/)
  assert.match(html,/Offline/)
  assert.doesNotMatch(html,/Connected<\/span>/)
})
