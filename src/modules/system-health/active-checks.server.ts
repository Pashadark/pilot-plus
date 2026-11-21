import 'server-only';

import { getMonitorCard } from './monitor-server';
import type { MonitorCard, MonitorState } from './monitor-model';
import type { ActiveCheckResult, ActiveCheckState, SystemCheckKey } from './active-check-types';

interface ActiveCheckDependencies {
  loadCard: (key: SystemCheckKey) => Promise<MonitorCard | null>;
  now: () => Date;
  monotonic: () => number;
  timeoutMs: number;
  cooldownMs: number;
}

function resultState(status: MonitorState): ActiveCheckState {
  if (status === 'disabled') return 'unconfigured';
  if (status === 'unknown') return 'unavailable';
  return status;
}

function errorCode(key: SystemCheckKey) {
  return `${key.replaceAll('-', '_').toUpperCase()}_CHECK_FAILED`;
}

async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('ACTIVE_CHECK_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function createActiveSystemCheckRunner(dependencies: ActiveCheckDependencies) {
  const recent = new Map<string, { expiresAt: number; result: ActiveCheckResult }>();
  const inFlight = new Map<string, Promise<ActiveCheckResult>>();

  return async function runActiveSystemCheck(
    key: SystemCheckKey,
    actorUserId: string,
  ): Promise<ActiveCheckResult> {
    const cacheKey = `${actorUserId}:${key}`;
    const now = dependencies.now();
    const cached = recent.get(cacheKey);
    if (cached && cached.expiresAt > now.getTime()) return cached.result;
    const pending = inFlight.get(cacheKey);
    if (pending) return pending;

    const work = (async () => {
      const startedAt = dependencies.monotonic();
      let result: ActiveCheckResult;
      try {
        const card = await withTimeout(dependencies.loadCard(key), dependencies.timeoutMs);
        if (!card) throw new Error('ACTIVE_CHECK_CARD_MISSING');
        result = {
          key,
          state: resultState(card.status),
          checkedAt: now.toISOString(),
          latencyMs: Math.max(0, Math.round(dependencies.monotonic() - startedAt)),
          message: card.message,
          errorCode:
            card.status === 'unknown'
              ? `${key.replaceAll('-', '_').toUpperCase()}_UNCONFIRMED`
              : null,
        };
      } catch {
        result = {
          key,
          state: 'unavailable',
          checkedAt: now.toISOString(),
          latencyMs: Math.max(0, Math.round(dependencies.monotonic() - startedAt)),
          message: 'Не удалось подтвердить работу компонента.',
          errorCode: errorCode(key),
        };
      }
      recent.set(cacheKey, { expiresAt: now.getTime() + dependencies.cooldownMs, result });
      return result;
    })();
    inFlight.set(cacheKey, work);
    try {
      return await work;
    } finally {
      inFlight.delete(cacheKey);
    }
  };
}

export const runActiveSystemCheck = createActiveSystemCheckRunner({
  loadCard: getMonitorCard,
  now: () => new Date(),
  monotonic: () => performance.now(),
  timeoutMs: 8_000,
  cooldownMs: 30_000,
});
