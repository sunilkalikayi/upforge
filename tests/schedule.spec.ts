import { test, expect } from '@playwright/test';
import { getProgramId, getTeamId, cleanupSchedules } from './helpers/db';
import { acceptConfirmDialog } from './helpers/auth';
import { ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME } from './helpers/constants';

// Uses TEAM_ADMIN storageState (set by setup project via config)

let programId: string;
let teamId: string;

/** Build a YYYY-MM string N months from now */
function futureMonth(n: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Schedule page URL for a given month offset */
function scheduleUrl(offset: number) {
  return `/team/programs/${programId}/schedule?month=${futureMonth(offset)}`;
}

/** Locator for the main Dialog (not Popover which also has role="dialog") */
function dialogLocator(page: import('@playwright/test').Page) {
  return page.getByRole('dialog', { name: /schedule entry/i });
}

test.beforeAll(async () => {
  const id = await getProgramId(ADMIN_TEAM_NAME, ADMIN_PROGRAM_NAME);
  if (!id) throw new Error('Program not found for schedule tests');
  programId = id;
  const tid = await getTeamId(ADMIN_TEAM_NAME);
  if (!tid) throw new Error('Team not found for schedule tests');
  teamId = tid;
  await cleanupSchedules(programId);
});

test.afterAll(async () => {
  if (programId) {
    await cleanupSchedules(programId);
  }
});

/**
 * Helper: open Add Schedule dialog, pick a date N months ahead (first available day),
 * fill fields, and submit.
 */
async function addEntry(
  page: import('@playwright/test').Page,
  opts: {
    calendarForwardClicks: number;
    title: string;
    description?: string;
    items?: string[];
  },
) {
  await page.getByRole('button', { name: /add schedule/i }).click();

  const dialog = dialogLocator(page);
  await expect(dialog).toBeVisible();

  // Open calendar popover
  await dialog.getByRole('button', { name: /pick a date/i }).click();

  // Navigate calendar forward
  for (let i = 0; i < opts.calendarForwardClicks; i++) {
    await page.locator('.rdp-button_next').click();
  }

  // Click first enabled day
  await page
    .locator('[data-slot="calendar"] td:not([data-disabled]):not([data-outside]) button')
    .first()
    .click();

  // Close Radix Popover (it stays open after date selection)
  await page.keyboard.press('Escape');

  // Verify dialog is still open after closing popover
  await expect(dialog).toBeVisible();

  // Fill title
  await dialog.locator('#schedule-title').fill(opts.title);

  // Fill description
  if (opts.description) {
    await dialog.locator('#schedule-desc').fill(opts.description);
  }

  // Add items
  if (opts.items) {
    for (let i = 0; i < opts.items.length; i++) {
      await dialog.getByRole('button', { name: /add item/i }).click();
      await dialog
        .locator('input[placeholder="Item title"]')
        .nth(i)
        .fill(opts.items[i]);
    }
  }

  // Submit
  await dialog.locator('button[type="submit"]').click();

  // Wait for dialog to close (success) or error message
  await expect(dialog).not.toBeVisible({ timeout: 10000 });
}

test.describe('Schedule Management', () => {
  test('schedule page loads with empty state', async ({ page }) => {
    await page.goto(scheduleUrl(0));

    await expect(
      page.getByRole('heading', { name: /schedule/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/no schedule entries for this month/i),
    ).toBeVisible();
  });

  test('add entry with title only', async ({ page }) => {
    await page.goto(scheduleUrl(0));

    await addEntry(page, {
      calendarForwardClicks: 1,
      title: 'Title Only Entry',
    });

    // Navigate to the month where the entry was created (1 month ahead)
    await page.goto(scheduleUrl(1));

    await expect(page.getByText('Title Only Entry')).toBeVisible();
  });

  test('add entry with title, description, and items', async ({ page }) => {
    await page.goto(scheduleUrl(0));

    // Add entry 2 months ahead to avoid duplicate date with previous test
    await addEntry(page, {
      calendarForwardClicks: 2,
      title: 'Full Entry Test',
      description: 'This is a detailed session plan.',
      items: ['First Topic', 'Second Topic'],
    });

    // Navigate to that month
    await page.goto(scheduleUrl(2));

    await expect(page.getByText('Full Entry Test')).toBeVisible();
    await expect(
      page.getByText('This is a detailed session plan.'),
    ).toBeVisible();
    await expect(page.getByText('First Topic')).toBeVisible();
    await expect(page.getByText('Second Topic')).toBeVisible();
  });

  test('edit entry changes title and adds item', async ({ page }) => {
    // Go to the month with "Title Only Entry"
    await page.goto(scheduleUrl(1));
    await expect(page.getByText('Title Only Entry')).toBeVisible();

    // Click the edit button — first icon button in the card header actions
    const card = page.locator('[data-slot="card"]').filter({
      hasText: 'Title Only Entry',
    });
    await card.locator('[data-slot="card-header"] button').first().click();

    // Wait for edit dialog
    const dialog = dialogLocator(page);
    await expect(dialog).toBeVisible();

    // Clear and update title
    const titleInput = dialog.locator('input[type="text"]').first();
    await titleInput.clear();
    await titleInput.fill('Updated Title Entry');

    // Add an item
    await dialog.getByRole('button', { name: /add item/i }).click();
    await dialog
      .locator('input[placeholder="Item title"]')
      .first()
      .fill('New Item Added');

    // Submit
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).not.toBeVisible({ timeout: 10000 });

    // Reload and verify
    await page.goto(scheduleUrl(1));

    await expect(page.getByText('Updated Title Entry')).toBeVisible();
    await expect(page.getByText('New Item Added')).toBeVisible();
  });

  test('delete entry with confirmation', async ({ page }) => {
    await page.goto(scheduleUrl(1));
    await expect(page.getByText('Updated Title Entry')).toBeVisible();

    // Click the delete button — second icon button in card header actions
    const card = page.locator('[data-slot="card"]').filter({
      hasText: 'Updated Title Entry',
    });
    await card.locator('[data-slot="card-header"] button').nth(1).click();

    // Accept the confirmation dialog
    await acceptConfirmDialog(page);

    // Wait for entry to disappear
    await expect(page.getByText('Updated Title Entry')).not.toBeVisible({
      timeout: 10000,
    });
  });

  test('duplicate date shows error', async ({ page }) => {
    // Go to the month with "Full Entry Test" (2 months ahead)
    await page.goto(scheduleUrl(2));
    await expect(page.getByText('Full Entry Test')).toBeVisible();

    // Try to add another entry for the same date (same calendarForwardClicks)
    await page.getByRole('button', { name: /add schedule/i }).click();
    const dialog = dialogLocator(page);
    await expect(dialog).toBeVisible();

    // Open calendar and select the same date
    await dialog.getByRole('button', { name: /pick a date/i }).click();

    // Navigate 2 months ahead (same as original entry)
    await page.locator('.rdp-button_next').click();
    await page.locator('.rdp-button_next').click();

    // Click first enabled day (same day as before)
    await page
      .locator('[data-slot="calendar"] td:not([data-disabled]):not([data-outside]) button')
      .first()
      .click();
    await page.keyboard.press('Escape');

    await dialog.locator('#schedule-title').fill('Duplicate Date Entry');
    await dialog.locator('button[type="submit"]').click();

    // Should see the duplicate date error
    await expect(
      dialog.getByText(/already exists for this date/i),
    ).toBeVisible();
  });

  test('dashboard shows schedule link', async ({ page }) => {
    await page.goto(`/team/${teamId}`);

    // Schedule is now inside the DropdownMenu on the program card
    const card = page.locator('[data-slot="card"]').filter({
      hasText: ADMIN_PROGRAM_NAME,
    });
    await card.getByRole('button', { name: 'More actions' }).click();

    // Click Schedule in the dropdown menu
    const scheduleLink = page.getByRole('menuitem', { name: /schedule/i });
    await expect(scheduleLink).toBeVisible();
    await scheduleLink.click();
    await expect(page).toHaveURL(/\/team\/programs\/.*\/schedule/);
  });
});
