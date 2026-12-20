const fs = require('fs');
const path = require('path');
const { test: setup, expect } = require('@playwright/test');
const { ACCOUNTS, API_URL, DEMO_PASSWORD, STATE } = require('../support/config');

// Signs in once per seeded role and saves the session, so later tests start signed in.
setup('sign in as each seeded role', async ({ playwright }) => {
  fs.mkdirSync(path.dirname(STATE.admin), { recursive: true });

  for (const [role, email] of Object.entries(ACCOUNTS)) {
    const context = await playwright.request.newContext({ baseURL: API_URL });
    const res = await context.post('/api/auth/login', { data: { email, password: DEMO_PASSWORD } });
    expect(
      res.ok(),
      `Signing in as ${email} failed (${res.status()}). Is the database seeded? Run "npm run db:seed" in the backend folder.`,
    ).toBeTruthy();
    await context.storageState({ path: STATE[role] });
    await context.dispose();
  }
});