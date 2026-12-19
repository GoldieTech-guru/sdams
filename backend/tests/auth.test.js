const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');
const config = require('../src/config/env');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const emailFor = (name) => `authtest-${name}-${stamp}@example.com`;

let admin;
let officer;
let applicant;
let victim;

async function loginAs(user, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password });
  return { agent, res, csrf: res.body.data ? res.body.data.csrfToken : undefined };
}

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const make = (name, role) =>
    prisma.user.create({
      data: { email: emailFor(name), fullName: `Test ${name}`, role, passwordHash },
    });
  admin = await make('admin', 'ADMIN');
  officer = await make('officer', 'VERIFICATION_OFFICER');
  applicant = await make('applicant', 'APPLICANT');
  victim = await make('victim', 'APPLICANT');
});

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'authtest-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe('registration', () => {
  it('creates an applicant and never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'New Person', email: emailFor('reg1'), password: PASSWORD });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.user.role).toBe('APPLICANT');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(PASSWORD);
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Sneaky Person',
        email: emailFor('reg2'),
        password: PASSWORD,
        role: 'ADMIN',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.user.role).toBe('APPLICANT');
  });

  it('rejects a duplicate email, ignoring letter case', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Duplicate',
        email: emailFor('reg1').toUpperCase().replace('@EXAMPLE.COM', '@Example.com'),
        password: PASSWORD,
      });

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects a weak password with field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Weak Pass', email: emailFor('reg3'), password: 'short' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.password.length).toBeGreaterThan(0);
  });
});

