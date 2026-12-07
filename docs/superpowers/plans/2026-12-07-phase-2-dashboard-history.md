# Phase 2: Dashboard and Checklist history Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Browse, filter, edit, move, and delete Checklists. Add a Dashboard of each Office's latest Checklist for a date, with names behind every count. Export all Offices for a date as one workbook or PDF.

**Architecture:** New queries in `src/data/checklists.ts` (history, move, delete) and `src/data/dashboard.ts` (counts and names, using the latest Checklist per Office). `src/export/sheet.ts` grows from one Checklist to many: one tab or PDF page per Checklist. New screens: the Checklists list, the Dashboard tab, and a names list. One new UI component, `OptionSheet`, is a bottom-sheet radio list used for the Office filters.

**Tech Stack:** as Phase 1 (Expo SDK 58 in Expo Go, expo-sqlite, expo-router, fflate, expo-print, expo-sharing, expo-file-system, Jest).

**Spec:** `spec.md` US-11, US-12, US-13, US-15, CW-1. US-1 and US-2 now land on the Dashboard (their "Changed 2026-12-07" lines).

## Global Constraints

- Expo Go only. No new dependency.
- Branch `phase-2-dashboard-history` from main.
- UI uses `src/ui/theme.ts` tokens, `Button`, `TextField` and `ui` styles. Mark colors come from `theme.color.mark`. No raw hex in components.
- Glossary terms: Checklist, Entry, Attendance Mark, Office, Employment Status, Permanent Delete.
- "Latest Checklist" of an Office on a date means the one with the greatest time on that date.
- Exports use Phase 1's convention: write to `Paths.cache` with `create({ overwrite: true })` then `write()`, and the PDF from `base64`.

## Decisions (for your approval)

1. **Tabs:** Dashboard, Checklists, Account, in that order. Log in and first-Admin setup open the Dashboard. Manage arrives in Phase 4.
2. **Dashboard** (mockup screen 1):
   - The navy band shows a "Date: Mon, Dec 7 2026 ▾" button that opens the date picker, and an "Office: All offices ▾" button that opens `OptionSheet`.
   - A row of status chips: All, Permanent, Co-terminous, Casual, Contract, Job Order.
   - 8 count tiles in 3 columns: Present, Absent, Late/UT, TO, PLS, Leave, Offset, Unmarked. Each tile is a button that opens the names list.
   - One card per active Office: name, then the latest time and "N unmarked" when N > 0, or "Not checked". Under that, the count chips P, A, TO, PLS, L, Off, each a button that opens the names list for that Office and mark.
3. **Names list:** a pushed screen titled "<Count label> · <date>". It shows Employee name, Office, status and Remarks, in Office order then sheet order. Empty state: "No Employees."
4. **Checklists tab** (mockup screen 3):
   - "+ New checklist" at the top.
   - Filters "Office: All ▾" (`OptionSheet`) and "Date: Any ▾". The date picker has a "Clear" button that goes back to Any.
   - Cards newest first (date, then time): Office, date · time, "N Employees · M marked", and "Edited by X, h:mm AM" when edited.
   - Empty state: "No Checklists match."
   - When a date is chosen, an "All offices · <date>" card shows "Share all offices (.xlsx)", "Print all offices (PDF)" and "Share all offices (PDF)".
5. **Move a Checklist (US-11):**
   - In the Checklist screen's navy band, the date and time become a "Change date or time" ghost button.
   - The pickers save the move right away with `moveChecklist`, separate from the Entries' Save. Success shows "Moved to <date> · <time>". A conflict shows "This Office already has a Checklist at that date and time."
   - Moving is blocked while there are unsaved Entry changes, with the message "Save your changes first."
6. **Delete a Checklist (US-12):**
   - A "Delete checklist" destructive button at the end of the Checklist screen's list.
   - It opens a confirmation modal: "Delete the <Office> Checklist of <date> at <time>? Its Entries are removed for good." It has a TextField "Type <Office> to confirm", plus Cancel and a destructive "Delete".
   - "Delete" is disabled until the typed text matches the Office name, trimmed and in any letter case.
   - After deleting, the app returns to the Checklists list.
7. **All-Offices export (US-15):**
   - Files are `All-Offices_<YYYY-MM-DD>.xlsx` and `.pdf`. Each tab is in the US-14 layout, in Office order, using the latest Checklist per Office.
   - Tab names have `\ / ? * [ ] :` replaced with "-", are cut to 31 characters, fall back to "Office" when empty, and get " (2)", " (3)" … when two names clash.
   - In the PDF, each Office starts on a new page.
   - No Checklist that date: "No Checklist exists that date." and no file.
