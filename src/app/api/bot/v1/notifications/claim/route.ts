import { z } from 'zod';

import { BotApiError, authenticateBotRequest, botErrorResponse } from '@/modules/bot-api/auth';
import {
  claimNotificationJobs,
  enqueueDailyOperationsDigests,
  enqueueOperationalAlerts,
  enqueueReturnReminders,
} from '@/modules/bot-api/notifications';
import { syncDueCompanyFines } from '@/modules/bot-api/scheduled-fine-sync';
import { enqueueLeasePaymentReminders } from '@/modules/bot-api/lease-payment-reminders';

const schema = z.object({
  workerId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u),
  audience: z.enum(['CLIENT', 'STAFF']).optional(),
});

let collectorsInFlight: Promise<unknown> | null = null;
let fineSyncInFlight: Promise<unknown> | null = null;

function collectNotificationSources(now: Date) {
  if (!collectorsInFlight) {
    collectorsInFlight = Promise.allSettled([
      enqueueReturnReminders(now),
      enqueueDailyOperationsDigests(now),
      enqueueLeasePaymentReminders(now),
      enqueueOperationalAlerts(now),
    ]).finally(() => {
      collectorsInFlight = null;
    });
  }
  return collectorsInFlight;
}

function startFineSync(now: Date) {
  if (fineSyncInFlight) return;
  fineSyncInFlight = syncDueCompanyFines(now)
    .catch((error: unknown) => {
      console.error('Scheduled fine sync failed', error);
    })
    .finally(() => {
      fineSyncInFlight = null;
    });
}

export async function POST(request: Request): Promise<Response> {
  try {
    await authenticateBotRequest(request);
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) throw new BotApiError('INVALID_REQUEST', 400);
    const now = new Date();
    // The client and staff bots poll independently. Only the staff worker schedules
    // shared jobs; both workers still claim and deliver their own audience immediately.
    if (parsed.data.audience !== 'CLIENT') {
      await collectNotificationSources(now);
      startFineSync(now);
    }
    return Response.json(
      {
        items: parsed.data.audience
          ? await claimNotificationJobs(
              new Date(),
              parsed.data.workerId,
              undefined,
              parsed.data.audience,
            )
          : await claimNotificationJobs(new Date(), parsed.data.workerId),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return botErrorResponse(error);
  }
}
