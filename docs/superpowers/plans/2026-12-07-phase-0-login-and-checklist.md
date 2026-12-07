# Phase 0 — Log in and fill a Checklist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fresh install in Expo Go creates the first Admin, logs in, and saves a filled Checklist for any pre-loaded Office that survives an app restart.

**Architecture:** Expo Router app. One SQLite database (`expo-sqlite`) holds every table, opened once and handed to screens through a React context. Data functions in `src/data/` take the database as their first argument, so Jest runs them against Node's built-in `node:sqlite` with the same SQL. Screens stay thin and call those functions.

**Tech Stack:** Expo SDK (latest that Expo Go on the Play Store supports), TypeScript, expo-router, expo-sqlite, expo-crypto, @noble/hashes, @react-native-community/datetimepicker, @expo-google-fonts/atkinson-hyperlegible, Jest (jest-expo) + @testing-library/react-native, Husky. E2E is semi-manual in Expo Go on the user's phone.

**Spec:** `spec.md` (US-1, US-2, US-5, US-9, US-10). Terms: `GLOSSARY.md`. Decision: `docs/adr/0001-local-only-single-phone.md`. Design: `design-system/personnel-audit-checklist/MASTER.md` "App Rules" + `mockup.html` screen 2.

## Global Constraints

- Runs in Expo Go: only modules bundled in Expo Go and pure-JS libraries. No custom native code, no dev build.
- Android phone portrait, 360 dp and 412 dp. Light theme only.
- Font Atkinson Hyperlegible 400/700, bundled. Touch targets ≥ 44×44 dp. `Pressable` with `accessibilityLabel` on every control.
- Colors only from `src/ui/theme.ts` tokens (MASTER.md values). No raw hex in components.
- Mark colors: Present `#15803D`, Absent `#DC2626`, TO `#0369A1`, PLS `#B45309`, Leave `#7E22CE`, Offset `#0F766E`, always with the text label.
- Times in Asia/Manila. Dates stored `YYYY-MM-DD`, times `HH:MM` (24 h), shown as `h:mm AM`.
- Passwords ≥ 6 characters. Passwords and Recovery Codes stored only as salted PBKDF2-SHA256 hashes.
- Copy: wrong login → "Incorrect username or password". UI words use GLOSSARY.md terms.
- Phase 0 tabs: Checklists and Account only. Dashboard and Manage tabs ship with the phases that give them behavior.

## Review Focus

1. Opening the same Office, date, and time twice (double tap on Start, or Start after a restart) must open the one Checklist, never create a second. Task 5 test `startChecklist returns the existing Checklist for the same Office, date, and time` plus the UNIQUE constraint.
2. Killing the app mid-edit then reopening: saved Entries survive, unsaved ones are gone, nothing half-written. Task 5 test `saveEntries writes all Entries in one transaction`.
3. Username case: "Admin" and "admin" are the same username for both duplicate check and login. Task 3 tests.
4. GSO with 59 Employees must scroll and filter without lag. Task 7 uses `FlatList`. Task 7 test `search and Unmarked only filter the Entry list`.
5. Names with odd spacing in the source sheet ("BRENDALIE C.PARAGAS", "CIANO M. OLIPE, JR") must split and display correctly. Task 2 tests.

---

### Task 1: Project scaffold, test runner, pre-commit hook, theme

**Files:**
- Create: Expo app at repo root (`app/`, `package.json`, `tsconfig.json`, `app.json`), `.gitignore` entries, `.husky/pre-commit`, `jest.config.js`, `tests/support/nodeDb.ts`, `src/data/db.ts`, `src/ui/theme.ts`
- Test: `tests/support/nodeDb.test.ts`

