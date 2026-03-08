'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { teams, programs, teamMembers, programMembers, users, holidays } from '@/lib/db/schema';
import { eq, and, gte } from 'drizzle-orm';
import { toPaise } from '@/lib/utils';
import { verifyProgramOwnership } from '@/lib/auth/verify-ownership';

type ActionResult = {
  error?: string;
};

/**
 * Calculate minimum deposit in paise based on penalty and course duration.
 * Converts all units to total days, then caps at 31 days (one month).
 */
function calculateMinDeposit(
  penaltyPaise: number,
  duration: number,
  unit: string,
): number {
  let totalDays: number;
  switch (unit) {
    case 'DAYS':
      totalDays = duration;
      break;
    case 'WEEKS':
      totalDays = duration * 7;
      break;
    case 'MONTHS':
      totalDays = duration * 31;
      break;
    default:
      return 0;
  }
  const effectiveDays = totalDays < 31 ? totalDays : 31;
  return penaltyPaise * effectiveDays;
}

export async function createProgram(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  const teamId = (formData.get('teamId') as string)?.trim();
  if (!teamId) {
    return { error: 'Team is required.' };
  }

  // Verify user owns this team (or is SUPER_ADMIN)
  const teamResult = await db
    .select({ id: teams.id, adminId: teams.adminId })
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (teamResult.length === 0 || (user.role !== 'SUPER_ADMIN' && teamResult[0].adminId !== user.id)) {
    return { error: 'Team not found.' };
  }

  // Parse form data
  const name = (formData.get('name') as string)?.trim();
  const penaltyRupees = parseFloat(formData.get('penaltyAmount') as string);
  const courseDuration = parseInt(formData.get('courseDuration') as string, 10);
  const courseDurationUnit = formData.get('courseDurationUnit') as string;
  const depositRupees = parseFloat(formData.get('depositAmount') as string);
  const cutoffTime = formData.get('cutoffTime') as string;
  const saturdayHoliday = formData.get('saturdayHoliday') === 'true';
  const sundayHoliday = formData.get('sundayHoliday') === 'true';

  // Validation
  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Program name must be between 2 and 100 characters.' };
  }

  if (isNaN(penaltyRupees) || penaltyRupees < 0) {
    return { error: 'Penalty amount must be a valid non-negative number.' };
  }

  if (isNaN(courseDuration) || courseDuration < 1) {
    return { error: 'Course duration must be at least 1.' };
  }

  if (!['DAYS', 'WEEKS', 'MONTHS'].includes(courseDurationUnit)) {
    return { error: 'Invalid course duration unit.' };
  }

  if (!cutoffTime || !/^\d{2}:\d{2}(:\d{2})?$/.test(cutoffTime)) {
    return { error: 'Please select a valid cutoff time.' };
  }

  // Normalize to HH:MM (browsers may send HH:MM:SS from type="time" inputs)
  const normalizedCutoffTime = cutoffTime.slice(0, 5);

  const penaltyPaise = toPaise(penaltyRupees);
  const minDeposit = calculateMinDeposit(
    penaltyPaise,
    courseDuration,
    courseDurationUnit,
  );

  let depositPaise: number;
  const depositRaw = formData.get('depositAmount') as string;
  if (depositRaw === '' || depositRaw === null) {
    // Empty field = use calculated minimum
    depositPaise = minDeposit;
  } else if (depositRupees === 0) {
    // Explicit ₹0 = payment disabled
    depositPaise = 0;
  } else if (isNaN(depositRupees) || depositRupees < 0) {
    return { error: 'Deposit amount must be a valid non-negative number.' };
  } else {
    depositPaise = toPaise(depositRupees);
    if (depositPaise < minDeposit) {
      return {
        error: `Deposit cannot be less than the calculated minimum (₹${(minDeposit / 100).toFixed(2)}).`,
      };
    }
  }

  // Check program name uniqueness within team
  const existingProgram = await db
    .select({ id: programs.id })
    .from(programs)
    .where(and(eq(programs.teamId, teamId), eq(programs.name, name)))
    .limit(1);

  if (existingProgram.length > 0) {
    return { error: 'A program with this name already exists in your team.' };
  }

  await db.insert(programs).values({
    teamId,
    name,
    penaltyAmount: penaltyPaise,
    courseDuration,
    courseDurationUnit,
    depositAmount: depositPaise,
    cutoffTime: normalizedCutoffTime,
    saturdayHoliday,
    sundayHoliday,
  });

  return {};
}

