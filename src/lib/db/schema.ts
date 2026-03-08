import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  date,
  time,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import crypto from 'crypto';

// ========================
// 1. Users
// ========================
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  password: varchar('password', { length: 255 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 20 }),
  role: varchar('role', { length: 20 }).notNull().default('TEAM_ADMIN'),
  createdAt: timestamp('created_at').defaultNow(),
});

// ========================
// 2. Teams (simplified — settings moved to programs)
// ========================
export const teams = pgTable('teams', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).unique().notNull(),
  adminId: uuid('admin_id')
    .notNull()
    .references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
});

// ========================
// 3. Programs (NEW — carries settings that were on teams)
// ========================
export const programs = pgTable(
  'programs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    penaltyAmount: integer('penalty_amount').notNull().default(10000), // paise (₹100)
    courseDuration: integer('course_duration').notNull().default(1),
    courseDurationUnit: varchar('course_duration_unit', { length: 10 })
      .notNull()
      .default('MONTHS'),
    depositAmount: integer('deposit_amount').notNull().default(0), // paise. 0 = payment disabled
    cutoffTime: time('cutoff_time').notNull().default('21:00'),
    saturdayHoliday: boolean('saturday_holiday').notNull().default(false),
    sundayHoliday: boolean('sunday_holiday').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    inviteCode: varchar('invite_code', { length: 20 })
      .unique()
      .$defaultFn(() => crypto.randomBytes(9).toString('base64url')),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('programs_team_name_idx').on(table.teamId, table.name),
  ],
);

// ========================
// 4. Team Members (simplified — roster only, no financials)
// ========================
export const teamMembers = pgTable(
  'team_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    isActive: boolean('is_active').notNull().default(true),
    joinedAt: timestamp('joined_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('team_members_team_user_idx').on(table.teamId, table.userId),
  ],
);

// ========================
// 5. Program Members (NEW — links team member to program with financials)
// ========================
export const programMembers = pgTable(
  'program_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    programId: uuid('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    teamMemberId: uuid('team_member_id')
      .notNull()
      .references(() => teamMembers.id, { onDelete: 'cascade' }),
    currentBalance: integer('current_balance').notNull().default(0), // paise
    totalReceived: integer('total_received').notNull().default(0), // paise
    isActive: boolean('is_active').notNull().default(true),
    joinedAt: timestamp('joined_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('program_members_program_team_member_idx').on(
      table.programId,
      table.teamMemberId,
    ),
  ],
);

// ========================
// 6. Holidays (now references program_id)
// ========================
export const holidays = pgTable(
  'holidays',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    programId: uuid('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    description: varchar('description', { length: 200 }),
  },
  (table) => [
    uniqueIndex('holidays_program_date_idx').on(table.programId, table.date),
  ],
);

// ========================
// 7. Attendance (now references program_member_id)
// ========================
export const attendance = pgTable(
  'attendance',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    programMemberId: uuid('program_member_id')
      .notNull()
      .references(() => programMembers.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    status: varchar('status', { length: 10 }).notNull(), // PRESENT | ABSENT
    markedBy: uuid('marked_by').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('attendance_program_member_date_idx').on(
      table.programMemberId,
      table.date,
    ),
  ],
);

// ========================
// 8. Transactions (now references program_member_id)
// ========================
export const transactions = pgTable('transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  programMemberId: uuid('program_member_id')
    .notNull()
    .references(() => programMembers.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 10 }).notNull(), // DEBIT | CREDIT
  amount: integer('amount').notNull(), // paise, always positive
  balanceAfter: integer('balance_after').notNull(), // paise
  description: varchar('description', { length: 500 }),
  date: date('date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ========================
// 9. Schedules (now references program_id)
// ========================
export const schedules = pgTable(
  'schedules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    programId: uuid('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('schedules_program_date_idx').on(table.programId, table.date),
  ],
);

// ========================
// 10. Schedule Items
// ========================
export const scheduleItems = pgTable('schedule_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  scheduleId: uuid('schedule_id')
    .notNull()
    .references(() => schedules.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  sortOrder: integer('sort_order').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// ========================
// Relations
// ========================
export const usersRelations = relations(users, ({ many }) => ({
  teams: many(teams),
  teamMembers: many(teamMembers),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  admin: one(users, { fields: [teams.adminId], references: [users.id] }),
  members: many(teamMembers),
  programs: many(programs),
}));

export const programsRelations = relations(programs, ({ one, many }) => ({
  team: one(teams, { fields: [programs.teamId], references: [teams.id] }),
  programMembers: many(programMembers),
  holidays: many(holidays),
  schedules: many(schedules),
}));

export const teamMembersRelations = relations(teamMembers, ({ one, many }) => ({
  team: one(teams, { fields: [teamMembers.teamId], references: [teams.id] }),
  user: one(users, { fields: [teamMembers.userId], references: [users.id] }),
  programMembers: many(programMembers),
}));

export const programMembersRelations = relations(
  programMembers,
  ({ one, many }) => ({
    program: one(programs, {
      fields: [programMembers.programId],
      references: [programs.id],
    }),
    teamMember: one(teamMembers, {
      fields: [programMembers.teamMemberId],
      references: [teamMembers.id],
    }),
    attendanceRecords: many(attendance),
    transactions: many(transactions),
  }),
);

export const holidaysRelations = relations(holidays, ({ one }) => ({
  program: one(programs, {
    fields: [holidays.programId],
    references: [programs.id],
  }),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  programMember: one(programMembers, {
    fields: [attendance.programMemberId],
    references: [programMembers.id],
  }),
  markedByUser: one(users, {
    fields: [attendance.markedBy],
    references: [users.id],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  programMember: one(programMembers, {
    fields: [transactions.programMemberId],
    references: [programMembers.id],
  }),
}));

export const schedulesRelations = relations(schedules, ({ one, many }) => ({
  program: one(programs, {
    fields: [schedules.programId],
    references: [programs.id],
  }),
  items: many(scheduleItems),
}));

export const scheduleItemsRelations = relations(scheduleItems, ({ one }) => ({
  schedule: one(schedules, {
    fields: [scheduleItems.scheduleId],
    references: [schedules.id],
  }),
}));
