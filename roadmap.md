# Roadmap

## Part one — Record and report a day's attendance

### Phase 0 — Log in and fill a Checklist NEXT

Proves Expo, SQLite, the starting data, and the Checklist screen work together on a real phone.
Covers US-1, US-2, US-5, US-9, US-10.

- First launch creates the first Admin and shows a Recovery Code.
- Admin logs in, stays logged in, logs out.
- 21 Offices and their Employees are pre-loaded.
- Admin picks an Office, starts a Checklist, fills Entries in the sheet's column order, and saves.

**Done when:** on an Android device or emulator, a new install reaches a saved HRMO Checklist with marks, times, Late/UT, and Remarks that survive an app restart.

Deliberately not built, and why: Forgot Password and other Admins, because Phase 3 owns them. Checklist list, Dashboard, export, because Phases 1–2 own them. Managing Offices, Statuses, and Employees, because Phase 4 owns it.

### Phase 1 — Export, print, and share a Checklist LATER

Gives HR the sheet-format file they file and send, right after they can fill a Checklist.
Covers US-14, US-16.

- Excel and PDF of one Checklist in the HRMO sheet layout plus Offset.
- Print dialog and share sheet.

**Done when:** an exported HRMO .xlsx opened in Excel matches the sample tab plus Offset columns, the PDF prints on Legal landscape, and Gmail receives it from the share sheet. System spec CW-2 passes.

Deliberately not built, and why: all-Offices workbook, because Phase 2 owns US-15.

### Phase 2 — Dashboard and Checklist history LATER

Adds the at-a-glance view and access to past Checklists once Checklists exist to count.
Covers US-11, US-12, US-13, US-15.

- Checklists tab: browse, filter, edit, delete.
- Dashboard: counts per Attendance Mark per Office for a date, tap for names.
- Export all Offices for a date.

**Done when:** the Dashboard counts only the latest Checklist per Office, its names list matches the Entries, and the all-Offices workbook has one tab per checked Office. System spec CW-1 passes.

## Part two — Administration

### Phase 3 — Admin accounts and Forgot Password LATER

Lets more HR staff log in and recover access, once the single-Admin flow works.
Covers US-3, US-4.

- Forgot Password with a Recovery Code.
- Create, reset, archive, and restore Admins. Change own password.

**Done when:** a locked-out Admin regains access with the Recovery Code, the spent code is rejected, and the last active Admin cannot be archived. System spec CW-3 passes.

### Phase 4 — Manage Offices, Employment Statuses, and Employees LATER

Replaces the fixed starting data with Admin-managed lists.
Covers US-6, US-7, US-8.

- Add, edit, archive, restore, permanently delete Offices, Employment Statuses, Employees.
- Employee transfer between Offices.

**Done when:** an archived Employee is absent from new Checklists and still present in past ones and their exports, and Permanent Delete is blocked while any Checklist refers to the item.
