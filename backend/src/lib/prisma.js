const { PrismaClient } = require('@prisma/client');
const config = require('../config/env');

// One shared client for the whole app.
const prisma = new PrismaClient({
  log: config.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
});

module.exports = prisma;
