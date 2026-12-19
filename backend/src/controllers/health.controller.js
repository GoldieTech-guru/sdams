const prisma = require('../lib/prisma');

function getHealth(_req, res) {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'sdams-api',
      timestamp: new Date().toISOString(),
    },
  });
}

async function getDbHealth(_req, res, next) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      data: { status: 'ok', database: 'reachable', timestamp: new Date().toISOString() },
    });
  } catch (_err) {
    const error = new Error('Database unavailable');
    error.status = 503;
    error.code = 'DB_UNAVAILABLE';
    next(error);
  }
}

module.exports = { getHealth, getDbHealth };
