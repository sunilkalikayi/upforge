# UpForge

Multi-tenant team management platform with multi-program support, attendance tracking, deposit-based penalty management, and daily scheduling.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Database | Supabase (PostgreSQL) |
| ORM | Drizzle ORM (server-side only) |
| Auth | NextAuth v5 (credentials provider) |
| Email | Resend |
| UI | Tailwind CSS v4 + shadcn/ui |
| Testing | Playwright (E2E) |
| Deployment | Vercel |

---

## Project Structure

```
upforge/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (auth)/             # Auth pages (login, signup)
│   │   ├── (dashboard)/        # Protected dashboard routes
│   │   │   ├── admin/          # Super Admin dashboard
│   │   │   ├── team/           # Team listing, [teamId] detail, programs
│   │   │   ├── programs/       # Admin program management + standalone creation
│   │   │   └── member/         # Member dashboard (read-only)
│   │   ├── join/[code]/        # Public invite link page (semi-public)
│   │   └── api/                # API routes
│   ├── components/             # React components
│   │   ├── ui/                 # shadcn/ui components
│   │   └── ...                 # Feature-specific components
│   ├── lib/                    # Shared utilities
│   │   ├── db/                 # Drizzle schema, client, migrations
│   │   ├── auth/               # NextAuth config
│   │   └── email/              # Resend templates & helpers
│   ├── actions/                # Server Actions
│   └── types/                  # TypeScript type definitions
├── tests/                      # Playwright E2E tests
├── docs/                       # Project documentation
│   ├── frd/                    # Functional Requirements Documents
│   ├── implementation-plan.md  # Phase-by-phase build plan
│   └── tech-docs.md            # Technical architecture docs
├── CLAUDE.md                   # This file
└── .env.local                  # Environment variables (not committed)
```

---

## Roles

| Role | Access |
|------|--------|
| `SUPER_ADMIN` | Platform-wide: view all teams/programs, override anything, edit/delete debits, /admin dashboard |
| `TEAM_ADMIN` | Own teams: create programs, mark attendance, manage members, add credits, set holidays |
| `MEMBER` | Read-only: view own attendance, deposit balance, transaction history per program |

**Note:** Roles determine default landing page on login, NOT access restrictions. All authenticated users can access both `/team` and `/member` routes. Any user can create and manage multiple teams.

---

## Key Business Rules

1. **Multi-program model** — a team can run multiple programs simultaneously with fully independent tracking (attendance, finances, holidays, schedule, cutoff)
2. **Program independence** — marking attendance in Program A has no effect on Program B
3. **Attendance is strictly day-to-day** — today only, no backdating, no future marking
4. **Cutoff time** — per-program setting (default 9 PM). After cutoff, attendance is locked permanently
5. **Editable until cutoff** — Present ↔ Absent toggles allowed before cutoff. Debit/credit adjusts automatically
6. **Auto-absent at cutoff** — unmarked members are automatically marked absent
7. **Debits are automatic** — triggered on absence, cannot be edited by Team Admin (Super Admin only)
8. **Credits are manual** — Team Admin records received payments (offline handling)
9. **Team names are globally unique** — enforced at DB level
10. **Program names unique per team** — enforced at DB level
11. **Weekend holidays** — Saturday/Sunday holiday settings per program, non-retroactive
12. **Settings changes** — apply from current day forward only
13. **Multi-team, multi-program members** — a member can belong to multiple teams and be enrolled in multiple programs, each with independent data
14. **Conditional payment system** — only active when program's deposit amount > 0. If 0, attendance works but no financial tracking
15. **Deposit auto-calculation** — deposit = penalty × min(total_days, 31). Duration converted to days (DAYS: ×1, WEEKS: ×7, MONTHS: ×31), capped at 31 days (one month). Admin can increase but not decrease below minimum
16. **Schedule is informational** — daily syllabus/topic tracker per program, does not affect attendance or penalties
19. **Standalone programs** — admins can create programs without an existing team; a personal team is auto-created behind the scenes
20. **Invite links** — each program has a unique invite code; members can self-join via `/join/{code}` (sign up as MEMBER role or log in, then auto-enroll)
21. **Semi-public join page** — `/join` is accessible to both authenticated and unauthenticated users
17. **Light & dark theme** — class-based dark mode via `next-themes`, user can toggle, system preference detected, persisted in localStorage
18. **Soft delete** — team members and program members use `isActive` boolean for removal (preserves historical data)
19. **Multi-team** — any user can create and manage multiple teams, regardless of role
20. **Route access** — all authenticated users can access `/team` and `/member`; only SUPER_ADMIN can access `/admin`
21. **Header navigation** — persistent "My Teams" and "My Programs" links in dashboard header for easy switching

