# MARK 07 · Daily scoring and history

29 December 2026 · Design draft 2 · Proposed calculation ID `daily-2026-12-r2`

**Scope.** Six independent forms share one daily record per profile and local date. React captures inputs and displays Apex results. Apex owns scoring, aggregation, XP, rewards, money allocation and history. Salesforce stores the results. The current six-form preview uses sample data in memory. This document specifies future behavior. It does not deploy or migrate anything.

**How to read this.** The field appendix matches the React preview. Direct user formulas are retained below. Rules labelled *Proposed* resolve missing or conflicting details for review. *Legacy* describes the inspected Apex source, which can be overridden by org configuration. Never infer a formula from the demo numbers. The existing engine already uses version 2, so the preview schema number alone cannot identify the scoring rules.

### What changed in draft 2

All 49 fields now have explicit destinations in the appendix. The eleven primary outputs are Life, Happiness, Work consistency, Self-control, Willpower practice, Comfort-zone activity, XP, Intellectual practice, Focus support, Recovery support and Work strain. The last two summarize existing reports. Work strain is the safer display name for the requested burnout trend. The app lacks measures of work-specific cynicism and professional efficacy.

**Evidence boundary.** All new weights, thresholds, time windows and interaction sizes below are proposed product settings. Research supports some directions of association, never this exact personal scoring scale. A score of 75 is neither a medical measurement nor a probability. Use the existing form choices. Do not infer an unrecorded habit, mood, workload or health condition. Section 11 lists evidence and limits by input family.

**Reading order.** Calculate raw features first, then section scores, then the eleven outputs and history windows, then XP and awards. Shared inputs can inform several views. Never sum those views again into Life or XP. For example meditation already enters activity and Health, so adding Willpower to Life would pay twice.

## 1. Shared rules

- Use the authenticated profile and its Salesforce-local calendar date. Store a date key and time zone. Keep local clock values as HH:mm. A date must survive a UTC conversion without shifting to yesterday.
- Use only applicable values. For ratings on a five-point scale, `R(values) = 100 × sum(values) / (5 × count(values))`. One 5 gives 100. Five 5s give 100. A recorded 1 counts as 20. A true string `"NA"` contributes neither points nor denominator. Never turn a missing value into a zero.
- Numeric labels remain numeric. MPDS 5 means no habit and earns 5. The preview's learning 1 says “Not applicable” but the supplied /35 formula counts it as 1. *Proposed* rename that choice “No practice” and keep the numeric 1. A separate true NA would reduce the denominator.
- *Proposed* allow drafts. Show a provisional average using answered values and report coverage separately. Require all applicable scoring inputs for final section credit. Hidden conditional fields are cleared. Empty multi-select [] means explicitly none, absent means unanswered. With no eligible values return null and display a gap.
- `W` is a weighted mean of available percentages, dividing by their included weight sum. `clip` limits a score to 0–100. Keep decimal precision through intermediate steps. Round displayed scores half up to two decimals. Never clamp raw money, ratings or event counts.
- All derived traits measure logged practice. They do not measure physiological capacity or diagnose a mental state. No extra trait inputs.

For the new cross-domain indices use `P(x) = 25 × (x − 1)` when 1 means none or lowest, 3 means moderate and 5 means highest. This gives 0, 50, 100 for action completion. Keep R for the original user-defined rating averages. A rating of 1 is still included in either scale. Use W only for eligible observations. Report coverage before redistributing missing weights. Do not treat absent data as evidence of success. An explicit NA removes an eligible slot except where a numeric label is explicitly part of a scale.

## 2. Health

### Sleep

The requested targets are 23:00, 07:00 and 8 hours. *Proposed* interpret the two timing deviations as an average absolute distance. This avoids rewarding an early bedtime twice or penalizing midnight as a 23-hour shift.

```text
distance(a,b) = min(abs(a-b), 24-abs(a-b))    in decimal clock hours
hours = (wakeTime - bedtime + 24) mod 24
timing = (distance(bedtime,23) + distance(wakeTime,7)) / 2
shortfall = max(0, 8-hours)
sleep = clip(10 × (sleepQuality + morningEnergy - timing - shortfall))
```

*Proposed* no sleep (quality 1) gives 0 without requiring times. Otherwise equal times need clarification. Missing required times or energy leave sleep unscored. Duration measures time in bed. Extra hours give no bonus.

### Personal care and food

- `hygiene = R(skin, hair, body, oral)` equals the full sum divided by 20 times 100.
- `nutrition = R(badFood, goodFood, water)` equals the full sum divided by 15 times 100. Foods to limit already run from 1 for a lot to 5 for none. Do not reverse twice.

### Activity and recovery

*Proposed interpretation of “or” and the /13 rule.* Average the applicable movement ratings for gym, cardio, yoga and Surya Namaskar into **one** five-point slot. One session is enough. Include all selected movement ratings, including explicit 1s. A planned rest can mark each inapplicable activity NA. Pranayama contributes to stamina and energy separately because the supplied /13 expression omits it.

```text
movement = mean(applicable gym, cardio, yoga, surya)   on 1–5
numerator = movement + meditation + outdoorPoints
maximum = 5 + 5 + 3
activity = 100 × numerator / maximum
health = W(activity 30, sleep 30, nutrition 30, hygiene 10)
```

