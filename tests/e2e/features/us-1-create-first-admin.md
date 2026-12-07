# US-1: Create the first Admin

Start from the tracer (fresh data).

1. Tap Save with every field empty.
   - Expect: "Full name is required", "Username is required", "Password must be at least 6 characters" under the fields.
2. Fill Full name, Username `test1`, Password `abc12`, Confirm `abc12`. Tap Save.
   - Expect: "Password must be at least 6 characters".
3. Password `abc123`, Confirm `abc124`. Tap Save.
   - Expect: "Passwords do not match".
4. Confirm `abc123`. Tap Save twice quickly.
   - Expect: screen "Your Recovery Code" with a code like `ABCD-EFGH-JKLM`. Write it down.
5. Tap "I wrote it down".
   - Expect: Dashboard tab with today's date. Bottom tabs: Dashboard, Checklists, Account.
6. Close Expo Go fully (swipe it away from recent apps), reopen, open the app.
   - Expect: Dashboard tab again. "Create first Admin" never appears.

Lost Recovery Code. Run after US-2, from fresh data again (Expo Go → app storage cleared).

7. Create the Admin `test1` / `abc123`. On "Your Recovery Code", write the code down as OLD, but do not tap "I wrote it down". Close Expo Go fully, reopen the app.
   - Expect: "Your Recovery Code" again, with a different code. Write it down as NEW and tap "I wrote it down".
8. Account → Log out → "Forgot password?". Your username, Recovery Code OLD, new password `abc999` twice, "Set new password".
   - Expect: "Username or Recovery Code is incorrect". (NEW still works: US-3 uses it.)
