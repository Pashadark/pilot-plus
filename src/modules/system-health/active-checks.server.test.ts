import { describe, expect, it, vi } from 'vitest';

import { createActiveSystemCheckRunner } from './active-checks.server';
import { isSystemCheckKey } from './active-check-types';

const card = {
  key: 'postgresql',
  label: 'PostgreSQL',
  status: 'healthy' as const,
  checkedAt: '2026-11-21T09:00:00.000Z',
  message: 'Сервис доступен.',
  metrics: [{ label: 'Время проверки', value: '4 мс' }],
};

describe('active system checks', () => {
  it('accepts only fixed card keys', () => {
    expect(isSystemCheckKey('postgresql')).toBe(true);
    expect(isSystemCheckKey('systemctl restart postgresql')).toBe(false);
  });

  it('returns a normalized result for a live monitor card', async () => {
    const loadCard = vi.fn().mockResolvedValue(card);
    let monotonic = 10;
    const run = createActiveSystemCheckRunner({
      loadCard,
      now: () => new Date('2026-11-21T09:00:01.000Z'),
      monotonic: () => (monotonic += 7),
      timeoutMs: 100,
      cooldownMs: 30_000,
    });

    await expect(run('postgresql', 'user-1')).resolves.toEqual({
      key: 'postgresql',
      state: 'healthy',
      checkedAt: '2026-11-21T09:00:01.000Z',
      latencyMs: 7,
      message: 'Сервис доступен.',
      errorCode: null,
    });
  });

  it('does not expose a raw adapter error', async () => {
    const run = createActiveSystemCheckRunner({
      loadCard: vi.fn().mockRejectedValue(new Error('secret-token-value')),
      now: () => new Date('2026-11-21T09:00:01.000Z'),
      monotonic: () => 10,
      timeoutMs: 100,
      cooldownMs: 30_000,
    });

    const result = await run('postgresql', 'user-1');
    expect(result).toMatchObject({
      state: 'unavailable',
      errorCode: 'POSTGRESQL_CHECK_FAILED',
    });
    expect(JSON.stringify(result)).not.toContain('secret-token-value');
  });

  it('reuses a recent result for the same user and card', async () => {
    const loadCard = vi.fn().mockResolvedValue(card);
    const run = createActiveSystemCheckRunner({
      loadCard,
      now: () => new Date('2026-11-21T09:00:01.000Z'),
      monotonic: () => 10,
      timeoutMs: 100,
      cooldownMs: 30_000,
    });

    const first = await run('postgresql', 'user-1');
    const second = await run('postgresql', 'user-1');

    expect(second).toEqual(first);
    expect(loadCard).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent checks for the same user and component', async () => {
    let resolveCard!: (value: typeof card) => void;
    const loadCard = vi.fn(
      () =>
        new Promise<typeof card>((resolve) => {
          resolveCard = resolve;
        }),
    );
    const run = createActiveSystemCheckRunner({
      loadCard,
      now: () => new Date('2026-11-21T09:00:01.000Z'),
      monotonic: () => 10,
      timeoutMs: 100,
      cooldownMs: 30_000,
    });

    const first = run('postgresql', 'user-1');
    const second = run('postgresql', 'user-1');
    resolveCard(card);
    await expect(Promise.all([first, second])).resolves.toHaveLength(2);
    expect(loadCard).toHaveBeenCalledTimes(1);
  });
});
