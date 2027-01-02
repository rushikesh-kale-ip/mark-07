import { defineConfig, loadEnv } from 'vite'
import fs from 'node:fs'
import { createHash } from 'node:crypto'

function httpsOrigin(value){
  if(!value)return null
  const url=new URL(value)
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
    throw Error('MARK 07 service URL must be HTTPS without credentials or query parameters')
  return url.origin
}
function productionCsp(env){
  const origins=[httpsOrigin(env.VITE_SF_DOMAIN),httpsOrigin(env.VITE_SUPERINTELLIGENCE_URL)].filter(Boolean)
  return {
    name:'mark07-production-csp',
    apply:'build',
    transformIndexHtml:{order:'post',handler(html){
      const hashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .filter(([,attrs,body])=>!/(?:^|\s)src\s*=/i.test(attrs)&&body.trim())
        .map(([,attrs,body])=>"'sha256-"+createHash('sha256').update(body).digest('base64')+"'")
      const policy=[
        "default-src 'self'", "script-src 'self' "+hashes.join(' '),
        "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
        "font-src 'self' data:", "connect-src 'self' "+[...new Set(origins)].join(' '),
        "media-src 'self' blob: data:", "worker-src 'self' blob:",
        "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-src 'none'"
      ].join('; ')
      return html.replace(/<head>/i,'<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    }}
  }
}

export default defineConfig(({ command,mode }) => ({
  base: './',
  worker: { format: 'es' },
  plugins:command==='build'?[productionCsp(loadEnv(mode,process.cwd(),'VITE_'))]:[],
  build: {cssMinify:false},
  server:{
    host:'localhost',port:5173,strictPort:true,
    https:command==='serve'?{
      key:fs.readFileSync('./certs/localhost-key.pem'),
      cert:fs.readFileSync('./certs/localhost.pem')
    }:undefined
  }
}))
