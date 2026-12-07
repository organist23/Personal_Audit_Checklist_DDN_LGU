# US-8: Manage Employees

Logged in. Run after US-7.

1. Manage → Employees.
   - Expect: "+ New Employee", "Search name", "Office: All ▾", "Status: All ▾", then Employee cards with "Office · Status".
2. Search name `estrada`.
   - Expect: 4 Employees: JOANNE M. ESTRADA (HRMO), MELVIN V. ESTRADA, JELOME G. ESTRADA, ROANNE S. ESTRADA.
3. Clear the search. "Office: All ▾" → MSWDO.
   - Expect: only MSWDO Employees. Set it back to All.
4. "+ New Employee", Save with nothing filled.
   - Expect: "Last name is required", "First name is required", "Office is required", "Employment Status is required".
5. Last `ESTRADA`, First `JOANNE`, Middle `M`, Office HRMO, Status PERMANENT, Save.
   - Expect: "This Employee already exists in HRMO."
6. First `TEST`, Save twice quickly.
   - Expect: "Employee added" once. Search `test`: one TEST ESTRADA card.
7. Search `joanne` → Edit → Office → MSWDO → Save.
   - Expect: "Employee saved". Her card reads "MSWDO · PERMANENT".
8. Checklists → "+ New checklist" → MSWDO → Start (a new time).
   - Expect: JOANNE M. ESTRADA is on it.
9. Back → "+ New checklist" → HRMO → Start (a new time).
   - Expect: she is not on it. Open an HRMO Checklist from before step 7: she is still on it, under HRMO.
10. Manage → Employees → JOANNE → Edit → Office → HRMO → Save. (Transfer back.)
    - Expect: "HRMO · PERMANENT".
11. TEST ESTRADA → Archive.
    - Expect: "Archive TEST ESTRADA?" "They are left off new Checklists. Past Checklists keep them." Cancel: still listed. Archive again → Archive: gone from Active.
12. Archived → TEST ESTRADA → "Delete permanently" → type `estrada` → Delete.
    - Expect: "No archived Employees."
13. Archive JOANNE M. ESTRADA. Archived → JOANNE → "Delete permanently".
    - Expect: "This Employee is on past Checklists. Archive them instead." Then Restore her.
