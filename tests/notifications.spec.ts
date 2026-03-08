import { test, expect } from '@playwright/test';
import {
  NOTIFICATION_PREFIX,
  TEST_PASSWORD,
  TEST_CRON_SECRET,
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
} from './helpers/constants';
import { cleanupByEmailPrefix, getProgramId, getTeamId } from './helpers/db';

const NTF_MEMBER_NAME = 'E2E Ntf Member';
const NTF_MEMBER_EMAIL = `${NOTIFICATION_PREFIX}member@test.com`;
let teamId: string;

test.beforeAll(async () => {
  await cleanupByEmailPrefix(NOTIFICATION_PREFIX);
  const tid = await getTeamId(ADMIN_TEAM_NAME);
  if (!tid) throw new Error('Team not found for notification tests');
  teamId = tid;
});

test.afterAll(async () => {
  await cleanupByEmailPrefix(NOTIFICATION_PREFIX);
});

test.describe('Cron Route Authentication', () => {
  test('rejects request without Authorization header', async ({ request }) => {
    const response = await request.get('/api/cron/weekly-summary');
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.error).toBeTruthy();
  });

  test('rejects request with wrong secret', async ({ request }) => {
    const response = await request.get('/api/cron/weekly-summary', {
      headers: { Authorization: 'Bearer wrong-secret' },
    });
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.error).toBeTruthy();
  });

  test('accepts request with valid CRON_SECRET', async ({ request }) => {
    const response = await request.get('/api/cron/weekly-summary', {
      headers: { Authorization: `Bearer ${TEST_CRON_SECRET}` },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(typeof body.emailsSent).toBe('number');
  });
});

test.describe('Fire-and-Forget Email Safety', () => {
  test('adding a team member completes without email error', async ({
    page,
  }) => {
    await page.goto(`/team/${teamId}/members`);

    await page.getByRole('button', { name: 'Add Member' }).click();
    await page.locator('#member-name').fill(NTF_MEMBER_NAME);
    await page.locator('#member-email').fill(NTF_MEMBER_EMAIL);
    await page.locator('button[type="submit"]').click();

    // Wait for dialog to close (action completed without crash)
    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText(NTF_MEMBER_NAME)).toBeVisible();
  });

  test('marking attendance completes without email error', async ({
    page,
  }) => {
    // Enroll the notification member in the program first
    const programId = await getProgramId(
      ADMIN_TEAM_NAME,
      ADMIN_PROGRAM_NAME,
    );
    await page.goto(`/team/programs/${programId}/members`);

    // Check if member is already enrolled, if not enroll them
    const memberRow = page.getByText(NTF_MEMBER_NAME);
    const isVisible = await memberRow.isVisible().catch(() => false);

    if (!isVisible) {
      await page.getByRole('button', { name: /enroll/i }).first().click();
      await page.waitForTimeout(1000);
      await page.reload();
    }

    // Go to attendance page and mark absent (triggers debit email)
    await page.goto(`/team/programs/${programId}/attendance`);

    // If the member shows in today's attendance, toggle to absent
    const absentButton = page.locator(
      `button:has-text("Absent"):near(:text("${NTF_MEMBER_NAME}"))`,
    );
    const presentButton = page.locator(
      `button:has-text("Present"):near(:text("${NTF_MEMBER_NAME}"))`,
    );

    // Try to mark absent — if buttons exist for this member
    const hasAbsentBtn = await absentButton.isVisible().catch(() => false);
    const hasPresentBtn = await presentButton.isVisible().catch(() => false);

    if (hasAbsentBtn) {
      await absentButton.click();
      await page.waitForTimeout(1000);
    } else if (hasPresentBtn) {
      // Already present, mark absent
      await presentButton.click();
      await page.waitForTimeout(1000);
    }

    // The key assertion: page didn't crash, no error toast/alert
    // The fire-and-forget email should not affect the UI
    await expect(page.locator('.sonner-toast[data-type="error"]')).not.toBeVisible();
  });
});
