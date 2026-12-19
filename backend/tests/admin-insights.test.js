const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');
const { toCsv } = require('../src/utils/csv');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const DAY = 24 * 60 * 60 * 1000;
const TYPE_TITLE = `TEST ${stamp} insights`;

let passwordHash;
let counter = 0;
let admin;
let officerUser;
let applicantSession;

const lagosToday = (offsetDays = 0) =>
  new Date(Date.now() + 60 * 60 * 1000 + offsetDays * DAY).toISOString().slice(0, 10);

async function makeUser(name, role = 'APPLICANT', fullName = `Test ${name}`) {
  counter += 1;
  return prisma.user.create({
    data: { email: `insights-test-${name}-${counter}-${stamp}@example.com`, fullName, role, passwordHash },
  });
}

async function login(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  return { agent, csrf: res.body.data.csrfToken, user };
}

const post = (who, url, body = {}) => who.agent.post(url).set('X-CSRF-Token', who.csrf).send(body);

async function makeAppointment(applicant, daysAhead = 2) {
  const type = await prisma.appointmentType.create({
    data: { title: TYPE_TITLE, description: 'test', durationMinutes: 30 },
  });
  const startsAt = new Date(Date.now() + daysAhead * DAY + counter * 60000);
  const slot = await prisma.availabilitySlot.create({
    data: { appointmentTypeId: type.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60000) },
  });
  return prisma.appointment.create({ data: { applicantId: applicant.id, slotId: slot.id } });
}

beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
  admin = await login(await makeUser('admin', 'ADMIN'));
  officerUser = await makeUser('officer', 'VERIFICATION_OFFICER');
  applicantSession = await login(await makeUser('applicant'));
});

afterAll(async () => {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: 'insights-test-', endsWith: `-${stamp}@example.com` } },
    select: { id: true },
  });
  await prisma.appointment.deleteMany({ where: { applicantId: { in: users.map((u) => u.id) } } });
  await prisma.availabilitySlot.deleteMany({ where: { appointmentType: { title: TYPE_TITLE } } });
  await prisma.appointmentType.deleteMany({ where: { title: TYPE_TITLE } });
  await prisma.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  await prisma.$disconnect();
});

describe('toCsv', () => {
  it('quotes commas, quotes, and line breaks', () => {
    const csv = toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['line\nbreak', 'ok']]);
    expect(csv).toContain('"x,y","say ""hi"""');
    expect(csv).toContain('"line\nbreak",ok');
  });

  it('neutralises spreadsheet formulas', () => {
    const lines = toCsv(['v'], [['=1+1'], ['+SUM(A1)'], ['-2+3'], ['@cmd'], ['\tTAB']]).split('\r\n');
    expect(lines.slice(1, 6)).toEqual(["'=1+1", "'+SUM(A1)", "'-2+3", "'@cmd", "'\tTAB"]);
  });

  it('starts with a BOM, uses CRLF, and writes empty cells and ISO dates', () => {
    const csv = toCsv(['a', 'b', 'c'], [[null, undefined, new Date('2027-01-05T09:00:00Z')]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('a,b,c\r\n,,2027-01-05T09:00:00.000Z\r\n');
  });
});

describe('user management', () => {
  it('filters and paginates the user list', async () => {
    const officer = await makeUser('filter-officer', 'VERIFICATION_OFFICER');
    await makeUser('filter-officer', 'VERIFICATION_OFFICER');

    const res = await admin.agent.get(
      `/api/admin/users?role=VERIFICATION_OFFICER&q=filter-officer&pageSize=1&isActive=true`,
    );
    const everyone = await admin.agent.get(`/api/admin/users?q=${stamp}&pageSize=100`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toHaveLength(1);
    expect(res.body.data.users[0].role).toBe('VERIFICATION_OFFICER');
    expect(res.body.meta).toMatchObject({ page: 1, pageSize: 1 });
    expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
    expect(everyone.body.data.users.map((u) => u.id)).toContain(officer.id);
    expect(JSON.stringify(everyone.body)).not.toContain('passwordHash');
  });

  it('creates a staff account that can sign in, and records it', async () => {
    const email = `insights-test-created-${stamp}@example.com`;
    const body = { fullName: 'New Officer', email, password: PASSWORD, role: 'VERIFICATION_OFFICER' };

    const created = await post(admin, '/api/admin/users', body);
    const duplicate = await post(admin, '/api/admin/users', body);
    const weak = await post(admin, '/api/admin/users', { ...body, email: `x-${email}`, password: 'short' });
    const asApplicantRole = await post(admin, '/api/admin/users', { ...body, email: `y-${email}`, role: 'APPLICANT' });
    const signIn = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });

    expect(created.statusCode).toBe(201);
    expect(created.body.data.user.role).toBe('VERIFICATION_OFFICER');
    expect(JSON.stringify(created.body)).not.toContain('passwordHash');
    expect(duplicate.statusCode).toBe(409);
    expect(weak.statusCode).toBe(400);
    expect(asApplicantRole.statusCode).toBe(400);
    expect(signIn.statusCode).toBe(200);
    expect(signIn.body.data.user.role).toBe('VERIFICATION_OFFICER');

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'USER_CREATED_BY_ADMIN', targetId: created.body.data.user.id, actorId: admin.user.id },
    });
    expect(audit.metadata.role).toBe('VERIFICATION_OFFICER');
  });

  it('keeps everyone but admins out', async () => {
    const officer = await login(officerUser);

    expect((await applicantSession.agent.get('/api/admin/users')).statusCode).toBe(403);
    expect((await officer.agent.get('/api/admin/audit-logs')).statusCode).toBe(403);
    expect((await officer.agent.get('/api/admin/stats')).statusCode).toBe(403);
  });
});

