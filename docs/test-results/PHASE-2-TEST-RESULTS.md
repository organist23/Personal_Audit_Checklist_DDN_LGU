# Phase 2 — Dashboard and Checklist history: test results

Date: 2026-12-07
Automated: `npm test` → 139/139 pass. Android bundle exports (1419 modules).
Reader check: a 3-Office All-Offices workbook opened in openpyxl with sheets HRMO, MAYOR'S OFFICE, DTI,PNP,DILG in Office order, each Legal (paperSize 5) landscape.
E2E driver: semi-manual, Expo Go on the user's phone. The user's pass report is the visual approval.

Test scope: as planned. Full E2E run: yes, because the phase changes the Checklist screen (Phase 0) and sheet.ts (Phase 1). Regression: US-1, US-2 (landing is now the Dashboard), US-10, US-14, covered by the full run. System: CW-1 (new), CW-2.

## E2E results (user's report, 2026-12-07: "no error found")

| Script | Result |
|---|---|
| tracer | pass |
| US-1 | pass |
| US-2 | pass |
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

## Changes during the E2E run

- The user expected tapping an Office's name on the Dashboard to open its list. Added at the user's request: a checked Office's name opens "All Employees · <date>" with each Employee's mark (a832f36). US-13 script step 6 covers it.

## Step 10 review

- Ponytail review (self): fixed the picker date code copied into four screens (now `toYmd`, `toHm` in time.ts) and a no-op wrapper (04c7127).
- Code review: fixed four (47bdbea), each with a test that failed first. The Dashboard kept yesterday's date if left open overnight. Old counts and cards stayed visible under a load error. A move did not record who moved the Checklist. Tab names with an apostrophe at either end, "History", or a split emoji made a workbook Excel repairs.
- Deferred minors: "Edited by" shows time without date (approved Decision 4). The Office filter can keep an archived Office while its label says All (possible only after Phase 4).
- Security review: no findings. SQL uses bound parameters, export HTML and XML are escaped, file names are cleaned, Permanent Delete needs the typed Office name.
- Suite after fixes: `npm test` → 143/143.

Rerun after the step 10 fixes (user's report, 2026-12-07): US-11 pass, US-13 pass, US-15 pass.

## Spec coverage

| Condition | Test (file: name) |
|---|---|
| US-11 list newest first with Office, date, time, Employee count, marked count, last edited by / at | data/checklists: Checklists are listed newest first…; screens/checklistHistory: lists Checklists newest first… |
| US-11 filters by Office and date narrow the list | data/checklists: filters by Office and by date narrow the list; screens/checklistHistory: the Office filter narrows the list, a date with no Checklists shows "No Checklists match."… |
| US-11 opening a Checklist allows the US-10 editing | screens/checklistHistory: tapping a card opens that Checklist; E2E us-11 step 4 |
| US-11 editing date or time moves the Checklist | data/checklists: moving to a free date and time moves the Checklist and records who moved it; screens/checklistHistory: a free slot moves the Checklist right away…; E2E us-11 step 7 |
| US-11 rejects a date and time this Office already has | data/checklists: moving to a date and time this Office already has is refused…; screens/checklistHistory: a slot this Office already uses shows the clash message… |
| US-12 confirmation names Office, date, time and asks for the typed name | screens/checklistHistory: Delete stays disabled until the typed name matches…; E2E us-12 step 1 |
| US-12 confirming removes the Checklist and its Entries, Dashboard stops counting it | data/checklists: Permanent Delete removes the Checklist and its Entries only; screens/checklistHistory: Delete removes the Checklist and its Entries…; E2E us-12 step 6 |
| US-12 Cancel or a wrong name changes nothing | screens/checklistHistory: Cancel changes nothing, Delete stays disabled until… |
| US-13 date defaults to today and can change | screens/dashboard: the Dashboard opens after login on today…, left open overnight…; E2E us-13 step 9 |
| US-13 totals across Offices from the latest Checklist | data/dashboard: totals count only the latest Checklist…; screens/dashboard: the Dashboard opens after login… |
| US-13 each active Office shows time and counts, or "Not checked" | data/dashboard: each active Office shows its latest time and counts…; screens/dashboard: each Office card shows its latest time… |
| US-13 tapping a count lists Employees with Office and Remarks | data/dashboard: a count lists the Employees behind it with Office and Remarks; screens/dashboard: tapping a total lists…, tapping an Office's count lists… |
| US-13 Office and Employment Status filters change every count and list | data/dashboard: Employment Status and Office filters change every count; screens/dashboard: the Employment Status chips change every count, the Office filter shows only that Office |
| US-13 matches MASTER.md and the mockup Dashboard | E2E us-13 steps 3, 10 (user's Expo Go pass = visual approval) |
| US-13 rejects counting an earlier Checklist the same date | data/dashboard: totals count only the latest Checklist of each Office that date |
| US-13 rejects Late/UT for a mark other than Present | data/dashboard: Late/UT is never counted for an Entry whose mark is not Present |
| US-15 one .xlsx, one tab per Office with a Checklist, latest, Office order, US-14 layout | data/checklists: the All-Offices export takes the latest Checklist…; export/sheet: a workbook of 2 Checklists has one sheet per Office…; openpyxl reader check; E2E us-15 step 3 |
| US-15 one PDF, one page per Office | export/sheet: the PDF starts each Office after the first on a new page; E2E us-15 step 4 |
| US-15 files named All-Offices_<YYYY-MM-DD> | export/files: All-Offices exports are named All-Offices_<date> |
| US-15 rejects a date with no Checklist: message, no file | screens/checklistHistory: a date with no Checklist says so and writes no file |
| US-15 rejects tab names Excel forbids or too long: cleaned, never a failed export | export/sheet: tab names drop forbidden characters, fit 31 characters, are never empty, and never repeat |
