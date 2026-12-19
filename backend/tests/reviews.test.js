const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const DAY = 24 * 60 * 60 * 1000;

let passwordHash;
let userCounter = 0;

async function makeUser(name, role = 'APPLICANT') {
  userCounter += 1;
  return prisma.user.create({
    data: {
      email: `review-test-${name}-${userCounter}-${stamp}@example.com`,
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

function makeDocument(applicant, overrides = {}) {
  return prisma.document.create({
    data: {
      applicantId: applicant.id,
      category: 'IDENTIFICATION',
      originalName: 'id.pdf',
      storageKey: `${crypto.randomUUID()}.pdf`,
      sizeBytes: 100,
      contentType: 'application/pdf',
      ...overrides,
    },
  });
}

const post = (who, url, body = {}) => who.agent.post(url).set('X-CSRF-Token', who.csrf).send(body);
const decide = (who, docId, body) => post(who, `/api/reviews/documents/${docId}/decision`, body);

beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
});

afterAll(async () => {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: 'review-test-', endsWith: `-${stamp}@example.com` } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  const documents = await prisma.document.findMany({
    where: { applicantId: { in: ids } },
    select: { id: true },
  });
  const documentIds = documents.map((d) => d.id);

  await prisma.documentReview.deleteMany({
    where: { OR: [{ documentId: { in: documentIds } }, { reviewerId: { in: ids } }] },
  });
  await prisma.document.deleteMany({ where: { id: { in: documentIds } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe('review queue', () => {
  it('lists pending current documents oldest first, for staff only', async () => {
    const applicant = await makeUser('applicant');
    const officer = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const older = await makeDocument(applicant, { uploadedAt: new Date(Date.now() - 2 * DAY) });
    const newer = await makeDocument(applicant);
    const approved = await makeDocument(applicant, { status: 'APPROVED' });
    const replaced = await makeDocument(applicant, { isCurrent: false });

    const res = await officer.agent.get(`/api/reviews/queue?applicantId=${applicant.id}`);
    const ids = res.body.data.documents.map((d) => d.id);

    expect(res.statusCode).toBe(200);
    expect(ids).toEqual([older.id, newer.id]);
    expect(ids).not.toContain(approved.id);
    expect(ids).not.toContain(replaced.id);
    expect(res.body.data.documents[0].applicant.id).toBe(applicant.id);

    const asApplicant = await (await login(applicant)).agent.get('/api/reviews/queue');
    const anonymous = await request(app).get('/api/reviews/queue');
    expect(asApplicant.statusCode).toBe(403);
    expect(anonymous.statusCode).toBe(401);
  });

  it('filters by assignment', async () => {
    const applicant = await makeUser('applicant');
    const officerUser = await makeUser('officer', 'VERIFICATION_OFFICER');
    const officer = await login(officerUser);
    const mine = await makeDocument(applicant, { assignedOfficerId: officerUser.id });
    const free = await makeDocument(applicant);

    const base = `/api/reviews/queue?applicantId=${applicant.id}`;
    const me = await officer.agent.get(`${base}&assigned=me`);
    const unassigned = await officer.agent.get(`${base}&assigned=unassigned`);

    expect(me.body.data.documents.map((d) => d.id)).toEqual([mine.id]);
    expect(unassigned.body.data.documents.map((d) => d.id)).toEqual([free.id]);
  });
});

describe('claiming, releasing, assigning', () => {
  it('lets one officer claim, blocks another, and allows release', async () => {
    const applicant = await makeUser('applicant');
    const first = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const second = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const admin = await login(await makeUser('admin', 'ADMIN'));
    const doc = await makeDocument(applicant);
    const url = (action) => `/api/reviews/documents/${doc.id}/${action}`;

    const claimed = await post(first, url('claim'));
    const again = await post(first, url('claim'));
    const blocked = await post(second, url('claim'));
    const wrongRelease = await post(second, url('release'));
    const adminRelease = await post(admin, url('release'));
    const reclaim = await post(second, url('claim'));

    expect(claimed.statusCode).toBe(200);
    expect(claimed.body.data.document.assignedOfficer.id).toBe(first.user.id);
    expect(again.statusCode).toBe(200);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.body.error.code).toBe('ALREADY_ASSIGNED');
    expect(wrongRelease.statusCode).toBe(403);
    expect(adminRelease.statusCode).toBe(200);
    expect(adminRelease.body.data.document.assignedOfficer).toBeNull();
    expect(reclaim.statusCode).toBe(200);
  });

  it('lets only admins assign, only to active officers, and notifies the officer', async () => {
    const applicant = await makeUser('applicant');
    const officerUser = await makeUser('officer', 'VERIFICATION_OFFICER');
    const officer = await login(officerUser);
    const admin = await login(await makeUser('admin', 'ADMIN'));
    const doc = await makeDocument(applicant);
    const url = `/api/reviews/documents/${doc.id}/assign`;

    const byOfficer = await post(officer, url, { officerId: officerUser.id });
    const toApplicant = await post(admin, url, { officerId: applicant.id });
    const ok = await post(admin, url, { officerId: officerUser.id });

    expect(byOfficer.statusCode).toBe(403);
    expect(toApplicant.statusCode).toBe(400);
    expect(toApplicant.body.error.code).toBe('INVALID_OFFICER');
    expect(ok.statusCode).toBe(200);
    expect(ok.body.data.document.assignedOfficer.id).toBe(officerUser.id);

    const notification = await prisma.notification.findFirst({
      where: { userId: officerUser.id, title: 'Document assigned to you' },
    });
    expect(notification).not.toBeNull();
  });
});

describe('decisions', () => {
  it('approves, recording the review, a notification, and an audit entry', async () => {
    const applicantUser = await makeUser('applicant');
    const officerUser = await makeUser('officer', 'VERIFICATION_OFFICER');
    const officer = await login(officerUser);
    const doc = await makeDocument(applicantUser);

    const res = await decide(officer, doc.id, { decision: 'APPROVED' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.document.status).toBe('APPROVED');
    expect(res.body.data.document.assignedOfficer.id).toBe(officerUser.id);

    const review = await prisma.documentReview.findFirst({ where: { documentId: doc.id } });
    expect(review.previousStatus).toBe('PENDING');
    expect(review.newStatus).toBe('APPROVED');
    expect(review.reviewerId).toBe(officerUser.id);

    const notification = await prisma.notification.findFirst({
      where: { userId: applicantUser.id, type: 'DOCUMENT_STATUS_CHANGED' },
    });
    expect(notification.title).toBe('Document approved');

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'DOCUMENT_REVIEWED', targetId: doc.id, actorId: officerUser.id },
    });
    expect(audit.metadata.decision).toBe('APPROVED');
  });

  it('requires an explanation to reject, and shows it to the applicant', async () => {
    const applicantUser = await makeUser('applicant');
    const officer = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const applicant = await login(applicantUser);
    const doc = await makeDocument(applicantUser);

    const missing = await decide(officer, doc.id, { decision: 'REJECTED' });
    const tooShort = await decide(officer, doc.id, { decision: 'REJECTED', note: 'no' });
    const ok = await decide(officer, doc.id, {
      decision: 'REJECTED',
      note: 'The scan is blurry. Please upload a clearer copy.',
    });

    expect(missing.statusCode).toBe(400);
    expect(tooShort.statusCode).toBe(400);
    expect(ok.statusCode).toBe(200);

    const asApplicant = await applicant.agent.get(`/api/documents/${doc.id}`);
    const review = asApplicant.body.data.document.reviews[0];
    expect(asApplicant.body.data.document.status).toBe('REJECTED');
    expect(review.note).toBe('The scan is blurry. Please upload a clearer copy.');
    expect(review.reviewerRole).toBe('VERIFICATION_OFFICER');
    expect(review.reviewerName).toBeUndefined();

    const asStaff = await officer.agent.get(`/api/documents/${doc.id}`);
    expect(asStaff.body.data.document.reviews[0].reviewerName).toBe('Test officer');

    const notification = await prisma.notification.findFirst({
      where: { userId: applicantUser.id, title: 'Document rejected' },
    });
    expect(notification.message).toContain('The scan is blurry');
  });

  it('keeps applicants out and respects assignment', async () => {
    const applicantUser = await makeUser('applicant');
    const applicant = await login(applicantUser);
    const owner = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const other = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const admin = await login(await makeUser('admin', 'ADMIN'));
    const doc = await makeDocument(applicantUser);

    await post(owner, `/api/reviews/documents/${doc.id}/claim`);

    const byApplicant = await decide(applicant, doc.id, { decision: 'APPROVED' });
    const byOther = await decide(other, doc.id, { decision: 'APPROVED' });
    const byAdmin = await decide(admin, doc.id, { decision: 'APPROVED' });

    expect(byApplicant.statusCode).toBe(403);
    expect(byOther.statusCode).toBe(403);
    expect(byOther.body.error.code).toBe('ASSIGNED_TO_ANOTHER');
    expect(byAdmin.statusCode).toBe(200);
    expect(byAdmin.body.data.document.assignedOfficer.id).toBe(owner.user.id);
  });

  it('refuses to review a document twice or after it was replaced', async () => {
    const applicantUser = await makeUser('applicant');
    const officer = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const doc = await makeDocument(applicantUser);
    const replaced = await makeDocument(applicantUser, { isCurrent: false });

    await decide(officer, doc.id, { decision: 'APPROVED' });
    const twice = await decide(officer, doc.id, { decision: 'REJECTED', note: 'Changed my mind.' });
    const old = await decide(officer, replaced.id, { decision: 'APPROVED' });

    expect(twice.statusCode).toBe(409);
    expect(twice.body.error.code).toBe('NOT_REVIEWABLE');
    expect(old.statusCode).toBe(409);
  });

  it('lets exactly one of two simultaneous decisions win', async () => {
    const applicantUser = await makeUser('applicant');
    const first = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const second = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const doc = await makeDocument(applicantUser);

    const results = await Promise.all([
      decide(first, doc.id, { decision: 'APPROVED' }),
      decide(second, doc.id, { decision: 'REJECTED', note: 'Details do not match.' }),
    ]);

    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(await prisma.documentReview.count({ where: { documentId: doc.id } })).toBe(1);
  });

  it('supports the full cycle: reject, replace, approve', async () => {
    const applicantUser = await makeUser('applicant');
    const applicant = await login(applicantUser);
    const officer = await login(await makeUser('officer', 'VERIFICATION_OFFICER'));
    const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');

    const first = await applicant.agent
      .post('/api/documents')
      .set('X-CSRF-Token', applicant.csrf)
      .field('category', 'PROOF_OF_ADDRESS')
      .attach('file', pdf, { filename: 'bill.pdf', contentType: 'application/pdf' });
    const firstId = first.body.data.document.id;

    await decide(officer, firstId, {
      decision: 'NEEDS_CORRECTION',
      note: 'The address page is missing.',
    });

    const second = await applicant.agent
      .post('/api/documents')
      .set('X-CSRF-Token', applicant.csrf)
      .field('replacesId', firstId)
      .attach('file', pdf, { filename: 'bill-complete.pdf', contentType: 'application/pdf' });
    expect(second.statusCode).toBe(201);

    const approved = await decide(officer, second.body.data.document.id, { decision: 'APPROVED' });
    expect(approved.body.data.document.version).toBe(2);
    expect(approved.body.data.document.status).toBe('APPROVED');

    // Clean up the real files this test wrote.
    const storage = require('../src/services/storage.service');
    const rows = await prisma.document.findMany({ where: { applicantId: applicantUser.id } });
    for (const row of rows) await storage.deleteFile(row.storageKey);
  });
});
