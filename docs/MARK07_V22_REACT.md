# MARK 07 V2.2 — React UI and navigation
Apply this patch after the deployed V2.1 React patch. No Apex or metadata changes.
- Keep Home, Library, Progress, Calendar and Rewards as the five main destinations.
- Configuration consolidates skills and device settings. Old settings/skills/preferences routes redirect. Profile links to personality, philosophy, phases and goals. Goals is an honest placeholder until its backend exists.
- All scoring, XP, ranks, badges and history remain server-authoritative. The dashboard savings card displays the current day's finance projection from V2 finance, not averaged economic scores. With no configured goal, open Today's Day / Finance. The 30-day trophy is still based on Apex's badge rank. Work strain needs five valid observed days in a rolling 14-day window; missing data remains unscored.
- Graphs use first and last dates containing the selected series. Gaps are not interpolated. One observation is centered. Finance projections are returned by Apex. Each unit has a separate axis; recorded date inspector shares the cursor among charts.
- Sign out clears browser session and memory, discards the token handoff, attempts OAuth revocation with a four-second timeout and returns to local sign-in. Salesforce SSO cookies may still allow a subsequent explicit login. Revocation failure produces an explicit message, not a false claim of a server logout.
- Personal preference switches persist locally, without storing profile records or credentials. Removed unused synthetic production history; examples are test fixtures only.
- PWA uses original colorful MARK 07 artwork on white and the bundled Roboto font; installed icons can take an update/reinstall to refresh.

For local validation: `node --test tests/*.test.mjs` and `npm run build`. Test fixtures exercise rendering and contracts, not a live Salesforce account.
