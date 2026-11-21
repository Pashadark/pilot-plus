'use client';

import { useEffect, useRef, useState } from 'react';
import { FiAlertTriangle, FiRefreshCw, FiShield } from 'react-icons/fi';

import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Overlays';

import type { ServiceRestartStatus } from './restart-services.server';

const stateText: Record<ServiceRestartStatus['state'], string> = {
  accepted: 'Запрос принят',
  restarting: 'Сервисы перезапускаются',
  waiting: 'Ожидаем восстановления',
  healthy: 'Все сервисы снова работают',
  failed: 'Перезапуск завершился с ошибкой',
};

async function parseStatus(response: Response): Promise<ServiceRestartStatus> {
  if (!response.ok) throw new Error('RESTART_FAILED');
  return (await response.json()) as ServiceRestartStatus;
}

export function ServiceRestartPanel({ onRecovered }: { onRecovered?: () => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [status, setStatus] = useState<ServiceRestartStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const requestRestart = async () => {
    if (confirmation !== 'ПЕРЕЗАПУСТИТЬ' || busy) return;
    setBusy(true);
    setError(null);
    try {
      let next = await parseStatus(
        await fetch('/api/system/restart-services', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ confirmation }),
        }),
      );
      if (!alive.current) return;
      setStatus(next);
      for (
        let attempt = 0;
        next.state !== 'healthy' && next.state !== 'failed' && attempt < 40;
        attempt += 1
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 3_000));
        if (!alive.current) return;
        try {
          next = await parseStatus(
            await fetch(`/api/system/restart-services/${next.requestId}`, { cache: 'no-store' }),
          );
        } catch {
          continue;
        }
        if (!alive.current) return;
        setStatus(next);
      }
      if (next.state !== 'healthy' && next.state !== 'failed') {
        throw new Error('RESTART_STATUS_TIMEOUT');
      }
      if (next.state === 'healthy') {
        let monitorConfirmed = false;
        for (let attempt = 0; attempt < 10 && !monitorConfirmed; attempt += 1) {
          try {
            const response = await fetch('/api/system/monitor', { cache: 'no-store' });
            monitorConfirmed = response.ok;
          } catch {
            monitorConfirmed = false;
          }
          if (!monitorConfirmed) await new Promise((resolve) => window.setTimeout(resolve, 1_000));
        }
        if (!monitorConfirmed) throw new Error('MONITOR_RECOVERY_UNCONFIRMED');
        await onRecovered?.();
      }
    } catch {
      if (alive.current) setError('Не удалось запустить безопасный перезапуск сервисов.');
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-panel)] border border-[var(--color-warning)] bg-[var(--color-warning-soft)] p-4 sm:p-5">
      <div className="flex min-w-0 gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--color-surface)] text-[var(--color-warning)]">
          <FiShield className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold">Управление сервисами СУПА ПРО</h2>
          <p className="mt-1 max-w-3xl text-sm leading-5 text-[var(--color-text-secondary)]">
            Перезапускает только сайт, GPS-воркер, рабочий и клиентский Telegram-боты. База
            данных, Redis, Nginx и сам сервер не перезапускаются.
          </p>
        </div>
      </div>
      <Button
        variant="warning"
        leadingIcon={<FiRefreshCw />}
        onClick={() => {
          setOpen(true);
          setConfirmation('');
          setStatus(null);
          setError(null);
        }}
      >
        Перезапустить сервисы
      </Button>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Перезапуск сервисов СУПА ПРО"
        description="Сайт может быть недоступен несколько секунд. Данные и операционная система не затрагиваются."
        footer={
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Отмена
            </Button>
            <Button
              variant="danger"
              loading={busy}
              disabled={confirmation !== 'ПЕРЕЗАПУСТИТЬ'}
              onClick={() => void requestRestart()}
            >
              Подтвердить перезапуск
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex gap-3 rounded-[var(--radius-md)] bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
            <FiAlertTriangle className="mt-0.5 shrink-0" />
            <p>
              Для подтверждения введите <strong>ПЕРЕЗАПУСТИТЬ</strong>.
            </p>
          </div>
          <label className="grid gap-2 text-sm font-medium">
            <span>Фраза подтверждения</span>
            <input
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              className="min-h-11 rounded-[var(--radius-md)] border bg-[var(--color-elevated)] px-3 outline-none focus:border-[var(--color-primary)]"
            />
          </label>
          {(status || error) && (
            <p
              role="status"
              className={`rounded-[var(--radius-md)] p-3 text-sm ${error || status?.state === 'failed' ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]' : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'}`}
            >
              {error ?? (status ? stateText[status.state] : '')}
            </p>
          )}
        </div>
      </Modal>
    </section>
  );
}