Remove a missing or NA slot and its maximum together. Outdoor Yes earns 3/3. The current selector offers Yes and NA only. A future explicit No would earn 0/3. If every slot is excluded, activity is null. Keep gym intensity visible. For XP only, use the completion variant in section 7 so heavier training does not earn more points. The form has no separate planned-completion field.

## 3. Career and wellness

- `career = R(office, grind, sideHustle)`. Full denominator 15, office NA gives 10. Show topic only for grind 3 or 5. Office is experience, not experience points.
- `wellness = R(creative, learning, entertainment, spiritual, mpds, switching, timeManagement)`. Full denominator 35. Display only active skills when learning is 3 or 5. Save the skill ID and label for historical display. Spontaneous plans feed the comfort-zone indicator only.
- MPDS captures bad habits. Its direction differs from the legacy intensity field. Preserve old values under their original version until a mapping has been verified.

## 4. Emotional and mental

The first seven emotion options in the appendix are positive through Hope. Anxiety through Numbness are negative. Count each selection once.

```text
net = 5 × (positiveCount - negativeCount)
emotion = 5 if net > 0, 3 if net = 0, 0 if net < 0
thoughts = 3 × distinct pattern count
negative = 3 × distinct behaviour count
```

*Proposed* use the explicit negative mapping of 0 over the conflicting 1/3/5 shorthand. Preserve raw weights, including 12 for four selections. Normalize penalties at three selections so the graph still shows the full count. Intensity amplifies direction. A strong positive feeling must not become a penalty.

```text
emotionalBalance = 50 + 10 × sign(net) × emotionIntensity
thoughtEase = 100 × (1 - min(thoughts/9, 1) × thoughtIntensity/5)
behaviourControl = 100 × (1 - min(negative/9, 1))
happiness = 100 × goodFeeling / (goodFeeling + badFeeling)
mental = W(emotionalBalance 35, thoughtEase 25, behaviourControl 15, happiness 25)
```

These composite formulas are *proposed*. The happiness formula converts the good/bad ratio into a bounded share. Equal ratings give 50, a ratio above one gives over 50. Record both feelings even when they coexist. Require both for happiness. An explicit empty pattern list gives 100 for thoughtEase without intensity. A tie gives 50 for emotionalBalance. Missing lists give null. Never score free text.

## 5. Financial management

Keep actual transactions separate from the smoothed chart. A saved amount is an incremental INR entry for that date. Editing replaces that entry. Opening balance can be negative. The goal measures new savings.

- `actualBalance(d) = openingBalance + sum(saved through d)`. A missing deposit leaves the balance unchanged.
- `goalProgress = 100 × totalSavedInGoalPeriod / savingsGoal`. A missing or nonpositive goal gives null. *Proposed* show uncapped progress and use `economic = clip(goalProgress)` for scoring.
- *Proposed* smooth over elapsed calendar days of the current month, starting at tracking start if later. Freeze past months at month end unless edited. For day i of n, `allocated(i) = round(monthTotal × i / n, 2)` and `balance(i) = monthOpening + allocated(i)`. Daily allocation equals the difference between successive cumulative values. Recompute on day rollover even without new deposits. Never sum the cumulative column or count interpolation as a check-in.
- In the money table show date, actual entry, actual balance, cumulative allocation, smoothed balance and edit action. Store goal period, currency, opening balance, applicable goal and allocation window. A correction rebuilds that window and carries corrected balances forward.

| Day | Entry | Actual balance | Allocated to date | Smoothed balance |
|---|---:|---:|---:|---:|
| 1 | ₹30,000 | −₹1,70,000 | ₹10,000 | −₹1,90,000 |
| 2 | — | −₹1,70,000 | ₹20,000 | −₹1,80,000 |
| 3 | — | −₹1,70,000 | ₹30,000 | −₹1,70,000 |

The example starts at −₹2,00,000. With a ₹3,00,000 goal, progress is 10%. On day 1 the chart shows ₹30,000 allocated, on day 2 it redraws as ₹15,000 and ₹30,000. The table shows the day 3 view.

## 6. Reflection, life and derived traits

Keep day mode, one to three friction/booster tags, both journal answers and the separate mental description independently readable. *Proposed* keep outcome visible alongside effort. Missing a result outside the user's control should not erase effort.

