const { test, expect, request } = require('@playwright/test');
const { API_URL, STATE } = require('../support/config');
const { STRONG_PASSWORD, newContext, uniqueEmail } = require('../support/helpers');

test('a hostile name is displayed as text and never runs as code', async ({ browser }) => {
  const hostileName = '<img src=x onerror="window.__xss = 1">';
  const email = uniqueEmail('xss');

  const api = await request.newContext({ baseURL: API_URL });
  const registered = await api.post('/api/auth/register', {
    data: { fullName: hostileName, email, password: STRONG_PASSWORD },
  });
  expect(registered.ok()).toBeTruthy();
  await api.dispose();

  const context = await newContext(browser, STATE.admin);
  const page = await context.newPage();
  const dialogs = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    dialog.dismiss();
  });

  await page.goto('/admin/users');
  await page.getByLabel('Search name or email').fill(email);
  await expect(page.getByRole('cell', { name: new RegExp(email) })).toBeVisible();
  await expect(page.getByText(hostileName)).toBeVisible();

  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  expect(await page.locator('table img').count()).toBe(0);
  expect(dialogs).toEqual([]);
  await context.close();
});

test('the API sends hardening headers and does not advertise its framework', async () => {
  const api = await request.newContext();
  const res = await api.get(`${API_URL}/api/health`);
  const headers = res.headers();

  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  await api.dispose();
});

test('protected API routes refuse anonymous requests', async () => {
  const api = await request.newContext();
  for (const path of ['/api/appointments', '/api/documents', '/api/notifications', '/api/admin/users', '/api/reviews/queue']) {
    const res = await api.get(`${API_URL}${path}`);
    expect(res.status(), path).toBe(401);
  }
  await api.dispose();
});

test('a request from a foreign website is refused', async () => {
  const api = await request.newContext();
  const res = await api.post(`${API_URL}/api/auth/login`, {
    headers: { Origin: 'http://evil.example' },
    data: { email: 'anyone@example.com', password: 'whatever-password' },
  });
  expect(res.status()).toBe(403);
  expect((await res.json()).error.code).toBe('ORIGIN_NOT_ALLOWED');
  await api.dispose();
});

test('uploaded files cannot be reached by guessing a URL', async () => {
  const api = await request.newContext();
  for (const path of ['/storage/documents/', '/uploads/', '/storage/documents/00000000-0000-0000-0000-000000000000.pdf']) {
    const res = await api.get(`${API_URL}${path}`);
    expect(res.status(), path).toBe(404);
  }
  await api.dispose();
});