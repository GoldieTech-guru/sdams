// Development helper: sets admin@example.com back to the demo password (SEED_DEMO_PASSWORD).
require('dotenv').config({ quiet: true });
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run in production.');
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const password = process.env.SEED_DEMO_PASSWORD || 'Demo-Passw0rd!2026';
  const result = await prisma.user.updateMany({
    where: { email: 'admin@example.com' },
    data: {
      passwordHash: await bcrypt.hash(password, 12),
      passwordChangedAt: new Date(),
      isActive: true,
    },
  });

  if (result.count === 0) {
    console.log('No admin@example.com account found. Run "npm run db:seed" first.');
  } else {
    console.log('admin@example.com now uses the demo password from SEED_DEMO_PASSWORD.');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());