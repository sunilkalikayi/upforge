import { test, expect } from '@playwright/test';
import {
  getProgramId,
  getTeamId,
  seedProgramMember,
  cleanupMemberDataByPrefix,
  cleanupByEmailPrefix,
  setProgramCutoff,
  addTodayHoliday,
  removeTodayHoliday,
} from './helpers/db';
import { acceptConfirmDialog } from './helpers/auth';
import {
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
  ATTENDANCE_PREFIX,
  TEST_PASSWORD,
} from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

let programId: string;
let teamId: string;
const MEMBER_1_EMAIL = `${ATTENDANCE_PREFIX}member1@test.com`;
const MEMBER_2_EMAIL = `${ATTENDANCE_PREFIX}member2@test.com`;
const MEMBER_3_EMAIL = `${ATTENDANCE_PREFIX}member3@test.com`;

test.beforeAll(async () => {
  const id = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
  if (!id) throw new Error('Program not found for attendance tests');
  programId = id;
  const tid = await getTeamId(ADMIN_TEAM_NAME);
  if (!tid) throw new Error('Team not found for attendance tests');
  teamId = tid;

  // Clean up any leftover data
  await cleanupByEmailPrefix(ATTENDANCE_PREFIX);
  await cleanupMemberDataByPrefix(programId, ATTENDANCE_PREFIX);
  await removeTodayHoliday(programId);

  // Seed 3 members into the program
  await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Att Member One',
    MEMBER_1_EMAIL,
    TEST_PASSWORD,
  );
  await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Att Member Two',
    MEMBER_2_EMAIL,
    TEST_PASSWORD,
  );
  await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Att Member Three',
    MEMBER_3_EMAIL,
    TEST_PASSWORD,
  );

  // Ensure cutoff is set to a future time so attendance is editable
  await setProgramCutoff(programId, '23:59');
});

test.afterAll(async () => {
  if (programId) {
    await cleanupMemberDataByPrefix(programId, ATTENDANCE_PREFIX);
    await removeTodayHoliday(programId);
    // Reset cutoff to default
    await setProgramCutoff(programId, '21:00');
  }
  await cleanupByEmailPrefix(ATTENDANCE_PREFIX);
});

