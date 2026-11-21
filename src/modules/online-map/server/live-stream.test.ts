import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLiveMapStream } from './live-stream';

afterEach(() => vi.useRealTimers());

describe('SSE живой карты', () => {
  it('объединяет частые GPS-события и не обновляет снимок чаще заданного интервала', async () => {
    vi.useFakeTimers();
    const listeners: Array<() => void> = [];
    const subscriber = {
      subscribe: vi.fn(async (_channel: string, next: () => void) => {
        listeners.push(next);
      }),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
      quit: vi.fn().mockResolvedValue(undefined),
    };
    const loadSnapshot = vi
      .fn()
      .mockResolvedValueOnce([{ id: 'vehicle-1', speedKph: 0 }])
      .mockResolvedValueOnce([{ id: 'vehicle-1', speedKph: 42 }]);
    const abort = new AbortController();
    const stream = createLiveMapStream({
      channels: ['pilot:map:company-a'],
      subscriber,
      loadSnapshot,
      signal: abort.signal,
      heartbeatMs: 60_000,
      minSnapshotIntervalMs: 5_000,
    });
    const reader = stream.getReader();

    await reader.read();
    listeners[0]?.();
    listeners[0]?.();
    listeners[0]?.();
    await Promise.resolve();

    expect(loadSnapshot).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(loadSnapshot).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await reader.read();
    expect(loadSnapshot).toHaveBeenCalledTimes(2);

    abort.abort();
    await reader.read();
    vi.useRealTimers();
  });

  it('не загружает и не складывает новый снимок, пока клиент не прочитал предыдущий', async () => {
    vi.useFakeTimers();
    const listeners: Array<() => void> = [];
    const subscriber = {
      subscribe: vi.fn(async (_channel: string, next: () => void) => {
        listeners.push(next);
      }),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
      quit: vi.fn().mockResolvedValue(undefined),
    };
    const loadSnapshot = vi.fn().mockResolvedValue([{ id: 'vehicle-1' }]);
    const abort = new AbortController();
    const stream = createLiveMapStream({
      channels: ['pilot:map:company-a'],
      subscriber,
      loadSnapshot,
      signal: abort.signal,
      heartbeatMs: 60_000,
      minSnapshotIntervalMs: 5_000,
    });

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(loadSnapshot).toHaveBeenCalledTimes(1);

    listeners[0]?.();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(loadSnapshot).toHaveBeenCalledTimes(1);

    const reader = stream.getReader();
    await reader.read();
    await vi.advanceTimersByTimeAsync(0);
    await reader.read();
    expect(loadSnapshot).toHaveBeenCalledTimes(2);

    abort.abort();
    await reader.read();
    vi.useRealTimers();
  });

  it('отправляет снимок сразу и после tenant-события, затем освобождает подписку', async () => {
    const listeners: Array<() => void> = [];
    const subscriber = {
      subscribe: vi.fn(async (_channel: string, next: () => void) => {
        listeners.push(next);
      }),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
      quit: vi.fn().mockResolvedValue(undefined),
    };
    const loadSnapshot = vi
      .fn()
      .mockResolvedValueOnce([{ id: 'vehicle-1', speedKph: 0 }])
      .mockResolvedValueOnce([{ id: 'vehicle-1', speedKph: 42 }]);
    const abort = new AbortController();
    const stream = createLiveMapStream({
      channels: ['pilot:map:company-a'],
      subscriber,
      loadSnapshot,
      signal: abort.signal,
      heartbeatMs: 60_000,
      minSnapshotIntervalMs: 0,
    });
    const reader = stream.getReader();
    const decoder = new TextDecoder();

    const initial = decoder.decode((await reader.read()).value);
    expect(initial).toContain('event: snapshot');
    expect(initial).toContain('"speedKph":0');

    listeners[0]?.();
    const updated = decoder.decode((await reader.read()).value);
    expect(updated).toContain('"speedKph":42');

    abort.abort();
    await reader.read();
    expect(subscriber.unsubscribe).toHaveBeenCalledWith('pilot:map:company-a');
    await vi.waitFor(() => expect(subscriber.quit).toHaveBeenCalled());
  });

  it('не закрывает контроллер повторно при одновременном abort и cancel', async () => {
    let releaseUnsubscribe: (() => void) | undefined;
    const subscriber = {
      subscribe: vi.fn().mockResolvedValue(undefined),
      unsubscribe: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            releaseUnsubscribe = resolve;
          }),
      ),
      quit: vi.fn().mockResolvedValue(undefined),
    };
    const abort = new AbortController();
    const stream = createLiveMapStream({
      channels: ['pilot:map:company-a'],
      subscriber,
      loadSnapshot: vi.fn().mockResolvedValue([]),
      signal: abort.signal,
    });
    const reader = stream.getReader();
    await reader.read();

    abort.abort();
    await expect(reader.cancel()).resolves.toBeUndefined();
    releaseUnsubscribe?.();
    await vi.waitFor(() => expect(subscriber.quit).toHaveBeenCalledOnce());
  });
});
