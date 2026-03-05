# Attendance FRD

**Module:** Attendance
**Prefix:** `ATT-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Information Captured

### 1.1 Attendance

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| programMemberId | UUID (FK → ProgramMember) | Yes | The program member this record belongs to |
| date | Date | Yes | The date of attendance (always today when created) |
| status | Enum | Yes | `PRESENT` or `ABSENT` |
| markedBy | UUID (FK → User) | Yes | Who marked it (Team Admin or system for auto-absent) |
| createdAt | Timestamp | Auto | When the record was first created |
| updatedAt | Timestamp | Auto | When the record was last modified |

---

## 2. Business Flows

### ATT-01: Open Today's Attendance Page

**Actor:** Team Admin
**Trigger:** Team Admin navigates to the attendance page
**Pre-conditions:** Team Admin is logged in, has a program with at least one enrolled member

**Steps:**
1. System determines today's date
2. System checks if today is a non-working day:
   - Is today a holiday? (check Holiday table)
   - Is today Saturday AND program's `saturdayHoliday` is ON?
   - Is today Sunday AND program's `sundayHoliday` is ON?
3. If today is a non-working day → show "Today is a holiday — no attendance needed" with the reason
4. If today is a working day → check if current time is before or after cutoff
5. If after cutoff → show today's attendance as **read-only** (locked)
6. If before cutoff → show the attendance marking form:
   - List of all active program members
   - Each member has a toggle: Present / Absent
   - If attendance was already marked for some members today → show their current status
   - If not yet marked → toggle is in neutral/unmarked state
   - "Mark All Present" and "Mark All Absent" bulk action buttons at the top

**Post-conditions:** Attendance page is displayed with the correct state

---

### ATT-02: Mark Individual Member Attendance

**Actor:** Team Admin
**Trigger:** Team Admin toggles a member's status to Present or Absent
**Pre-conditions:** Today is a working day, current time is before cutoff

**Steps:**
1. Team Admin clicks Present or Absent for a specific member
2. System validates: current time < cutoff time
3. If time >= cutoff → return error "Cutoff time has passed. Attendance is locked for today."

**If marking as ABSENT (new record or changing from PRESENT):**
4. System creates or updates the Attendance record (status = ABSENT, markedBy = current user)
5. System auto-debits the penalty amount from the member's balance:
   - Fetch program's `penaltyAmount`
   - Update ProgramMember: `currentBalance = currentBalance - penaltyAmount`
   - Create Transaction record: type = DEBIT, amount = penaltyAmount, balanceAfter = new balance, description = "Absence penalty — [date]"
6. System triggers debit notification email to the member (see NTF-01)

**If marking as PRESENT (new record or changing from ABSENT):**
4. System creates or updates the Attendance record (status = PRESENT, markedBy = current user)
5. If the member was previously marked ABSENT today (changing from ABSENT → PRESENT):
   - System reverses the debit:
   - Update ProgramMember: `currentBalance = currentBalance + penaltyAmount`
   - Update ProgramMember: (do NOT change `totalReceived` — this was a reversal, not a deposit)
   - Create Transaction record: type = CREDIT, amount = penaltyAmount, balanceAfter = new balance, description = "Absence reversal — [date]"

**Post-conditions:** Attendance record saved, financial adjustments applied if needed

---

### ATT-03: Bulk Mark All Present

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Mark All Present" button
**Pre-conditions:** Today is a working day, current time is before cutoff

**Steps:**
1. Team Admin clicks "Mark All Present"
2. System validates: current time < cutoff time
3. For each active program member:
   - If no attendance record for today → create record with status = PRESENT
   - If already PRESENT → no change
   - If currently ABSENT → change to PRESENT and reverse the debit (same as ATT-02 reversal logic)
4. UI updates to show all members as Present

**Post-conditions:** All members marked Present, any previous debits reversed

---

### ATT-04: Bulk Mark All Absent

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Mark All Absent" button
**Pre-conditions:** Today is a working day, current time is before cutoff

**Steps:**
1. Team Admin clicks "Mark All Absent"
2. System shows confirmation: "This will mark all members as absent and apply penalty deductions. Continue?"
3. Team Admin confirms
4. System validates: current time < cutoff time
5. For each active program member:
   - If no attendance record for today → create record with status = ABSENT, apply debit
   - If already ABSENT → no change
   - If currently PRESENT → change to ABSENT and apply debit (same as ATT-02 debit logic)
6. UI updates to show all members as Absent

**Post-conditions:** All members marked Absent, debits applied for all

---

### ATT-05: Auto-Mark Absent at Cutoff

**Actor:** System (cron job / on-demand check)
**Trigger:** Cutoff time is reached for a program, OR Team Admin opens attendance page after cutoff
**Pre-conditions:** Today is a working day for this program

**Steps:**
1. System identifies all active program members who have NO attendance record for today
2. For each unmarked member:
   - Create Attendance record: status = ABSENT, markedBy = "SYSTEM" (or a system user ID)
   - Apply debit: same logic as ATT-02 (debit penalty, create transaction, update balance)
   - Trigger debit notification email
3. Lock the attendance for today — no further changes allowed (except by Super Admin)

**Post-conditions:** All unmarked members are now marked absent with debits applied. Today's attendance is locked.

**Implementation Note:** Since Vercel free tier cron has minimum 1-hour intervals, the more reliable approach is:
- When anyone opens the attendance page for today after cutoff → system checks for unmarked members and auto-marks them absent
- This "lazy evaluation" approach is more reliable than depending on a cron job firing at the exact cutoff time

---

### ATT-06: View Attendance History (Calendar View)

**Actor:** Team Admin
**Trigger:** Team Admin navigates to attendance history
**Pre-conditions:** Team Admin is logged in, has a program

**Steps:**
1. System displays a monthly calendar view
2. Each day shows:
   - **Working day (past, before today):** Summary — "X present, Y absent" — clickable for details
   - **Holiday:** Marked as "Holiday" with description
   - **Weekend holiday:** Marked as "Saturday Off" or "Sunday Off"
   - **Today:** Highlighted — shows "Active" (if before cutoff) or "Locked" (if after cutoff) with summary
   - **Future:** Empty / greyed out
3. Team Admin can click any past day to see the full breakdown:
   - List of all members with their status (Present/Absent) for that day
   - This view is read-only

**Post-conditions:** Team Admin sees attendance history in calendar format

---

### ATT-07: Super Admin Override (Edit Locked Attendance)

**Actor:** Super Admin
**Trigger:** Super Admin views a program's attendance for a specific day and edits it
**Pre-conditions:** Super Admin is logged in

**Steps:**
1. Super Admin navigates to a program's attendance for any date (past or present)
2. System shows attendance with edit capability (even if locked / past cutoff)
3. Super Admin toggles a member's status
4. System applies the same financial logic as ATT-02:
   - Present → Absent: apply debit
   - Absent → Present: reverse debit
5. System records the change with markedBy = Super Admin's user ID

**Post-conditions:** Attendance record updated, financial adjustments applied. This is the only way to modify locked/past attendance.

---

## 3. Business Rules

| ID | Rule |
|----|------|
| ATT-R01 | Attendance can only be marked for **today** — no past dates, no future dates (except by Super Admin override) |
| ATT-R02 | Attendance marking is only allowed **before the program's cutoff time** |
| ATT-R03 | After cutoff, attendance is **permanently locked** for that day |
| ATT-R04 | Unmarked members at cutoff are **auto-marked absent** with debit applied |
| ATT-R05 | Toggling from Present → Absent triggers an **automatic debit** |
| ATT-R06 | Toggling from Absent → Present triggers an **automatic credit reversal** |
| ATT-R07 | Only two statuses exist: `PRESENT` and `ABSENT` — no half-day, late, or leave |
| ATT-R08 | Attendance is **not required** on holidays or weekend holidays |
| ATT-R09 | If today is a holiday, the attendance page shows "Holiday" and disables marking |
| ATT-R10 | Bulk actions ("Mark All Present/Absent") follow the same debit/credit rules as individual marking |
| ATT-R11 | **Only Super Admin** can edit attendance after cutoff or for past dates |
| ATT-R12 | Each attendance record tracks **who marked it** (Team Admin, Super Admin, or SYSTEM) |
| ATT-R13 | A member can have at most **one attendance record per program per day** (unique constraint: programMemberId + date) |
| ATT-R14 | The debit amount used is the **current program penalty amount** at the time of marking (not a historical snapshot) |

---

## 4. Validation Rules

### Attendance Marking

| Check | Rule | Error Message |
|-------|------|---------------|
| Date | Must be today | "Attendance can only be marked for today" |
| Time | Must be before cutoff | "Cutoff time has passed. Attendance is locked for today." |
| Holiday | Today must not be a holiday | "Today is a holiday. No attendance needed." |
| Weekend | Today must not be a weekend holiday | "Today is [Saturday/Sunday] and is set as a holiday." |
| Member | Must be an active member of the program | "This member is not enrolled in this program" |
| Role | Must be Team Admin (own team) or Super Admin | "You don't have permission to mark attendance" |

---

## 5. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| ATT-E01 | Marking after cutoff | "Cutoff time has passed. Attendance is locked for today." | Disable toggles, show read-only |
| ATT-E02 | Today is a holiday | "Today is a holiday. No attendance needed." | Show holiday banner |
| ATT-E03 | Today is a weekend holiday | "Today is [Saturday/Sunday] and is set as a holiday." | Show holiday banner |
| ATT-E04 | No program members | "No members enrolled in this program. Enroll members to start tracking attendance." | Show empty state with CTA |
| ATT-E05 | Trying to mark past/future date | "Attendance can only be marked for today" | Redirect to today |
| ATT-E06 | Concurrent edit conflict | "Attendance was updated by someone else. Please refresh." | Refresh the page |
