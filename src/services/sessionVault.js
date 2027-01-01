// Origin-local encrypted refresh token. The non-extractable key protects at rest,
// not against malicious same-origin JavaScript. Never put tokens in localStorage.
const name='mark07-oauth-v1'
export const vaultSupported=()=>!!(globalThis.indexedDB && globalThis.crypto?.subtle && globalThis.navigator?.locks)
export function sessionLock(fn){
    return vaultSupported()?navigator.locks.request(name,fn):fn()
}
function db(){
    return new Promise((resolve,reject)=>{
        const r=indexedDB.open(name,1)
        r.onupgradeneeded=()=>r.result.createObjectStore('session')
        r.onsuccess=()=>resolve(r.result)
        r.onerror=()=>reject(r.error)
        r.onblocked=()=>reject(new Error('Session storage blocked'))
    })
}
async function transaction(mode,action){
    const d=await db()
    try{return await new Promise((resolve,reject)=>{
        const tx=d.transaction('session',mode)
        const r=action(tx.objectStore('session'))
        tx.oncomplete=()=>resolve(r.result)
        tx.onabort=tx.onerror=()=>reject(tx.error||new Error('Session storage failed'))
    })}finally{d.close()}
}
export async function readRefresh(binding){
    if(!vaultSupported())return null
    const row=await transaction('readonly',s=>s.get('refresh'))
    if(!row)return null
    if(row.binding!==binding)throw new Error('OAuth configuration changed; sign in again')
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:new TextEncoder().encode(binding)},row.key,row.cipher)
    return new TextDecoder().decode(bytes)
}
export async function saveRefresh(binding,token){
    if(!vaultSupported())return false
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(binding)},key,new TextEncoder().encode(token))
    await transaction('readwrite',s=>s.put({binding,key,iv,cipher},'refresh'))
    return true
}
export async function clearRefresh(){
    if(globalThis.indexedDB)await transaction('readwrite',s=>s.delete('refresh'))
}
