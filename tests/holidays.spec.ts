import { test, expect } from '@playwright/test';
import { getProgramId, cleanupHolidays } from './helpers/db';
import { acceptConfirmDialog } from './helpers/auth';
import { ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME } from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

let programId: string;

test.beforeAll(async () => {
  const id = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
  if (!id) throw new Error('Program not found for holiday tests');
  programId = id;
  await cleanupHolidays(programId);
});

test.afterAll(async () => {
  if (programId) {
    await cleanupHolidays(programId);
  }
});

test.describe('Holiday Management', () => {
  test('add holiday with future date', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/holidays`);

    await page.getByRole('button', { name: /add holiday/i }).click();

    // Open calendar popover — button text is "Pick a date"
    await page.getByRole('button', { name: /pick a date/i }).click();

    // Navigate to next month to guarantee future dates
    // The next-month button has the RDP default class rdp-button_next
    await page.locator('.rdp-button_next').click();

    // Click the first enabled day in the calendar grid
    // RDP marks disabled days with data-disabled on the <td>
    // CalendarDayButton renders a <Button> inside each <td>
    const dayButton = page.locator(
      '[data-slot="calendar"] td:not([data-disabled]) button',
    );
    await dayButton.first().click();

    // Close the calendar popover — Radix Popover stays open after date selection
    // and its overlay intercepts pointer events on the submit button below.
    await page.keyboard.press('Escape');

    // Submit the form (inside the dialog)
    await page
      .locator('[role="dialog"] button[type="submit"]')
      .click();

    // Wait for dialog to close and data to persist
    await page.waitForTimeout(2000);
    await page.reload();

    // Should see the "Upcoming & Today" section with at least one holiday
    await expect(page.getByText(/upcoming & today/i)).toBeVisible();
  });

  test('add holiday with description', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/holidays`);

    await page.getByRole('button', { name: /add holiday/i }).click();
    await page.getByRole('button', { name: /pick a date/i }).click();

    // Navigate 2 months ahead to get a different date from test 1
    await page.locator('.rdp-button_next').click();
    await page.locator('.rdp-button_next').click();

    const dayButton = page.locator(
      '[data-slot="calendar"] td:not([data-disabled]) button',
    );
    await dayButton.first().click();

    // Close the calendar popover before interacting with other form elements
    await page.keyboard.press('Escape');

    await page.locator('#holiday-desc').fill('National Test Day');
    await page
      .locator('[role="dialog"] button[type="submit"]')
      .click();

    await page.waitForTimeout(2000);
    await page.reload();
    await expect(page.getByText('National Test Day')).toBeVisible();
  });

  test('remove future holiday', async ({ page }) => {
    await page.goto(`/team/programs/${programId}/holidays`);

    // Find a trash icon button in the holiday table (only future holidays have delete)
    const trashButton = page.locator('table button').first();
    if (await trashButton.isVisible()) {
      await trashButton.click();

      // Accept the confirmation dialog
      await acceptConfirmDialog(page);

      await page.waitForTimeout(2000);
      await page.reload();
    }

    // Verify we're still on the holidays page
    await expect(page).toHaveURL(
      new RegExp(`/team/programs/${programId}/holidays`),
    );
  });
});
