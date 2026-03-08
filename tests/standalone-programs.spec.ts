import { test, expect } from '@playwright/test';
import {
  STANDALONE_PREFIX,
  TEST_PASSWORD,
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
} from './helpers/constants';
import {
  cleanupByEmailPrefix,
  getProgramId,
  getInviteCode,
  setInviteCode,
} from './helpers/db';

// Uses TEAM_ADMIN storageState (set by setup project via config)

const STANDALONE_PROGRAM_NAME = 'E2E Standalone Program';
const INVITE_TEST_CODE = 'e2e-test-invite-code';
const NEW_MEMBER_NAME = 'E2E Invite Member';
const NEW_MEMBER_EMAIL = `${STANDALONE_PREFIX}invite@test.com`;

test.beforeAll(async () => {
  await cleanupByEmailPrefix(STANDALONE_PREFIX);
});

test.afterAll(async () => {
  await cleanupByEmailPrefix(STANDALONE_PREFIX);
});

test.describe('Standalone Program Creation', () => {
  test('create standalone program from /programs/create', async ({ page }) => {
    await page.goto('/programs/create');

    await page.locator('#name').fill(STANDALONE_PROGRAM_NAME);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('50');
    await page.locator('#courseDuration').clear();
    await page.locator('#courseDuration').fill('1');
    await page.locator('button[type="submit"]').click();

    // Should redirect to /programs after creation
    await page.waitForURL('**/programs', { timeout: 10000 });
    await expect(page.getByText(STANDALONE_PROGRAM_NAME)).toBeVisible();
  });

  test('programs page shows created program with invite link', async ({
    page,
  }) => {
    await page.goto('/programs');

    await expect(page.getByText(STANDALONE_PROGRAM_NAME)).toBeVisible();
    // Should have a copy link button
    await expect(
      page.getByRole('button', { name: /copy/i }).first(),
    ).toBeVisible();
  });

  test('programs nav link is visible for admin', async ({ page }) => {
    await page.goto('/team');

    // Desktop nav should have "Programs" link
    const programsLink = page.locator('nav a[href="/programs"]');
    await expect(programsLink).toBeVisible();
  });
});

test.describe('Invite Link on Settings Page', () => {
  test('invite link section is visible on program settings', async ({
    page,
  }) => {
    // Use the shared test program (it exists from setup)
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    // Ensure it has an invite code for testing
    let inviteCode = await getInviteCode(programId);
    if (!inviteCode) {
      await setInviteCode(programId, INVITE_TEST_CODE);
      inviteCode = INVITE_TEST_CODE;
    }

    await page.goto(`/team/programs/${programId}/settings`);

    // Should see the invite link section
    await expect(page.getByText('Invite Link')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /copy invite link/i }),
    ).toBeVisible();
  });

  test('regenerate invite link works', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/settings`);

    // Click regenerate
    await page.getByRole('button', { name: /regenerate/i }).click();

    // Wait for the action to complete
    await page.waitForTimeout(2000);

    // The input should have a new invite URL
    const input = page.locator('input[readonly]');
    await expect(input).toBeVisible();
    const value = await input.inputValue();
    expect(value).toContain('/join/');
  });
});

test.describe('Join Page — Unauthenticated', () => {
  test('invalid invite code shows error', async ({ browser }) => {
    // Use a fresh context (no auth)
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();

    await page.goto('/join/invalid-code-xyz');
    await expect(page.getByText('Invalid Invite Link')).toBeVisible();

    await context.close();
  });

  test('valid invite code shows program info and auth buttons', async ({
    browser,
  }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    const inviteCode = await getInviteCode(programId);
    if (!inviteCode) throw new Error('Invite code not found');

    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();

    await page.goto(`/join/${inviteCode}`);

    // Should show program info
    await expect(page.getByText(ADMIN_PROGRAM_NAME)).toBeVisible();
    await expect(page.getByText(ADMIN_TEAM_NAME)).toBeVisible();

    // Should show Sign Up and Log In buttons
    await expect(
      page.getByRole('link', { name: /sign up to join/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /log in to join/i }),
    ).toBeVisible();

    await context.close();
  });

  test('sign up link includes callbackUrl and role params', async ({
    browser,
  }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    const inviteCode = await getInviteCode(programId);
    if (!inviteCode) throw new Error('Invite code not found');

    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();

    await page.goto(`/join/${inviteCode}`);

    const signUpLink = page.getByRole('link', { name: /sign up to join/i });
    const href = await signUpLink.getAttribute('href');
    expect(href).toContain('callbackUrl');
    expect(href).toContain('role=MEMBER');

    await context.close();
  });
});

test.describe('Join Page — Authenticated', () => {
  test('authenticated user sees join button on invite page', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    const inviteCode = await getInviteCode(programId);
    if (!inviteCode) throw new Error('Invite code not found');

    await page.goto(`/join/${inviteCode}`);

    // Authenticated user should see program info and join button
    await expect(page.getByText(ADMIN_PROGRAM_NAME)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /join program/i }),
    ).toBeVisible();
  });
});

test.describe('Invite Flow — New User Signup', () => {
  test('new user signs up via invite and gets redirected to join page', async ({
    browser,
  }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    const inviteCode = await getInviteCode(programId);
    if (!inviteCode) throw new Error('Invite code not found');

    // Use a fresh context (no auth)
    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();

    // Go to join page first
    await page.goto(`/join/${inviteCode}`);

    // Click "Sign Up to Join"
    await page.getByRole('link', { name: /sign up to join/i }).click();

    // Should be on signup page with callbackUrl
    await page.waitForURL('**/signup**');
    expect(page.url()).toContain('callbackUrl');

    // Fill signup form
    await page.locator('#name').fill(NEW_MEMBER_NAME);
    await page.locator('#email').fill(NEW_MEMBER_EMAIL);
    await page.locator('#password').fill(TEST_PASSWORD);
    await page.locator('#confirmPassword').fill(TEST_PASSWORD);
    await page.locator('button[type="submit"]').click();

    // Should redirect back to join page
    await page.waitForURL(`**/join/${inviteCode}`, { timeout: 15000 });

    // Now should see the "Join Program" button (authenticated)
    await expect(
      page.getByRole('button', { name: /join program/i }),
    ).toBeVisible();

    // Click join
    await page.getByRole('button', { name: /join program/i }).click();

    // Should show success
    await expect(page.getByText(/successfully enrolled/i)).toBeVisible({
      timeout: 10000,
    });

    await context.close();
  });
});
