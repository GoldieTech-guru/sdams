const { test, expect } = require('@playwright/test');
const { STATE } = require('../support/config');
const {
  STRONG_PASSWORD,
  lagosDateKey,
  newContext,
  signInViaUi,
  uniqueEmail,
  unique,
} = require('../support/helpers');

test.use({ storageState: STATE.admin });

test('the dashboard shows live numbers and a text alternative to the chart', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1, name: /Welcome, Demo/ })).toBeVisible();
  await expect(page.getByText('Documents waiting for review')).toBeVisible();
  await expect(page.getByRole('table', { name: /Appointments per day/ })).toBeAttached();
});

test('an admin can create a type, generate slots for it, and deactivate it', async ({ page }) => {
  const title = `E2E Admin Type ${unique()}`;

  await page.goto('/admin/types');
  await page.getByRole('button', { name: 'New type' }).click();
  const typeDialog = page.getByRole('dialog', { name: 'New appointment type' });
  await typeDialog.getByLabel('Title').fill(title);
  await typeDialog.getByLabel('Description').fill('Created by an automated test.');
  await typeDialog.getByRole('button', { name: 'Create type' }).click();
  await expect(typeDialog).toBeHidden();
  await expect(page.getByRole('cell', { name: new RegExp(title) })).toBeVisible();

  await page.goto('/admin/slots');
  await page.getByRole('button', { name: 'Generate slots' }).click();
  const generate = page.getByRole('dialog', { name: 'Generate slots' });
  await generate.getByLabel('Appointment type').selectOption({ label: `${title} (30 min)` });
  await generate.getByLabel('From').fill(lagosDateKey(3));
  await generate.getByLabel('To').fill(lagosDateKey(9));
  await generate.getByRole('button', { name: 'Generate slots' }).click();
  await expect(page.getByText(/\d+ slots created/)).toBeVisible();

  await page.getByLabel('Type', { exact: true }).selectOption({ label: title });
  await expect(page.getByRole('table', { name: 'Slots' })).toBeVisible();
  await expect(page.getByRole('cell', { name: title }).first()).toBeVisible();

  await page.goto('/admin/types');
  const row = page.getByRole('row', { name: new RegExp(title) });
  await row.getByRole('button', { name: 'Deactivate' }).click();
  await expect(row).toContainText('Inactive');
});

test('an admin can create a staff account, that person can sign in, and it can be deactivated', async ({
  page,
  browser,
}) => {
  const email = uniqueEmail('officer');

  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Create staff account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create staff account' });
  await dialog.getByLabel('Full name').fill('E2E Officer');
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Temporary password', { exact: true }).fill(STRONG_PASSWORD);
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Account created')).toBeVisible();

  // The new officer signs in on another device.
  const officerContext = await newContext(browser);
  const officer = await officerContext.newPage();
  await signInViaUi(officer, email, STRONG_PASSWORD, { staff: true });  await expect(officer).toHaveURL(/\/review$/);

  // The admin deactivates the account.
  await page.getByLabel('Search name or email').fill(email);
  const row = page.getByRole('row', { name: new RegExp(email) });
  await row.getByRole('button', { name: 'Deactivate' }).click();
  await expect(row).toContainText('Deactivated');

  // Their open session stops working, and they cannot sign in again.
  await officer.reload();
  await expect(officer).toHaveURL(/\/login$/);
  await signInViaUi(officer, email, STRONG_PASSWORD);
  await expect(officer.getByRole('alert')).toContainText('deactivated');
  await officerContext.close();

  // The audit log recorded the creation.
  await page.goto('/admin/audit');
  await page.getByLabel('Action', { exact: true }).selectOption('USER_CREATED_BY_ADMIN');
  await expect(page.getByRole('table', { name: 'Audit log entries' })).toContainText('USER_CREATED_BY_ADMIN');
});

test('an admin can download both CSV reports', async ({ page }) => {
  await page.goto('/admin/reports');
  const buttons = page.getByRole('button', { name: 'Download CSV' });

  const [appointments] = await Promise.all([page.waitForEvent('download'), buttons.first().click()]);
  expect(appointments.suggestedFilename()).toMatch(/^appointments-\d{4}-\d{2}-\d{2}\.csv$/);

  const [documents] = await Promise.all([page.waitForEvent('download'), buttons.nth(1).click()]);
  expect(documents.suggestedFilename()).toMatch(/^documents-\d{4}-\d{2}-\d{2}\.csv$/);
});