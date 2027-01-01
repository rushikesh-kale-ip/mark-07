// Each turn owns its microphone and releases every track before transcription or speech.
export const voiceLimits={maxBytes:4*1024*1024,autoMs:30000,manualMs:60000,noSpeechMs:8000,silenceMs:1400}
// RMS alone cannot distinguish every sound from speech. Estimate the ambient floor
// from quieter frames; hysteresis avoids brief dips cutting words off.
export function silenceState(state,level,now){
  level=Number.isFinite(level)?Math.max(0,level):0
  const first=state.first??now
  const base=state.floor??Math.min(level,.025)
  const threshold=Math.max(.006,base*2.1+.002)
  const loud=level>=threshold
  const floor=loud?base:level<base?base*.65+level*.35:base*.94+level*.06
  const heard=!!state.heard||loud
  const last=loud?now:state.last??first
  return {first,heard,last,floor,done:heard?now-last>=voiceLimits.silenceMs:now-first>=voiceLimits.noSpeechMs}
}
let captureInProgress=false
export async function captureVoice({signal,auto=false,onState=()=>{},onStop=()=>{}}){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Microphone recording is unavailable.')
  if(captureInProgress)throw Error('The microphone is already in use. Stop the other recording first.')
  captureInProgress=true
  let stream,rec,context,frame,timer,abort,ended=false
  let result,settle,reject
  try{
    // getUserMedia has no AbortSignal; release any late permission grant after cancellation.
    if(signal.aborted)throw new DOMException('Cancelled','AbortError')
    let cancelPermission
    const permission=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false}}).then(value=>{
      if(signal.aborted){value.getTracks().forEach(t=>t.stop());throw new DOMException('Cancelled','AbortError')}
      return value
    })
    try{stream=await Promise.race([permission,new Promise((_,rej)=>{cancelPermission=()=>rej(new DOMException('Cancelled','AbortError'));signal.addEventListener('abort',cancelPermission,{once:true})})])}
    finally{signal.removeEventListener('abort',cancelPermission)}

    if(signal.aborted)throw new DOMException('Cancelled','AbortError')
    const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))
    rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined)
    let size=0,overflow=false,state={},vad=false,manualStop=false,lastElapsed=-1;const chunks=[]
    result=new Promise((resolve,rej)=>{settle=resolve;reject=rej});result.catch(()=>{})
    function stop(){if(rec.state!=='inactive')rec.stop()}
    abort=()=>{ended=true;stop();stream?.getTracks().forEach(t=>t.stop());reject(new DOMException('Cancelled','AbortError'))}
    signal.addEventListener('abort',abort,{once:true})
    rec.ondataavailable=e=>{size+=e.data.size;if(size<=voiceLimits.maxBytes)chunks.push(e.data);else{overflow=true;stop()}}
    rec.onerror=()=>{stop();reject(Error('Microphone recording failed.'))}
    rec.onstop=()=>{
      if(ended)return
      if(overflow)return reject(Error('Recording exceeded 4 MB. Try a shorter turn.'))
      if(auto&&vad&&!manualStop&&!state.heard){const error=Error('No speech detected. Start voice mode again when ready.');error.code='NO_SPEECH';return reject(error)}
      const blob=new Blob(chunks,{type:(rec.mimeType||chunks[0]?.type||'').split(';')[0]})
      if(!blob.size)return reject(Error('No audio recorded.'))
      settle(blob)
    }
    rec.start(250);onState('listening',0);onStop(()=>{manualStop=true;stop()})
    const start=performance.now()
    timer=setTimeout(stop,auto?voiceLimits.autoMs:voiceLimits.manualMs)
    if(auto){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio){stop();throw Error('Automatic silence detection is not supported. Use manual dictation.')}
      context=new Audio()
      let resumeTimer
      try{const ready=await Promise.race([context.resume().then(()=>true),result.then(()=>false),new Promise((_,rej)=>{resumeTimer=setTimeout(()=>rej(Error("Audio analysis could not start. Use manual dictation.")),4000)})]);if(!ready)return await result}finally{clearTimeout(resumeTimer)}
      if(signal.aborted)throw new DOMException('Cancelled','AbortError')
      if(context.state!=='running'){stop();throw Error('Audio analysis could not start. Use manual dictation.')}
      const analyser=context.createAnalyser();analyser.fftSize=2048
      const source=context.createMediaStreamSource(stream)
      // Remove rumble and high-frequency noise before estimating the floor, when supported.
      if(context.createBiquadFilter){
        const high=context.createBiquadFilter(),low=context.createBiquadFilter()
        high.type='highpass';high.frequency.value=100;low.type='lowpass';low.frequency.value=4500
        source.connect(high);high.connect(low);low.connect(analyser)
      }else source.connect(analyser)
      const samples=new Float32Array(analyser.fftSize);vad=true
      const tick=()=>{
        if(signal.aborted||rec.state==='inactive')return
        analyser.getFloatTimeDomainData(samples)
        let sum=0,mean=0;for(const sample of samples){sum+=sample*sample;mean+=sample}
        mean/=samples.length
        const now=performance.now();state=silenceState(state,Math.sqrt(Math.max(0,sum/samples.length-mean*mean)),now)
        const seconds=Math.floor((now-start)/1000);if(seconds!==lastElapsed){lastElapsed=seconds;onState('listening',seconds)}
        if(state.done)stop()
      }
      // Sample independently of animation frames; visible animations never drive recording.
      frame=setInterval(tick,40);tick()
    }else{
      frame=setInterval(()=>{if(rec.state==='inactive'||signal.aborted)return;const seconds=Math.floor((performance.now()-start)/1000);if(seconds!==lastElapsed){lastElapsed=seconds;onState('listening',seconds)}},100)
    }
    return await result
  }finally{
    captureInProgress=false;ended=true;clearTimeout(timer);if(frame!=null)clearInterval(frame);signal.removeEventListener('abort',abort||(()=>{}))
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
