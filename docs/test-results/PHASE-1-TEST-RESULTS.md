# Phase 1 — Export, print, and share a Checklist: test results

Date: 2026-12-07
Automated: `npm test` → 94/94 pass. Typecheck clean. expo-doctor 17/17. Android bundle exports (1413 modules).
Reader check: the generated HRMO .xlsx opened in openpyxl with the expected merges, fonts, widths, heights, Landscape, Legal (paperSize 5), 0.25" margins, fit to one page wide, and Daily Summary counts.
E2E driver: semi-manual, Expo Go on the user's phone. The user's pass report is the visual approval.

Test scope: as planned. Flaky: one pre-commit run failed once on 2026-12-07 (test not identified); 5 reruns passed 97/97. Full E2E run: yes, because the phase adds dependencies (expo-print, expo-sharing, expo-file-system, fflate). Regression: US-10 (the Checklist screen changed), covered by the full run.

## E2E results (user's report, 2026-12-07)

| Script | Result |
|---|---|
| tracer | pass |
| US-1 | pass |
| US-2 | pass |
| US-9 | pass |
| US-10 | pass |
| US-14 | pass (PDF passed on recheck after 3ac064e) |
| US-16 | pass (Print PDF and Share PDF passed on recheck after 3ac064e) |
| CW-2 | pass |

## Failures and fixes after the first pass

- PDF text overflow (PERMANENT past its border): found by rendering the PDF HTML in headless Chrome. Fixed with a 90% page scale like Excel's fit to page (76abd32).
- Print PDF and Share PDF showed "Could not create the file" on the phone. The step that moved the printed file to the export name failed in Expo Go. The exact error was not captured. The PDF is now written from base64 like the .xlsx (3ac064e). The user's recheck passed. Export errors now log `Export failed:` to the Expo terminal.

## Step 10 review

- Ponytail review (self): nothing to fix.
- `/code-review`: 9 findings. Fixed 1 and 4 (the open export panel after an edit exported old marks), 3 (`#` and `%` in file names) and 6 (control characters in Remarks). Ruled 2, 8 and 9. Deferred 5 and 7 as minor.
- `/security-review`: no vulnerabilities.

## Spec coverage

| Condition | Test (file: name) |
|---|---|
| US-14 title, LGU/Office, Date, Time, fonts | export/sheet: the sheet copies the HRMO tab header…, fonts match the HRMO tab |
| US-14 columns in order, headers styled | export/sheet: the sheet copies the HRMO tab header… (A7–M7) |
| US-14 rows 1..N, ☑/☐, Late/UT, borders | export/sheet: each Entry row shows…; openpyxl reader check (borders) |
| US-14 Daily Summary counts, Total incl. Unmarked, Late incl. UT | export/sheet: Daily Summary counts…, the Daily Summary block sits 4 rows below… |
| US-14 Landscape, Legal, 0.25", fit one page wide | export/sheet: the sheet copies the HRMO tab… (pageSetup, margins, fitToPage) |
| US-14 PDF same layout on Legal landscape | export/sheet: the PDF page is Legal landscape…; export/files: PDF export prints Legal landscape HTML…; E2E us-14 step 6 |
| US-14 file names | export/sheet: file names are <Office>_<YYYY-MM-DD>_<HHMM>…, "#" and "%" in an Office name…; export/files: Excel export is written… |
| US-14 widths and heights | export/sheet: the sheet copies the HRMO tab… (cols, rows) |
| US-14 matches the HRMO tab when printed | E2E us-14 step 5 (user, Excel on PC) |
| US-14 unsaved changes ask to save first, Cancel exports nothing | screens/exportChecklist: Export with unsaved changes asks to save first…, Save in that prompt stores the marks…, editing a mark while the export buttons are open… |
| US-14 forbidden characters replaced in file name only | export/sheet: file names are…, the sheet copies… (A3 keeps the name) |
| US-16 Print opens the print dialog with the PDF | screens/exportChecklist: Print PDF opens the print dialog…; export/files: printing opens the print dialog…; E2E us-16 step 1 |
| US-16 Share opens the share sheet with the file | screens/exportChecklist: Share Excel writes…; export/files: sharing passes the file type…; E2E us-16 steps 3, 5 |
| US-16 cancel leaves the screen with no error | screens/exportChecklist: cancelling the share sheet or print dialog…; E2E us-16 steps 2, 4 |
| US-16 failed file write shows an error, shares nothing | screens/exportChecklist: a failed file write shows… |
