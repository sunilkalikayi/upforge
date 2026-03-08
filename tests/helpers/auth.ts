import { Page } from '@playwright/test';

/**
 * Fill the login form, submit, and wait for navigation to dashboard.
 *
 * How login works in this app:
 * - LoginForm calls signIn('credentials', { redirect: false })
 * - On success: router.refresh() — this does NOT always cause a URL change
 * - Middleware then redirects based on role on the next navigation
 *
 * Strategy:
 * 1. Submit the form
 * 2. Race: URL changes (middleware redirect fired) vs error message appears
 * 3. If neither within 8s, login succeeded but redirect didn't fire — force navigate to /
 */
export async function loginViaUI(
  page: Page,
  email: string,
  password: string,
) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('button[type="submit"]').click();

  const result = await Promise.race([
    page
      .waitForURL((url) => !url.pathname.startsWith('/login'), {
        timeout: 8000,
      })
      .then(() => 'navigated' as const),
    page
      .getByText('Invalid email or password.')
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => 'error' as const),
  ]).catch(() => 'timeout' as const);

  if (result === 'navigated' || result === 'error') return;

  // Login succeeded but router.refresh() didn't trigger a middleware redirect.
  // Manually navigate to / so middleware redirects to the role dashboard.
  await page.goto('/');
  await page.waitForURL(
    (url) => {
      const p = url.pathname;
      return p !== '/' && !p.startsWith('/login') && !p.startsWith('/signup');
    },
    { timeout: 10000 },
  );
}

/** Fill the signup form and submit */
export async function signupViaUI(
  page: Page,
  name: string,
  email: string,
  password: string,
) {
  await page.goto('/signup');
  await page.locator('#name').fill(name);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('#confirmPassword').fill(password);
  await page.locator('button[type="submit"]').click();
}

/** Accept the currently-open ConfirmDialog (AlertDialog) by clicking its confirm button */
export async function acceptConfirmDialog(page: Page) {
  const dialog = page.getByRole('alertdialog');
  await dialog.waitFor({ state: 'visible', timeout: 5000 });
  await dialog.getByRole('button', { name: /confirm|remove|unenroll|delete|mark all absent/i }).click();
}
