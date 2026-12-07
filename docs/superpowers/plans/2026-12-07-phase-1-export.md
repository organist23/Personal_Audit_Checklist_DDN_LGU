# Phase 1: Export, print, and share a Checklist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From a saved Checklist, make the HRMO-layout .xlsx and PDF, print the PDF, and share either file.

**Architecture:** `src/export/sheet.ts` holds pure builders (file name, Daily Summary counts, .xlsx bytes as raw OOXML zipped by fflate, PDF HTML). `src/export/files.ts` writes files to the cache folder and calls expo-print and expo-sharing. The Checklist screen gets "Export ▾", which opens a panel with three actions.

**Tech Stack:** Expo SDK 58 in Expo Go, expo-print, expo-sharing, expo-file-system (`File`, `Paths.cache`), fflate 0.8 (`zipSync`, `strToU8`), Jest.

**Spec:** `spec.md` US-14, US-16, CW-2. Layout source: HRMO tab of `My_Template/sample_data/ATTENDANCE DAILY MONITORING SHEETS.xlsx`.

## Global Constraints

- Expo Go only: no native module outside the Expo SDK. fflate is pure JS.
- Branch `phase-1-export`, stacked on `phase-0-login-checklist`.
- UI uses MASTER.md tokens through `src/ui/theme.ts` and the existing `Button`. No raw hex in components.
- Terms from GLOSSARY.md: Checklist, Entry, Attendance Mark, Office.
- Spec wins over the sample where they differ: margins are 0.25" (sample has 0), and Offset is added.

## Decisions

- **Excel writer:** raw OOXML plus fflate. SheetJS CE cannot write page setup or fonts. exceljs needs Node polyfills that Expo Go lacks.
- **Columns:** A No., B Name of Employee, C Employment status, D Time In, E Time Out, F Present ✓, G Absent ✗, H Late / Undertime, I TO, J PLS, K Leave, L Offset, M Remarks.
- **Widths:** A 11.55, B 27.55, C 16.0, D 15.89, E 15.89, F 15.11, G 15.33, H 15.44, I 15.55, J 13.11, K 13.0, L 13.0 (same as Leave), M 19.0.
- **Rows** (N Entries, last Entry row `R = 7 + N`):
  - Row 1 title, merged A1:M1, height 31.2.
  - Row 3 "LGU/Office: X", row 4 "Date: December 7, 2026", row 5 "Time : 8:10 AM". Heights 18.
  - Row 7 headers, height 31.2.
  - Rows 8..R Entries, height 26.25.
  - Row R+4 "  Daily Summary", merged A:H, height 18.
  - Row R+6 summary headers, height 28.8: Total Employees, Present, Absent, Late, TO, PLS, On Leave, Offset (A..H).
  - Row R+7 counts, height 33.75.
- **Cell styles** (copied from the sample):

  | Cells | Font | Align | Border |
  |---|---|---|---|
  | Title | Calibri 24 bold | center, center | no |
  | Rows 3–5 | Calibri 14 bold | left | no |
  | Headers | Calibri 12 bold | center, center, wrap | thin |
  | No. | Calibri 11 | center, center | thin |
  | Name, status | Times New Roman 12 | vertical center, wrap | thin |
  | Time In/Out | Arial 14 | center, center | thin |
  | Marks, Late/UT, Remarks | Calibri 14 | vertical center, wrap | thin |
  | Summary title | Calibri 13.5 bold | center, center | no |
  | Summary headers | Calibri 11 bold | center, center, wrap | thin |
  | Summary counts | Calibri 11 | center, center | thin |

- **Page setup:** `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`, `<pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0" footer="0"/>`, `<pageSetup paperSize="5" orientation="landscape" fitToWidth="1" fitToHeight="0"/>`.
- **PDF:** HTML table with the same rows, column widths as percentages of the width sum, `@page { size: legal landscape; margin: 0.25in }`. `printToFileAsync({ html, width: 1008, height: 612 })`, then the file is moved to the export name.
- **Cancel vs failure:** a failure while building or writing the file shows "Could not create the file. Try again." and shares nothing. A rejection from `printAsync` or `shareAsync` is treated as cancel: no message. On Android these only reject when the dialog is dismissed.
- **Export flow:** "Export ▾" sits beside Save in the sticky bar, as in mockup screen 2. With unsaved changes it asks "Save changes first?" with Cancel / Save. Save runs the existing save, and the panel opens only if the save succeeds. The panel has "Share Excel (.xlsx)", "Print PDF" and "Share PDF". Each action shows a loading state, and a running action blocks a second tap.

## Review Focus

