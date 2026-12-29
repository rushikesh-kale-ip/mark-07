# MARK 07 — Salesforce V2 React integration

Patch base: React `f5f88d4`. Backend contract: deployed Apex commit `f9d2aed`.
This patch changes React only. OAuth, navigation, visual language and V1 catalog CRUD are preserved.

## Integration

- Six daily forms (49 inputs) use GET /mark07/v2/daily?date= and PUT /mark07/v2/daily. A save replaces only the named section of the shared day. A revision and request ID prevent stale writes and duplicate retry credit. Drafts stay in memory while navigating and are not saved on sign-out/reload.
- The source of read-only results, XP, rank, traits, 30-day averages, rolling scores, and badges is Salesforce. React only formats values and draws charts; it does not calculate business scores.
- Progress, day details, calendar, and backup use V2 paginated History snapshots; selected legacy dates remain readable separately (not included in V2 graphs).
- Finance uses the V2 profile settings endpoint plus daily section saves and the finance range endpoint; actual and smoothed money values come from Apex.
- Completion writes to V2 history and deletes the active task through Apex. Other task, skill, notification, phase, knowledge and configuration operations still use the existing V1 endpoints.
- Rewards uses actual Apex badges and mastery, and permanent achievements from the existing catalog.
- No mock or sample data is loaded by the active UI. The previous preview fixtures are retained for existing tests only.

## Apply and test

From the React repository root, after committing/backing up local work:

```sh
git apply --check mark07-react-v2-live.patch
git apply mark07-react-v2-live.patch
node --test tests/*.test.mjs
npm run build
```

Local verification: 57 Node tests passed, including an exact schema comparison against all 49 inputs in the deployed M07V2Inputs class. Production build passed. Interactive browser/live-org testing remains pending (local Chromium executable was unavailable).

## Real-org acceptance checklist

1. Sign in; Home shows real current XP/rank and 30-day cards. Empty V2 scores are shown as unscored, not fabricated values.
2. Choose a date strictly after the last existing legacy Daily record for the first V2 save. Once started, only dates on or after V2_Start_Date__c are editable. Do not delete old data to bypass this constraint.
3. Save Health, Career, Wellness, Mental, Finance and Reflection one by one. Reload each form and confirm earlier sections stay intact. In SOQL, verify exactly one daily and one history record for the profile/date.
4. Edit a completed day, reload, and verify XP reconciliation, read-only scores and saved form inputs. Open two tabs and check stale revision protection. A failed request retains the draft for review/retry.
5. Confirm active skills populate the Wellness selector. Only progress of active skills is shown in the skill XP filter.
6. Check Calendar (reflection first, then health, other inputs, traits, scores, completed tasks, achievements). Select a legacy day and verify read-only legacy history.
7. Check Progress (7/30/90 days, individual graphs, missing values, dates and hover readout). Compare figures against History JSON. Click dashboard cards to jump to the relevant group.
8. Test task completion: selected task disappears after successful write and appears in today's history. Do not use the old V1 task completion endpoint.
9. Update opening balance and savings goal; save/edit one savings entry, then verify both actual and smoothed series using the Finance graph.
10. Export V2 history and inspect the JSON (profile, dates, inputs, scores, XP, completed tasks and achievements). Verify backup before deleting any records.

## Remaining backend work

V2 restore/import, bulk archiving and deletion workflow, legacy migration, and V2-specific notification engine are not part of this React patch. Legacy restore is disabled after V2 starts. No automatic deletion or backend metadata change is included. Data rebuilds and storage cleanup require separate approval after successful real-org testing.