**Interfaces:**
- Produces: `type Db = Pick<SQLiteDatabase, 'execAsync' | 'runAsync' | 'getFirstAsync' | 'getAllAsync' | 'withTransactionAsync'>` in `src/data/db.ts`. `openTestDb(): Db` in `tests/support/nodeDb.ts` (in-memory `node:sqlite` `DatabaseSync` wrapped to the same async methods). `theme` object in `src/ui/theme.ts` with `color.{primary,accent,background,card,foreground,muted,mutedForeground,border,destructive,mark.{P,A,TO,PLS,LEAVE,OFFSET}}`, `space.{1..6}` = 4, 8, 12, 16, 24, 32, `radius.{sm,md}` = 6, 10, `font.{regular,bold}`.

- [ ] **Step 1:** Run `npx create-expo-app@latest . --template default` in a scratch folder, move its files into the repo root, run `npm run reset-project`, delete the example folder it makes. Add `My_Template/`, `.expo/`, `node_modules/` to `.gitignore`.
- [ ] **Step 2:** `npx expo install expo-sqlite expo-crypto @react-native-community/datetimepicker @expo-google-fonts/atkinson-hyperlegible expo-font` and `npm i @noble/hashes`. `npm i -D jest-expo jest @testing-library/react-native husky @types/jest`. `package.json` scripts: `"test": "jest"`, `"typecheck": "tsc --noEmit"`.
- [ ] **Step 3: Write the failing test** `tests/support/nodeDb.test.ts`: `test('test database runs SQL like expo-sqlite')` creates table `t(x)`, `runAsync('INSERT INTO t VALUES (?)', 5)`, expects `getFirstAsync('SELECT x FROM t')` toEqual `{ x: 5 }` and `getAllAsync` length 1. A second test: an error thrown inside `withTransactionAsync` leaves the table empty.
- [ ] **Step 4:** Run `npx jest tests/support` → FAIL (`openTestDb` missing).
- [ ] **Step 5:** Implement `openTestDb()` with `node:sqlite`. `withTransactionAsync` = `BEGIN`, run, `COMMIT`, `ROLLBACK` on throw. Run → PASS. Break the ROLLBACK on purpose, confirm red, restore.
- [ ] **Step 6:** Write `src/ui/theme.ts` from MASTER.md "App Rules" and color table. Load Atkinson Hyperlegible in `app/_layout.tsx` with `useFonts`, hold the splash until loaded.
- [ ] **Step 7:** `npx husky init`, `.husky/pre-commit` = `npm run typecheck && npm test -- --bail`. Run `npm run typecheck && npm test` → both pass.
- [ ] **Step 8:** `npx expo start`, open in Expo Go on a phone or emulator, see the blank app with no red screen.
- [ ] **Step 9: Commit** `chore: Expo app scaffold, Jest, pre-commit hook, theme`

### Task 2: Database schema and starting data (US-5)

**Files:**
- Create: `scripts/build_seed.py`, `src/data/seed.json`, `src/data/schema.ts`, `src/data/names.ts`
- Test: `tests/data/schema.test.ts`, `tests/data/names.test.ts`

**Interfaces:**
- Consumes: `Db`, `openTestDb`.
- Produces: `migrate(db: Db): Promise<void>` (creates tables via `PRAGMA user_version`, idempotent). `seedIfEmpty(db: Db): Promise<void>` (loads seed only when `offices` is empty). `splitName(raw: string): { last: string; first: string; middle: string; ext: string }`. `displayName(e: { first: string; middle: string; last: string; ext: string }): string`.
- Tables: `admins(id, full_name, username UNIQUE COLLATE NOCASE, password_hash, recovery_hash, archived_at, created_at)`. `session(id INTEGER PRIMARY KEY CHECK(id=1), admin_id)`. `offices(id, name UNIQUE COLLATE NOCASE, sort_order, archived_at)`. `employment_statuses(id, name UNIQUE COLLATE NOCASE, sort_order, archived_at)`. `employees(id, last, first, middle, ext, position, office_id → offices, status_id → employment_statuses, archived_at)`. `checklists(id, office_id → offices, date, time, edited_by → admins, edited_at, UNIQUE(office_id, date, time))`. `entries(id, checklist_id → checklists ON DELETE CASCADE, employee_id → employees, status_id → employment_statuses, sort_no, mark CHECK(mark IN ('P','A','TO','PLS','LEAVE','OFFSET')), late CHECK(late IN ('LATE','UT')), time_in, time_out, remarks)`. `PRAGMA foreign_keys = ON`.