1. Office name, Employee name or Remarks with `&`, `<`, `"` or `'`: the .xlsx still opens and the PDF shows the text as typed. The Task 1 test uses Remarks `"A&B <1>"`.
2. Names with Ñ or other non-ASCII characters show correctly in Excel and the PDF (UTF-8). The Task 1 test uses `PEÑA`.
3. An Office name with `/` or `:` gives a valid file name, while the sheet still shows the original name. Task 1 test.
4. A Checklist with every Entry unmarked: all counts 0 except Total. Task 1 test.
5. Exporting twice for the same Checklist overwrites the earlier file and does not throw "already exists". Task 2 test (`write`/`move` called with overwrite).

---

### Task 1: Sheet builders

**Files:**
- Create: `src/export/sheet.ts`
- Test: `tests/export/sheet.test.ts`
- Create: `scripts/check_xlsx.py` (openpyxl reader check, run by hand)
- Modify: `package.json` (`npm i fflate`)

**Interfaces:**
- Consumes: `Checklist`, `Entry` from `src/data/checklists.ts`. `formatDate`, `formatTime` from `src/time.ts`.
- Produces:
  - `exportName(officeName: string, date: string, time: string, ext: 'xlsx' | 'pdf'): string`
  - `dailySummary(entries: Entry[]): { total, present, absent, late, to, pls, leave, offset: number }`
  - `checklistXlsx(c: Checklist): Uint8Array`
  - `checklistHtml(c: Checklist): string`

- [ ] **Step 1: Write the failing tests.** Build the Checklist from the real seed with `openTestDb`, `startChecklist` HRMO `2026-12-07` `08:10`, `saveEntries`: JOANNE P plus LATE, times 08:15–17:00; RELITA LEAVE with Remarks `A&B <1>`; one OFFSET. Unzip with fflate `unzipSync`.
  - `exportName('HRMO','2026-12-07','08:10','xlsx')` → `HRMO_2026-12-07_0810.xlsx`. `exportName('A/B: C', …,'pdf')` → `A-B- C_2026-12-07_0810.pdf`.
  - `dailySummary` on the saved Entries → `{ total: 10, present: 1, absent: 0, late: 1, to: 0, pls: 0, leave: 1, offset: 1 }`. All unmarked → only total 10.
  - The xlsx zip has `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml`, `xl/worksheets/sheet1.xml`.
  - The sheet XML contains:
    - merges `A1:M1` and `A21:H21` (R = 17, so the summary title is row 21, as in the sample)
    - `<pageSetup paperSize="5" orientation="landscape" fitToWidth="1" fitToHeight="0"/>` and the 0.25 margins
    - header texts A7..M7 in column order
    - for JOANNE's row: F `☑`, G/I/J/K/L `☐`, H `Late`, D `8:15 AM`, E `5:00 PM`
    - Remarks escaped as `A&amp;B &lt;1&gt;`
    - `Date: December 7, 2026` and `Time : 8:10 AM`
    - summary counts row 24: `10,1,0,1,0,0,1,1`
    - `<col>` widths and `ht` values from Decisions
  - The styles XML has fonts `Calibri` 24 bold, `Times New Roman` 12 and `Arial` 14.
  - `checklistHtml` contains `size: legal landscape`, `☑`, `A&amp;B &lt;1&gt;`, and all 13 headers.
  - A name with `Ñ` survives the zip round trip (`strFromU8` of the sheet contains it).
- [ ] **Step 2: Run** `npx jest tests/export/sheet.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `src/export/sheet.ts` per Decisions. Cells use `t="inlineStr"` (no sharedStrings). One `esc()` handles `& < > " '`. Strings go through fflate `strToU8`.
- [ ] **Step 4: Run** the test. Expected: PASS. Mutation check: drop the `esc()` call and flip the mark ☑/☐ condition. Each must go red.
- [ ] **Step 5: Reader check.** A throwaway node script writes the test's xlsx to the scratchpad. Then run `python -I -X utf8 scripts/check_xlsx.py <file>`, which asserts merges, fonts, widths, heights, orientation, paperSize 5 and margins with openpyxl. Expected: `OK`. Open the same file in Excel on the PC and compare it side by side with the HRMO tab.
- [ ] **Step 6: Commit** `feat: HRMO-layout xlsx and PDF builders (US-14)`.

### Task 2: Write, print, share

**Files:**
- Create: `src/export/files.ts`
- Test: `tests/export/files.test.ts`

**Interfaces:**
- Consumes: Task 1 builders.
- Produces:
  - `writeXlsx(c: Checklist): Promise<string>` (uri)
  - `writePdf(c: Checklist): Promise<string>` (uri)
  - `printFile(uri: string): Promise<void>`
  - `shareFile(uri: string): Promise<void>` (mime type from the extension)

