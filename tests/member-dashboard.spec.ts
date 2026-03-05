import { test, expect } from '@playwright/test';
import {
  getProgramId,
  seedProgramMember,
  seedAttendanceRecord,
  seedCreditTransaction,
  cleanupMemberDataByPrefix,
  cleanupByEmailPrefix,
} from './helpers/db';
import {
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
  MEMBER_DASH_PREFIX,
  SETUP_PREFIX,
  TEST_PASSWORD,
} from './helpers/constants';

// Override storageState to use the MEMBER session
test.use({ storageState: 'tests/.auth/member.json' });

const SETUP_MEMBER_EMAIL = `${SETUP_PREFIX}member@test.com`;

let programId: string;
let programMemberId: string;

// Dates for seeded attendance
function getDateStr(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test.beforeAll(async () => {
  const id = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
  if (!id) throw new Error('Program not found for member dashboard tests');
  programId = id;

  // Clean up any leftover data from previous runs
  await cleanupByEmailPrefix(MEMBER_DASH_PREFIX);
  await cleanupMemberDataByPrefix(programId, SETUP_PREFIX);

  // Enroll the setup member into the shared program
  const result = await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'E2E Member',
    SETUP_MEMBER_EMAIL,
    TEST_PASSWORD,
  );
  programMemberId = result.programMemberId;

  // Seed attendance records (within current month)
  await seedAttendanceRecord(programMemberId, getDateStr(1), 'PRESENT');
  await seedAttendanceRecord(programMemberId, getDateStr(2), 'PRESENT');
  await seedAttendanceRecord(programMemberId, getDateStr(3), 'ABSENT');

  // Seed a credit transaction
  await seedCreditTransaction(programMemberId, 50000, 'Test deposit payment');
});

test.afterAll(async () => {
  // Clean up seeded data
  await cleanupMemberDataByPrefix(programId, SETUP_PREFIX);
  // NOTE: We don't unenroll since other tests may also use the shared program.
  // cleanupMemberDataByPrefix only clears attendance + transactions + resets balances.
});

test('member dashboard shows program info', async ({ page }) => {
  await page.goto('/member');
  await expect(
    page.getByText(ADMIN_PROGRAM_NAME),
  ).toBeVisible();
  await expect(
    page.getByText(ADMIN_TEAM_NAME),
  ).toBeVisible();
});

test('today status section is visible', async ({ page }) => {
  await page.goto('/member');
  await expect(
    page.getByText("Today's Status"),
  ).toBeVisible();
  // Should show one of: Present, Absent, Not yet marked, Holiday
  const statusSection = page.locator('text=Today\'s Status').locator('..');
  await expect(statusSection).toBeVisible();
});

test('attendance stats show correct counts', async ({ page }) => {
  await page.goto('/member');
  // We seeded 2 present and 1 absent
  await expect(page.getByText('2 present')).toBeVisible();
  await expect(page.getByText('1 absent')).toBeVisible();
  await expect(page.getByText('67% attendance')).toBeVisible();
});

test('attendance calendar is rendered', async ({ page }) => {
  await page.goto('/member');
  // Calendar month name should be visible (e.g. "March 2026")
  const now = new Date();
  const monthName = now.toLocaleString('en-US', { month: 'long' });
  await expect(page.getByText(`${monthName} ${now.getFullYear()}`)).toBeVisible();
  // Day header row should have weekday abbreviations
  await expect(page.getByText('Mon')).toBeVisible();
  await expect(page.getByText('Tue')).toBeVisible();
});

test('financial summary shows deposit info', async ({ page }) => {
  await page.goto('/member');
  // Program has deposit > 0, so financial section should show
  await expect(page.getByText('Deposit Required')).toBeVisible();
  await expect(page.getByText('Deposit Received')).toBeVisible();
  await expect(page.getByText('Current Balance')).toBeVisible();
});

test('transaction history shows records', async ({ page }) => {
  await page.goto('/member');
  await expect(page.getByText('Transaction History')).toBeVisible();
  // Should show the seeded credit transaction
  await expect(page.getByText('Test deposit payment')).toBeVisible();
});

test('calendar month navigation works', async ({ page }) => {
  await page.goto('/member');

  // The previous month button is the first icon button with ChevronLeft
  // It's an outline button with size="icon" — find it by its SVG content
  const prevButton = page.locator('button:has(svg.lucide-chevron-left)');
  await expect(prevButton).toBeVisible();
  await prevButton.click();

  // URL should update with month parameter
  await page.waitForURL(/month=/);
  expect(page.url()).toContain('month=');
});

test('empty state for unenrolled member', async ({ browser }) => {
  // Create a fresh member with no active enrollments
  const freshEmail = `${MEMBER_DASH_PREFIX}fresh@test.com`;
  await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Fresh Member',
    freshEmail,
    TEST_PASSWORD,
  );

  // Deactivate so they have no active enrollments
  const { getTestDb } = await import('./helpers/db');
  const sql = getTestDb();
  try {
    await sql`
      UPDATE program_members SET is_active = false
      WHERE id IN (
        SELECT pm.id FROM program_members pm
        JOIN team_members tm ON pm.team_member_id = tm.id
        JOIN users u ON tm.user_id = u.id
        WHERE u.email = ${freshEmail}
      )
    `;
    await sql`
      UPDATE team_members SET is_active = false
      WHERE user_id IN (
        SELECT id FROM users WHERE email = ${freshEmail}
      )
    `;
  } finally {
    await sql.end();
  }

  // Use a fresh browser context with empty storageState to login as this member
  const freshContext = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  });
  const newPage = await freshContext.newPage();

  await newPage.goto('/login');
  await newPage.locator('#email').fill(freshEmail);
  await newPage.locator('#password').fill(TEST_PASSWORD);
  await newPage.locator('button[type="submit"]').click();

  // Wait for navigation to member dashboard
  await newPage.waitForURL('**/member**', { timeout: 10000 }).catch(async () => {
    await newPage.goto('/member');
  });

  // Should see empty state
  await expect(
    newPage.getByText('not enrolled in any programs'),
  ).toBeVisible({ timeout: 10000 });

  await newPage.close();
  await freshContext.close();
});