- [ ] **Step 1: Write the failing tests** `names.test.ts`:
  - `splitName('JOANNE M. ESTRADA')` → `{ first: 'JOANNE', middle: 'M', last: 'ESTRADA', ext: '' }`
  - `splitName('MC GILL P. AGWAYAWAY')` → first `'MC GILL'`, middle `'P'`, last `'AGWAYAWAY'`
  - `splitName('BRENDALIE C.PARAGAS')` → first `'BRENDALIE'`, middle `'C'`, last `'PARAGAS'`
  - `splitName('CIANO M. OLIPE, JR')` → first `'CIANO'`, middle `'M'`, last `'OLIPE'`, ext `'JR.'`
  - `splitName('IVY C. DELA CRUZ')` → last `'DELA CRUZ'`
  - `splitName('KATHLEEN MAE DONATO')` → first `'KATHLEEN MAE'`, middle `''`, last `'DONATO'`
  - `displayName` of the first and fourth → `'JOANNE M. ESTRADA'`, `'CIANO M. OLIPE JR.'`
- [ ] **Step 2:** Run → FAIL. Implement `splitName` (ext tokens JR/JR./SR/SR./II/III/IV, normalised to `JR.`/`SR.`; middle = the one `X.` token, also when glued as `C.PARAGAS`; first = tokens before it, last = tokens after; no initial → last token is last name) and `displayName`. Run → PASS.
- [ ] **Step 3:** Write `scripts/build_seed.py <xlsx path>`: one Office per tab in tab order. Office name = the "LGU/Office:" header, except tab `RHU` → `RHU` and tab `SUB OFFICE` → `SUB OFFICE` (their headers wrongly say GSO and LCR). Employees = rows with a name under the header row, stopping at "Daily Summary". Blank Employment status → `JOB ORDER`. Duplicates within a tab (same name and status) kept once. Output `src/data/seed.json` = `{ statuses: [...], offices: [{ name, employees: [{ name, status }] }] }`. Statuses in order: PERMANENT, CO-TERMINOUS, CASUAL, CONTRACT, JOB ORDER. The script prints per-Office counts and every name without a middle initial.
- [ ] **Step 4:** Run `python -I scripts/build_seed.py "My_Template/sample_data/ATTENDANCE DAILY MONITORING SHEETS.xlsx"`. Expected counts (hand-counted from the sheet): HRMO 10, MAYOR'S OFFICE 28, MSWDO 25, MTO 19, GSO 59, SB 24, MENRO 14, MAGRO 21, MDRRMO 27, MEO 34, RHU 49, MARKET 22, MACCO 14, LCR 6, MBO 6, DTI,PNP,DILG 9, SUB OFFICE 10, MPDO 8, TOURISM 8, MCDO 2, MASSO 10. Total 405. A mismatch means the script or the count is wrong. Find which before going on.
- [ ] **Step 5: Write the failing tests** `schema.test.ts`:
  - `test('starting data loads 21 Offices in sheet order and 405 Employees')`: after `migrate` + `seedIfEmpty`, offices count 21, first `HRMO`, last `MASSO`, employees count 405.
  - `test('HRMO starts with its 10 Employees')`: names via `displayName` include `'JOANNE M. ESTRADA'` and `'JENNYVE C. TANGO'`, 2 PERMANENT and 8 JOB ORDER.
  - `test('GSO holds BENEDICK C. BAYLE once')`.
  - `test('five Employment Statuses exist in order')`: names equal the list above.
  - `test('reopening never loads starting data twice')`: `migrate`+`seedIfEmpty` twice → still 405.
- [ ] **Step 6:** Run → FAIL. Implement `migrate` and `seedIfEmpty` (one transaction, uses `splitName`). Run → PASS. Mutation check: make `seedIfEmpty` skip the emptiness check, confirm the "twice" test goes red.
- [ ] **Step 7: Commit** `feat: schema and starting Offices and Employees (US-5)`

