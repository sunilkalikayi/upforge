import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('app loads and redirects to login', async ({ page }) => {
  await page.goto('/');
  await page.waitForURL('**/login**', { timeout: 5000 });
  await expect(page).toHaveTitle(/upforge/i);
});
