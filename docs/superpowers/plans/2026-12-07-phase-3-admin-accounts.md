# Phase 3: Admin accounts and Forgot Password Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A locked-out Admin sets a new password with the Recovery Code. Admins create, reset, archive, and restore other Admins and change their own password. A Recovery Code lost when the app was killed is replaced by a new one.

**Architecture:**
- New functions in `src/data/auth.ts`, and schema version 2 adds `admins.recovery_pending`.
- `pendingCode` in `DbProvider` becomes `{ code, forName }` so the existing Recovery Code screen can show a code for another Admin or for a logged-out Admin.
- New screens: Forgot password (before login), and New Admin, Reset password, Change password (pushed from the Account tab).

**Tech Stack:** as Phase 2 (Expo SDK 58 in Expo Go, expo-sqlite, expo-router, expo-crypto, Jest).

**Spec:** `spec.md` US-3, US-4, CW-3. Plus the Phase 0 hand-off in `roadmap.md`: a Recovery Code is lost if the app is killed while it shows.

## Global Constraints

- Expo Go only. No new dependency.
- Branch `phase-3-admin-accounts` from main.
- UI uses `src/ui/theme.ts` tokens, `Button`, `TextField` and `ui` styles. No raw hex in components.
- Passwords and Recovery Codes are stored only as `hashSecret` hashes (US-1, US-3). No plain code is ever written to the database.
- Password rules are US-1's `validateAdmin`: at least 6 characters, confirmation must match.
- Admins are never permanently deleted, only archived (US-4).
- Glossary terms: Admin, Archive.

## Decisions (for your approval)

1. **The killed-app Recovery Code fix:**
   - Each Admin gets a `recovery_pending` flag. It is set whenever a new code's hash is stored, and cleared when "I wrote it down" is tapped.
   - If an Admin with the flag set is the logged-in Admin and no code is on screen, the app makes a new code, stores its hash, and shows it.
   - When that happens:
     - First Admin: on the next launch.
     - Another Admin, or after Forgot password: at that Admin's next login.
   - This keeps codes hashed. The alternative, keeping the plain code on the phone until confirmed, breaks "Recovery Codes are stored hashed".
2. **Forgot password (US-3):**
   - The Login screen gets a "Forgot password?" link button.
   - The Forgot password screen has Username, Recovery Code, New password and Confirm new password.
   - Wrong username, wrong code, or an archived Admin all give "Username or Recovery Code is incorrect".
   - Success sets the password and replaces the code. Then the Recovery Code screen shows "Your new Recovery Code", and "I wrote it down" goes to Login.
   - The Admin is not logged in automatically. CW-3 is US-3 → US-2.
3. **The Recovery Code screen:**
   - Title "Your Recovery Code" for yourself, "Recovery Code for <Full name>" for another Admin.
   - It blocks every other screen until "I wrote it down".
4. **Account tab (US-4), top to bottom:**
   - Your card: full name, username, "Change password".
   - "Admins" heading and "+ New Admin".
   - One card per other Admin: full name, username, "Archived" when archived. Buttons "Reset password" and "Archive", or "Restore" when archived.
   - "Log out" at the end.
   - You cannot archive yourself, so archive is offered only on others.
5. **New Admin:**
   - A pushed screen with US-1's fields and rules. A used username (any letter case) gives "Username is already used".
   - Save shows "Recovery Code for <Full name>", then returns to the Account tab.
6. **Reset password:**
   - A pushed screen "Reset password" naming the Admin, with New password and Confirm new password.
   - Save first asks "Reset the password of <Full name>? Their old password and Recovery Code stop working." with Cancel and Reset.
   - Reset replaces both, then shows "Recovery Code for <Full name>".
7. **Change own password:**
   - Fields Current password, New password, Confirm new password.
   - A wrong current password gives "Current password is incorrect".
   - Success shows "Password changed" and returns to the Account tab. Your Recovery Code is unchanged.
8. **Archive and Restore:**
   - Archive asks "Archive <Full name>? They can no longer log in. Their name stays on past Checklists." (Cancel, Archive).
   - Restore asks "Restore <Full name>? They can log in again." (Cancel, Restore).
   - The data layer refuses to archive the last active Admin with "At least one active Admin must remain." This guards future paths, since the screen never offers archiving yourself.

## Review Focus

1. The app killed on the Recovery Code screen, at first setup, after Forgot password, after New Admin, and after Reset password. A new code must appear at the right Admin's next session. Task 3 tests.
2. A spent code reused, and a code typed in lower case or without dashes. The spent code is rejected, and the right code is accepted however it is typed. Task 1 tests.
3. An archived Admin using Forgot password gets the same message as a wrong code, and the password is unchanged. Task 1 test.
4. Two Admins whose usernames differ only in letter case cannot both exist. Task 2 test.
5. Cancel on Reset, Archive and Restore changes nothing in the database. Task 4 tests.