| Proposed output | Apex formula or rule |
|---|---|
| control | 70% effort + 30% R(reaction). Outcome is a separate graph. |
| selfControl | R(mpds, 6 − impulse). Reverse impulse only when answered. With one answer show provisional. Do not count the impulsive spending tag again here. |
| strength | P(gym) as training exposure, separate from verified strength gains |
| endurance | mean of applicable P(gym), P(cardio) |
| stamina | mean of applicable P(pranayama), P(cardio). Breathing practice is a personal goal proxy only. |
| mobility and flexibility | P(yoga) for both. Show one combined trend until there are distinct measures. |
| energy | P(morningEnergy). Show pranayama alongside it for comparison. |
| intelligence | W(P(grind) 40, P(learning) 35, P(creative) 25). Display “Intellectual practice”. Research and hands-on practice are different levels. Topic and skill identify the work without extra points. |
| focus | W(P(switching) 30, P(timeManagement) 25, sleepBase 20, thoughtEase 15, P(meditation) 10). Require switching and timeManagement. This measures support for focus. Frequent switching earns nothing extra. |
| willpower | P(meditation) as a practice indicator. No inference about character. |
| comfortZone | 100 if spontaneous Yes or outdoor Yes. 0 when spontaneous No and outdoor NA (no recorded exposure). Null if neither Yes and a field is missing. A rest day can skip this indicator. |
| execution | mean of P(grind) and P(sideHustle). Reported office conditions stay out of execution. |
| discipline | mean of P(timeManagement), P(switching), P(mpds) |
| coverage | 100 × answered applicable scoring fields / applicable scoring fields. Exclude true NA, inactive children and optional text. |
| life | W(health 30, career 20, wellness 15, mental 20, control 10, economic 5). Use finalized components and show coverage. |
| average life | Mean of non-null life scores across distinct dates in the selected window |
| work consistency | 100 × qualifying workdays / eligible workdays in trailing 30 local dates. Proposed qualifying day has grind 3 or 5, side hustle 5 or office attendance recorded as any numeric office answer. |
| check-in consistency | 100 × distinct recorded days / eligible calendar days, a separate metric. Two of 30 gives 6.67%. |

*Proposed* begin the window at the later of tracking start and today minus 29 days. For work, use Monday–Friday by default, exclude explicit recovery, holiday and emergency dates and include weekends with recorded work. Travel and Custom follow the weekday schedule. An unlogged scheduled workday stays in the denominator. Return null with zero eligible days. A recorded day requires at least one finalized form. Calculate check-in streaks from consecutive recorded calendar dates. A new phase leaves lifetime XP intact.

### Recovery support (higher means more support)

Use the previous night ending on date d, morning energy on d, and the rest of the inputs on d. This is an evening summary. The next morning’s energy remains a separate observation. The sleep component below deliberately excludes morning energy so the same rating enters only once.

```text
durationSupport = clip(100 × hours / 8)
sleepBase = 0.60 × durationSupport + 0.40 × P(sleepQuality)
foodSupport = 0.80 × P(goodFood) + 0.20 × P(badFood)
calming = mean of applicable P(meditation), P(pranayama), P(yoga)
base = W(sleepBase 50, P(morningEnergy) 20, foodSupport 15,
         P(water) 5, calming 10)
heavy = 0 for gym 1–3 or NA, 0.5 for 4, 1 for 5
loadAdjustment = 10 × heavy × (1 − sleepBase / 100)
recovery = clip(base − loadAdjustment)
```

No sleep means sleepBase 0. Otherwise require clock times and quality. Require sleepBase and morning energy to show any estimate. Missing gym leaves the load adjustment unknown, so display the base as provisional. Require the full eligible inputs for a final value. If all calming practices are inapplicable remove that group. Retain an explicit zero if an applicable practice was skipped.

The adjustment is an illustrative interaction between high effort and limited sleep support. Gym 5 after sleepBase 100 subtracts zero. With sleepBase 40 it subtracts 6. It never changes Work strain. A logged yoga session can improve the routine component without claiming faster tissue repair. Keep Surya and cardio in activity and exposure graphs because “dedicated” does not describe intensity. Water is a low-resolution self-rating. A five-point cap reflects low measurement confidence, not a claim that dehydration is unimportant. Entertainment enjoyment does not establish relaxation. Do not treat a recovery-day label as proof of recovery.

### Work strain (higher means more reported strain)

Use a trailing 14-calendar-day view for the requested burnout indicator. A single hard day can appear in the timeline but cannot label the person burned out. Only numeric office days qualify. Do not estimate job strain from workouts, leisure, personal learning, financial loss or journal text.

```text
pressure = 100 for office 1 or 2, 0 for 3, 4 or 5
overload = 100 if friction includes Overcommitted, otherwise 0 when answered
drain = 100 if friction includes Physically drained or dayMode is
        Drained and pushing or Grind and Burnout, otherwise 0 when answered
dailyStrain = 0.70 × pressure + 0.15 × overload + 0.15 × drain
workStrain = mean(dailyStrain for complete office days within 14 dates)
```

Require office, friction and dayMode for a complete day. Show insufficient data below five complete office days. Show the number of observed and missing office days. Print “work strain” and the 14-day window, with lower values favorable. Display a reported abusive environment separately even if the mean is low. The two reflection signals can arise outside work, so show them as context and never infer cause. Never convert a missing workday to low strain. On a non-office day preserve the rolling trend without inserting a zero. Do not issue a badge, diagnosis, warning of imminent illness or XP penalty based on this index.

### Avoid circular scoring

- Life uses only the six weighted components in its row. Show it as partial until all eligible components are present. Carry forward a known financial goal state, never a fabricated zero. Do not carry forward today's mood, sleep or work ratings.
- Hunger, heavy training, mood, pressure or low savings may coincide. No blanket multiplication across domains. Show relevant companion series beside each other. Compare prior-night sleep with today's focus, work pressure with rumination, and training days with next-morning energy. A comparison does not establish a cause.
- For each output store value, unit, direction, status, original and effective weights, source dates, actual contributions, exclusions and adjustments. Break out the largest two changes from the previous comparable record. Flag coverage changes before explaining differences.
- A historical edit refreshes the edited date, any later 14-day work windows and 30-day activity windows that include it, plus all affected financial, streak, XP and reward calculations. Version the mapping. No mixing old and new formulas without a visible break.

