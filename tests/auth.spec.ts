import { test, expect } from '@playwright/test';
import { cleanupByEmailPrefix, seedUser } from './helpers/db';
import { loginViaUI, signupViaUI } from './helpers/auth';
import { AUTH_PREFIX, TEST_PASSWORD } from './helpers/constants';

// These tests run unauthenticated
test.use({ storageState: { cookies: [], origins: [] } });

const VALID_EMAIL = `${AUTH_PREFIX}valid@test.com`;
const VALID_NAME = 'Auth Test User';

test.beforeAll(async () => {
  await cleanupByEmailPrefix(AUTH_PREFIX);
});

test.afterAll(async () => {
  await cleanupByEmailPrefix(AUTH_PREFIX);
});

test.describe('Sign Up', () => {
  test('valid credentials creates account and redirects to /team', async ({
    page,
  }) => {
    await signupViaUI(page, VALID_NAME, VALID_EMAIL, TEST_PASSWORD);
    // Signup calls router.push('/team') on success — lands on team listing page
    await page.waitForURL('**/team**', { timeout: 15000 });
    expect(page.url()).toContain('/team');
  });

  test('duplicate email shows error', async ({ page }) => {
    await signupViaUI(page, VALID_NAME, VALID_EMAIL, TEST_PASSWORD);
    await expect(
      page.getByText('An account with this email already exists.'),
    ).toBeVisible({ timeout: 5000 });
  });

  test('short name has minlength validation', async ({ page }) => {
    await page.goto('/signup');
    const nameInput = page.locator('#name');
    await expect(nameInput).toHaveAttribute('minlength', '2');
  });

  test('short password has minlength validation', async ({ page }) => {
    await page.goto('/signup');
    const pwInput = page.locator('#password');
    await expect(pwInput).toHaveAttribute('minlength', '8');
  });

  test('mismatched passwords shows error', async ({ page }) => {
    await page.goto('/signup');
    await page.locator('#name').fill('Test User');
    await page.locator('#email').fill(`${AUTH_PREFIX}mismatch@test.com`);
    await page.locator('#password').fill(TEST_PASSWORD);
    await page.locator('#confirmPassword').fill('DifferentPass1!');
    await page.locator('button[type="submit"]').click();
    await expect(
      page.getByText('Passwords do not match.'),
    ).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Login', () => {
  test('valid credentials redirects to dashboard', async ({ page }) => {
    await loginViaUI(page, VALID_EMAIL, TEST_PASSWORD);
    // VALID_EMAIL is a TEAM_ADMIN, so should be on /team
    expect(page.url()).toContain('/team');
  });

  test('invalid password shows error', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill(VALID_EMAIL);
    await page.locator('#password').fill('WrongPassword1!');
    await page.locator('button[type="submit"]').click();
    await expect(
      page.getByText('Invalid email or password.'),
    ).toBeVisible({ timeout: 5000 });
  });

  test('non-existent email shows error', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('nonexistent@nowhere.com');
    await page.locator('#password').fill(TEST_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await expect(
      page.getByText('Invalid email or password.'),
    ).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Logout', () => {
  test('clears session and redirects to /login', async ({ page }) => {
    await loginViaUI(page, VALID_EMAIL, TEST_PASSWORD);

    // LogoutButton: signOut({ callbackUrl: '/login' })
    await page.getByRole('button', { name: 'Logout' }).click();
    await page.waitForURL('**/login**', { timeout: 10000 });
    expect(page.url()).toContain('/login');
  });
});

test.describe('Role-based redirects after login', () => {
  test('TEAM_ADMIN redirects to /team', async ({ page }) => {
    await loginViaUI(page, VALID_EMAIL, TEST_PASSWORD);
    expect(page.url()).toContain('/team');
  });

  test('MEMBER redirects to /member', async ({ page }) => {
    const email = `${AUTH_PREFIX}member@test.com`;
    await seedUser('Auth Member', email, TEST_PASSWORD, 'MEMBER');
    await loginViaUI(page, email, TEST_PASSWORD);
    expect(page.url()).toContain('/member');
  });

  test('SUPER_ADMIN redirects to /admin', async ({ page }) => {
    const email = `${AUTH_PREFIX}superadmin@test.com`;
    await seedUser('Auth SuperAdmin', email, TEST_PASSWORD, 'SUPER_ADMIN');
    await loginViaUI(page, email, TEST_PASSWORD);
    expect(page.url()).toContain('/admin');
  });
});