export async function updateProgramSettings(
  programId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  // Verify program exists and user owns the team (or is SUPER_ADMIN)
  const program = await db
    .select()
    .from(programs)
    .where(eq(programs.id, programId))
    .limit(1);

  if (program.length === 0) {
    return { error: 'Program not found.' };
  }

  if (user.role !== 'SUPER_ADMIN') {
    const teamResult = await db
      .select({ adminId: teams.adminId })
      .from(teams)
      .where(eq(teams.id, program[0].teamId))
      .limit(1);

    if (teamResult.length === 0 || teamResult[0].adminId !== user.id) {
      return { error: 'Not authorized.' };
    }
  }

  const existing = program[0];

  // Parse editable fields only (name, duration, unit are NOT editable — TEAM-R22)
  const penaltyRupees = parseFloat(formData.get('penaltyAmount') as string);
  const depositRupees = parseFloat(formData.get('depositAmount') as string);
  const cutoffTime = formData.get('cutoffTime') as string;
  const saturdayHoliday = formData.get('saturdayHoliday') === 'true';
  const sundayHoliday = formData.get('sundayHoliday') === 'true';

  if (isNaN(penaltyRupees) || penaltyRupees < 0) {
    return { error: 'Penalty amount must be a valid non-negative number.' };
  }

  if (!cutoffTime || !/^\d{2}:\d{2}(:\d{2})?$/.test(cutoffTime)) {
    return { error: 'Please select a valid cutoff time.' };
  }

  // Normalize to HH:MM (browsers may send HH:MM:SS from type="time" inputs)
  const normalizedCutoffTime = cutoffTime.slice(0, 5);

  const penaltyPaise = toPaise(penaltyRupees);
  const minDeposit = calculateMinDeposit(
    penaltyPaise,
    existing.courseDuration,
    existing.courseDurationUnit,
  );

  let depositPaise: number;
  const depositRaw = formData.get('depositAmount') as string;
  if (depositRaw === '' || depositRaw === null) {
    depositPaise = minDeposit;
  } else if (depositRupees === 0) {
    depositPaise = 0;
  } else if (isNaN(depositRupees) || depositRupees < 0) {
    return { error: 'Deposit amount must be a valid non-negative number.' };
  } else {
    depositPaise = toPaise(depositRupees);
    if (depositPaise < minDeposit) {
      return {
        error: `Deposit cannot be less than the calculated minimum (₹${(minDeposit / 100).toFixed(2)}).`,
      };
    }
  }

  await db
    .update(programs)
    .set({
      penaltyAmount: penaltyPaise,
      depositAmount: depositPaise,
      cutoffTime: normalizedCutoffTime,
      saturdayHoliday,
      sundayHoliday,
    })
    .where(eq(programs.id, programId));

  return {};
}

/** Enroll existing team members into a program (Flow A) */
export async function enrollInProgram(
  programId: string,
  teamMemberIds: string[],
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const teamId = await verifyProgramOwnership(user.id, user.role, programId);
  if (!teamId) return { error: 'Program not found.' };

  if (teamMemberIds.length === 0) {
    return { error: 'Please select at least one member.' };
  }

  // Get existing enrollments for this program
  const existingEnrollments = await db
    .select({ teamMemberId: programMembers.teamMemberId })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    );

  const enrolledSet = new Set(existingEnrollments.map((e) => e.teamMemberId));
  const toEnroll = teamMemberIds.filter((id) => !enrolledSet.has(id));

  if (toEnroll.length === 0) {
    return { error: 'All selected members are already enrolled in this program.' };
  }

  await db.insert(programMembers).values(
    toEnroll.map((teamMemberId) => ({
      programId,
      teamMemberId,
    })),
  );

  return {};
}

