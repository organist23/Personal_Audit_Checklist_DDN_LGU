# Fix 2026-12-07: plain bold mark buttons

Feature: Checklist screen mark buttons (US-10 look only, no condition changes)
Seams: integration: each Employee card shows the six buttons as bold P, A, TO, PLS, L, Off with no ☐/☑/✓/✗, screen-reader names stay "Present ✓, NAME" and so on (catches wrong or missing labels, misses how it looks on a phone) | e2e: user's Expo Go visual check of the Checklist screen (catches size, weight, fill color, fit in the 3-column grid, misses nothing visual)
Feature tests: integration in tests/screens/fillChecklist.test.tsx
Regression E2E: US-10 script, its steps name the old "☐ Present ✓" text
System E2E: none, no flow changes
Full E2E run: no, look-only change

## Results

- Integration: `mark buttons show short bold labels with no box or tick symbols, chosen or not` RED (showed "☑ Present ✓") then GREEN. `npm test` 217/217.
- E2E: user's Expo Go visual check of the Checklist screen, 2026-12-07: pass.
- Seams were written after the code, not approved first. Recorded here.
