# Spec: Personnel Audit Checklist

## Goal
HR Admins on one shared Android phone record each Office's daily attendance Checklist in the sample sheet's format, see counts per Office and Attendance Mark on a dashboard, and export, print, or share any Checklist as Excel or PDF matching the sheet, with all data kept on the phone.

## Assumptions
- Repo: https://github.com/organist23/Personal_Audit_Checklist_DDN_LGU.git (empty except README). Cloned into this folder. Work commits to `main`.
- Stack: Expo (React Native), Android first, SQLite on the device. Print, Excel writing, and the share sheet come from Expo and an Excel library.
- The app runs in Expo Go, so the user tests it by scanning a QR code on their phone. Only modules bundled in Expo Go and pure-JavaScript libraries are used. No custom native code or development build.
- One shared phone. Every user is an Admin. No roles.
- Times are Philippine time (Asia/Manila).
- Starting data comes from `My_Template/sample_data/ATTENDANCE DAILY MONITORING SHEETS.xlsx`: 21 Offices (one per tab, "DTI,PNP,DILG" and "SUB OFFICE" stay as single Offices) and their Employees. Cleaned once: the duplicate "BENEDICK C. BAYLE" in GSO is kept once, the `#REF!` row number is dropped.
- Terms are defined in `GLOSSARY.md`.
- Decisions: `docs/adr/0001-local-only-single-phone.md` all data in SQLite on one phone, no server, sync, or backup.

## Design references
- Design system: `design-system/personnel-audit-checklist/MASTER.md` ("App Rules" section first). Reference screens: `design-system/personnel-audit-checklist/mockup.html`.
- Printed outputs: the Checklist export matches the HRMO tab of `ATTENDANCE DAILY MONITORING SHEETS.xlsx`, plus an Offset column after Leave and an Offset column at the end of the Daily Summary (see US-14).
- Screen widths: Android phone portrait, 360 dp and 412 dp.

## User Stories

### US-1: Create the first Admin
Changed 2026-12-07: opens the Checklists tab until the Dashboard ships in Phase 2.
**As** the first HR user, **I want** to create an Admin account on first launch, **so that** the app is protected from the start.

**Accepts when:**
- [ ] On first launch, with no Admin stored, the app shows only the "Create first Admin" screen.
- [ ] The Admin enters full name, username, password, and password confirmation, and the account is saved.
- [ ] After saving, the app shows a Recovery Code once with a "I wrote it down" confirmation, then opens the Dashboard logged in (the Checklists tab until Phase 2).
- [ ] Passwords are stored hashed, never as plain text.
- [ ] Matches MASTER.md at each screen width in Design references.

**Rejects when:**
- [ ] Password is shorter than 6 characters, or confirmation differs: field error shown, nothing saved.
- [ ] Username is empty or already used: field error shown, nothing saved.
- [ ] Once any Admin exists, the "Create first Admin" screen is never shown again.
- [ ] Tapping Save twice creates only one Admin.

### US-2: Log in and log out
Changed 2026-12-07: opens the Checklists tab until the Dashboard ships in Phase 2.
**As** an Admin, **I want** to log in with username and password and stay logged in until I log out, **so that** only HR uses the app.

**Accepts when:**
- [ ] Correct username and password opens the Dashboard (the Checklists tab until Phase 2).
- [ ] Closing and reopening the app keeps the Admin logged in.
- [ ] Logout from the Account tab returns to the Login screen.
- [ ] Matches MASTER.md at each screen width in Design references.

**Rejects when:**
- [ ] Wrong username or password: one message "Incorrect username or password", no hint which one.
- [ ] An archived Admin cannot log in.
- [ ] After logout, no screen except Login and Forgot Password can be opened.

### US-3: Forgot password with a Recovery Code
**As** an Admin who forgot the password, **I want** to set a new one with my Recovery Code, **so that** I am not locked out without a server.

**Accepts when:**
- [ ] From Login, "Forgot password" asks for username, Recovery Code, and a new password twice.
- [ ] A correct code sets the new password, spends the code, and shows a new Recovery Code once.
- [ ] Recovery Codes are stored hashed.
- [ ] Matches MASTER.md at each screen width in Design references.

**Rejects when:**
- [ ] Wrong username or code: one message "Username or Recovery Code is incorrect", password unchanged.
- [ ] A spent code is rejected.
- [ ] New password shorter than 6 characters or not matching: field error, nothing changed.

