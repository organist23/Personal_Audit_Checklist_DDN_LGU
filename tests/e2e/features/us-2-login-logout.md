# US-2: Log in and log out

Run after US-1 (Admin `test1` / `abc123` exists).

1. Account tab → Log out.
   - Expect: "Log in" screen.
2. Username `test1`, Password `wrong12`, tap Log in.
   - Expect: "Incorrect username or password".
3. Username `TEST1`, Password `abc123`, tap Log in.
   - Expect: Checklists tab.
4. Close Expo Go fully, reopen the app.
   - Expect: still logged in, Checklists tab.
