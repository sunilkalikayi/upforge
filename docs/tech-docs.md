# UpForge — Technical Documentation

**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                    Client (Browser)                   │
│  Next.js App Router — React Server Components + CSR  │
│  Tailwind v4 + shadcn/ui                             │
└──────────────────────┬──────────────────────────────┘
                       │
          ┌────────────┴────────────┐
          │                         │
   Server Actions              API Routes
   (form mutations)          (cron, webhooks)
          │                         │
          └────────────┬────────────┘
                       │
              ┌────────┴────────┐
              │   Drizzle ORM   │
              │  (server-side)  │
              └────────┬────────┘
                       │
              ┌────────┴────────┐
              │    Supabase     │
              │  (PostgreSQL)   │
              └─────────────────┘

External Services:
  - NextAuth v5 → session management (JWT strategy)
  - Resend → email notifications (fire-and-forget)
  - Vercel Cron → scheduled jobs (auto-absent, weekly summary)
```

### Key Architecture Decisions

1. **Server Actions for mutations** — all form submissions (mark attendance, add member, add credit) go through Server Actions, not API routes
2. **API routes for integrations only** — cron jobs (auto-absent at cutoff, weekly summary email) and any future webhooks
3. **Drizzle ORM is server-side only** — never imported in client components. All DB access happens in Server Actions or API routes
4. **JWT session strategy** — NextAuth stores role in JWT token, available on every request without DB lookup
5. **Lazy evaluation for auto-absent** — instead of running a cron per program at cutoff time, check and apply auto-absent when the attendance page is loaded after cutoff
6. **Fire-and-forget emails** — email failures are logged but never block business operations

---

## 2. Database Schema

### Entity Hierarchy

```
Team (container — name, admin)
  ├── TeamMember (team-level roster — links user to team)
  └── Program (settings: penalty, deposit, cutoff, weekends)
        ├── ProgramMember (links team member to program with financials)
        │     ├── Attendance (daily records)
        │     └── Transaction (financial ledger)
        ├── Holiday (per-program non-working days)
        └── Schedule (per-program daily syllabus)
              └── ScheduleItem (sub-items)
```

### 2.1 Users

```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  password      VARCHAR(255) NOT NULL,          -- bcrypt hashed
  name          VARCHAR(100) NOT NULL,
  phone         VARCHAR(20),                     -- optional
  role          VARCHAR(20) NOT NULL DEFAULT 'TEAM_ADMIN',  -- SUPER_ADMIN | TEAM_ADMIN | MEMBER
  created_at    TIMESTAMP DEFAULT NOW()
);
```

### 2.2 Teams (simplified — settings moved to programs)

```sql
CREATE TABLE teams (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) UNIQUE NOT NULL,   -- globally unique
  admin_id      UUID NOT NULL REFERENCES users(id),
  created_at    TIMESTAMP DEFAULT NOW()
);
```

### 2.3 Programs

```sql
CREATE TABLE programs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id               UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name                  VARCHAR(100) NOT NULL,
  penalty_amount        INTEGER NOT NULL DEFAULT 10000, -- in paise (₹100.00)
  course_duration       INTEGER NOT NULL DEFAULT 1,
  course_duration_unit  VARCHAR(10) NOT NULL DEFAULT 'MONTHS',
  deposit_amount        INTEGER NOT NULL DEFAULT 0,     -- paise. 0 = payment disabled
  cutoff_time           TIME NOT NULL DEFAULT '21:00',
  saturday_holiday      BOOLEAN NOT NULL DEFAULT FALSE,
  sunday_holiday        BOOLEAN NOT NULL DEFAULT FALSE,
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMP DEFAULT NOW(),
  UNIQUE(team_id, name)
);
```

**Deposit auto-calculation:**
- DAYS: `penalty_amount × course_duration`
- WEEKS: `penalty_amount × (course_duration × 7)`
- MONTHS: `penalty_amount × (course_duration × 31)`
- Admin can increase deposit above calculated minimum, but cannot decrease below it
- Setting deposit_amount = 0 disables the payment system entirely for that program

### 2.4 Team Members (roster only — no financials)

```sql
CREATE TABLE team_members (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id       UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at     TIMESTAMP DEFAULT NOW(),
  UNIQUE(team_id, user_id)
);
```

### 2.5 Program Members (enrollment with financials)

```sql
CREATE TABLE program_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id      UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  team_member_id  UUID NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
  current_balance INTEGER NOT NULL DEFAULT 0,
  total_received  INTEGER NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at       TIMESTAMP DEFAULT NOW(),
  UNIQUE(program_id, team_member_id)
);
```

### 2.6 Holidays (per program)

```sql
CREATE TABLE holidays (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  description VARCHAR(200),
  UNIQUE(program_id, date)
);
```

### 2.7 Attendance (per program member)

```sql
CREATE TABLE attendance (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_member_id UUID NOT NULL REFERENCES program_members(id) ON DELETE CASCADE,
  date              DATE NOT NULL,
  status            VARCHAR(10) NOT NULL,
  marked_by         UUID NOT NULL REFERENCES users(id),
  created_at        TIMESTAMP DEFAULT NOW(),
  UNIQUE(program_member_id, date)
);
```

### 2.8 Transactions (per program member)

```sql
CREATE TABLE transactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_member_id UUID NOT NULL REFERENCES program_members(id) ON DELETE CASCADE,
  type              VARCHAR(10) NOT NULL,
  amount            INTEGER NOT NULL,
  balance_after     INTEGER NOT NULL,
  description       VARCHAR(500),
  date              DATE NOT NULL,
  created_at        TIMESTAMP DEFAULT NOW()
);
```

### 2.9 Schedules (per program)

```sql
CREATE TABLE schedules (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  title       VARCHAR(200) NOT NULL,
  description TEXT,
  created_at  TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW(),
  UNIQUE(program_id, date)
);
```

### 2.10 Schedule Items

```sql
CREATE TABLE schedule_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  sort_order  INTEGER NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);
```

---

## 3. Authentication Flow

```
Sign Up (Team Admin)
  → POST /api/auth/signup (Server Action)
  → Hash password (bcrypt)
  → Create User with role = TEAM_ADMIN
  → Auto-login via NextAuth signIn()
  → Redirect to /team (Team Admin dashboard)

