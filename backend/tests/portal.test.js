const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';

let applicant;
let officer;

const signIn = (user, portal) =>
  request(app)
    .post('/api/auth/login')
    .send({ email: user.email, password: PASSWORD, ...(portal ? { portal } : {}) });

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const make = (name, role) =>
    prisma.user.create({
      data: { email: `portal-test-${name}-${stamp}@example.com`, fullName: `Test ${name}`, role, passwordHash },
    });
  applicant = await make('applicant', 'APPLICANT');
  officer = await make('officer', 'VERIFICATION_OFFICER');
});

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'portal-test-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe('sign-in portals', () => {
  it('turns a staff account away from the applicant page, with no session', async () => {
    const res = await signIn(officer, 'applicant');

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('WRONG_PORTAL');
    expect(res.body.error.message).toMatch(/staff sign in page/i);
    expect(res.headers['set-cookie']).toBeUndefined();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'LOGIN_BLOCKED', targetId: officer.id },
    });
    expect(audit.metadata.reason).toBe('WRONG_PORTAL');
  });

  it('turns an applicant away from the staff page, with no session', async () => {
    const res = await signIn(applicant, 'staff');

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('WRONG_PORTAL');
    expect(res.body.error.message).toMatch(/applicant sign in page/i);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('lets each account in through its own page', async () => {
    expect((await signIn(applicant, 'applicant')).statusCode).toBe(200);
    expect((await signIn(officer, 'staff')).statusCode).toBe(200);
  });

  it('does not reveal the wrong-page message unless the password was right', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: officer.email, password: 'Wrong-Passw0rd!2026', portal: 'applicant' });

    expect(res.statusCode).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('applies no restriction when no page is named, and rejects unknown pages', async () => {
    expect((await signIn(officer)).statusCode).toBe(200);
    expect((await signIn(applicant)).statusCode).toBe(200);

    const bad = await signIn(applicant, 'admin');
    expect(bad.statusCode).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });
});