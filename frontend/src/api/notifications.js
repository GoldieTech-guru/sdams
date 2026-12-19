import api from './client';

// Lets the header bell refresh straight away.
const announce = () => window.dispatchEvent(new Event('notifications:changed'));

export async function listNotifications(params) {
  const res = await api.get('/notifications', { params });
  return { notifications: res.data.data.notifications, meta: res.data.meta };
}

export async function getUnreadCount() {
  const res = await api.get('/notifications/unread-count');
  return res.data.data.unreadCount;
}

export async function markRead(id) {
  const res = await api.post(`/notifications/${id}/read`);
  announce();
  return res.data.data.notification;
}

export async function markAllRead() {
  const res = await api.post('/notifications/read-all');
  announce();
  return res.data.data.updated;
}