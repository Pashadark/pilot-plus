'use client';

import { useEffect, useRef, useState } from 'react';
import { FiCheckCircle, FiLoader, FiPlay, FiXCircle } from 'react-icons/fi';

import { Button } from '@/shared/ui/Button';

import type { ActiveCheckResult, SystemCheckKey } from './active-check-types';

const names: Record<SystemCheckKey, string> = {
  host: 'сервер',
  timeweb: 'Timeweb',
  'bot-host': 'сервер ботов',
  'bot-process': 'рабочий бот',
  telegram: 'очередь Telegram',
  avito: 'Авито',
  glonasssoft: 'ГЛОНАССSoft',
  'rental-documents': 'документы аренды',
  'return-media': 'медиа возврата',
  'client-documents': 'документы клиентов',
  api: 'API',
  postgresql: 'PostgreSQL',
  redis: 'Redis',
  mqtt: 'MQTT',
  clamav: 'ClamAV',
};

const stateClasses = {
  healthy: 'text-[var(--color-success)]',
  degraded: 'text-[var(--color-warning)]',
  unavailable: 'text-[var(--color-danger)]',
  unconfigured: 'text-[var(--color-text-secondary)]',
} as const;

async function readResult(response: Response): Promise<ActiveCheckResult> {
  if (!response.ok) throw new Error('CHECK_FAILED');
  return (await response.json()) as ActiveCheckResult;
}

export function SystemCheckControl({ checkKey }: { checkKey: SystemCheckKey }) {
  const [result, setResult] = useState<ActiveCheckResult | null>(null);
  const [running, setRunning] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async () => {
    if (running) return;
    setRunning(true);
    try {
      let next = await readResult(
        await fetch(`/api/system/checks/${checkKey}`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          body: '{}',
        }),
      );
      if (!alive.current) return;
      setResult(next);

      for (
        let attempt = 0;
        next.checkId && next.delivery?.status === 'pending' && attempt < 13;
        attempt += 1
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 1_500));
        if (!alive.current) return;
        next = await readResult(
          await fetch(`/api/system/checks/${checkKey}/${next.checkId}`, {
            cache: 'no-store',
          }),
        );
        if (!alive.current) return;
        setResult(next);
      }
      if (next.delivery?.status === 'pending' && alive.current) {
        setResult({
          ...next,
          state: 'unavailable',
          message: 'Бот не подтвердил доставку за 20 секунд.',
          errorCode: 'TELEGRAM_DELIVERY_TIMEOUT',
          delivery: { status: 'error' },
        });
      }
    } catch {
      if (alive.current) {
        setResult({
          key: checkKey,
          state: 'unavailable',
          checkedAt: new Date().toISOString(),
          latencyMs: 0,
          message: 'Не удалось выполнить проверку.',
          errorCode: 'CHECK_FAILED',
        });
      }
    } finally {
      if (alive.current) setRunning(false);
    }
  };

  return (
    <div className="border-t px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          loading={running}
          leadingIcon={running ? <FiLoader className="animate-spin" /> : <FiPlay />}
          aria-label={`Проверить ${names[checkKey]}`}
          onClick={() => void run()}
        >
          {running ? 'Проверяем…' : 'Проверить'}
        </Button>
        {result && (
          <span className="text-xs tabular-nums text-[var(--color-text-secondary)]">
            {result.latencyMs} мс
          </span>
        )}
      </div>
      {result && (
        <p
          role="status"
          className={`mt-3 flex items-start gap-2 text-xs leading-5 ${stateClasses[result.state]}`}
        >
          {result.state === 'healthy' ? (
            <FiCheckCircle className="mt-0.5 shrink-0" />
          ) : result.delivery?.status === 'pending' ? (
            <FiLoader className="mt-0.5 shrink-0 animate-spin" />
          ) : (
            <FiXCircle className="mt-0.5 shrink-0" />
          )}
          <span>{result.message}</span>
        </p>
      )}
    </div>
  );
}
