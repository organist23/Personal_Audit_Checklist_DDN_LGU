# Personnel Audit Checklist

HR's daily check of which LGU employees are present, absent, or away, recorded per office.

## People and places

**Admin**:
An HR user who logs in to the app. Every user is an Admin.
_Avoid_: User, HR account

**Office**:
An LGU department whose employees are checked together on one Checklist (for example HRMO, MO, GSO).
_Avoid_: Department, LGU, tab

**Employee**:
A person who belongs to one Office at a time and appears on that Office's Checklists.
_Avoid_: Staff, personnel

**Employment Status**:
The kind of appointment an Employee holds: Permanent, Casual, Co-terminous, Job Order, Contract.
_Avoid_: Status, contract type

## Checking

**Checklist**:
One Office's attendance record for one date and time.
_Avoid_: Sheet, audit, report

**Entry**:
One Employee's line on a Checklist: an Attendance Mark, optional Late/Undertime, optional Time In and Time Out, and Remarks.
_Avoid_: Row, record

**Attendance Mark**:
The one fixed outcome an Entry records: Present, Absent, TO, PLS, Leave, or Offset.
_Avoid_: Status, attendance status

**TO**:
Travel Order. The Employee is away on official travel.

**PLS**:
Personal Locator Slip. The Employee is out of the workplace under a locator slip.
_Avoid_: Personnel Locator Slip, pass slip

**Offset**:
Time off the Employee takes in exchange for extra hours already worked.
_Avoid_: CTO, compensatory time-off

**Late/Undertime**:
A flag added to a Present Entry when the Employee arrived late or left early.
_Avoid_: Tardy

## Lifecycle

**Archive**:
Hiding an Employee, Office, or Employment Status from new Checklists while past Checklists keep showing it.
_Avoid_: Deactivate, soft delete

**Permanent Delete**:
Removing an Employee, Office, or Employment Status for good. Allowed only when no Checklist refers to it.
_Avoid_: Delete, remove

**Recovery Code**:
A one-time code shown to an Admin when the account is created. It lets that Admin set a new password.
_Avoid_: Reset token, OTP
