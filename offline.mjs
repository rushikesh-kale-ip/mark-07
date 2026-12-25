// Generate the offline list from Vite's build, including hashed JS and CSS.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true})
 .filter(f=>f.isFile() && f.name!=='sw.js')
 .map(f=>('./'+f.parentPath.slice(4).replace(/^[/\\]/,'')+'/'+f.name).replaceAll('\\','/').replace('.//','./'))
const hash=createHash('sha256')
for(const f of files)hash.update(readFileSync('dist/'+f))
writeFileSync('dist/sw.js',`
importScripts('./session-bridge.js')
const root=self.registration.scope
const prefix='mark07:'+root+':'
const current=prefix+'${hash.digest('hex').slice(0,16)}'
const assets=${JSON.stringify(files)}.map(f=>new URL(f,root).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(current).then(c=>c.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys()) if(k.startsWith(prefix)&&k!==current) await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const r=e.request
 if(r.method!=='GET')return
 const key=r.url===root?root+'index.html':r.url
 if(!assets.includes(key))return
 e.respondWith(caches.open(current).then(async c=>(await c.match(key))||fetch(r)))
})
`)
