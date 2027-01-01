// Optional real-browser suite. npm install --no-save playwright; npx playwright install chromium.
// No production authentication, Salesforce, Groq or Gemini calls; only this mock Vite server is used.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)('playwright')
import {existsSync} from 'node:fs'
const fixture='/tests/browser/tricky-fixture.html'
test('Tricky real Chromium: responsive layout, auto-cutoff, voice states, skip, cancel, draft review',async t=>{
  const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'mock-ai-for-tests-only',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/services/superintelligence.js'))return `export const languages={en:'English',hi:'Hindi',mr:'Marathi'};export const matchingVoice=(v,l)=>v.find(x=>x.localService&&x.lang.startsWith(l));export const controlPanelUrl=()=>null;export const aiRequest=(...args)=>window.testRequest(...args)`
  }}]})
  await server.listen()
  t.after(()=>server.close())
  const executable=process.env.CHROMIUM_PATH||(existsSync('/usr/lib/chromium/chromium')?'/usr/bin/chromium':undefined)
  const browser=await chromium.launch({headless:true,executablePath:executable,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']})
  t.after(()=>browser.close())
  const port=server.httpServer.address().port
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.testCalls=[];window.testDelay=750;window.deviceCount=0;window.micReleased=0
    // A real MediaRecorder captures this synthetic voice-like test tone, then silence.
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination(),osc=ctx.createOscillator(),gain=ctx.createGain()
      osc.frequency.value=245;gain.gain.value=0;osc.connect(gain);gain.connect(dest);osc.start();await ctx.resume()
      const track=dest.stream.getAudioTracks()[0],stop=track.stop.bind(track)
      track.stop=()=>{window.micReleased++;stop();ctx.close().catch(()=>{})}
      gain.gain.setValueAtTime(.12,ctx.currentTime+.3);gain.gain.setValueAtTime(0,ctx.currentTime+1.1)
      return dest.stream
    }
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[{localService:true,lang:'en-IN',name:'Mock device'}],cancel(){},speak(u){window.deviceCount++;setTimeout(()=>u.onstart?.(),10);setTimeout(()=>u.onend?.(),250)},pause(){},resume(){}}})
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    window.testRequest=(path,body,signal)=>{
      window.testCalls.push(path)
      const delay=path==='/speak'?window.testDelay:30
      return new Promise((resolve,reject)=>{
        let timer
        const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelled','AbortError'))}
        if(signal?.aborted)return abort()
        signal?.addEventListener('abort',abort,{once:true})
        timer=setTimeout(()=>{
          signal?.removeEventListener('abort',abort)
          if(path==='/connect')return resolve({connected:true,model:'Mock Groq'})
          if(path==='/transcribe')return resolve({text:'Hello Tricky'})
          if(path==='/speak')return resolve({audio:btoa(String.fromCharCode(...new Uint8Array(24000))),mimeType:'audio/pcm',sampleRate:24000})
          const text=JSON.parse(body.text).request
          if(text==='doctor appointment')return resolve({intent:{action:'draft',kind:'plan',fields:{title:'Doctor appointment',due:'2027-01-05'}}})
          resolve({intent:{action:'reply',text:'Hello Rushikesh! This is a test reply.',speech:'Hello Rushikesh.',emotion:'playful'}})
        },delay)
      })
    }
  })
  const get=label=>page.getByRole('button',{name:label,exact:true})
  const phase=async p=>page.locator('.aira-voice-row[data-phase="'+p+'"]').waitFor({state:'visible',timeout:9000})
  const layout=async()=>{
    for(const selector of ['.aira-dock','.jarvis-header','.aira-voice-row','.jarvis-composer']){
      const b=await page.locator(selector).boundingBox(),v=page.viewportSize()
      assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1,selector+' clipped: '+JSON.stringify(b))
    }
    assert.equal(await page.locator('.aira-scroll').evaluate(el=>getComputedStyle(el).overflowY),'auto')
    assert.equal(await page.locator('.jarvis-thread').evaluate(el=>getComputedStyle(el).overflowY),'visible')
    assert.ok(await page.locator('textarea#aira-input').isVisible())
  }
  await page.goto('http://127.0.0.1:'+port+fixture)
  await get('Open Tricky microphone').click();await get('Connect Superintelligence').click();await phase('idle')
  await layout()
  assert.equal(await get('＋ Create').count(),0)
  await page.setViewportSize({width:360,height:740});await layout()
  await page.setViewportSize({width:360,height:440});await layout()
  await page.setViewportSize({width:390,height:844})
  // Start voice: the waveform must animate and transcription must happen without a click.
  await get('🎙 Talk to Tricky').click();await phase('listening')
  assert.notEqual(await page.locator('.aira-mic-orb .jarvis-wave i').first().evaluate(el=>getComputedStyle(el).animationName),'none')
  await phase('synthesizing')
  assert.equal(await page.getByText('Preparing Gemini voice…',{exact:true}).isVisible(),true)
  assert.equal(await get('Pause').count(),0);assert.ok(await page.evaluate(()=>window.micReleased>=1))
  await phase('speaking');await phase('listening')
  await get('Stop').click();await phase('idle')
  assert.equal(await page.getByRole('log').getByText('Hello Rushikesh! This is a test reply.').count(),1)
  // The manual bypass must cancel in-flight Gemini and speak exactly once on the device.
  await page.evaluate(()=>window.testDelay=15000)
  await get('▷ Speak').click();await phase('synthesizing')
  await get('Device voice now').click();await phase('idle')
  assert.equal(await page.evaluate(()=>window.deviceCount),1)
  await get('▷ Speak').click();await phase('synthesizing');await get('Stop').click();await phase('idle')
  assert.equal(await page.evaluate(()=>window.deviceCount),1)
  // Record draft stays in the shared workspace; test does not save a record.
  await page.locator('#aira-input').fill('doctor appointment');await get('Send ↑').click();await phase('idle')
  await page.getByRole('heading',{name:'New Plan',exact:false}).waitFor()
  assert.equal(await page.getByRole('button',{name:'Confirm & save'}).isVisible(),true)
  assert.equal(await page.locator('.aira-review input').count(),0)
  await page.locator('.aira-review').getByRole('button',{name:'Edit',exact:true}).click()
  assert.equal(await page.locator('.aira-review input').count(),2)
  await page.locator('.aira-review').getByRole('button',{name:'Review',exact:true}).click()
  await layout()
  await page.locator('.jarvis-confirm').getByRole('button',{name:'Cancel',exact:true}).click()
  await page.getByRole('button',{name:'Close assistant'}).click()
  assert.equal(await page.locator('.aira-dock').isVisible(),false)
  await get('Open Tricky microphone').click();await phase('idle')
  assert.equal(await page.getByRole('log').getByText('doctor appointment',{exact:true}).count(),1)
  assert.deepEqual(errors,[])
})
