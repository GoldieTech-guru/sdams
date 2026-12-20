const { expect, request } = require('@playwright/test');
const { API_URL, WEB_URL, STATE } = require('./config');

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const uniqueEmail = (label) => `e2e-${label}-${unique()}@example.com`;
const STRONG_PASSWORD = 'E2e-Passw0rd!2026';

// A time button such as "09:00–09:30".
const SLOT_BUTTON = /^\d{2}:\d{2}–\d{2}:\d{2}$/;

const PDF = {
  name: 'document.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'),
};

// The Lagos calendar date N days from now (Lagos is UTC+1 all year).
const lagosDateKey = (daysAhead) =>
  new Date(Date.now() + 60 * 60 * 1000 + daysAhead * 86400000).toISOString().slice(0, 10);

// An explicitly empty session, so a context never silently inherits a signed-in state
// from a file-level test.use({ storageState }).
const SIGNED_OUT = { cookies: [], origins: [] };

const newContext = (browser, storageState = SIGNED_OUT) =>
  browser.newContext({ baseURL: WEB_URL, locale: 'en-GB', storageState });

async function registerViaUi(page, { fullName, email, password = STRONG_PASSWORD }) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function signInViaUi(page, email, password, { staff = false } = {}) {
  await page.goto(staff ? '/staff' : '/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

// Waits for the page heading and for any loading spinner to finish.
async function settle(page) {
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('[role="status"]:has(.animate-spin)')).toHaveCount(0);
}

// Prints failed API calls and page errors to the test output, so a failure explains itself.
function watchPage(page, label = 'page') {
  page.on('pageerror', (error) => console.log(`[${label}] page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`[${label}] console error: ${message.text()}`);
  });
  page.on('response', async (response) => {
    if (!response.url().includes('/api/') || response.status() < 400) return;
    let body = '';
    try {
      body = await response.text();
    } catch {
      // the page may already be closing
    }
    console.log(
      `[${label}] ${response.status()} ${response.request().method()} ${response.url()} ${body.slice(0, 300)}`,
    );
  });
}

// Chooses an appointment type and its earliest time. If no time appears, the error says
// what the "Pick a time" section actually showed.
async function chooseFirstSlot(page, typeTitle) {
  await page.getByRole('radio', { name: new RegExp(typeTitle) }).check();
  const firstSlot = page.getByRole('button', { name: SLOT_BUTTON }).first();

  try {
    await firstSlot.waitFor({ state: 'visible', timeout: 15_000 });
  } catch {
    const section = page.locator('section[aria-labelledby="step-time"]');
    const shown = (await section.count())
      ? (await section.innerText()).replace(/\s+/g, ' ')
      : '(the time section is not on the page)';
    throw new Error(`No bookable times appeared for "${typeTitle}". The "Pick a time" section shows: ${shown}`);
  }
  await firstSlot.click();
}

// An API session for the seeded admin, used to set up test data quickly.
async function adminApi() {
  const ctx = await request.newContext({ baseURL: API_URL, storageState: STATE.admin });
  const me = await (await ctx.get('/api/auth/me')).json();
  return { ctx, headers: { 'X-CSRF-Token': me.data.csrfToken } };
}

// Creates an appointment type with slots on the weekdays 3 to 9 days from now.
async function createBookableType(title) {
  const admin = await adminApi();
  try {
    const created = await admin.ctx.post('/api/appointment-types', {
      headers: admin.headers,
      data: { title, description: 'Created by an automated test.', durationMinutes: 30 },
    });
    expect(created.ok()).toBeTruthy();
    const type = (await created.json()).data.type;

    const generated = await admin.ctx.post('/api/slots/generate', {
      headers: admin.headers,
      data: {
        appointmentTypeId: type.id,
        fromDate: lagosDateKey(3),
        toDate: lagosDateKey(9),
        times: ['09:00', '10:00', '11:00'],
        weekdaysOnly: true,
      },
    });
    expect(generated.ok()).toBeTruthy();
    return type;
  } finally {
    await admin.ctx.dispose();
  }
}

// Another person grabs the earliest slot of a type, through the API.
async function bookFirstSlotViaApi(typeId) {
  const ctx = await request.newContext({ baseURL: API_URL });
  try {
    const email = uniqueEmail('first');
    const registered = await ctx.post('/api/auth/register', {
      data: { fullName: 'First Booker', email, password: STRONG_PASSWORD },
    });
    expect(registered.ok()).toBeTruthy();

    const login = await ctx.post('/api/auth/login', { data: { email, password: STRONG_PASSWORD } });
    const { csrfToken } = (await login.json()).data;

    const slots = (await (await ctx.get(`/api/slots?appointmentTypeId=${typeId}`)).json()).data.slots;
    const booked = await ctx.post('/api/appointments', {
      headers: { 'X-CSRF-Token': csrfToken },
      data: { slotId: slots[0].id },
    });
    expect(booked.ok()).toBeTruthy();
  } finally {
    await ctx.dispose();
  }
}

module.exports = {
  PDF,
  SLOT_BUTTON,
  STRONG_PASSWORD,
  bookFirstSlotViaApi,
  chooseFirstSlot,
  createBookableType,
  lagosDateKey,
  newContext,
  registerViaUi,
  settle,
  signInViaUi,
  unique,
  uniqueEmail,
  watchPage,
};