8. **Late/UT** counts an Entry only when its mark is Present and it has Late or UT, so a stray late value under another mark is ignored.

## Review Focus

1. Two Checklists for one Office on one date: only the later time is counted, listed and exported. Tests in Tasks 2 and 6.
2. An Entry with late set but a mark other than Present (written straight to the database): never counted in Late/UT. Task 2 test.
3. Moving to a date and time this Office already uses: error, nothing changes. Moving to a free slot changes the list order. Tasks 1 and 4 tests.
4. A typed Office name with other letter case or extra spaces still confirms. A different name keeps Delete disabled. Task 4 test.
5. A date with no Checklists: Dashboard shows every Office as "Not checked" with zero totals, and the all-Offices export shows its message. Tasks 2, 3 and 6 tests.

---

### Task 1: Checklist history data

**Files:**
- Modify: `src/data/checklists.ts`
- Test: `tests/data/checklists.test.ts`

**Interfaces:**
- Produces:
  - `type ChecklistRow = { id: number; officeName: string; date: string; time: string; employeeCount: number; markedCount: number; editedBy: string | null; editedAt: string | null }`
  - `listChecklists(db: Db, filter: { officeId?: number; date?: string }): Promise<ChecklistRow[]>`, newest first by date then time.
  - `moveChecklist(db: Db, id: number, date: string, time: string): Promise<{ ok: true } | { ok: false; error: 'This Office already has a Checklist at that date and time.' }>`
  - `deleteChecklist(db: Db, id: number): Promise<void>` removes the Checklist and its Entries (cascade).

- [ ] **Step 1: Failing tests.** Use the real seed and three Checklists: HRMO 2026-12-07 08:10, HRMO 2026-12-07 13:00, MSWDO 2026-12-06 08:00, with HRMO 08:10 saved by Ana Cruz and 2 marks.
  - The list is ordered [HRMO 13:00, HRMO 08:10, MSWDO 12-06]. HRMO 08:10 shows employeeCount 10, markedCount 2, editedBy 'Ana Cruz'.
  - Filter `{ officeId: HRMO }` gives 2 rows. Filter `{ date: '2026-12-06' }` gives 1. Both together give 0 for HRMO on 12-06.
  - Moving HRMO 08:10 to 13:00 returns the error, and the row is unchanged. Moving it to 2026-12-08 07:00 returns ok, and that row is now first.
  - `deleteChecklist` removes the Checklist, and `SELECT COUNT(*) FROM entries WHERE checklist_id = ?` returns 0. The other Checklists are untouched.
- [ ] **Step 2:** `npx jest tests/data/checklists.test.ts`. Expected: FAIL, functions not exported.
- [ ] **Step 3: Implement.** The move runs inside `writeTx`: check for a clash, then UPDATE. The UNIQUE constraint backs it up.
- [ ] **Step 4:** Run. Expected: PASS. Mutation check: drop the clash check and drop the ORDER BY. Each must go red.
- [ ] **Step 5:** Commit `feat: list, move, delete Checklists (US-11, US-12)`.

### Task 2: Dashboard data

**Files:**
- Create: `src/data/dashboard.ts`
- Test: `tests/data/dashboard.test.ts`

**Interfaces:**
- Produces:
  - `type CountKey = 'P' | 'A' | 'LATE' | 'TO' | 'PLS' | 'LEAVE' | 'OFFSET' | 'UNMARKED'`
  - `type Counts = Record<CountKey, number>`
  - `type DashboardFilter = { officeId?: number; statusId?: number }`
  - `dashboard(db: Db, date: string, filter: DashboardFilter): Promise<{ totals: Counts; offices: { id: number; name: string; time: string | null; counts: Counts }[] }>`. Active Offices only, in Office order. `time` is null when the Office has no Checklist that date.
  - `dashboardNames(db: Db, date: string, key: CountKey, filter: DashboardFilter & { officeId?: number }): Promise<{ name: string; office: string; status: string; remarks: string }[]>`
  - `listStatuses(db: Db): Promise<{ id: number; name: string }[]>`, active statuses in order.
- The latest Checklist per Office comes from `MAX(time)` per office_id on that date, joined back.

