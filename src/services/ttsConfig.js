export const voicePacks=['autumn','diana','hannah','austin','daniel','troy']
export const engines={browser:'Browser TTS',groq:'Groq Orpheus',google:'Google Cloud TTS'}
export const families={chirp:'Chirp 3 HD',standard:'Standard',wavenet:'WaveNet',neural2:'Neural2',polyglot:'Polyglot',studio:'Studio'}
export const billingPools={chirp:'chirp',standard:'legacy',wavenet:'legacy',neural2:'neural',polyglot:'neural',studio:'studio'}
export const poolLimits={chirp:900000,legacy:3600000,neural:900000,studio:900000}
export const dailyLimit=30000
export function familyForVoice(name){
 const m=typeof name==='string'&&name.match(/^[a-z]{2,3}-[A-Z]{2}-(Chirp3-HD|Standard|Wavenet|Neural2|Polyglot|Studio)-[A-Za-z0-9]+$/)
 return m?({'Chirp3-HD':'chirp',Standard:'standard',Wavenet:'wavenet',Neural2:'neural2',Polyglot:'polyglot',Studio:'studio'})[m[1]]:null
}
export const defaultVoice={chirp:'en-IN-Chirp3-HD-Aoede',standard:'en-IN-Standard-A',wavenet:'en-IN-Wavenet-A',neural2:'en-IN-Neural2-A',polyglot:'',studio:'en-US-Studio-O'}
export const defaultEngine=mode=>mode==='professional'?'browser':'google'
export function modeVoice(prefs,mode){return prefs.tts[mode]||prefs.tts.companion}
export function normalizeTts(value={}){
 return Object.fromEntries(['professional','companion','romantic'].map(mode=>{
 const p=value?.[mode]||{},family=Object.hasOwn(families,p.family)?p.family:'chirp'
 return [mode,{engine:Object.hasOwn(engines,p.engine)?p.engine:defaultEngine(mode),family,googleVoice:familyForVoice(p.googleVoice)===family?p.googleVoice:defaultVoice[family],groqVoice:voicePacks.includes(p.groqVoice)?p.groqVoice:'autumn',browserVoice:typeof p.browserVoice==='string'?p.browserVoice.slice(0,300):''}]
 }))
}
export function splitSpeech(text,max=200){
 const out=[];let chars=Array.from(text.trim());while(chars.length>max){let end=max;for(let i=max-1;i>0;i--)if(/\s/.test(chars[i])){end=i;break}
 out.push(chars.slice(0,end).join('').trim());chars=Array.from(chars.slice(end).join('').trim())}
 if(chars.length)out.push(chars.join(''));return out
}
