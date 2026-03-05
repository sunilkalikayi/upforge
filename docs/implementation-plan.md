# UpForge — Implementation Plan

**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## Implementation Phases

### Phase 1 — Project Setup ✅

**Goal:** Fully configured development environment ready for feature development.

| # | Task | Status |
|---|------|--------|
| 1 | Initialize Next.js 16 (App Router, TypeScript, Tailwind v4, ESLint, `src/` directory) | ✅ Done |
| 2 | Set up shadcn/ui | ✅ Done |
| 3 | Configure Drizzle ORM (drizzle-orm + drizzle-kit, db client, Supabase connection) | ✅ Done |
| 4 | Define DB schema (10 tables in Drizzle schema format) | ✅ Done |
| 5 | Configure NextAuth v5 (credentials provider, session strategy, role-based callbacks) | ✅ Done |
| 6 | Seed Super Admin script | ✅ Done |
| 7 | Set up Playwright (install, configure base test setup) | ✅ Done |
| 8 | Environment setup (`.env.local.example` with all required vars) | ✅ Done |
| 9 | TypeScript types & enums (`as const` objects) | ✅ Done |

**Deliverable:** Project boots, connects to DB, auth is wired up, no features yet.

---

### Phase 2 — Auth & Team/Program Management

**Goal:** Users can sign up, log in, create teams, create programs, and manage members.

**Depends on:** Phase 1

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Theme toggle + providers + root layout | — |
| 2 | Middleware for route protection | AUTH-05 |
| 3 | Sign-up page (Team Admin) | AUTH-01 |
| 4 | Login + Logout + Placeholder dashboards | AUTH-03, AUTH-04 |
| 5 | Team creation (just name) | TEAM-01 |
| 6 | Program creation (penalty, duration, deposit auto-calc, cutoff, weekends) | TEAM-02 |
| 7 | Program settings update (non-retroactive) | TEAM-06 |
| 8 | Add team members (roster) | TEAM-03 + AUTH-02 |
| 9 | Enroll members in program (or add+enroll in one step) | TEAM-04, TEAM-05 |
| 10 | Remove/unenroll members | TEAM-07, TEAM-08 |
| 11 | Member list (team-level roster + program-level with financials) | TEAM-09 |
| 12 | Holiday management (per program) | TEAM-10, TEAM-11 |
| 13 | Playwright tests | Auth flows, team CRUD, program CRUD, member management |

**Deliverable:** Full auth system, team creation, program management, member management.

---

### Phase 3 — Attendance System

**Goal:** Team Admin can mark daily attendance per program with cutoff enforcement.

**Depends on:** Phase 2

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Attendance marking page (per program) | ATT-01 |
| 2 | Mark individual attendance | ATT-02 |
| 3 | Bulk mark all present | ATT-03 |
| 4 | Bulk mark all absent | ATT-04 |
| 5 | Cutoff time enforcement | ATT-01 (disable after cutoff) |
| 6 | Auto-absent at cutoff (lazy evaluation) | ATT-05 |
| 7 | Holiday/weekend blocking | ATT-01 |
| 8 | Attendance history/calendar view (per program) | ATT-06 |
| 9 | Super Admin override | ATT-07 |
| 10 | Playwright tests | Marking flows, cutoff, bulk actions, auto-absent |

**Deliverable:** Complete attendance system with all rules enforced, per program.

---

### Phase 4 — Deposit & Penalty System (Conditional, per program)

**Goal:** Automatic penalties on absence, manual credit recording, transaction ledger — all per program.

**Depends on:** Phase 2, Phase 3

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Payment system activation check (per program) | DEP section 2 |
| 2 | Deposits page (per program, view all members) | DEP-01 |
| 3 | Add credit (record deposit) | DEP-02 |
| 4 | Auto-debit on absence | DEP-03 |
| 5 | Auto-credit on reversal | DEP-04 |
| 6 | Transaction ledger view (per program) | DEP-05 |
| 7 | Super Admin debit edit/delete | DEP-06 |
| 8 | Hide financial sections when disabled | DASH-R04 |
| 9 | Playwright tests | Debit/credit flows, balance tracking, conditional activation |

**Deliverable:** Full financial tracking tied to attendance, conditional per program.

---

### Phase 5 — Schedule System (per program)

**Goal:** Team Admin plans daily syllabus per program, members see today's session.

**Depends on:** Phase 2

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Schedule page (calendar/list view, per program) | SCH-01 |
| 2 | Add schedule entry | SCH-02 |
| 3 | Edit schedule entry | SCH-03 |
| 4 | Delete schedule entry | SCH-04 |
| 5 | Bulk schedule planning | SCH-05 |
| 6 | Today's schedule on member dashboard | SCH-06 |
| 7 | Playwright tests | CRUD flows, bulk planning, member view |

