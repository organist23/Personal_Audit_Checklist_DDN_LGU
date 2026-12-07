# US-12: Delete a Checklist

Run after US-11 (HRMO has Checklists today at 9:30 AM and 1:00 PM).

1. Open the HRMO 1:00 PM Checklist, scroll to the end, tap "Delete checklist".
   - Expect: a dialog "Delete the HRMO Checklist of <today> at 1:00 PM? Its Entries are removed for good.", a field "Type HRMO to confirm", Cancel, and a dimmed Delete.
2. Type `HRM`.
   - Expect: Delete stays dimmed and does nothing when tapped.
3. Tap Cancel.
   - Expect: the dialog closes, the Checklist is still there.
4. "Delete checklist" again, type ` hrmo ` (spaces, small letters).
   - Expect: Delete is active. Tap it.
5. Expect: back on the Checklists tab, the 1:00 PM card is gone, the 9:30 AM card is still there.
6. Dashboard tab, today.
   - Expect: the HRMO card shows 9:30 AM and its counts, not the deleted Checklist's.