describe('login and sessions', () => {
  it('signs in, sets a hardened cookie, and returns a CSRF token', async () => {
    const { res } = await loginAs(applicant);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.csrfToken).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe(applicant.email);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('sdams_session='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: applicant.email, password: 'Wrong-Passw0rd!2026' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: emailFor('nobody'), password: PASSWORD });

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('refuses a deactivated account', async () => {
    await prisma.user.update({ where: { id: victim.id }, data: { isActive: false } });
    const { res } = await loginAs(victim);
    await prisma.user.update({ where: { id: victim.id }, data: { isActive: true } });

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  it('requires a session for /me, then returns the user', async () => {
    const anonymous = await request(app).get('/api/auth/me');
    expect(anonymous.statusCode).toBe(401);

    const { agent, csrf } = await loginAs(applicant);
    const me = await agent.get('/api/auth/me');
    expect(me.statusCode).toBe(200);
    expect(me.body.data.user.id).toBe(applicant.id);
    expect(me.body.data.csrfToken).toBe(csrf);
  });

  it('logs out and then rejects the old session', async () => {
    const { agent, csrf } = await loginAs(applicant);

    const out = await agent.post('/api/auth/logout').set('X-CSRF-Token', csrf);
    expect(out.statusCode).toBe(200);

    const after = await agent.get('/api/auth/me');
    expect(after.statusCode).toBe(401);
  });

  it('rejects a session once the account is deactivated', async () => {
    const { agent } = await loginAs(victim);
    expect((await agent.get('/api/auth/me')).statusCode).toBe(200);

    await prisma.user.update({ where: { id: victim.id }, data: { isActive: false } });
    const res = await agent.get('/api/auth/me');
    await prisma.user.update({ where: { id: victim.id }, data: { isActive: true } });

    expect(res.statusCode).toBe(401);
  });

  it('rejects garbage, wrongly signed, and unsigned tokens', async () => {
    const garbage = await request(app).get('/api/auth/me').set('Cookie', 'sdams_session=not.a.jwt');

    const wrongSecret = jwt.sign({ csrf: 'x' }, 'a-completely-different-secret-value-123456', {
      algorithm: 'HS256',
      issuer: 'sdams-api',
      subject: admin.id,
    });
    const forged = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `sdams_session=${wrongSecret}`);

    const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const unsigned = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: admin.id, iss: 'sdams-api' })}.`;
    const noneAlg = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `sdams_session=${unsigned}`);

    expect(garbage.statusCode).toBe(401);
    expect(forged.statusCode).toBe(401);
    expect(noneAlg.statusCode).toBe(401);
  });
});

describe('role-based access control', () => {
  it('blocks anonymous users from admin routes', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.statusCode).toBe(401);
  });

  it('blocks applicants and officers from admin routes', async () => {
    const a = await loginAs(applicant);
    const o = await loginAs(officer);

    const asApplicant = await a.agent.get('/api/admin/users');
    const asOfficer = await o.agent.get('/api/admin/users');

    expect(asApplicant.statusCode).toBe(403);
    expect(asApplicant.body.error.code).toBe('FORBIDDEN');
    expect(asOfficer.statusCode).toBe(403);
  });

  it('lets an admin list users without exposing password hashes', async () => {
    const { agent } = await loginAs(admin);
    const res = await agent.get('/api/admin/users');

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users.length).toBeGreaterThan(0);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });
});

describe('CSRF and origin protection', () => {
  it('rejects state-changing admin requests without a valid CSRF token', async () => {
    const { agent, csrf } = await loginAs(admin);
    const url = `/api/admin/users/${victim.id}/status`;

    const missing = await agent.patch(url).send({ isActive: false });
    const wrong = await agent
      .patch(url)
      .set('X-CSRF-Token', 'not-the-token')
      .send({ isActive: false });
    const unchanged = await prisma.user.findUnique({ where: { id: victim.id } });

    expect(missing.statusCode).toBe(403);
    expect(missing.body.error.code).toBe('CSRF_INVALID');
    expect(wrong.statusCode).toBe(403);
    expect(unchanged.isActive).toBe(true);
    expect(csrf).toBeDefined();
  });

  it('accepts the correct token, updates the user, and writes an audit entry', async () => {
    const { agent, csrf } = await loginAs(admin);
    const url = `/api/admin/users/${victim.id}/status`;

    const off = await agent.patch(url).set('X-CSRF-Token', csrf).send({ isActive: false });
    expect(off.statusCode).toBe(200);
    expect(off.body.data.user.isActive).toBe(false);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'USER_DEACTIVATED', targetId: victim.id, actorId: admin.id },
    });
    expect(audit).not.toBeNull();

    const on = await agent.patch(url).set('X-CSRF-Token', csrf).send({ isActive: true });
    expect(on.statusCode).toBe(200);
  });

  it('stops an admin from deactivating their own account', async () => {
    const { agent, csrf } = await loginAs(admin);
    const res = await agent
      .patch(`/api/admin/users/${admin.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ isActive: false });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_MODIFY_SELF');
  });

  it('validates the request body and id', async () => {
    const { agent, csrf } = await loginAs(admin);

    const badBody = await agent
      .patch(`/api/admin/users/${victim.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ isActive: 'yes' });
    const badId = await agent
      .patch('/api/admin/users/not-a-uuid/status')
      .set('X-CSRF-Token', csrf)
      .send({ isActive: true });

    expect(badBody.statusCode).toBe(400);
    expect(badId.statusCode).toBe(400);
  });

  it('refuses requests from a foreign Origin and accepts the real frontend', async () => {
    const body = { email: applicant.email, password: PASSWORD };

    const foreign = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://evil.example')
      .send(body);
    const genuine = await request(app)
      .post('/api/auth/login')
      .set('Origin', config.frontendOrigin)
      .send(body);

    expect(foreign.statusCode).toBe(403);
    expect(foreign.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
    expect(genuine.statusCode).toBe(200);
  });
});

describe('audit logging', () => {
  it('records sign-in successes and failures without secrets', async () => {
    await loginAs(applicant);
    await loginAs(applicant, 'Wrong-Passw0rd!2026');

    const success = await prisma.auditLog.findFirst({
      where: { action: 'LOGIN_SUCCESS', actorId: applicant.id },
    });
    const failure = await prisma.auditLog.findFirst({
      where: { action: 'LOGIN_FAILED', targetId: applicant.id },
    });

    expect(success).not.toBeNull();
    expect(failure).not.toBeNull();
    expect(JSON.stringify(failure.metadata)).not.toContain('Passw0rd');
  });
});
