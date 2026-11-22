import { describe, expect, it, vi } from 'vitest';

import { syncDueCompanyFines } from './scheduled-fine-sync';

describe('scheduled fine sync', () => {
  it('claims one due integration per tick so provider syncs stay within worker limits', async () => {
    const database = {
      fineIntegration: {
        findMany: vi.fn().mockResolvedValue([{ companyId: 'company-1' }]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const sync = vi.fn().mockResolvedValue(undefined);
    const now = new Date('2026-09-07T09:00:00Z');

    await expect(syncDueCompanyFines(now, database as never, sync)).resolves.toBe(1);

    expect(database.fineIntegration.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 1,
        where: expect.objectContaining({
          enabled: true,
          OR: expect.arrayContaining([
            { lastAttemptAt: null },
            { lastAttemptAt: { lt: new Date('2026-09-07T06:00:00Z') } },
          ]),
        }),
      }),
    );
    expect(sync).toHaveBeenCalledOnce();
  });

  it('does not call the provider when another worker already claimed the interval', async () => {
    const database = {
      fineIntegration: {
        findMany: vi.fn().mockResolvedValue([{ companyId: 'company-1' }]),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const sync = vi.fn();

    await expect(
      syncDueCompanyFines(new Date('2026-09-07T09:00:00Z'), database as never, sync),
    ).resolves.toBe(0);
    expect(sync).not.toHaveBeenCalled();
  });

  it('checks due integrations regardless of the bot polling second', async () => {
    const database = {
      fineIntegration: {
        findMany: vi.fn().mockResolvedValue([{ companyId: 'company-1' }]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const sync = vi.fn().mockResolvedValue(undefined);

    await expect(
      syncDueCompanyFines(new Date('2026-09-07T09:00:30Z'), database as never, sync),
    ).resolves.toBe(1);
    expect(database.fineIntegration.findMany).toHaveBeenCalledOnce();
    expect(sync).toHaveBeenCalledWith('company-1');
  });
});
