// Redacted Git snapshot/history scanner. Never print matching lines or secret values.
// Usage: node scripts/audit-secrets.mjs [--history]
import {spawnSync} from 'node:child_process'
const patterns={
 google:'AIza[A-Za-z0-9_-]{35}',
 groq:'gsk_[A-Za-z0-9]{20,}',
 github:'gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}',
 telegram:'[0-9]{7,12}:[A-Za-z0-9_-]{30,}',
 privateKey:'-----BEGIN (RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----',
 jwt:'eyJ[A-Za-z0-9_-]{15,}\\.[A-Za-z0-9_-]{15,}\\.[A-Za-z0-9_-]{15,}',
 salesforce:'00D[A-Za-z0-9]{12,15}![A-Za-z0-9._-]{30,}',
 aws:'(AKIA|ASIA)[A-Z0-9]{16}'
}
const git=args=>spawnSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024})
const history=process.argv.includes('--history')
const commits=history?git(['rev-list','--all']):null
if(commits&&commits.status!==0){console.error('Cannot read Git history');process.exit(2)}
const refs=history?[...new Set(commits.stdout.trim().split(/\s+/).filter(Boolean))]:[null]
let hits=0,errors=0
for(const ref of refs){
 for(const [kind,pattern] of Object.entries(patterns)){
  const r=git(['grep','-I','-l','-E','-e',pattern,...(ref?[ref]:[]),'--','.'])
  if(r.status===0){for(const file of r.stdout.trim().split('\n').filter(Boolean)){console.log(kind+': '+file);hits++}}
  else if(r.status!==1){errors++;console.error('Scan error for '+kind+' '+(ref||'working tree'))}
 }
}
console.log('Scanned '+refs.length+' '+(history?'commit(s)':'tracked working tree')+'; '+hits+' potential match(es), '+errors+' errors. Values omitted.')
process.exitCode=errors?2:hits?1:0
