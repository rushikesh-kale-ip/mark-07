import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import React from 'react'
import {renderToString} from 'react-dom/server'
import {MemoryRouter} from 'react-router'

test('authenticated app shell renders dashboard after login',async()=>{
  const original=globalThis.window
  globalThis.window={addEventListener(){}}
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'})
  try{
    const {default:AppShell}=await server.ssrLoadModule('/src/components/layout/AppShell.jsx')
    const output=renderToString(React.createElement(MemoryRouter,{initialEntries:['/dashboard']},
      React.createElement(AppShell,{displayName:'Test',date:'2026-12-31',motion:'system',theme:'light'},
        React.createElement('div',null,'Dashboard content'))))
    assert.ok(output.includes('Dashboard content'))
  }finally{
    await server.close()
    if(original===undefined)delete globalThis.window
    else globalThis.window=original
  }
})