/** Add a new member and enroll them in a program in one step (Flow B) */
export async function addAndEnrollMember(
  programId: string,
  formData: FormData,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const adminUser = session.user as { id: string; role: string };
  const teamId = await verifyProgramOwnership(adminUser.id, adminUser.role, programId);
  if (!teamId) return { error: 'Program not found.' };

  const name = (formData.get('name') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const phone = (formData.get('phone') as string)?.trim() || null;

  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Name must be between 2 and 100 characters.' };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  // Find or create user
  const existingUsers = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  let userId: string;

  if (existingUsers.length > 0) {
    if (existingUsers[0].role === 'TEAM_ADMIN' || existingUsers[0].role === 'SUPER_ADMIN') {
      return { error: 'This email belongs to a Team Admin and cannot be added as a member.' };
    }
    userId = existingUsers[0].id;
  } else {
    const tempPassword = crypto.randomBytes(6).toString('base64url').slice(0, 12);
    const hashedPassword = await bcrypt.hash(tempPassword, 12);
    const newUsers = await db
      .insert(users)
      .values({ name, email, password: hashedPassword, phone, role: 'MEMBER' })
      .returning({ id: users.id });
    userId = newUsers[0].id;
  }

  // Find or create team member
  let teamMemberId: string;
  const existingTm = await db
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, userId),
        eq(teamMembers.isActive, true),
      ),
    )
    .limit(1);

  if (existingTm.length > 0) {
    teamMemberId = existingTm[0].id;
  } else {
    const newTm = await db
      .insert(teamMembers)
      .values({ teamId, userId, isActive: true })
      .returning({ id: teamMembers.id });
    teamMemberId = newTm[0].id;
  }

  // Check if already enrolled
  const existingPm = await db
    .select({ id: programMembers.id })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.teamMemberId, teamMemberId),
        eq(programMembers.isActive, true),
      ),
    )
    .limit(1);

  if (existingPm.length > 0) {
    return { error: 'This member is already enrolled in this program.' };
  }

  await db.insert(programMembers).values({
    programId,
    teamMemberId,
  });

  return {};
}

/** Unenroll a member from a program (soft delete — stays in team roster) */
export async function unenrollFromProgram(
  programMemberId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  // Find program member and verify ownership
  const pm = await db
    .select({
      id: programMembers.id,
      programId: programMembers.programId,
    })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.id, programMemberId),
        eq(programMembers.isActive, true),
      ),
    )
    .limit(1);

  if (pm.length === 0) {
    return { error: 'Program member not found.' };
  }

  const teamId = await verifyProgramOwnership(user.id, user.role, pm[0].programId);
  if (!teamId) return { error: 'Not authorized.' };

  await db
    .update(programMembers)
    .set({ isActive: false })
    .where(eq(programMembers.id, programMemberId));

  return {};
}

/** Add a holiday to a program */
export async function addHoliday(
  programId: string,
  date: string,
  description: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const teamId = await verifyProgramOwnership(user.id, user.role, programId);
  if (!teamId) return { error: 'Program not found.' };

  // Validate date is today or future
  const today = new Date().toISOString().split('T')[0];
  if (date < today) {
    return { error: 'Holiday date must be today or in the future.' };
  }

  // Check uniqueness
  const existing = await db
    .select({ id: holidays.id })
    .from(holidays)
    .where(and(eq(holidays.programId, programId), eq(holidays.date, date)))
    .limit(1);

  if (existing.length > 0) {
    return { error: 'A holiday already exists on this date for this program.' };
  }

  await db.insert(holidays).values({
    programId,
    date,
    description: description.trim() || null,
  });

  return {};
}