---

## Development Conventions

### Naming
- **Files**: kebab-case (`team-settings.tsx`, `mark-attendance.ts`)
- **Components**: PascalCase (`TeamSettings`, `AttendanceTable`)
- **Variables/functions**: camelCase (`markAttendance`, `getCurrentBalance`)
- **DB tables**: snake_case (handled by Drizzle)
- **Types/Interfaces**: PascalCase with descriptive names (`ProgramMember`, `AttendanceRecord`)

### Patterns
- **Server Actions** for all mutations (no API routes for form submissions)
- **API routes** only for external integrations (cron jobs, webhooks)
- **Drizzle ORM** runs server-side only — never import in client components
- **Password hashing** via bcrypt before storing
- **All monetary values** stored as integers (paise/cents) to avoid floating point issues

### Code Quality
- Every feature includes Playwright E2E tests
- No `any` types — strict TypeScript
- No hardcoded strings for roles/statuses — use enums/constants

---

## Environment Variables

```env
# Supabase
DATABASE_URL=           # Supabase PostgreSQL connection string
DIRECT_URL=             # Supabase direct connection (for migrations)

# NextAuth
NEXTAUTH_SECRET=        # Random secret for session encryption
NEXTAUTH_URL=           # App URL (http://localhost:3000 in dev)

# Resend
RESEND_API_KEY=         # Resend email API key

# Super Admin
SUPER_ADMIN_EMAIL=      # Hardcoded super admin email
```

---

## Working Rules (MUST FOLLOW)

1. **FRD first, then build** — any change (new feature, modification, fix) must be documented in the FRD before writing any code. FRD is the single source of truth.
2. **Maintain context** — keep CLAUDE.md, MEMORY.md, and FRD updated after every session
3. **Keep tech docs** — maintain technical documentation alongside development
4. **Playwright tests** — every feature gets E2E tests in the same phase
5. **Maintain FRD** — Functional Requirements Document stays up to date
6. **No bulk changes** — explain every edit, get approval before making it
7. **Ask before coding** — always describe what you'll do and wait for confirmation
8. **No Co-Authored-By** — never add attribution trailers to git commits

---

## Key Documentation

- **FRD**: `docs/frd/` — Functional requirements, business flows, validation rules
- **Implementation Plan**: `docs/implementation-plan.md` — Phase-by-phase build roadmap
- **Tech Docs**: `docs/tech-docs.md` — Architecture, DB schema, API design

---

## Database Tables

| Table | Purpose |
|-------|---------|
| `users` | All platform users (Super Admin, Team Admin, Member) |
| `teams` | Team container: unique name, admin link |
| `programs` | Program within a team: penalty, duration, deposit, cutoff, weekends, active status, invite_code (unique, nullable). Unique(team_id, name) |
| `team_members` | Links user to team (roster). Soft delete via is_active. Unique(team_id, user_id) |
| `program_members` | Links team member to program with financials (balance, total_received). Soft delete. Unique(program_id, team_member_id) |
| `holidays` | Program-specific non-working days. Unique(program_id, date) |
| `attendance` | Daily records per program: PRESENT/ABSENT. Unique(program_member_id, date) |
| `transactions` | Financial ledger per program: DEBIT/CREDIT with running balance (only when payment active) |
| `schedules` | Daily syllabus/topic per program. Unique(program_id, date) |
| `schedule_items` | Sub-items within a schedule entry, ordered by sort_order |

All monetary values stored as **integers in paise** (₹100 = 10000 paise).

