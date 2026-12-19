const crypto = require('crypto');
const fs = require('fs');
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');
const rules = require('../src/config/rules');
const storage = require('../src/services/storage.service');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const HOUR = 60 * 60 * 1000;
const TYPE_PREFIX = `TEST ${stamp}`;

const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
  Buffer.alloc(64),
]);

let passwordHash;
let officer;
let admin;
let userCounter = 0;
let slotCounter = 0;
let appointmentType;

async function makeUser(name, role = 'APPLICANT') {
  userCounter += 1;
  return prisma.user.create({
    data: {
      email: `doc-test-${name}-${userCounter}-${stamp}@example.com`,
      fullName: `Test ${name}`,
      role,
      passwordHash,
    },
  });
}

async function login(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  return { agent, csrf: res.body.data.csrfToken, user };
}

function upload(
  who,
  buffer,
  { filename = 'scan.pdf', contentType = 'application/pdf', fields = {}, field = 'file' } = {},
) {
  let req = who.agent.post('/api/documents').set('X-CSRF-Token', who.csrf);
  for (const [key, value] of Object.entries(fields)) req = req.field(key, value);
  return req.attach(field, buffer, { filename, contentType });
}

const uploadOk = (who, fields = { category: 'IDENTIFICATION' }, buffer = PDF) =>
  upload(who, buffer, { fields });

async function makeAppointmentFor(user) {
  slotCounter += 1;
  const startsAt = new Date(Date.now() + (72 + slotCounter) * HOUR);
  const slot = await prisma.availabilitySlot.create({
    data: {
      appointmentTypeId: appointmentType.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    },
  });
  return prisma.appointment.create({ data: { applicantId: user.id, slotId: slot.id } });
}

const filesOnDisk = () =>
  fs.existsSync(storage.STORAGE_ROOT) ? fs.readdirSync(storage.STORAGE_ROOT).length : 0;

beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
  officer = await makeUser('officer', 'VERIFICATION_OFFICER');
  admin = await makeUser('admin', 'ADMIN');
  appointmentType = await prisma.appointmentType.create({
    data: { title: `${TYPE_PREFIX} docs`, description: 'test', durationMinutes: 30 },
  });
});

