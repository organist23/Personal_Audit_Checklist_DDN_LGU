# Phase 4: Manage Offices, Employment Statuses, and Employees Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Manage tab where Admins add, rename, reorder, archive, restore, and permanently delete Offices and Employment Statuses, and add, edit, transfer, archive, restore, and permanently delete Employees.

**Architecture:**
- New `src/data/manage.ts`.
  - Offices and Employment Statuses share one set of functions, keyed by table, because the two tables have the same columns.
  - Employees get their own functions.
- The schema does not change. Archive and order already exist as columns (`archived_at`, `sort_order`).
- New Manage tab stack: a list screen with three sections, and two form screens.
- The typed-name delete dialog moves from the Checklist screen into `src/ui/ConfirmDelete.tsx`, so four screens share it.

**Tech Stack:** as Phase 3 (Expo SDK 58 in Expo Go, expo-sqlite, expo-router, Jest).

**Spec:** `spec.md` US-6, US-7, US-8.

## Global Constraints

- Expo Go only. No new dependency.
- Branch `phase-4-manage-lists` from main.
- UI uses `src/ui/theme.ts` tokens, `Button`, `TextField`, `OptionSheet`, and `ui` styles. No raw hex in components. MASTER.md: tabs are "Dashboard · Checklists · Manage · Account". Touch targets are at least 44 dp.
- Glossary terms: Office, Employment Status, Employee, Archive, Permanent Delete.
- Names are trimmed. Duplicate checks ignore letter case.
- Writes go through `writeTx`. Each in-use check runs inside the same write as the delete it guards.

## Decisions (for your approval)

1. **Manage tab:**
   - It is a 4th tab between Checklists and Account.
   - At the top: three section buttons, "Employees", "Offices" and "Statuses".
   - Below them: an "Active" / "Archived" toggle. The Archived view lists archived items only.
2. **Offices and Statuses lists:**
   - Each card shows the name with "Rename" and "Archive" buttons. In the Archived view the buttons are "Restore" and "Delete permanently".
   - Permanent Delete is offered only on archived items, so an Admin always archives first.
   - "+ New Office" and "+ New Employment Status" sit at the top of the Active view.
   - A new item goes last in order. Offices have no reorder control, because the spec gives reorder to Statuses only.
3. **Status order:**
   - Active Statuses have "Move up" and "Move down". The first item's "Move up" and the last item's "Move down" are disabled.
   - The order applies to Checklists started after the change. Past Checklists keep their grouping, because each Entry stores its own order number.
4. **Add and rename:**
   - A pushed form with one "Name" field and Save.
   - Errors:
     - "Name is required".
     - "This name is already used" for any other Office (or Status), active or archived, in any letter case.
   - Success shows "Office added", "Office renamed", "Employment Status added" or "Employment Status renamed", then returns to the list.
5. **Archive and Restore:**
   - Archive asks "Archive <name>? It is hidden from new Checklists. Past Checklists keep it." with Cancel and Archive.
   - For an Employee: "Archive <name>? They are left off new Checklists. Past Checklists keep them."
   - Restore runs with no confirmation, because it is harmless and reversible.
6. **Permanent Delete:**
   - The app first checks whether anything refers to the item. If something does, it shows the message below and opens no dialog:
     - Office: "Checklists or Employees use this Office. Archive it instead."
     - Status: "Employees or Checklist Entries use this Employment Status. Archive it instead."
     - Employee: "This Employee is on past Checklists. Archive them instead."
   - Otherwise a dialog says "Delete <name> for good? This cannot be undone." with "Type <name> to confirm". Delete stays disabled until the typed text matches, trimmed and in any case.
     - Offices and Statuses: the full name.
     - Employees: the last name.
   - The check runs again inside the delete's write.
7. **Employees list:**
   - A "Search name" field matches any part of the name, in any letter case.
   - Two filters, "Office: All ▾" and "Status: All ▾", use `OptionSheet`.
   - Each card shows the display name, then "Office · Employment Status · Position", with "Edit" and "Archive" (Archived view: "Restore" and "Delete permanently").
   - "+ New Employee" sits at the top.
