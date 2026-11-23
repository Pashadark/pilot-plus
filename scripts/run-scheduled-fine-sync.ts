import { prisma } from '@/database/prisma/client';
import { enqueueLeasePaymentReminders } from '@/modules/bot-api/lease-payment-reminders';
import {
  enqueueDailyOperationsDigests,
  enqueueOperationalAlerts,
  enqueueReturnReminders,
} from '@/modules/bot-api/notifications';
import { syncDueCompanyFines } from '@/modules/bot-api/scheduled-fine-sync';

async function main() {
  try {
    const startedAt = new Date();
    const notificationCollectors = await Promise.allSettled([
      enqueueReturnReminders(startedAt),
      enqueueDailyOperationsDigests(startedAt),
      enqueueLeasePaymentReminders(startedAt),
      enqueueOperationalAlerts(startedAt),
    ]);
    const failedCollectors = notificationCollectors.filter(
      (result) => result.status === 'rejected',
    );
    if (failedCollectors.length) {
      console.error(
        JSON.stringify({
          event: 'scheduled-notification-collection-failed',
          startedAt: startedAt.toISOString(),
          failedCollectors: failedCollectors.length,
        }),
      );
    }
    const claimed = await syncDueCompanyFines(startedAt);
    console.log(
      JSON.stringify({
        event: 'scheduled-fine-sync-complete',
        startedAt: startedAt.toISOString(),
        claimed,
        failedNotificationCollectors: failedCollectors.length,
      }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Scheduled fine sync runner failed', error);
  process.exitCode = 1;
});
