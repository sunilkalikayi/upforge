# Team & Program Management FRD

**Module:** Team & Program Management
**Prefix:** `TEAM-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Information Captured

### 1.1 Team

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| name | String | Yes | Unique team name across the platform |
| adminId | UUID (FK → User) | Yes | The Team Admin who owns this team |
| createdAt | Timestamp | Auto | Team creation time |

### 1.2 Program

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| teamId | UUID (FK → Team) | Yes | The team this program belongs to |
| name | String | Yes | Program name (e.g., "JavaScript Batch 1"), unique within team |
| penaltyAmount | Integer | Yes | Amount (in ₹) debited per absence (default: 100) |
| courseDuration | Integer | Yes | Duration number (e.g., 1, 2, 15) |
| courseDurationUnit | Enum | Yes | `DAYS`, `WEEKS`, or `MONTHS` |
| depositAmount | Integer | Auto-calc | Auto-calculated: penaltyAmount × effective days. Admin can increase but not decrease below auto-calc. If 0 → payment system disabled for this program. |
| cutoffTime | Time | Yes | Time after which attendance is locked (default: 21:00) |
| saturdayHoliday | Boolean | Yes | Whether Saturday is a holiday (default: false) |
| sundayHoliday | Boolean | Yes | Whether Sunday is a holiday (default: false) |
| isActive | Boolean | Yes | Whether the program is currently active (default: true) |
| createdAt | Timestamp | Auto | Program creation time |

### 1.3 TeamMember (team-level roster)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| teamId | UUID (FK → Team) | Yes | The team this member belongs to |
| userId | UUID (FK → User) | Yes | The user account linked to this member |
| isActive | Boolean | Yes | Whether the member is active in the team (default: true, soft delete) |
| joinedAt | Timestamp | Auto | When the member was added to the team |

### 1.4 ProgramMember (program enrollment with financials)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| programId | UUID (FK → Program) | Yes | The program this member is enrolled in |
| teamMemberId | UUID (FK → TeamMember) | Yes | The team member enrolled |
| currentBalance | Integer | Auto | Net balance (credits - debits). Default: 0. In paise. |
| totalReceived | Integer | Auto | Total deposits received. Default: 0. In paise. |
| isActive | Boolean | Yes | Whether the member is active in the program (default: true) |
| joinedAt | Timestamp | Auto | When the member was enrolled in the program |

### 1.5 Holiday (per program)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| programId | UUID (FK → Program) | Yes | The program this holiday belongs to |
| date | Date | Yes | The holiday date |
| description | String | No | Optional reason (e.g., "Diwali", "Republic Day") |

---

## 2. Business Flows

### TEAM-01: Create Team

**Actor:** Team Admin
**Trigger:** Team Admin navigates to team creation page (after sign-up or from dashboard)
**Pre-conditions:** User is logged in with role `TEAM_ADMIN`, does not already have a team

**Steps:**
1. Team Admin enters team name (required)
2. System validates the name (see Validation Rules)
3. System checks if team name already exists (case-insensitive)
4. If name exists → return error "A team with this name already exists"
5. System creates the Team record linked to the current user
6. System redirects to Team Admin dashboard (where they can create their first program)

**Post-conditions:** Team created. Team Admin can now create programs and add members.

---

### TEAM-02: Create Program

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Create Program" on the team dashboard or programs page
**Pre-conditions:** Team Admin is logged in, has a team

**Steps:**
1. Team Admin enters program details:
   - Program name (required, unique within team)
   - Penalty amount per absence (required, default ₹100)
   - Course duration (required) — number + unit (e.g., "1 month", "2 weeks", "15 days")
   - System **auto-calculates** minimum deposit:
     - DAYS: penaltyAmount × duration
     - WEEKS: penaltyAmount × (duration × 7)
     - MONTHS: penaltyAmount × (duration × 31)
   - Deposit amount — pre-filled with auto-calculated value, admin can **increase** but not go below
   - Set deposit to ₹0 to **disable** the payment/deposit system for this program
   - Cutoff time (required, default 9:00 PM)
   - Saturday as holiday (toggle, default OFF)
   - Sunday as holiday (toggle, default OFF)
2. System validates all fields (see Validation Rules)
3. System checks if program name already exists in this team (case-insensitive)
4. System creates the Program record
5. System redirects to the program's page

**Post-conditions:** Program created. Team Admin can now enroll members and mark attendance.

---

### TEAM-03: Add Member to Team (roster)

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Add Member" on the team members page
**Pre-conditions:** Team Admin is logged in, has a team

**Steps:**
1. Team Admin enters member details: name, email, phone (optional)
2. System validates all fields
3. System checks email conflicts (see AUTH-02 for full conflict rules)
4. System creates a User account with role = `MEMBER` and a generated temp password (if new)
5. System creates a TeamMember record linking the user to the team
6. System sends invite email with login credentials (if new account)
7. New member appears in the team's member roster

**Post-conditions:** Member added to team roster. Can now be enrolled in programs.

---

### TEAM-04: Enroll Member in Program

**Actor:** Team Admin
**Trigger:** Team Admin enrolls a team member into a specific program
**Pre-conditions:** Team Admin is logged in, member exists in team roster, program exists

**Steps:**
1. Team Admin selects member(s) to enroll from the team roster, OR selects a program and adds members to it
2. System checks if member is already enrolled in this program
3. If already enrolled → return error "This member is already enrolled in this program"
4. System creates ProgramMember record(s): balance = 0, totalReceived = 0
5. Enrolled member appears in the program's member list

**Post-conditions:** Member enrolled in program with zero balance. Attendance and financial tracking begins.

---

### TEAM-05: Add Member Directly to Program (combined flow)

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Add Member" from within a program's member page
**Pre-conditions:** Team Admin is logged in, program exists

**Steps:**
1. Team Admin enters member details: name, email, phone (optional)
2. System validates all fields and checks email conflicts (same as TEAM-03)
3. If user is NOT in team roster → auto-create TeamMember (add to roster first)
4. If user IS in team roster but NOT enrolled in this program → just enroll
5. If user IS already enrolled in this program → return error "This member is already enrolled in this program"
6. System creates User (if new) + TeamMember (if needed) + ProgramMember
7. System sends invite email (if new account)

**Post-conditions:** Member added to team roster (if not already) AND enrolled in the program in one step.

---

### TEAM-06: Remove Member from Team

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Remove" on a member in the team roster
**Pre-conditions:** Team Admin is logged in, member exists in their team

**Steps:**
1. System shows confirmation: "Are you sure you want to remove [Member Name]? They will be unenrolled from all programs. Historical data will be preserved."
2. Team Admin confirms
3. System sets TeamMember.isActive = false (soft delete)
4. System sets ProgramMember.isActive = false for all their program enrollments
5. Member no longer appears in active lists but historical data is preserved

**Post-conditions:** Member soft-deleted from team and all programs. Historical records preserved.

---

### TEAM-07: Unenroll Member from Program

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Unenroll" on a member within a program
**Pre-conditions:** Team Admin is logged in, member is enrolled in the program

**Steps:**
1. System shows confirmation: "Remove [Member Name] from [Program Name]? They will remain in the team roster."
2. Team Admin confirms
3. System sets ProgramMember.isActive = false
4. Member remains in team roster but no longer in this program

**Post-conditions:** Member unenrolled from program. Remains in team roster and other programs.

---

### TEAM-08: Update Program Settings

**Actor:** Team Admin
**Trigger:** Team Admin navigates to program settings page and saves changes
**Pre-conditions:** Team Admin is logged in, program exists

**Steps:**
1. Team Admin modifies one or more settings:
   - Penalty amount
   - Deposit amount (must remain ≥ auto-calculated minimum or be 0)
   - Cutoff time
   - Saturday holiday toggle
   - Sunday holiday toggle
2. System validates all fields
3. System updates the Program record
4. Changes take effect **from the current day forward only** — no retroactive changes

**Post-conditions:** Settings updated. Past attendance records and transactions are unaffected.

**Note:** Program name, course duration, and course duration unit cannot be changed after creation.

---

### TEAM-09: Add Holiday (per program)

**Actor:** Team Admin
**Trigger:** Team Admin adds a holiday from the program's holidays page
**Pre-conditions:** Team Admin is logged in, program exists

**Steps:**
1. Team Admin selects a date and optionally enters a description
2. System validates:
   - Date must be today or in the future
   - Date must not already be a holiday for this program
3. System creates Holiday record for the program
4. If the holiday is for today AND attendance has already been marked:
   - System shows warning: "Attendance has already been marked for today. Adding a holiday will not undo today's attendance or debits."

**Post-conditions:** Holiday added for this program. No attendance marking needed on that date.

---

### TEAM-10: Remove Holiday

**Actor:** Team Admin
**Trigger:** Team Admin removes a holiday from the program's holidays page
**Pre-conditions:** Team Admin is logged in, holiday exists for their program

**Steps:**
1. Team Admin clicks "Remove" on a holiday
2. System validates: holiday date must be today or in the future
3. System deletes the Holiday record

**Post-conditions:** Holiday removed. That date is now a working day for this program.

---

### TEAM-11: View Team Member Roster

**Actor:** Team Admin
**Trigger:** Team Admin navigates to the team members page
**Pre-conditions:** Team Admin is logged in, has a team

**Steps:**
1. System fetches all active TeamMember records for the team with user details
2. For each member, display:
   - Name, Email, Phone
   - Programs enrolled in (list of program names)
   - Joined date
3. List sorted by name (alphabetical)

**Post-conditions:** Team Admin sees the full team roster.

---

### TEAM-12: View Program Member List

**Actor:** Team Admin
**Trigger:** Team Admin navigates to a specific program's members page
**Pre-conditions:** Team Admin is logged in, program exists

**Steps:**
1. System fetches all active ProgramMember records for the program with user details
2. For each member, display:
   - Name, Email, Phone
   - Deposit status: "Required: ₹X | Received: ₹Y | Pending: ₹Z" (only if payment system active)
   - Current balance (can be negative, show in red)
   - Enrolled date
3. List sorted by name (alphabetical)
4. Financial columns hidden if program's depositAmount = 0

**Post-conditions:** Team Admin sees the program's member list with financial status.

---

## 3. Business Rules

| ID | Rule |
|----|------|
| TEAM-R01 | Team name must be unique across the platform (case-insensitive comparison) |
| TEAM-R02 | One Team Admin can create exactly one team |
| TEAM-R03 | A Member can belong to **multiple teams** and be enrolled in **multiple programs** — each program has independent data |
| TEAM-R04 | Penalty amount must be a positive integer (minimum ₹1) |
| TEAM-R05 | Deposit amount must be a non-negative integer (₹0 or more) |
| TEAM-R06 | Cutoff time must be a valid time between 00:00 and 23:59 |
| TEAM-R07 | Settings changes are non-retroactive — apply from current day forward only |
| TEAM-R08 | Holidays cannot be added for past dates |
| TEAM-R09 | Holidays cannot be removed for past dates |
| TEAM-R10 | Adding a holiday for today does not undo already-marked attendance or debits |
| TEAM-R11 | Weekend holiday settings do not affect past days |
| TEAM-R12 | When a member is removed/unenrolled, their historical data (attendance, transactions) is preserved via soft delete |
| TEAM-R13 | Deposit amount change applies to all members going forward (program-level setting) |
| TEAM-R14 | Team name cannot be changed after creation |
| TEAM-R15 | Deposit auto-calculation: DAYS = penalty × days, WEEKS = penalty × (weeks × 7), MONTHS = penalty × (months × 31) |
| TEAM-R16 | Deposit amount can be increased above auto-calculated minimum, but never decreased below it |
| TEAM-R17 | If deposit amount = ₹0 → payment system is **disabled** for that program |
| TEAM-R18 | Attendance tracking works regardless of whether payment system is enabled or not |
| TEAM-R19 | Program name must be unique within a team (case-insensitive) |
| TEAM-R20 | A team can have multiple active programs simultaneously |
| TEAM-R21 | Programs are fully independent — separate attendance, finances, holidays, schedule, cutoff times |
| TEAM-R22 | Program name, course duration, and course duration unit cannot be changed after creation |
| TEAM-R23 | Adding a member directly to a program auto-creates team membership if not already a team member |

---

## 4. Validation Rules

### Create Team Form

| Field | Rule | Error Message |
|-------|------|---------------|
| name | Required, 2–100 characters | "Team name must be between 2 and 100 characters" |
| name | Must be unique (case-insensitive) | "A team with this name already exists" |

### Create Program Form

| Field | Rule | Error Message |
|-------|------|---------------|
| name | Required, 2–100 characters | "Program name must be between 2 and 100 characters" |
| name | Must be unique within team (case-insensitive) | "A program with this name already exists in your team" |
| penaltyAmount | Required, positive integer, minimum 1 | "Penalty amount must be at least ₹1" |
| courseDuration | Required, positive integer, minimum 1 | "Course duration must be at least 1" |
| courseDurationUnit | Required, one of: DAYS, WEEKS, MONTHS | "Please select a valid duration unit" |
| depositAmount | Auto-calculated, must be ≥ auto-calc value OR exactly 0 | "Deposit amount cannot be less than ₹[auto-calc]" |
| cutoffTime | Required, valid time format (HH:MM) | "Please enter a valid cutoff time" |

### Add Member Form

| Field | Rule | Error Message |
|-------|------|---------------|
| name | Required, 2–100 characters | "Name must be between 2 and 100 characters" |
| email | Required, valid email format | "Please enter a valid email address" |
| phone | Optional, 10–15 digits if provided | "Please enter a valid phone number" |

### Add Holiday Form

| Field | Rule | Error Message |
|-------|------|---------------|
| date | Required, must be today or future | "Cannot add holidays for past dates" |
| date | Must not already be a holiday for this program | "This date is already marked as a holiday" |
| description | Optional, max 200 characters | "Description must be under 200 characters" |

---

## 5. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| TEAM-E01 | Duplicate team name | "A team with this name already exists" | Stay on form |
| TEAM-E02 | Admin already has a team | "You already have a team" | Redirect to dashboard |
| TEAM-E03 | Invalid penalty amount | "Penalty amount must be at least ₹1" | Stay on form |
| TEAM-E04 | Holiday in the past | "Cannot add holidays for past dates" | Stay on form |
| TEAM-E05 | Duplicate holiday | "This date is already marked as a holiday" | Stay on form |
| TEAM-E06 | Remove past holiday | "Cannot remove holidays for past dates" | Stay on page |
| TEAM-E07 | Member email conflict | See AUTH-E05, AUTH-E06 | Stay on form |
| TEAM-E08 | Duplicate program name | "A program with this name already exists in your team" | Stay on form |
| TEAM-E09 | Member already enrolled | "This member is already enrolled in this program" | Stay on form |