## 7. XP and rewards

**Legacy defaults** from M07Engine, M07Xp, M07Rank, M07Mastery and M07Achievements. Configured overrides take precedence. Daily cap 100. Existing caps are health 20, career 25, creativity 10, personality 10, spirituality 10, tasks 15 and reflection 10. The old skill model awards 5 per 15 practice minutes up to 20. The new form collects no minutes. Never manufacture minutes.

**Proposed replacement** keeps the 100-point ceiling and avoids paying for mood, debt or job conditions. Finalized sections earn credit once per date. Apply floor to each category. Missing sections earn zero XP. A valid rest day can earn activity credit through applicable activities.

| Category | Daily maximum | Points |
|---|---:|---|
| Health | 25 | floor(25 × healthActions / 100) |
| Career | 20 | floor(20 × execution / 100) |
| Wellness | 20 | floor(20 × wellnessActions / 100) |
| Mental | 10 | 10 for completing the check-in regardless of feeling |
| Reflection | 10 | 10 for completing the reflection regardless of outcome |
| Tasks | 15 | min(15, 5 × unique completed tasks) |

**Action variants for XP only.** These keep the 100 XP cap and separate logging from circumstances. Finalization requires the applicable inputs, including explicit NA or None where supported. Do not give completion points for opening the form.

- healthActions = W(sleep log 30, nutrition 30, movement routine 30, hygiene 10). A complete sleep log earns 100 for that slot regardless of how well the user slept. Movement routine is 100 for any gym, cardio, yoga, Surya, breathing or meditation rating above 1, outdoor Yes or a declared Recovery day. Otherwise 0. One activity is sufficient. A second workout earns no bonus.
- wellnessActions = mean of P(creative), P(learning), P(spiritual), P(mpds), P(switching) and P(timeManagement). No XP for enjoying entertainment more. Career XP uses execution, with no office-pressure penalty.
- Do not award points for higher reported happiness, less honest symptom reporting, greater strain, lower debt or a higher outcome. An explicitly empty journal is permitted if the structured reflection is complete. Do not score words.

Finance is optional and earns no deposit bonus. Proposed skill XP for the selected active skill is 0, 3 or 5 for learning 1, 3 or 5, capped at earned wellness XP. It is tracked separately and never added again to lifetime XP. Reassigning a skill reverses its old contribution. Keep historical mastery and evidence.

- `newTotal = oldTotal − oldDateContribution + replacementContribution` for lifetime, category and skill XP. Repeated saves must be idempotent. Deleting an archived working row changes no totals.
- Legacy level is `1 + floor(totalXP / 250)`. Rank is the highest eligible threshold. Remaining XP is the next threshold minus total, or zero at the top. No automatic season resets.
- Mastery thresholds are Beginner 0, Intermediate 500, Advanced 1,500 and Mastered 3,000. All above Beginner require matching evidence in the legacy rules.
- Legacy lifetime unlocks include FIRST_CHECKIN, STREAK_7, RETURN after a date gap over two days, SELF_DISCIPLINE for improved MPDS control, BALANCED_LIFE for stable balance, ACCEPTANCE for improved control and MASTERED-{skillKey}. Deduplicate by profile and award key. No bonus XP. Preserve original event dates. New trend triggers require verified polarity and mapping first.

| Lifetime rank | Minimum XP | Separate rolling badge | Minimum 30-day mean |
|---|---:|---|---:|
| Bronze I | 0 | Bronze | 0% |
| Silver | 500 | Silver | 40% |
| Gold | 1,500 | Gold | 60% |
| Platinum | 3,000 | Platinum | 75% |
| Diamond | 6,000 | Diamond | 90% |
| Master | 10,000 | Master | 95% |
| Eclipse | 16,000 | Eclipse | 98% |

Use rolling badges only for higher-is-better practice measures. Exclude emotional states, work strain, recovery, balance, tracking coverage and all missing scores. For each badge average valid daily values over the last 30 dates. Use the highest matching threshold on the unrounded mean. No observations means no badge. Show sample size. Rolling trophies can change independently of lifetime achievements.

## 8. History, backup and API design

**Target design only.** Keep one working Mark07_Daily__c per profile and date, shared by all six forms. Use a separate Mark07_History__c per profile and date. This follows the preview's per-date model. Reusing a single working row across all dates remains an alternative requiring a migration decision.

| History field group (proposed) | Content needed after daily deletion |
|---|---|
| External_Key__c, Record_Date__c, Profile__c | Unique stable profile key plus ISO date, date and access scope. Keep the portable key in the export. |
| Inputs_JSON__c | All six sections including both journal texts, emotion notes, tags, labels, skill IDs, time zone, completion flags and explicit NA |
| Scores_JSON__c | All scores, raw graph series, denominators, coverage and missing states |
| XP_JSON__c | Daily XP, category and skill contributions, streaks and rank snapshot |
| Tasks_JSON__c | Stable ID, title, priority, completion time, status and any blocker text |
| Achievements_JSON__c | Stable award keys, labels, earned dates and rolling badges as of that day |
| Financial_JSON__c | Actual entries, goal context, balances and allocation inputs and results |
| Calculation_Version__c, Revision__c | Rule ID, schema version in payload, revision and source |

