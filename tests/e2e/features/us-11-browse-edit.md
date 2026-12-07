# US-11: Browse and edit Checklists

Run after US-13 (HRMO has Checklists today at 8:00 AM and 1:00 PM).

1. Checklists tab.
   - Expect: "+ New checklist", filters "Office: All ▾" and "Date: Any ▾", then cards newest first: HRMO <today> 1:00 PM above HRMO 8:00 AM.
   - Expect: each card shows "10 Employees · N marked" and "Edited by <your name>, <time saved>".
2. "Office: All ▾" → MSWDO.
   - Expect: only MSWDO cards, or "No Checklists match." Pick "All" again.
3. "Date: Any ▾" → pick a date with no Checklists.
   - Expect: "No Checklists match." Tap "Clear": all cards are back.
4. Tap the HRMO 8:00 AM card. Change one mark, Save.
   - Expect: "Saved". Go back: the card's marked count changed.
5. Open it again. Change one mark, do not save, tap "Change" (date or time).
   - Expect: "Save your changes first." and no picker. Tap Save.
6. Tap "Change" (date or time), pick today, then 1:00 PM.
   - Expect: "This Office already has a Checklist at that date and time." The band still shows 8:00 AM.
7. Tap "Change" (date or time), pick today, then 9:30 AM.
   - Expect: "Moved to <today> · 9:30 AM" and the band shows 9:30 AM. Go back: the card shows 9:30 AM.
8. Tap "Change" (date or time) and cancel the date picker.
   - Expect: nothing changes, no message.
