const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const OLD = 'Old-Passw0rd!2026';
const NEW = 'New-Passw0rd!2027';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let counter = 0;

async function makeUser() {
  counter += 1;
  return prisma.user.create({
    data: {
      email: `password-test-${counter}-${stamp}@example.com`,
      fullName: 'Password Tester',
      passwordHash: await bcrypt.hash(OLD, 4),
    },
  });
}

async function signIn(user, password = OLD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password });
  return { agent, res, csrf: res.body.data ? res.body.data.csrfToken : undefined };
}

const change = (who, body) =>
  who.agent.post('/api/auth/change-password').set('X-CSRF-Token', who.csrf).send(body);

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'password-test-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe('change password', () => {
  it('refuses a wrong current password and records the failed attempt', async () => {
    const user = await makeUser();
    const who = await signIn(user);

    const res = await change(who, { currentPassword: 'Wrong-Passw0rd!2026', newPassword: NEW });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    expect((await signIn(user, OLD)).res.statusCode).toBe(200);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'PASSWORD_CHANGE_FAILED', actorId: user.id },
    });
    expect(audit).not.toBeNull();
  });

  it('refuses an unchanged or weak new password', async () => {
    const who = await signIn(await makeUser());

    const same = await change(who, { currentPassword: OLD, newPassword: OLD });
    const weak = await change(who, { currentPassword: OLD, newPassword: 'short' });

    expect(same.statusCode).toBe(400);
    expect(same.body.error.code).toBe('PASSWORD_UNCHANGED');
    expect(weak.statusCode).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a session and a CSRF token', async () => {
    const who = await signIn(await makeUser());

    const anonymous = await request(app)
      .post('/api/auth/change-password')
      .send({ currentPassword: OLD, newPassword: NEW });
    const noCsrf = await who.agent
      .post('/api/auth/change-password')
      .send({ currentPassword: OLD, newPassword: NEW });

    expect(anonymous.statusCode).toBe(401);
    expect(noCsrf.statusCode).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_INVALID');
  });

  it('changes the password, keeps this device signed in, and signs out all others', async () => {
    const user = await makeUser();
    const thisDevice = await signIn(user);
    const otherDevice = await signIn(user);
    await pause(10); // make sure the change happens after both sessions were created

    const res = await change(thisDevice, { currentPassword: OLD, newPassword: NEW });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.csrfToken).toEqual(expect.any(String));
    expect(res.body.data.csrfToken).not.toBe(thisDevice.csrf);
    expect(JSON.stringify(res.body)).not.toContain(NEW);

    // This device continues with its new session.
    const stillIn = await thisDevice.agent.get('/api/auth/me');
    expect(stillIn.statusCode).toBe(200);
    expect(stillIn.body.data.csrfToken).toBe(res.body.data.csrfToken);

    // The other session is rejected.
    expect((await otherDevice.agent.get('/api/auth/me')).statusCode).toBe(401);

    // Old password no longer works; the new one does.
    expect((await signIn(user, OLD)).res.statusCode).toBe(401);
    expect((await signIn(user, NEW)).res.statusCode).toBe(200);

    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect(row.passwordChangedAt).not.toBeNull();
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'PASSWORD_CHANGED', actorId: user.id },
    });
    expect(audit).not.toBeNull();
  });
});