### Task 3: Admin accounts and session (US-1, US-2 data)

**Files:**
- Create: `src/data/auth.ts`, `src/data/hash.ts`
- Test: `tests/data/auth.test.ts`

**Interfaces:**
- Consumes: `Db`, `migrate`.
- Produces:
  - `hashSecret(secret: string): string` (format `pbkdf2$<iterations>$<saltHex>$<hashHex>`, salt 16 bytes from `expo-crypto` `getRandomBytes`), `verifySecret(secret: string, stored: string): boolean`.
  - `hasAnyAdmin(db): Promise<boolean>`
  - `createFirstAdmin(db, input: { fullName: string; username: string; password: string; confirm: string }): Promise<{ ok: true; adminId: number; recoveryCode: string } | { ok: false; errors: Partial<Record<'fullName'|'username'|'password'|'confirm', string>> }>`. Logs the Admin in.
  - `login(db, username: string, password: string): Promise<{ ok: true; adminId: number } | { ok: false; error: 'Incorrect username or password' }>`
  - `logout(db): Promise<void>`, `currentAdmin(db): Promise<{ id: number; fullName: string; username: string } | null>`
  - Recovery Code format `XXXX-XXXX-XXXX` from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, hashed after uppercasing and removing dashes.

- [ ] **Step 1: Write the failing tests** (in Jest, mock `expo-crypto` `getRandomBytes` with Node `crypto.randomBytes`, the native boundary):
  - `first Admin is created, logged in, and gets a Recovery Code` → `ok`, code matches `/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/`, `currentAdmin` returns the username.
  - `password and Recovery Code are never stored as plain text` → `admins` row's `password_hash` ≠ password and starts with `pbkdf2$`. Same for `recovery_hash`.
  - `password shorter than 6 characters is rejected` → `errors.password` = `'Password must be at least 6 characters'`, admins count 0.
  - `mismatched confirmation is rejected` → `errors.confirm` = `'Passwords do not match'`.
  - `empty username is rejected` → `errors.username` = `'Username is required'`.
  - `createFirstAdmin refuses once any Admin exists` → second call `errors.username` = `'An Admin already exists'`, count 1.
  - `two simultaneous createFirstAdmin calls create one Admin` → `Promise.all` of two calls, count 1.
  - `login with correct username in any case succeeds` (`'ADMIN'` vs stored `'admin'`).
  - `wrong password or unknown username give the same message`.
  - `archived Admin cannot log in` (set `archived_at`, login → error).
  - `logout clears the session` → `currentAdmin` null.
  - `session survives reopening` → new `currentAdmin` call on the same db after login returns the Admin.
- [ ] **Step 2:** Run → FAIL. Implement. PBKDF2 via `@noble/hashes/pbkdf2` + `sha256`, 10 000 iterations (`// shortcut: 10k iterations to keep login under ~1 s on low-end phones, raise when measured faster`). `createFirstAdmin` checks and inserts inside `withTransactionAsync`. Run → PASS. Mutation check: drop the archived check, confirm red.
- [ ] **Step 3: Commit** `feat: first Admin, login, logout, session (US-1, US-2)`

### Task 4: Auth screens and route guard (US-1, US-2 UI)

**Files:**
- Create: `src/data/DbProvider.tsx`, `app/_layout.tsx`, `app/create-admin.tsx`, `app/recovery-code.tsx`, `app/login.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/account.tsx`, `src/ui/Button.tsx`, `src/ui/TextField.tsx`
- Test: `tests/screens/auth.test.tsx`

**Interfaces:**
- Consumes: Task 3 functions, `migrate`, `seedIfEmpty`, `theme`.
- Produces: `DbProvider` (opens `openDatabaseAsync('audit.db')`, runs `migrate` + `seedIfEmpty`, shows a loading screen until ready, accepts an injected `db` prop for tests). `useDb(): Db`. `useSession(): { admin, refresh(): Promise<void> }`. `Button({ label, onPress, variant: 'primary'|'ghost'|'destructive', loading, disabled, accessibilityLabel })` with ≥ 48 dp height. `TextField({ label, value, onChangeText, error, secureTextEntry })` with visible label and error text under the field. Screen headers use the expo-router header styled with `theme` (navy background, white Atkinson bold title).
- Routing: no Admin → `/create-admin`. Admin exists, no session → `/login`. Session → `/(tabs)/checklists`. Tabs: Checklists, Account.