No cascade from Daily to History. Maintain one latest corrected snapshot per date. This preserves day-wise history, not every prior edit. Keep versioned rule definitions available for replay. Check serialized size before writes, including long journals and task lists. Never silently truncate. If one row cannot fit, design overflow storage and include it in the same backup before enabling archival.

1. Authenticate and derive the profile server-side. Enforce sharing, CRUD and field permissions. Reject client scores, XP and foreign profile keys. Avoid logging journal text.
2. Lock by profile and date, check revision and deduplicate requests. If Daily was archived, hydrate from History before applying a section edit. Merge only that section. Preserve other sections and events.
3. Recalculate the date in Apex, reconcile contributions and upsert the complete history snapshot atomically. Capture task details before deleting an active task. A task or achievement event must update history even without a form save.
4. Recalculate dependent finance windows, later balances, streaks, badges and aggregates. For large backfills expose a pending state until consistent. Do not replay lifetime unlocks or notifications on retries.
5. Backfill and verify existing dates before any purge. Reconcile date counts, journal text, event IDs, XP totals and money. Test restoration in an isolated environment. Missing historical fields remain unknown. No deletion is authorized by this design.

**Proposed REST contract** under `/services/apexrest/mark07/v2`. Leave v1 clients operational. A PUT replaces the named section with its full field set. Omitted sections remain intact. Reject unknown keys and invalid choices. Return 409 for stale revision and 400 for invalid fields.

```json
{
  "date": "2026-12-29",
  "section": "career",
  "values": {"office":"NA","grind":5,"topic":"DSA","sideHustle":3},
  "expectedRevision": 2,
  "requestId": "example-unique-save-001"
}
```

| Proposed operation | Result |
|---|---|
| PUT /daily | Updated snapshot and revision, affected date range and recalculation status |
| GET /history?date=YYYY-MM-DD | One snapshot including inputs, scores, series, XP, tasks, achievements and financial context |
| GET /history?from=…&to=…&cursor=… | Ordered, paginated snapshots for Calendar and export |
| GET /progress?from=…&to=…&metric=… | Dated series, units, sample counts and server aggregates |
| GET /dashboard and GET /rewards | Current rank, badges, achievements, averages and mastery from Apex |
| GET /backup/history | Versioned paginated JSON with portable profile context, rule definitions and history |

Export must restore the calendar, all six inputs, graphs, journal, financial table, earned events and completed tasks without Daily. Open tasks, unrelated library data, credentials and full live configuration are outside this history-only backup. Keep exports private.

## 9. Graph and calendar requirements

Replace the old progress graphs when integrated. Plot one local date per point, with gaps for missing values. Preserve actual units using separate axes or panels. Apex returns plot-ready values. React handles labels, color, tooltips and accessible text only.

| Panel | Series |
|---|---|
| Sleep | Quality purple, wake yellow, bedtime blue, energy red, sleep score black. Label overnight times as clocks. |
| Hygiene | Hygiene score alone in blue |
| Nutrition | Foods limited red, meal quality green, water blue, nutrition violet |
| Activity | Gym black, pranayama green, yoga purple, Surya yellow, cardio red, meditation blue with white outline, activity total |
| Physical health | Weighted total and four components |
| Career | Office experience, personal grind, side hustle, career |
| Wellness | Seven scored ratings and wellness. Exclude spontaneous plan. |
| Mental | Emotion, emotion intensity, thought weight, thought intensity, behaviour weight, good feeling and bad feeling |
| Finance | Actual savings, smoothed balance, goal progress, editable money table |
| Reflection | Effort, outcome, reaction and control |
| Derived | Each trait from section 6, daily XP and rolling consistency |

The calendar opens the selected day in place of the grid. Show journal and reflection first, then other inputs, scores, XP, tasks and achievements. Provide a return to the same month. Render historic labels even when skills are now inactive.

Graph every primary metric with its own unit and window. Show 14-day Work strain as a rolling series, 30-day work consistency as a ratio with numerator and denominator, and daily XP as points. Label all proxies plainly. Keep the raw observations accessible beside the trends.

## 10. Acceptance examples and decisions

| Test | Expected result |
|---|---|
| Sleep 23:00–07:00, both ratings 5 | 100 |
| Sleep 00:00–07:00, both ratings 5 | 85 under proposed timing |
| Gym 5, cardio 3, yoga and Surya NA, meditation 5, outdoor Yes | Movement 4, activity 12/13 = 92.31% |
| Activity 80, sleep 90, nutrition 70, hygiene 100 | Health 82% |
| Office NA, grind 5, side hustle 3 | Career 80% |
| All seven wellness inputs 5 | 100%, including numeric MPDS 5 |
| Peace and anxiety, three thought patterns, no behaviours | Emotion 3, thoughts 9, negative 0 |
| Good feeling 5 and bad feeling 1 | Happiness 83.33% |
| Replace ₹30,000 with ₹24,000 in the three-day example | Smoothed balances −₹1,92,000, −₹1,84,000, −₹1,76,000. Goal 8%. |
| Lifetime 490, old day 30, replacement 50, retry same save | 510 XP, Silver, level 3. Retry keeps 510. |
| Save all six forms and complete a task, archive 30 Daily rows in test | All 30 snapshots still readable with journal, scores, task and achievement details. Editing one archived section preserves the rest. |