- [ ] **Step 1: Failing tests** (real seed):
  - HRMO 08:10 has every Entry Present. HRMO 13:00 has JOANNE Absent, RELITA Leave, 1 Present+Late, 1 Present+UT, 1 TO, 1 PLS, 1 Offset, and 3 unmarked. MSWDO has no Checklist.
  - Totals: P 2, A 1, LATE 2, TO 1, PLS 1, LEAVE 1, OFFSET 1, UNMARKED 3. These count only the 13:00 Checklist, never the 08:10 one.
  - HRMO's row has time '13:00'. MSWDO's row has time null and all counts 0. 21 Office rows appear, and an archived Office is left out.
  - An Entry updated straight in SQL to mark 'A', late 'LATE' does not count in LATE.
  - The status filter "JOB ORDER" changes totals to only the Job Order Entries. The Office filter HRMO gives 1 Office row.
  - `dashboardNames(…, 'A', {})` returns `[{ name: 'JOANNE M. ESTRADA', office: 'HRMO', status: 'PERMANENT', remarks: '' }]`. For 'UNMARKED' it returns 3 names.
  - A date with no Checklists gives all totals 0 and every time null.
- [ ] **Step 2:** `npx jest tests/data/dashboard.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with SQL `SUM(CASE …)`, as one query for totals and one per-Office query, both over the latest-Checklist join.
- [ ] **Step 4:** Run. Expected: PASS. Mutation check: drop the `MAX(time)` join, and drop `mark = 'P'` from LATE. Each must go red.
- [ ] **Step 5:** Commit `feat: Dashboard counts and names (US-13)`.

### Task 3: Dashboard tab, names list, landing

**Files:**
- Create: `src/ui/OptionSheet.tsx`. It is a React Native `Modal` (bottom sheet) with a title, a radio list of `{ id, label }` (role radio, checked state, 48 dp rows) and a "Close" ghost Button. It is built once here and reused in Task 4.
- Create: `src/app/(tabs)/dashboard/_layout.tsx` (Stack), `src/app/(tabs)/dashboard/index.tsx`, `src/app/(tabs)/dashboard/names.tsx` (params `date`, `key`, `officeId?`, `statusId?`)
- Modify: `src/app/(tabs)/_layout.tsx` (tab order Dashboard, Checklists, Account), `src/app/index.tsx` (redirect to `/dashboard`)
- Modify: `tests/screens/auth.test.tsx` (landing assertions now expect the Dashboard)
- Test: `tests/screens/dashboard.test.tsx`

**Interfaces:** Consumes Task 2.

- [ ] **Step 1: Failing tests.** Use the Task 2 data and the fake clock at 2026-12-07 08:10 Manila.
  - After login the Dashboard shows "Date: Mon, Dec 7 2026". The tiles show their counts, for example the button "Absent, 1".
  - The HRMO card shows "1:00 PM · 3 unmarked". The MSWDO card shows "Not checked".
  - Tapping the status chip "Job Order" updates the tiles.
  - Office ▾ → OptionSheet → HRMO shows only the HRMO card.
  - Tapping "Absent, 1" opens a list with JOANNE M. ESTRADA, HRMO.
  - Tapping HRMO's "TO" chip lists that one Employee.
  - Tapping a tile with 0 shows "No Employees."
  - The tab order is Dashboard, Checklists, Account.
  - Update the existing auth tests: after "I wrote it down" and after login, the Dashboard appears.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decision 2 and 3. Reload with `useFocusEffect`, so returning from a saved Checklist refreshes the counts. Show a loading spinner and an error message ("Could not load the Dashboard.").
- [ ] **Step 4:** Run the file, then `npm test`. Mutation check: ignore the status filter. It must go red.
- [ ] **Step 5:** Commit `feat: Dashboard tab and names list (US-13)`.

### Task 4: Checklists list, move, delete

**Files:**
- Modify: `src/app/(tabs)/checklists/index.tsx` (list, filters, empty state; the All-Offices card is added in Task 5)
- Modify: `src/app/(tabs)/checklists/[id].tsx` (Change date or time, Delete checklist with the confirmation modal)
- Test: `tests/screens/checklistHistory.test.tsx`

**Interfaces:** Consumes Task 1 and `OptionSheet`.

- [ ] **Step 1: Failing tests:**
  - The list shows cards newest first with "10 Employees · 2 marked" and "Edited by Ana Cruz, …". The Office filter narrows the list, and a date with nothing shows "No Checklists match."
  - Tapping a card opens that Checklist.
  - Change date or time to a clashing slot shows the clash message, and the DB is unchanged. A free slot shows "Moved to …" and the band updates. With unsaved marks it shows "Save your changes first."
  - Delete checklist opens the modal naming Office, date and time. "Delete" stays disabled for "HRM" and is enabled for " hrmo ". Cancel changes nothing. Delete removes the Checklist from the DB and returns to the list, where it's gone.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decisions 4, 5 and 6. Delete and move get a loading state and a double-tap guard, as Save has.
- [ ] **Step 4:** Run, then `npm test`. Mutation check: compare names without trimming or case folding. It must go red.
- [ ] **Step 5:** Commit `feat: Checklists list, move and delete (US-11, US-12)`.

### Task 5: All-Offices export

**Files:**
- Modify: `src/export/sheet.ts`:
  - `workbookXlsx(cs: Checklist[]): Uint8Array`, with `checklistXlsx(c)` becoming `workbookXlsx([c])`
  - `allOfficesHtml(cs: Checklist[]): string`, with a page break before each Office after the first
  - `tabNames(names: string[]): string[]`
- Modify: `src/export/files.ts`: `writeAllXlsx(date: string, cs: Checklist[])` and `writeAllPdf(date: string, cs: Checklist[])`, named `All-Offices_<date>.<ext>`
- Modify: `src/data/checklists.ts`: `latestChecklists(db: Db, date: string): Promise<Checklist[]>`, in Office order
- Modify: `src/app/(tabs)/checklists/index.tsx` (the All-Offices card)
- Test: `tests/export/sheet.test.ts`, `tests/export/files.test.ts`, `tests/data/checklists.test.ts`, `tests/screens/checklistHistory.test.tsx`

- [ ] **Step 1: Failing tests:**
  - A workbook of 2 Checklists has `xl/worksheets/sheet1.xml` and `sheet2.xml`, the workbook lists 2 sheets in order, and Content_Types has 2 overrides.
  - `tabNames(['HRMO', 'A/B:C', '', 'X'.repeat(40), 'HRMO'])` → `['HRMO', 'A-B-C', 'Office', 'X'.repeat(31), 'HRMO (2)']`.
  - The HTML has 2 Office titles and one `page-break-before: always`.
  - `latestChecklists` picks HRMO 13:00, not 08:10, and leaves out Offices with no Checklist.
  - `writeAllXlsx` writes `file:///cache/All-Offices_2026-12-07.xlsx`.
  - On the screen, with date 2026-12-07 chosen, the card buttons call the writer with 1 Checklist (HRMO 13:00), then share or print. With a date that has nothing, they show "No Checklist exists that date." and write no file.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** The single-Checklist export keeps passing its Phase 1 tests unchanged.