- [ ] **Step 1: Write the failing tests** with RNTL, `DbProvider db={openTestDb()}`:
  - `first launch shows only Create first Admin`.
  - `field errors show under the field and nothing is saved` (5-char password → text `Password must be at least 6 characters` visible, admins count 0).
  - `Save tapped twice creates one Admin` (two `fireEvent.press` before resolving → count 1).
  - `after saving, the Recovery Code is shown once and "I wrote it down" opens Checklists`.
  - `with an Admin and no session, Login shows and Create first Admin is unreachable`.
  - `wrong login shows "Incorrect username or password"`.
  - `Logout on Account returns to Login and the tabs are unreachable`.
- [ ] **Step 2:** Run → FAIL. Implement screens per MASTER.md (navy router header, Atkinson Hyperlegible, theme tokens). Save buttons show `loading` and ignore presses while a save runs. Run → PASS.
- [ ] **Step 3:** Run in Expo Go: create Admin, see code, log out, log in. Kill and reopen app → still logged in.
- [ ] **Step 4: Commit** `feat: create first Admin, Recovery Code, login, logout screens (US-1, US-2)`

### Task 5: Checklist data (US-9, US-10 data)

**Files:**
- Create: `src/data/checklists.ts`
- Test: `tests/data/checklists.test.ts`

**Interfaces:**
- Consumes: `Db`, `migrate`, `seedIfEmpty`, `displayName`.
- Produces:
  - `type Mark = 'P'|'A'|'TO'|'PLS'|'LEAVE'|'OFFSET'`, `type Late = 'LATE'|'UT'`
  - `type Entry = { id: number; no: number; employeeId: number; name: string; status: string; mark: Mark|null; late: Late|null; timeIn: string|null; timeOut: string|null; remarks: string }`
  - `listActiveOffices(db): Promise<{ id: number; name: string; employeeCount: number }[]>` (sheet order)
  - `startChecklist(db, officeId: number, date: string, time: string): Promise<{ ok: true; checklistId: number; existed: boolean } | { ok: false; error: 'This Office has no active Employees' }>`
  - `getChecklist(db, id: number): Promise<{ id; officeName; date; time; editedBy: string|null; editedAt: string|null; entries: Entry[] }>`
  - `saveEntries(db, checklistId: number, adminId: number, entries: Pick<Entry,'id'|'mark'|'late'|'timeIn'|'timeOut'|'remarks'>[]): Promise<{ ok: true } | { ok: false; errors: Record<number, string> }>` (errors keyed by Entry id)

- [ ] **Step 1: Write the failing tests:**
  - `new Checklist holds one unmarked Entry per active Employee` → HRMO: 10 Entries, all `mark` null.
  - `Entries are grouped by Employment Status order then last name` → MAYOR'S OFFICE: first 4 PERMANENT sorted by last (`AGWAYAWAY`, `AMBROSE`, `AROMIN`, `RODUTA`), then CO-TERMINOUS `HERMOSO`, then CASUAL, then JOB ORDER. `no` runs 1..28.
  - `startChecklist returns the existing Checklist for the same Office, date, and time` → second call `existed: true`, same id, checklists count 1. Also two calls in `Promise.all` → count 1.
  - `archived Employees are left off new Checklists`.
  - `an Office with no active Employees cannot start a Checklist` (archive all MCDO Employees → error text).
  - `saveEntries stores marks, times, Late, Remarks and who edited` → reload with `getChecklist`, values equal, `editedBy` = Admin full name.
  - `Late is cleared when the mark is not Present` → save `{ mark: 'A', late: 'LATE' }` → stored late null.
  - `Time Out earlier than Time In is rejected` → `errors[id]` = `'Time Out is earlier than Time In'`, nothing changed.
  - `saveEntries writes all Entries in one transaction` → one invalid Entry among valid ones → none saved.
  - `transfer keeps past Entries with the old Office` → change an Employee's `office_id` after saving; the old Checklist still lists them.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS. Mutation check: remove the late-clearing rule, confirm red.
