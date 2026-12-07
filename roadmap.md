# Roadmap

## Part one — Record and report a day's attendance

### Phase 0 — Log in and fill a Checklist DONE

Merged 2026-12-07: b986a6d (PR #1 cf6b080, PR #2 b986a6d).
Verified: `npm test` 74/74, typecheck clean. The user ran the semi-manual E2E scripts (tracer, US-1, US-2, US-9, US-10) and the review-fix recheck in Expo Go, all pass (`docs/test-results/PHASE-0-TEST-RESULTS.md`).
Shipped as: first-Admin setup with Recovery Code, login and logout, 21 Offices and 407 Employees pre-loaded, New checklist, and the Checklist screen with Save.
Changed 2026-12-07 (PR #7, 0e0a99f): starting Job Order Employees come from `LIST OF EMPLOYEES (JO,COS) JAN 2026.xlsx`, OCTOBER tab, with Position. Now 26 Offices and 402 Employees. Rebuild with `python -I scripts/build_seed.py "<attendance xlsx>" "<employee list xlsx>"`. Only new installs load it.
Handed to Phase 3: if the app is killed while the Recovery Code screen shows, that code is never shown again (user decision 2026-12-07).
Conventions later phases inherit: semi-manual E2E scripts in `tests/e2e/`, run by the user in Expo Go. The user's pass report is the visual approval (no screenshots). Tests run real SQL on `node:sqlite` via `tests/support/nodeDb.ts`. Screen tests press with `userEvent`. Writes go through `writeTx`. `src/data/seed.json` (real names) stays git-ignored.

Proves Expo, SQLite, the starting data, and the Checklist screen work together on a real phone.
Covers US-1, US-2, US-5, US-9, US-10.

- First launch creates the first Admin and shows a Recovery Code.
- Admin logs in, stays logged in, logs out.
- 21 Offices and their Employees are pre-loaded.
- Admin picks an Office, starts a Checklist, fills Entries in the sheet's column order, and saves.

**Done when:** on an Android device or emulator, a new install reaches a saved HRMO Checklist with marks, times, Late/UT, and Remarks that survive an app restart.

Deliberately not built, and why: Forgot Password and other Admins, because Phase 3 owns them. Checklist list, Dashboard, export, because Phases 1–2 own them. Managing Offices, Statuses, and Employees, because Phase 4 owns it.

### Phase 1 — Export, print, and share a Checklist DONE

Merged 2026-12-07: 4649c14 (PR #3).
Verified: `npm test` 97/97, typecheck clean. The user ran the full semi-manual E2E set (tracer, US-1, US-2, US-9, US-10, US-14, US-16, CW-2) in Expo Go, all pass, PDF after the fix in 3ac064e (`docs/test-results/PHASE-1-TEST-RESULTS.md`).
Shipped as: `src/export/sheet.ts` (exportName, dailySummary, checklistXlsx, checklistHtml), `src/export/files.ts` (writeXlsx, writePdf, printFile, shareFile), and the "Export ▾" panel on the Checklist screen (`checklists/[id].tsx`).
Conventions later phases inherit: exports are written to `Paths.cache` with `create({ overwrite: true })` then `write()`. Never move files from `printToFileAsync` in Expo Go; ask for `base64` instead. Export layout constants live in `sheet.ts` and US-15 reuses them for one tab per Office.

Gives HR the sheet-format file they file and send, right after they can fill a Checklist.
Covers US-14, US-16.

- Excel and PDF of one Checklist in the HRMO sheet layout plus Offset.
- Print dialog and share sheet.

**Done when:** an exported HRMO .xlsx opened in Excel matches the sample tab plus Offset columns, the PDF prints on Legal landscape, and Gmail receives it from the share sheet. System spec CW-2 passes.

Deliberately not built, and why: all-Offices workbook, because Phase 2 owns US-15.

### Phase 2 — Dashboard and Checklist history DONE

Merged 2026-12-07: ad000ec (PR #4).
Verified: `npm test` 143/143, typecheck clean, Android bundle exports. The user ran the full semi-manual E2E set (tracer, US-1, US-2, US-9, US-10, US-11, US-12, US-13, US-14, US-15, US-16, CW-1, CW-2) in Expo Go, all pass, and reran US-11, US-13, US-15 after the review fixes (`docs/test-results/PHASE-2-TEST-RESULTS.md`).
Shipped as: `src/data/dashboard.ts` (dashboard, dashboardNames, listStatuses), `src/data/checklists.ts` (listChecklists, moveChecklist, deleteChecklist, latestChecklists), `src/export/sheet.ts` (workbookXlsx, allOfficesHtml, tabNames), `src/export/files.ts` (writeAllXlsx, writeAllPdf), `src/time.ts` (formatDay, toYmd, toHm), `src/ui/OptionSheet.tsx`, `src/ui/counts.ts`, the Dashboard tab (`dashboard/index.tsx`, `dashboard/names.tsx`), the Checklists list (`checklists/index.tsx`), and move and delete on the Checklist screen (`checklists/[id].tsx`). Login now lands on the Dashboard.
Conventions later phases inherit: "latest Checklist" of an Office on a date is the one with the greatest time. Pickers turn dates into stored text with `toYmd` and `toHm`. Excel tab names go through `tabNames`. A move counts as an edit and sets edited by / at. Office filters use `OptionSheet`.

Adds the at-a-glance view and access to past Checklists once Checklists exist to count.
Covers US-11, US-12, US-13, US-15.

- Checklists tab: browse, filter, edit, delete.
- Dashboard: counts per Attendance Mark per Office for a date, tap for names.
- Export all Offices for a date.

**Done when:** the Dashboard counts only the latest Checklist per Office, its names list matches the Entries, and the all-Offices workbook has one tab per checked Office. System spec CW-1 passes.

## Part two — Administration

### Phase 3 — Admin accounts and Forgot Password DONE

Merged 2026-12-07: db9d48b (PR #5).
Verified: `npm test` 172/172, typecheck clean, Android bundle exports. The user ran US-1 (with the lost-code steps), US-2, US-3, US-4, CW-3, and an upgrade check on existing Phase 2 data in Expo Go, all pass. US-9 to US-16, CW-1, CW-2 were not rerun by the user's choice (`docs/test-results/PHASE-3-TEST-RESULTS.md`).
Shipped as: schema version 2 (`admins.recovery_pending`), `src/data/auth.ts` (recoverPassword, createAdmin, listAdmins, resetPassword, changePassword, setArchived, reissueRecoveryCode, confirmRecoveryCode), `PendingCode` and `confirmCode` in `DbProvider`, the Forgot password screen (`forgot-password.tsx`), the Recovery Code screen for yourself or another Admin, and the Account tab stack (`account/index.tsx`, `new-admin.tsx`, `reset-password.tsx`, `change-password.tsx`).
Picked up from Phase 0: if the app is killed while the Recovery Code screen shows, that code is never shown again (user decision 2026-12-07). Fixed: the next session shows a new code.
Conventions later phases inherit: a new schema version is a `V<n>` block in `schema.ts`, run in a transaction when `user_version < n`. Anything that shows a Recovery Code goes through `setPendingCode`, which closes the tabs, so it warns first when `unsaved.current` is true. Tests that create an Admin and skip the code screen set `recovery_pending = 0`.

Lets more HR staff log in and recover access, once the single-Admin flow works.
Covers US-3, US-4.

- Forgot Password with a Recovery Code.
- Create, reset, archive, and restore Admins. Change own password.

**Done when:** a locked-out Admin regains access with the Recovery Code, the spent code is rejected, and the last active Admin cannot be archived. System spec CW-3 passes.

### Phase 4 — Manage Offices, Employment Statuses, and Employees DONE

Merged 2026-12-07: 250cd7e (PR #6).
Verified: `npm test` 215/215, typecheck clean, Android bundle exports. The user ran the full semi-manual E2E set (tracer, US-1, US-2, US-6 to US-16, CW-1, CW-2) in Expo Go, all pass (`docs/test-results/PHASE-4-TEST-RESULTS.md`).
Shipped as: `src/data/manage.ts` (listItems, saveItem, setItemArchived, moveItem, itemInUse, deleteItem for Offices and Employment Statuses; listEmployees, saveEmployee, setEmployeeArchived, employeeInUse, deleteEmployee), `src/ui/ConfirmDelete.tsx` (typed-name Permanent Delete dialog, also used by the Checklist screen), `src/ui/ItemList.tsx`, `src/ui/EmployeeList.tsx`, and the Manage tab (`manage/index.tsx`, `item.tsx`, `employee.tsx`). Dashboard and Checklists filters reset to All when their Office or Status is archived.
Conventions later phases inherit: Permanent Delete is offered only on archived items, checks for users before opening `ConfirmDelete`, and checks again inside its write. Editing an Employee's name or Position shows on past Checklists, but a Status or Office change does not. List screens show only their latest load.

Replaces the fixed starting data with Admin-managed lists.
Covers US-6, US-7, US-8.

- Add, edit, archive, restore, permanently delete Offices, Employment Statuses, Employees.
- Employee transfer between Offices.

**Done when:** an archived Employee is absent from new Checklists and still present in past ones and their exports, and Permanent Delete is blocked while any Checklist refers to the item.
