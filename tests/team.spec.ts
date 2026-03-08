import { test, expect } from '@playwright/test';
import { cleanupByEmailPrefix } from './helpers/db';
import { signupViaUI, loginViaUI } from './helpers/auth';
import { TEAM_PREFIX, TEST_PASSWORD } from './helpers/constants';

// These tests run unauthenticated — test the full signup → team creation flow
test.use({ storageState: { cookies: [], origins: [] } });

const ADMIN1_EMAIL = `${TEAM_PREFIX}admin1@test.com`;
const ADMIN2_EMAIL = `${TEAM_PREFIX}admin2@test.com`;
const TEAM_NAME = 'E2E Team Alpha';

test.beforeAll(async () => {
  await cleanupByEmailPrefix(TEAM_PREFIX);
});

test.afterAll(async () => {
  await cleanupByEmailPrefix(TEAM_PREFIX);
});

test.describe('Team Creation', () => {
  test('new admin is redirected to /team when no team exists', async ({
    page,
  }) => {
    await signupViaUI(page, 'Team Admin 1', ADMIN1_EMAIL, TEST_PASSWORD);
    // Signup calls router.push('/team') on success — lands on team listing page
    await page.waitForURL('**/team**', { timeout: 15000 });
    expect(page.url()).toContain('/team');
  });

  test('create team with valid name redirects to /team', async ({ page }) => {
    await loginViaUI(page, ADMIN1_EMAIL, TEST_PASSWORD);

    // loginViaUI navigates to the role dashboard. For TEAM_ADMIN without a team,
    // /team redirects to /team/create. Navigate there explicitly.
    await page.goto('/team/create');
    await page.locator('#name').fill(TEAM_NAME);
    await page.locator('button[type="submit"]').click();

    // CreateTeamForm calls router.push('/team') on success
    await page.waitForURL((url) => url.pathname === '/team', {
      timeout: 10000,
    });
    await expect(page.getByText(TEAM_NAME)).toBeVisible();
  });

  test('create team with short name has minlength validation', async ({
    page,
  }) => {
    await signupViaUI(page, 'Team Admin 2', ADMIN2_EMAIL, TEST_PASSWORD);
    await page.waitForURL('**/team**', { timeout: 15000 });
    await page.goto('/team/create');

    const nameInput = page.locator('#name');
    await expect(nameInput).toHaveAttribute('minlength', '2');
  });

  test('create team with duplicate name shows error', async ({ page }) => {
    // Login as admin2 (no team yet)
    await loginViaUI(page, ADMIN2_EMAIL, TEST_PASSWORD);
    await page.goto('/team/create');

    await page.locator('#name').fill(TEAM_NAME);
    await page.locator('button[type="submit"]').click();

    await expect(
      page.getByText('A team with this name already exists.'),
    ).toBeVisible({ timeout: 10000 });
  });

  test('admin with team can still access /team/create', async ({
    page,
  }) => {
    await loginViaUI(page, ADMIN1_EMAIL, TEST_PASSWORD);
    // Admin1 already has a team. /team/create is still accessible for creating more teams.
    await page.goto('/team/create');

    // Should stay on /team/create and show the create form
    expect(page.url()).toContain('/team/create');
    await expect(page.getByText('Create your team')).toBeVisible({ timeout: 10000 });
  });
});
