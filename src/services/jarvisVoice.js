// Each turn owns its microphone and releases every track before transcription or speech.
export const voiceLimits={maxBytes:4*1024*1024,autoMs:30000,manualMs:60000,noSpeechMs:8000,silenceMs:1400}
export function silenceState(state,level,now){
  const loud=level>=0.018
  const first=state.first??now
  const heard=state.heard||loud
  const last=loud?now:state.last??first
  return {first,heard,last,done:heard?now-last>=voiceLimits.silenceMs:now-first>=voiceLimits.noSpeechMs}
}
let captureInProgress=false
export async function captureVoice({signal,auto=false,onState=()=>{},onStop=()=>{}}){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Microphone recording is unavailable.')
  if(captureInProgress)throw Error('The microphone is already in use. Stop the other recording first.')
  captureInProgress=true
  let stream,rec,context,frame,timer,stopButton,abort,ended=false
  let result,settle,reject
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})
    if(signal.aborted)throw new DOMException('Cancelled','AbortError')
    const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))
    rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined)
    let size=0,overflow=false,state={},vad=false;const chunks=[]
    result=new Promise((resolve,rej)=>{settle=resolve;reject=rej});result.catch(()=>{})
    function stop(){if(rec.state!=='inactive')rec.stop()}
    abort=()=>{ended=true;stop();stream?.getTracks().forEach(t=>t.stop());reject(new DOMException('Cancelled','AbortError'))}
    signal.addEventListener('abort',abort,{once:true})
    rec.ondataavailable=e=>{size+=e.data.size;if(size<=voiceLimits.maxBytes)chunks.push(e.data);else{overflow=true;stop()}}
    rec.onerror=()=>{stop();reject(Error('Microphone recording failed.'))}
    rec.onstop=()=>{
      if(ended)return
      if(overflow)return reject(Error('Recording exceeded 4 MB. Try a shorter turn.'))
      if(auto&&vad&&!state.heard)return reject(Error('No speech detected. Start voice mode again when ready.'))
      const blob=new Blob(chunks,{type:(rec.mimeType||chunks[0]?.type||'').split(';')[0]})
      if(!blob.size)return reject(Error('No audio recorded.'))
      settle(blob)
    }
    rec.start(250);onState('listening',0);onStop(stop)
    const start=performance.now()
    timer=setTimeout(stop,auto?voiceLimits.autoMs:voiceLimits.manualMs)
    if(auto){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio){stop();throw Error('Automatic silence detection is not supported. Use manual dictation.')}
      context=new Audio()
      let resumeTimer
      try{await Promise.race([context.resume(),result.then(()=>{throw Error("Audio analysis stopped. Please restart.")}),new Promise((_,rej)=>{resumeTimer=setTimeout(()=>rej(Error("Audio analysis could not start. Use manual dictation.")),4000)})])}finally{clearTimeout(resumeTimer)}
      if(signal.aborted)throw new DOMException('Cancelled','AbortError')
      if(context.state!=='running'){stop();throw Error('Audio analysis could not start. Use manual dictation.')}
      const analyser=context.createAnalyser();analyser.fftSize=1024
      context.createMediaStreamSource(stream).connect(analyser)
      const samples=new Float32Array(analyser.fftSize);vad=true
      const tick=()=>{
        if(signal.aborted||rec.state==='inactive')return
        analyser.getFloatTimeDomainData(samples)
        let sum=0;for(const sample of samples)sum+=sample*sample
        const now=performance.now();state=silenceState(state,Math.sqrt(sum/samples.length),now)
        onState('listening',Math.floor((now-start)/1000))
        if(state.done){stop();return}
        frame=requestAnimationFrame(tick)
      }
      tick()
    }else{
      const tick=()=>{if(rec.state==='inactive'||signal.aborted)return;onState('listening',Math.floor((performance.now()-start)/1000));frame=requestAnimationFrame(tick)}
      tick()
    }
    return await result
  }finally{
    captureInProgress=false;ended=true;clearTimeout(timer);if(frame!=null)cancelAnimationFrame(frame);signal.removeEventListener('abort',abort||(()=>{}))
    if(rec?.state==='recording')rec.stop()
    stream?.getTracks().forEach(t=>t.stop());context?.close().catch(()=>{});onStop(null)
  }
}

// The spoken copy is independent of the chat display. Keep letters, punctuation,
// decimal values and Hindi/Marathi script intact, while stripping emoji and markup.
export function speechText(value){
  return String(value)
    .replace(/\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*)*/gu,'')
    .replace(/^\s*(?:#{1,6}\s+|[-*+•]\s+|\d+[.)]\s+)/gm,'')
    .replace(/\*\*|__|`{1,3}|\uFE0F|\u20E3/gu,'')
    .replace(/[ \t]+/g,' ').replace(/[ \t]+$/gm,'').trim()
}
