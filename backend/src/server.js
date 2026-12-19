const app = require('./app');
const config = require('./config/env');
const prisma = require('./lib/prisma');

const server = app.listen(config.port, () => {
  console.log(`SDAMS API running on http://localhost:${config.port} (${config.nodeEnv})`);
});

// Finish in-flight requests and release database connections before exiting,
// so a redeploy never cuts a request in half.
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received. Shutting down...`);

  const forced = setTimeout(() => {
    console.error('Shutdown took too long. Forcing exit.');
    process.exit(1);
  }, 10000);
  forced.unref();

  server.close(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      process.exit(0);
    }
  });
  if (server.closeIdleConnections) server.closeIdleConnections();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));