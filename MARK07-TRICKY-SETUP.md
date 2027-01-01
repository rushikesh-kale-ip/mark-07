# MARK 07 — Tricky integration

## What changed

- New name: **Tricky** (chosen by Rushikesh). Owner name: **Rushikesh**.
- One assistant mounted inside the authenticated MARK 07 app. A floating microphone opens the non-modal panel anywhere in the app. The previous Superintelligence route opens this same panel; there are no separate chat/voice/app contexts.
- "Hey Cutie" enables everyday companion behavior. "Tricky, romantic mode", "Tricky, seductive mode", and "Tricky, seduce me" explicitly activate romantic mode: warm, teasing, charming, non-explicit romance with natural expressive speech. "Stop flirting" or "normal mode" return to companion; "Let's start working" or "back to business" switch to professional. Work and record actions use professional behavior. Romantic mode remains active across ordinary conversation turns. Personality instructions, context and memory are independent of the voice selected. Her playful rivalry with MARK 07 and Jarvis is fictional, caring and not controlling.
- Groq JSON intent mode, strict client and gateway validation, one bounded repair attempt if the returned object is invalid. The frontend uses bounded recent conversation pairs and periodically requests an in-session summary. Active draft, selected record, current route and authoritative date are supplied with each request. Only an explicitly confirmed draft is written.
- Create plans, tasks, goals, problems, skills, knowledge notes and Notepad notes. Existing records can be found, selected, updated and deleted for catalog types with a delete endpoint; skills currently have no delete endpoint. Existing daily records can be selected, and supported fields updated by natural speech. Multi-select fields support validated option arrays. Daily writes use the actual revision and editable-day window.
- Native Daily Log and text areas in daily/reflection forms support dictation → editable transcript → Enhance → Restore transcript → existing Save button. Enhancement corrects grammar, Rushikesh/Tricky spellings when referring to them, and preserves facts and feelings. The microphone is released before transcription.
- Analysis sends underlying relevant inputs (not computed health or XP scores); sleep focus uses bedtime, wake time, quality, freshness and an estimated time in bed. Requested recent trends may use up to seven days of available records. The result has detailed readable text and a concise spoken version.
- Owner-only Cloudflare Gemini TTS proxy, using the AI Studio model and Sola voice selected by Rushikesh. English replies use expressive delivery mapped from Groq emotion. Hindi/Marathi and the explicit Device option use matching installed local voices. If Gemini fails, English falls back to device speech. Speed is adjustable; pitch applies only to device speech.
- Existing image conversation and dated analysis are still accessible in the unified panel.

## 1. Cloudflare Worker: deploy first

Keep your existing Worker name, Salesforce owner verification values and Groq credentials. Do not change SAML, OAuth scopes or service permissions for this release.

In the updated project root (Node 24):

```powershell
npm.cmd ci
node --test tests/*.test.mjs
npm.cmd run build
```

From the existing Worker configuration in `worker/wrangler.toml`, deploy with your authorized Cloudflare CLI or dashboard. For CLI, from the project root:

```powershell
npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml
```

Use your existing AI Studio key (skip the secret command if already configured). The Worker config sets GEMINI_TTS_MODEL = gemini-3.8-flash-tts and GEMINI_TTS_VOICE = Sola. Check that the selected model and voice are available to your API key. Do not put the key in React, Git, or a VITE variable. Keep secrets already configured: GROQ_API_KEY, OWNER_USER_ID and OWNER_ORG_ID. Preserve current ALLOWED_ORIGINS, SALESFORCE_ORIGIN and model configuration. The compatibility name JARVIS_OWNER_CONTEXT remains optional, but the assistant always calls the owner Rushikesh.

The Worker keeps the existing `/connect`, `/chat` and `/transcribe` paths and adds `/speak`. The React source requires the upgraded Worker for the new response types.

## 2. React: publish after Worker

Apply the follow-up patch to a clean branch **after the earlier AIRA patch**. This patch does not apply to the original NOVA source. Run git apply --check before git apply. Keep your private configuration and git history; don't overwrite .git or environment files.

`VITE_SUPERINTELLIGENCE_URL` must point to your upgraded HTTPS Worker. Retain your existing GitHub Pages environment secrets. Review changes locally and then commit/push only after testing. No code was deployed and no production records were changed by this delivery.

## 3. Demo test checklist

Use a test record or test org before confirming any writes.

1. Open MARK 07 and click Tricky. Connect. Say "Hey Cutie, today was bad." Follow with "My manager shouted at me." She should understand the follow-up and ask a relevant question. Then say "Let's start working."
2. Say "Create a doctor's appointment plan for January 5th" (use a future date relative to the Salesforce date). Tricky should prepare title/date; say "Change the date to January 29th." Verify the same draft changes. Confirm using the button or an explicit "Confirm" / "Save" voice command. The plan should appear after Salesforce confirms.
3. Say "Update an existing health record." Choose an editable date if needed. Say "I slept at 10:50 AM." Verify the proposed bedtime is 10:50, and that the correct date and existing value are displayed before confirming. Confirm only if correct. Test a correction before saving.
4. Say "Update my plan Doctor appointment." Select the actual matching record. Edit the date and confirm. For deletion, the actual record must be selected and the visible Confirm delete button must be clicked; voice alone does not delete.
5. Open Daily Log in MARK 07, select one slot, Dictate, Enhance, Restore transcript, and Save the desired version. Repeat in a reflection textarea.
6. Ask "Analyze my sleep" or "Analyze my sleep over the last seven days." The spoken reply should focus on useful interpretation rather than reading the numbers aloud.
7. Select Sola voice in settings. Test "Tricky, romantic mode", "How do I look today?", "Stop flirting", and "Back to business". Check the mode label, continuing context, and short expressive speech. Switch to Hindi/Marathi and verify device playback. Test cancellation when closing the overlay and message continuity across screens.
8. Close and reopen the app: this release does not change the login persistence behavior. A new authenticated app session starts a new Tricky memory session.

## 4. Known boundaries

- The supplied ZIP contains React and the Worker, not the Apex source or a supported BigRec conversational-memory API. This release **does not write conversation memory to Salesforce** or persist it across reloads/devices. The session summary is bounded; permanent memory will need a separately reviewed Salesforce endpoint/schema and retention policy. Voice preferences persist locally only. No raw private conversation logs were added to localStorage.
- The existing plans endpoint supports only Name and Due_Date__c. Description/status cannot be safely added to plans without Apex and schema changes. Tasks, goals and notes support their existing description fields. Skills have no delete operation. Daily support is limited to allowlisted native fields; skill-linked selection and arbitrary score updates are intentionally not allowed.
- A single pending daily field change is prepared at a time. A different field needs its own confirmation. Current-time-slot logging preserves the existing slot safety checks; arbitrary slots are edited through native Daily Log.
- Existing catalog endpoints do not expose a revision token (except Notepad and v2 Daily). Tricky re-reads the selected catalog record before sending a change, but simultaneous changes between read and patch are not transactionally guarded by the supplied frontend. Use a test org and inspect responses if anything is not confirmed.
- Actual Groq model availability, Gemini model/voice availability, provider rate limits, real mic behavior and Salesforce write/response shapes must be tested with your credentials. The Worker retains your original owner verification and rate-limit configuration. The local tests use mocks and cannot certify a live deployment.
- The build passes with the existing React Router bundler directive warning and a large-chunk warning. No unrelated login or auth code was modified.