### Additional regression fixtures for draft 2

| Change holding other inputs constant | Expected behavior |
|---|---|
| All recovery inputs at maximum, eight hours, gym 5 | Recovery 100. No work strain contribution. |
| Change only water 5 to 1 in that example | Recovery 95. Nutrition also drops from 100 to 73.33 and Health drops 8 points. |
| Instead change only duration from eight to four hours | sleepBase 70, base 85, hard-session adjustment 3, Recovery 82. Light gym gives 85. |
| Change yoga 1 to 5 with all three calming inputs answered | Recovery increases by 3.33 before clipping. No added workout XP if routine already met. |
| Change office 3 to 2, with other inputs equal | Daily strain increases 70, career decreases, execution and gym scores unchanged. |
| Four complete office days then a fifth, pressures 0,0,100,100,100 and no other strain flags | Insufficient data becomes 42. A weekend adds no zero. |
| Grind 5, learning 3, creative 1 | Intellectual practice 57.5. Switching topic labels does not change this. |
| Switching 5, time management 3, sleepBase 80, thoughtEase 100, meditation 1 | Focus 73.5. Willpower practice 0. |
| MPDS 5, impulse 5 | Self-control 60 under original R scaling. |
| 8 of 10 eligible days worked | Work consistency 80%. Journal-only days can still count for check-ins. |
| All Life inputs 80, then Health falls to 70 | Life moves from 80 to 77. No second drop from Recovery. |
| Edit free text, change an inactive skill label, or repeat a save | No score delta. Preserve original skill label and all events. |

Before implementation confirm all draft 2 weights, the provisional status rules, the intensity interaction and the work strain window. Also confirm the proposed timing and outdoor rules, learning 1 label, negative emotion 0 versus 1, work schedule, savings period, XP caps and skill evidence. Decide whether to keep a single reusable Daily row or the per-date model before migration. Until confirmed, do not overwrite existing production rules.

**Maintenance.** Update this file, Apex fixtures and API examples together for every rule change. Assign a new calculation ID, document the effective date and specify whether old dates are frozen or explicitly recalculated. Keep the version used for each historical day.

## 11. Evidence and limits

The sources cover the underlying topics. They do not validate MARK 07, its XP system or any particular numeric weight. References in the appendix identify the rationale for including a field or limiting its use. **Rule** denotes a personal preference, arithmetic definition or application behavior with no claim of a health effect.