afterAll(async () => {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: 'doc-test-', endsWith: `-${stamp}@example.com` } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);

  const documents = await prisma.document.findMany({
    where: { applicantId: { in: userIds } },
    select: { id: true, storageKey: true },
  });
  for (const d of documents) await storage.deleteFile(d.storageKey);
  await prisma.document.deleteMany({ where: { id: { in: documents.map((d) => d.id) } } });

  await prisma.appointmentHistory.deleteMany({
    where: { appointment: { applicantId: { in: userIds } } },
  });
  await prisma.appointment.deleteMany({ where: { applicantId: { in: userIds } } });
  await prisma.availabilitySlot.deleteMany({ where: { appointmentTypeId: appointmentType.id } });
  await prisma.appointmentType.delete({ where: { id: appointmentType.id } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe('uploading', () => {
  it('stores a valid PDF privately and never reveals the storage key', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);

    const res = await uploadOk(who);

    expect(res.statusCode).toBe(201);
    const doc = res.body.data.document;
    expect(doc.status).toBe('PENDING');
    expect(doc.version).toBe(1);
    expect(doc.contentType).toBe('application/pdf');

    const row = await prisma.document.findUnique({ where: { id: doc.id } });
    expect(row.storageKey).not.toContain('scan');
    expect(JSON.stringify(res.body)).not.toContain(row.storageKey);
    expect(JSON.stringify(res.body)).not.toContain('storageKey');
    expect(row.sha256).toBe(crypto.createHash('sha256').update(PDF).digest('hex'));
    expect(fs.readFileSync(storage.resolveKey(row.storageKey)).equals(PDF)).toBe(true);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'DOCUMENT_UPLOADED', targetId: doc.id, actorId: user.id },
    });
    expect(audit).not.toBeNull();
  });

  it('rejects files whose real content is not PDF, JPEG, or PNG', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    const fields = { category: 'IDENTIFICATION' };

    const text = await upload(who, Buffer.from('plain text pretending to be a PDF'), { fields });
    const exe = await upload(who, Buffer.concat([Buffer.from('MZ'), Buffer.alloc(100)]), {
      filename: 'photo.png',
      contentType: 'image/png',
      fields,
    });
    const html = await upload(who, Buffer.from('<html><script>alert(1)</script></html>'), {
      filename: 'picture.jpg',
      contentType: 'image/jpeg',
      fields,
    });

    for (const res of [text, exe, html]) {
      expect(res.statusCode).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    }
    expect(await prisma.document.count({ where: { applicantId: user.id } })).toBe(0);
  });

  it('trusts the content over the filename and labels the download correctly', async () => {
    const who = await login(await makeUser('applicant'));

    const res = await upload(who, PNG, { filename: 'scan.pdf', fields: { category: 'OTHER' } });
    expect(res.statusCode).toBe(201);
    expect(res.body.data.document.contentType).toBe('image/png');

    const download = await who.agent
      .get(`/api/documents/${res.body.data.document.id}/download`)
      .responseType('blob');
    expect(download.headers['content-type']).toMatch(/^image\/png/);
    expect(download.headers['content-disposition']).toMatch(/scan\.png/);
  });

  it('accepts JPEG files', async () => {
    const who = await login(await makeUser('applicant'));
    const res = await upload(who, JPEG, {
      filename: 'id.jpg',
      contentType: 'image/jpeg',
      fields: { category: 'IDENTIFICATION' },
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.document.contentType).toBe('image/jpeg');
  });

  it('rejects files over the size limit', async () => {
    const who = await login(await makeUser('applicant'));
    const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(rules.MAX_UPLOAD_BYTES)]);

    const res = await upload(who, big, { fields: { category: 'OTHER' } });

    expect(res.statusCode).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('rejects a missing file and a wrongly named file field', async () => {
    const who = await login(await makeUser('applicant'));

    const none = await who.agent
      .post('/api/documents')
      .set('X-CSRF-Token', who.csrf)
      .field('category', 'OTHER');
    const wrongField = await upload(who, PDF, {
      field: 'attachment',
      fields: { category: 'OTHER' },
    });

    expect(none.statusCode).toBe(400);
    expect(none.body.error.code).toBe('FILE_REQUIRED');
    expect(wrongField.statusCode).toBe(400);
    expect(wrongField.body.error.code).toBe('UNEXPECTED_FILE');
  });

  it('enforces sign-in, role, and CSRF', async () => {
    const who = await login(await makeUser('applicant'));
    const staff = await login(officer);

    const anonymous = await request(app)
      .post('/api/documents')
      .field('category', 'OTHER')
      .attach('file', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });
    const asStaff = await uploadOk(staff);
    const noCsrf = await who.agent
      .post('/api/documents')
      .field('category', 'OTHER')
      .attach('file', PDF, { filename: 'a.pdf', contentType: 'application/pdf' });

    expect(anonymous.statusCode).toBe(401);
    expect(asStaff.statusCode).toBe(403);
    expect(noCsrf.statusCode).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_INVALID');
  });

  it('validates the category and appointment link', async () => {
    const user = await makeUser('applicant');
    const stranger = await makeUser('applicant');
    const who = await login(user);
    const own = await makeAppointmentFor(user);
    const foreign = await makeAppointmentFor(stranger);

    const noCategory = await upload(who, PDF, { fields: {} });
    const badCategory = await upload(who, PDF, { fields: { category: 'SELFIE' } });
    const linked = await upload(who, PDF, { fields: { category: 'OTHER', appointmentId: own.id } });

    const before = filesOnDisk();
    const notMine = await upload(who, PDF, {
      fields: { category: 'OTHER', appointmentId: foreign.id },
    });
    const after = filesOnDisk();

    expect(noCategory.statusCode).toBe(400);
    expect(badCategory.statusCode).toBe(400);
    expect(linked.statusCode).toBe(201);
    expect(linked.body.data.document.appointmentId).toBe(own.id);
    expect(notMine.statusCode).toBe(404);
    // The file written before the database step failed must have been removed again.
    expect(after).toBe(before);
  });

  it('caps the number of current documents per applicant', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    await prisma.document.createMany({
      data: Array.from({ length: rules.MAX_CURRENT_DOCUMENTS }, (_, i) => ({
        applicantId: user.id,
        category: 'OTHER',
        originalName: `seed-${i}.pdf`,
        storageKey: `${crypto.randomUUID()}.pdf`,
        sizeBytes: 10,
        contentType: 'application/pdf',
      })),
    });

    const res = await uploadOk(who);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('TOO_MANY_DOCUMENTS');
  });
});