---

### Task 1: Schema version 2 and Forgot password data

**Files:**
- Modify: `src/data/schema.ts`: `V2` = `ALTER TABLE admins ADD COLUMN recovery_pending INTEGER NOT NULL DEFAULT 0; PRAGMA user_version = 2;`, run in a transaction when `user_version < 2`.
- Modify: `src/data/auth.ts`
- Test: `tests/data/auth.test.ts`, `tests/data/schema.test.ts`

**Interfaces:**
- Produces:
  - `recoverPassword(db, input: { username: string; code: string; password: string; confirm: string }): Promise<{ ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<'code' | 'password' | 'confirm', string>> }>`
  - `confirmRecoveryCode(db, adminId: number): Promise<void>` clears the flag.
  - `reissueRecoveryCode(db, adminId: number): Promise<string>` stores a new hash, sets the flag, and returns the code.
  - `currentAdmin` now returns `Admin & { recoveryPending: boolean }`.
  - `createFirstAdmin` now sets `recovery_pending = 1`.

- [ ] **Step 1: Failing tests:**
  - A version 1 database migrates to version 2. Existing Admins have `recovery_pending = 0`.
  - `recoverPassword` with the right code typed as lower case without dashes sets the new password: `login` works with it and fails with the old one. It returns a new code and sets the flag.
  - Using the same old code again gives `errors.code = 'Username or Recovery Code is incorrect'`.
  - Wrong username, wrong code, and an archived Admin all give that same message, and the stored hashes are unchanged.
  - A password of 5 characters or a mismatched confirmation gives US-1's field errors and changes nothing.
  - `confirmRecoveryCode` clears the flag. `reissueRecoveryCode` returns a code the next `recoverPassword` accepts.
- [ ] **Step 2:** Run `npx jest tests/data`. Expected: FAIL.
- [ ] **Step 3: Implement.** Field validation comes first, then the lookup in one `writeTx`. `verifySecret(normalizeCode(code), recovery_hash)` checks the code.
- [ ] **Step 4:** Run, then the mutation check: skip the code check. It must go red.
- [ ] **Step 5:** Commit `feat: Forgot password data and Recovery Code flag (US-3)`.

### Task 2: Admin management data

**Files:**
- Modify: `src/data/auth.ts`
- Test: `tests/data/auth.test.ts`

**Interfaces:**
- Produces:
  - `listAdmins(db): Promise<{ id: number; fullName: string; username: string; archived: boolean }[]>` ordered by full name.
  - `createAdmin(db, input: AdminInput): Promise<{ ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<Field, string>> }>`
  - `resetPassword(db, adminId: number, password: string, confirm: string): Promise<{ ok: true; recoveryCode: string } | { ok: false; errors: Partial<Record<'password' | 'confirm', string>> }>`
  - `changePassword(db, adminId: number, current: string, password: string, confirm: string): Promise<{ ok: true } | { ok: false; errors: Partial<Record<'current' | 'password' | 'confirm', string>> }>`
  - `setArchived(db, adminId: number, archived: boolean): Promise<{ ok: true } | { ok: false; error: 'At least one active Admin must remain.' }>`

- [ ] **Step 1: Failing tests:**
  - `createAdmin` stores a second Admin, who can log in. Their flag is set. `admin` and `ADMIN` with the first one existing give `errors.username = 'Username is already used'`. Empty fields give US-1's errors.
  - `resetPassword` replaces the password and the code: the old password and old code fail, the new ones work, and the flag is set.
  - `changePassword` with a wrong current password gives `errors.current = 'Current password is incorrect'` and changes nothing. With the right one, the new password works and the Recovery Code still works.
  - `setArchived(…, true)` stops login. `setArchived(…, false)` allows it again. Archiving the only active Admin returns the message and changes nothing.
  - `listAdmins` shows both Admins with `archived` flags.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** The username check and the last-active check run inside `writeTx`.
- [ ] **Step 4:** Run, then the mutation check: drop the last-active check. It must go red.
- [ ] **Step 5:** Commit `feat: create, reset, archive Admins and change password (US-4)`.

### Task 3: Recovery Code screen, killed-app fix, Forgot password screen

**Files:**
- Modify: `src/data/DbProvider.tsx`:
  - `pendingCode: { code: string; adminId: number; forName: string | null } | null`. `forName` is null when the code is the viewer's own.
  - On load: if the logged-in Admin has `recoveryPending` and nothing is pending, call `reissueRecoveryCode` and set it.
  - `confirmCode()` calls `confirmRecoveryCode(db, pendingCode.adminId)`, then clears it.
