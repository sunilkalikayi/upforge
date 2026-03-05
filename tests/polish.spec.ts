import { test, expect } from '@playwright/test';

test.describe('Landing page redirects', () => {
  test('unauthenticated user is redirected to /login', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();

    await page.goto('/');
    await page.waitForURL('**/login**');
    expect(page.url()).toContain('/login');

    await context.close();
  });

  test('Team Admin is redirected to /team', async ({ page }) => {
    // Default storageState is team-admin
    await page.goto('/');
    await page.waitForURL('**/team**');
    expect(page.url()).toContain('/team');
  });

  test('Super Admin is redirected to /admin', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: 'tests/.auth/super-admin.json',
    });
    const page = await context.newPage();

    await page.goto('/');
    await page.waitForURL('**/admin**');
    expect(page.url()).toContain('/admin');

    await context.close();
  });

  test('Member is redirected to /member', async ({ browser }) => {
    const context = await browser.newContext({
      storageState: 'tests/.auth/member.json',
    });
    const page = await context.newPage();

    await page.goto('/');
    await page.waitForURL('**/member**');
    expect(page.url()).toContain('/member');

    await context.close();
  });
});

test.describe('Security headers', () => {
  test('response includes security headers', async ({ page }) => {
    const response = await page.goto('/login');
    expect(response).not.toBeNull();

    const headers = response!.headers();
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});

test.describe('SEO routes', () => {
  test('robots.txt is accessible', async ({ page }) => {
    const response = await page.goto('/robots.txt');
    expect(response).not.toBeNull();
    expect(response!.status()).toBe(200);

    const body = await response!.text();
    expect(body).toContain('User-Agent');
  });

  test('sitemap.xml is accessible', async ({ page }) => {
    const response = await page.goto('/sitemap.xml');
    expect(response).not.toBeNull();
    expect(response!.status()).toBe(200);

    const body = await response!.text();
    expect(body).toContain('/login');
    expect(body).toContain('/signup');
  });
});
