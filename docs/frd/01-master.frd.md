# UpForge — Master FRD

**Project:** UpForge
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Product Vision

A simple, multi-tenant attendance tracking system where Team Admins create teams, run multiple programs/courses simultaneously, track daily attendance per program, and automatically penalize absences by debiting from a pre-deposited amount. Members receive email notifications on every debit.

- **Core Principle:** Attendance is strictly day-to-day. No backdating, no future marking.
- **Multi-Program Model:** A team can run multiple programs at the same time. Each program has independent settings, attendance, finances, holidays, and schedule. Members can be enrolled in multiple programs.
- **Financial Model:** Ledger-style tracking only — no online payment integration. Credits are recorded manually (offline payments), debits are fully automatic. Payment system is conditional per program — only active if deposit amount > 0.
- **Access Model:** Super Admin has platform-wide control. Team Admins manage their own team and its programs. Members have read-only access to their own data across all programs they're enrolled in.
- **Schedule:** Team Admins can plan a daily syllabus per program — members see what's being covered today.

---

## 2. Goals

1. Allow anyone to sign up, create a team, and run one or more programs
2. Enforce strict daily attendance per program with configurable cutoff time
3. Automatically debit a configurable penalty from member deposits on absence
4. Notify members via email on every debit with amount and remaining balance
5. Provide read-only dashboards for members to track their attendance and finances per program
6. Give Super Admin full platform visibility and override capability
7. Keep the system simple — no half-days, no complex leave management, no payment gateway

---

## 3. Non-Goals (V1)

1. WhatsApp notifications (future scope)
2. Online payment integration (deposits are tracked, not collected)
3. CSV/PDF export
4. Mobile native apps
5. Multi-team per admin (one admin = one team in V1)
6. Half-day, late, or approved leave statuses
7. Attendance marking by members themselves

---

## 4. System Roles

### 4.1 Role Definitions

| Role | Who | Access Scope |
|------|-----|-------------|
| `SUPER_ADMIN` | Platform owner (hardcoded email in env vars) | All teams, all programs, all data, override anything |
| `TEAM_ADMIN` | Anyone who signs up | Own team only — create programs, manage members, mark attendance, set holidays, add credits |
| `MEMBER` | Invited by Team Admin | Read-only — own attendance report, deposit balance, transaction history per program. Can belong to multiple teams and programs. |

### 4.2 Permission Matrix

| Action | Super Admin | Team Admin | Member |
|--------|:-----------:|:----------:|:------:|
| View all teams | ✅ | ❌ | ❌ |
| Create a team | ✅ | ✅ (one only) | ❌ |
| Create programs in team | ✅ | ✅ (own team) | ❌ |
| Add/remove team members | ✅ | ✅ (own team) | ❌ |
| Enroll/unenroll members in programs | ✅ | ✅ (own team) | ❌ |
| Mark attendance (per program) | ✅ | ✅ (own team, today, before cutoff) | ❌ |
| Edit attendance after cutoff | ✅ | ❌ | ❌ |
| Set holidays (per program) | ✅ | ✅ (own team) | ❌ |
| Configure program settings | ✅ | ✅ (own team) | ❌ |
| Add credits (record deposit, per program) | ✅ | ✅ (own team) | ❌ |
| Edit/delete debits | ✅ | ❌ | ❌ |
| View own attendance & balance | ✅ | ✅ | ✅ |
| View program attendance & balances | ✅ | ✅ (own team) | ❌ |

---

## 5. Operating Principles

