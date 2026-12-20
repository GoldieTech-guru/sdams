import api, { setCsrfToken } from './client';

export async function me() {
  const res = await api.get('/auth/me');
  return res.data.data;
}

// portal: 'applicant' or 'staff', whichever sign-in page the person used.
export async function login({ email, password, portal }) {
  const res = await api.post('/auth/login', { email, password, portal });
  return res.data.data;
}

export async function register({ fullName, email, password }) {
  const res = await api.post('/auth/register', { fullName, email, password });
  return res.data.data;
}

export async function logout() {
  await api.post('/auth/logout');
}

export async function changePassword({ currentPassword, newPassword }) {
  const res = await api.post('/auth/change-password', { currentPassword, newPassword });
  // The server starts a fresh session for this device, so keep its new CSRF token.
  setCsrfToken(res.data.data.csrfToken);
}