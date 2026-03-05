// ========================
// Role
// ========================
export const Role = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  TEAM_ADMIN: 'TEAM_ADMIN',
  MEMBER: 'MEMBER',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

// ========================
// Attendance Status
// ========================
export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
} as const;

export type AttendanceStatus =
  (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

// ========================
// Transaction Type
// ========================
export const TransactionType = {
  DEBIT: 'DEBIT',
  CREDIT: 'CREDIT',
} as const;

export type TransactionType =
  (typeof TransactionType)[keyof typeof TransactionType];

// ========================
// Course Duration Unit
// ========================
export const CourseDurationUnit = {
  DAYS: 'DAYS',
  WEEKS: 'WEEKS',
  MONTHS: 'MONTHS',
} as const;

export type CourseDurationUnit =
  (typeof CourseDurationUnit)[keyof typeof CourseDurationUnit];
