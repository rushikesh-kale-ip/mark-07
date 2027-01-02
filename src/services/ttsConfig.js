export const voicePacks=['autumn','diana','hannah','austin','daniel','troy']
export const engines={browser:'Device TTS',groq:'Groq Orpheus (English)'}
export const defaultEngine=mode=>mode==='professional'?'browser':'groq'
export function modeVoice(prefs,mode){return prefs.tts[mode]||prefs.tts.companion}
export function normalizeTts(value={}){
 return Object.fromEntries(['professional','companion','romantic'].map(mode=>{
  const p=value?.[mode]||{}
  return [mode,{engine:mode==='professional'?'browser':Object.hasOwn(engines,p.engine)?p.engine:defaultEngine(mode),groqVoice:voicePacks.includes(p.groqVoice)?p.groqVoice:'autumn',browserVoice:typeof p.browserVoice==='string'?p.browserVoice.slice(0,300):''}]
 }))
}
export function splitSpeech(text,max=200){
 const out=[];let chars=Array.from(text.trim());while(chars.length>max){let end=max;for(let i=max-1;i>0;i--)if(/\s/.test(chars[i])){end=i;break}
 out.push(chars.slice(0,end).join('').trim());chars=Array.from(chars.slice(end).join('').trim())}
 if(chars.length)out.push(chars.join(''));return out
}
