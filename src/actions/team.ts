'use server';

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import { teams, users, teamMembers, programMembers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { sendEmail } from '@/lib/email/send';
import { memberInviteEmail } from '@/lib/email/templates/member-invite';

type ActionResult = {
  error?: string;
};

export async function createTeam(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  if (user.role !== 'TEAM_ADMIN' && user.role !== 'SUPER_ADMIN') {
    return { error: 'Only Team Admins can create teams.' };
  }

  // TEAM-R02: One team per admin
  const existingTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, user.id))
    .limit(1);

  if (existingTeams.length > 0) {
    return { error: 'You already have a team.' };
  }

  const name = (formData.get('name') as string)?.trim();

  // Validation: 2-100 characters
  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Team name must be between 2 and 100 characters.' };
  }

  // Check global uniqueness (case-insensitive via DB unique constraint)
  const existingName = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.name, name))
    .limit(1);

  if (existingName.length > 0) {
    return { error: 'A team with this name already exists.' };
  }

  await db.insert(teams).values({
    name,
    adminId: user.id,
  });

  return {};
}

export async function addTeamMember(formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const adminUser = session.user as { id: string; role: string };

  // Get admin's team
  const userTeams = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(eq(teams.adminId, adminUser.id))
    .limit(1);

  if (userTeams.length === 0) {
    return { error: 'You must create a team first.' };
  }

  const teamId = userTeams[0].id;
  const teamName = userTeams[0].name;

  const name = (formData.get('name') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const phone = (formData.get('phone') as string)?.trim() || null;

  // Validation
  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Name must be between 2 and 100 characters.' };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  // Check if user exists
  const existingUsers = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  let userId: string;
  let tempPassword: string | undefined;

  if (existingUsers.length > 0) {
    const existingUser = existingUsers[0];

    // AUTH-E05: Cannot add a Team Admin as a member
    if (existingUser.role === 'TEAM_ADMIN' || existingUser.role === 'SUPER_ADMIN') {
      return { error: 'This email belongs to a Team Admin and cannot be added as a member.' };
    }

    userId = existingUser.id;

    // AUTH-E06: Check if already in this team
    const existingMember = await db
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

    if (existingMember.length > 0) {
      return { error: 'This member is already in your team.' };
    }
  } else {
    // Create new user with MEMBER role and temp password
    tempPassword = crypto.randomBytes(6).toString('base64url').slice(0, 12);
    const hashedPassword = await bcrypt.hash(tempPassword, 12);

    const newUsers = await db
      .insert(users)
      .values({
        name,
        email,
        password: hashedPassword,
        phone,
        role: 'MEMBER',
      })
      .returning({ id: users.id });

    userId = newUsers[0].id;
  }

  // Create team member
  await db.insert(teamMembers).values({
    teamId,
    userId,
    isActive: true,
  });

  // NTF-03: Send invite email (fire-and-forget)
  const loginUrl = `${process.env.NEXTAUTH_URL ?? 'http://localhost:3000'}/login`;
  const emailContent = memberInviteEmail({
    memberName: name,
    teamName,
    email,
    tempPassword,
    loginUrl,
  });
  void sendEmail({ to: email, ...emailContent });

  return {};
}

/** Remove a team member (soft delete) — also deactivates all program enrollments */
export async function removeTeamMember(
  teamMemberId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const adminUser = session.user as { id: string };

  // Get admin's team
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, adminUser.id))
    .limit(1);

  if (userTeams.length === 0) {
    return { error: 'Team not found.' };
  }

  const teamId = userTeams[0].id;

  // Verify team member belongs to admin's team
  const member = await db
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.id, teamMemberId),
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.isActive, true),
      ),
    )
    .limit(1);

  if (member.length === 0) {
    return { error: 'Member not found.' };
  }

  // Soft-delete team member
  await db
    .update(teamMembers)
    .set({ isActive: false })
    .where(eq(teamMembers.id, teamMemberId));

  // Soft-delete all program enrollments for this team member
  await db
    .update(programMembers)
    .set({ isActive: false })
    .where(
      and(
        eq(programMembers.teamMemberId, teamMemberId),
        eq(programMembers.isActive, true),
      ),
    );

  return {};
}
