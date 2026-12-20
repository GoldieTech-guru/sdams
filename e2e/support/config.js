const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// The tests run their own API and web server on these ports, away from your dev servers.
const API_PORT = 4100;
const WEB_PORT = 5174;

function readBackendEnv() {
  try {
    return dotenv.parse(fs.readFileSync(path.join(__dirname, '../../backend/.env')));
  } catch {
    return {};
  }
}

const backendEnv = readBackendEnv();
const authDir = path.join(__dirname, '../.auth');

module.exports = {
  API_PORT,
  WEB_PORT,
  API_URL: `http://localhost:${API_PORT}`,
  WEB_URL: `http://localhost:${WEB_PORT}`,
  DEMO_PASSWORD: process.env.SEED_DEMO_PASSWORD || backendEnv.SEED_DEMO_PASSWORD || 'Demo-Passw0rd!2026',
  ACCOUNTS: {
    admin: 'admin@example.com',
    officer: 'officer@example.com',
    applicant: 'applicant1@example.com',
  },
  STATE: {
    admin: path.join(authDir, 'admin.json'),
    officer: path.join(authDir, 'officer.json'),
    applicant: path.join(authDir, 'applicant.json'),
  },
};