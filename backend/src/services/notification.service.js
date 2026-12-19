const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  message: true,
  linkPath: true,
  isRead: true,
  readAt: true,
  createdAt: true,
};

async function list({ userId, query }) {
  const where = { userId, ...(query.unread ? { isRead: false } : {}) };

  const [total, unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.notification.findMany({
      where,
      select: NOTIFICATION_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    notifications,
    meta: { page: query.page, pageSize: query.pageSize, total, unreadCount },
  };
}

const unreadCount = (userId) => prisma.notification.count({ where: { userId, isRead: false } });

// Idempotent: marking an already-read notification is fine. Someone else's is "not found".
async function markRead({ userId, id }) {
  await prisma.notification.updateMany({
    where: { id, userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });

  const notification = await prisma.notification.findFirst({
    where: { id, userId },
    select: NOTIFICATION_SELECT,
  });
  if (!notification) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
  return notification;
}

async function markAllRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return result.count;
}

module.exports = { list, unreadCount, markRead, markAllRead };