1. **Strict Day-to-Day Attendance:** Attendance can only be marked for today, per program. No backdating, no pre-marking.
2. **Cutoff Enforcement:** Each program has a cutoff time. After cutoff, attendance is permanently locked for that day. Unmarked members are auto-marked absent.
3. **Editable Until Cutoff:** Before cutoff, Team Admin can toggle Present ↔ Absent freely within a program. Debits/credits adjust automatically in real-time.
4. **Automatic Debits, Manual Credits:** Absence penalty is deducted automatically per program. Deposit payments are recorded manually by Team Admin.
5. **Debit Protection:** Only Super Admin can edit or delete debit transactions. Team Admin cannot undo automatic penalties.
6. **Non-Retroactive Settings:** Changes to program settings (penalty, cutoff, weekends) apply from the current day forward only.
7. **Unique Team Names:** Team names are globally unique across the platform, enforced at the database level.
8. **Unique Program Names per Team:** Program names must be unique within a team.
9. **Notifications on Every Debit:** Members receive an email for every absence penalty with the debit amount, program name, and remaining balance.
10. **Multi-Team, Multi-Program Members:** A member can belong to multiple teams and be enrolled in multiple programs. Each program has independent attendance, balance, and transactions.
11. **Conditional Payment System:** If a program's deposit amount = ₹0, the payment system is disabled for that program — attendance works but no financial tracking.
12. **Course Duration Drives Deposit:** Deposit is auto-calculated from penalty × course duration (days/weeks/months). Admin can increase but not decrease below the calculated minimum.
13. **Program Independence:** Programs within a team are fully independent — separate attendance, finances, holidays, schedule, and cutoff times. Marking attendance in Program A has no effect on Program B.
14. **Light & Dark Theme:** Application supports both light and dark mode with user preference and system detection.

---

## 6. Information Model Summary

| Entity | Purpose | Key Information |
|--------|---------|-----------------|
| User | All platform users | Email, password (hashed), name, phone, role, created timestamp |
| Team | A group managed by one Team Admin | Unique name, admin link |
| Program | A course/batch within a team | Team link, name, penalty amount, course duration, deposit amount (auto-calc), cutoff time, weekend settings, active status |
| TeamMember | Links a user to a team (roster) | Team link, user link, active status, join date |
| ProgramMember | Links a team member to a program (enrollment) | Program link, team member link, current balance, total received, active status, join date |
| Holiday | Program-specific non-working days | Program link, date, optional description |
| Attendance | Daily attendance records per program | Program member link, date, status (PRESENT/ABSENT), who marked it, timestamp |
| Transaction | Financial ledger per program (only when payment active) | Program member link, type (DEBIT/CREDIT), amount, balance after, description, date |
| Schedule | Daily syllabus/topic plan per program | Program link, date, title, description, sub-items |

---

## 7. Module Overview

### Module 1: Auth & User Management (`AUTH-`)
- Team Admin sign-up (email + password)
- Member account creation (by Team Admin, email + generated password)
- Login for all roles
- Role-based dashboard routing
- Password hashing, session management

### Module 2: Team & Program Management (`TEAM-`)
- Team creation with unique name
- Program creation with settings (penalty, course duration, deposit auto-calc, cutoff, weekend holidays)
- Program settings update (non-retroactive)
- Add/remove team members (team-level roster)
- Enroll/unenroll members in programs
- Member list with program-level financial status

