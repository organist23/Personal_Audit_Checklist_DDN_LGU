# Phase 4 — Manage Offices, Employment Statuses, and Employees: test results

Date: 2026-12-07
Automated: `npm test` → 213/213 pass.
E2E driver: semi-manual, Expo Go on the user's phone. The user's pass report is the visual approval.

Test scope: as planned. Full E2E run: yes, because Phase 3 skipped US-9 to US-16, CW-1, CW-2, and this phase changes the lists every Checklist reads. Regression: US-9, US-10, US-11, US-13, US-14. System: CW-1.

Run order: tracer and US-1 (fresh data), US-2, US-9 to US-16, CW-2, US-6, US-7, US-8, then CW-1 (fresh data). US-6 to US-8 change the lists, so they run after the scripts that expect the starting data.

## E2E results (user's report, 2026-12-07: "passed all")

| Script | Result |
|---|---|
| tracer | pass |
| US-1 | pass |
| US-2 | pass |
| US-6 | pass |
| US-7 | pass |
| US-8 | pass |
| US-9 | pass |
| US-10 | pass |
| US-11 | pass |
| US-12 | pass |
| US-13 | pass |
| US-14 | pass |
| US-15 | pass |
| US-16 | pass |
| CW-1 | pass |
| CW-2 | pass |

## Step 10 review

- Ponytail review (self): 2 minors, deferred. The two Manage lists repeat their action code (about 40 lines). Edit Employee loads every Employee to show one.
- Code review: fixed two (11996bb), each with a test that failed first. A quick Active/Archived switch could show the other view's rows. Edit Employee could insert a new Employee when its row was not found. Deferred minors: a slow load can overwrite text typed in Rename. Changing a Manage filter clears the in-use message. The delete dialog can close while a delete runs. Search matches the display name only (middle initial). Archived Employees cannot be filtered by an archived Office or Status.
- Security review: no findings. SQL values are bound, the table name is one of two fixed names, Permanent Delete re-checks inside its write and foreign keys back it up, and typed names are escaped in exports and cleaned in file names.
- Suite after fixes: `npm test` → 215/215. The two fixes came after the user's E2E run and change no step in the scripts.

## Spec coverage

- US-6: list and Archived view, add and rename with messages, archive hides from New checklist and Dashboard and keeps past Checklists, restore, typed-name delete, empty and duplicate names, delete blocked by Checklists or Employees, Cancel and wrong name: tests/data/manage.test.ts, tests/screens/manageLists.test.tsx, US-6 script.
- US-7: as US-6, plus the order groups new Checklists, delete blocked by Employee or Entry, archived Status not pickable and kept by its Employees: same tests, US-7 script.
- US-8: search, filters, Archived view, the form's fields, transfer on new and past Checklists, archive, typed last-name delete, required fields, active duplicate per Office, delete blocked by an Entry, Save twice: tests/data/manage.test.ts, tests/screens/manageEmployees.test.tsx, US-8 script.
- MASTER.md: 4 tabs Dashboard · Checklists · Manage · Account. Look checked on the user's phone width only.
