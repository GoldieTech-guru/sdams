import api from './client';
import { downloadFile } from './download';

export async function listUsers(params) {
  const res = await api.get('/admin/users', { params });
  return { users: res.data.data.users, meta: res.data.meta };
}

export async function createUser(body) {
  const res = await api.post('/admin/users', body);
  return res.data.data.user;
}

export async function setUserStatus(id, isActive) {
  const res = await api.patch(`/admin/users/${id}/status`, { isActive });
  return res.data.data.user;
}

export async function listAuditLogs(params) {
  const res = await api.get('/admin/audit-logs', { params });
  return { logs: res.data.data.logs, meta: res.data.meta };
}

export async function listAuditActions() {
  const res = await api.get('/admin/audit-logs/actions');
  return res.data.data.actions;
}

export async function getStats() {
  const res = await api.get('/admin/stats');
  return res.data.data.stats;
}

export const downloadReport = (kind, params) =>
  downloadFile(`/admin/reports/${kind}.csv`, `${kind}.csv`, params);