8. **Employee form:**
   - Fields: Last name, First name, Middle name, Ext (optional), Office ▾, Employment Status ▾, Position (optional).
   - The pickers list active items only. An Employee who already has an archived Office or Status keeps it, and the picker shows it as "<name> (archived)".
   - Errors:
     - "Last name is required", "First name is required", "Office is required", "Employment Status is required".
     - "This Employee already exists in <Office>." when the same Last, First, Middle and Ext (ignoring case) are already active in that Office.
   - Save shows "Employee added" or "Employee saved", then returns to the list. Save has a double-tap guard.
9. **Transfer and edits on past Checklists:**
   - Changing an Employee's Office is the transfer. New Checklists of the new Office list them. Past Checklists keep them under the old Office, because a Checklist belongs to its Office.
   - Editing a name or Position also changes it on past Checklists and their exports, because those read the Employee. A Status change does not, because each Entry stores its own Status.
10. **Office filters after an archive:**
    - If the Office picked in the Dashboard or Checklists filter is later archived, the filter goes back to "All".
    - This fixes the Phase 2 deferred minor, which only this phase makes reachable.

## Review Focus

1. An Office picked in a Dashboard or Checklists filter, then archived: the filter shows and uses "All". Task 3 test.
2. An Employee whose Status was archived is edited for another field: they keep the Status, and no error shows. Task 2 test.
3. Renaming an Office to its own name in another case ("hrmo" → "HRMO") is allowed. Task 1 test.
4. A name of only spaces is "Name is required". " HRMO " counts as a duplicate of "HRMO". Task 1 test.
5. Tapping Save twice on the Employee form adds one Employee. Task 4 test.

---

### Task 1: Offices and Statuses data

**Files:**
- Create: `src/data/manage.ts`
- Test: `tests/data/manage.test.ts`

**Interfaces:**
- Produces:
  - `type ListTable = 'offices' | 'employment_statuses'`
  - `type ListItem = { id: number; name: string }`
  - `listItems(db, table, archived: boolean): Promise<ListItem[]>`, ordered by `sort_order`.
  - `saveItem(db, table, input: { id?: number; name: string }): Promise<{ ok: true; id: number } | { ok: false; error: string }>`
  - `setItemArchived(db, table, id, archived: boolean): Promise<void>`
  - `moveItem(db, table, id, direction: -1 | 1): Promise<void>`, which swaps `sort_order` with the active neighbor. It does nothing at either end.
  - `deleteItem(db, table, id): Promise<{ ok: true } | { ok: false; error: string }>`
  - `itemInUse(db, table, id): Promise<string | null>`, which returns the Decision 6 message or null.

- [ ] **Step 1: Failing tests** (real SQL on `openTestDb()` with the seed):
  - add "DTI Annex": listed last among active Offices.
  - errors:
    - add "   ": "Name is required".
    - add " hrmo ": "This name is already used".
    - rename HRMO to "hrmo": ok.
    - rename HRMO to an archived Office's name: "This name is already used".
  - archive HRMO: gone from `listItems(…, false)` and from `listActiveOffices`, present in `listItems(…, true)`. Restore brings it back.
  - archive and restore keep the order: `sort_order` is unchanged.
  - Office in use:
    - an Office with Employees: `deleteItem` returns "Checklists or Employees use this Office. Archive it instead.", and the row remains.
    - An Office with no Employees but with a Checklist is refused the same way.
  - an Office with neither: deleted.
  - Status in use: used by an Employee is refused. Used only by an Entry (Employee moved to another Status) is refused.
  - `moveItem` down on the first Status swaps it with the second. Up on the first changes nothing. A new Checklist then groups by the new order.
