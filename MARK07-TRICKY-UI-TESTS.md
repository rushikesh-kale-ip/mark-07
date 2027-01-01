# Tricky UI, voice & automatic cutoff — follow-up

This frontend-only patch must be applied **after MARK07-TRICKY.patch**. It keeps the existing Gemini/Sola and Groq integration, Salesforce contracts, character prompt, sign-in config, and credential bindings unchanged. No Worker deployment is needed for this patch.

## What changed
- Normal conversation has no persistent record/task grid. Manual options are collapsed behind Actions. A prepared record shows a compact review of the populated values or changes with Confirm & save, Cancel, and an optional Edit button. Missing required fields are shown one at a time; existing confirmation rules remain.
- Restored the microphone waveform for listening and speaking. The animated ring denotes processing, including waiting for Gemini. Pause appears only once audio has started.
- Desktop dock is anchored outside the app's glass frame; mobile dock fills the available screen and accounts for the visual viewport/keyboard. The header, voice controls and composer stay accessible; replies and record review share one scroll region.
- Gemini remains the default. The text response appears first; while audio is generated, "Device voice now" cancels the local Gemini wait and tries device speech for that reply. If audio has not begun in 25 seconds, device speech is attempted automatically. A provider can still finish and charge for a request already sent.
- Stop cancels recording, waiting and playback, and prevents speech fallback after an intentional cancellation. Normal voice conversations listen again after playback. Review workflows pause automatic listening for confirmation.
- Automatic cutoff uses filtered RMS with an adaptive noise floor, samples every 40 ms independently of visual animation, and stops after 1.4 seconds of detected silence. It also stops when no speech has been detected for 8 seconds, or at the existing 30-second recording cap. Physical mic and surrounding sound can affect detection; Done speaking remains available.

## Run automated tests
```powershell
node --test tests/*.test.mjs
npm run build
```
Optional Chromium suite (isolated fixture, mock AI responses and generated microphone test signal; no credentials needed). Install only if you want to run the extra browser test:
```powershell
npm install --no-save playwright
npx playwright install chromium
node --test tests/browser/tricky-ui.test.mjs
```
Do not commit changes to package-lock from the optional install. The local build does not include fixture files.

## Manual QA checklist (test before confirming any real writes)

| ID | Steps | Expected |
|---|---|---|
| UI-01 | Open Tricky on desktop, scroll underlying dashboard, then close/reopen | Dock stays on-screen, no duplicate assistant, conversation retained |
| UI-02 | Open Tricky on a phone in portrait, open keyboard, type; rotate device | Header, mic/Stop, message composer accessible; no clipping or horizontal overflow |
| UI-03 | Open settings; change English/Hindi/Marathi and device/Sola | Settings accessible in scroll area, actual mode and language retained |
| VO-01 | Press Talk to Tricky, speak naturally, then stop speaking | Waveform moves; after about 1.4 seconds of silence, transcribing then thinking appear without pressing Done |
| VO-02 | Speak quietly with a fan running, pause briefly mid-sentence then continue | Does not cut brief pause; sustained quiet ends turn. Use Done speaking if ambient noise prevents detection |
| VO-03 | Start microphone but say nothing for 8 seconds | Stops recording with no-speech notice, returns to Ready |
| VO-04 | Ask a question with Gemini Sola selected | Reply text appears; Preparing Gemini voice shows waiting animation; Speaking waveform/Pause only when audio begins |
| VO-05 | Click Device voice now while Gemini is waiting | Plays device voice once; future replies still use Sola |
| VO-06 | Wait for slow/failed Gemini | After up to 25 seconds without playback or provider failure, attempts device voice; message remains visible |
| VO-07 | Stop during recording, transcription, Gemini waiting, playback; close panel mid-turn | Recording/audio stops; no late playback, no new automatic listening until requested |
| VO-08 | Let Tricky finish a voice response | Next listening turn starts only after playback completes |
| VO-09 | Tap Done speaking manually | Sends the recording without waiting for silence |
| VO-10 | Dictate into the text box | Editable transcript appears; no auto-send, Enhance remains separate |
| DATA-01 | Ask for demo plan, correct date, then cancel | Compact review shows title/date; optional Edit opens form; no Salesforce write |
| DATA-02 | Ask to edit daily health or delete an existing record | Existing confirmation flow remains; no automatic write/delete |
| CTX-01 | Enter romantic mode; move between app screens and reopen | Same in-session conversation and mode; work command changes to professional |
| ACCESS-01 | Reduce Motion preference enabled | Status labels remain while animation is disabled |

No production API credentials or record data are required for the automated mock tests. Live mobile microphone and Gemini latency/voice quality must be checked on the device.
