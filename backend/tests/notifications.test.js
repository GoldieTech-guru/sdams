const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';

let passwordHash;
let userCounter = 0;

async function makeUser(name) {
  userCounter += 1;
  return prisma.user.create({
    data: {
      email: `notify-test-${name}-${userCounter}-${stamp}@example.com`,
      fullName: `Test ${name}`,
      passwordHash,
    },
  });
}

async function login(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  return { agent, csrf: res.body.data.csrfToken, user };
}

const notify = (userId, overrides = {}) =>
  prisma.notification.create({
    data: {
      userId,
      type: 'SYSTEM',
      title: `Title ${crypto.randomUUID()}`,
      message: 'Message',
      ...overrides,
    },
  });

const post = (who, url) => who.agent.post(url).set('X-CSRF-Token', who.csrf).send({});

beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
});

afterAll(async () => {
  // Notifications are removed together with their users.
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'notify-test-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe('notifications', () => {
  it('lists only your own, newest first, with an unread count', async () => {
    const me = await makeUser('me');
    const other = await makeUser('other');
    const who = await login(me);
    const oldest = await notify(me.id, { createdAt: new Date(Date.now() - 60000) });
    const newest = await notify(me.id);
    await notify(me.id, { isRead: true, readAt: new Date() });
    const theirs = await notify(other.id);

    const res = await who.agent.get('/api/notifications');
    const ids = res.body.data.notifications.map((n) => n.id);

    expect(res.statusCode).toBe(200);
    expect(ids).not.toContain(theirs.id);
    expect(ids.indexOf(newest.id)).toBeLessThan(ids.indexOf(oldest.id));
    expect(res.body.meta.total).toBe(3);
    expect(res.body.meta.unreadCount).toBe(2);

    const unread = await who.agent.get('/api/notifications?unread=true');
    expect(unread.body.data.notifications).toHaveLength(2);

    const count = await who.agent.get('/api/notifications/unread-count');
    expect(count.body.data.unreadCount).toBe(2);
  });

  it("marks one as read, safely and repeatedly, but not someone else's", async () => {
    const me = await makeUser('me');
    const other = await makeUser('other');
    const who = await login(me);
    const mine = await notify(me.id);
    const theirs = await notify(other.id);

    const first = await post(who, `/api/notifications/${mine.id}/read`);
    const second = await post(who, `/api/notifications/${mine.id}/read`);
    const foreign = await post(who, `/api/notifications/${theirs.id}/read`);

    expect(first.statusCode).toBe(200);
    expect(first.body.data.notification.isRead).toBe(true);
    expect(second.statusCode).toBe(200);
    expect(foreign.statusCode).toBe(404);

    const untouched = await prisma.notification.findUnique({ where: { id: theirs.id } });
    expect(untouched.isRead).toBe(false);
  });

  it('marks everything read, and only your own', async () => {
    const me = await makeUser('me');
    const other = await makeUser('other');
    const who = await login(me);
    await notify(me.id);
    await notify(me.id);
    const theirs = await notify(other.id);

    const res = await post(who, '/api/notifications/read-all');

    expect(res.body.data.updated).toBe(2);
    expect((await who.agent.get('/api/notifications/unread-count')).body.data.unreadCount).toBe(0);
    expect((await prisma.notification.findUnique({ where: { id: theirs.id } })).isRead).toBe(false);
  });

  it('requires sign-in and a CSRF token, and paginates', async () => {
    const me = await makeUser('me');
    const who = await login(me);
    await notify(me.id);
    await notify(me.id);

    const anonymous = await request(app).get('/api/notifications');
    const noCsrf = await who.agent.post('/api/notifications/read-all').send({});
    const page = await who.agent.get('/api/notifications?pageSize=1&page=2');

    expect(anonymous.statusCode).toBe(401);
    expect(noCsrf.statusCode).toBe(403);
    expect(page.body.data.notifications).toHaveLength(1);
    expect(page.body.meta).toMatchObject({ page: 2, pageSize: 1, total: 2 });
  });
});
