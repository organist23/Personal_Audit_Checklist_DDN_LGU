# US-3: Forgot password

Run after US-1 step 8 (logged out, Recovery Code NEW written down, password `abc123`).

1. Log in screen → "Forgot password?".
   - Expect: "Set a new password" with Username, Recovery Code, New password, Confirm new password.
2. Your username, Recovery Code `AAAA-AAAA-AAAA`, New password `newpw1` twice, "Set new password".
   - Expect: "Username or Recovery Code is incorrect".
3. Recovery Code NEW typed in lower case without dashes, New password `newpw1`, Confirm `newpw2`, "Set new password".
   - Expect: "Passwords do not match".
4. Confirm `newpw1`, tap "Set new password" twice quickly.
   - Expect: "Your new Recovery Code" with a different code. Write it down as CODE3.
5. Tap "I wrote it down".
   - Expect: the Log in screen. You are not logged in.
6. Log in with `abc123`.
   - Expect: "Incorrect username or password".
7. Log in with `newpw1`.
   - Expect: Dashboard tab.
8. Account → Log out → "Forgot password?" with Recovery Code NEW (now spent).
   - Expect: "Username or Recovery Code is incorrect".
