interface LiveMapSubscriber {
  subscribe(channel: string, listener: (message: string) => void): Promise<unknown>;
  unsubscribe(channel: string): Promise<unknown>;
  quit(): Promise<unknown>;
}

interface LiveMapStreamOptions {
  channels: string[];
  subscriber: LiveMapSubscriber;
  loadSnapshot(): Promise<unknown[]>;
  signal: AbortSignal;
  heartbeatMs?: number;
  minSnapshotIntervalMs?: number;
}

const encoder = new TextEncoder();

export function createLiveMapStream(options: LiveMapStreamOptions): ReadableStream<Uint8Array> {
  let closed = false;
  let refreshing = false;
  let refreshQueued = false;
  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSnapshotAt = Number.NEGATIVE_INFINITY;
  let resumeQueuedSnapshot: (() => void) | null = null;
  const minSnapshotIntervalMs = options.minSnapshotIntervalMs ?? 5_000;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const enqueue = (value: string) => {
        if (!closed) controller.enqueue(encoder.encode(value));
      };
      const snapshot = async () => {
        refreshing = true;
        try {
          const vehicles = await options.loadSnapshot();
          enqueue(`event: snapshot\ndata: ${JSON.stringify({ vehicles })}\n\n`);
          lastSnapshotAt = Date.now();
        } finally {
          refreshing = false;
        }
      };
      const flushQueuedSnapshot = async () => {
        if (closed || refreshing || !refreshQueued) return;
        if ((controller.desiredSize ?? 0) <= 0) return;
        refreshQueued = false;
        await snapshot();
        if (refreshQueued) queueSnapshot();
      };
      const queueSnapshot = () => {
        refreshQueued = true;
        if (closed || refreshing || refreshTimer) return;
        const delay = Math.max(0, minSnapshotIntervalMs - (Date.now() - lastSnapshotAt));
        refreshTimer = setTimeout(() => {
          refreshTimer = null;
          void flushQueuedSnapshot();
        }, delay);
      };
      resumeQueuedSnapshot = () => {
        if (refreshQueued) queueSnapshot();
      };
      const cleanup = async () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        if (refreshTimer) clearTimeout(refreshTimer);
        // Close the controller before asynchronous Redis cleanup. Otherwise a
        // concurrent consumer cancellation can close the stream while we are
        // awaiting unsubscribe(), causing ERR_INVALID_STATE here.
        try {
          controller.close();
        } catch (error) {
          if (!(error instanceof TypeError) || !String(error.message).includes('already closed')) {
            throw error;
          }
        }
        await Promise.allSettled(
          options.channels.map((channel) => options.subscriber.unsubscribe(channel)),
        );
        await Promise.resolve(options.subscriber.quit()).catch(() => undefined);
      };
      options.signal.addEventListener('abort', () => void cleanup(), { once: true });
      if (options.signal.aborted) return cleanup();
      for (const channel of options.channels) {
        await options.subscriber.subscribe(channel, queueSnapshot);
      }
      await snapshot();
      if (refreshQueued) queueSnapshot();
      heartbeat = setInterval(
        () => enqueue(`: heartbeat ${Date.now()}\n\n`),
        options.heartbeatMs ?? 15_000,
      );
    },
    pull() {
      resumeQueuedSnapshot?.();
    },
    async cancel() {
      if (closed) return;
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (refreshTimer) clearTimeout(refreshTimer);
      await Promise.allSettled(
        options.channels.map((channel) => options.subscriber.unsubscribe(channel)),
      );
      await Promise.resolve(options.subscriber.quit()).catch(() => undefined);
    },
  });
}
