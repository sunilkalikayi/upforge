import { test, expect } from '@playwright/test';
import { cleanupByEmailPrefix, seedUser } from './helpers/db';
import { loginViaUI } from './helpers/auth';
import { ROUTE_PREFIX, TEST_PASSWORD } from './helpers/constants';

// These tests run unauthenticated by default
test.use({ storageState: { cookies: [], origins: [] } });

const ADMIN_EMAIL = `${ROUTE_PREFIX}admin@test.com`;
const MEMBER_EMAIL = `${ROUTE_PREFIX}member@test.com`;

test.beforeAll(async () => {
  await cleanupByEmailPrefix(ROUTE_PREFIX);
  await seedUser('Route Admin', ADMIN_EMAIL, TEST_PASSWORD, 'TEAM_ADMIN');
  await seedUser('Route Member', MEMBER_EMAIL, TEST_PASSWORD, 'MEMBER');
});

test.afterAll(async () => {
  await cleanupByEmailPrefix(ROUTE_PREFIX);
});

test.describe('Unauthenticated access', () => {
  test('visiting /team redirects to /login', async ({ page }) => {
    await page.goto('/team');
    await page.waitForURL('**/login**', { timeout: 5000 });
    expect(page.url()).toContain('/login');
  });

  test('visiting /admin redirects to /login', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL('**/login**', { timeout: 5000 });
    expect(page.url()).toContain('/login');
  });

  test('visiting /member redirects to /login', async ({ page }) => {
    await page.goto('/member');
    await page.waitForURL('**/login**', { timeout: 5000 });
    expect(page.url()).toContain('/login');
  });
});

test.describe('TEAM_ADMIN role restrictions', () => {
  test('cannot access /admin', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, TEST_PASSWORD);

    await page.goto('/admin');
    // Middleware should redirect TEAM_ADMIN back to /team
    await page.waitForURL((url) => url.pathname.startsWith('/team'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/team');
  });

  test('cannot access /member', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, TEST_PASSWORD);

    await page.goto('/member');
    await page.waitForURL((url) => url.pathname.startsWith('/team'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/team');
  });
});

test.describe('MEMBER role restrictions', () => {
  test('cannot access /team', async ({ page }) => {
    await loginViaUI(page, MEMBER_EMAIL, TEST_PASSWORD);

    await page.goto('/team');
    await page.waitForURL((url) => url.pathname.startsWith('/member'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/member');
  });

  test('cannot access /admin', async ({ page }) => {
    await loginViaUI(page, MEMBER_EMAIL, TEST_PASSWORD);

    await page.goto('/admin');
    await page.waitForURL((url) => url.pathname.startsWith('/member'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/member');
  });
});

test.describe('Logged-in users redirected from public routes', () => {
  test('TEAM_ADMIN visiting /login redirects to /team', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, TEST_PASSWORD);

    await page.goto('/login');
    await page.waitForURL((url) => url.pathname.startsWith('/team'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/team');
  });

  test('TEAM_ADMIN visiting /signup redirects to /team', async ({ page }) => {
    await loginViaUI(page, ADMIN_EMAIL, TEST_PASSWORD);

    await page.goto('/signup');
    await page.waitForURL((url) => url.pathname.startsWith('/team'), {
      timeout: 5000,
    });
    expect(page.url()).toContain('/team');
  });
});
