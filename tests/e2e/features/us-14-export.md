# US-14: Export a Checklist as Excel or PDF

Logged in. Open the HRMO Checklist for today (start it if needed).

1. Mark JOANNE M. ESTRADA Present ✓ + Late with Time In 8:15 AM and Time Out 5:00 PM, RELITA M. BARAYA Leave with Remarks "Sick leave, 2 days", one Employee Offset, one Absent ✗. Tap Save.
   - Expect: "Saved".
2. Mark one more Employee TO and do not save. Tap "Export ▾".
   - Expect: "Save changes first?" dialog. Tap Cancel: no export buttons appear, the TO mark is still there.
3. Tap "Export ▾" again, then Save in the dialog.
   - Expect: "Saved", then the buttons "Share Excel (.xlsx)", "Print PDF", "Share PDF".
4. Tap "Share Excel (.xlsx)", pick Gmail, send it to your own email.
   - Expect: the attachment is named `HRMO_<today>_<HHMM>.xlsx`.
5. On the PC, open the attachment in Excel next to the HRMO tab of `ATTENDANCE DAILY MONITORING SHEETS.xlsx`.
   - Expect: same title, "LGU/Office: HRMO", "Date: <Month D, YYYY>", "Time : <h:mm AM>", the same columns plus Offset after Leave, ☑ on the chosen marks and ☐ on the others, "Late" under Late / Undertime for JOANNE, the remark for RELITA, every cell bordered.
   - Expect: Daily Summary below with Total Employees 10 and the counts you marked, plus Offset at the end.
   - Expect: File → Print preview shows Landscape, Legal, all columns on one page.
6. Repeat step 4 with "Share PDF" and open the PDF.
   - Expect: the same layout on a Legal landscape page.
7. Start a Checklist for MAYOR'S OFFICE and for DTI,PNP,DILG, save, and Share Excel each.
   - Expect: files `MAYOR'S OFFICE_<today>_<HHMM>.xlsx` and `DTI,PNP,DILG_<today>_<HHMM>.xlsx`, and both open in Excel.
