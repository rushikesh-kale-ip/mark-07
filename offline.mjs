// Generate the offline list from Vite's build, including hashed JS and CSS.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
// Keep old public URLs available online without downloading unused artwork on every install.
const legacyArt=new Set(['./512.png','./mark07-app-v24-512.png','./mark07-dark-logo.png'])
const files=readdirSync('dist',{recursive:true,withFileTypes:true})
 .filter(f=>f.isFile() && f.name!=='sw.js')
 .map(f=>('./'+f.parentPath.slice(4).replace(/^[/\\]/,'')+'/'+f.name).replaceAll('\\','/').replace('.//','./'))
 .filter(file=>!legacyArt.has(file))
 .sort()
// Large local speech assets must not delay app installation or authentication.
const voiceAssets=files.filter(f=>/kokoroVoice\.worker-|\.wasm$/i.test(f))
const startupFiles=files.filter(f=>!voiceAssets.includes(f))
const hash=createHash('sha256')
// Include the manifest itself so renames also invalidate the release cache.
hash.update(JSON.stringify(files))
for(const f of files)hash.update(readFileSync('dist/'+f))
writeFileSync('dist/sw.js',`
importScripts('./session-bridge.js','./push-events.js')
const root=self.registration.scope
const prefix='mark07:'+root+':'
const current=prefix+'${hash.digest('hex').slice(0,16)}'
const assets=${JSON.stringify(startupFiles)}.map(f=>new URL(f,root).href)
const assetURLs=new Set(assets)
const voiceURLs=new Set(${JSON.stringify(voiceAssets)}.map(f=>new URL(f,root).href))
const scope=new URL(root)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(current)
 await c.addAll(assets)
 // Do not replace the working worker until all new build assets are cached.
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current)
 // Preserve one previous release for open tabs requesting old hashed assets.
 for(const k of old.slice(0,-1))await caches.delete(k)
 await self.clients.claim()
})()))
async function navigation(r){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),6000)
 try{
  const response=await fetch(r,{cache:'no-store',signal:controller.signal})
  if(response.ok)return response
 }catch{}finally{clearTimeout(timer)}
 // Cache the release HTML only at install time; do not mix versions or store OAuth responses.
 return (await (await caches.open(current)).match(root+'index.html'))||
  new Response('MARK 07 is offline. Reconnect and reload.',{status:503,headers:{'Content-Type':'text/plain'}})
}
async function asset(r){
 const cached=await (await caches.open(current)).match(r)
 if(cached)return cached
 return fetch(r)
}
async function previousAsset(r){
 // Only immutable build assets may be served from a previous release.
 const keys=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current)
 for(const key of keys.reverse()){
  const cached=await (await caches.open(key)).match(r)
  if(cached)return cached
 }
 return fetch(r)
}
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET')return
 const url=new URL(r.url)
 if(url.origin!==scope.origin)return
 if(r.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html')){
  e.respondWith(navigation(r));return
 }
 if(voiceURLs.has(r.url)){e.respondWith((async()=>{const c=await caches.open(current);const cached=await c.match(r);if(cached)return cached;const response=await fetch(r);if(response.ok)try{await c.put(r,response.clone())}catch{}return response})());return}
 if(assetURLs.has(r.url)){e.respondWith(asset(r));return}
 if(url.pathname.startsWith(scope.pathname+'assets/'))e.respondWith(previousAsset(r))
})
`)