| ID | Evidence consulted | Design implication |
|---|---|---|
| S | [CDC sleep overview](https://www.cdc.gov/sleep/about/index.html), [sleep and inhibitory control review](https://pubmed.ncbi.nlm.nih.gov/39700763/) | Consider duration and quality in recovery and attention. 23:00, 07:00 and eight hours are user targets. Time in bed is an estimate. |
| H | [AAD skin care](https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101), [AAD hair care](https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips), [CDC handwashing](https://www.cdc.gov/clean-hands/about/index.html), [CDC oral health](https://www.cdc.gov/oral-health/prevention/oral-health-tips-for-adults.html) | Track adherence. More washing or product use does not establish better recovery. |
| N | [Sports nutrition position paper](https://pubmed.ncbi.nlm.nih.gov/26917108/), [fluid replacement statement](https://pmc.ncbi.nlm.nih.gov/articles/PMC5634236/) | Food and fluid support exercise recovery. Meal labels cannot establish nutrient adequacy. Sweat losses vary. |
| A | [WHO physical activity](https://www.who.int/news-room/fact-sheets/detail/physical-activity), [resistance training overview](https://pubmed.ncbi.nlm.nih.gov/41843416/), [training and recovery consensus](https://pubmed.ncbi.nlm.nih.gov/23247672/), [outdoor environments review](https://pubmed.ncbi.nlm.nih.gov/29604546/) | Separate training exposure, immediate load and longer-term adaptation. Outdoor activity is only a proxy for trying something different. |
| Y | [NCCIH yoga](https://www.nccih.nih.gov/health/yoga-effectiveness-and-safety/), [breathwork meta-analysis](https://www.nature.com/articles/s41598-022-27247-y), [NCCIH mindfulness](https://www.nccih.nih.gov/health/tips/8-things-to-know-about-meditation-and-mindfulness) | Practices may support stress management. Yoga varies in intensity. Neither muscle repair speed nor willpower is measured here. |
| W | [WHO workplace risks](https://www.who.int/news-room/fact-sheets/detail/mental-health-at-work), [WHO burnout definition](https://www.who.int/standards/classifications/frequently-asked-questions/burn-out-an-occupational-phenomenon), [detachment review](https://pubmed.ncbi.nlm.nih.gov/37141024/) | Use repeated work reports. A hard workout or enjoyable evening alone says little about occupational burnout. |
| C | [Task switching review](https://pubmed.ncbi.nlm.nih.gov/20565170/), [time management meta-analysis](https://pubmed.ncbi.nlm.nih.gov/36579835/), [limits of cognitive transfer](https://pubmed.ncbi.nlm.nih.gov/30471868/) | Track practice and perceived switching ability. Avoid inferring IQ or objective attention from these inputs. |
| M | [Procrastination review](https://pubmed.ncbi.nlm.nih.gov/17201571/), [comparison and envy review](https://pubmed.ncbi.nlm.nih.gov/35184028/), [spirituality review](https://pubmed.ncbi.nlm.nih.gov/25046080/), [journaling review](https://pmc.ncbi.nlm.nih.gov/articles/PMC8935176/) | Preserve labels, intensity and narrative. Counts depend on disclosure. Emotional polarity and the three-selection cap are user conventions. |
| F | [Financial stress review](https://pubmed.ncbi.nlm.nih.gov/35192652/), [distress and impulse control](https://pubmed.ncbi.nlm.nih.gov/11195891/) | Separate savings, reported impulse purchases and emotions. A balance alone cannot establish distress or self-control. |
| G | [Goal monitoring meta-analysis](https://pubmed.ncbi.nlm.nih.gov/26479070/), [goal pursuit and well-being](https://pubmed.ncbi.nlm.nih.gov/18089903/) | Record action, outcome and reflection separately. Streaks and ranks are game rules. |

### Calibration before treating changes as meaningful

Use these settings as a fixed baseline. After enough repeated observations, compare next-morning energy on similar days with different prior-day training, food and sleep. Show paired observation counts and missingness. Exclude the target energy rating from any predictor being tested. Never validate a score against its own ingredients. Review results by day type and avoid changing weights automatically. With sparse observations display “insufficient data”. Any approved revision gets a new rule ID and reproducible fixtures.

## Appendix · React field dictionary

Snapshot of `src/components/day/fields.js` and the imported day modes and friction options. Rating codes are numbers. NA is a literal string. Text fields are free text. The demo uses skill labels. Production should retain stable IDs alongside labels.

### Health (health)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `dayType` | Day type / recovery | Normal, Weekend, Holiday, Recovery, Travel, Emergency, Custom | Work eligibility, rest credit and comparison groups. No automatic recovery gain. G |
| `sleepQuality` | Sleep quality | 1 = No sleep · 2 = Very disturbed sleep · 3 = Too little sleep · 4 = Good sleep · 5 = Deep, restful sleep | Sleep, sleepBase → Focus and Recovery. S |
| `bedtime` | Bedtime | HH:mm | Sleep duration and timing, sleepBase via duration. S |
| `wakeTime` | Wake-up time | HH:mm | Sleep duration and timing, sleepBase via duration. S |
| `morningEnergy` | Morning energy | 1 = Very tired · 2 = Very sleepy · 3 = Good · 4 = Fresh · 5 = Very fresh and energetic | Sleep, Energy and Recovery directly. Excluded from sleepBase. S |
| `skin` | Skincare | 1 = None · 3 = Average · 5 = More | Hygiene routine only. H |
| `hair` | Haircare | 1 = None · 3 = Average · 5 = More | Hygiene routine only. H |
| `body` | Body care | 1 = None · 3 = Morning routine on time · 5 = Morning and 5 pm routine with frequent handwashing | Hygiene routine only. H |
| `oral` | Oral care | 1 = None · 3 = Once · 5 = Twice | Hygiene routine only. H |
| `badFood` | Foods I wanted to limit | 1 = A lot · 3 = Moderate portion · 5 = None | Nutrition and 20% of foodSupport. Already reversed. N |
| `goodFood` | Meal quality | 1 = No meals · 2 = Oily or outside food · 3 = Usual meals · 4 = Usual meals with fruit · 5 = Best for my routine | Nutrition and 80% of foodSupport. N |
| `water` | Water intake | 1 = Low · 3 = Moderate · 5 = Good | Nutrition and 5% of recovery base. N |
| `gym` | Gym | 1 = None · 2 = Light · 3 = Average · 4 = Heavy · 5 = Pushed hard · NA = Not applicable | Activity, strength exposure, endurance and conditional load adjustment. A |
| `pranayama` | Pranayama | 1 = Not done · 3 = A little · 5 = Dedicated practice | Stamina practice, calming and routine XP. Y |
| `yoga` | Yogasana | 1 = Not done · 3 = A little · 5 = Dedicated practice · NA = Not applicable | Activity, mobility/flexibility practice and calming. Y |
| `surya` | Surya Namaskar | 1 = Not done · 3 = A little · 5 = Dedicated practice · NA = Not applicable | Activity and routine XP. No intensity inference. A, Y |
| `cardio` | Cardio | 1 = Not done · 3 = A little · 5 = Dedicated practice · NA = Not applicable | Activity, stamina, endurance and routine XP. A |
| `meditation` | Meditation | 1 = None · 3 = A little · 5 = Deep | Activity, Willpower practice, Focus and calming. Y |
| `outdoor` | Outdoor activity | Yes, NA | Activity, Comfort-zone activity and routine XP. A, Rule |

### Career & work (career)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `office` | Office experience | 1 = Abusive environment · 2 = Overloaded or stressed · 3 = Work-life balance · 4 = Lighter work, more learning · 5 = Challenging and educational · NA = Not applicable | Career, work consistency and pressure. No reward for tolerating stress. W |
| `grind` | Personal grind | 1 = None · 3 = Research only · 5 = Hands-on work | Career, execution, consistency and Intellectual practice. C, G |
| `topic` | Focus area | DSA, System design, Technical learning, AI when grind is 3 or 5 | Group learning history. No multiplier by topic. Rule |
| `sideHustle` | Side hustle | 1 = None · 3 = Planning · 5 = Active work | Career, execution and consistency. No inferred overtime. G |

### Wellness (wellness)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `creative` | Creative learning | 1 = None · 3 = Tried something · 5 = Focused practice | Wellness and Intellectual practice. C |
| `learning` | Skill learning | 1 = Not applicable · 3 = Tried something · 5 = Focused practice | Wellness, Intellectual practice and selected skill XP. C |
| `skill` | Active skill | Active skill when learning is 3 or 5 | Route mastery credit to selected skill. No extra score. Rule |
| `entertainment` | Entertainment | 1 = None · 2 = A little · 3 = Moderate · 4 = Enjoyable · 5 = Very enjoyable | Wellness enjoyment. No inferred relaxation. W |
| `spiritual` | Spiritual practice | 1 = None · 2 = A little · 3 = Moderate · 4 = Good · 5 = Deep | Wellness practice. No automatic mood change. M |
| `mpds` | MPDS | 1 = MPDS · 2 = MPD · 3 = MP · 4 = M · 5 = N/A | Wellness, Self-control and discipline. Personal coded scale. Rule |
| `switching` | Context switching | 1 = Difficult · 3 = Average · 5 = Seamless | Wellness, Focus and discipline. C |
| `timeManagement` | Time management | 1 = Poor · 3 = Good · 5 = Best | Wellness, Focus and discipline. C |
| `spontaneous` | Spontaneous plan done | Yes, No | Comfort-zone activity only. Rule |

### Emotional & mental (mental)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `emotions` | Emotions | Multi-select. Happiness, Excitement, Peace, Satisfaction, Gratitude, Confidence, Hope, Anxiety, Fear, Sadness, Anger, Envy, Jealousy, Frustration, Guilt, Shame, Loneliness, Boredom, Numbness | Signed balance and emotion graph. M, Rule |
| `emotionIntensity` | Emotional intensity | 1 = Very low · 2 = Low · 3 = Moderate · 4 = High · 5 = Very high | Scale the signed balance for Mental. M, Rule |
| `patterns` | Thought patterns | Multi-select. Past rumination, Future worry, Result attachment, Social comparison, Overthinking, Catastrophizing, Self-criticism, Mind-wandering | Thought weight and thoughtEase → Mental and Focus. M, Rule |
| `thoughtIntensity` | Thought intensity | 1 = Very low · 2 = Low · 3 = Moderate · 4 = High · 5 = Very high | Scale thought penalty. M, Rule |
| `behaviours` | Negative behaviours | Multi-select. Excessive scrolling, Procrastination, Impulsive spending, Unwanted habits, Avoidance | Behaviour weight and behaviourControl → Mental. M, Rule |
| `description` | Describe what I feel | Free text | Journal context only. M |
| `goodFeeling` | Good feelings | 1 = None · 3 = A little · 5 = A lot | Happiness → Mental. Rule |
| `badFeeling` | Bad feelings | 1 = None · 3 = A little · 5 = A lot | Happiness → Mental. Rule |

### Financial management (finance)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `saved` | Amount saved today (₹) | INR | Ledger, allocation, balance and Economic. F, Rule |
| `impulse` | Impulsive spending | 1 = None · 3 = Needed, but could wait · 5 = Emotional or unnecessary purchase | Reversed input to Self-control. F, Rule |

### Daily reflection (reflection)

| Field | Label | Allowed values | Direct use and evidence ID |
|---|---|---|---|
| `dayMode` | How was your day? | Flow and Peak, Grind and Burnout, Restless and Untapped, Drained and pushing, Stuck and Guilty, Recharge and Enjoy, Recovery and Low | Reflection, work-day drain flag. W, Rule |
| `friction` | Friction and boosters | Multi-select. Dopamine trap, Comparison spiral, Procrastination, Overcommitted, Deep Focus, Social fun, Physically drained | Reflection, overload and drain flags. Other tags filter history. W, M |
| `thoughts` | How was the day? What were you thinking? | Free text | Journal narrative only. M |
| `next` | What’s next? | Free text | Next steps only. G |
| `effort` | I did my best | 20 = 20% · 40 = 40% · 60 = 60% · 80 = 80% · 100 = 100% | 70% of control. G, Rule |
| `outcome` | I got the expected result | 20 = 20% · 40 = 40% · 60 = 60% · 80 = 80% · 100 = 100% | Outcome trend beside effort. No XP penalty. G |
| `reaction` | How did you react? | 1 = Panic · 3 = Normal · 5 = Happy | 30% of control. Rule |
