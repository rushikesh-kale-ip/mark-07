# MARK 07 daily preview

Apply to the Chroma baseline. No new dependencies, Salesforce writes, authentication changes or Apex metadata. The preview uses an in-memory store under the authenticated React shell. A refresh clears draft and saved preview entries. Use sample data only. The standalone demo has no live links or sign-in.

## Routes

- /today and /journal open Health and Daily reflection respectively. Both support ?section=career&date=YYYY-MM-DD. Use ?live=1 to open the existing Salesforce form.
- /calendar?preview=1 and /progress?preview=1 use preview snapshots. The ordinary calendar and progress routes keep their live behavior.
- Preview history export includes the sample dates and saved edits. This file is separate from the existing Salesforce backup and restore format.

## Proposed server contract for review

One Mark07_Daily__c per authenticated profile and Salesforce-local date. Accept a partial section save with date, section, values and expected revision. Derive the owner from the authenticated session. Lock the daily record, check the revision and merge that section only. Use a unique profile/date key. Retain the other five sections, task snapshots and earned events. Never accept client-generated scores.

One separate Mark07_History__c snapshot per profile and date, upserted in the same transaction. Store the complete inputs, score and graph values, daily XP, rule version, permanent event identifiers and labels, task completion details, profile key, local date and finance context. A task completion or award must refresh the snapshot even if no form is saved. Capture the task before deletion. Preserve event dates when older entries are edited. Rebuild affected dates for savings allocations, streaks and rolling metrics. Paginate history reads. A history-only export must include profile context and labels required for replay. Backfill existing daily records before relying on history. History-only exports do not restore live configuration, open tasks or all profile settings.

The preview shape is {version:2, preview:true, profile:{openingBalance,savingsGoal}, history:[{date,version,source,inputs,scores,series,achievements,completedTasks}]}. Event arrays currently contain sample display strings. Use stable IDs and labels for production, and stable skill IDs plus display labels. The demo edits invalidate derived values pending an authoritative response. No calculations or backfills are performed by the preview.

## Section keys

- health — dayType, sleepQuality, bedtime, wakeTime, morningEnergy, skin, hair, body, oral, badFood, goodFood, water, gym, pranayama, yoga, surya, cardio, meditation, outdoor
- career — office, grind, topic, sideHustle
- wellness — creative, learning, skill, entertainment, spiritual, mpds, switching, timeManagement, spontaneous
- mental — emotions[], emotionIntensity, patterns[], thoughtIntensity, behaviours[], description, goodFeeling, badFeeling
- finance — saved (INR), impulse
- reflection — dayMode, friction[], thoughts, next, effort, outcome, reaction

See src/components/day/fields.js for permitted options. Missing/null means unanswered. Explicit NA means excluded. Numeric MPDS 5 is a specific labelled choice. Empty multi-select arrays indicate an explicit None. Times use local HH:mm. Keep the choice labels with the snapshot for historical display.

## Output keys

scores includes sleep, hygiene, nutrition, activity, health, career, wellness, mental, economic, control, life, happiness, consistency, selfControl, discipline, execution, comfortZone, strength, endurance, stamina, flexibility, mobility, focus, energy, willpower and xp. series includes bedtime and wakeTime as plot-ready hour numbers, emotion, thoughts, negative, balance and allocated. All sample outputs are illustrative. Confirm the outdoor rule, rating normalization, emotional weighting, financial allocation period and XP rules before implementing Apex. Existing live dashboard calculations remain unchanged.
