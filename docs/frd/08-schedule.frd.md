# Schedule FRD

**Module:** Schedule (Daily Syllabus/Topic Tracker)
**Prefix:** `SCH-`
**Version:** 2.0
**Date:** March 4, 2026
**Status:** Revised — Multi-Program Architecture

---

## 1. Information Captured

### 1.1 Schedule (one entry per day per program)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| programId | UUID (FK → Program) | Yes | The program this schedule belongs to |
| date | Date | Yes | The date for this schedule entry |
| title | String | Yes | Session title (e.g., "Introduction to React Hooks") |
| description | String | No | Optional detailed description |
| createdAt | Timestamp | Auto | When the entry was created |
| updatedAt | Timestamp | Auto | When the entry was last modified |

### 1.2 ScheduleItem (sub-items within a day)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| scheduleId | UUID (FK → Schedule) | Yes | The parent schedule entry |
| title | String | Yes | Item title (e.g., "useState basics", "Practice exercises") |
| sortOrder | Integer | Yes | Display order within the day (1, 2, 3...) |
| createdAt | Timestamp | Auto | When the item was created |

---

## 2. Business Flows

### SCH-01: View Schedule Page

**Actor:** Team Admin or Member
**Trigger:** User navigates to the schedule page for a program
**Pre-conditions:** User is logged in, belongs to a program

**Steps:**
1. System displays a calendar/list view showing schedule entries for the selected program
2. For each day with a schedule:
   - Show the session title
   - Show the sub-items (if any) as a bullet list
3. **Today** is highlighted with "Today's Session" label
4. Past days show as read-only history
5. Future days show planned sessions
6. Days without a schedule show as empty

**Display for Members:** Read-only — they can see the schedule but cannot edit it.
**Display for Team Admin:** Editable — they can add/edit/delete entries.

---

### SCH-02: Add Schedule Entry

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Add" on a date in the schedule page
**Pre-conditions:** Team Admin is logged in, has a program

**Steps:**
1. Team Admin selects a date (or clicks on a date in the calendar)
2. System checks if a schedule entry already exists for this date in this program
3. If entry exists → open edit mode (SCH-03)
4. If no entry → show the add form:
   - Title (required)
   - Description (optional)
   - Items — dynamic list where admin can add sub-items:
     - "Add Item" button to append a new item
     - Each item has a title field and a drag handle for reordering
     - "Remove" button to delete an item
5. Team Admin fills in the details and clicks "Save"
6. System validates all fields
7. System creates the Schedule record and any ScheduleItem records
8. Entry appears on the schedule calendar

**Post-conditions:** Schedule entry created for the selected date in this program

---

### SCH-03: Edit Schedule Entry

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Edit" on an existing schedule entry
**Pre-conditions:** Team Admin is logged in, schedule entry exists

**Steps:**
1. System shows the edit form pre-filled with existing data
2. Team Admin can:
   - Edit the title
   - Edit the description
   - Add new sub-items
   - Edit existing sub-items
   - Remove sub-items
   - Reorder sub-items
3. Team Admin clicks "Save"
4. System validates and updates the records

**Post-conditions:** Schedule entry updated

**Note:** Both past and future entries can be edited (Team Admin may want to update notes about what was actually covered vs. what was planned).

---

### SCH-04: Delete Schedule Entry

**Actor:** Team Admin
**Trigger:** Team Admin clicks "Delete" on a schedule entry
**Pre-conditions:** Team Admin is logged in, schedule entry exists

**Steps:**
1. System shows confirmation: "Delete schedule for [date]? This cannot be undone."
2. Team Admin confirms
3. System deletes the Schedule record and all associated ScheduleItem records
4. Date appears empty on the schedule calendar

**Post-conditions:** Schedule entry and all sub-items deleted

---

### SCH-05: Bulk Add Schedule (Plan Ahead)

**Actor:** Team Admin
**Trigger:** Team Admin uses the "Plan Schedule" feature for a program
**Pre-conditions:** Team Admin is logged in, has a program

**Steps:**
1. Team Admin clicks "Plan Schedule" or navigates to a week/month view
2. System shows a list view of upcoming dates (next 7 or 30 days) for this program
3. Each date row has:
   - Date
   - Title input field
   - "Add Items" expandable section
   - Indicator if already has a schedule entry
4. Team Admin can fill in multiple dates at once
5. Team Admin clicks "Save All"
6. System creates/updates Schedule records for all filled dates
7. Empty dates are skipped (not created)

**Post-conditions:** Multiple schedule entries created in one go for this program

---

### SCH-06: Today's Schedule on Member Dashboard

**Actor:** Member (read-only)
**Trigger:** Member opens their dashboard for a program
**Pre-conditions:** Member is logged in, schedule exists for today in this program

**Steps:**
1. Member dashboard checks if a schedule entry exists for today in the selected program
2. If exists → display in the "Today's Session" section:
   - Session title
   - Description (if any)
   - Sub-items as a checklist (read-only, no checking off)
3. If no schedule for today → show "No session scheduled for today"

**Post-conditions:** Member sees what's being covered today in this program

---

## 3. Business Rules

| ID | Rule |
|----|------|
| SCH-R01 | Only **Team Admin** (and Super Admin) can create, edit, or delete schedule entries |
| SCH-R02 | Members can **view** schedule entries (read-only) |
| SCH-R03 | One schedule entry per date per program (unique constraint: programId + date) |
| SCH-R04 | Schedule entries can be created for **any date** — past, present, or future |
| SCH-R05 | Sub-items are ordered by `sortOrder` — can be reordered by Team Admin |
| SCH-R06 | Schedule is **informational only** — does not affect attendance or penalties |
| SCH-R07 | Deleting a schedule entry also deletes all its sub-items |
| SCH-R08 | Schedule is independent of holidays — Team Admin can add a schedule entry on a holiday (e.g., "Self-study day") |
| SCH-R09 | Each program has its own **independent schedule** — schedules in Program A do not affect Program B |

---

## 4. Validation Rules

### Schedule Entry Form

| Field | Rule | Error Message |
|-------|------|---------------|
| date | Required | "Please select a date" |
| date | Must not already have a schedule entry for this program (on add) | "A schedule entry already exists for this date" |
| title | Required, 2–200 characters | "Title must be between 2 and 200 characters" |
| description | Optional, max 1000 characters | "Description must be under 1000 characters" |

### Schedule Item

| Field | Rule | Error Message |
|-------|------|---------------|
| title | Required, 2–200 characters | "Item title must be between 2 and 200 characters" |

---

## 5. Error Scenarios

| Code | Scenario | Message | Action |
|------|----------|---------|--------|
| SCH-E01 | Duplicate date | "A schedule entry already exists for this date. Would you like to edit it?" | Redirect to edit |
| SCH-E02 | Empty title | "Title is required" | Stay on form |
| SCH-E03 | Schedule not found | "Schedule entry not found" | Redirect to schedule page |