- [ ] **Step 2:** `npx jest tests/data/manage.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** The table name comes only from the `ListTable` type, never from user input. Duplicate and in-use checks run inside `writeTx`.
- [ ] **Step 4:** Run. Mutation check: drop the Entry check from the Status in-use query. It must go red.
- [ ] **Step 5:** Commit `feat: Offices and Employment Statuses data (US-6, US-7)`.

### Task 2: Employees data

**Files:**
- Modify: `src/data/manage.ts`
- Test: `tests/data/manage.test.ts`

**Interfaces:**
- Consumes: `ListItem` from Task 1.
- Produces:
  - `type EmployeeRow = { id: number; name: string; last: string; first: string; middle: string; ext: string; position: string; officeId: number; office: string; statusId: number; status: string }`. `name` comes from `displayName`.
  - `listEmployees(db, archived: boolean): Promise<EmployeeRow[]>`, ordered by Office `sort_order` then last, first.
  - `type EmployeeInput = { id?: number; last: string; first: string; middle: string; ext: string; position: string; officeId: number | null; statusId: number | null }`
  - `saveEmployee(db, input): Promise<{ ok: true; id: number } | { ok: false; errors: Partial<Record<'last' | 'first' | 'officeId' | 'statusId' | 'form', string>> }>`
  - `setEmployeeArchived(db, id, archived): Promise<void>`
  - `employeeInUse(db, id): Promise<string | null>`
  - `deleteEmployee(db, id): Promise<{ ok: true } | { ok: false; error: string }>`

- [ ] **Step 1: Failing tests:**
  - each missing field gives its own error from Decision 8, and nothing is saved.
  - duplicates:
    - a duplicate of an active HRMO Employee (other letter case) in HRMO: `form` "This Employee already exists in HRMO.".
    - The same name in MSWDO saves.
    - A duplicate of an archived one saves.
  - an archived Office or Status is refused for a new Employee ("Office is required" / "Employment Status is required"). An existing Employee whose Status was archived saves an edit with the same Status (Review Focus 2).
  - transfer: an HRMO Employee is moved to MSWDO.
    - A new MSWDO Checklist lists them.
    - The earlier HRMO Checklist still lists them, with `officeName` HRMO.
    - A new HRMO Checklist does not list them.
  - archive: a new Checklist leaves the Employee off, and the past Checklist keeps them. Restore puts them back on new ones.
  - Permanent Delete: refused with the Decision 6 message when an Entry refers to the Employee. A new Employee with no Entries is deleted.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** Trim every text field. The duplicate check and the save run in one `writeTx`.
- [ ] **Step 4:** Run. Mutation check: drop the `archived_at IS NULL` from the duplicate check. It must go red.
- [ ] **Step 5:** Commit `feat: Employees data (US-8)`.

### Task 3: Manage tab, Offices and Statuses screens

**Files:**
- Create: `src/ui/ConfirmDelete.tsx`, moved from the Checklist screen's Modal.
  - Props: `{ visible; message; confirmText; onCancel; onConfirm: () => void; busy; error }`.
  - Its field is labelled `Type <confirmText> to confirm`.
- Modify: `src/app/(tabs)/checklists/[id].tsx`, which uses `ConfirmDelete`. The existing Delete tests must stay green unchanged.
- Create: `src/app/(tabs)/manage/_layout.tsx` (Stack: index "Manage", `item` "Office" or "Employment Status" from the param, `employee` "Employee").
- Create: `src/app/(tabs)/manage/index.tsx` (section buttons, Active/Archived toggle, the list for the chosen section).
- Create: `src/app/(tabs)/manage/item.tsx` (params `table`, optional `id`).
- Modify: `src/app/(tabs)/_layout.tsx`: the Manage tab, `headerShown: false`, between Checklists and Account.
- Modify: `src/app/(tabs)/dashboard/index.tsx` and `checklists/index.tsx`: Decision 10.
- Test: `tests/screens/manageLists.test.tsx`, `tests/screens/dashboard.test.tsx`, `tests/screens/checklistHistory.test.tsx`

**Interfaces:**
- Consumes: Task 1.

- [ ] **Step 1: Failing tests:**
  - Offices section: "+ New Office", then "DTI Annex", then Save. It shows "Office added", and the list has DTI Annex last. A used name shows "This name is already used".
  - Rename HRMO to "HRMO Main": "Office renamed", and the card reads HRMO Main.
  - Archive asks with the Decision 5 text. Cancel changes nothing. Archive moves the Office to the Archived view.
  - Archived view:
    - "Delete permanently" on an Office with Employees shows the in-use message and no dialog.
    - On an unused Office: typing a wrong name leaves Delete disabled. Typing the name deletes it.
  - Statuses section: "Move down" on the first Status reorders the list. The first card's "Move up" is disabled.
  - Review Focus 1, in dashboard and checklistHistory tests: pick MSWDO in the Office filter, archive MSWDO in the DB, refocus. The filter reads "Office: All" or "Office: All offices".
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decisions 1–6 and 10. Each save, archive and delete has a loading state and a double-tap guard. The list reloads on focus.
- [ ] **Step 4:** Run, then `npm test`. Mutation check: skip the in-use check before opening the dialog. It must go red.
- [ ] **Step 5:** Commit `feat: Manage tab for Offices and Employment Statuses (US-6, US-7)`.

### Task 4: Employees screens

**Files:**
- Modify: `src/app/(tabs)/manage/index.tsx` (Employees section).
- Create: `src/app/(tabs)/manage/employee.tsx` (optional param `id`).
- Test: `tests/screens/manageEmployees.test.tsx`

**Interfaces:**
- Consumes: Task 2, plus `ConfirmDelete` and `OptionSheet`.

- [ ] **Step 1: Failing tests** (real seeded names):
  - "Search name" `estrada` lists JOANNE M. ESTRADA only. The Office filter HRMO lists only HRMO Employees.
  - "+ New Employee" with every field empty shows the four Decision 8 errors.
  - Fill Last, First, Office HRMO, Status, then tap Save twice. "Employee added" shows, and exactly one row exists (Review Focus 5).
  - Edit JOANNE M. ESTRADA, set Office to MSWDO, Save. "Employee saved" shows, and her card reads "MSWDO · …".
  - Archive her: Cancel changes nothing. Archive moves her to the Archived view.
  - Archived view: "Delete permanently" on an Employee on a past Checklist shows "This Employee is on past Checklists. Archive them instead."
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decisions 7–9.
- [ ] **Step 4:** Run, then `npm test`. Mutation check: remove the double-tap guard. It must go red.
- [ ] **Step 5:** Commit `feat: Manage Employees (US-8)`.

### Task 5: Semi-manual E2E scripts and results

**Files:**
- Create: `tests/e2e/features/us-6-offices.md`, `us-7-statuses.md`, `us-8-employees.md`
- Create: `docs/test-results/PHASE-4-TEST-RESULTS.md`, starting BLOCKED until the user's run.

- [ ] **Step 1:** Write the scripts, one step and one expected result per line. US-8 covers: transfer, then a new Checklist of the new Office lists the Employee, and the old Office's past Checklist still does. Archive, then a new Checklist leaves them off.
- [ ] **Step 2:** `npx expo export --platform android` builds.
- [ ] **Step 3:** Commit `test: Phase 4 semi-manual E2E scripts`.

---

## Test scope

```
Feature: Phase 4, US-6, US-7, US-8
Seams: US-6 e2e: add, rename, archive, restore, Permanent Delete an Office on the phone, archived Office gone from New checklist and Dashboard | integration: empty and duplicate names in any case, in-use refusal for Checklists and Employees, Cancel and wrong typed name change nothing (catches data rules; misses Android dialog look)
       US-7 e2e: reorder then a new Checklist groups by it | integration: duplicate, in-use by Employee or Entry, archived Status kept by its Employees (catches order and guard bugs; misses list scrolling on the phone)
       US-8 e2e: search, filters, add, transfer, archive on the phone, checked on new and past Checklists | integration: required fields, active duplicate per Office, archived picks refused, Save twice saves once, delete refused when on a Checklist (catches data rules; misses keyboard and picker feel)
Feature tests: unit and integration for the new code and every integration condition, E2E for US-6, US-7, US-8
Regression E2E: US-9, US-10 (new Checklists read the managed lists), US-11, US-13 (Office filters, Decision 10), US-14 (exports group by Status)
System E2E: CW-1 (starts with Offices and Employees)
Full E2E run: yes, Phase 3 skipped US-9 to US-16 and CW-1, CW-2, and this phase changes the lists every Checklist reads
```
