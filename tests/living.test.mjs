import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { scoreVisuals, scoreVisual, activityVisual, groupVisuals } from '../src/components/common/visualLanguage.js'
import { groups, ratings } from '../src/components/live/recordModel.js'
import { categories, validScore } from '../src/components/dashboard/performanceModel.js'

const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8')
test('daily input colours follow actual Apex contributors and not section placement',()=>{
  for(const key of ['sleep','routine-nutrition','routine-hydration','routine-bath','routine-skincare','routine-haircare','routine-gym','routine-cardio','walking','routine-yoga','routine-pranayama','routine-surya-namaskar']){
    assert.equal(activityVisual(key).score,'HEALTH',key)
    assert.equal(activityVisual(key).color,scoreVisual('HEALTH').color,key)
  }
  assert.equal(activityVisual('routine-meditation').score,'SPIRITUALITY')
  assert.equal(activityVisual('office').score,'CAREER')
  assert.equal(activityVisual('routine-enjoyable-activity').score,'CREATIVITY')
  assert.equal(activityVisual('routine-review-spending').icon,'cash')
  assert.equal(activityVisual('money-stress','rating').score,null)
  assert.equal(activityVisual('money-stress','rating').icon,'cash')
  assert.equal(activityVisual('low-mood','rating').score,null)
  assert.equal(activityVisual('mpds','rating').score,'MPDS')
  assert.equal(activityVisual('work','rating').score,'CAREER')
})
test('all visible rating and action keys have valid, shared visual metadata',()=>{
  const icons=read('src/components/common/Icon.jsx')
  for(const [title,,items] of groups){
    assert.ok(groupVisuals[title])
    for(const [key] of items){
      const v=activityVisual(key)
      assert.ok(v.score,key)
      assert.match(icons,new RegExp('\\b'+v.icon+':'))
    }
  }
  for(const [key] of ratings) assert.notEqual(activityVisual(key,'rating').icon,'tasks',key)
  for(const category of categories){
    const visual=scoreVisual(category.id)
    assert.equal(category.color,visual.color)
    assert.equal(category.icon,visual.icon)
  }
  for(const visual of Object.values(scoreVisuals)) assert.match(icons,new RegExp('\\b'+visual.icon+':'))
  assert.equal(validScore(null),false);assert.equal(validScore(0),true)
})
function colors(source){return Object.fromEntries([...source.matchAll(/--([\w-]+):\s*(#[\da-f]{6})(?=;|\s|})/gi)].map(([,k,v])=>[k,v]))}
function luminance(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
test('category, medal and score text palettes meet 4.5:1 on conservative glass surface samples',()=>{
  const [darkTokens,lightTokens]=read('src/styles/tokens.css').split(':root[data-theme="light"] {')
  const integration=read('src/styles/integration.css')
  const [darkMedals,lightMedals]=integration.split('/* MARK 07 performance instruments')[1].split('[data-theme=light] .glass-app {')
  const categoryColors=new Set(['ink','sub',...Object.values(scoreVisuals).map(v=>v.color)])
  for(const [theme,bg,palette] of [
    ['dark','#344259',{...colors(darkTokens),...colors(darkMedals),brown:colors(integration.split('[data-theme=light] .glass-app')[0]).brown}],
    ['light','#dce3ee',{...colors(lightTokens),...colors(lightMedals),brown:colors(integration.split('[data-theme=light] .glass-app')[1]).brown}]
  ]){
    for(const [key,value] of Object.entries(palette))if(categoryColors.has(key)||/^(perf|medal)-/.test(key)){
      assert.ok(contrast(value,bg)>=4.5,theme+' '+key+' '+contrast(value,bg).toFixed(2))
    }
    for(const key of categoryColors)assert.ok(palette[key],theme+' missing '+key)
  }
})
test('shared theme loaded once and living motion honors both reduction controls',()=>{
  assert.equal(read('src/main.jsx').split("import './styles/living.css'").length,2)
  const css=read('src/styles/living.css')
  assert.match(css,/prefers-reduced-motion:reduce/)
  assert.match(css,/data-motion=reduce/)
  assert.match(css,/prefers-reduced-transparency:reduce/)
})

test('neon motion runs on fine-pointer hover, honors reduced motion and is presentation-only',()=>{
  const css=read('src/styles/living.css')
  for(const name of ['neon-light-sweep','neon-icon-energize','neon-medal-turn','neon-ring-orbit','neon-charge-wave','neon-meter-signal','neon-press']){
    assert.match(css,new RegExp('@keyframes '+name))
    assert.match(css,new RegExp('animation:[^;{}]*'+name))
  }
  assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)/)
  assert.match(css,/not\(\[data-motion=reduce\]\)/)
  assert.match(css,/m07-score-ring\[data-filled=true\]::after/)
  assert.match(css,/span\[data-charged=true\]/)
  assert.match(css,/m07-mini-meter span\[data-filled=true\]/)
  assert.match(css,/translate:0 -3px/)
})

test('Aurora static glass is translucent, preserves text contrast on sampled scene anchors, and leaves form controls intact',()=>{
  const css=read('src/styles/living.css')
  const aurora=css.split('/* AURORA GLASS —')[1]
  assert.ok(aurora)
  const [dark,light]=aurora.split('[data-theme=light] .glass-app {')
  const [dt,lt]=read('src/styles/tokens.css').split(':root[data-theme="light"] {')
  const rgba=(source,key)=>source.match(new RegExp('--'+key+':(#[0-9a-f]{8})','i'))[1]
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
  const blend=(a,b,t)=>'#'+rgb(a).map((v,i)=>Math.round(v*t+rgb(b)[i]*(1-t)).toString(16).padStart(2,'0')).join('')
  for(const [name,source,tokens,anchors,tint] of [
    ['dark',dark,dt,['#1599cf','#c16e80','#5142d5'],.10],
    ['light',light,lt,['#70d9f4','#ffb794','#9c91fb'],.06]
  ]){
    const palette=colors(tokens)
    for(const key of ['aurora-glass-top','aurora-glass-bottom']){
      const glass=rgba(source,key),alpha=parseInt(glass.slice(7),16)/255
      assert.ok(alpha>=.75&&alpha<.90,name+' glass opacity')
      for(const anchor of anchors){
        for(const color of ['green','purple','pink','gold','accent']){
          const surface=blend(palette[color],blend(glass.slice(0,7),anchor,alpha),tint)
          for(const text of ['ink','sub']) assert.ok(contrast(palette[text],surface)>=4.5,name+' '+text+' on '+surface)
        }
      }
    }
  }
  assert.match(aurora,/conic-gradient/)
  assert.match(aurora,/var\(--ring-value\)/)
  assert.match(aurora,/data-filled=false/)
  assert.doesNotMatch(aurora,/@keyframes|animation\s*:/)
  assert.doesNotMatch(aurora,/\.m07-rating-buttons|\.m07-health-content/)
  assert.match(aurora,/prefers-reduced-transparency:reduce/)
})

test('Eclipse uses independent luminous accents and preserves score semantics',()=>{
  const css=read('src/styles/living.css').split('/* ECLIPSE —')[1]
  const [dark,light]=css.split('[data-theme=light] .glass-app {')
  for(const theme of [dark,light]){
    const palette=colors(theme)
    for(const category of categories)assert.ok(palette['lumen-'+category.color],category.color)
  }
  assert.match(read('src/components/dashboard/PerformanceDisplay.jsx'),/--metric-lumen/)
  assert.match(css,/var\(--metric-lumen\) var\(--ring-value\),var\(--eclipse-track\) var\(--ring-value\) 100%/)
  assert.doesNotMatch(css,/--performance-color:|\.m07-rating-buttons|\.m07-health-content/)
  for(const name of ['bronze','silver','gold','platinum','diamond','master','eclipse']){
    assert.ok(css.includes('data-rank='+name),name)
  }
  // The hero's text retains a dark-theme palette even within light mode.
  assert.ok(contrast('#f5faff','#125d8c')>=4.5)
  assert.ok(contrast('#d4e4ff','#125d8c')>=4.5)
})
