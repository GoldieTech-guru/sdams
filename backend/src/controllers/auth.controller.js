const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const { setSessionCookie, clearSessionCookie } = require('../utils/session');

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.valid.body, { ip: req.ip });
  res.status(201).json({ success: true, data: { user } });
});

const login = asyncHandler(async (req, res) => {
  const { user, token, csrf } = await authService.login(req.valid.body, { ip: req.ip });
  setSessionCookie(res, token);
  res.status(200).json({ success: true, data: { user, csrfToken: csrf } });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user, { ip: req.ip });
  clearSessionCookie(res);
  res.status(200).json({ success: true, data: { message: 'Signed out.' } });
});

// Also used by the frontend after a page reload to restore its CSRF token.
const me = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user, csrfToken: req.csrfToken } });
};

const changePassword = asyncHandler(async (req, res) => {
  const { token, csrf } = await authService.changePassword(
    { userId: req.user.id, ...req.valid.body },
    { ip: req.ip },
  );
  setSessionCookie(res, token);
  res.status(200).json({ success: true, data: { csrfToken: csrf } });
});

module.exports = { register, login, logout, me, changePassword };