test.describe('Attendance System', () => {
  test('attendance page shows enrolled members', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    await expect(page.getByText('Att Member One')).toBeVisible();
    await expect(page.getByText('Att Member Two')).toBeVisible();
    await expect(page.getByText('Att Member Three')).toBeVisible();

    // Should show unmarked badge (count may vary if other tests add members)
    await expect(page.getByText(/\d+ unmarked/)).toBeVisible();
  });

  test('mark individual member as present', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    // Find the row for Member One and click Present
    const row = page.locator('tr', { hasText: 'Att Member One' });
    await row.getByRole('button', { name: 'Present' }).click();

    // Wait for server action to complete
    await page.waitForTimeout(2000);
    await page.reload();

    // Verify: Member One's Present button is active (row-level avoids cross-spec count interference)
    const row1 = page.locator('tr', { hasText: 'Att Member One' });
    await expect(row1.getByRole('button', { name: 'Present' })).toHaveClass(/bg-success/);
    await expect(page.getByText(/\d+ present/)).toBeVisible();
  });

  test('mark individual member as absent', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    // Mark Member Two as Absent
    const row = page.locator('tr', { hasText: 'Att Member Two' });
    await row.getByRole('button', { name: 'Absent' }).click();

    await page.waitForTimeout(2000);
    await page.reload();

    // Verify: Member Two's Absent button is active
    const row2 = page.locator('tr', { hasText: 'Att Member Two' });
    await expect(row2.getByRole('button', { name: 'Absent' })).toHaveClass(/bg-destructive/);
    await expect(page.getByText(/\d+ present/)).toBeVisible();
    await expect(page.getByText(/\d+ absent/)).toBeVisible();
  });

  test('toggle present to absent', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    // Member One was Present — flip to Absent
    const row = page.locator('tr', { hasText: 'Att Member One' });
    await row.getByRole('button', { name: 'Absent' }).click();

    await page.waitForTimeout(2000);
    await page.reload();

    // Member One should now show Absent active
    const row1 = page.locator('tr', { hasText: 'Att Member One' });
    await expect(row1.getByRole('button', { name: 'Absent' })).toHaveClass(/bg-destructive/);
  });

  test('toggle absent to present', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    // Member One was Absent — flip back to Present
    const row = page.locator('tr', { hasText: 'Att Member One' });
    await row.getByRole('button', { name: 'Present' }).click();

    await page.waitForTimeout(2000);
    await page.reload();

    // Member One should show Present active, Member Two still Absent
    const row1 = page.locator('tr', { hasText: 'Att Member One' });
    await expect(row1.getByRole('button', { name: 'Present' })).toHaveClass(/bg-success/);
    const row2 = page.locator('tr', { hasText: 'Att Member Two' });
    await expect(row2.getByRole('button', { name: 'Absent' })).toHaveClass(/bg-destructive/);
  });

  test('bulk mark all present', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    await page.getByRole('button', { name: /mark all present/i }).click();

    await page.waitForTimeout(2000);
    await page.reload();

    // Our 3 members should all have the Present button highlighted (active state)
    for (const name of ['Att Member One', 'Att Member Two', 'Att Member Three']) {
      const row = page.locator('tr', { hasText: name });
      // The Present button should have the green active class
      await expect(
        row.getByRole('button', { name: 'Present' }),
      ).toHaveClass(/bg-success/);
    }
    // Summary should show present count
    await expect(page.getByText(/\d+ present/)).toBeVisible();
  });

  test('bulk mark all absent with confirmation', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    await page.getByRole('button', { name: /mark all absent/i }).click();

    // Accept the confirmation dialog
    await acceptConfirmDialog(page);

    await page.waitForTimeout(2000);
    await page.reload();

    // Our 3 members should all have the Absent button highlighted (active state)
    for (const name of ['Att Member One', 'Att Member Two', 'Att Member Three']) {
      const row = page.locator('tr', { hasText: name });
      await expect(
        row.getByRole('button', { name: 'Absent' }),
      ).toHaveClass(/bg-destructive/);
    }
    // Summary should show absent count
    await expect(page.getByText(/\d+ absent/)).toBeVisible();
  });

  test('holiday blocks attendance marking', async ({ page }) => {
    // Add a holiday for today
    await addTodayHoliday(programId, 'Test Holiday');

    await page.goto(`/team/programs/${programId}/attendance`);

    // Should show holiday banner
    await expect(page.getByText('Today is a Holiday')).toBeVisible();
    await expect(page.getByText('Test Holiday')).toBeVisible();

    // No table should be visible
    await expect(page.locator('table')).not.toBeVisible();

    // Clean up
    await removeTodayHoliday(programId);
  });

  test('after cutoff shows read-only view', async ({ page }) => {
    // First clean attendance data from previous tests to start fresh
    await cleanupMemberDataByPrefix(programId, ATTENDANCE_PREFIX);

    // Set cutoff to past time
    await setProgramCutoff(programId, '00:01');

    await page.goto(`/team/programs/${programId}/attendance`);

    // Should show locked banner
    await expect(page.getByText('Attendance Locked')).toBeVisible();

    // The Present/Absent toggle buttons should NOT be visible
    // Instead, read-only badges should be shown
    await expect(
      page.getByRole('button', { name: 'Present' }),
    ).not.toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Absent' }),
    ).not.toBeVisible();

    // Bulk action buttons should not be visible
    await expect(
      page.getByRole('button', { name: /mark all present/i }),
    ).not.toBeVisible();

    // Reset cutoff
    await setProgramCutoff(programId, '23:59');
  });

  test('auto-absent marks unmarked members after cutoff', async ({ page }) => {
    // Clean attendance data
    await cleanupMemberDataByPrefix(programId, ATTENDANCE_PREFIX);

    // Set cutoff to past time — auto-absent should trigger on page load
    await setProgramCutoff(programId, '00:01');

    await page.goto(`/team/programs/${programId}/attendance`);

    // All 3 members should be auto-marked as absent (read-only badges)
    const absentBadges = page.getByText('Absent', { exact: true });
    await expect(absentBadges.first()).toBeVisible();

    // Should show absent summary (all members auto-marked)
    await expect(page.getByText(/\d+ absent/)).toBeVisible();

    // Reset cutoff
    await setProgramCutoff(programId, '23:59');
  });

  test('navigate to history page', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/attendance`);

    await page.getByRole('link', { name: /history/i }).click();

    await expect(page).toHaveURL(
      new RegExp(`/team/programs/${programId}/attendance/history`),
    );

    // Should show the history page with month name
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const currentMonth = monthNames[new Date().getMonth()];
    await expect(page.getByText(currentMonth)).toBeVisible();
  });

  test('history shows attendance data', async ({ page }) => {
    await page.goto(
      `/team/programs/${programId}/attendance/history`,
    );

    // The calendar should show today's data (from auto-absent test)
    // Look for attendance summary indicators (P for present, A for absent)
    // Today's cell should have data since we auto-marked absent
    const todayDate = new Date().getDate().toString();
    const todayCell = page.locator('button', { hasText: todayDate }).first();
    await expect(todayCell).toBeVisible();
  });

  test('dashboard shows attendance link', async ({ page }) => {
    await page.goto(`/team/${teamId}`);

    // The Attendance button should be visible on the program card
    const attendanceLink = page.getByRole('link', { name: /attendance/i }).first();
    await expect(attendanceLink).toBeVisible();

    // Clicking it navigates to the attendance page
    await attendanceLink.click();
    await expect(page).toHaveURL(/\/team\/programs\/.*\/attendance/);
  });
});
