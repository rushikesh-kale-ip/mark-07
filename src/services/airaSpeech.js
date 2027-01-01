import {speechText} from './jarvisVoice.js'
// Voice IDs from Kokoro 82M v1.0. English voices only; no external TTS fallback.
import {voicePacks} from './kokoroVoices.js'
export {voicePacks}

let worker,initializing,seq=0
const pending=new Map()
const abortError=()=>new DOMException('Cancelled','AbortError')
function dispose(error){
  worker?.terminate();worker=undefined;initializing=undefined
  for(const {reject,cleanup} of pending.values()){cleanup();reject(error)}
  pending.clear()
}
function getWorker(){
  if(!worker){
    worker=new Worker(new URL('./kokoroVoice.worker.js',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      const job=pending.get(data.id);if(!job)return
      pending.delete(data.id);job.cleanup();data.error?job.reject(Error(data.error)):job.resolve(data)
    }
    worker.onerror=()=>dispose(Error('Local voice engine failed to load. Retry when ready.'))
    worker.onmessageerror=()=>dispose(Error('Local voice engine returned unreadable audio.'))
  }
  return worker
}
function job(data,signal){
  if(signal?.aborted)return Promise.reject(abortError())
  return new Promise((resolve,reject)=>{
    const id=++seq
    const abort=()=>{pending.delete(id);cleanup();reject(abortError());if(data.text)dispose(abortError())}
    const timeout=setTimeout(()=>dispose(Error('Local voice model is taking too long. Retry on a stable connection.')),180000)
    const cleanup=()=>{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}
    pending.set(id,{resolve,reject,cleanup});signal?.addEventListener('abort',abort,{once:true})
    try{getWorker().postMessage({id,...data})}catch(e){pending.delete(id);cleanup();reject(e)}
  })
}
export function preloadVoice(){
  if(!initializing)initializing=job({}).catch(e=>{initializing=undefined;throw e})
  return initializing
}
export function scheduleVoicePreload(onState=()=>{}){
  if(typeof window==='undefined'||typeof Worker==='undefined'||navigator.connection?.saveData||navigator.deviceMemory&&navigator.deviceMemory<=2)return ()=>{}
  let canceled=false
  const start=()=>{if(canceled)return;onState('loading');preloadVoice().then(()=>{if(!canceled)onState('ready')},()=>{if(!canceled)onState('unavailable')})}
  const idle='requestIdleCallback' in window
  const id=idle?window.requestIdleCallback(start,{timeout:5000}):window.setTimeout(start,2500)
  return ()=>{canceled=true;idle?window.cancelIdleCallback(id):clearTimeout(id)}
}
export async function playLocal(text,{signal,voice='af_heart',rate=1,onAudio,onReady,onPlaying}={}){
  const spoken=speechText(text).slice(0,1200)
  if(!spoken)return
  if(!voicePacks.includes(voice))throw Error('Unknown voice pack.')
  if(signal?.aborted)throw abortError()
  // Synthesis runs in the worker. Abort also releases queued synthesis.
  const {blob}=await job({text:spoken,voice},signal)
  if(signal?.aborted)throw abortError()
  if(!(blob instanceof Blob)||!blob.size)throw Error('Local voice returned no audio.')
  const url=URL.createObjectURL(blob)
  let player
  try{
    player=new Audio(url);player.playbackRate=rate;onAudio?.(player);onReady?.()
    await new Promise((resolve,reject)=>{
      let done=false
      const finish=err=>{if(done)return;done=true;signal?.removeEventListener('abort',abort);player.onended=null;player.onerror=null;player.onplaying=null;err?reject(err):resolve()}
      const abort=()=>{player.pause();finish(abortError())}
      signal?.addEventListener('abort',abort,{once:true})
      if(signal?.aborted)return abort()
      player.onplaying=()=>onPlaying?.();player.onended=()=>finish();player.onerror=()=>finish(Error('Local audio could not play.'))
      Promise.resolve(player.play()).catch(finish)
    })
  }finally{player?.pause();URL.revokeObjectURL(url);onAudio?.(null)}
}
export function speechErrorMessage(error){
  if(error?.name==='NotAllowedError')return 'Browser blocked audio playback. Tap Voice preview or Start again.'
  return String(error?.message||'Local voice could not play.').slice(0,240)
}
