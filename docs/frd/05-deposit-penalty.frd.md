# Deposit & Penalty FRD

**Module:** Deposit & Penalty
**Prefix:** `DEP-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Information Captured

### 1.1 Transaction (Ledger)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| programMemberId | UUID (FK → ProgramMember) | Yes | The program member this transaction belongs to |
| type | Enum | Yes | `DEBIT` or `CREDIT` |
| amount | Integer | Yes | Transaction amount in ₹ (always positive) |
| balanceAfter | Integer | Yes | Member's balance after this transaction |
| description | String | Yes | Human-readable reason (e.g., "Absence penalty — Mar 4, 2026") |
| date | Date | Yes | The date this transaction is associated with |
| createdAt | Timestamp | Auto | When the transaction was created |

### 1.2 Financial Fields on ProgramMember (updated on each transaction)

| Field | Type | Description |
|-------|------|-------------|
| currentBalance | Integer | Net balance = total credits - total debits. Can be negative. |
| totalReceived | Integer | Sum of all CREDIT transactions (deposits received). Only increases with manual credits, NOT with absence reversals. |

---

## 2. Payment System Activation

The entire deposit & penalty system is **conditional per program**:

- If program's `depositAmount > 0` → **Payment system is ACTIVE**
  - Debits on absence, credits for deposits, transaction ledger, deposit notifications — all enabled
- If program's `depositAmount = 0` → **Payment system is DISABLED**
  - No debits on absence
  - No credits page / deposits page
  - No deposit-related notifications
  - No transaction ledger
  - Attendance tracking still works normally — just no financial impact

All flows below assume the payment system is **active** (depositAmount > 0).

---

## 3. Business Flows

### DEP-01: View Deposits Page

**Actor:** Team Admin
**Trigger:** Team Admin navigates to the Deposits page for a program
**Pre-conditions:** Team Admin is logged in, has a program with enrolled members

**Steps:**
1. System fetches all active ProgramMembers for the program
2. System fetches the program's `depositAmount` (required per member)
3. For each member, display:
   - Member name
   - **Required:** ₹X (program's depositAmount)
   - **Received:** ₹Y (member's `totalReceived`)
   - **Pending:** ₹(X - Y) — if negative, show "Fully paid" or overpaid amount
   - **Current Balance:** ₹Z (member's `currentBalance` — can be negative if penalties exceed deposits)
   - "Add Credit" button
4. Show program-level summary at the top:
   - Total required (depositAmount × number of members)
   - Total received (sum of all members' totalReceived)
   - Total pending (total required - total received)

**Post-conditions:** Deposits page displayed with all member financial statuses

---

### DEP-02: Add Credit (Record Received Deposit)

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Add Credit" for a member
**Pre-conditions:** Team Admin is logged in, member is enrolled in their program

**Steps:**
1. Team Admin clicks "Add Credit" for a specific member
2. System shows a modal/form with:
   - Member name (read-only)
   - Amount (₹) — required input
   - Description (optional, e.g., "Cash payment", "UPI transfer")
3. Team Admin enters the amount and optional description
4. System validates: amount must be a positive integer (minimum ₹1)
5. System creates a Transaction record:
   - type = `CREDIT`
   - amount = entered amount
   - balanceAfter = member's currentBalance + amount
   - description = entered description OR "Deposit received — [date]"
   - date = today
6. System updates ProgramMember:
   - `currentBalance = currentBalance + amount`
   - `totalReceived = totalReceived + amount`
7. Deposits page refreshes to show updated balance

**Post-conditions:** Credit recorded, member's balance and totalReceived updated

---

### DEP-03: Auto-Debit on Absence (triggered by Attendance module)

**Actor:** System (triggered by ATT-02, ATT-04, or ATT-05)
**Trigger:** A member is marked absent in a program
**Pre-conditions:** Member has an attendance record with status = ABSENT

**Steps:**
1. System fetches the program's current `penaltyAmount`
2. System creates a Transaction record:
   - type = `DEBIT`
   - amount = penaltyAmount
   - balanceAfter = member's currentBalance - penaltyAmount
   - description = "Absence penalty — [date formatted as Mon DD, YYYY]"
   - date = today
3. System updates ProgramMember:
   - `currentBalance = currentBalance - penaltyAmount`
   - (do NOT change `totalReceived` — debits don't affect received deposits)
4. If member's new `currentBalance` <= 0 AND previous balance was > 0:
   - This means the balance just hit zero or went negative
   - Trigger "deposit exhausted" notification (see NTF-02)
5. Trigger standard debit notification email (see NTF-01)

**Post-conditions:** Debit recorded, balance decreased, notification sent

---

### DEP-04: Auto-Credit on Absence Reversal (triggered by Attendance module)

**Actor:** System (triggered by ATT-02 when changing ABSENT → PRESENT)
**Trigger:** A member's status is changed from Absent to Present (before cutoff)
**Pre-conditions:** Member was previously marked absent today with a debit transaction

**Steps:**
1. System fetches the program's current `penaltyAmount`
2. System creates a Transaction record:
   - type = `CREDIT`
   - amount = penaltyAmount
   - balanceAfter = member's currentBalance + penaltyAmount
   - description = "Absence reversal — [date formatted as Mon DD, YYYY]"
   - date = today
3. System updates ProgramMember:
   - `currentBalance = currentBalance + penaltyAmount`
   - (do NOT change `totalReceived` — reversals are not deposits)

**Post-conditions:** Debit reversed, balance restored. No notification sent for reversals.

**Important:** `totalReceived` is ONLY updated by manual credits (DEP-02), never by reversals (DEP-04). This keeps the "Received" amount accurate for tracking actual payments.

---

### DEP-05: View Transaction History

**Actor:** Team Admin or Member
**Trigger:** User navigates to transaction history (Team Admin sees all members in a program, Member sees own)
**Pre-conditions:** User is logged in

**Steps:**
1. System fetches transactions based on role:
   - **Team Admin:** All transactions for all members in a specific program
   - **Member:** Only their own transactions for a specific program
2. Display as a table sorted by date (newest first):
   - Date
   - Member name (for Team Admin view)
   - Type (DEBIT / CREDIT) — with color coding (red for debit, green for credit)
   - Amount (₹)
   - Balance after
   - Description
3. Optional filters: by member (Team Admin only), by type (DEBIT/CREDIT), by date range

**Post-conditions:** Transaction history displayed

---

### DEP-06: Super Admin Edit/Delete Debit

**Actor:** Super Admin
**Trigger:** Super Admin views a program's transaction history and edits/deletes a debit
**Pre-conditions:** Super Admin is logged in, transaction is of type DEBIT

**Steps:**

**To delete a debit:**
1. Super Admin clicks "Delete" on a DEBIT transaction
2. System shows confirmation: "This will delete this debit and restore ₹[amount] to [member name]'s balance. Continue?"
3. Super Admin confirms
4. System reverses the financial impact:
   - Update ProgramMember: `currentBalance = currentBalance + transaction.amount`
5. System deletes the Transaction record (hard delete)
6. System also updates the corresponding Attendance record if applicable (mark as PRESENT if the debit was for an absence)

**To edit a debit amount:**
1. Super Admin clicks "Edit" on a DEBIT transaction
2. System shows form with current amount pre-filled
3. Super Admin enters new amount
4. System calculates the difference: `diff = oldAmount - newAmount`
5. System updates ProgramMember: `currentBalance = currentBalance + diff`
6. System updates the Transaction record: amount = newAmount, balanceAfter recalculated
7. System recalculates balanceAfter for all subsequent transactions for this member in this program

**Post-conditions:** Debit modified/deleted, member's balance corrected

**Note:** Only Super Admin can perform these actions. Team Admin sees debits as read-only.

---

## 4. Business Rules

| ID | Rule |
|----|------|
| DEP-R01 | Debits are **automatic only** — triggered by attendance marking. No manual debits. |
| DEP-R02 | Credits are **manual only** — recorded by Team Admin when payment is received offline |
| DEP-R03 | **Team Admin CANNOT edit or delete DEBIT transactions** — only Super Admin can |
| DEP-R04 | Team Admin CAN add CREDIT transactions (record received deposits) |
| DEP-R05 | `currentBalance` can go **negative** — system continues tracking even below ₹0 |
| DEP-R06 | `totalReceived` is updated ONLY by manual credits (DEP-02), never by absence reversals (DEP-04) |
| DEP-R07 | All monetary values are stored as **integers** (whole ₹, no paise) |
| DEP-R08 | The debit amount is the program's **current penaltyAmount** at the time of marking, not a historical value |
| DEP-R09 | When balance crosses zero (positive → zero/negative), a "deposit exhausted" notification is sent |
| DEP-R10 | Transaction records are **immutable** (except DEBIT edits/deletes by Super Admin) |
| DEP-R11 | Every transaction stores the `balanceAfter` at that point in time for audit purposes |
| DEP-R12 | Pending amount = `depositAmount - totalReceived`. If negative, member has overpaid. |
| DEP-R13 | If program's `depositAmount = 0` → entire payment system is **disabled** for that program |
| DEP-R14 | Deposit auto-calculated from penalty × course duration. Admin can increase but not decrease below minimum. |
| DEP-R15 | Financial tracking is **per program** — a member enrolled in two programs has independent balances |

---

## 5. Validation Rules

### Add Credit Form

| Field | Rule | Error Message |
|-------|------|---------------|
| amount | Required, positive integer, minimum ₹1 | "Amount must be at least ₹1" |
| amount | Maximum ₹1,000,000 (sanity check) | "Amount cannot exceed ₹10,00,000" |
| description | Optional, max 200 characters | "Description must be under 200 characters" |

### Super Admin Edit Debit Form

| Field | Rule | Error Message |
|-------|------|---------------|
| amount | Required, positive integer, minimum ₹1 | "Amount must be at least ₹1" |
| amount | Maximum ₹1,000,000 (sanity check) | "Amount cannot exceed ₹10,00,000" |

---

## 6. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| DEP-E01 | Credit amount invalid | "Amount must be at least ₹1" | Stay on form |
| DEP-E02 | Team Admin tries to edit debit | "Only Super Admin can modify debit transactions" | Show read-only |
| DEP-E03 | Team Admin tries to delete debit | "Only Super Admin can delete debit transactions" | Show read-only |
| DEP-E04 | Transaction not found | "Transaction not found" | Redirect to deposits page |
| DEP-E05 | Edit non-debit transaction (Super Admin) | "Only debit transactions can be edited from here" | Stay on page |
