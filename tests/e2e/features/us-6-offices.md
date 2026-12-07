# US-6: Manage Offices

Logged in. This script changes the Offices: run it after US-9 to US-16.

1. Manage tab → "Offices".
   - Expect: buttons Employees, Offices, Statuses and Active, Archived. "+ New Office", then 21 Office cards, HRMO first, each with "Rename" and "Archive".
2. "+ New Office", Name empty, Save.
   - Expect: "Name is required".
3. Name `mswdo`, Save.
   - Expect: "This name is already used".
4. Name `TEST OFFICE`, Save.
   - Expect: "Office added", then the list with TEST OFFICE last.
5. TEST OFFICE → Rename → `TEST OFFICE 2`, Save.
   - Expect: "Office renamed", the card reads TEST OFFICE 2.
6. TEST OFFICE 2 → Archive.
   - Expect: "Archive TEST OFFICE 2?" "It is hidden from new Checklists. Past Checklists keep it." Tap Cancel. The card is still there.
7. Archive again → Archive. Tap "Archived".
   - Expect: TEST OFFICE 2 with "Restore" and "Delete permanently".
8. Tap Active. Archive HRMO. Checklists → "+ New checklist".
   - Expect: HRMO is not in "Choose an Office". Dashboard: no HRMO card. Checklists list: past HRMO Checklists still show and open.
9. Manage → Offices → Archived → HRMO → "Delete permanently".
   - Expect: "Checklists or Employees use this Office. Archive it instead." No dialog.
10. HRMO → Restore. Tap Active.
    - Expect: HRMO back in first place.
11. Archived → TEST OFFICE 2 → "Delete permanently".
    - Expect: "Delete TEST OFFICE 2 for good? This cannot be undone." and "Type TEST OFFICE 2 to confirm". Delete is greyed out.
12. Type `test office`. Then add ` 2`.
    - Expect: Delete stays greyed until the full name is typed, then it works. "No archived Offices."
