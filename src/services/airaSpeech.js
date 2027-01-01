import {aiRequest} from './superintelligence.js'
import {speechText} from './jarvisVoice.js'

export function pcmWave(bytes,sampleRate=24000){
  if(!bytes.length||bytes.length%2||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>48000)throw Error('Invalid PCM audio')
  const wav=new Uint8Array(44+bytes.length),view=new DataView(wav.buffer)
  for(const [offset,label] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])wav.set(new TextEncoder().encode(label),offset)
  view.setUint32(4,36+bytes.length,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
  view.setUint32(40,bytes.length,true);wav.set(bytes,44)
  return wav
}
export async function playGemini(text,{signal,emotion='neutral',rate=1,onAudio,onReady,onPlaying}={}){
  const spoken=speechText(text).slice(0,1200)
  if(!spoken)return
  const {audio,mimeType,sampleRate}=await aiRequest('/speak',{text:spoken,voice:'sola',emotion},signal)
  if(typeof audio!=='string'||!audio.length||!['audio/wav','audio/pcm'].includes(mimeType))throw Error('Gemini returned no playable audio.')
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError')
  const bytes=Uint8Array.from(atob(audio),c=>c.charCodeAt(0))
  const url=URL.createObjectURL(new Blob([mimeType==='audio/pcm'?pcmWave(bytes,sampleRate):bytes],{type:'audio/wav'}))
  let player
  try{
    player=new Audio(url);player.playbackRate=rate;onAudio?.(player);onReady?.()
    await new Promise((resolve,reject)=>{
      let finished=false
      const finish=(err)=>{
        if(finished)return;finished=true
        signal?.removeEventListener('abort',abort);player.onended=null;player.onerror=null;player.onplaying=null
        err?reject(err):resolve()
      }
      const abort=()=>{player.pause();finish(new DOMException('Cancelled','AbortError'))}
      signal?.addEventListener('abort',abort,{once:true})
      if(signal?.aborted)return abort()
      player.onplaying=()=>onPlaying?.()
      player.onended=()=>finish();player.onerror=()=>finish(Error('Gemini audio could not play.'))
      Promise.resolve(player.play()).catch(finish)
    })
  }finally{player?.pause();URL.revokeObjectURL(url);onAudio?.(null)}
}

// Keep the actual gateway error visible rather than labelling every request
// failure as a browser playback failure.
export function speechErrorMessage(error){
  if(error?.name==='NotAllowedError')return 'Browser blocked automatic audio playback. Use Speak again and check browser audio permissions.'
  if(error?.name==='NotSupportedError')return 'Browser does not support the returned Google audio format.'
  if(error?.name==='TimeoutError')return 'Google voice request timed out. Try a short reply or Test Google voice.'
  if(error?.name==='TypeError')return 'Google voice network request failed. Check HTTPS and Worker configuration.'
  if(Number.isInteger(error?.status)&&error.status>0)return 'Voice gateway HTTP '+error.status+': '+String(error.message||'Request failed').slice(0,240)
  return String(error?.message||'Google voice could not play.').slice(0,240)
}
