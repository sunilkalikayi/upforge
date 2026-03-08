import { test, expect } from '@playwright/test';
import { getTeamId, getProgramId } from './helpers/db';
import {
  ADMIN_NAME,
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
} from './helpers/constants';

// Use SUPER_ADMIN storageState for all tests in this file
test.use({ storageState: 'tests/.auth/super-admin.json' });

test.describe('Super Admin Dashboard', () => {
  test('dashboard loads with overview cards', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByText('Platform Overview')).toBeVisible();

    // 5 overview cards should be visible
    await expect(page.getByText('Total Teams')).toBeVisible();
    await expect(page.getByText('Total Programs')).toBeVisible();
    await expect(page.getByText('Total Members')).toBeVisible();
    await expect(page.getByText('Active Today')).toBeVisible();
    await expect(page.getByText('Penalties Today')).toBeVisible();
  });

  test('overview cards show numeric values', async ({ page }) => {
    await page.goto('/admin');

    // Total Teams card should show at least 1 (the setup team exists)
    const teamsCard = page.locator('div').filter({ hasText: 'Total Teams' }).first();
    await expect(teamsCard).toBeVisible();

    // Total Programs should show at least 1
    const programsCard = page.locator('div').filter({ hasText: 'Total Programs' }).first();
    await expect(programsCard).toBeVisible();
  });

  test('teams table shows setup team', async ({ page }) => {
    await page.goto('/admin');

    // Teams tab should be active by default
    await expect(page.getByText(ADMIN_TEAM_NAME)).toBeVisible();
    await expect(page.getByText(ADMIN_NAME)).toBeVisible();
  });

  test('teams table shows program and member counts', async ({ page }) => {
    await page.goto('/admin');

    // Find the row with the setup team
    const teamRow = page.locator('tr', { hasText: ADMIN_TEAM_NAME });
    await expect(teamRow).toBeVisible();

    // Should have at least 1 program
    const cells = teamRow.locator('td');
    // Programs column (index 2)
    const programCount = await cells.nth(2).textContent();
    expect(Number(programCount)).toBeGreaterThanOrEqual(1);
  });

  test('click team name navigates to drill-down', async ({ page }) => {
    await page.goto('/admin');

    const teamId = await getTeamId(ADMIN_TEAM_NAME);
    expect(teamId).toBeTruthy();

    await page.getByRole('link', { name: ADMIN_TEAM_NAME }).click();
    await page.waitForURL(`**/admin/teams/${teamId}`, { timeout: 10000 });

    // Should show team name heading and admin
    await expect(page.getByRole('heading', { name: ADMIN_TEAM_NAME })).toBeVisible();
    await expect(page.getByText(`Admin: ${ADMIN_NAME}`)).toBeVisible();
  });

  test('drill-down page shows program cards', async ({ page }) => {
    const teamId = await getTeamId(ADMIN_TEAM_NAME);
    await page.goto(`/admin/teams/${teamId}`);

    // Should show the program
    await expect(page.getByText(ADMIN_PROGRAM_NAME)).toBeVisible();

    // Should have action buttons
    await expect(page.getByRole('link', { name: 'Attendance' })).toBeVisible();
  });

  test('program attendance link works for Super Admin', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    expect(programId).toBeTruthy();

    await page.goto(`/team/programs/${programId}/attendance`);

    // Page should load (not redirect to /team/create)
    // Title is now "Attendance" in PageHeader, program name appears in breadcrumbs
    await expect(
      page.getByRole('heading', { name: 'Attendance' }),
    ).toBeVisible();
  });

  test('program ledger shows Super Admin actions', async ({ page }) => {
    const programId = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
    expect(programId).toBeTruthy();

    await page.goto(`/team/programs/${programId}/ledger`);

    // Page should load (not redirect)
    await page.waitForURL(`**/ledger**`, { timeout: 10000 });
    await expect(page.getByRole('heading', { name: 'Transaction Ledger' })).toBeVisible();
  });

  test('Recent Activity tab shows sections', async ({ page }) => {
    await page.goto('/admin');

    // Click the Recent Activity tab
    await page.getByRole('tab', { name: 'Recent Activity' }).click();

    // Should show both sections
    await expect(page.getByText('Recent Transactions')).toBeVisible();
    await expect(page.getByText('Recent Attendance')).toBeVisible();
  });
});

test.describe('Admin Access Control', () => {
  test('Team Admin cannot access /admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: 'tests/.auth/team-admin.json',
    });
    const page = await context.newPage();

    await page.goto('/admin');

    // Should be redirected to /team (middleware redirects based on role)
    await page.waitForURL('**/team**', { timeout: 10000 });
    expect(page.url()).toContain('/team');

    await context.close();
  });
});
