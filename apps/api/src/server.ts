import { createApp } from './app.js';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { sendUpcomingBookingReminders } from './modules/bookings/bookings.service.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, docs: `${env.API_URL}/api/docs` },
    'LocalBook API server started',
  );
});

// Run booking reminder check every 30 minutes in non-test environments
let reminderTimer: NodeJS.Timeout | null = null;
if (env.NODE_ENV !== 'test') {
  reminderTimer = setInterval(() => {
    sendUpcomingBookingReminders().catch((err) => {
      logger.error({ err }, 'Scheduled booking reminder run failed');
    });
  }, 30 * 60 * 1000);
  reminderTimer.unref();
}

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down LocalBook API gracefully...');
  if (reminderTimer) clearInterval(reminderTimer);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