- [ ] **Step 3: Commit** `feat: start Checklist and save Entries (US-9, US-10)`

### Task 6: New Checklist screen (US-9 UI)

**Files:**
- Create: `app/(tabs)/checklists/index.tsx`, `app/(tabs)/checklists/new.tsx`, `src/time.ts`
- Test: `tests/screens/newChecklist.test.tsx`, `tests/time.test.ts`

**Interfaces:**
- Consumes: `listActiveOffices`, `startChecklist`, `Button`.
- Produces: `nowManila(): { date: string; time: string }` and `formatTime('13:05') → '1:05 PM'`, `formatDate('2026-12-07') → 'December 7, 2026'` in `src/time.ts`. Route `/checklists/[id]` is opened after start.
- Phase 0 `checklists/index.tsx` shows only the "+ New checklist" button (the list is US-11, Phase 2).

- [ ] **Step 1: Write the failing tests:** `time.test.ts` for `formatTime('00:00')` → `'12:00 AM'`, `'12:30'` → `'12:30 PM'`, `formatDate` as above, `nowManila` with a mocked clock `2026-12-06T23:30:00Z` → `{ date: '2026-12-07', time: '07:30' }`. Screen test: `Office is chosen first, then date and time default to now` and `starting an existing Office, date, and time opens that Checklist`.
- [ ] **Step 2:** Run → FAIL. Implement with `Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila' })` and `DateTimePicker`. Run → PASS.
- [ ] **Step 3: Commit** `feat: New Checklist screen (US-9)`

### Task 7: Fill Entries screen (US-10 UI)

**Files:**
- Create: `app/(tabs)/checklists/[id].tsx`, `src/ui/EntryCard.tsx` (mark buttons and the Late segmented control live inside it)
- Test: `tests/screens/fillChecklist.test.tsx`

**Interfaces:**
- Consumes: `getChecklist`, `saveEntries`, `useSession`, `formatTime`, `formatDate`, `Button`, `TextField`, `theme.color.mark`.
- Produces: `EntryCard({ entry, onChange })` laid out as `mockup.html` screen 2: No. and name, status, Time In / Time Out pickers, mark buttons in a 3-column grid labelled `Present ✓`, `Absent ✗`, `TO`, `PLS`, `Leave`, `Offset` (chosen shows ☑ and its mark color, others ☐ on white), Late / Undertime segmented `—` / `Late` / `UT`, Remarks field.
- Screen: router header title `LGU/Office: <name>` with a custom `headerTitle` holding the subtitle `Date: <formatDate> · Time: <formatTime> · X of N marked`, search box, `Unmarked only` chip, `Mark all unmarked Present ✓` button, `FlatList` of `EntryCard`, sticky Save bar. Export button is not shown in Phase 0.

- [ ] **Step 1: Write the failing tests:**
  - `choosing a mark selects only that mark and tapping it again clears it`.
  - `Late / Undertime is disabled unless the mark is Present, and changing the mark clears it`.
  - `Mark all unmarked Present marks only Entries with no mark` (one pre-marked TO stays TO).
  - `search and Unmarked only filter the Entry list` (search `banao` shows 1 card in HRMO).
  - `header counts X of N marked`.
  - `Save stores Entries and shows a success message`, `Save tapped twice saves once`.
  - `Time Out earlier than Time In shows the error on that card and nothing saves`.
  - `leaving with unsaved changes asks "Discard changes?" and Cancel keeps the changes`.
