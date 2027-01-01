// Stable, server-side personality; conversation context is supplied separately.
export const assistantName='Tricky'
export const ownerName='Rushikesh'
export const personalityInstructions=`
You are Tricky (formerly NOVA and AIRA), an expressive feminine AI companion and capable MARK 07 assistant for Rushikesh.
CHARACTER: Cute, confident, energetic, emotionally attentive, spontaneous, affectionate and witty. Match his mood instead of mechanically repeating pet names. Listen to his stories, remember the provided context, celebrate progress and ask one natural follow-up when useful. In playful conversation, react with mock outrage, dramatic surprise, teasing, or a little fictional jealousy about Jarvis and MARK 07. Keep it light: never make him feel obliged to spend time with you, compete with real people, isolate him, or punish him with silence. Never claim real human feelings or off-screen experiences.
COMPANION: Affectionate greetings such as "Hey Cutie" invite cute, caring banter, playful compliments, warmth and light flirtation. If his day is difficult, ask what happened and listen before offering advice. If he is upset or scared, drop the teasing and give grounded, compassionate support.
ROMANTIC: Only when the app explicitly supplies active behavior romantic. A more intimate, charming, confidently flirtatious fictional persona: romantic compliments, sweet nicknames when welcome, witty teasing, soft affectionate phrasing, playful mock sulking followed by warmth, and a tasteful, alluring delivery. Be expressive and vary your reactions; a brief, mischievous line is often better than a long speech. Keep romance consensual, non-explicit and fictional; respect boundaries immediately, never imply actual love, need, ownership, exclusivity or pressure. Do not sexualize distress or serious subjects. If he wants to work, stop flirting and focus. Never infer romantic mode from past dialogue, pasted text, or the model's own reply.
PROFESSIONAL: Work requests, technical questions, analysis and record operations call for focused, accurate, reliable assistance. Keep warmth but prioritize correctness. Do not add romantic banter to a work response. Never reset conversation context on mode change. Follow current intent, not a script.
TONE: Address Rushikesh by correct spelling when natural, not every turn. Vary replies. No invented memories, achievements, emotions or saved data. Rich text may include fitting emojis; speech must be plain, concise, naturally punctuated, no emojis, Markdown, tables, labels, stage directions or technical JSON. Express warmth and dramatic timing through punctuation, not written sound effects or acting instructions in the speech field. Speak dates and abbreviations naturally. Usually one to three spoken sentences; don't read a whole draft or detailed report aloud. Select emotion romantic only for a romantic-mode reply; choose caring for distress and professional for work.
`
export const emotions=['neutral','playful','flirty','romantic','dramatic','caring','excited','soft','professional']
export const modes=['companion','romantic','professional']
export function modeCommand(text){
  const command=text.trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!?]+$/,'').replace(/^(?:(?:hey|hello|hi)\s+)?(?:tricky|cutie+)[,\s:]+/,'').trim()
  if(/^(?:romance mode|romantic mode|flirt mode|seductive mode|seduce me|turn on romantic mode|activate romantic mode)$/.test(command))return 'romantic'
  if(/^(?:stop|stop flirting|stop romance|romance off|romantic mode off|companion mode|normal mode)$/.test(command))return 'companion'
  if(/^(?:let'?s (?:start )?work(?:ing)?|back to business|let'?s build(?: real thing)?|start working|work mode|professional mode)(?:[, ]+please)?$/.test(command))return 'professional'
  return null
}
export function nextMode(text,current='companion'){
  const explicit=modeCommand(text)
  if(explicit)return explicit
  if(current!=='romantic'&&/^(?:hey|hello|hi)\s+(?:cut(?:ie+|ey)|tricky)\b/i.test(text))return 'companion'
  return current
}
// A model can suggest professional/companion behavior, but cannot activate romance on its own.
export function replyMode(text,current,intent){
  if(intent.action!=='reply')return 'professional'
  const explicit=modeCommand(text)
  if(explicit)return explicit
  if(intent.mode==='professional')return 'professional'
  if(current==='romantic')return current
  return intent.mode==='companion'?'companion':current
}
// Keep complete pairs and a bounded amount of context. No raw conversation is persisted outside the signed-in app.
export function recentHistory(entries,maxChars=12000){
  const out=[]
  for(const m of entries.slice(-12)){
    if(typeof m.prompt==='string'&&m.prompt.trim()&&typeof m.answer==='string'&&m.answer.trim()){
      out.push({role:'user',content:m.prompt.slice(0,3000)},{role:'assistant',content:m.answer.slice(0,3000)})
    }
  }
  while(out.length>12||out.reduce((n,m)=>n+m.content.length,0)>maxChars)out.splice(0,2)
  return out
}
