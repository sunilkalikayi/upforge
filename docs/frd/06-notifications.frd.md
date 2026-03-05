# Notifications FRD

**Module:** Notifications
**Prefix:** `NTF-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Overview

All notifications are sent via **email only** (using Resend). WhatsApp is future scope.

Notifications are **only sent when the payment system is active** (program's depositAmount > 0), except for the invite email which is always sent.

---

## 2. Notification Events

| ID | Event | Recipient | Trigger | Condition |
|----|-------|-----------|---------|-----------|
| NTF-01 | Absence Debit | Member | Member marked absent in a program (debit applied) | Payment system active for that program |
| NTF-02 | Deposit Exhausted | Member | Balance crosses zero in a program (positive → zero/negative) | Payment system active for that program |
| NTF-03 | Member Invite | Member | Team Admin adds member to team | Always |
| NTF-04 | Weekly Summary | Team Admin | Every Monday at 9:00 AM | Always |

---

## 3. Business Flows

### NTF-01: Absence Debit Notification

**Actor:** System
**Trigger:** DEP-03 (auto-debit on absence) completes
**Recipient:** The member who was marked absent

**Email Content:**
- **Subject:** "Attendance Penalty — ₹[amount] debited from your deposit"
- **Body:**
  - Team name
  - Program name
  - Member name
  - Date of absence
  - Penalty amount debited
  - Remaining balance (in this program)
  - If balance is negative: "Your balance is now negative. Please contact your team admin."

**Steps:**
1. After debit transaction is created, system queues an email
2. System sends email via Resend API to the member's email address
3. If email fails → log the error, do NOT block the debit (fire-and-forget)

---

### NTF-02: Deposit Exhausted Notification

**Actor:** System
**Trigger:** DEP-03 completes AND member's balance transitions from positive to zero/negative in a program
**Recipient:** The member whose deposit is exhausted

**Email Content:**
- **Subject:** "Deposit Exhausted — Your balance has reached ₹0"
- **Body:**
  - Team name
  - Program name
  - Member name
  - Current balance (₹0 or negative amount)
  - "Your deposit for [Program Name] has been fully used. Future absences will result in a negative balance. Please contact your team admin to add funds."

**Steps:**
1. DEP-03 checks: was previousBalance > 0 AND newBalance <= 0?
2. If yes → send deposit exhausted email in addition to the standard debit email (NTF-01)
3. Fire-and-forget — email failure does not block the transaction

---

### NTF-03: Member Invite Notification

**Actor:** System
**Trigger:** AUTH-02 (member account creation) completes
**Recipient:** The newly added member

**Email Content (new account):**
- **Subject:** "You've been added to [Team Name] on UpForge"
- **Body:**
  - Team name
  - Member name
  - Login email
  - Temporary password
  - Login URL
  - "Please log in and change your password."

**Email Content (existing account, added to new team):**
- **Subject:** "You've been added to [Team Name] on UpForge"
- **Body:**
  - Team name
  - Member name
  - "You can now view this team's attendance and deposit information from your dashboard."
  - Login URL

---

### NTF-04: Weekly Summary to Team Admin

**Actor:** System (cron job)
**Trigger:** Every Monday at 9:00 AM
**Recipient:** Team Admin

**Email Content:**
- **Subject:** "Weekly Summary — [Team Name] — [Week Date Range]"
- **Body:**
  - Week date range (Monday to Sunday)
  - **Per program** in the team:
    - Program name
    - Total working days in the week
    - For each member:
      - Days present / Days absent
      - Total penalties for the week (if payment active)
      - Current balance (if payment active)
    - Program totals:
      - Overall attendance percentage
      - Total penalties deducted this week (if payment active)
      - Total deposits received this week (if payment active)

**Steps:**
1. Cron job runs every Monday at 9:00 AM
2. For each team with active programs and members:
   - Calculate attendance stats per program for the previous week (Mon–Sun)
   - Compile member-by-member breakdown per program
3. Send summary email to Team Admin
4. Fire-and-forget — failures are logged

---

## 4. Business Rules

| ID | Rule |
|----|------|
| NTF-R01 | All notifications are **email only** (Resend) — WhatsApp is future scope |
| NTF-R02 | Debit notifications (NTF-01, NTF-02) are only sent when payment system is active for that **specific program** (depositAmount > 0) |
| NTF-R03 | Invite notifications (NTF-03) are always sent regardless of payment system status |
| NTF-R04 | Weekly summary (NTF-04) is always sent regardless of payment system status |
| NTF-R05 | All email sending is **fire-and-forget** — failures are logged but do not block business operations |
| NTF-R06 | Absence reversals (ABSENT → PRESENT) do **not** trigger any notification |
| NTF-R07 | Emails are sent to the member's registered email address (from User table) |
| NTF-R08 | Resend free tier: 100 emails/day — sufficient for small-to-medium teams |
| NTF-R09 | Debit/exhausted emails include **program name** to distinguish between programs |

---

## 5. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| NTF-E01 | Resend API failure | (internal log only) | Log error, continue — do not retry |
| NTF-E02 | Invalid email address | (internal log only) | Log error, continue |
| NTF-E03 | Rate limit exceeded (100/day) | (internal log only) | Log error, queue for next day (future enhancement) |