- [ ] **Step 1: Failing tests.** Mock `expo-file-system` (`File` records `write(bytes)`, `move(dest, opts)`, `uri`; `Paths.cache` = `'file:///cache/'`), `expo-print` and `expo-sharing` at the boundary.
  - `writeXlsx` writes bytes that unzip to a workbook, to `file:///cache/HRMO_2026-12-07_0810.xlsx`.
  - `writePdf` calls `printToFileAsync` with `width: 1008, height: 612` and the Task 1 HTML, then moves the result to `…/HRMO_2026-12-07_0810.pdf` with `{ overwrite: true }`.
  - The xlsx write overwrites an existing file (create or write with overwrite).
  - `shareFile` passes `mimeType` `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` or `application/pdf`, plus `dialogTitle`.
  - `printFile(uri)` calls `printAsync({ uri })`.
- [ ] **Step 2: Run** `npx jest tests/export/files.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `new File(Paths.cache, name)`.
- [ ] **Step 4: Run.** Expected: PASS. Mutation check: drop `overwrite` and swap the mime map. Each must go red.
- [ ] **Step 5: Commit** `feat: write, print, share export files (US-14, US-16)`.

### Task 3: Export on the Checklist screen

**Files:**
- Modify: `src/app/(tabs)/checklists/[id].tsx` (sticky bar: Save and "Export ▾" ghost side by side, plus the panel)
- Test: `tests/screens/exportChecklist.test.tsx`

**Interfaces:**
- Consumes: Task 2 functions. The existing `save()` is changed to return `Promise<boolean>`.

- [ ] **Step 1: Failing screen tests.** Same harness as `fillChecklist.test.tsx`. Mock `src/export/files` functions as jest fns, because files.ts is already tested and the native modules are the outer boundary.
  - With no changes, "Export ▾" shows the buttons "Share Excel (.xlsx)", "Print PDF" and "Share PDF".
  - "Share Excel (.xlsx)" calls `writeXlsx` with the loaded Checklist, then `shareFile` with its uri.
  - "Print PDF" calls `writePdf`, then `printFile`. "Share PDF" calls `writePdf`, then `shareFile`.
  - With a mark changed and not saved, "Export ▾" calls `Alert.alert('Save changes first?', …)`.
    - Cancel: no panel, `writeXlsx` is not called.
    - Save: the Entry is stored in the DB and the panel opens.
  - `writeXlsx` rejects: "Could not create the file. Try again." is shown and `shareFile` is not called.
  - `shareFile` rejects: no error text, the screen stays.
  - Two quick taps on "Share Excel (.xlsx)" call `writeXlsx` once.
- [ ] **Step 2: Run** `npx jest tests/screens/exportChecklist.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** The panel is a `View` above the buttons using `ui.card` and theme spacing, with `Button` variant ghost for each action. Reuse the `running` ref pattern and the sticky `message` line. Each button has a visible label, a minimum height of 48 and a loading state.
- [ ] **Step 4: Run** the file, then `npm test`. Expected: all pass. Mutation check: remove the dirty guard and remove the catch around `shareFile`. Each must go red.
- [ ] **Step 5: Commit** `feat: Export panel on Checklist (US-14, US-16)`.

### Task 4: Semi-manual E2E scripts and results file

**Files:**
- Create: `tests/e2e/features/us-14-export.md`, `tests/e2e/features/us-16-print-share.md`, `tests/e2e/system/cw-2-daily-report.md`
- Create: `docs/test-results/PHASE-1-TEST-RESULTS.md`, starting with `BLOCKED: semi-manual E2E in Expo Go not yet run by the user`

- [ ] **Step 1: Write the scripts**, one step and one expected result per line:
  - US-14: export HRMO, open the .xlsx in Excel and compare with the HRMO tab. Then an Office with "/" in its name, and unsaved changes then Cancel.
  - US-16: open the print dialog and preview the Legal landscape page, cancel print, share to Gmail and receive it, cancel share.
  - CW-2: log in, start a Checklist, fill it, save, export, share.
- [ ] **Step 2: Run** `npx expo export --platform android`. Expected: the bundle builds. This proves the new modules resolve for Expo Go.
- [ ] **Step 3: Commit** `test: Phase 1 semi-manual E2E scripts`.

---

## Test scope

```
Feature: Phase 1, US-14, US-16
Seams: US-14 e2e: xlsx opens in Excel and matches the HRMO tab, PDF page is Legal landscape | integration: layout cells, styles, merges, widths, heights, page setup, summary counts, escaping, UTF-8, file-name cleaning, unsaved-changes guard (catches wrong cells, counts, XML that breaks the file; misses how Excel and the print driver render it)
       US-16 e2e: print dialog opens, Gmail receives the file, cancel leaves no error | integration: right uri and mime passed, write failure shows error and shares nothing, rejection treated as cancel, double-tap guard (catches wiring; misses real Android dialogs and app list)
Feature tests: unit and integration for src/export and the Export panel, E2E for US-14, US-16
Regression E2E: none, Phase 0 is not merged; CW-2 reruns its stories US-2, US-9, US-10
System E2E: CW-2
Full E2E run: yes, CW-2 is shipped by this phase (user runs every script in tests/e2e/ in Expo Go)
```
