const { test, expect } = require('@playwright/test');
const {
  SLOT_BUTTON,
  bookFirstSlotViaApi,
  chooseFirstSlot,
  createBookableType,
  registerViaUi,
  unique,
  uniqueEmail,
  watchPage,
} = require('../support/helpers');

test.describe('appointments', () => {
  test('an applicant can book, reschedule, and cancel', async ({ page }) => {
    watchPage(page, 'applicant');
    const type = await createBookableType(`E2E Interview ${unique()}`);
    await registerViaUi(page, { fullName: 'Booking Tester', email: uniqueEmail('booking') });

    // Book.
    await page.goto('/app/appointments/new');
    await chooseFirstSlot(page, type.title);
    await page.getByRole('button', { name: 'Book this appointment' }).click();

    await expect(page.getByText('Your appointment is booked')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: type.title })).toBeVisible();

    // Reschedule.
    await page.getByRole('button', { name: 'Reschedule' }).click();
    const reschedule = page.getByRole('dialog', { name: 'Reschedule appointment' });
    await expect(reschedule).toBeVisible();
    await reschedule.getByRole('button', { name: SLOT_BUTTON }).first().click();
    await reschedule.getByRole('button', { name: 'Move appointment' }).click();
    await expect(reschedule).toBeHidden();
    await expect(page.getByText('Rescheduled', { exact: true })).toBeVisible();

    // Cancel.
    await page.getByRole('button', { name: 'Cancel appointment' }).click();
    const cancel = page.getByRole('dialog', { name: 'Cancel appointment' });
    await cancel.getByLabel('Reason (optional)').fill('Plans changed');
    await cancel.getByRole('button', { name: 'Cancel appointment' }).click();
    await expect(cancel).toBeHidden();

    await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reschedule' })).toHaveCount(0);
  });

  test('when someone else takes the time first, the person is told clearly', async ({ page }) => {
    watchPage(page, 'applicant');
    const type = await createBookableType(`E2E Race ${unique()}`);
    await registerViaUi(page, { fullName: 'Second Booker', email: uniqueEmail('late') });

    // This person chooses the earliest time but hesitates before confirming.
    await page.goto('/app/appointments/new');
    await chooseFirstSlot(page, type.title);
    await expect(page.getByRole('button', { name: 'Book this appointment' })).toBeVisible();

    // Meanwhile somebody else books that exact time.
    await bookFirstSlotViaApi(type.id);

    await page.getByRole('button', { name: 'Book this appointment' }).click();

    await expect(page.getByRole('alert')).toContainText('just taken');
    await expect(page).toHaveURL(/\/app\/appointments\/new$/);
    // The choice was cleared, so nothing can be confirmed by accident.
    await expect(page.getByRole('button', { name: 'Book this appointment' })).toHaveCount(0);
  });
});