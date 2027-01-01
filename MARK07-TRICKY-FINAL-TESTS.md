# MARK 07 — Tricky final patch
## Install
This patch is incremental. Apply it **after** MARK07-AIRA.patch, MARK07-TRICKY.patch and MARK07-TRICKY-UI-FIX.patch. Do not reapply the earlier patches to a project that already has them. It leaves worker/wrangler.toml, all secrets, Salesforce credential files, Apex schema, and standard MARK 07 pages unchanged.
From the project root in PowerShell:
```powershell
git apply --check "$HOME\Downloads\MARK07-TRICKY-FINAL.patch"
git apply "$HOME\Downloads\MARK07-TRICKY-FINAL.patch"
node --test tests/*.test.mjs
npm run build
npx wrangler deploy --config worker/wrangler.toml --keep-vars
npm run dev
```
Use the same Worker/account and the existing configured Groq and Gemini API keys. Do not create new secrets or change the provider configuration unless it was previously missing. Deploy the frontend using your existing GitHub Pages workflow after testing.

## Automated verification
- Node regression suite: 129 passed, 0 failed. Includes mocked owner-only gateway, intent schema, mood transitions, prior conversation context, persistent device-local memory, work-only override, simulated MediaRecorder automatic silence cutoff, compact record reviews and Salesforce revision validation.
- Vite production build: passed (existing bundle size and React Router directive warnings).
- Optional Chromium UI regression: updated for this dedicated page, Google-only voice, voice status, mute, compact review, confirmation and reload persistence. This workspace has a Chromium wrapper but no Chromium executable, so the real browser suite could not run here. Run it on a machine with the browser installed: `npm install --no-save playwright`, `npx playwright install chromium`, then `node --test tests/browser/tricky-ui.test.mjs`. This suite mocks Groq/Salesforce/Gemini and does not write production records.
- Live Google/Groq latency, account quota, actual Sola expressiveness, physical microphone noise and Salesforce connectivity still require your authenticated browser. No production data was used.

## Acceptance cases (use a demo record, not production)
| ID | Action | Expected |
|---|---|---|
| UI-01 | Open another MARK 07 page | No floating mic, dock, or popup. |
| UI-02 | Configuration → AI Intelligence | Tricky page opens within MARK 07; Chat and App tabs are available after connecting. |
| UI-03 | Chat → type or dictate, Enhance, Original | Editable transcript; enhanced grammar keeps meaning; Original restores the source. |
| UI-04 | Attach JPEG/PNG/WebP (up to 2 MB) and send a question | Image preview and relevant response; attachment is not persisted. |
| UI-05 | Click Voice | Pink globe appears. Listening shows while recording; automatic cutoff after approximately 1.4 seconds of detected silence. Stop and Done speaking are available. |
| UI-06 | Wait for Groq and Google Sola | Tricky is thinking; Speaking appears only after audio starts. No automatic device voice. Stop cancels active request/playback. |
| UI-07 | Simulate Google failure or quota | Text reply remains; notice explains Google voice failed, Speak retries. No native TTS fallback. |
| P-01 | Hey, Cutie, today was bad. | Warm, empathetic reaction, one relevant follow-up; no record action. |
| P-02 | My manager shouted at me. | Acknowledge the actual prior exchange, do not repeat the initial question. |
| P-03 | Hey cutie, seductive mode | Fictional, feminine, affectionate, tasteful romantic teasing; maintains that mode on ordinary follow-ups. |
| P-04 | I spent the whole day building MARK 07. | Playful mock jealousy can be used briefly; no pressure or genuine possessiveness. |
| P-05 | Let's get back to business. | Professional tone, no flirting; previous memory stays intact. |
| P-06 | Hey cutie, I am scared. | Caring reassurance, no romantic escalation. |
| P-07 | Enable Work only / mute while voice is generating | Speech stops; App opens; existing companion chat is hidden. Voice launch and Speak are disabled. Chat is professional. |
| P-08 | Disable Work only | Companion conversation visible again; prior mode preserved unless explicitly changed. |
| MEM-01 | Send ten short messages with replies, alternating typed and voice | Same history; recent complete turns sent to Groq on every call (up to ten, subject to 12k character budget). |
| MEM-02 | Send more than ten turns | Older complete pairs are compacted into an evolving 1,800-character summary in chronological order. Pending summary batches are retained and retried. |
| MEM-03 | Switch pages, reopen and refresh; connect as verified owner | Last ten paired turns, summary and mode restored locally on this browser. No pending write, image bytes, or auth secrets persisted by this memory service. |
| MEM-04 | Settings → Disconnect & clear saved conversation | Stored conversation, summary, queue and mode erased. |
| APP-01 | Chat: create a doctor appointment plan for January 5 | App tab opens with a compact title/date review, no record saved yet. |
| APP-02 | Modify date in review (or return to Chat and request correction) | Changes appear in the draft; existing data remains unmodified. |
| APP-03 | Say or type “confirm” | Still requires visible Confirm & save button; no write from language alone. |
| APP-04 | Confirm & save on a demo record | Salesforce verification succeeds, visible result; failed response is not reported as saved. |
| APP-05 | App → Edit record / Find record / Delete record | Select actual record; only intended changes reviewed. Deletion requires Confirm delete. |
| APP-06 | App → Daily record → Health → Bedtime | Select date/field/value, see previous and proposed value, confirm before updating. |
| APP-07 | App → Analyze → Health | Analysis uses underlying relevant health inputs, not computed aggregate score; no data change. |
| APP-08 | Try out-of-window date, invalid rating, stale record revision | Validation prevents unsafe write, or reports unconfirmed save. |

## Memory and privacy
Tricky uses a single shared history across Chat, voice, and record operations. App actions are not rendered as companion chat. The conversation is persisted in local browser storage **on this device only**, behind the owner-verified connection. It is not a Salesforce/cloud synchronization service and browser storage is not encrypted by this patch; use Clear saved conversation on a shared device. The summary is generated by Groq in the background and bounded, not perfect permanent recall. Work-only requests receive work/app turn history, not companion conversations or private summary. Active drafts are deliberately not restored after reload.

## Voice
Google Sola is the configured English voice. Hindi/Marathi text and transcription remain available; live voice requires English. The Gemini model and voice still use the existing Worker configuration. No Azure or automatic browser/device voice substitution. Audio generation itself can take time; the UI shows the real state instead of switching providers.
