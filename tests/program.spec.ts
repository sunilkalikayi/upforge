import { test, expect } from '@playwright/test';
import { getProgramId, getTeamId } from './helpers/db';
import { ADMIN_TEAM_NAME } from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

const PROGRAM_NAME = 'E2E Program Alpha';
let teamId: string;

test.beforeAll(async () => {
  const id = await getTeamId(ADMIN_TEAM_NAME);
  if (!id) throw new Error('Team not found for program tests');
  teamId = id;
});

test.describe('Program Creation', () => {
  test('create program with valid data redirects to /team', async ({
    page,
  }) => {
    await page.goto(`/team/${teamId}/programs/create`);
    await page.locator('#name').fill(PROGRAM_NAME);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('100');
    await page.locator('#courseDuration').clear();
    await page.locator('#courseDuration').fill('1');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.pathname === `/team/${teamId}`, {
      timeout: 10000,
    });
    await expect(page.getByText(PROGRAM_NAME)).toBeVisible();
  });

  test('deposit auto-calculates for MONTHS', async ({ page }) => {
    await page.goto(`/team/${teamId}/programs/create`);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('100');
    await page.locator('#courseDuration').clear();
    await page.locator('#courseDuration').fill('1');
    // MONTHS is default — check the auto-calc text
    // 100 * 1 * 31 = 3,100
    await expect(
      page.getByText('Auto-calculated minimum: ₹3,100'),
    ).toBeVisible();
  });

  test('deposit auto-calculates for WEEKS', async ({ page }) => {
    await page.goto(`/team/${teamId}/programs/create`);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('50');
    await page.locator('#courseDuration').clear();
    await page.locator('#courseDuration').fill('2');

    // Change unit to WEEKS
    await page.locator('#courseDurationUnit').click();
    await page.getByRole('option', { name: 'Weeks' }).click();

    // 50 * 2 * 7 = 700
    await expect(
      page.getByText('Auto-calculated minimum: ₹700'),
    ).toBeVisible();
  });

  test('deposit auto-calculates for DAYS', async ({ page }) => {
    await page.goto(`/team/${teamId}/programs/create`);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('200');
    await page.locator('#courseDuration').clear();
    await page.locator('#courseDuration').fill('5');

    // Change unit to DAYS
    await page.locator('#courseDurationUnit').click();
    await page.getByRole('option', { name: 'Days' }).click();

    // 200 * 5 = 1,000
    await expect(
      page.getByText('Auto-calculated minimum: ₹1,000'),
    ).toBeVisible();
  });

  test('duplicate program name shows error', async ({ page }) => {
    await page.goto(`/team/${teamId}/programs/create`);
    await page.locator('#name').fill(PROGRAM_NAME);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('100');
    await page.locator('button[type="submit"]').click();

    await expect(
      page.getByText(
        'A program with this name already exists in your team.',
      ),
    ).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Program Settings', () => {
  test('settings page loads with current values', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/settings`);
    await expect(page.locator('#penaltyAmount')).toBeVisible();
    await expect(page.locator('#cutoffTime')).toBeVisible();
  });

  test('update penalty in settings', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/settings`);
    await page.locator('#penaltyAmount').clear();
    await page.locator('#penaltyAmount').fill('200');
    // Clear deposit so server auto-calculates new minimum based on updated penalty.
    // Without this, old deposit (₹3,100) < new minimum (₹6,200) → server rejects.
    await page.locator('#depositAmount').clear();
    await page.locator('button[type="submit"]').click();

    // Wait for success message
    await expect(
      page.getByText('Settings updated successfully.'),
    ).toBeVisible({ timeout: 10000 });

    // Verify the value persisted after reload
    await page.reload();
    await expect(page.locator('#penaltyAmount')).toHaveValue('200');
  });

  test('toggle weekend holidays in settings', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/settings`);

    // Toggle Saturday holiday on
    const saturdaySwitch = page.locator('#saturdayHoliday');
    await saturdaySwitch.click();
    // Clear deposit so server auto-calculates (previous test changed penalty to 200,
    // so minDeposit is now ₹6,200 but the stored deposit from that test was auto-calc'd
    // as empty → server used minDeposit. On reload, deposit shows ₹6,200 which is valid.
    // But to be safe, clear it so the server always auto-calculates.)
    await page.locator('#depositAmount').clear();
    await page.locator('button[type="submit"]').click();

    await expect(
      page.getByText('Settings updated successfully.'),
    ).toBeVisible({ timeout: 10000 });

    // Verify it persisted
    await page.reload();
    await expect(page.locator('#saturdayHoliday')).toBeChecked();
  });

  test('program name and duration are not editable in settings', async ({
    page,
  }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, PROGRAM_NAME);
    if (!programId) throw new Error('Program not found');

    await page.goto(`/team/programs/${programId}/settings`);

    // Name and duration fields should not be present as editable inputs
    await expect(page.locator('input#name')).not.toBeVisible();
    await expect(page.locator('input#courseDuration')).not.toBeVisible();
  });
});