- Modify: `src/app/_layout.tsx`: the recovery-code guard becomes `!!pendingCode`. Login and Forgot password are guarded by `hasAdmin && !admin && !pendingCode`.
- Modify: `src/app/index.tsx`: redirect to `/recovery-code` first whenever `pendingCode` is set.
- Modify: `src/app/recovery-code.tsx`: the titles from Decision 3.
- Modify: `src/app/create-admin.tsx`: the new `setPendingCode` shape.
- Create: `src/app/forgot-password.tsx`
- Modify: `src/app/login.tsx`: the "Forgot password?" ghost button.
- Test: `tests/screens/auth.test.tsx`, `tests/screens/forgotPassword.test.tsx`

- [ ] **Step 1: Failing tests:**
  - After the first Admin is created, a remount simulates the killed app. The app shows "Your Recovery Code" with a different code, and the first code no longer works in `recoverPassword`. After "I wrote it down" and another remount, the Dashboard opens.
  - Login → "Forgot password?" → a wrong code shows "Username or Recovery Code is incorrect". The right code shows "Your new Recovery Code", and "I wrote it down" lands on "Log in". Logging in with the new password opens the Dashboard.
  - Forgot password, then a remount before "I wrote it down", then login. The app shows "Your Recovery Code" with a new code before the Dashboard.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decisions 1–3. Double-tap guard and loading state on Forgot password, as on Login.
- [ ] **Step 4:** Run, then `npm test`. Mutation check: skip the reissue on load. It must go red.
- [ ] **Step 5:** Commit `feat: Forgot password and replace a lost Recovery Code (US-3)`.

### Task 4: Account tab

**Files:**
- Move: `src/app/(tabs)/account.tsx` → `src/app/(tabs)/account/index.tsx`, with `account/_layout.tsx` (Stack: index "Account", `new-admin` "New Admin", `reset-password` "Reset password", `change-password` "Change password").
- Create: `src/app/(tabs)/account/new-admin.tsx`, `reset-password.tsx` (param `id`), `change-password.tsx`
- Modify: `src/app/(tabs)/_layout.tsx`: Account `headerShown: false`.
- Test: `tests/screens/account.test.tsx`

- [ ] **Step 1: Failing tests:**
  - The Account tab shows your card and the other Admins with Archived tags.
  - New Admin with a used username shows "Username is already used". A valid one shows "Recovery Code for Ben Reyes", and "I wrote it down" returns to Account with Ben listed.
  - Reset password on Ben: Cancel in the confirmation changes nothing. Reset shows "Recovery Code for Ben Reyes", and Ben logs in with the new password.
  - Change password: a wrong current password shows the error. A right one shows "Password changed".
  - Archive Ben: Cancel changes nothing. Archive shows "Archived" and Ben cannot log in. Restore lets Ben log in.
  - Your own card has no Archive button.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** per Decisions 4–8. Confirmations use `Alert.alert` like Logout. Every save has a loading state and a double-tap guard.
- [ ] **Step 4:** Run, then `npm test`. Mutation check: Archive without the confirmation. It must go red.
- [ ] **Step 5:** Commit `feat: Account tab manages Admins (US-4)`.

### Task 5: Semi-manual E2E scripts and results

**Files:**
- Create: `tests/e2e/features/us-3-forgot-password.md`, `us-4-manage-admins.md`, `tests/e2e/system/cw-3-locked-out.md`
- Modify: `tests/e2e/features/us-1-create-first-admin.md`: add "kill the app on the Recovery Code screen, reopen, a new code shows".
- Create: `docs/test-results/PHASE-3-TEST-RESULTS.md`, starting BLOCKED until the user's run.

- [ ] **Step 1:** Write the scripts, one step and one expected result per line.
- [ ] **Step 2:** `npx expo export --platform android` builds.
- [ ] **Step 3:** Commit `test: Phase 3 semi-manual E2E scripts`.

---

## Test scope

```
Feature: Phase 3, US-3, US-4, Phase 0 hand-off (lost Recovery Code)
Seams: US-3 e2e: Forgot password on the phone, new code shown, log in with new password | integration: code check any case and dashes, spent code, archived Admin, wrong username, field rules, hashes unchanged on failure (catches auth logic bugs; misses keyboard and screen layout)
       US-4 e2e: create, reset, change own, archive, restore on the phone | integration: username taken any case, last active Admin, Cancel changes nothing, old password and code stop working after reset (catches data and guard bugs; misses Alert look on Android)
       Lost code e2e: kill Expo Go on the code screen, reopen | integration: remount reissues the code and the old one stops working (catches flag logic; misses the real process kill)
Feature tests: unit and integration for the new code and every integration condition, E2E for US-3, US-4
Regression E2E: US-1, US-2 (create-admin, login, root routing change)
System E2E: CW-3 (shipped by this phase), CW-1 (starts with US-1)
Full E2E run: yes, the phase changes the schema and session handling
```
