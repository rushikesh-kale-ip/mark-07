import {aiRequest} from './superintelligence.js'
import {speechText} from './jarvisVoice.js'
export const geminiVoices={sola:'Sola · Gemini English',device:'Device voice'}
export function pcmWave(bytes,sampleRate=24000){
  if(!bytes.length||bytes.length%2||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>48000)throw Error('Invalid PCM audio')
  const wav=new Uint8Array(44+bytes.length),view=new DataView(wav.buffer)
  for(const [offset,label] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])wav.set(new TextEncoder().encode(label),offset)
  view.setUint32(4,36+bytes.length,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true)
  view.setUint32(40,bytes.length,true);wav.set(bytes,44)
  return wav
}
export async function playGemini(text,{signal,emotion='neutral',rate=1,onAudio}={}){
  const spoken=speechText(text).slice(0,1200)
  if(!spoken)return
  const {audio,mimeType,sampleRate}=await aiRequest('/speak',{text:spoken,voice:'sola',emotion},signal)
  if(typeof audio!=='string'||!audio.length||!['audio/wav','audio/pcm'].includes(mimeType))throw Error('Gemini returned no playable audio.')
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError')
  const bytes=Uint8Array.from(atob(audio),c=>c.charCodeAt(0))
  const url=URL.createObjectURL(new Blob([mimeType==='audio/pcm'?pcmWave(bytes,sampleRate):bytes],{type:'audio/wav'}))
  const player=new Audio(url);player.playbackRate=rate;onAudio?.(player)
  try{await new Promise((resolve,reject)=>{
    const finish=(err)=>{signal?.removeEventListener('abort',abort);player.onended=null;player.onerror=null;err?reject(err):resolve()}
    const abort=()=>{player.pause();finish(new DOMException('Cancelled','AbortError'))}
    signal?.addEventListener('abort',abort,{once:true})
    player.onended=()=>finish();player.onerror=()=>finish(Error('Gemini audio could not play.'))
    player.play().catch(finish)
  })}finally{player.pause();URL.revokeObjectURL(url);onAudio?.(null)}
}