**Deliverable:** Complete per-program schedule management, visible to members.

---

### Phase 6 — Member Dashboard (Multi-Team, Multi-Program)

**Goal:** Members see their own data across all teams and programs.

**Depends on:** Phase 2, 3, 4, 5

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Team/program selector | DASH-02 |
| 2 | Today's status section (per program) | DASH-02 section B |
| 3 | Attendance stats + calendar view (per program) | DASH-02 section C |
| 4 | Financial summary (conditional, per program) | DASH-02 section D |
| 5 | Transaction history (conditional, per program) | DASH-02 section E |
| 6 | Cross-team/program summary tab | DASH-02 summary tab |
| 7 | Playwright tests | Multi-team/program view, switching, conditional sections |

**Deliverable:** Full member dashboard with multi-team, multi-program support.

---

### Phase 7 — Notifications

**Goal:** Email notifications on key events with program context.

**Depends on:** Phase 2, Phase 4

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Set up Resend integration | NTF-R01 |
| 2 | Absence debit email (with program name) | NTF-01 |
| 3 | Deposit exhausted email (with program name) | NTF-02 |
| 4 | Member invite email | NTF-03 |
| 5 | Weekly summary email (per-program breakdown) | NTF-04 |
| 6 | Fire-and-forget error handling | NTF-R05 |
| 7 | Playwright tests | Email trigger verification (mock Resend) |

**Deliverable:** All email notifications working with program context.

---

### Phase 8 — Super Admin & Team Admin Dashboards

**Goal:** Admin dashboards with full visibility and management.

**Depends on:** Phase 2

| # | Task | FRD Reference |
|---|------|---------------|
| 1 | Team Admin dashboard (programs list, overview) | DASH-01 |
| 2 | Team Admin navigation (program-centric) | DASH-01 section D |
| 3 | Super Admin dashboard (platform overview, all teams/programs) | DASH-03 |
| 4 | Super Admin team drill-down → programs | DASH-03 section B |
| 5 | Super Admin actions | DASH-03 section D |
| 6 | Playwright tests | Dashboard rendering, data accuracy, navigation |

**Deliverable:** Both admin dashboards complete with program-centric views.

---

### Phase 9 — Testing & Polish

**Goal:** Production-ready quality.

**Depends on:** All phases

| # | Task |
|---|------|
| 1 | End-to-end test coverage review |
| 2 | Edge cases: timezone handling, midnight cutoff, member added mid-course |
| 3 | Mobile-responsive UI across all pages |
| 4 | Error handling & loading states |
| 5 | Performance: page load times, query optimization |
| 6 | Security: input validation, SQL injection prevention, auth bypass attempts |
| 7 | Accessibility basics (keyboard navigation, screen reader labels) |

**Deliverable:** Polished, tested, deployable application.

---

## Phase Dependencies

```
Phase 1 (Setup) ✅
    │
    ├── Phase 2 (Auth & Team/Program Management)
    │       │
    │       ├── Phase 3 (Attendance — per program)
    │       │       │
    │       │       └── Phase 4 (Deposit & Penalty — per program)
    │       │
    │       ├── Phase 5 (Schedule — per program)
    │       │
    │       ├── Phase 7 (Notifications) ← also needs Phase 4
    │       │
    │       └── Phase 8 (Admin Dashboards — program-centric)
    │
    └── Phase 6 (Member Dashboard) ← needs Phase 2, 3, 4, 5
    │
    └── Phase 9 (Testing & Polish) ← needs all phases
```

---

## Verification Checklist

- [ ] Team Admin sign-up → create team → create program → add members → enroll in program → mark attendance → penalty debit
- [ ] Create 2 programs in same team → verify fully independent tracking
- [ ] Add member to team → enroll in both programs → verify independent balances
- [ ] Add member directly to program → verify auto team enrollment
- [ ] Cutoff enforcement: cannot mark after cutoff, auto-absent triggers (per program)
- [ ] Present ↔ Absent toggle: debit/credit adjusts in real-time (per program)
- [ ] Holidays: no attendance or penalty on holidays/weekends (per program)
- [ ] Deposit auto-calc: penalty × course duration, cannot decrease below minimum
- [ ] Payment system disabled when deposit = ₹0 (per program independently)
- [ ] Multi-team, multi-program member: team/program selector, cross-program summary
- [ ] Schedule: create, edit, delete, bulk plan, member sees today's session (per program)
- [ ] Email notifications: debit alert with program name, deposit exhausted, invite, weekly summary
- [ ] Super Admin: view all teams → programs, override attendance, edit/delete debits
- [ ] Settings changes apply forward only (non-retroactive, per program)
- [ ] Light & dark theme with user preference persistence
