BLOCKED: user's quick recheck of the review fixes in Expo Go and screenshot approval pending.

# Phase 0 — Log in and fill a Checklist: test results

Date: 2026-12-07
Automated: Jest (jest-expo, RNTL, node:sqlite). `npm test` → 74/74 pass after the review fixes. Typecheck clean. expo-doctor 17/17. Android bundle exports.
E2E driver: semi-manual, Expo Go on the user's phone. Scripts in `tests/e2e/`.

## E2E results (user's report, 2026-12-07)

| Script | Result |
|---|---|
| tracer | pass |
| US-1 | pass |
| US-2 | pass |
| US-9 | pass |
| US-10 | pass |

Test scope: as planned, except E2E is semi-manual (Expo Go only, no emulator).

## Step 10 review

- `/ponytail-review`: 2 should-fix findings, both fixed (an edit made during Save was lost, a half-done first-launch setup left the app on the spinner).
- `/code-review`: 7 findings. Fixed 3, 4, 5 and 6. Ruled 1 not reproducible. 2 (Recovery Code lost if the app is killed on its screen) moved to Phase 3 by the user. 7 deferred as minor.
- `/security-review`: no vulnerabilities. Privacy note: real employee names appear in tests and E2E scripts.

## Reruns after the fixes

`npm test` → 74/74. Screens the fixes changed: Checklist (error now under the time row, "Could not open this Checklist."), Account (logout asks "Discard changes?" with unsaved marks, error message), Login, Create first Admin, New checklist (storage error messages). Quick recheck on the phone:

1. Fill a mark on a Checklist without saving, open Account, tap Log out. Expect: "Discard changes?". Cancel keeps you logged in.
2. On HRMO set Time In 1:00 PM and Time Out 8:00 AM for one Entry, tap Save. Expect: the red message under that Entry's time row.

| Recheck | Result |
|---|---|
| 1 | pending |
| 2 | pending |

## Spec coverage

| Condition | Test (file: name) |
|---|---|
| US-1 first launch shows only Create first Admin | screens/auth: first launch shows only Create first Admin |
| US-1 account saved, Recovery Code once, opens Checklists | data/auth: First Admin is created…; screens/auth: after saving, the Recovery Code is shown once… |
| US-1 hashed storage | data/auth: password and Recovery Code are never stored as plain text |
| US-1 short or mismatched password, empty username | data/auth: password shorter…, mismatched confirmation…, empty username…; screens/auth: field errors show under the field… |
| US-1 never shown again / Save twice | data/auth: createFirstAdmin refuses once any Admin exists, two simultaneous createFirstAdmin calls…; screens/auth: with an Admin and no session…, Save tapped twice… |
| US-2 login, stays logged in, logout | screens/auth: correct login opens Checklists, Logout…; data/auth: login with the username in any case…; E2E us-2 step 4 (restart) |
| US-2 one wrong-login message, archived refused, nothing after logout | data/auth: wrong password or unknown username…, archived Admin cannot log in, archived Admin with a stored session…; screens/auth: wrong login shows…, correct login … tabs are unreachable |
| US-5 21 Offices, 407 Employees, split names, statuses, BAYLE once, no reload | data/schema: all five tests; data/names: all |
| US-9 Office first, date/time default to now | screens/newChecklist: Office is chosen first… |
| US-9 one Entry per active Employee, sort order, name format | data/checklists: new Checklist holds…, Entries are grouped…; data/names: displays names like the sample sheet |
| US-9 existing opens, archived not offered, no Employees message | data/checklists: startChecklist returns the existing…, active Offices are listed…, an Office with no active Employees…; screens/newChecklist: starting an existing…, an Office with no active Employees shows a message… |
| US-10 card order, marks, Late rule, filters, header, Mark all | screens/fillChecklist: each Entry shows…, choosing a mark…, Late / Undertime…, search and Unmarked only…, the header shows…, Mark all unmarked Present… |
| US-10 Save stores, records editor, Time Out rule, Discard, Save twice | data/checklists: saveEntries stores…, Time Out earlier…; screens/fillChecklist: Save stores Entries…, Time Out earlier…, leaving with unsaved changes…; Task 7 ruling (Save twice uses the Task 4 guard) |
| US-1/2/10 match MASTER.md | user's screenshots (pending) |
