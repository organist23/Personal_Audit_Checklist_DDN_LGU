# US-4: Manage Admins

Run logged in (after US-3, password `newpw1`).

1. Account tab.
   - Expect, top to bottom: your name and username with "Change password", "Admins", "+ New Admin", "Log out". No Archive button on your own card.
2. "+ New Admin" → Full name `Test Two`, Username your own username in CAPITALS, passwords `two222` twice, Save.
   - Expect: "Username is already used".
3. Username `test2`, Save twice quickly.
   - Expect: "Recovery Code for Test Two" with a code. Tap "I wrote it down".
   - Expect: the Account tab with a "Test Two" card, "Reset password" and "Archive".
4. Test Two → "Reset password".
   - Expect: "Set a new password for Test Two."
5. New password `two333` twice, Save.
   - Expect: a dialog "Reset the password of Test Two?" "Their old password and Recovery Code stop working." Tap Cancel. Still on the Reset password screen.
6. Save again → Reset.
   - Expect: "Recovery Code for Test Two". Write it down as CODE2. Tap "I wrote it down". Back on the Account tab.
7. "Change password" → Current `wrong1`, New `newpw2` twice, Save.
   - Expect: "Current password is incorrect".
8. Current `newpw1`, Save.
   - Expect: "Password changed", then the Account tab.
9. Test Two → Archive.
   - Expect: "Archive Test Two?" "They can no longer log in. Their name stays on past Checklists." Tap Cancel. The card still shows "Archive".
10. Archive → Archive.
    - Expect: the card shows "Archived" and a "Restore" button.
11. Log out. Log in as `test2` / `two333`.
    - Expect: "Incorrect username or password".
12. Log in as yourself (`newpw2`). Account → Test Two → Restore.
    - Expect: "Restore Test Two?" "They can log in again." Tap Restore. The "Archived" tag is gone.
13. Log out. Log in as `test2` / `two333`.
    - Expect: Dashboard tab. Account shows "Test Two" on top and your own Admin in the list.
