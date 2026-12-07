# US-7: Manage Employment Statuses

Logged in. Run after US-6.

1. Manage → "Statuses".
   - Expect: PERMANENT, CO-TERMINOUS, CASUAL, CONTRACT, JOB ORDER, each with Move up, Move down, Rename, Archive. PERMANENT's "Move up" and JOB ORDER's "Move down" are greyed.
2. JOB ORDER → Move up four times.
   - Expect: JOB ORDER first.
3. Checklists → "+ New checklist" → HRMO → Start (a new time).
   - Expect: Job Order Employees listed before Permanent ones.
4. Manage → Statuses → JOB ORDER → Move down four times.
   - Expect: back to the first order.
5. "+ New Employment Status" → `casual`, Save.
   - Expect: "This name is already used".
6. Name `TRAINEE`, Save. Archive TRAINEE → Archive. Archived → TRAINEE → "Delete permanently" → type `trainee` → Delete.
   - Expect: "Employment Status added", then it is gone: "No archived Employment Statuses."
7. Archive CASUAL. Archived → CASUAL → "Delete permanently".
   - Expect: "Employees or Checklist Entries use this Employment Status. Archive it instead."
8. Manage → Employees → "+ New Employee" → "Employment Status: Choose ▾".
   - Expect: CASUAL is not in the list. Close it, go back.
9. Statuses → Archived → CASUAL → Restore.
   - Expect: CASUAL back in the Active list.
