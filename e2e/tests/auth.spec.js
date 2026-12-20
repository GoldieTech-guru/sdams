const { test, expect } = require('@playwright/test');
const { ACCOUNTS, DEMO_PASSWORD, STATE } = require('../support/config');
const {
  STRONG_PASSWORD,
  newContext,
  registerViaUi,
  signInViaUi,
  uniqueEmail,
} = require('../support/helpers');

test.describe('registration and sessions', () => {
  test('a new applicant can register, survives a refresh, and can sign out', async ({ page }) => {
    await registerViaUi(page, { fullName: 'Ada Eze', email: uniqueEmail('register') });
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome, Ada' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome, Ada' })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/$/);
    // The header offers "Sign in" only once the session has really ended on the server.
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();

    await page.goto('/app');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('the session cookie is HttpOnly and nothing secret is kept in page storage', async ({ page, context }) => {
    await registerViaUi(page, { fullName: 'Cookie Check', email: uniqueEmail('cookie') });

    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name === 'sdams_session');
    expect(session).toBeDefined();
    expect(session.httpOnly).toBe(true);
    expect(session.sameSite).toBe('Lax');

    expect(await page.evaluate(() => document.cookie)).not.toContain('sdams_session');
    const stored = await page.evaluate(() =>
      JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }),
    );
    expect(stored).not.toMatch(/token|sdams_session|csrf|jwt/i);
  });

  test('registration explains problems before anything is sent', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter your full name.')).toBeVisible();
    await expect(page.getByText('Enter your email address.')).toBeVisible();

    await page.getByLabel('Full name').fill('Short Password');
    await page.getByLabel('Email address').fill(uniqueEmail('weak'));
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Use at least 12 characters.')).toBeVisible();
  });

  test('a wrong password shows one clear message and stays on the page', async ({ page }) => {
    await signInViaUi(page, ACCOUNTS.applicant, 'Not-The-Right-Passw0rd!');
    await expect(page.getByRole('alert')).toContainText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('signed-out visitors are sent to sign in, then back where they were headed', async ({ page }) => {
    await page.goto('/app/documents');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Email address').fill(ACCOUNTS.applicant);
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/app\/documents$/);
    await expect(page.getByRole('heading', { level: 1, name: 'My documents' })).toBeVisible();
  });
});

for (const [role, home] of [
  ['admin', '/admin'],
  ['officer', '/review'],
  ['applicant', '/app'],
]) {
  test.describe(`already signed in as ${role}`, () => {
    test.use({ storageState: STATE[role] });

    test('the sign-in page says so and offers the dashboard', async ({ page }) => {
      await page.goto('/login');
      await expect(page.getByRole('heading', { level: 1, name: /already signed in/i })).toBeVisible();

      await page.getByRole('link', { name: 'Continue to your dashboard' }).click();
      await expect(page).toHaveURL(new RegExp(`${home}$`));
    });
  });
}

test.describe('switching accounts', () => {
  test.use({ storageState: STATE.applicant });

  test('an applicant who opens the staff page can sign out and use the staff form', async ({ page }) => {
    await page.goto('/staff');
    await expect(page.getByRole('heading', { level: 1, name: /already signed in/i })).toBeVisible();

    await page.getByRole('button', { name: /sign out and use a different account/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Staff sign in' })).toBeVisible();

    await page.getByLabel('Email address').fill(ACCOUNTS.admin);
    await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/admin$/);
  });
});

for (const [role, path] of [
  ['applicant', '/admin'],
  ['applicant', '/review/queue'],
  ['officer', '/admin/users'],
]) {
  test.describe(`${role} visiting ${path}`, () => {
    test.use({ storageState: STATE[role] });

    test('is told they do not have access', async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: /have access/i })).toBeVisible();
    });
  });
}

test.describe('changing a password', () => {
  test('works, keeps this device signed in, signs out other devices, and replaces the old password', async ({
    page,
    browser,
  }) => {
    const email = uniqueEmail('password');
    const NEW = 'Brand-New-Passw0rd!2026';

    await registerViaUi(page, { fullName: 'Pass Word', email });

    // A second device signs in with the old password.
    const otherContext = await newContext(browser);
    const otherPage = await otherContext.newPage();
    await signInViaUi(otherPage, email, STRONG_PASSWORD);
    await expect(otherPage).toHaveURL(/\/app$/);

    await page.goto('/app/account');
    await page.getByLabel('Current password', { exact: true }).fill(STRONG_PASSWORD);
    await page.getByLabel('New password', { exact: true }).fill(NEW);
    await page.getByLabel('Confirm new password', { exact: true }).fill(NEW);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed')).toBeVisible();

    // This device carries on.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Account' })).toBeVisible();

    // The other device is signed out.
    await otherPage.reload();
    await expect(otherPage).toHaveURL(/\/login$/);

    // Old password fails, new one works.
    await signInViaUi(otherPage, email, STRONG_PASSWORD);
    await expect(otherPage.getByRole('alert')).toContainText('Invalid email or password.');
    await signInViaUi(otherPage, email, NEW);
    await expect(otherPage).toHaveURL(/\/app$/);

    await otherContext.close();
  });
});