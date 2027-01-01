// Distinct phases keep controls honest; generating audio is not playback.
export function voiceStatus(phase,{elapsed=0,paused=false,saving=false}={}){
  if(saving)return {label:'Saving record…',motion:'waiting'}
  if(phase==='speaking')return paused?{label:'Paused',motion:'idle'}:{label:'Speaking…',motion:'speaking'}
  if(phase==='listening')return {label:'Listening… '+elapsed+'s',motion:'listening'}
  const labels={idle:'Ready to listen',microphone:'Opening microphone…',transcribing:'Transcribing…',thinking:'Thinking…',synthesizing:'Preparing Gemini voice…',buffering:'Starting audio…',connecting:'Connecting…',enhancing:'Enhancing…',working:'Working…','loading record':'Loading record…','loading records':'Loading records…','loading inputs':'Loading inputs…'}
  return {label:labels[phase]||'Working…',motion:phase==='idle'?'idle':'waiting'}
}
// No timeout-based substitution: allow the configured provider to finish or
// propagate its own network/abort error. Never invoke a device speech engine.
export async function googleOnly(signal,play){
  if(signal.aborted)throw new DOMException('Cancelled','AbortError')
  return play(signal)
}
