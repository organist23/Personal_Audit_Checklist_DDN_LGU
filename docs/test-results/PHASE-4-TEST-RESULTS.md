# Phase 4 — Manage Offices, Employment Statuses, and Employees: test results

Date: 2026-12-07
Status: BLOCKED until the user's Expo Go run.
Automated: `npm test` → 213/213 pass.
E2E driver: semi-manual, Expo Go on the user's phone. The user's pass report is the visual approval.

Test scope: as planned. Full E2E run: yes, because Phase 3 skipped US-9 to US-16, CW-1, CW-2, and this phase changes the lists every Checklist reads. Regression: US-9, US-10, US-11, US-13, US-14. System: CW-1.

Run order: tracer and US-1 (fresh data), US-2, US-9 to US-16, CW-2, US-6, US-7, US-8, then CW-1 (fresh data). US-6 to US-8 change the lists, so they run after the scripts that expect the starting data.

## E2E results

| Script | Result |
|---|---|
| tracer | |
| US-1 | |
| US-2 | |
| US-6 | |
| US-7 | |
| US-8 | |
| US-9 | |
| US-10 | |
| US-11 | |
| US-12 | |
| US-13 | |
| US-14 | |
| US-15 | |
| US-16 | |
| CW-1 | |
| CW-2 | |
