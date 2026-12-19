const bcrypt = require('bcrypt');
const config = require('../config/env');

// Tests use a low cost factor so they run quickly. Real use is always 12.
const ROUNDS = config.nodeEnv === 'test' ? 4 : 12;

const hashPassword = (plain) => bcrypt.hash(plain, ROUNDS);
const verifyPassword = (plain, hash) => bcrypt.compare(plain, hash);

// A hash to compare against when the email is unknown, so response time
// doesn't reveal whether an account exists.
let dummyHashPromise;
const getDummyHash = () => {
  if (!dummyHashPromise) dummyHashPromise = bcrypt.hash('not-a-real-password', ROUNDS);
  return dummyHashPromise;
};

module.exports = { hashPassword, verifyPassword, getDummyHash };