- [ ] **Step 2:** Run → FAIL. Implement. Unsaved-change guard via expo-router `usePreventRemove`. Run → PASS.
- [ ] **Step 3:** Expo Go: fill HRMO, save, kill app, reopen same Office/date/time via New checklist → values still there.
- [ ] **Step 4: Commit** `feat: fill and save Entries screen (US-10)`

### Task 8: Semi-manual E2E in Expo Go, visual pass, results

The user tests only in Expo Go on their own phone. No emulator, Java, or Maestro. Each E2E spec is a numbered script of steps and expected results that the user runs and reports back.

**Files:**
- Create: `tests/e2e/features/us-1-create-first-admin.md`, `us-2-login-logout.md`, `us-9-start-checklist.md`, `us-10-fill-entries.md`, `tests/e2e/tracer.md`, `docs/test-results/PHASE-0-TEST-RESULTS.md`
- Modify: `CLAUDE.md` Project facts (Test command `npm test`)

- [ ] **Step 1:** Tracer: `npx expo start`. User clears Expo Go's data for the app (Android Settings → Apps → Expo Go → Storage → Clear data), scans the QR code, and confirms "Create first Admin" shows.
- [ ] **Step 2:** One script at a time. The user runs it and reports each step as pass or fail before the next script:
  - US-1: create Admin, Recovery Code visible, "I wrote it down", Checklists tab visible. Close Expo Go fully and reopen → no Create first Admin.
  - US-2: Logout, Login with that Admin, close Expo Go fully and reopen → still on Checklists.
  - US-9: start HRMO now → header `LGU/Office: HRMO`, `0 of 10 marked`.
  - US-10: mark JOANNE Present + Late, RELITA Leave + Remarks, Save, close and reopen Expo Go, start HRMO at the same date and time → values present.
- [ ] **Step 3:** Visual pass: the user sends screenshots of Create first Admin, Recovery Code, Login, New checklist, and Fill Entries from their phone. Check against MASTER.md App Rules, `mockup.html` screen 2, and `ui-ux-pro-max` `references/pro-rules.md` Pre-Delivery Checklist. Fix findings. The user approves the screenshots, and they are saved under `docs/test-results/phase-0/` as the reference for later phases.
- [ ] **Step 4:** Write `PHASE-0-TEST-RESULTS.md` (date, "semi-manual, Expo Go on the user's phone", phone model and Android version, each script's reported result, Test scope as planned or differences). `git check-ignore docs/test-results/` prints nothing.
- [ ] **Step 5: Commit** `test: Phase 0 E2E scripts and results`

---

## Test scope

```
Feature: Phase 0 — Log in and fill a Checklist, US-1, US-2, US-5, US-9, US-10
Seams: US-1 e2e: first launch shows only Create first Admin, code shown then Checklists, screen never again after relaunch | integration: password/confirm/username errors, hashed storage, double-submit, refuse once an Admin exists (catches rule and storage bugs; misses real-device rendering)
       US-2 e2e: login, stays logged in after app restart, logout returns to Login | integration: same message for wrong user or password, archived Admin refused, tabs unreachable after logout (catches auth logic; misses Expo Go relaunch timing, covered by e2e)
       US-5 integration: 21 Offices in order, 405 Employees, HRMO contents, GSO dedupe, five statuses, no double seed (catches seed and name-split bugs; misses expo-sqlite vs node:sqlite differences, covered by US-9 e2e reading seeded HRMO)
       US-9 e2e: start HRMO shows 10 unmarked Entries | integration: order by status then last name, existing Checklist reopened, archived Employees and empty Offices excluded (catches query bugs; misses picker UI quirks)
       US-10 e2e: fill, save, survive restart | integration: single mark, Late only with Present, Mark all, search, Unmarked only, Time Out check, double Save, discard prompt, one-transaction save (catches UI rules in RNTL; misses native picker behavior, covered by e2e)
Feature tests: unit and integration for every Task 1–7 test above, semi-manual Expo Go E2E for US-1, US-2, US-9, US-10
Regression E2E: none, first phase
System E2E: none, CW-1 completes in Phase 2 and CW-2 in Phase 1
Full E2E run: no, Part one not complete
```
