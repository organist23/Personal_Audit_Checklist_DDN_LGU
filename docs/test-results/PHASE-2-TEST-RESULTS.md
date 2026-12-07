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
