// Browser tests use synthetic microphone, cloud synthesis stub and mocked Salesforce/Groq only.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
test('Tricky: two screens, auto cutoff, cloud playback, staged log, review and private isolation', {timeout:60000}, async t=>{
  const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{name:'mock-ai-for-tests-only',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/services/superintelligence.js'))return `export const languages={en:'English',hi:'Hindi',mr:'Marathi'};export const matchingVoice=(v,l)=>v.find(x=>x.localService&&x.lang.startsWith(l));export const controlPanelUrl=()=>null;export const aiRequest=(...args)=>window.testRequest(...args)`
    if(id.endsWith('/src/services/mark07Api.js'))return `export const api={};export const v2={daily:async date=>({date,exists:true,revision:9,timeZone:'UTC',inputs:{timeLog:{text:'&&06&&Breakfast&&09&&'}}}),saveSection:async payload=>{window.writes.push(payload);return {date:payload.date,revision:10,inputs:{timeLog:payload.values}}}};`
  }}]})
  await server.listen();t.after(()=>server.close())
  const executable=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  const browser=await chromium.launch({headless:true,executablePath:executable,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.testCalls=[];window.writes=[];window.synthCalls=[];window.micReleased=0;window.transcript='Hello Tricky';window.privateRequest=false
    // WAV stub exercises actual playback/abort, without any live API call.
    function wav(){
      const n=24000*2,bytes=new Uint8Array(44+n),v=new DataView(bytes.buffer)
      for(const [i,s] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])bytes.set(new TextEncoder().encode(s),i)
      v.setUint32(4,36+n,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(40,n,true)
      let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return {audio:btoa(binary),mime:'audio/wav'}
    }
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination(),osc=ctx.createOscillator(),gain=ctx.createGain()
      osc.frequency.value=245;gain.gain.value=0;osc.connect(gain);gain.connect(dest);osc.start();await ctx.resume()
      const track=dest.stream.getAudioTracks()[0],stop=track.stop.bind(track)
      track.stop=()=>{window.micReleased++;stop();ctx.close().catch(()=>{})}
      gain.gain.setValueAtTime(.12,ctx.currentTime+.3);gain.gain.setValueAtTime(0,ctx.currentTime+1.1)
      return dest.stream
    }
    window.testRequest=async(path,body)=>{
      window.testCalls.push({path,body:path==='/transcribe'?null:body})
      if(path==='/connect')return {connected:true,model:'Mock Groq'}
      if(path==='/tts/speech'){window.synthCalls.push(body);return wav()}
      if(path==='/tts/voices')return {voices:[{name:'en-IN-Chirp3-HD-Aoede',gender:'FEMALE'},{name:'en-IN-Neural2-A',gender:'FEMALE'}]}
      if(path==='/tts/usage')return {daily:0,dailyLimit:30000,totals:{},limits:{chirp:900000}}
      if(path==='/transcribe')return {text:window.transcript}
      if(body.mode==='enhance')return {text:'Enhanced morning work.'}
      if(body.mode==='memory')return {text:'Summary'}
      const ctx=JSON.parse(body.text)
      if(body.behavior==='romantic'){window.privateRequest=true;return {intent:{action:'draft',kind:'plan',fields:{title:'Forbidden',due:'2027-01-05'}}}}
      if(ctx.request.includes('daily log'))return {intent:{action:'time_log',slot:'09',text:'incorrect model version',speech:'Review the time log.'}}
      if(ctx.request==='doctor appointment')return {intent:{action:'draft',kind:'plan',fields:{title:'Doctor appointment',due:'2027-01-05'}}}
      return {intent:{action:'reply',text:'Hello Rushikesh!',speech:'Hello Rushikesh.',emotion:'playful'}}
    }
  })
  const get=name=>page.getByRole('button',{name,exact:true})
  const phase=p=>page.locator('.tricky-page[data-phase="'+p+'"]').waitFor({state:'visible',timeout:12000})
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/tests/browser/tricky-fixture.html')
  assert.equal(await page.locator('.tricky-page').isVisible(),false)
  await page.getByRole('link',{name:'AI Intelligence'}).click()
  await get('Connect Superintelligence').click();await phase('idle')
  for(const width of [1280,390,360]){await page.setViewportSize({width,height:800});const b=await page.locator('.tricky-page').boundingBox();assert.ok(b&&b.x>=-1&&b.x+b.width<=width+1)}
  assert.equal(await page.getByRole('log').count(),0)
  assert.equal(await page.getByLabel('Interaction mode').count(),0)
  await get('Settings').click();await page.getByLabel('TTS engine').waitFor()
  assert.equal(await page.getByLabel('TTS engine').inputValue(),'google')
  await page.getByLabel('Interaction mode').selectOption('professional')
  assert.equal(await page.getByLabel('TTS engine').inputValue(),'browser')
  await page.getByLabel('Interaction mode').selectOption('companion');await get('Done').click()
  await page.evaluate(()=>document.documentElement.dataset.theme='light')
  await page.evaluate(()=>document.documentElement.dataset.theme='dark')

  await get('Start voice').click();await phase('speaking')
  assert.ok(await page.evaluate(()=>window.synthCalls[0].text.includes('Rushikesh')))
  await get('Interrupt & listen').click();await phase('listening')
  await phase('speaking');assert.ok(await page.evaluate(()=>window.micReleased>=1))
  await get('Stop').click();await phase('idle')
  await get('Mute AI').click()
  await get('Text enhancement').click()
  await page.evaluate(()=>window.transcript='i worked on mark 07')
  await get('Dictate').click();await phase('listening');await phase('idle')
  assert.match(await page.getByLabel('Raw transcription').inputValue(),/i worked/)
  await get('Enhance').click();await phase('idle')
  assert.equal(await page.getByLabel('Enhanced text').inputValue(),'Enhanced morning work.')
  await get('Send to Tricky').click()
  await page.evaluate(()=>window.transcript='update daily log 9 to 12 with this')
  await get('Start voice').click();await phase('listening');await phase('idle')
  await page.getByRole('heading',{name:'Confirm daily update'}).waitFor()
  assert.equal(await page.locator('.tricky-globe').count(),0)
  assert.equal(await page.getByLabel('Proposed').inputValue(),'Enhanced morning work.')
  assert.equal(await page.evaluate(()=>window.writes.length),0)
  await get('Confirm & save').click();await page.getByText('Salesforce confirmed the change.').waitFor()
  assert.equal(await page.locator('.tricky-globe').count(),1)
  const payload=await page.evaluate(()=>window.writes[0]);assert.equal(payload.expectedRevision,9);assert.match(payload.values.text,/&&09&&Enhanced morning work\.&&12&&/)
  await get('Settings').click();await page.getByLabel('Interaction mode').selectOption('romantic');await get('Done').click()
  await page.evaluate(()=>window.transcript='create a plan')
  await get('Start voice').click();await phase('listening')
  await page.waitForFunction(()=>window.privateRequest)
  await get('Stop').click();await phase('idle')
  assert.equal(await page.locator('.aira-review,.jarvis-confirm').count(),0)
  assert.equal(await page.evaluate(()=>window.writes.length),1)
  await get('Settings').click();await page.getByLabel('Interaction mode').selectOption('companion');await get('Done').click()
  await page.evaluate(()=>window.transcript='doctor appointment')
  await get('Start voice').click();await phase('listening');await phase('idle')
  await page.getByRole('heading',{name:'New Plan'}).waitFor()
  assert.equal(await page.locator('.tricky-globe').count(),0)
  await get('Cancel').click();assert.equal(await page.locator('.tricky-globe').count(),1)
  assert.ok(await page.evaluate(()=>window.testCalls.every(c=>c.path!=='/speak')))
  assert.deepEqual(errors,[])
})
