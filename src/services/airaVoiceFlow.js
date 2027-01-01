// Distinct phases keep controls honest; generating audio is not playback.
export const GEMINI_WAIT_MS=25000
export function voiceStatus(phase,{elapsed=0,paused=false,saving=false}={}){
  if(saving)return {label:'Saving record…',motion:'waiting'}
  if(phase==='speaking')return paused?{label:'Paused',motion:'idle'}:{label:'Speaking…',motion:'speaking'}
  if(phase==='listening')return {label:'Listening… '+elapsed+'s',motion:'listening'}
  const labels={idle:'Ready to listen',microphone:'Opening microphone…',transcribing:'Transcribing…',thinking:'Thinking…',synthesizing:'Preparing Gemini voice…',buffering:'Starting audio…',connecting:'Connecting…',enhancing:'Enhancing…',working:'Working…','loading record':'Loading record…','loading records':'Loading records…','loading inputs':'Loading inputs…'}
  return {label:labels[phase]||'Working…',motion:phase==='idle'?'idle':'waiting'}
}
// A skip interrupts only this speech request, never the conversation or the owner session.
export async function speakWithFallback({signal,gemini,device,onSkip,onFallback,timeoutMs=GEMINI_WAIT_MS}){
  if(signal.aborted)return
  if(!gemini)return device()
  const child=new AbortController()
  const abort=()=>child.abort(signal.reason)
  signal.addEventListener('abort',abort,{once:true})
  let timer,rejectAbort,skipped=false,expired=false,playing=false
  const clear=()=>clearTimeout(timer)
  const skip=()=>{if(!playing&&!signal.aborted){skipped=true;child.abort()}}
  const started=()=>{playing=true;clear();onSkip(null)}
  const cancelled=new Promise((_,reject)=>{rejectAbort=()=>reject(child.signal.reason||new DOMException('Cancelled','AbortError'));child.signal.addEventListener('abort',rejectAbort,{once:true})})
  try{
    onSkip(skip)
    timer=setTimeout(()=>{expired=true;child.abort()},timeoutMs)
    await Promise.race([gemini(child.signal,started),cancelled])
  }catch(e){
    if(signal.aborted)return
    // If playback already began, do not replay the sentence from the start.
    if(playing)throw e
    clear();onSkip(null)
    onFallback(skipped?'requested':expired?'timeout':'error')
    return await device()
  }finally{
    clear();onSkip(null);child.signal.removeEventListener('abort',rejectAbort);signal.removeEventListener('abort',abort)
  }
}
