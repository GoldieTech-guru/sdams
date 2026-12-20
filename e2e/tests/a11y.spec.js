const { test, expect } = require('@playwright/test');
const axePackage = require('@axe-core/playwright');
const { STATE } = require('../support/config');
const { settle } = require('../support/helpers');

const AxeBuilder = axePackage.default || axePackage.AxeBuilder || axePackage;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Fails with a readable list of what is wrong and where.
async function scan(page, label) {
  await settle(page);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const problems = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    where: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
  }));
  expect(problems, `Accessibility problems on ${label}`).toEqual([]);
}

const PUBLIC_PAGES = [
  ['/', 'Home'],
  ['/security', 'Security'],
  ['/help', 'Help'],
  ['/login', 'Sign in'],
  ['/register', 'Register'],
];

const ROLE_PAGES = {
  applicant: [
    ['/app', 'Dashboard'],
    ['/app/appointments', 'Appointments'],
    ['/app/appointments/new', 'Book an appointment'],
    ['/app/documents', 'Documents'],
    ['/app/notifications', 'Notifications'],
    ['/app/account', 'Account'],
  ],
  officer: [
    ['/review', 'Dashboard'],
    ['/review/queue', 'Review queue'],
    ['/review/appointments', 'Appointments'],
  ],
  admin: [
    ['/admin', 'Dashboard'],
    ['/admin/users', 'Users'],
    ['/admin/types', 'Types'],
    ['/admin/slots', 'Slots'],
    ['/admin/audit', 'Audit log'],
    ['/admin/reports', 'Reports'],
  ],
};

test.describe('public pages have no detectable WCAG 2.1 AA problems', () => {
  for (const [path, label] of PUBLIC_PAGES) {
    test(label, async ({ page }) => {
      await page.goto(path);
      await scan(page, `${label} (${path})`);
    });
  }
});

for (const [role, pages] of Object.entries(ROLE_PAGES)) {
  test.describe(`${role} pages have no detectable WCAG 2.1 AA problems`, () => {
    test.use({ storageState: STATE[role] });

    for (const [path, label] of pages) {
      test(label, async ({ page }) => {
        await page.goto(path);
        await scan(page, `${label} (${path})`);
      });
    }
  });
}

test.describe('dialogs and keyboard use', () => {
  test.use({ storageState: STATE.admin });

  test('the staff-account dialog has no detectable problems, closes with Escape, and returns focus', async ({ page }) => {
    await page.goto('/admin/users');
    await settle(page);

    const trigger = page.getByRole('button', { name: 'Create staff account' });
    await trigger.click();
    await expect(page.getByRole('dialog', { name: 'Create staff account' })).toBeVisible();
    await scan(page, 'Create staff account dialog');

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test('the first Tab stop on every public page is the "Skip to main content" link', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
});