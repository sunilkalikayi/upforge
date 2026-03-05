import { test, expect } from '@playwright/test';
import { getProgramId } from './helpers/db';
import { autoAcceptDialogs } from './helpers/auth';
import {
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
  MEMBER_PREFIX,
} from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

const MEMBER1_NAME = 'E2E Member One';
const MEMBER1_EMAIL = `${MEMBER_PREFIX}one@test.com`;
const MEMBER2_NAME = 'E2E Member Two';
const MEMBER2_EMAIL = `${MEMBER_PREFIX}two@test.com`;
const MEMBER3_NAME = 'E2E Member Three';
const MEMBER3_EMAIL = `${MEMBER_PREFIX}three@test.com`;

test.describe('Team Member Management', () => {
  test('add team member with valid data', async ({ page }) => {
    await page.goto('/team/members');

    await page.getByRole('button', { name: 'Add Member' }).click();
    await page.locator('#member-name').fill(MEMBER1_NAME);
    await page.locator('#member-email').fill(MEMBER1_EMAIL);
    await page.locator('button[type="submit"]').click();

    // Dialog should close, reload to verify
    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(MEMBER1_NAME)).toBeVisible();
  });

  test('add team member with phone number', async ({ page }) => {
    await page.goto('/team/members');

    await page.getByRole('button', { name: 'Add Member' }).click();
    await page.locator('#member-name').fill(MEMBER2_NAME);
    await page.locator('#member-email').fill(MEMBER2_EMAIL);
    await page.locator('#member-phone').fill('+91 9876543210');
    await page.locator('button[type="submit"]').click();

    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(MEMBER2_NAME)).toBeVisible();
  });

  test('remove team member (soft delete)', async ({ page }) => {
    // Set up auto-accept for native confirm() dialog
    autoAcceptDialogs(page);

    await page.goto('/team/members');
    await expect(page.getByText(MEMBER2_NAME)).toBeVisible();

    // The remove button is an icon button (Trash2) in the same row
    // Find the row containing MEMBER2_NAME and click its trash icon button
    const row = page.locator('tr', { hasText: MEMBER2_NAME });
    await row.locator('button').click();

    // Wait for refresh
    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(MEMBER2_NAME)).not.toBeVisible();
  });
});

test.describe('Program Enrollment', () => {
  test('enroll team member in program', async ({ page }) => {
    const programId = await getProgramId(
      ADMIN_TEAM_NAME,
      ADMIN_PROGRAM_NAME,
    );
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/members`);

    // Click "Enroll from Roster"
    await page.getByRole('button', { name: /enroll from roster/i }).click();

    // Select the first available member checkbox
    const checkbox = page.locator('input[type="checkbox"]').first();
    await checkbox.check();

    // Click enroll button
    await page.getByRole('button', { name: /enroll \d+ member/i }).click();

    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(MEMBER1_NAME)).toBeVisible();
  });

  test('add and enroll new member in one step', async ({ page }) => {
    const programId = await getProgramId(
      ADMIN_TEAM_NAME,
      ADMIN_PROGRAM_NAME,
    );
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/members`);

    // Click "Add & Enroll"
    await page.getByRole('button', { name: /add & enroll/i }).click();

    await page.locator('#ae-name').fill(MEMBER3_NAME);
    await page.locator('#ae-email').fill(MEMBER3_EMAIL);
    await page.locator('button[type="submit"]').click();

    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(MEMBER3_NAME)).toBeVisible();
  });

  test('unenroll member from program', async ({ page }) => {
    // Set up auto-accept for native confirm() dialog
    autoAcceptDialogs(page);

    const programId = await getProgramId(
      ADMIN_TEAM_NAME,
      ADMIN_PROGRAM_NAME,
    );
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/members`);

    // The unenroll button is an icon button (UserMinus) in the row
    const row = page.locator('tr', { hasText: MEMBER3_NAME });
    await row.locator('button').click();

    await page.waitForTimeout(2000);
    await page.reload();
    // Member should not be in the enrolled list anymore
    await expect(
      page.locator('table').getByText(MEMBER3_NAME),
    ).not.toBeVisible();
  });

  test('unenrolled member still exists in team roster', async ({ page }) => {
    await page.goto('/team/members');
    // Member3 was added via "Add & Enroll" so should be in team roster
    await expect(page.getByText(MEMBER3_NAME)).toBeVisible();
  });
});
