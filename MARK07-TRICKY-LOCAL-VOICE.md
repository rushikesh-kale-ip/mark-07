# MARK 07 — Tricky local voice update

Baseline: user-provided mark-07-main (4).zip. Apply this patch to that exact version.
No Salesforce metadata, OAuth configuration, PWA auth, production data, or Groq credentials changed. Google speech handler and model configuration removed; unused Google secret may be left in the Worker. No Azure integration remains. No new API key needed.

## Install / deploy (Windows PowerShell)
From the existing repository, back up or commit local changes first, then:
```powershell
git status
git apply --check "$HOME\Downloads\MARK07-TRICKY-LOCAL-VOICE.patch"
git apply "$HOME\Downloads\MARK07-TRICKY-LOCAL-VOICE.patch"
npm ci
npm run build
node --test tests/*.test.mjs
npx wrangler deploy --config worker/wrangler.toml
```
Verify Worker name/account and dashboard Variables and Secrets before deploying. Existing secrets are not explicitly modified by this patch. Do not run secret put/delete. If you have additional dashboard-only non-secret variables, verify they are represented in the existing Wrangler configuration before deployment. Deploy the matching frontend after the Worker. Existing GitHub Pages workflow still uses existing GitHub environment secrets. Commit and push when ready:
```powershell
git add .
git commit -m "Tricky local voice and unified AI review"
git push
```
Alternatively extract the full source ZIP into a **new** folder for inspection; prefer the patch in your existing repository to retain local Git configuration, .env and certs. Do not overwrite your existing repository with the ZIP.

## Feature changes
- Authenticated app schedules Kokoro 82M v1.0 background preload after the Salesforce date is available and the browser is idle; save-data / <=2GB-memory devices load on demand. Model download happens once where browser cache retention permits. Worker and 21.6 MB WASM runtime are not in PWA startup precache. Model and English voice weights download from Hugging Face over HTTPS (public, no key). Browser cache may be evicted. No per-speech provider quota; Groq transcription/reasoning still have API limits.
- 28 English voices, saved voice selection, speed, Groq model selection, and Character tone selection. English-speaking output only; Hindi/Marathi transcription is still available with AI muted. Kokoro does not provide Gemini-style instructions for emotions in synthesis: Groq controls phrasing and tone; Kokoro reads the plain spoken text.
- Voice-only conversation UI, cyan tech sphere, separate Text enhancement screen; no normal conversation thread or floating mic. Click Connect, then Start voice; greeting is spoken on voice activation. Voice preview can run before connection.
- Each microphone turn auto-stops after sustained silence, releases mic before STT and playback. Done speaking manually ends capture; Interrupt & listen is a button (half-duplex, not hands-free barge-in). Stop cancels work; End clears Private session. Muting cancels the current speech playback and avoids new spoken output.
- Private / Companion / Executive with Gentle / Natural / Assertive tone. Private is recreation only: no app intents, no record reads/writes or summary injection from work context. Private dialogue is held in volatile browser memory and cleared when leaving private/session, not persisted in new work memory. Groq receives Private spoken/transcribed requests and its service terms still apply; Private is not a guarantee of provider-side secrecy. Existing shared non-private memory keeps last 10 pairs and evolving summary, device-local. Existing historic memory may contain prior personal conversation: clear from Memory settings if wanted.
- Explicit existing voice commands and additional mode/tone aliases. Private mode is only entered on explicit selection/command; exit explicitly to resume work. Switching into Private discards pending work draft and staged text. Work-only mutes AI and restricts context.
- Dictate → Enhance → edit → Send to Tricky (not available in Private) → speak "Update my daily log from nine AM to noon with this" → review. Enhanced text used exactly when referenced; time blocks are existing 3-hour blocks, max 1,000 chars each. If no explicit block, use current block as before. Review shows old/new text and exact date/block; only Confirm & save invokes existing revision-checked Salesforce write. Successful save/cancel returns sphere. Record review controls preserved for plans, tasks, goals, notes, skills, health, etc.
- Old text chat and chat image attachment are intentionally removed because the requested text interface is only for formatting.

## Validation performed
- Production Vite build succeeded (existing bundle-size warning plus larger lazy voice worker).
- 129 regression tests passed. Includes existing record/API/auth/scoring tests, private intent refusal, time-block correctness, mock auto silence detection and safe revisions.
- One real Chromium UI test passed with synthetic microphone, stubbed local voice WAV, mock Groq and Salesforce: desktop/mobile widths, greeting, interrupt, auto-cutoff, mute, text enhancement, daily-log confirmation/write, return to sphere, Private mode blocks model-generated draft, Companion draft/cancel. No real account or production data accessed.
- Actual compiled Kokoro worker was launched separately. It reached Hugging Face model download, which failed with ERR_EMPTY_RESPONSE in the isolated environment. Real synthesis/voice sound and real microphone/phone performance are **not verified here**. No provider fallback was added. Test the voice on your actual device before releasing.

## Manual acceptance checklist
1. Sign in to normal MARK 07, dashboard still works; check developer Network: lazy worker/model only after startup; no /speak request.
2. Open AI Intelligence, connect, select af_heart, click Preview voice; wait for first download. If failed, verify Hugging Face access, storage, latest browser and network. Try another English voice. Refresh and verify saved selection.
3. Start voice, hear greeting, speak, stop talking; check cutoff, thinking, speaking and auto listen. Click Interrupt & listen; verify playback stops and microphone restarts. Stop and End should release microphone. Test mute while generating and speaking.
4. Test all 3 interaction modes / 3 tones. Private request to create a task must not show a record draft or query Salesforce. Switch back explicitly. Check no romantic greetings on screen. Test Work only and unmute after leaving.
5. Dictate and enhance a DEMO text. Send to Tricky; explicitly say "Update daily log from nine AM to noon with this". Verify preview exact text/date and existing block. Cancel once; verify no write. Then confirm in demo data; ensure other daily blocks untouched. Test voice correction, stale revision, and failed write. Never test destructive commands on production records without a backup.
6. Verify actual Groq model availability per selected account (configured/default, GPT OSS 20B, GPT OSS 120B). No new model credentials required. Voice-only replies are short plain text; formatted text is only in enhancement/review.
7. Test mobile first load, device cache, microphone permission and audio playback. Mobile or weak hardware may be slower; use mute for app-only tasks if local TTS unavailable. No automatic cloud fallback.
