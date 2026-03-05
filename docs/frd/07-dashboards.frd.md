# Dashboards FRD

**Module:** Dashboards
**Prefix:** `DASH-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Overview

Three role-based dashboards, each showing data relevant to the user's role. Team isolation is enforced — Team Admins see only their own team and its programs, Members see only their own data per program.

---

## 2. Business Flows

### DASH-01: Team Admin Dashboard

**Actor:** Team Admin
**Trigger:** Team Admin logs in or navigates to `/team`
**Pre-conditions:** Team Admin is logged in, has a team

**Dashboard Sections:**

#### A. Team Overview (top cards)
- Team name
- Total members count (team roster)
- Total programs count (active programs)
- Quick links to programs

#### B. Programs List
- List of all programs in the team:
  - Program name
  - Active members count
  - Today's status: "X present, Y absent, Z unmarked" (or "Holiday" / "Weekend Off")
  - Time until cutoff (countdown if before cutoff, "Locked" if after)
  - Quick actions: Mark Attendance, View Members, View Deposits
- Clickable — each program links to the program detail page

#### C. Recent Activity (across all programs)
- Last 10 transactions (debits/credits) across all programs
- Last 5 attendance records across all programs

#### D. Navigation
- Programs (list all)
- Team Members (roster)
- Team Settings
- Per-program: Attendance, Members, Deposits, Holidays, Schedule, History

---

### DASH-02: Member Dashboard

**Actor:** Member
**Trigger:** Member logs in or navigates to `/member`
**Pre-conditions:** Member is logged in, belongs to at least one team

**Multi-Team, Multi-Program Handling:**
- If member belongs to **one team with one program** → show that program's dashboard directly
- If member belongs to **multiple teams or programs** → show team/program selector:
  - Grouped by team: "Team A > Program 1 | Program 2 | Team B > Program 3"
  - Default view: first team/program (alphabetical) or last viewed
  - "Summary" tab shows cross-team/program overview

**Dashboard Sections (per program):**

#### A. Program Info
- Team name
- Program name
- Team Admin name

#### B. Today's Status
- "You are marked: Present / Absent / Not yet marked"
- If absent: "₹[penalty] has been debited from your deposit"
- If holiday: "Today is a holiday — [description]"
- Today's schedule/topic (if set by Team Admin — see SCH module)

#### C. Attendance Stats
- This month: X days present, Y days absent, Z holidays
- Attendance percentage this month
- Calendar view — color-coded: green (present), red (absent), grey (holiday), white (future)

#### D. Financial Summary (only if payment system is active for this program)
- Deposit required: ₹X
- Deposit received: ₹Y
- Deposit pending: ₹Z
- Current balance: ₹W (highlighted red if negative)

#### E. Transaction History (only if payment system is active for this program)
- Table: Date | Type (Debit/Credit) | Amount | Balance After | Description
- Sorted by date (newest first)
- Color-coded: red for debits, green for credits

**Cross-Team/Program Summary (if multiple teams or programs):**

#### Summary Tab
- Table showing each program across all teams:
  - Team name
  - Program name
  - Attendance this month (present / absent / percentage)
  - Current balance (if payment system active)
  - Deposit status (Required / Received / Pending)

---

### DASH-03: Super Admin Dashboard

**Actor:** Super Admin
**Trigger:** Super Admin logs in or navigates to `/admin`
**Pre-conditions:** Super Admin is logged in

**Dashboard Sections:**

#### A. Platform Overview (top cards)
- Total teams on platform
- Total programs across all teams
- Total members across all teams
- Teams with attendance marked today
- Total penalties deducted today

#### B. All Teams List
- Table: Team Name | Admin Name | Programs Count | Total Members | Payment Status (Active/Disabled per program)
- Sortable by any column
- Clickable — clicking a team opens that team's programs list
- Drill into: Team → Program → full dashboard (same as DASH-01 program view but with Super Admin override capability)

#### C. Recent Platform Activity
- Last 20 transactions across all teams/programs
- Last 10 attendance records across all teams/programs

#### D. Super Admin Actions
- View/manage any team's data
- Edit/delete debit transactions (DEP-06)
- Override locked attendance (ATT-07)

---

## 3. Business Rules

| ID | Rule |
|----|------|
| DASH-R01 | Team Admin sees **only their own team's data** and its programs |
| DASH-R02 | Member sees **only their own data** within each program they're enrolled in |
| DASH-R03 | Super Admin sees **all teams, all programs, and all data** |
| DASH-R04 | Financial sections (deposits, transactions, balances) are **hidden** if payment system is disabled for a specific program |
| DASH-R05 | Member with multiple teams/programs sees a **team-program selector** and a **cross-program summary** |
| DASH-R06 | Dashboard data is **real-time** — reflects the latest state on page load |
| DASH-R07 | No CSV/PDF export in V1 |
| DASH-R08 | Team Admin dashboard shows **programs as the primary navigation unit** — each program has its own attendance, deposits, holidays, and schedule views |

---

## 4. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| DASH-E01 | Team Admin with no team | "You haven't created a team yet" | Redirect to team creation |
| DASH-E02 | Member with no teams | "You are not part of any team" | Show empty state |
| DASH-E03 | Unauthorized access | "You don't have access to this page" | Redirect to own dashboard |
| DASH-E04 | Team Admin with no programs | "No programs yet. Create your first program to get started." | Show CTA to create program |