- [ ] **Step 4:** Run `npm test`. Mutation check: drop the clash suffix, and drop the page break. Each must go red. Reader check: openpyxl opens a 3-Office workbook with 3 sheets.
- [ ] **Step 5:** Commit `feat: export all Offices for a date (US-15)`.

### Task 6: Semi-manual E2E scripts and results

**Files:**
- Create: `tests/e2e/features/us-11-browse-edit.md`, `us-12-delete.md`, `us-13-dashboard.md`, `us-15-all-offices.md`, and `tests/e2e/system/cw-1-first-day.md`
- Modify: `tests/e2e/features/us-1-create-first-admin.md` and `us-2-login-logout.md` (they now land on the Dashboard)
- Create: `docs/test-results/PHASE-2-TEST-RESULTS.md`, starting with BLOCKED until the user's run

- [ ] **Step 1:** Write the scripts, one step and one expected result per line.
  - US-13 compares the Dashboard counts with the HRMO Checklist marks after a second, later HRMO Checklist.
  - US-15 opens the workbook in Excel and checks one tab per checked Office.
  - CW-1 goes from a fresh install through to the Dashboard.
- [ ] **Step 2:** `npx expo export --platform android` builds.
- [ ] **Step 3:** Commit `test: Phase 2 semi-manual E2E scripts`.

---

## Test scope

```
Feature: Phase 2, US-11, US-12, US-13, US-15
Seams: US-13 e2e: Dashboard on the phone matches the Checklists entered (latest per Office, names list) | integration: latest-only counting, Late only with Present, Unmarked, status and Office filters, empty date, archived Offices left out (catches wrong SQL and screen wiring; misses phone layout at 360/412 dp)
       US-11 e2e: browse, filter, open, edit, move on the phone | integration: order, filters, move clash, move blocked with unsaved marks (catches query and guard bugs; misses picker behavior on Android)
       US-12 e2e: typed-name delete on the phone | integration: cascade delete, name match trim and case, Cancel (catches data loss and guard bugs; misses keyboard behavior)
       US-15 e2e: workbook opens in Excel with one tab per checked Office, PDF one Office per page | integration: tabs, tab-name cleaning, latest per Office, empty date message (catches wrong tabs and names; misses Excel and print rendering)
Feature tests: unit and integration for the new code and every integration condition, E2E for US-11, US-12, US-13, US-15
Regression E2E: US-1, US-2 (landing moves to the Dashboard), US-10 and US-14 (the Checklist screen and sheet.ts change)
System E2E: CW-1 (shipped by this phase: US-13 is its last story), CW-2
Full E2E run: yes, the phase changes functions shipped by Phases 0 and 1 (Checklist screen, sheet.ts)
```
