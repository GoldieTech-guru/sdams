const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const ID = crypto.randomUUID(); // a well-formed id that matches nothing

const APPLICANT = 'APPLICANT';
const OFFICER = 'VERIFICATION_OFFICER';
const ADMIN = 'ADMIN';
const ALL = [APPLICANT, OFFICER, ADMIN];
const STAFF = [OFFICER, ADMIN];

// [method, path, roles allowed to attempt it]
// "Allowed" means authorization passes; the request may still be answered
// with 400 or 404 because the body or id is fake. What matters is: no 401/403.
const MATRIX = [
  ['GET', '/api/auth/me', ALL],

  ['GET', '/api/admin/users', [ADMIN]],
  ['PATCH', `/api/admin/users/${ID}/status`, [ADMIN]],

  ['GET', '/api/appointment-types', ALL],
  ['POST', '/api/appointment-types', [ADMIN]],
  ['PATCH', `/api/appointment-types/${ID}`, [ADMIN]],

  ['GET', '/api/slots', ALL],
  ['POST', '/api/slots', [ADMIN]],
  ['POST', '/api/slots/generate', [ADMIN]],
  ['PATCH', `/api/slots/${ID}`, [ADMIN]],

  ['GET', '/api/appointments', ALL],
  ['POST', '/api/appointments', [APPLICANT]],
  ['GET', `/api/appointments/${ID}`, ALL],
  ['POST', `/api/appointments/${ID}/reschedule`, [APPLICANT]],
  ['POST', `/api/appointments/${ID}/cancel`, [APPLICANT]],
  ['PATCH', `/api/appointments/${ID}/status`, STAFF],

  ['GET', '/api/documents', ALL],
  ['POST', '/api/documents', [APPLICANT]],
  ['GET', `/api/documents/${ID}`, ALL],
  ['GET', `/api/documents/${ID}/download`, ALL],

  ['GET', '/api/reviews/queue', STAFF],
  ['POST', `/api/reviews/documents/${ID}/claim`, STAFF],
  ['POST', `/api/reviews/documents/${ID}/release`, STAFF],
  ['POST', `/api/reviews/documents/${ID}/assign`, [ADMIN]],
  ['POST', `/api/reviews/documents/${ID}/decision`, STAFF],

  ['POST', '/api/auth/change-password', ALL],

  ['POST', '/api/admin/users', [ADMIN]],
  ['GET', '/api/admin/audit-logs', [ADMIN]],
  ['GET', '/api/admin/audit-logs/actions', [ADMIN]],
  ['GET', '/api/admin/stats', [ADMIN]],
  ['GET', '/api/admin/reports/appointments.csv', [ADMIN]],
  ['GET', '/api/admin/reports/documents.csv', [ADMIN]],

  ['GET', '/api/notifications', ALL],
  ['GET', '/api/notifications/unread-count', ALL],
  ['POST', '/api/notifications/read-all', ALL],
  ['POST', `/api/notifications/${ID}/read`, ALL],
];

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const sessions = {};

async function makeSession(role) {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: {
      email: `matrix-test-${role.toLowerCase()}-${stamp}@example.com`,
      fullName: `Matrix ${role}`,
      role,
      passwordHash,
    },
  });
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  return { agent, csrf: res.body.data.csrfToken };
}

function send(agent, method, path, csrf) {
  let req = agent[method.toLowerCase()](path);
  if (csrf) req = req.set('X-CSRF-Token', csrf);
  return MUTATING.has(method) ? req.send({}) : req;
}

beforeAll(async () => {
  for (const role of ALL) sessions[role] = await makeSession(role);
});

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'matrix-test-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe.each(MATRIX)('%s %s', (method, path, allowedRoles) => {
  it('rejects anonymous requests with 401', async () => {
    const res = await send(request(app), method, path);
    expect(res.statusCode).toBe(401);
  });

  it.each(ALL)('treats %s correctly', async (role) => {
    const { agent, csrf } = sessions[role];
    const res = await send(agent, method, path, csrf);

    if (allowedRoles.includes(role)) {
      expect([401, 403]).not.toContain(res.statusCode);
    } else {
      expect(res.statusCode).toBe(403);
    }
  });

  if (MUTATING.has(method) && path !== '/api/auth/logout') {
    it('demands a CSRF token even from an allowed role', async () => {
      const role = allowedRoles[0];
      const res = await send(sessions[role].agent, method, path, null);
      expect(res.statusCode).toBe(403);
      expect(res.body.error.code).toBe('CSRF_INVALID');
    });
  }
});
describe('POST /api/auth/logout (last, because it ends the session)', () => {
  it('rejects anonymous requests', async () => {
    expect((await request(app).post('/api/auth/logout').send({})).statusCode).toBe(401);
  });

  it.each(ALL)('works for %s with a CSRF token and not without', async (role) => {
    const { agent, csrf } = sessions[role];
    const withoutToken = await agent.post('/api/auth/logout').send({});
    const withToken = await agent.post('/api/auth/logout').set('X-CSRF-Token', csrf).send({});

    expect(withoutToken.statusCode).toBe(403);
    expect(withToken.statusCode).toBe(200);
  });
});
