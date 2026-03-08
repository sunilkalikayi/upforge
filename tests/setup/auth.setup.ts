import { test as setup, expect } from '@playwright/test';
import { cleanupByEmailPrefix, seedUser } from '../helpers/db';
import { signupViaUI, loginViaUI } from '../helpers/auth';
import {
  SETUP_PREFIX,
  ADMIN_EMAIL,
  ADMIN_NAME,
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
  TEST_PASSWORD,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_NAME,
} from '../helpers/constants';

const MEMBER_EMAIL = `${SETUP_PREFIX}member@test.com`;

setup('create authenticated TEAM_ADMIN state', async ({ page }) => {
  // Clean up any leftover test data
  await cleanupByEmailPrefix(SETUP_PREFIX);

  // Sign up a TEAM_ADMIN via the UI
  await signupViaUI(page, ADMIN_NAME, ADMIN_EMAIL, TEST_PASSWORD);

  // Signup calls router.push('/team') on success → team listing page
  await page.waitForURL('**/team**', { timeout: 15000 });

  // Create a team
  await page.goto('/team/create');
  await page.locator('#name').fill(ADMIN_TEAM_NAME);
  await page.locator('button[type="submit"]').click();

  // CreateTeamForm calls router.push('/team') → team listing page showing the new team
  await page.waitForURL((url) => url.pathname === '/team', {
    timeout: 10000,
  });
  await expect(page.getByText(ADMIN_TEAM_NAME)).toBeVisible();

  // Click on the team card to go to team detail
  await page.getByText(ADMIN_TEAM_NAME).click();
  await page.waitForURL('**/team/**', { timeout: 10000 });

  // Get teamId from URL
  const teamUrl = page.url();
  const teamId = teamUrl.split('/team/')[1]?.split('/')[0];

  // Create a program for use in member/holiday tests
  await page.goto(`/team/${teamId}/programs/create`);
  await page.locator('#name').fill(ADMIN_PROGRAM_NAME);
  await page.locator('#penaltyAmount').clear();
  await page.locator('#penaltyAmount').fill('100');
  await page.locator('#courseDuration').clear();
  await page.locator('#courseDuration').fill('1');
  await page.locator('button[type="submit"]').click();

  // CreateProgramForm calls router.push(`/team/${teamId}`) → team detail page
  // Wait for redirect to team detail (not /programs/create)
  await page.waitForURL((url) => /^\/team\/[^/]+$/.test(url.pathname), {
    timeout: 10000,
  });
  await expect(page.getByText(ADMIN_PROGRAM_NAME)).toBeVisible();

  // Save storage state for TEAM_ADMIN
  await page.context().storageState({ path: 'tests/.auth/team-admin.json' });
});

setup('create authenticated MEMBER state', async ({ page }) => {
  // Seed a MEMBER user via DB
  await seedUser('E2E Member', MEMBER_EMAIL, TEST_PASSWORD, 'MEMBER');

  // Login via UI — loginViaUI handles the router.refresh() behavior
  await loginViaUI(page, MEMBER_EMAIL, TEST_PASSWORD);

  // Should be on /member after loginViaUI
  expect(page.url()).toContain('/member');

  // Save storage state for MEMBER
  await page.context().storageState({ path: 'tests/.auth/member.json' });
});

setup('create authenticated SUPER_ADMIN state', async ({ page }) => {
  // Seed a SUPER_ADMIN user via DB
  await seedUser(SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, TEST_PASSWORD, 'SUPER_ADMIN');

  // Login via UI
  await loginViaUI(page, SUPER_ADMIN_EMAIL, TEST_PASSWORD);

  // Should be on /admin after loginViaUI
  expect(page.url()).toContain('/admin');

  // Save storage state for SUPER_ADMIN
  await page.context().storageState({ path: 'tests/.auth/super-admin.json' });
});
