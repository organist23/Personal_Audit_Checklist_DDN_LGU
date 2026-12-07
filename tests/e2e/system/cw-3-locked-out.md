# CW-3: Locked out (US-3 → US-2)

Run after US-4 (Admin `test2` / `two333` is active, with the Recovery Code from US-4 step 6 written down as CODE2).

1. Log out. Log in as `test2` / `forgot1`.
   - Expect: "Incorrect username or password".
2. "Forgot password?" → `test2`, CODE2, New password `two444` twice, "Set new password".
   - Expect: "Your new Recovery Code". Tap "I wrote it down".
3. Log in as `test2` / `two444`.
   - Expect: Dashboard tab with today's counts.
4. Close Expo Go fully, reopen the app.
   - Expect: still logged in as Test Two, Dashboard tab.