describe('audit log', () => {
  it('filters by action, actor, and date and names the actor', async () => {
    await post(admin, '/api/admin/users', {
      fullName: 'Audit Subject',
      email: `insights-test-audit-${stamp}@example.com`,
      password: PASSWORD,
      role: 'VERIFICATION_OFFICER',
    });
    const query = `action=USER_CREATED_BY_ADMIN&actorId=${admin.user.id}&from=${lagosToday()}&to=${lagosToday()}`;

    const res = await admin.agent.get(`/api/admin/audit-logs?${query}`);
    const actions = await admin.agent.get('/api/admin/audit-logs/actions');

    expect(res.statusCode).toBe(200);
    expect(res.body.data.logs.length).toBeGreaterThan(0);
    expect(res.body.data.logs[0].action).toBe('USER_CREATED_BY_ADMIN');
    expect(res.body.data.logs[0].actor.id).toBe(admin.user.id);
    expect(res.body.meta.total).toBeGreaterThan(0);
    expect(actions.body.data.actions).toContain('USER_CREATED_BY_ADMIN');
  });

  it('rejects an oversized page and an inverted date range', async () => {
    expect((await admin.agent.get('/api/admin/audit-logs?pageSize=500')).statusCode).toBe(400);
    const inverted = await admin.agent.get(`/api/admin/audit-logs?from=${lagosToday(2)}&to=${lagosToday()}`);
    expect(inverted.statusCode).toBe(400);
  });
});

describe('stats', () => {
  const total = (stats) => stats.upcomingByDay.reduce((sum, d) => sum + d.count, 0);

  it('reports counts and a 14-day outlook that moves when an appointment is booked', async () => {
    const before = (await admin.agent.get('/api/admin/stats')).body.data.stats;
    await makeAppointment(await makeUser('stats-applicant'), 2);
    const after = (await admin.agent.get('/api/admin/stats')).body.data.stats;

    expect(before.upcomingByDay).toHaveLength(14);
    expect(before.upcomingByDay[0].date).toBe(lagosToday());
    expect(typeof before.pendingDocuments).toBe('number');
    expect(typeof before.appointmentsByStatus).toBe('object');
    expect(total(after)).toBe(total(before) + 1);
  });
});

describe('CSV reports', () => {
  it('exports appointments, defuses formulas in names, and audits the export', async () => {
    const hostile = await makeUser('hostile', 'APPLICANT', '=HYPERLINK("http://evil.example")');
    await makeAppointment(hostile, 2);

    const res = await admin.agent.get(
      `/api/admin/reports/appointments.csv?from=${lagosToday()}&to=${lagosToday(5)}`,
    );

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="appointments-/);
    expect(res.text).toContain("'=HYPERLINK(");
    expect(res.text).not.toContain('"=HYPERLINK(');
    expect(res.text).not.toContain(',=HYPERLINK(');

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'REPORT_EXPORTED', targetId: 'appointments', actorId: admin.user.id },
    });
    expect(audit).not.toBeNull();
  });

  it('exports documents without file names, and validates the dates', async () => {
    const applicant = await makeUser('doc-applicant');
    const doc = await prisma.document.create({
      data: {
        applicantId: applicant.id,
        category: 'OTHER',
        originalName: 'secret-name.pdf',
        storageKey: `${require('crypto').randomUUID()}.pdf`,
        sizeBytes: 123,
        contentType: 'application/pdf',
      },
    });

    const res = await admin.agent.get(`/api/admin/reports/documents.csv?from=${lagosToday()}&to=${lagosToday()}`);
    const badDate = await admin.agent.get('/api/admin/reports/documents.csv?from=yesterday');
    const forbidden = await applicantSession.agent.get('/api/admin/reports/documents.csv');

    expect(res.statusCode).toBe(200);
    expect(res.text).toContain(doc.id);
    expect(res.text).not.toContain('secret-name');
    expect(badDate.statusCode).toBe(400);
    expect(forbidden.statusCode).toBe(403);

    await prisma.document.delete({ where: { id: doc.id } });
  });
});