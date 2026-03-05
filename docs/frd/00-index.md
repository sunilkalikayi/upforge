# UpForge — FRD Index

**Project:** UpForge
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## FRD Documents

| # | File | Module | Version | Description |
|---|------|--------|---------|-------------|
| 01 | `01-master.frd.md` | Master | 2.0 | Product vision, goals, roles, business rules, module overview, acceptance criteria |
| 02 | `02-auth-user-management.frd.md` | Auth & User | 1.0+ | Registration, login, role-based access, password management, session handling |
| 03 | `03-team-management.frd.md` | Team & Program | 2.0 | Team creation, program CRUD, member roster, program enrollment, settings, holidays |
| 04 | `04-attendance.frd.md` | Attendance | 2.0 | Daily marking per program, cutoff enforcement, bulk update, auto-absent, calendar/history view |
| 05 | `05-deposit-penalty.frd.md` | Deposit & Penalty | 2.0 | Per-program deposit tracking, auto-debit on absence, credits, transaction ledger, debit protection |
| 06 | `06-notifications.frd.md` | Notifications | 2.0 | Email triggers with program context, debit alerts, invite emails, weekly summary, Resend integration |
| 07 | `07-dashboards.frd.md` | Dashboards | 2.0 | Super Admin, Team Admin (program-centric), and Member dashboard views (multi-team, multi-program) |
| 08 | `08-schedule.frd.md` | Schedule | 2.0 | Per-program daily syllabus/topic tracker, sub-items, bulk planning, member view |

---

## How to Read These FRDs

1. Start with `01-master.frd.md` for the full picture: vision, roles, business rules, and module overview.
2. Each module FRD is self-contained and covers:
   - **Information Captured** — every field described in plain English
   - **Business Flows** — step-by-step actions with actors, triggers, pre/post conditions
   - **Business Rules** — explicit logic and edge cases
   - **Validation Rules** — for every input field
   - **Error Scenarios** — with specific error messages
3. These FRDs are **purely functional** — they contain no database schemas, API contracts, code, or implementation details.

---

## Flow ID Convention

| Prefix | Module |
|--------|--------|
| `AUTH-` | Authentication & User Management |
| `TEAM-` | Team & Program Management |
| `ATT-` | Attendance (per program) |
| `DEP-` | Deposit & Penalty (per program) |
| `NTF-` | Notifications |
| `DASH-` | Dashboards |
| `SCH-` | Schedule (per program) |

---

## Scope

- Multi-tenant system — each Team Admin manages their own team and its programs independently
- **Multi-program model** — a team can run multiple programs simultaneously with independent tracking
- Super Admin has platform-wide visibility and override capability
- Attendance is strictly day-to-day with cutoff enforcement per program
- Deposit/penalty is ledger-style tracking only — no online payment integration. Conditional per program: only active if deposit > 0.
- Members can belong to multiple teams and be enrolled in multiple programs — each with independent data
- Email notifications via Resend (WhatsApp is future scope)
- Daily schedule/syllabus tracking per program — informational, does not affect attendance