Login (All roles)
  → NextAuth credentials provider
  → Verify email + password
  → Set JWT with { id, email, name, role }
  → Redirect based on role:
      SUPER_ADMIN → /admin
      TEAM_ADMIN  → /team
      MEMBER      → /member (program selector if multiple)

Member Account Creation (by Team Admin)
  → Server Action: addTeamMember(teamId, name, email, phone)
  → Check if User exists with this email
  → If new: Create User (role = MEMBER, generated password) + TeamMember
  → If existing: Create TeamMember only (link to existing user)
  → Send invite email via Resend
```

### Session Structure (JWT)

```typescript
interface Session {
  user: {
    id: string;
    email: string;
    name: string;
    role: 'SUPER_ADMIN' | 'TEAM_ADMIN' | 'MEMBER';
  }
}
```

### Middleware Protection

```
/admin/*   → SUPER_ADMIN only
/team/*    → TEAM_ADMIN + SUPER_ADMIN
/member/*  → MEMBER + SUPER_ADMIN
/api/cron/* → Vercel Cron secret header
```

---

## 4. Key Server Actions

| Action | Module | Description |
|--------|--------|-------------|
| `signUp` | Auth | Create Team Admin account |
| `createTeam` | Team | Create team with unique name |
| `createProgram` | Program | Create program with settings (penalty, duration, deposit, cutoff, weekends) |
| `updateProgramSettings` | Program | Update program settings (non-retroactive) |
| `addTeamMember` | Team | Add member to team roster (create or link user), send invite |
| `removeTeamMember` | Team | Soft-remove member from team roster |
| `enrollInProgram` | Program | Enroll team member in a program |
| `unenrollFromProgram` | Program | Soft-remove member from a program |
| `addHoliday` | Program | Set a holiday date for a program |
| `removeHoliday` | Program | Remove a holiday from a program |
| `markAttendance` | Attendance | Toggle Present/Absent for one member in a program |
| `bulkMarkAttendance` | Attendance | Mark all Present or all Absent in a program |
| `processAutoAbsent` | Attendance | Check and apply auto-absent after cutoff for a program |
| `addCredit` | Deposit | Record received payment for a program member |
| `editDebit` | Deposit | Edit debit transaction (Super Admin only) |
| `deleteDebit` | Deposit | Delete debit transaction (Super Admin only) |
| `createSchedule` | Schedule | Add schedule entry with sub-items for a program |
| `updateSchedule` | Schedule | Edit schedule entry and sub-items |
| `deleteSchedule` | Schedule | Delete schedule entry (cascades to items) |
| `bulkCreateSchedule` | Schedule | Create multiple schedule entries for a program |

---

## 5. API Routes

| Route | Method | Purpose | Auth |
|-------|--------|---------|------|
| `/api/cron/auto-absent` | GET | Process auto-absent for all programs past cutoff | Vercel Cron secret |
| `/api/cron/weekly-summary` | GET | Send weekly summary emails to all Team Admins | Vercel Cron secret |

**Note:** Auto-absent also uses lazy evaluation — when a Team Admin opens the attendance page after cutoff, the system checks and applies auto-absent before displaying. The cron is a safety net.

---

## 6. Monetary Values

All monetary values are stored as **integers in paise** (1/100 of a rupee) to avoid floating-point issues.

| Display | Stored Value | Conversion |
|---------|-------------|------------|
| ₹100.00 | 10000 | value / 100 |
| ₹5,000.00 | 500000 | value / 100 |
| ₹0.50 | 50 | value / 100 |

**Utility functions:**
- `toPaise(rupees: number): number` — multiply by 100
- `toRupees(paise: number): string` — divide by 100, format with ₹ symbol

---

## 7. Email Templates

| Template | Trigger | Key Data |
|----------|---------|----------|
| Absence Debit | Member marked absent in a program (payment active) | Team name, program name, date, amount, remaining balance |
| Deposit Exhausted | Balance crosses zero in a program | Team name, program name, current balance, contact admin message |
| Member Invite (new) | New member added to team | Team name, email, temp password, login URL |
| Member Invite (existing) | Existing user added to team | Team name, login URL |
| Weekly Summary | Monday 9 AM cron | Per-program week stats, per-member breakdown, totals |

---

## 8. Folder Structure (Detailed)

```
upforge/
├── src/
│   ├── app/
│   │   ├── layout.tsx                    # Root layout (providers, fonts)
│   │   ├── page.tsx                      # Landing / redirect
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── signup/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx                # Auth-protected layout
│   │   │   ├── admin/
│   │   │   │   ├── page.tsx              # Super Admin dashboard
│   │   │   │   └── teams/[teamId]/       # Drill into any team → programs
│   │   │   ├── team/
│   │   │   │   ├── page.tsx              # Team Admin dashboard (programs list)
│   │   │   │   ├── members/page.tsx      # Team roster
│   │   │   │   ├── settings/page.tsx     # Team settings
│   │   │   │   └── programs/
│   │   │   │       └── [programId]/
│   │   │   │           ├── page.tsx              # Program overview
│   │   │   │           ├── attendance/page.tsx   # Mark attendance
│   │   │   │           ├── members/page.tsx      # Program members
│   │   │   │           ├── deposits/page.tsx     # Deposit management
│   │   │   │           ├── holidays/page.tsx     # Holiday management
│   │   │   │           ├── schedule/page.tsx     # Schedule management
│   │   │   │           ├── history/page.tsx      # Attendance history
│   │   │   │           └── settings/page.tsx     # Program settings
│   │   │   └── member/
│   │   │       ├── page.tsx              # Member dashboard (team/program selector)
│   │   │       └── [programId]/page.tsx  # Per-program member view
│   │   └── api/
│   │       ├── auth/[...nextauth]/       # NextAuth route handler
│   │       └── cron/
│   │           ├── auto-absent/route.ts
│   │           └── weekly-summary/route.ts
│   ├── components/
│   │   ├── ui/                           # shadcn/ui components
│   │   ├── auth/                         # Login/signup forms
│   │   ├── attendance/                   # Attendance table, calendar
│   │   ├── team/                         # Team creation, program management
│   │   ├── deposits/                     # Deposit table, add credit form
│   │   ├── schedule/                     # Schedule forms, calendar
│   │   └── dashboard/                    # Dashboard cards, stats
│   ├── lib/
│   │   ├── db/
│   │   │   ├── index.ts                  # Drizzle client instance
│   │   │   ├── schema.ts                 # All table definitions (10 tables)
│   │   │   └── migrations/               # Generated migrations
│   │   ├── auth/
│   │   │   └── config.ts                 # NextAuth configuration
│   │   ├── email/
│   │   │   ├── client.ts                 # Resend client
│   │   │   └── templates/                # Email template functions
│   │   └── utils.ts                      # Shared utilities (toPaise, toRupees, etc.)
│   ├── actions/
│   │   ├── auth.ts                       # signUp, createMember
│   │   ├── team.ts                       # createTeam, addTeamMember, removeTeamMember
│   │   ├── program.ts                    # createProgram, updateSettings, enrollMember
│   │   ├── attendance.ts                 # markAttendance, bulkMark, processAutoAbsent
│   │   ├── deposits.ts                   # addCredit, editDebit, deleteDebit
│   │   └── schedule.ts                   # createSchedule, updateSchedule, deleteSchedule
│   └── types/
│       └── index.ts                      # Shared TypeScript types & enums
├── tests/
│   ├── auth.spec.ts
│   ├── team.spec.ts
│   ├── program.spec.ts
│   ├── attendance.spec.ts
│   ├── deposits.spec.ts
│   ├── schedule.spec.ts
│   └── dashboards.spec.ts
├── docs/
│   ├── frd/                              # Functional Requirements Documents
│   ├── implementation-plan.md
│   └── tech-docs.md                      # This file
├── drizzle.config.ts                     # Drizzle Kit config
├── CLAUDE.md
└── .env.local.example
```

---

## 9. Environment Variables

```env
# Supabase PostgreSQL
DATABASE_URL=postgresql://postgres:[password]@[host]:5432/postgres
DIRECT_URL=postgresql://postgres:[password]@[host]:5432/postgres

# NextAuth
NEXTAUTH_SECRET=random-secret-string
NEXTAUTH_URL=http://localhost:3000

# Resend
RESEND_API_KEY=re_xxxxxxxxxxxx

# Super Admin
SUPER_ADMIN_EMAIL=sunil@example.com

# Vercel Cron (production)
CRON_SECRET=random-cron-secret
```
