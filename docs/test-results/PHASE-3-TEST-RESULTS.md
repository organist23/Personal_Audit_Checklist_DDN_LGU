# Phase 3 — Admin accounts and Forgot Password: test results

Date: 2026-12-07
Automated: `npm test` → 170/170 pass.
E2E driver: semi-manual, Expo Go on the user's phone. The user's pass report is the visual approval.

Test scope: as planned. Full E2E run: yes, because the phase changes the schema and session handling. Regression: US-1 (new lost-code steps 7–8), US-2. System: CW-3 (new), CW-1.

Run order: tracer, US-1 steps 1–6, US-2, US-1 steps 7–8 (fresh data), US-3, US-4, CW-3, US-9 to US-16, CW-1 (fresh data), CW-2.

## E2E results (user's report, 2026-12-07: "ok pass")

The user chose the shorter run: steps 2–7 of the run order plus an upgrade check on the phone's existing Phase 2 data (log in, old Checklists still show). US-9 to US-16, CW-1, CW-2 were not rerun: this phase does not change those screens.

| Script | Result |
|---|---|
| tracer | not run |
| US-1 | pass (steps 1–8) |
| US-2 | pass |
| US-3 | pass |
| US-4 | pass |
| US-9 | not run |
| US-10 | not run |
| US-11 | not run |
| US-12 | not run |
| US-13 | not run |
| US-14 | not run |
| US-15 | not run |
| US-16 | not run |
| CW-1 | not run |
| CW-2 | not run |
| CW-3 | pass |
| Upgrade on existing data | pass |

## Step 10 review

- Ponytail review (self): fixed one. New Admin and Reset password closed the tabs while showing the code, which dropped a Checklist's unsaved marks with no warning. They now warn first (5a02e33), tested RED→GREEN.
- Code review: 7 minors, none fixed. Deferred: Reset asks to confirm before it checks the password rules. Forgot password is slightly slower for a username that exists (login works the same). resetPassword returns ok for an unknown id (the screen cannot send one). The return to Account after another Admin's code may race on a slow phone (US-4 passed on the user's phone). The Recovery Code title flickers for one render at login. Lowercase names sort last in the Admin list. Reset password with a bad link shows no message.
- Security review: no findings. SQL uses bound parameters, codes and passwords are stored only as hashes, a code is spent inside one write, archived Admins cannot recover or log in, and the last active Admin cannot be archived.
- Suite after fixes: `npm test` → 172/172.

## Spec coverage

- US-3: fields, right code, spent code, wrong username or code, archived Admin, field rules, codes hashed: tests/data/auth.test.ts and tests/screens/forgotPassword.test.tsx, US-3 script.
- US-4: list, create with code, reset with named confirmation, change own password, archive and restore with named confirmation, Cancel changes nothing, last active Admin blocked, no permanent delete (no delete function exists): tests/data/auth.test.ts and tests/screens/account.test.tsx, US-4 script.
- Phase 0 hand-off (lost code): tests/screens/auth.test.tsx and forgotPassword.test.tsx, US-1 steps 7–8.
- CW-3: script passed.
- MASTER.md look: checked only on the user's phone width.