describe('downloading and viewing', () => {
  it('returns the exact bytes to the owner with safe headers', async () => {
    const who = await login(await makeUser('applicant'));
    const id = (await uploadOk(who)).body.data.document.id;

    const res = await who.agent.get(`/api/documents/${id}/download`).responseType('blob');

    expect(res.statusCode).toBe(200);
    expect(res.body.equals(PDF)).toBe(true);
    expect(res.headers['content-type']).toMatch(/^application\/pdf/);
    expect(res.headers['content-disposition']).toMatch(/^attachment;/);
    expect(res.headers['cache-control']).toMatch(/no-store/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('hides documents from other applicants, lets staff in, and audits staff downloads', async () => {
    const owner = await login(await makeUser('applicant'));
    const stranger = await login(await makeUser('applicant'));
    const staff = await login(officer);
    const id = (await uploadOk(owner)).body.data.document.id;

    const anonymous = await request(app).get(`/api/documents/${id}/download`);
    const strangerView = await stranger.agent.get(`/api/documents/${id}`);
    const strangerDownload = await stranger.agent.get(`/api/documents/${id}/download`);
    const staffView = await staff.agent.get(`/api/documents/${id}`);
    const staffDownload = await staff.agent
      .get(`/api/documents/${id}/download`)
      .responseType('blob');

    expect(anonymous.statusCode).toBe(401);
    expect(strangerView.statusCode).toBe(404);
    expect(strangerDownload.statusCode).toBe(404);
    expect(staffView.statusCode).toBe(200);
    expect(staffView.body.data.document.applicant.id).toBe(owner.user.id);
    expect(staffDownload.statusCode).toBe(200);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'DOCUMENT_DOWNLOADED', targetId: id, actorId: officer.id },
    });
    expect(audit).not.toBeNull();
    expect(audit.metadata.byStaff).toBe(true);
  });

  it("lists only an applicant's own current documents, and staff can see everyone's", async () => {
    const userA = await makeUser('applicant');
    const a = await login(userA);
    const b = await login(await makeUser('applicant'));
    const staff = await login(admin);

    const idA = (await uploadOk(a)).body.data.document.id;
    const idB = (await uploadOk(b)).body.data.document.id;

    const listA = await a.agent.get('/api/documents');
    const listStaff = await staff.agent.get(`/api/documents?applicantId=${userA.id}`);

    const idsA = listA.body.data.documents.map((d) => d.id);
    expect(idsA).toContain(idA);
    expect(idsA).not.toContain(idB);
    expect(listStaff.body.data.documents.map((d) => d.id)).toEqual([idA]);
    expect(listA.body.meta.total).toBe(1);
  });
});

describe('versions', () => {
  async function rejectedDocument(who) {
    const id = (await uploadOk(who)).body.data.document.id;
    await prisma.document.update({ where: { id }, data: { status: 'REJECTED' } });
    return id;
  }

  it('replaces a rejected document with a new version and keeps the old one', async () => {
    const who = await login(await makeUser('applicant'));
    const pending = (await uploadOk(who)).body.data.document.id;

    const early = await upload(who, PNG, { fields: { replacesId: pending } });
    expect(early.statusCode).toBe(409);
    expect(early.body.error.code).toBe('NOT_REPLACEABLE');

    const oldId = await rejectedDocument(who);
    const replaced = await upload(who, PNG, {
      filename: 'fixed.png',
      fields: { replacesId: oldId },
    });

    expect(replaced.statusCode).toBe(201);
    const newDoc = replaced.body.data.document;
    expect(newDoc.version).toBe(2);
    expect(newDoc.category).toBe('IDENTIFICATION');
    expect(newDoc.replaces.id).toBe(oldId);

    const old = await prisma.document.findUnique({ where: { id: oldId } });
    expect(old.isCurrent).toBe(false);

    const again = await upload(who, PNG, { fields: { replacesId: oldId } });
    expect(again.statusCode).toBe(409);

    const current = (await who.agent.get('/api/documents')).body.data.documents.map((d) => d.id);
    const all = (await who.agent.get('/api/documents?includeHistory=true')).body.data.documents.map(
      (d) => d.id,
    );
    expect(current).toContain(newDoc.id);
    expect(current).not.toContain(oldId);
    expect(all).toEqual(expect.arrayContaining([newDoc.id, oldId]));
  });

  it("refuses mismatched categories and other people's documents", async () => {
    const owner = await login(await makeUser('applicant'));
    const stranger = await login(await makeUser('applicant'));
    const id = await rejectedDocument(owner);

    const mismatch = await upload(owner, PDF, { fields: { replacesId: id, category: 'OTHER' } });
    const notMine = await upload(stranger, PDF, { fields: { replacesId: id } });

    expect(mismatch.statusCode).toBe(400);
    expect(mismatch.body.error.code).toBe('CATEGORY_MISMATCH');
    expect(notMine.statusCode).toBe(404);
  });

  it('lets exactly one of two simultaneous replacements win', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    const id = await rejectedDocument(who);

    const results = await Promise.all([
      upload(who, PDF, { fields: { replacesId: id } }),
      upload(who, PDF, { fields: { replacesId: id } }),
    ]);

    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await prisma.document.count({ where: { applicantId: user.id } })).toBe(2);
  });
});

describe('storage safety', () => {
  it('refuses any key that is not a generated file name', () => {
    expect(() => storage.resolveKey('../../etc/passwd')).toThrow();
    expect(() => storage.resolveKey('..\\..\\secret.pdf')).toThrow();
    expect(() => storage.resolveKey('notes.pdf')).toThrow();
    expect(() => storage.resolveKey(`${crypto.randomUUID()}.exe`)).toThrow();
    expect(() => storage.resolveKey(`${crypto.randomUUID()}.pdf`)).not.toThrow();
  });
});
