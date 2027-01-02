# MARK 07 — Tricky full-screen + Google Cloud TTS
## Baseline
Apply to the project AFTER MARK07-TRICKY-LOCAL-VOICE and MARK07-TRICKY-PERSONALITY-FIX. Do not apply the rejected DUAL-TTS patch. Character prompt, memory, voice capture, action schemas and Salesforce write handlers are unchanged. No database migration in Salesforce. Cloudflare adds one SQLite Durable Object for quota reservation.

## Windows PowerShell
From your React repository root:
```powershell
git status --short
git apply --check "$HOME\Downloads\MARK07-TRICKY-GOOGLE-FINAL.patch"
git apply "$HOME\Downloads\MARK07-TRICKY-GOOGLE-FINAL.patch"
npm ci
node --test tests/*.test.mjs
npm run build
npx wrangler deploy --config worker/wrangler.toml --keep-vars
npm run dev
```
If already inside worker, use `npx wrangler deploy --config wrangler.toml --keep-vars`. Deploy the same Worker, retaining existing secrets. Do not publish until local smoke tests pass. To publish normally, commit the patch changes and push as before.

## Credentials and billing
- Google Cloud Text-to-Speech API must be enabled; use the restricted server-side secret GOOGLE_TTS_API_KEY. No key is sent to React. Existing GROQ_API_KEY is used for Orpheus. No Gemini API.
- Google officially documents OAuth authentication for the Cloud TTS REST API. The user's API key was not tested. If the voice list or preview fails with authentication/access, use a dedicated Google Cloud service account with the minimum permissions needed for TTS and storing its JSON as the Cloudflare secret GOOGLE_TTS_SERVICE_ACCOUNT. The Worker uses a short-lived OAuth access token when that secret is explicitly configured. Do not paste JSON into Git or chat; do not keep it as a frontend environment variable. Remove the optional secret if no longer needed.
- Keep the Google free trial unupgraded if avoiding automatic paid charges is essential. Verify billing independently, enable budgets/alerts, and do not use the dedicated key elsewhere.
- The server reserves UTF-8 bytes before every Google synthesis call, including voice previews; counts persist across restarts/deployments in the single TTS_BUDGET Durable Object. All Google voices share 30,000 reserved bytes per Pacific-calendar day and at most 10 requests per minute. Monthly pool caps: 3.6M Standard/WaveNet shared, 900k Neural2/Polyglot shared, 900k Chirp 3 HD, 900k Studio. These are lower than published free allowances. Counts are conservative and may include failed upstream calls; no refunds, auto retries or automatic provider switching. Billing pools follow the published SKU groupings. New month resets by Pacific calendar. If quota reservation fails, Google speech is blocked. Provider rate limit errors are surfaced.
- The cap applies only to requests through this Worker; external use, provider pricing changes, previous usage, trial expiry, billing policy changes, or deleting the Durable Object can invalidate cost assumptions. No guarantee of zero charges. Never delete/recreate the quota object to reset it. Check Google billing dashboard. No Gemini, custom voice, or unapproved TTS family can be selected. Official pricing: https://cloud.google.com/text-to-speech/pricing.

## Use
Open AI Intelligence. It occupies the whole viewport in both MARK 07 themes. Back closes it; settings gear opens a dedicated settings workspace. Executive defaults to Browser TTS (device-local voices only; availability varies), Companion and Private default to Google Chirp 3 HD. Each mode saves its chosen engine and voice independently. Manually choose Google, Browser or Groq. Google voice catalog comes from the API, filtered by selected family and language; click Settings after connecting to refresh. Select a valid voice, then Preview voice. No auto fallback. Groq speech supports English; Google and installed device voices support the languages they advertise. Google uses synchronous REST synthesis, not streaming, and latency is not guaranteed. Orpheus requests are split below the 200-character limit.
- Voice controls and review-confirmation workflow stay in place. Text Enhancement uses the full workspace; dictate, enhance, edit, copy, clear, send, then voice command and confirmation.
- Kokoro model, worker, and dependencies removed. Old downloaded model caches may remain in browser storage; the application no longer loads them. Clearing site data can remove saved context/login so do not do so casually.

## Test after deployment
1. Open developer tools / Network. Connect, then Settings; check /tts/voices and /tts/usage respond 200. Do not share keys or authorization headers.
2. Preview Google Chirp (Aoede) then check /tts/speech and usage count. Switch to Standard then WaveNet; the same usage pool is used.
3. Select Executive, preview native Browser TTS; no /tts/speech request should occur. Select Private and choose Groq Orpheus; preview and check /tts/speech. Check no Google fallback on a quota failure.
4. Switch light/dark from MARK 07 and check desktop/mobile. Inspect tabs, text editor, settings, back button, voice animation and record review.
5. Verify auto cutoff, interrupt, mute, work-only, private isolation and task/daily log review+confirmation with a demo record. Do not change production data until you intend to.
6. If the Google key is rejected, the API may require OAuth authentication; configure the service account described above. Actual live provider responses were not tested here. No production credentials or records were changed.
