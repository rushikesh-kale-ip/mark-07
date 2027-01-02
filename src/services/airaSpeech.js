import {speechText} from './jarvisVoice.js'
import {aiRequest,matchingVoice} from './superintelligence.js'
import {splitSpeech,voicePacks} from './ttsConfig.js'
export {voicePacks}
export const browserVoices=()=>globalThis.speechSynthesis?.getVoices?.().filter(v=>v.localService)||[]
const abortError=()=>new DOMException('Cancelled','AbortError')
function browserSpeak(text,{signal,voice,rate,language,onAudio,onReady,onPlaying}){
 const synth=globalThis.speechSynthesis
 if(!synth||!globalThis.SpeechSynthesisUtterance)throw Error('Browser speech is unavailable.')
 const available=browserVoices(),selected=available.find(v=>v.voiceURI===voice&&v.lang.toLowerCase().split('-')[0]===language)||matchingVoice(available,language)
 if(!selected)throw Error('No local browser voice for this language. Install a device voice in your phone or computer settings.')
 const utterance=new SpeechSynthesisUtterance(text);utterance.voice=selected;utterance.lang=selected.lang;utterance.rate=rate
 return new Promise((resolve,reject)=>{
  let done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);utterance.onstart=utterance.onend=utterance.onerror=null;onAudio?.(null);e?reject(e):resolve()}
  const abort=()=>{finish(abortError());synth.cancel()}
  const timer=setTimeout(()=>{finish(Error('Browser speech timed out'));synth.cancel()},120000)
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort()
  utterance.onstart=()=>onPlaying?.();utterance.onend=()=>finish();utterance.onerror=e=>finish(Error('Browser speech: '+e.error))
  onAudio?.({pause:abort});onReady?.();try{synth.speak(utterance)}catch(e){finish(e)}
 })
}
async function playAudio(data,{signal,rate,onAudio,onReady,onPlaying}){
 if(!data?.audio||data.mime!=='audio/wav')throw Error('Invalid speech response')
 const bytes=Uint8Array.from(atob(data.audio),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:data.mime}))
 const player=new Audio(url);player.playbackRate=rate
 try{
  onAudio?.(player);onReady?.()
  await new Promise((resolve,reject)=>{
   let done=false;const finish=e=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);player.onplaying=player.onended=player.onerror=null;e?reject(e):resolve()}
   const abort=()=>{player.pause();finish(abortError())}
   const timer=setTimeout(()=>{player.pause();finish(Error('Speech playback timed out'))},120000)
   signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort()
   player.onplaying=()=>onPlaying?.();player.onended=()=>finish();player.onerror=()=>finish(Error('Cloud audio could not play.'));Promise.resolve(player.play()).catch(finish)
  })
 }finally{player.pause();URL.revokeObjectURL(url);onAudio?.(null)}
}
export async function playLocal(text,opts={}){
 const {signal,engine,voice,rate=1,language='en',emotion}=opts,spoken=speechText(text).slice(0,1200)
 if(!spoken)return;if(signal?.aborted)throw abortError()
 if(engine==='browser')return browserSpeak(spoken,{...opts,rate,language})
 if(engine==='groq'&&language!=='en')throw Error('Orpheus supports English here. Choose another engine for Hindi or Marathi.')
 if(!voice)throw Error('Select a voice in Settings first.')
 const chunks=splitSpeech(spoken,200);let started=false
 for(const chunk of chunks){
  if(signal?.aborted)throw abortError()
  try{
   const data=await aiRequest('/tts/speech',{engine,text:chunk,voice,emotion},signal)
   if(signal?.aborted)throw abortError()
   await playAudio(data,{...opts,rate,onPlaying:()=>{started=true;opts.onPlaying?.()}})
  }catch(e){
   if(signal?.aborted||started||engine!=='groq')throw e
   opts.onFallback?.();return browserSpeak(spoken,{...opts,voice:opts.localVoice,rate,language})
  }
 }
}
export function speechErrorMessage(e){return String(e?.message||'Voice unavailable.').slice(0,240)}
