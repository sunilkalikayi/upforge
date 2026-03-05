'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  schedules,
  scheduleItems,
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';

type ActionResult = {
  error?: string;
};

type ItemInput = {
  title: string;
};

/** Helper to get admin's team ID */
async function getAdminTeamId(userId: string): Promise<string | null> {
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, userId))
    .limit(1);
  return userTeams.length > 0 ? userTeams[0].id : null;
}

/** Verify program belongs to a team */
async function verifyProgram(programId: string, teamId: string) {
  const result = await db
    .select({ id: programs.id })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);
  return result.length > 0 ? result[0] : null;
}

/** Validate title (2-200 chars) */
function validateTitle(title: string): string | null {
  const trimmed = title.trim();
  if (trimmed.length < 2) return 'Title must be at least 2 characters.';
  if (trimmed.length > 200) return 'Title must be under 200 characters.';
  return null;
}

/** Add a new schedule entry with optional items */
export async function addScheduleEntry(
  programId: string,
  date: string,
  title: string,
  description?: string,
  items?: ItemInput[],
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string };
  const teamId = await getAdminTeamId(user.id);
  if (!teamId) return { error: 'Team not found.' };

  const program = await verifyProgram(programId, teamId);
  if (!program) return { error: 'Program not found.' };

  // Validate title
  const titleError = validateTitle(title);
  if (titleError) return { error: titleError };

  // Validate description
  if (description && description.length > 1000) {
    return { error: 'Description must be under 1000 characters.' };
  }

  // Validate items
  if (items && items.length > 0) {
    for (const item of items) {
      const itemError = validateTitle(item.title);
      if (itemError) return { error: `Item: ${itemError}` };
    }
  }

  // Check uniqueness (SCH-R03)
  const existing = await db
    .select({ id: schedules.id })
    .from(schedules)
    .where(and(eq(schedules.programId, programId), eq(schedules.date, date)))
    .limit(1);

  if (existing.length > 0) {
    return { error: 'A schedule entry already exists for this date.' };
  }

  await db.transaction(async (tx) => {
    const [schedule] = await tx
      .insert(schedules)
      .values({
        programId,
        date,
        title: title.trim(),
        description: description?.trim() || null,
      })
      .returning({ id: schedules.id });

    if (items && items.length > 0) {
      await tx.insert(scheduleItems).values(
        items.map((item, index) => ({
          scheduleId: schedule.id,
          title: item.title.trim(),
          sortOrder: index + 1,
        })),
      );
    }
  });

  return {};
}

/** Update an existing schedule entry */
export async function updateScheduleEntry(
  scheduleId: string,
  title: string,
  description?: string,
  items?: ItemInput[],
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string };
  const teamId = await getAdminTeamId(user.id);
  if (!teamId) return { error: 'Team not found.' };

  // Verify schedule belongs to team's program
  const schedule = await db
    .select({
      id: schedules.id,
      programId: schedules.programId,
    })
    .from(schedules)
    .innerJoin(programs, eq(schedules.programId, programs.id))
    .where(and(eq(schedules.id, scheduleId), eq(programs.teamId, teamId)))
    .limit(1);

  if (schedule.length === 0) {
    return { error: 'Schedule entry not found.' };
  }

  // Validate title
  const titleError = validateTitle(title);
  if (titleError) return { error: titleError };

  // Validate description
  if (description && description.length > 1000) {
    return { error: 'Description must be under 1000 characters.' };
  }

  // Validate items
  if (items && items.length > 0) {
    for (const item of items) {
      const itemError = validateTitle(item.title);
      if (itemError) return { error: `Item: ${itemError}` };
    }
  }

  await db.transaction(async (tx) => {
    // Update schedule
    await tx
      .update(schedules)
      .set({
        title: title.trim(),
        description: description?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(schedules.id, scheduleId));

    // Delete all existing items and re-insert
    await tx
      .delete(scheduleItems)
      .where(eq(scheduleItems.scheduleId, scheduleId));

    if (items && items.length > 0) {
      await tx.insert(scheduleItems).values(
        items.map((item, index) => ({
          scheduleId,
          title: item.title.trim(),
          sortOrder: index + 1,
        })),
      );
    }
  });

  return {};
}

/** Delete a schedule entry (cascades to items) */
export async function deleteScheduleEntry(
  scheduleId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string };
  const teamId = await getAdminTeamId(user.id);
  if (!teamId) return { error: 'Team not found.' };

  // Verify schedule belongs to team's program
  const schedule = await db
    .select({ id: schedules.id })
    .from(schedules)
    .innerJoin(programs, eq(schedules.programId, programs.id))
    .where(and(eq(schedules.id, scheduleId), eq(programs.teamId, teamId)))
    .limit(1);

  if (schedule.length === 0) {
    return { error: 'Schedule entry not found.' };
  }

  await db.delete(schedules).where(eq(schedules.id, scheduleId));

  return {};
}
