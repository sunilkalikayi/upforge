'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import {
  programs,
  schedules,
  scheduleItems,
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { verifyProgramOwnership } from '@/lib/auth/verify-ownership';

type ActionResult = {
  error?: string;
};

type ItemInput = {
  title: string;
};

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

  const user = session.user as { id: string; role: string };
  const teamId = await verifyProgramOwnership(user.id, user.role, programId);
  if (!teamId) return { error: 'Program not found.' };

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

  const user = session.user as { id: string; role: string };

  // Find schedule and verify ownership via its program
  const schedule = await db
    .select({
      id: schedules.id,
      programId: schedules.programId,
    })
    .from(schedules)
    .where(eq(schedules.id, scheduleId))
    .limit(1);

  if (schedule.length === 0) {
    return { error: 'Schedule entry not found.' };
  }

  const teamId = await verifyProgramOwnership(user.id, user.role, schedule[0].programId);
  if (!teamId) return { error: 'Not authorized.' };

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

  const user = session.user as { id: string; role: string };

  // Find schedule and verify ownership via its program
  const schedule = await db
    .select({ id: schedules.id, programId: schedules.programId })
    .from(schedules)
    .where(eq(schedules.id, scheduleId))
    .limit(1);

  if (schedule.length === 0) {
    return { error: 'Schedule entry not found.' };
  }

  const teamId = await verifyProgramOwnership(user.id, user.role, schedule[0].programId);
  if (!teamId) return { error: 'Not authorized.' };

  await db.delete(schedules).where(eq(schedules.id, scheduleId));

  return {};
}