/** Create a standalone program (auto-creates personal team if needed) */
export async function createStandaloneProgram(formData: FormData): Promise<ActionResult & { programId?: string }> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string; name?: string };

  if (user.role !== 'TEAM_ADMIN' && user.role !== 'SUPER_ADMIN') {
    return { error: 'Only Team Admins can create programs.' };
  }

  // Parse form data
  const name = (formData.get('name') as string)?.trim();
  const penaltyRupees = parseFloat(formData.get('penaltyAmount') as string);
  const courseDuration = parseInt(formData.get('courseDuration') as string, 10);
  const courseDurationUnit = formData.get('courseDurationUnit') as string;
  const cutoffTime = formData.get('cutoffTime') as string;
  const saturdayHoliday = formData.get('saturdayHoliday') === 'true';
  const sundayHoliday = formData.get('sundayHoliday') === 'true';

  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Program name must be between 2 and 100 characters.' };
  }

  if (isNaN(penaltyRupees) || penaltyRupees < 0) {
    return { error: 'Penalty amount must be a valid non-negative number.' };
  }

  if (isNaN(courseDuration) || courseDuration < 1) {
    return { error: 'Course duration must be at least 1.' };
  }

  if (!['DAYS', 'WEEKS', 'MONTHS'].includes(courseDurationUnit)) {
    return { error: 'Invalid course duration unit.' };
  }

  if (!cutoffTime || !/^\d{2}:\d{2}(:\d{2})?$/.test(cutoffTime)) {
    return { error: 'Please select a valid cutoff time.' };
  }

  const normalizedCutoffTime = cutoffTime.slice(0, 5);
  const penaltyPaise = toPaise(penaltyRupees);
  const minDeposit = calculateMinDeposit(penaltyPaise, courseDuration, courseDurationUnit);

  let depositPaise: number;
  const depositRaw = formData.get('depositAmount') as string;
  const depositRupees = parseFloat(depositRaw);
  if (depositRaw === '' || depositRaw === null) {
    depositPaise = minDeposit;
  } else if (depositRupees === 0) {
    depositPaise = 0;
  } else if (isNaN(depositRupees) || depositRupees < 0) {
    return { error: 'Deposit amount must be a valid non-negative number.' };
  } else {
    depositPaise = toPaise(depositRupees);
    if (depositPaise < minDeposit) {
      return {
        error: `Deposit cannot be less than the calculated minimum (₹${(minDeposit / 100).toFixed(2)}).`,
      };
    }
  }

  // Find or create a personal team for this admin
  const userName = user.name || 'My';
  const personalTeamName = `${userName}'s Programs`;

  const existingTeams = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(eq(teams.adminId, user.id));

  let teamId: string;
  const personalTeam = existingTeams.find((t) => t.name === personalTeamName);

  if (personalTeam) {
    teamId = personalTeam.id;
  } else {
    let candidateName = personalTeamName;
    let suffix = 1;
    for (;;) {
      const existing = await db
        .select({ id: teams.id })
        .from(teams)
        .where(eq(teams.name, candidateName))
        .limit(1);
      if (existing.length === 0) break;
      suffix++;
      candidateName = `${personalTeamName} ${suffix}`;
    }
    const newTeam = await db
      .insert(teams)
      .values({ name: candidateName, adminId: user.id })
      .returning({ id: teams.id });
    teamId = newTeam[0].id;
  }

  // Check program name uniqueness within team
  const existingProgram = await db
    .select({ id: programs.id })
    .from(programs)
    .where(and(eq(programs.teamId, teamId), eq(programs.name, name)))
    .limit(1);

  if (existingProgram.length > 0) {
    return { error: 'A program with this name already exists.' };
  }

  const newProgram = await db.insert(programs).values({
    teamId,
    name,
    penaltyAmount: penaltyPaise,
    courseDuration,
    courseDurationUnit,
    depositAmount: depositPaise,
    cutoffTime: normalizedCutoffTime,
    saturdayHoliday,
    sundayHoliday,
  }).returning({ id: programs.id });

  return { programId: newProgram[0].id };
}

