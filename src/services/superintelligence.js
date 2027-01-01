import {getSessionToken} from './authService.js'
export const languages={en:'English',hi:'Hindi',mr:'Marathi'}
export const gateway=import.meta.env.VITE_SUPERINTELLIGENCE_URL
export function controlPanelUrl(value=import.meta.env.VITE_CONTROL_PANEL_URL){
    try{
        const url=new URL(value)
        // Only the configured Experience Cloud URL, never a session ID or Lightning fallback.
        if(url.protocol==='https:' && /\.my\.site\.com$/i.test(url.hostname) && !url.username && !url.password && !url.search && !url.hash)return url.href
    }catch{}
    return null
}
export async function aiRequest(path,body,signal,lang){
    let url
    try{url=new URL(gateway);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error()}catch{throw Error('Superintelligence gateway is not configured.')}
    url.pathname=path
    if(lang)url.searchParams.set('lang',lang)
    const audio=body instanceof Blob
    const timeoutMs=path==='/speak'?135000:50000
    const send=async token=>fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':audio?body.type:'application/json'},body:audio?body:JSON.stringify(body||{}),cache:'no-store',credentials:'omit',redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs)})
    const token=await getSessionToken()
    let r=await send(token)
    if(r.status===401)r=await send(await getSessionToken(token))
    const data=await r.json().catch(()=>null)
    if(!r.ok){const error=Error(data?.error||'AI gateway unavailable.');error.status=r.status;throw error}
    return data
}
export function matchingVoice(voices,lang){
    return voices.find(v=>v.localService && v.lang.toLowerCase().split(/[-_]/)[0]===lang)
}