---

## Entity Hierarchy

```
Team (container — name, admin)
  ├── TeamMember (team-level roster)
  └── Program (settings: penalty, deposit, cutoff, weekends)
        ├── ProgramMember (enrollment with financials)
        │     ├── Attendance
        │     └── Transaction
        ├── Holiday
        └── Schedule → ScheduleItem
```

---

## E2E Test Architecture

```
tests/
├── setup/auth.setup.ts     # Creates TEAM_ADMIN + MEMBER + SUPER_ADMIN storageState
├── helpers/
│   ├── constants.ts        # Email prefixes, shared credentials
│   ├── db.ts               # Direct DB cleanup, seed, query helpers
│   └── auth.ts             # loginViaUI, signupViaUI, autoAcceptDialogs
├── auth.spec.ts            # 12 tests: signup, login, logout, role redirects
├── route-protection.spec.ts # 7 tests: unauthenticated + role-based access (open routes)
├── team.spec.ts            # 5 tests: team CRUD, multi-team, redirects
├── program.spec.ts         # 9 tests: program CRUD, settings, deposit calc
├── members.spec.ts         # 8 tests: roster management, enrollment
├── attendance.spec.ts      # 13 tests: mark individual/bulk, toggle, cutoff, holiday, auto-absent, history
├── deposits.spec.ts        # 11 tests: deposits page, add credit, ledger, filters, navigation, dashboard link
├── holidays.spec.ts        # 3 tests: add/remove holidays
├── schedule.spec.ts        # 7 tests: CRUD schedule entries, duplicate date, dashboard link
├── member-dashboard.spec.ts # 10 tests: program info, today status, attendance, calendar, financial, transactions, navigation, empty state
├── notifications.spec.ts   # 5 tests: cron auth (401/200), fire-and-forget email safety
├── admin-dashboard.spec.ts # 10 tests: overview cards, teams table, drill-down, Super Admin access, access control
├── standalone-programs.spec.ts # 13 tests: standalone creation, invite link UI, join page (auth/unauth), signup-via-invite flow
├── polish.spec.ts          # 10 tests: landing page redirects (4 roles), security headers, robots.txt, sitemap.xml
└── smoke.spec.ts           # 2 tests: app loads, redirects
```

Key patterns:
- **Email-prefix isolation**: Each spec uses a unique prefix (`e2e-auth-`, `e2e-team-`, etc.) to prevent cross-file conflicts
- **Prefix-targeted cleanup**: Use `cleanupMemberDataByPrefix(programId, prefix)` instead of `cleanupAttendanceData(programId)` to avoid cross-spec data interference when specs share the same program
- **Setup project**: Runs first, creates shared auth states saved as `tests/.auth/*.json`
- **`fullyParallel: false`**: Tests within files run sequentially (create before read/update/delete)
- **loginViaUI**: Handles `router.refresh()` with `Promise.race` (URL change vs error vs timeout fallback)
- **Radix Popover**: Press `Escape` after date selection to close before interacting with form
- **Calendar outside days**: Use `td:not([data-disabled]):not([data-outside]) button` selector to avoid picking days from adjacent months
- **Dialog locators**: Use `getByRole('dialog', { name: /specific title/i })` instead of `[role="dialog"]` — Radix Popover content also has `role="dialog"`, causing strict mode violations
- **Member tests**: Use `test.use({ storageState: 'tests/.auth/member.json' })` to override per-file; fresh browser context with `{ storageState: { cookies: [], origins: [] } }` for unenrolled member testing

---

## Current Status