### US-4: Manage Admin accounts
**As** an Admin, **I want** to create other Admins, reset their passwords, and archive them, **so that** HR staff each have their own login.

**Accepts when:**
- [ ] The Account tab lists Admins and lets an Admin create one (same fields and rules as US-1), shown with a new Recovery Code once.
- [ ] An Admin can reset another Admin's password, after a confirmation naming that Admin. That Admin gets a new Recovery Code shown once.
- [ ] An Admin can change their own password by entering the current one.
- [ ] An Admin can archive and restore other Admins, after a confirmation naming the Admin.

**Rejects when:**
- [ ] Archiving the last active Admin is blocked with a message.
- [ ] Cancel on any confirmation changes nothing.
- [ ] Admins are never permanently deleted, only archived, so "last edited by" on Checklists always names a real Admin.

### US-5: Pre-loaded Offices and Employees
**As** an Admin, **I want** the app to start with the Offices and their Employees from the LGU's files, **so that** I can check attendance on day one.

_Changed 2026-12-07 (user decision): Job Order Employees come from the current 2026 list, `LIST OF EMPLOYEES (JO,COS) JAN 2026.xlsx`, OCTOBER tab, with Position. The list's Office spellings map to the sheet's Offices (MAYORS OFFICE → MAYOR'S OFFICE, MHO → RHU, MTO/MARKET → MARKET, MCRO → LCR, DILG → DTI,PNP,DILG). Its other Offices are added after the sheet's 21. Rows with no OFFICE ASSIGNMENT are left out and added in Manage._

**Accepts when:**
- [ ] On first launch the database holds the 21 Offices in the attendance file's tab order, then the 2026 list's new Offices. Permanent, Co-terminous, Casual, and Contract Employees come from the attendance file, with name split into Last, First, Middle initial, and Ext. Job Order Employees come from the 2026 list, with Last, First, Middle, Ext, and Position.
- [ ] Employment Statuses Permanent, Co-terminous, Casual, Contract, Job Order exist, in that order.
- [ ] GSO holds "BENEDICK C. BAYLE" once.

**Rejects when:**
- [ ] Reopening the app never loads the starting data a second time.

### US-6: Manage Offices
**As** an Admin, **I want** to add, rename, archive, restore, and permanently delete Offices, **so that** the list matches the LGU.

**Accepts when:**
- [ ] The Manage tab lists active Offices, with archived ones in a separate "Archived" view.
- [ ] Add and rename save with a success message.
- [ ] Archive hides the Office from new Checklists, from the Dashboard's Office list, and from Employee forms. Its past Checklists still show and export under its name.
- [ ] Restore returns an archived Office to the active list.
- [ ] Permanent Delete asks the Admin to type the Office name, then removes it.

**Rejects when:**
- [ ] Empty name or a name already used (ignoring case): field error, nothing saved.
- [ ] Permanent Delete is blocked when any Checklist or Employee refers to the Office, with a message saying to archive it instead.
- [ ] Cancel, or a typed name that does not match, changes nothing.

### US-7: Manage Employment Statuses
**As** an Admin, **I want** to add, rename, reorder, archive, restore, and permanently delete Employment Statuses, **so that** new appointment types can be recorded.

**Accepts when:**
- [ ] Add, rename, archive, and restore work as in US-6.
- [ ] The order set here is the order Employees are grouped in on Checklists and exports.
- [ ] Permanent Delete asks the Admin to type the status name, then removes it.

**Rejects when:**
- [ ] Empty or duplicate name (ignoring case): field error, nothing saved.
- [ ] Permanent Delete is blocked when any Employee or Entry refers to the status.
- [ ] An archived status cannot be picked for an Employee, but Employees who already have it keep it.

### US-8: Manage Employees
**As** an Admin, **I want** to add, edit, transfer, archive, restore, and permanently delete Employees, **so that** each Office's Checklist lists the right people.

**Accepts when:**
- [ ] The Manage tab lists Employees with search by name and filters by Office and Employment Status. Archived Employees are in a separate view.
- [ ] Add and edit take Last name, First name, Middle name, Ext (optional), Office, Employment Status, and Position (optional).
- [ ] Changing an Employee's Office (transfer) puts them on that Office's new Checklists. Past Checklists keep them under the old Office.
- [ ] Archive removes the Employee from new Checklists and keeps them on past Checklists and exports.
- [ ] Permanent Delete asks the Admin to type the Employee's last name, then removes them.

**Rejects when:**
- [ ] Missing Last name, First name, Office, or Employment Status: field error, nothing saved.
- [ ] Same Last, First, Middle, and Ext already active in the same Office: error, nothing saved.
- [ ] Permanent Delete is blocked when any Entry refers to the Employee, with a message saying to archive instead.
- [ ] Tapping Save twice saves once.

### US-9: Start a Checklist for an Office
**As** an Admin, **I want** to pick an Office and start its Checklist for a date and time, **so that** I record that Office's attendance.

**Accepts when:**
- [ ] "New checklist" asks for the Office first, then date and time, defaulting to now (Asia/Manila), both editable.
- [ ] The new Checklist holds one unmarked Entry for every active Employee of that Office, grouped by Employment Status order, then sorted by last name.
- [ ] Names show as First, Middle initial, Last, Ext, in capitals (for example "JOANNE M. ESTRADA").

**Rejects when:**
- [ ] A Checklist for the same Office, date, and time already exists: the app opens that one and creates no duplicate.
- [ ] Archived Offices are not offered.
- [ ] An Office with no active Employees cannot start a Checklist, with a message.

### US-10: Fill in Entries
**As** an Admin, **I want** to fill each Employee's Entry in the sheet's column order, **so that** the Checklist matches the paper sheet.

**Accepts when:**
- [ ] Each Entry card shows No., Name, Employment Status, then Time In, Time Out, the mark buttons Present ✓, Absent ✗, TO, PLS, Leave, Offset, then Late / Undertime (— / Late / UT), then Remarks.
- [ ] Choosing a mark selects only that mark (☑, colored) and clears any other. Tapping the chosen mark again clears it.
- [ ] Any mark can be chosen for any Employee.
- [ ] Time In and Time Out are optional times. Remarks is optional free text.
- [ ] "Mark all unmarked Present" marks only Entries with no mark.
- [ ] A search box filters cards by name, and "Unmarked only" shows only Entries with no mark.
- [ ] The header shows Office, date, time, and "X of N marked".
- [ ] Save stores all Entries, records the logged-in Admin and the time as "last edited by / at", and shows a success message.
- [ ] Matches MASTER.md and the Checklist screen in mockup.html at each screen width in Design references.

**Rejects when:**
- [ ] Late / Undertime can be set only when the mark is Present. Changing the mark away from Present clears it.
- [ ] Time Out earlier than Time In: field error, not saved.
- [ ] Leaving the screen with unsaved changes asks "Discard changes?". Cancel keeps the Admin on the screen with changes intact.
- [ ] Tapping Save twice saves once.

### US-11: Browse and edit Checklists
**As** an Admin, **I want** to browse past Checklists and edit any of them, **so that** I can correct mistakes.

**Accepts when:**
- [ ] The Checklists tab lists Checklists newest first, each showing Office, date, time, Employee count, marked count, and last edited by / at.
- [ ] Filters by Office and by date narrow the list.
- [ ] Opening a Checklist allows the same editing as US-10, at any time.
- [ ] Editing the date or time moves the Checklist to that date and time.

**Rejects when:**
- [ ] Changing date or time to one that another Checklist of the same Office already has: error, not saved.

### US-12: Delete a Checklist
**As** an Admin, **I want** to permanently delete a Checklist, **so that** a wrong one does not stay in the records.

**Accepts when:**
- [ ] Delete shows a confirmation naming the Office, date, and time, and asks the Admin to type the Office name.
- [ ] Confirming removes the Checklist and its Entries, and the Dashboard no longer counts it.

**Rejects when:**
- [ ] Cancel, or a typed name that does not match, changes nothing.

### US-13: Dashboard
**As** an Admin, **I want** to see who is Present, Absent, Late, on TO, PLS, Leave, or Offset per Office for a date, **so that** I know the LGU's attendance at a glance.

**Accepts when:**
- [ ] The Dashboard shows a date, defaulting to today, that the Admin can change.
- [ ] Totals show counts for Present, Absent, Late/UT, TO, PLS, Leave, Offset, and Unmarked across all Offices, using each Office's latest Checklist on that date.
- [ ] Each active Office shows its latest Checklist's time and its counts, or "Not checked" when it has none that date.
- [ ] Tapping a count lists the Employees behind it, with Office and Remarks.
- [ ] Filters by Office and Employment Status change every count and list.
- [ ] Matches MASTER.md and the Dashboard screen in mockup.html at each screen width in Design references.

**Rejects when:**
- [ ] An earlier Checklist of the same Office on the same date is never counted.
- [ ] Late/UT is never counted for an Entry whose mark is not Present.

### US-14: Export a Checklist as Excel or PDF
**As** an Admin, **I want** to export a Checklist as an Excel file or PDF in the sheet's format, **so that** I can file, print, or send a soft copy.

**Accepts when:**
- [ ] The .xlsx copies the HRMO tab: title "LGU EMPLOYEES DAILY ATTENDANCE MONITORING SHEET" merged across all columns in Calibri 24 bold. "LGU/Office: <Office>", "Date: <Month D, YYYY>", and "Time : <h:mm AM>" in Calibri 14 bold.
- [ ] Columns in order: No., Name of Employee, Employment status, Time In, Time Out, Present ✓, Absent ✗, Late / Undertime, TO, PLS, Leave, Offset, Remarks. Headers in Calibri 12 bold, centered, wrapped, bordered.
- [ ] One row per Entry numbered 1 to N. Name and status in Times New Roman 12. The chosen mark shows ☑ and the other mark cells show ☐. Late / Undertime shows "Late", "UT", or blank. Every cell is bordered.
- [ ] A "Daily Summary" block below shows Total Employees, Present, Absent, Late, TO, PLS, On Leave, Offset, with counts filled. Total counts every Entry, Unmarked included. Late counts both Late and UT.
- [ ] Page setup is Landscape, Legal paper, 0.25" margins, fitted to one page wide.
- [ ] The PDF shows the same layout on Landscape Legal.
- [ ] Files are named `<Office>_<YYYY-MM-DD>_<HHMM>.xlsx` or `.pdf`.
- [ ] Column widths and row heights follow the HRMO tab.
- [ ] The print matches the HRMO tab of `ATTENDANCE DAILY MONITORING SHEETS.xlsx` plus the Offset columns.

**Rejects when:**
- [ ] Exporting a Checklist with unsaved changes asks to save first. Cancel exports nothing.
- [ ] Characters not allowed in file names (such as "/" or ":") in an Office name are replaced with "-" in the file name only.

### US-15: Export all Offices for a date
**As** an Admin, **I want** one workbook with a tab per Office for a date, **so that** I can send the whole day in one file.

**Accepts when:**
- [ ] "Export all offices" for a date makes one .xlsx with one tab per Office that has a Checklist that date (the latest one), in Office order, each tab in the US-14 layout.
- [ ] The same action can produce one PDF with one page per Office.
- [ ] Files are named `All-Offices_<YYYY-MM-DD>.xlsx` or `.pdf`.

**Rejects when:**
- [ ] No Checklist exists that date: message, no file.
- [ ] Tab names longer than Excel's 31-character limit or with characters Excel forbids are shortened or cleaned, never causing a failed export.

### US-16: Print and share
**As** an Admin, **I want** to print an export or share it to email and other apps, **so that** offices get soft and hard copies.

**Accepts when:**
- [ ] After an export, "Print" opens Android's print dialog with the PDF.
- [ ] "Share" opens Android's share sheet with the .xlsx or .pdf attached, listing installed apps such as Gmail, Messenger, and Drive.

**Rejects when:**
- [ ] Cancelling print or share leaves the app on the same screen with no error.
- [ ] A failed file write shows an error message and shares nothing.

## Critical workflows
- CW-1: First day: US-1 → US-5 → US-9 → US-10 → US-13
- CW-2: Daily report: US-2 → US-9 → US-10 → US-14 → US-16
- CW-3: Locked out: US-3 → US-2

## Out of Scope
- Cloud backend, sync between phones, backup and restore (ADR 0001).
- Email password reset (no server).
- iOS build, tablet layout, dark mode, LGU seal.
- Importing employees from Excel inside the app. The starting data is loaded once from the two sample files.
- Rate, Source of Fund, Work Station, and contract dates for Employees.
- Admin-defined checklist columns. Columns are fixed.
- Leave type, TO number, or other details per mark. Remarks covers them.
- Auto-lock after inactivity.
- Dashboard date ranges and charts.
- Signature lines ("Prepared by / Noted by") on exports.
