const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

const COOKIE_NAME = 'sdams_session';
const ALGORITHM = 'HS256';
const ISSUER = 'sdams-api';

function createSession(userId) {
  // The csrf secret lives inside the signed token. The browser gets a copy in
  // the JSON response and must echo it in the X-CSRF-Token header.
  // "at" is the creation time in milliseconds. After a password change, any
  // session created before that moment is rejected.
  const csrf = crypto.randomBytes(32).toString('hex');
  const token = jwt.sign({ csrf, at: Date.now() }, config.jwtSecret, {
    algorithm: ALGORITHM,
    issuer: ISSUER,
    subject: userId,
    expiresIn: `${config.sessionHours}h`,
  });
  return { token, csrf };
}

function verifySession(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM], issuer: ISSUER });
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'none',
    path: '/',
  };
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: config.sessionHours * 60 * 60 * 1000,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

module.exports = {
  COOKIE_NAME,
  createSession,
  verifySession,
  setSessionCookie,
  clearSessionCookie,
};