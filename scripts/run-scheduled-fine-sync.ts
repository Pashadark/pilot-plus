import { prisma } from '@/database/prisma/client';
import { syncDueCompanyFines } from '@/modules/bot-api/scheduled-fine-sync';

async function main() {
  try {
    const startedAt = new Date();
    const claimed = await syncDueCompanyFines(startedAt);
    console.log(
      JSON.stringify({
        event: 'scheduled-fine-sync-complete',
        startedAt: startedAt.toISOString(),
        claimed,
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