- **Phase**: 9 — Polish & Deployment (COMPLETE) + Post-phase enhancements (multi-team, deposit calc, navigation)
- **Phase 1 completed**: Next.js 16 initialized, shadcn/ui, Drizzle ORM (10 tables + relations), NextAuth v5, Playwright, seed script, all 8 FRDs at v2.0, implementation plan, tech docs, renamed to UpForge
- **Phase 2 completed**: Theme toggle, middleware, sign-up, login, logout, dashboard layout, team creation, program creation (deposit auto-calc), program settings update, team member roster, program enrollment, unenroll, holiday management, team dashboard (programs grid), **48 E2E tests**
- **Phase 3 completed**: Attendance marking page (per program), individual toggle (Present/Absent), bulk mark all present/absent, cutoff enforcement, auto-absent at cutoff (lazy eval), holiday blocking, financial side-effects (auto-debit/credit conditional on deposit > 0), attendance history calendar (monthly grid with detail panel), Super Admin override in actions (UI deferred to Phase 8), schema migration (nullable markedBy, added updatedAt), **61 Playwright E2E tests (all passing)**
- **Phase 4 completed**: Deposits page (program-level financial overview with summary cards), Add Credit dialog (manual deposit recording), Transaction ledger (full history with member/type/date filters), Super Admin debit edit/delete with balance recalculation, Dashboard Deposits link (conditional on payment active), route guard for disabled payment programs, prefix-targeted test cleanup to prevent cross-spec interference, **70 Playwright E2E tests (all passing)**
- **Phase 5 completed**: Schedule CRUD (add/edit/delete entries with sub-items), month-based navigation, duplicate date prevention, timezone bug fix (local date formatting instead of UTC toISOString), dashboard Schedule link, **77 Playwright E2E tests (all passing)**
- **Phase 6 completed**: Member Dashboard — read-only per-program view with program info, today's status (present/absent/holiday/not marked), attendance stats + calendar (color-coded), financial summary (conditional on deposit > 0), transaction history, program selector (multi-program with team grouping), summary table (cross-program overview with tabs), empty state for unenrolled members, **85 Playwright E2E tests (all passing)**
- **Phase 7 completed**: Email notifications via Resend — fire-and-forget pattern (emails never block business operations), 4 notification types: absence debit (NTF-01), deposit exhausted (NTF-02), member invite (NTF-03), weekly admin summary cron (NTF-04), graceful degradation when RESEND_API_KEY not set, post-transaction email dispatch, **92 Playwright E2E tests (all passing)**
- **Phase 8 completed**: Super Admin Dashboard — platform overview (5 metric cards), all-teams table (sortable, with drill-down), recent activity tab (transactions + attendance), team drill-down page (programs grid with links to existing `/team/programs/*` routes), shared `getTeamForUser()` helper (refactored 8 program pages for Super Admin access), SUPER_ADMIN storageState in test setup, **101 Playwright E2E tests (100 passing, 1 pre-existing flaky)**
- **Phase 9 completed**: Polish & Deployment — role-based landing page redirect, alert→toast migration (5 calls), loading states (5 loading.tsx + spinner), error boundaries (3 error.tsx + global-error.tsx), SEO metadata (OpenGraph, robots.ts, sitemap.ts), security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, X-XSS-Protection, Permissions-Policy), accessibility audit (14 icon-only buttons fixed with aria-label), input validation & security audit (completed), **108 Playwright E2E tests (all passing)**
- **Post-phase: Multi-team support** — any user can create multiple teams, route restructuring (`/team` listing → `/team/[teamId]` detail), header nav (My Teams / My Programs), middleware opened `/team` + `/member` to all roles, shared `verifyProgramOwnership()` helper, updated all server actions and 9 test files, **106 Playwright E2E tests (106 passed, 2 pre-existing flaky)**
- **Post-phase: Deposit calculation** — cap at 31 days (one month), form field reorder (holidays before deposit)
- **Post-phase: UI Overhaul** — Slate+Teal color theme, ConfirmDialog (AlertDialog), PageHeader with breadcrumbs, program card dropdown menus, semantic color tokens, responsive tables, mobile nav (hamburger + Sheet), responsive calendars, form width fixes
- **Post-phase: Standalone Programs + Invite Links** — create programs without a team (auto-creates personal team), invite code per program (`invite_code` column), `/join/{code}` semi-public page, `/programs` admin page, signup with role param (MEMBER via invite), callbackUrl support in login/signup, **121 Playwright E2E tests**
- **Local Supabase**: Running on custom ports (API=54331, DB=54332, Studio=54333) to avoid conflicts with other projects