/** Join a program via invite code (self-enrollment) */
export async function joinProgramViaInvite(inviteCode: string): Promise<ActionResult & { programId?: string }> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in to join a program.' };
  }

  const user = session.user as { id: string; role: string };

  const programResults = await db
    .select({
      id: programs.id,
      teamId: programs.teamId,
      depositAmount: programs.depositAmount,
      isActive: programs.isActive,
    })
    .from(programs)
    .where(eq(programs.inviteCode, inviteCode))
    .limit(1);

  if (programResults.length === 0) {
    return { error: 'Invalid invite link.' };
  }

  const program = programResults[0];

  if (!program.isActive) {
    return { error: 'This program is no longer active.' };
  }

  // Ensure user is a team member
  let teamMemberId: string;
  const existingTm = await db
    .select({ id: teamMembers.id, isActive: teamMembers.isActive })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, program.teamId), eq(teamMembers.userId, user.id)))
    .limit(1);

  if (existingTm.length > 0) {
    if (!existingTm[0].isActive) {
      await db.update(teamMembers).set({ isActive: true }).where(eq(teamMembers.id, existingTm[0].id));
    }
    teamMemberId = existingTm[0].id;
  } else {
    const newTm = await db
      .insert(teamMembers)
      .values({ teamId: program.teamId, userId: user.id, isActive: true })
      .returning({ id: teamMembers.id });
    teamMemberId = newTm[0].id;
  }

  // Check if already enrolled
  const existingPm = await db
    .select({ id: programMembers.id, isActive: programMembers.isActive })
    .from(programMembers)
    .where(and(eq(programMembers.programId, program.id), eq(programMembers.teamMemberId, teamMemberId)))
    .limit(1);

  if (existingPm.length > 0) {
    if (existingPm[0].isActive) {
      return { error: 'You are already enrolled in this program.', programId: program.id };
    }
    await db.update(programMembers).set({ isActive: true }).where(eq(programMembers.id, existingPm[0].id));
    return { programId: program.id };
  }

  await db.insert(programMembers).values({
    programId: program.id,
    teamMemberId,
    currentBalance: program.depositAmount,
  });

  return { programId: program.id };
}

/** Regenerate invite code for a program */
export async function regenerateInviteCode(programId: string): Promise<ActionResult & { inviteCode?: string }> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const teamId = await verifyProgramOwnership(user.id, user.role, programId);
  if (!teamId) return { error: 'Program not found.' };

  const newCode = crypto.randomBytes(9).toString('base64url');

  await db
    .update(programs)
    .set({ inviteCode: newCode })
    .where(eq(programs.id, programId));

  return { inviteCode: newCode };
}

/** Remove a holiday (only today or future — TEAM-R09) */
export async function removeHoliday(
  holidayId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  // Find the holiday and its program
  const holiday = await db
    .select({
      id: holidays.id,
      date: holidays.date,
      programId: holidays.programId,
    })
    .from(holidays)
    .where(eq(holidays.id, holidayId))
    .limit(1);

  if (holiday.length === 0) {
    return { error: 'Holiday not found.' };
  }

  // Verify ownership
  const teamId = await verifyProgramOwnership(user.id, user.role, holiday[0].programId);
  if (!teamId) return { error: 'Not authorized.' };

  // TEAM-R09: Can only remove today or future holidays
  const today = new Date().toISOString().split('T')[0];
  if (holiday[0].date < today) {
    return { error: 'Cannot remove past holidays.' };
  }

  await db.delete(holidays).where(eq(holidays.id, holidayId));

  return {};
}
