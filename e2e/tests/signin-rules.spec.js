const { test, expect } = require('@playwright/test');
const { ACCOUNTS, DEMO_PASSWORD } = require('../support/config');
const { registerViaUi, signInViaUi, uniqueEmail } = require('../support/helpers');

test.describe('who can sign in where', () => {
  test('a staff account is turned away from the applicant page and works on the staff page', async ({ page }) => {
    await signInViaUi(page, ACCOUNTS.admin, DEMO_PASSWORD);
    await expect(page.getByRole('alert')).toContainText('This is a staff account');
    await expect(page).toHaveURL(/\/login$/);

    await signInViaUi(page, ACCOUNTS.admin, DEMO_PASSWORD, { staff: true });
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('an applicant is turned away from the staff page', async ({ page }) => {
    await signInViaUi(page, ACCOUNTS.applicant, DEMO_PASSWORD, { staff: true });
    await expect(page.getByRole('alert')).toContainText('This page is for staff accounts');
    await expect(page).toHaveURL(/\/staff$/);
  });

  test('someone who is still signed in is told so, and never silently signed in again', async ({ page }) => {
    await registerViaUi(page, { fullName: 'Still Here', email: uniqueEmail('still') });

    await page.goto('/');
    await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).click();

    await expect(page.getByRole('heading', { level: 1, name: /already signed in/i })).toBeVisible();
    await expect(page.getByLabel('Email address')).toHaveCount(0);
  });
});