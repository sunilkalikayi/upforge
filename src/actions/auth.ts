'use server';

import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { signIn } from '@/lib/auth/config';

type ActionResult = {
  error?: string;
};

export async function signUp(formData: FormData): Promise<ActionResult> {
  const name = (formData.get('name') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;
  const confirmPassword = formData.get('confirmPassword') as string;
  const roleParam = (formData.get('role') as string)?.trim();

  // Only allow TEAM_ADMIN or MEMBER roles via signup
  const role = roleParam === 'MEMBER' ? 'MEMBER' : 'TEAM_ADMIN';

  // Validation
  if (!name || name.length < 2 || name.length > 100) {
    return { error: 'Name must be between 2 and 100 characters.' };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  if (!password || password.length < 8) {
    return { error: 'Password must be at least 8 characters.' };
  }

  if (password !== confirmPassword) {
    return { error: 'Passwords do not match.' };
  }

  // Check email uniqueness
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing.length > 0) {
    return { error: 'An account with this email already exists.' };
  }

  // Create user
  const hashedPassword = await bcrypt.hash(password, 12);

  await db.insert(users).values({
    name,
    email,
    password: hashedPassword,
    role,
  });

  // Auto-login
  await signIn('credentials', {
    email,
    password,
    redirect: false,
  });

  return {};
}
