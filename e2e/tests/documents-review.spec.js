const { test, expect } = require('@playwright/test');
const { STATE } = require('../support/config');
const { PDF, newContext, registerViaUi, uniqueEmail } = require('../support/helpers');

test('upload, reject, replace, approve, notify, and audit, across three people', async ({ page, browser }) => {
  const NOTE = 'The scan is blurry. Please upload a clearer copy.';

  // 1. The applicant registers and uploads an identification document.
  await registerViaUi(page, { fullName: 'Dana Docs', email: uniqueEmail('docs') });
  await page.goto('/app/documents');
  await page.getByLabel('Document type').selectOption('IDENTIFICATION');
  await page.getByLabel('File', { exact: true }).setInputFiles(PDF);
  await page.getByRole('button', { name: 'Upload document' }).click();
  await expect(page.getByText('Uploaded. It is now waiting for review.')).toBeVisible();

  const link = page.getByRole('link', { name: /Identification document/ }).first();
  await expect(link).toBeVisible();
  const docId = (await link.getAttribute('href')).split('/').pop();

  // 2. The officer claims it, tries to reject without a reason, then rejects properly.
  const officerContext = await newContext(browser, STATE.officer);
  const officer = await officerContext.newPage();

  await officer.goto('/review/queue');
  await expect(officer.getByRole('heading', { level: 1, name: 'Review queue' })).toBeVisible();

  await officer.goto(`/review/documents/${docId}`);
  await expect(officer.getByRole('heading', { level: 1, name: 'Identification document' })).toBeVisible();
  await officer.getByRole('button', { name: 'Claim for review' }).click();
  await expect(officer.getByRole('button', { name: 'Release' })).toBeVisible();

  await officer.getByRole('radio', { name: /^Reject/ }).check();
  await officer.getByRole('button', { name: 'Review decision' }).click();
  await expect(officer.getByText(/Explain the decision/)).toBeVisible();

  await officer.getByLabel('Explanation for the applicant').fill(NOTE);
  await officer.getByRole('button', { name: 'Review decision' }).click();
  const confirm = officer.getByRole('dialog', { name: 'Confirm your decision' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(officer.getByText('Decision recorded')).toBeVisible();

  // 3. The applicant sees the feedback and uploads a replacement.
  await page.goto(`/app/documents/${docId}`);
  await expect(page.getByText('The reviewer asks you to fix this')).toBeVisible();
  await expect(page.getByText(NOTE).first()).toBeVisible();

  await page.getByLabel('File', { exact: true }).setInputFiles(PDF);
  await page.getByRole('button', { name: 'Upload replacement' }).click();
  await expect(page.getByText('Replacement uploaded')).toBeVisible();

  await page.getByRole('link', { name: 'See the newer version' }).click();
  await expect(page).not.toHaveURL(new RegExp(docId));
  await expect(page.getByText(/version 2/)).toBeVisible();
  const newId = page.url().split('/').pop();

  // 4. The officer approves the new version.
  await officer.goto(`/review/documents/${newId}`);
  await officer.getByRole('button', { name: 'Review decision' }).click();
  await officer.getByRole('dialog', { name: 'Confirm your decision' }).getByRole('button', { name: 'Confirm decision' }).click();
  await expect(officer.getByText('Decision recorded')).toBeVisible();

  // 5. The applicant sees "Approved" and has notifications waiting.
  await page.goto(`/app/documents/${newId}`);
  await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible();

  await expect(page.getByRole('link', { name: /Notifications, \d+ unread/ })).toBeVisible();
  await page.getByRole('link', { name: /Notifications/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('Document approved')).toBeVisible();
  await expect(page.getByText('Document rejected')).toBeVisible();

  await page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(page.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible();

  // 6. An administrator can see the decisions in the audit log.
  const adminContext = await newContext(browser, STATE.admin);
  const admin = await adminContext.newPage();
  await admin.goto('/admin/audit');
  await admin.getByLabel('Action', { exact: true }).selectOption('DOCUMENT_REVIEWED');
  const table = admin.getByRole('table', { name: 'Audit log entries' });
  await expect(table).toBeVisible();
  await expect(table).toContainText('DOCUMENT_REVIEWED');
  await expect(table).toContainText('Demo Verification Officer');

  await officerContext.close();
  await adminContext.close();
});