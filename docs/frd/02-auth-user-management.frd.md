# Auth & User Management FRD

**Module:** Auth & User Management
**Prefix:** `AUTH-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Information Captured

### 1.1 User

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| email | String | Yes | Unique across platform, used for login |
| password | String | Yes | Hashed with bcrypt (never stored in plain text) |
| name | String | Yes | Display name |
| phone | String | No | Optional contact number |
| role | Enum | Yes | `SUPER_ADMIN`, `TEAM_ADMIN`, or `MEMBER` |
| createdAt | Timestamp | Auto | Account creation time |

---

## 2. Business Flows

### AUTH-01: Team Admin Sign-Up

**Actor:** Anonymous user
**Trigger:** User visits sign-up page and submits the form
**Pre-conditions:** User does not already have an account

**Steps:**
1. User enters name, email, and password
2. System validates all fields (see Validation Rules)
3. System checks if email already exists in the database
4. If email exists → return error "An account with this email already exists"
5. System hashes the password using bcrypt (salt rounds: 10)
6. System creates a new User record with role = `TEAM_ADMIN`
7. System logs the user in and redirects to the Team Admin dashboard
8. If no team exists yet → redirect to team creation page

**Post-conditions:** User account created with `TEAM_ADMIN` role, user is logged in

---

### AUTH-02: Member Account Creation (by Team Admin)

**Actor:** Team Admin
**Trigger:** Team Admin adds a new member to their team
**Pre-conditions:** Team Admin is logged in and has a team

**Steps:**
1. Team Admin enters member's name, email, and optionally phone
2. System validates all fields
3. System checks if email already exists
4. If email exists AND user is already a member of **this** team → return error "This member is already in your team"
5. If email exists AND user is a Team Admin → return error "This email belongs to a Team Admin account"
6. If email exists AND user is a MEMBER (in another team) → **reuse** the existing User account, just create a new TeamMember record linking them to this team
7. If email does NOT exist:
   - System generates a random temporary password (12 characters, alphanumeric)
   - System hashes the password and creates a new User record with role = `MEMBER`
8. System creates a TeamMember record linking the user to the team (balance = 0, totalReceived = 0)
9. System sends an invite email to the member:
   - If new account → email with login credentials (email + temporary password)
   - If existing account → email notifying them they've been added to a new team
10. Member record appears in the team's member list

**Post-conditions:** Member linked to team. If new user, account created and invite email sent. A member can belong to multiple teams simultaneously.

---

### AUTH-03: Login

**Actor:** Any user (Super Admin, Team Admin, or Member)
**Trigger:** User visits login page and submits credentials
**Pre-conditions:** User has an existing account

**Steps:**
1. User enters email and password
2. System validates fields are not empty
3. System looks up user by email
4. If user not found → return error "Invalid email or password" (do not reveal which is wrong)
5. System compares provided password with stored hash using bcrypt
6. If password does not match → return error "Invalid email or password"
7. System creates a session via NextAuth
8. System redirects based on role:
   - `SUPER_ADMIN` → `/admin` (Super Admin dashboard)
   - `TEAM_ADMIN` → `/team` (Team Admin dashboard) — if no team exists, redirect to `/team/create`
   - `MEMBER` → `/member` (Member dashboard) — if member belongs to multiple teams/programs, show team/program selector first

**Post-conditions:** User is logged in with a valid session, redirected to role-appropriate dashboard

---

### AUTH-04: Logout

**Actor:** Any logged-in user
**Trigger:** User clicks logout button
**Pre-conditions:** User has an active session

**Steps:**
1. User clicks "Logout"
2. System destroys the NextAuth session
3. System redirects to the login page

**Post-conditions:** Session destroyed, user is on the login page

---

### AUTH-05: Session Validation (on every request)

**Actor:** System
**Trigger:** Any request to a protected route
**Pre-conditions:** None

**Steps:**
1. System checks for a valid NextAuth session
2. If no session → redirect to login page
3. If session exists → extract user role from session
4. System checks if the user's role has access to the requested route:
   - `/admin/*` → requires `SUPER_ADMIN`
   - `/team/*` → requires `TEAM_ADMIN` or `SUPER_ADMIN`
   - `/member/*` → requires `MEMBER` (or `SUPER_ADMIN` for override)
5. If role does not match → redirect to user's appropriate dashboard with "Access denied" message

**Post-conditions:** Request is either allowed or user is redirected

---

### AUTH-06: Super Admin Identification

**Actor:** System
**Trigger:** During login or seed process
**Pre-conditions:** `SUPER_ADMIN_EMAIL` env variable is set

**Steps:**
1. During initial seed (first app startup): System checks if a user with `SUPER_ADMIN_EMAIL` exists
2. If not → create a Super Admin user with a default password from env var `SUPER_ADMIN_PASSWORD`
3. During login: if the logged-in user's email matches `SUPER_ADMIN_EMAIL`, their role is `SUPER_ADMIN`
4. Super Admin uses the same login page as everyone else — no separate login flow

**Post-conditions:** Super Admin account exists and is recognized by the system

---

## 3. Business Rules

| ID | Rule |
|----|------|
| AUTH-R01 | Email must be unique across the entire platform |
| AUTH-R02 | Password must be at least 8 characters |
| AUTH-R03 | Passwords are hashed with bcrypt (salt rounds: 10) before storage |
| AUTH-R04 | Login error messages must not reveal whether the email or password is incorrect |
| AUTH-R05 | A user can have exactly one role: `SUPER_ADMIN`, `TEAM_ADMIN`, or `MEMBER` |
| AUTH-R06 | A `MEMBER` can belong to **multiple teams** and be enrolled in **multiple programs** — each program has independent attendance, balance, and transactions |
| AUTH-R07 | Only `TEAM_ADMIN` or `SUPER_ADMIN` can create member accounts |
| AUTH-R08 | Super Admin email is hardcoded via environment variable — cannot be changed from UI |
| AUTH-R09 | Role-based routing is enforced server-side (middleware), not just client-side |
| AUTH-R10 | Temporary passwords for new members should be at least 12 characters, alphanumeric |

---

## 4. Validation Rules

### Sign-Up Form

| Field | Rule | Error Message |
|-------|------|---------------|
| name | Required, 2–100 characters | "Name must be between 2 and 100 characters" |
| email | Required, valid email format | "Please enter a valid email address" |
| email | Must not already exist in database | "An account with this email already exists" |
| password | Required, minimum 8 characters | "Password must be at least 8 characters" |

### Login Form

| Field | Rule | Error Message |
|-------|------|---------------|
| email | Required, valid email format | "Please enter a valid email address" |
| password | Required, not empty | "Please enter your password" |

### Add Member Form

| Field | Rule | Error Message |
|-------|------|---------------|
| name | Required, 2–100 characters | "Name must be between 2 and 100 characters" |
| email | Required, valid email format | "Please enter a valid email address" |
| email | Must not be a Team Admin's email | "This email belongs to a Team Admin account" |
| email | Must not already be in this team | "This member is already in your team" |
| phone | Optional, 10–15 digits if provided | "Please enter a valid phone number" |

---

## 5. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| AUTH-E01 | Email already exists (sign-up) | "An account with this email already exists" | Stay on sign-up page |
| AUTH-E02 | Invalid credentials (login) | "Invalid email or password" | Stay on login page |
| AUTH-E03 | Access denied (wrong role for route) | "You don't have access to this page" | Redirect to user's dashboard |
| AUTH-E04 | Session expired | "Your session has expired. Please log in again" | Redirect to login page |
| AUTH-E05 | Member is a Team Admin | "This email belongs to a Team Admin account" | Stay on add member form |
| AUTH-E06 | Duplicate member in team | "This member is already in your team" | Stay on add member form |
