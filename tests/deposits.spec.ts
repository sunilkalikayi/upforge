import { test, expect } from '@playwright/test';
import {
  getProgramId,
  getTeamId,
  seedProgramMember,
  cleanupMemberDataByPrefix,
  cleanupByEmailPrefix,
  seedDebitTransaction,
  getProgramDepositAmount,
} from './helpers/db';
import {
  ADMIN_TEAM_NAME,
  ADMIN_PROGRAM_NAME,
  DEPOSITS_PREFIX,
  TEST_PASSWORD,
} from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

let programId: string;
let teamId: string;
let depositAmount: number;
let member1PmId: string;
let member2PmId: string;
const MEMBER_1_EMAIL = `${DEPOSITS_PREFIX}member1@test.com`;
const MEMBER_2_EMAIL = `${DEPOSITS_PREFIX}member2@test.com`;

test.beforeAll(async () => {
  const id = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
  if (!id) throw new Error('Program not found for deposits tests');
  programId = id;
  const tid = await getTeamId(ADMIN_TEAM_NAME);
  if (!tid) throw new Error('Team not found for deposits tests');
  teamId = tid;

  depositAmount = await getProgramDepositAmount(programId);

  // Clean up any leftover data (prefix-targeted to avoid cross-spec interference)
  await cleanupByEmailPrefix(DEPOSITS_PREFIX);
  await cleanupMemberDataByPrefix(programId, DEPOSITS_PREFIX);

  // Seed 2 members into the program
  const m1 = await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Dep Member One',
    MEMBER_1_EMAIL,
    TEST_PASSWORD,
  );
  member1PmId = m1.programMemberId;

  const m2 = await seedProgramMember(
    ADMIN_TEAM_NAME,
    ADMIN_PROGRAM_NAME,
    'Dep Member Two',
    MEMBER_2_EMAIL,
    TEST_PASSWORD,
  );
  member2PmId = m2.programMemberId;
});

test.afterAll(async () => {
  if (programId) {
    await cleanupMemberDataByPrefix(programId, DEPOSITS_PREFIX);
  }
  await cleanupByEmailPrefix(DEPOSITS_PREFIX);
});

test.describe('Deposit & Penalty System', () => {
  test('deposits page shows member financial summary', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/deposits`);

    // Should show program heading with "Deposits"
    await expect(
      page.getByRole('heading', { name: /deposits/i }),
    ).toBeVisible();

    // Should show our 2 members
    await expect(page.getByText('Dep Member One')).toBeVisible();
    await expect(page.getByText('Dep Member Two')).toBeVisible();

    // Should show Add Credit buttons
    const addCreditButtons = page.getByRole('button', { name: /add credit/i });
    await expect(addCreditButtons.first()).toBeVisible();
  });

  test('program-level totals display correctly', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/deposits`);

    // Should show Total Required, Total Received, Total Pending summary cards
    await expect(page.getByText('Total Required')).toBeVisible();
    await expect(page.getByText('Total Received')).toBeVisible();
    await expect(page.getByText('Total Pending')).toBeVisible();
  });

  test('add credit via dialog updates balance', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/deposits`);

    // Click Add Credit for Member One
    const row = page.locator('tr', { hasText: 'Dep Member One' });
    await row.getByRole('button', { name: /add credit/i }).click();

    // Fill the dialog form
    await page.locator('#credit-amount').fill('500');
    await page.locator('#credit-desc').fill('Cash payment');

    // Submit
    await page.getByRole('button', { name: /record credit/i }).click();

    await page.waitForTimeout(2000);
    await page.reload();

    // Balance should have increased — verify the member's received column shows ₹500.00
    const memberRow = page.locator('tr', { hasText: 'Dep Member One' });
    // Received is the 4th cell (index 3): Name, Email, Required, Received
    await expect(memberRow.locator('td').nth(3)).toHaveText('₹500.00');
  });

  test('transaction ledger shows transactions', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/ledger`);

    // Should show the credit we just added
    await expect(page.getByText('Cash payment')).toBeVisible();

    // Should show Credit badge
    await expect(page.getByText('Credit')).toBeVisible();
  });

  test('ledger color-codes debit and credit', async ({ page }) => {
    // First seed a debit transaction
    await seedDebitTransaction(member1PmId, 10000, 'Test absence penalty');

    await page.goto(`/team/programs/${programId}/ledger`);

    // Should show both Debit and Credit badges
    await expect(page.getByText('Debit').first()).toBeVisible();
    await expect(page.getByText('Credit').first()).toBeVisible();

    // Debit row should have the description
    await expect(page.getByText('Test absence penalty')).toBeVisible();
  });

  test('navigate from deposits to ledger', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/deposits`);

    await page.getByRole('link', { name: /transaction ledger/i }).click();

    await expect(page).toHaveURL(
      new RegExp(`/team/programs/${programId}/ledger`),
    );
  });

  test('navigate from ledger to deposits', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/ledger`);

    await page.getByRole('link', { name: /deposits/i }).click();

    await expect(page).toHaveURL(
      new RegExp(`/team/programs/${programId}/deposits`),
    );
  });

  test('filter ledger by type', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/ledger`);

    // Filter to DEBIT only
    await page.locator('button', { hasText: /all types/i }).click();
    await page.getByRole('option', { name: 'Debit' }).click();

    await page.waitForTimeout(1000);

    // URL should contain type=DEBIT
    expect(page.url()).toContain('type=DEBIT');
  });

  test('dashboard shows Deposits link for payment-active program', async ({
    page,
  }) => {
    await page.goto(`/team/${teamId}`);

    // Deposits is now inside the DropdownMenu on the program card
    // Find the program card and open its dropdown
    const card = page.locator('[data-slot="card"]').filter({
      hasText: ADMIN_PROGRAM_NAME,
    });
    await card.getByRole('button', { name: 'More actions' }).click();

    // Click Deposits in the dropdown menu
    const depositsLink = page.getByRole('menuitem', { name: /deposits/i });
    await expect(depositsLink).toBeVisible();
    await depositsLink.click();
    await expect(page).toHaveURL(/\/team\/programs\/.*\/deposits/);
  });
});