### Module 3: Attendance (`ATT-`) — per program
- Daily attendance marking (today only, before program's cutoff)
- Bulk mark all present/absent within a program
- Toggle individual members
- Auto-absent at cutoff for unmarked members
- Calendar/history view (past = read-only, today = active, future = empty)

### Module 4: Deposit & Penalty (`DEP-`) — per program, conditional (deposit > 0)
- Deposit auto-calculated from penalty × course duration
- Per-member display: Required / Received / Pending
- Dedicated Deposits page per program for adding credits
- Auto-debit on absence
- Transaction ledger (all debits and credits with running balance)
- Debit edit/delete restricted to Super Admin

### Module 5: Notifications (`NTF-`)
- Email on every absence debit (member name, program name, date, amount, remaining balance)
- Email when deposit hits zero (exhausted warning)
- Invite email when member is added to a team
- Weekly summary email to Team Admin (per program)

### Module 6: Dashboards (`DASH-`)
- **Super Admin:** All teams list, drill into teams → programs, manage anything
- **Team Admin:** Team overview with programs list, per-program attendance/finances, member balances
- **Member:** Personal view — programs across teams, attendance & finances per program, summary view

### Module 7: Schedule (`SCH-`) — per program
- Daily syllabus/topic planning by Team Admin per program
- Sub-items within each day (topics, exercises, etc.)
- Bulk planning for future dates
- Members see "Today's Session" per program on their dashboard (read-only)
- Informational only — does not affect attendance or penalties

---

## 8. Module Dependency Map

```
Auth & User Management
       |
       +--- Team & Program Management (depends on Auth)
       |       |
       |       +--- Team CRUD
       |       +--- Program CRUD (settings, deposit auto-calc)
       |       +--- Team Member CRUD (roster)
       |       +--- Program Member CRUD (enrollment)
       |
       +--- Attendance [per program] (depends on Program Management)
       |       |
       |       +--- Daily Marking
       |       +--- Cutoff Enforcement
       |       +--- Bulk Actions
       |
       +--- Deposit & Penalty [per program, CONDITIONAL: deposit > 0] (depends on Attendance)
       |       |
       |       +--- Auto-Debit (triggered by Attendance)
       |       +--- Manual Credit
       |       +--- Transaction Ledger
       |
       +--- Notifications (triggered by Deposit & Penalty, Team Management)
       |
       +--- Schedule [per program] (depends on Program Management)
       |
       +--- Dashboards (reads from all modules)
```

---

## 9. Implementation Phases

| Phase | Module | Depends On |
|-------|--------|------------|
| 1 | Project Setup (framework, DB, auth config) | — |
| 2 | Auth & Team/Program Management | Phase 1 |
| 3 | Attendance System (per program) | Phase 2 |
| 4 | Deposit & Penalty System (per program, conditional) | Phase 2, 3 |
| 5 | Schedule System (per program) | Phase 2 |
| 6 | Member Dashboard (multi-team, multi-program) | Phase 2, 3, 4, 5 |
| 7 | Notifications | Phase 2, 4 |
| 8 | Super Admin Dashboard | Phase 2 |
| 9 | Testing & Polish | All phases |

---

## 10. Acceptance Criteria (V1)

1. Team Admin can sign up, create a team with unique name
2. Team Admin can create one or more programs in their team with settings (penalty, course duration, cutoff time)
3. Team Admin can add members to team roster (creates account or links existing, sends invite email)
4. Team Admin can enroll team members in specific programs, or add+enroll in one step
5. Team Admin can mark attendance per program for today only, before cutoff time
6. Bulk "Mark All Present" / "Mark All Absent" works per program
7. After cutoff, attendance is locked per program — unmarked members are auto-marked absent
8. Absence triggers automatic debit from member's program balance (only when payment system is active for that program)
9. Team Admin can add credits per program but cannot edit/delete debits
10. Super Admin can view all teams/programs, override attendance, and edit/delete debits
11. Members can log in and view their attendance, balance, and transactions per program
12. Members see a team/program selector and cross-program summary on their dashboard
13. Email notification is sent on every debit with program name, amount and remaining balance
14. Weekend holiday settings per program prevent attendance marking on those days
15. Custom holidays can be set per program in advance — no attendance or penalty
16. Settings changes per program apply from current day forward only
17. All monetary values track correctly per program (Required / Received / Pending per member)
18. Deposit amount is auto-calculated from penalty × course duration; admin can increase but not decrease below minimum
19. Payment system is disabled per program when deposit amount = ₹0
20. Team Admin can create daily schedule entries per program with sub-items; members see "Today's Session"
21. Schedule is informational only — does not affect attendance or penalties
22. A team can run multiple programs simultaneously with fully independent tracking
23. Application supports light and dark theme with user preference persistence
